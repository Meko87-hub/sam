from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8835','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8835/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')"); 
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    ON="localStorage.setItem('fake.needreg','1');"
    def place(P):
        P.click('#auRegion .au-chip >> text=Марыйский велаят'); P.wait_for_timeout(150); P.click('#auCity .au-chip >> text=Мары'); P.wait_for_timeout(150)
    # 1. обход окна входа: сервер всё равно не даёт писать и приложение зовёт регистрацию
    A=user(extra=ON); A.wait_for_timeout(500)
    ok('окно входа не показано (тестовый обход)', A.is_hidden('#auth'))
    r=A.evaluate("window.APP_SERVER.saveCard({handle:'hack',name:'Взлом'}).then(()=>'ok').catch(e=>e.message)"); A.wait_for_timeout(900)
    ok('сервер отказал в записи', 'Сначала зарегистрируйтесь' in r, r)
    ok('страница не создана', not any(p.get('handle')=='hack' for p in D(A).get('people',[])))
    ok('приложение само открыло вход', A.is_visible('#auth') and A.is_visible('#auLogin')); A.screenshot(path='shots/needreg_open.png')
    r2=A.evaluate("window.APP_SERVER.walletMe().then(w=>'read '+w.balance).catch(e=>e.message)"); ok('читать можно', r2=='read 0', r2)
    r3=A.evaluate("window.APP_SERVER.topupRequest(50,'cash').then(()=>'ok').catch(e=>e.message)"); ok('функции записи тоже закрыты', 'Сначала зарегистрируйтесь' in r3, r3)
    # проходит регистрацию (SMS не подключён) — и писать можно
    A.evaluate("localStorage.setItem('fake.sms','off')"); (A.is_visible('#auNew') and A.click('#auNew')); (A.is_visible('#auPhone') or A.click('#auTabs [data-m=phone]')); A.fill('#auPhone','65123456'); A.check('#auTerms'); A.click('#auGo'); A.wait_for_timeout(700)
    place(A); A.click('#auDone'); A.wait_for_timeout(900)
    d=D(A); ok('учётная запись и согласие на сервере', len(d.get('accounts',{}))==1 and len(d.get('terms_log',[]))==1)
    r=A.evaluate("window.APP_SERVER.saveCard({handle:'meret',name:'Мерет'}).then(()=>'ok').catch(e=>e.message)"); ok('после регистрации запись проходит', r=='ok', r)
    # 2. на устройстве отметки есть, а на сервере записи нет: при запуске — вход
    B=user(extra=ON+"localStorage.setItem('auth.test','true');localStorage.setItem('auth.pending',JSON.stringify({kind:'phone',value:'+99365000000'}));localStorage.setItem('terms.ver',JSON.stringify('2026-12-18'));"); B.wait_for_timeout(900)
    ok('отметки на устройстве не помогают: сервер требует регистрацию', B.is_visible('#auth') and (B.is_visible('#auStart') or B.is_visible('#auLogin')))
    # 3. номер подтверждён кодом, но место не сохранено: при запуске сразу шаг места
    C=user(extra=ON+"localStorage.setItem('auth.test','true');"); C.wait_for_timeout(700)
    (C.is_visible('#auNew') and C.click('#auNew')); (C.is_visible('#auPhone') or C.click('#auTabs [data-m=phone]')); C.fill('#auPhone','65123457'); C.check('#auTerms'); C.click('#auGo'); C.wait_for_timeout(600); C.fill('#auOtp','123456'); C.wait_for_timeout(800)
    ok('код принят, шаг места', C.is_visible('#auPlace'))
    C.reload(); C.wait_for_timeout(1600)
    ok('после перезапуска — снова шаг места, без повторного кода', C.is_visible('#auth') and C.is_visible('#auPlace') and C.is_hidden('#auStart'), C.inner_text('#auth')[:80])
    C.evaluate("window.APP_NAV.back()"); ok('назад не закрывает', C.is_visible('#auPlace'))
    place(C); C.click('#auDone'); C.wait_for_timeout(900)
    acc=list(D(C).get('accounts',{}).values()); ok('учётная запись с номером сохранена', any(a.get('phone')=='+99365123457' for a in acc), acc)
    if C.is_visible('#auPermSkip'): C.click('#auPermSkip'); C.wait_for_timeout(400)
    C.reload(); C.wait_for_timeout(1600); ok('дальше вход не просит', C.is_hidden('#auth') or C.is_visible('#auPerm'))
    # 4. нет связи при сохранении места: дальше не пускаем
    E=user(extra=ON+"localStorage.setItem('auth.test','true');localStorage.setItem('fake.sms','off');"); E.wait_for_timeout(700)
    (E.is_visible('#auNew') and E.click('#auNew')); (E.is_visible('#auPhone') or E.click('#auTabs [data-m=phone]')); E.fill('#auPhone','65123458'); E.check('#auTerms'); E.click('#auGo'); E.wait_for_timeout(700); place(E)
    E.evaluate("localStorage.setItem('fake.offline','1')"); E.click('#auDone'); E.wait_for_timeout(800)
    ok('без связи место не сохранено — остаёмся на шаге', E.is_visible('#auPlace') and E.is_enabled('#auDone'))
    E.evaluate("localStorage.removeItem('fake.offline')"); E.click('#auDone'); E.wait_for_timeout(900); ok('со связью — прошли', E.is_hidden('#auPlace'))
    ok('ошибок нет', not errs, errs[:3])
finally:
    srv.terminate()
print('ошибок:', bad)
