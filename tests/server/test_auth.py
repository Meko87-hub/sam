from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8794','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8794/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def page(pg,name,handle):
    pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(200)
def write(pg,handle,text):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(700); pg.click('.pe-row'); pg.wait_for_timeout(300)
    pg.click('#pfRail [data-act=write]'); pg.wait_for_timeout(500); pg.fill('#chText',text); pg.click('#chSend'); pg.wait_for_timeout(400); pg.click('#chBack'); pg.wait_for_timeout(300)
def people(pg):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(700)
def names(pg): return pg.locator('.pe-item .pe-mid strong').all_inner_texts()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    def lst(pg,k): return json.loads(pg.evaluate(f"localStorage.getItem('{k}')") or 'null')
    A=user()
    ok('у автотеста окно само не открывается', A.is_hidden('#auth'))
    A.evaluate("APP_AUTH.open({join:true})"); A.wait_for_timeout(300)
    ok('окно входа: Туркменистан по умолчанию', A.is_visible('#auth') and '+993' in A.inner_text('#auCc') and A.is_disabled('#auGo'))
    A.screenshot(path='shots/au_start.png')
    (A.is_visible('#auNew') and A.click('#auNew')); (A.is_visible('#auPhone') or A.click('#auTabs [data-m=phone]')); A.fill('#auPhone','8 65 12 34 56'); A.wait_for_timeout(100); ok('без галочки условий кнопка выключена', A.is_disabled('#auGo')); A.check('#auTerms'); ok('местный номер с 8 понят', A.is_enabled('#auGo'))
    (A.is_checked('#auTerms') or A.check('#auTerms')); A.click('#auGo'); A.wait_for_timeout(400)
    ok('шаг кода: номер в тексте', A.is_visible('#auCode') and '+993 65 12 34 56' in A.inner_text('#auSent'), A.inner_text('#auSent'))
    ok('таймер повторной отправки', 'через' in A.inner_text('#auAgain') and A.is_disabled('#auAgain'))
    A.fill('#auOtp','111111'); A.wait_for_timeout(400); ok('неверный код', 'не подошёл' in A.inner_text('#auCodeNote'))
    A.fill('#auOtp','123456'); A.wait_for_timeout(600)
    ok('код подошёл: шаг места, страна из номера', A.is_visible('#auPlace') and 'подтверждён' in A.inner_text('#auOk') and A.inner_text('#auCountry .au-chip.on')=='Туркменистан' and A.is_visible('#auRegion'))
    A.click('#auRegion .au-chip >> text=Марыйский велаят'); A.wait_for_timeout(150); A.click('#auCity .au-chip >> text=Мары'); A.wait_for_timeout(150)
    A.screenshot(path='shots/au_place.png')
    ok('город выбран — можно закончить', A.is_enabled('#auDone'))
    A.click('#auDone'); A.wait_for_timeout(700)
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); acc=list(d.get('accounts',{}).values())
    ok('сохранено: страна, велаят, город, номер', len(acc)==1 and acc[0]['city']=='Мары' and acc[0]['phone']=='+99365123456' and acc[0]['region']=='Марыйский велаят', acc)
    ok('без страницы — открывается настройка страницы, город подставлен', A.is_visible('#meEdit') and A.input_value('#meCity')=='Мары')
    ok('зарегистрирован', A.evaluate("APP_AUTH.registered()") is True)
    A.fill('#meName','Мерет'); A.fill('#meHandle','meret'); A.wait_for_timeout(2300); A.click('#meEditClose'); A.wait_for_timeout(300)
    # второй телефон: вход в ту же запись
    C=user(); sync(A,C); C.evaluate("APP_AUTH.open({join:true})"); C.wait_for_timeout(200)
    (C.is_visible('#auNew') and C.click('#auNew')); (C.is_visible('#auPhone') or C.click('#auTabs [data-m=phone]')); C.fill('#auPhone','+99365123456'); C.wait_for_timeout(100); ok('номер с плюсом: страна сама', '+993' in C.inner_text('#auCc'))
    (C.is_checked('#auTerms') or C.check('#auTerms')); C.click('#auGo'); C.wait_for_timeout(400); ok('номер уже есть: вход в ту же страницу', 'уже зарегистрирован' in C.inner_text('#auSent'))
    aid=lst(A,'sam.session')['id']; C.fill('#auOtp','123456'); C.wait_for_timeout(1800)
    ok('после входа открыта та же учётная запись', lst(C,'sam.session')['id']==aid)
    # SMS не подключён
    D=user(); sync(A,D); D.evaluate("localStorage.setItem('fake.sms','off')"); D.evaluate("APP_AUTH.open({join:true})"); D.wait_for_timeout(200)
    (D.is_visible('#auNew') and D.click('#auNew')); (D.is_visible('#auPhone') or D.click('#auTabs [data-m=phone]')); D.click('#auCc'); D.wait_for_timeout(150); D.click('.au-ccrow >> text=Россия'); (D.is_visible('#auNew') and D.click('#auNew')); (D.is_visible('#auPhone') or D.click('#auTabs [data-m=phone]')); D.fill('#auPhone','8 912 345 67 89'); (D.is_checked('#auTerms') or D.check('#auTerms')); D.click('#auGo'); D.wait_for_timeout(500)
    ok('SMS не подключён: номер сохранён, идём к месту', D.is_visible('#auPlace') and 'включится' in D.inner_text('#auOk') and D.inner_text('#auCountry .au-chip.on')=='Россия', D.inner_text('#auOk'))
    D.click('#auCity .au-chip >> text=Казань'); D.click('#auDone'); D.wait_for_timeout(600)
    d=json.loads(D.evaluate("localStorage.getItem('fake.db')")); ok('номер в записи, ожидает подтверждения', any(a['phone']=='+79123456789' for a in d['accounts'].values()))
    ok('валюта сменилась на рубли', D.evaluate("localStorage.getItem('app.region')")=='ru')
    # почта и другая страна
    E=user(); sync(D,E); E.evaluate("APP_AUTH.open({join:true})"); E.wait_for_timeout(200); E.click('#auTabs [data-m=email]'); E.fill('#auEmail','Ayka@Mail.com'); (E.is_checked('#auTerms') or E.check('#auTerms')); E.click('#auGo'); E.wait_for_timeout(400)
    ok('почта: код', E.is_visible('#auCode') and 'ayka@mail.com' in E.inner_text('#auSent')); E.fill('#auOtp','123456'); E.wait_for_timeout(600)
    ok('почта: после кода просит пароль', E.is_visible('#auPass') and E.is_disabled('#auPGo'))
    E.fill('#auPNew','Parol2026'); E.wait_for_timeout(100); E.click('#auPGo'); E.wait_for_timeout(500)
    ok('почта подтверждена, страна не выбрана', E.is_visible('#auPlace') and 'Почта подтверждена' in E.inner_text('#auOk') and E.locator('#auCountry .au-chip.on').count()==0)
    E.click('#auCountry .au-chip >> text=Другая страна'); E.fill('#auCountryOther','Германия'); E.wait_for_timeout(100); E.fill('#auCityOther','Берлин'); E.wait_for_timeout(100)
    ok('другая страна и город вручную', E.is_enabled('#auDone')); E.click('#auDone'); E.wait_for_timeout(500)
    # приглашение
    A.evaluate("APP_AUTH.invite()"); A.wait_for_timeout(800)
    px=A.evaluate("(()=>{const c=document.getElementById('invQr').getContext('2d').getImageData(0,0,560,560).data;let d=0;for(let i=0;i<c.length;i+=4){if(c[i]<80)d++;}return d})()")
    ok('QR-код нарисован', A.is_visible('#invite') and px>20000 and A.inner_text('#invH')=='@meret', px)
    ok('пока никого', 'Пока никого' in A.inner_text('#invCount'))
    A.add_script_tag(url='js/vendor/jsqr.js'); A.wait_for_timeout(300)
    qr=A.evaluate("(()=>{const c=document.getElementById('invQr');const d=c.getContext('2d').getImageData(0,0,c.width,c.height);const r=jsQR(d.data,c.width,c.height);return r&&r.data})()")
    ok('QR-код читается сканером: ссылка с приглашением', bool(qr) and qr.endswith('?invite=meret&via=qr'), qr)
    A.screenshot(path='shots/au_invite.png')
    F=user(); sync(A,F); F.goto(U+'?invite=meret&via=qr'); F.wait_for_timeout(600)
    ok('ссылка приглашения запомнена и убрана из адреса', lst(F,'invite.from')['h']=='meret' and 'invite' not in F.url)
    F.evaluate("APP_AUTH.open({join:true})"); F.wait_for_timeout(200); ok('в окне видно, кто пригласил', '@meret' in F.inner_text('#auInv'))
    F.evaluate('APP_AUTH.close()'); F.evaluate("document.getElementById('meBtn').click()"); F.wait_for_timeout(200); F.click('#pfEdit'); F.fill('#meName','Нурлы'); F.fill('#meCity','Мары'); F.fill('#meHandle','nurly'); F.wait_for_timeout(2600)
    d=json.loads(F.evaluate("localStorage.getItem('fake.db')")); ok('приглашение засчитано, через QR', any(x['via']=='qr' for x in d.get('invites',[])), d.get('invites'))
    sync(F,A); A.click('#invX'); A.evaluate("APP_AUTH.invite()"); A.wait_for_timeout(700)
    ok('у пригласившего: 1 друг', 'Вы пригласили: 1' in A.inner_text('#invCount') and 'Нурлы' in A.inner_text('#invPeople'), A.inner_text('#invCount'))
    A.evaluate("history.back()"); A.wait_for_timeout(300); ok('«назад» закрывает приглашение', A.is_hidden('#invite'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
