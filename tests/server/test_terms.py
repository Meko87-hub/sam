from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8834','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8834/index.html'; bad=0; errs=[]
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
    MOCK="""window.__tracksStopped=0;
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:function(c){return Promise.resolve({getTracks:function(){var t=[];if(c.audio)t.push({stop:function(){window.__tracksStopped++;}});if(c.video)t.push({stop:function(){window.__tracksStopped++;}});return t;}});}},configurable:true});
      Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:function(ok){setTimeout(function(){ok({coords:{latitude:37.9,longitude:58.4}});},30);}},configurable:true});
      window.addEventListener('load',function(){ if(window.APP_PUSH){ window.APP_PUSH.enable=function(){return Promise.resolve(true);}; } });"""
    A=user(extra="localStorage.setItem('auth.test','true')"); A.add_init_script(MOCK); A.reload(); A.wait_for_timeout(1500)
    ok('без входа сразу окно входа, крестика и «Позже» нет', A.is_visible('#auth') and A.locator('#auX').count()==0 and A.locator('#auLater').count()==0)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('кнопка «назад» не закрывает вход', A.is_visible('#auth'))
    (A.is_visible('#auNew') and A.click('#auNew')); (A.is_visible('#auPhone') or A.click('#auTabs [data-m=phone]')); A.fill('#auPhone','65123456'); A.wait_for_timeout(100)
    ok('галочка не стоит, кнопка выключена', not A.is_checked('#auTerms') and A.is_disabled('#auGo'))
    ok('мелкая надпись про 18 лет и условия', '18 лет' in A.inner_text('.au-tsmall'))
    A.screenshot(path='shots/terms_login.png')
    A.click('#auTermsOpen'); A.wait_for_timeout(900)
    fr=A.frame_locator('#tvFrame'); ok('условия открываются внутри приложения', A.is_visible('#termsView') and 'Пользовательское соглашение' in fr.locator('body').inner_text())
    ok('в тексте все 4 части', all(x in fr.locator('body').inner_text() for x in ['Политика конфиденциальности','Условия оплаты, кошелька','Правила безопасных сделок','Что запрещено']))
    A.screenshot(path='shots/terms_view.png'); A.click('#tvBack'); A.wait_for_timeout(200); ok('назад — снова вход', A.is_hidden('#termsView') and A.is_visible('#auth'))
    A.check('#auTerms'); ok('с галочкой кнопка включена', A.is_enabled('#auGo'))
    A.click('#auGo'); A.wait_for_timeout(500)
    d=D(A); ok('согласие записано на сервере: редакция и устройство', len(d.get('terms_log',[]))==1 and d['terms_log'][0]['ver']=='2026-12-18' and len(d['terms_log'][0]['device'])>10)
    A.fill('#auOtp','123456'); A.wait_for_timeout(700); A.click('#auRegion .au-chip >> text=Марыйский велаят'); A.wait_for_timeout(150); A.click('#auCity .au-chip >> text=Мары'); A.wait_for_timeout(150)
    for i in range(3):
        ch=A.locator('#auRegion .au-chip, #auCity .au-chip')
        if A.is_enabled('#auDone'): break
        if ch.count(): ch.first.click(); A.wait_for_timeout(200)
    A.click('#auDone'); A.wait_for_timeout(900)
    ok('после регистрации — шаг «Разрешения»: микрофон и уведомления, камера и место — позже', A.is_visible('#auPerm') and A.locator('.au-pm').count()==2 and 'при первом видеозвонке' in A.inner_text('#auPerm') and 'стандартные настройки' in A.inner_text('#auPerm') and 'в настройках' in A.inner_text('#auPerm'))
    A.evaluate("window.APP_NAV.back()"); ok('назад не закрывает разрешения', A.is_visible('#auPerm')); A.screenshot(path='shots/perm_ask.png')
    A.click('#auPermGo'); A.wait_for_timeout(900)
    ok('после ответов: микрофон и уведомления разрешены', A.locator('.au-pm.granted').count()==2 and A.inner_text('#auPermGo')=='Готово', A.inner_text('#auPerms').replace('\n',' | '))
    ok('камера не спрашивалась, микрофон выключен сразу', A.evaluate("window.__tracksStopped")==1); A.screenshot(path='shots/perm_done.png')
    A.click('#auPermGo'); A.wait_for_timeout(600); ok('после регистрации вход закрыт', A.is_hidden('#auth'))
    A.reload(); A.wait_for_timeout(1500); ok('повторный запуск: вход не просит, условия не спрашивает', A.is_hidden('#auth') and A.is_hidden('#termsAsk'))
    # новая редакция
    A.evaluate("localStorage.setItem('terms.ver','\"2026-01-01\"'); (()=>{const d=JSON.parse(localStorage.getItem('fake.db'));d.terms_log.forEach(x=>x.ver='2026-01-01');localStorage.setItem('fake.db',JSON.stringify(d))})()")
    A.reload(); A.wait_for_timeout(1500)
    ok('новая редакция: окно «Мы обновили условия»', A.is_visible('#termsAsk') and A.is_disabled('#taOk')); A.screenshot(path='shots/terms_ask.png')
    A.evaluate("window.APP_NAV.back()"); ok('назад не закрывает', A.is_visible('#termsAsk'))
    A.check('#taCheck'); A.click('#taOk'); A.wait_for_timeout(600)
    ok('принял — окно закрыто, записано', A.is_hidden('#termsAsk') and any(x['ver']=='2026-12-18' for x in D(A)['terms_log']))
    # сервис кодов не подключён: пускает с неподтверждённым контактом
    B=user(extra="localStorage.setItem('auth.test','true');localStorage.setItem('fake.sms','off')"); B.wait_for_timeout(600)
    (B.is_visible('#auNew') and B.click('#auNew')); (B.is_visible('#auPhone') or B.click('#auTabs [data-m=phone]')); B.fill('#auPhone','65123457'); B.check('#auTerms'); B.click('#auGo'); B.wait_for_timeout(600)
    ok('без SMS-сервиса: сразу выбор места', B.is_visible('#auPlace'))
    B.click('#auRegion .au-chip >> text=Марыйский велаят'); B.wait_for_timeout(150); B.click('#auCity .au-chip >> text=Мары'); B.wait_for_timeout(150)
    for i in range(3):
        if B.is_enabled('#auDone'): break
        ch=B.locator('#auRegion .au-chip, #auCity .au-chip')
        if ch.count(): ch.first.click(); B.wait_for_timeout(200)
    B.click('#auDone'); B.wait_for_timeout(900)
    ok('разрешения можно пропустить', B.is_visible('#auPermSkip')); B.click('#auPermSkip'); B.wait_for_timeout(500)
    B.reload(); B.wait_for_timeout(1500)
    ok('после этого приложение открывается', B.is_hidden('#auth'))
    ok('ошибок нет', not errs, errs[:3])
finally:
    srv.terminate()
print('ошибок:', bad)
