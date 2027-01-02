from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8799','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8799/index.html'; bad=0; errs=[]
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
    def user(extra='',w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')")
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def photo(pg):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files('shots/src.jpg'); pg.wait_for_timeout(1200)
    def tap(pg,text): pg.click(f':is(#poA .po-opt, #poA .po-tr.u) >> text="{text}"'); pg.wait_for_timeout(180)
    Q=lambda pg: pg.inner_text('#poQ')
    STUB="""(o)=>{var P=window.APP_PUSHTEST._probe; window.__log=[]; window.__now=0;
      P.sup=function(){return o.sup!==false}; P.perm=function(){return o.perm||'granted'};
      P.reg=function(){return Promise.resolve(o.reg===false?null:{})}; P.sub=function(){return Promise.resolve(o.sub===false?null:{endpoint:'https://fcm.googleapis.com/fcm/send/abc'})};
      P.log=function(){return Promise.resolve(window.__log)}; P.poll=o.poll||1500;
      P.place=function(){return o.place||'icon'};
      window.__send0=window.__send0||P.send; var send=window.__send0; P.send=function(id,delay){window.__last={id:id,delay:delay}; if(o.arrive!==false&&!delay){setTimeout(function(){window.__log.push({id:id,at:Date.now()})},300)} return send(id,delay)};
      if(o.clock){P.now=function(){return window.__now||Date.now()}} }"""
    def openTest(pg,o):
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(100); pg.evaluate(STUB,o); pg.evaluate("window.APP_PUSHTEST.open()"); pg.wait_for_timeout(o.get('wait',1300))
    st=lambda pg: [pg.locator('#ptStep%d'%i).get_attribute('class').split()[-1] for i in range(1,8)]
    A=user(); page(A,'Мерет','meret')
    # ---- вход из настроек ----
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(300); A.evaluate("(()=>{var b=document.getElementById('stOpen')||document.getElementById('pfSettings'); if(b){b.click()} else if(window.APP_SETTINGS){window.APP_SETTINGS.open()}})()"); A.wait_for_timeout(500)
    ok('в настройках есть строка «Проверить уведомления»', A.locator('#stPushTest').count()==1 and 'опоздан' in A.inner_text('#stPushTest'), A.locator('#stPushTest').count())
    A.evaluate(STUB,{}); A.click('#stPushTest'); A.wait_for_timeout(1400)
    ok('всё работает: семь шагов зелёные, время доставки показано', st(A)==['ok']*7 and 'Дошло за' in A.inner_text('#ptStep7') and 'fcm.googleapis.com' in A.inner_text('#ptStep4'), st(A)); A.screenshot(path='shots/pushtest_ok.png')
    ok('восьмой шаг спрашивает человека: увидел ли он уведомление', 'Вы его увидели?' in A.inner_text('#ptStep8') and A.is_visible('#ptSeenYes') and A.is_visible('#ptSeenNo'), A.inner_text('#ptStep8'))
    A.click('#ptSeenYes'); A.wait_for_timeout(200); ok('«Да, увидел»: шаг зелёный', 'ok' in A.get_attribute('#ptStep8','class') and A.locator('#ptSeenYes').count()==0)
    A.click('#ptAgain'); A.wait_for_timeout(1400); A.click('#ptSeenNo'); A.wait_for_timeout(200)
    ok('«Нет»: со значка Chrome совет про уведомления Chrome', 'bad' in A.get_attribute('#ptStep8','class') and 'Приложения → Chrome → Уведомления' in A.inner_text('#ptStep8'), A.inner_text('#ptStep8')[:160])
    ok('в отчёте видно, откуда запущено и что не показалось', 'Запущено: значок на экране от Chrome' in A.evaluate("window.APP_PUSHTEST._report()") and 'Показалось на экране: нет' in A.evaluate("window.APP_PUSHTEST._report()"))
    A.evaluate("window.APP_NAV.back()"); A.evaluate(STUB,{'place':'apk'}); A.evaluate("window.APP_PUSHTEST.open()"); A.wait_for_timeout(1400); A.click('#ptSeenNo'); A.wait_for_timeout(200)
    ok('«Нет» в APK: совет про уведомления самого приложения DaiFu', 'Приложения → DaiFu → Уведомления' in A.inner_text('#ptStep8') and 'Xiaomi' in A.inner_text('#ptStep8') and 'Запущено: приложение из APK' in A.evaluate("window.APP_PUSHTEST._report()"), A.inner_text('#ptStep8')[:200]); A.screenshot(path='shots/pushtest_apk.png')
    A.evaluate(STUB,{})
    ok('после успеха предлагается проверка с выключенным экраном', A.is_visible('#ptSleep') and A.is_visible('#ptCopy'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(150); ok('«назад» закрывает проверку', A.is_hidden('#pushTest'))
    # ---- обрывы на каждом шаге ----
    openTest(A,{'sup':False}); ok('браузер не умеет: обрыв на шаге 1, остальные пропущены', st(A)==['bad']+['skip']*6, st(A))
    openTest(A,{'perm':'denied','place':'apk'}); ok('запрещено в APK: подсказка ведёт в настройки приложения DaiFu', 'Приложения → DaiFu → Уведомления' in A.inner_text('#ptStep2'), A.inner_text('#ptStep2'))
    openTest(A,{'perm':'denied'}); ok('запрещено: шаг 2, подсказка где разрешить', st(A)[:2]==['ok','bad'] and 'Настройки телефона' in A.inner_text('#ptStep2') and A.locator('#ptStep2 .pt-fix').count()==0, st(A))
    openTest(A,{'perm':'default'}); ok('не спрашивали: шаг 2 с кнопкой «Разрешить уведомления»', st(A)[1]=='bad' and A.inner_text('#ptStep2 .pt-fix')=='Разрешить уведомления')
    openTest(A,{'reg':False}); ok('нет фонового помощника: шаг 3', st(A)[:3]==['ok','ok','bad'], st(A))
    openTest(A,{'sub':False}); ok('телефон не подписан: шаг 4 с кнопкой', st(A)[:4]==['ok','ok','ok','bad'] and A.locator('#ptStep4 .pt-fix').count()==1, st(A))
    A.evaluate("localStorage.setItem('fake.pushsubs','0')"); openTest(A,{}); ok('на сервере нет подписки: шаг 5, «Подписать телефон заново»', st(A)[:5]==['ok']*4+['bad'] and A.inner_text('#ptStep5 .pt-fix')=='Подписать телефон заново', st(A)); A.evaluate("localStorage.removeItem('fake.pushsubs')")
    A.evaluate("localStorage.setItem('fake.pushcode','410')"); openTest(A,{}); ok('подписка устарела (410): шаг 6', st(A)[:6]==['ok']*5+['bad'] and '410' in A.inner_text('#ptStep6'), st(A)); A.evaluate("localStorage.removeItem('fake.pushcode')")
    openTest(A,{'arrive':False,'poll':900,'wait':2200}); ok('сервис принял, телефон не получил: шаг 7, совет про VPN', st(A)==['ok']*6+['bad'] and 'VPN' in A.inner_text('#ptStep7'), st(A)); A.screenshot(path='shots/pushtest_fail7.png')
    ok('в отчёте видно, где обрыв', 'Шаги: 1+ 2+ 3+ 4+ 5+ 6+ 7! 8-' in A.evaluate("window.APP_PUSHTEST._report()"), A.evaluate("window.APP_PUSHTEST._report()")[:200])
    A.evaluate("localStorage.setItem('fake.oldfn','1')"); openTest(A,{}); ok('старая функция на сервере: понятная подсказка', 'старая функция notify' in A.inner_text('#ptList, .pt-list'), A.inner_text('.pt-list')[-160:]); A.evaluate("localStorage.removeItem('fake.oldfn')")
    # ---- проверка с выключенным экраном ----
    def sleep(pg,when):
        """when: 'off' — дошло при выключенном экране; 'on' — только после включения; None — не дошло"""
        openTest(pg,{'clock':True,'poll':900}); pg.evaluate("window.__now=1000000"); pg.click('#ptSleep'); pg.wait_for_timeout(300)
        s=pg.evaluate("JSON.parse(localStorage.getItem('push.sleep'))"); assert s['delay']==40 and pg.evaluate("window.__last.delay")==40
        txt=pg.inner_text('#ptWait')
        # экран выключили через 5 с, включили через 70 с
        pg.evaluate("(()=>{var s=JSON.parse(localStorage.getItem('push.sleep')); s.hid=1005000; s.shown=1070000; localStorage.setItem('push.sleep',JSON.stringify(s)); window.__now=1071000;})()")
        if when=='off': pg.evaluate("(id)=>window.__log.push({id:id,at:1043000})",s['id'])
        if when=='on': pg.evaluate("(id)=>window.__log.push({id:id,at:1070400})",s['id'])
        pg.evaluate("window.APP_NAV.back(); window.APP_PUSHTEST.open()")
        if when is None: pg.wait_for_timeout(300); pg.evaluate("window.__now=1072000")
        pg.wait_for_timeout(1500); return txt
    t=sleep(A,'off'); ok('пока ждём: просьба заблокировать телефон', 'Заблокируйте телефон сейчас' in t and '40 с' in t, t)
    ok('дошло при выключенном экране: зелёный итог с задержкой 3 с', 'ok' in A.get_attribute('#ptRes','class') and 'Задержка 3 с' in A.inner_text('#ptRes') and A.locator('#ptTips').count()==0, A.inner_text('#ptRes')); A.screenshot(path='shots/pushtest_sleep_ok.png')
    sleep(A,'on'); ok('пришло только после включения экрана: красный итог и советы по телефону', 'bad' in A.get_attribute('#ptRes','class') and 'только после того, как вы включили экран' in A.inner_text('#ptRes') and A.locator('#ptTips li').count()==5 and 'Нет ограничений' in A.inner_text('#ptTips'), A.inner_text('#ptRes')); A.screenshot(path='shots/pushtest_sleep_bad.png',full_page=False)
    ok('в отчёте итог второй проверки', 'С выключенным экраном: дошло только после включения экрана' in A.evaluate("window.APP_PUSHTEST._report()"))
    sleep(A,None); ok('не дошло совсем: красный итог', 'bad' in A.get_attribute('#ptRes','class') and 'не дошло' in A.inner_text('#ptRes'), A.inner_text('#ptRes'))
    ok('после итога проверку можно повторить', A.inner_text('#ptSleep')=='Повторить' and A.evaluate("localStorage.getItem('push.sleep')") is None)
    # ---- планшет ----
    T=user(w=800,h=1280); page(T,'Планшет','tablet'); T.evaluate(STUB,{}); T.evaluate("window.APP_PUSHTEST.open()"); T.wait_for_timeout(1400)
    r=T.evaluate("(()=>{var b=document.getElementById('pushTest').getBoundingClientRect();return [b.left,b.top,b.width,b.height].map(Math.round)})()")
    ok('планшет: окно на весь экран, шаги зелёные', r==[0,0,800,1280] and st(T)==['ok']*7, r); T.screenshot(path='shots/pushtest_tab.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'ошибок: %d'%bad)
