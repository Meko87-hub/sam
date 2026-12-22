from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8813','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8813/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=412,h=915,finger=True):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
        cdp=ctx.new_cdp_session(pg); aid=None
        if finger:
            cdp.send('WebAuthn.enable'); aid=cdp.send('WebAuthn.addVirtualAuthenticator',{'options':{'protocol':'ctap2','transport':'internal','hasResidentKey':True,'hasUserVerification':True,'isUserVerified':True,'automaticPresenceSimulation':True}})['authenticatorId']
        pg.goto(U); pg.wait_for_timeout(600); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg,cdp,aid
    def register(pg,mail):
        pg.evaluate("APP_AUTH.open({join:true})"); pg.wait_for_timeout(300); pg.fill('#auEmail',mail); pg.check('#auTerms'); pg.click('#auGo'); pg.wait_for_timeout(400)
        pg.fill('#auOtp','123456'); pg.wait_for_timeout(600); pg.fill('#auPNew','Mekan2026'); pg.wait_for_timeout(80); pg.click('#auPGo'); pg.wait_for_timeout(500)
        pg.evaluate("APP_AUTH.close()"); pg.wait_for_timeout(200)
    A,cdp,aid=user()
    ok('телефон умеет отпечаток: приложение это видит', A.evaluate("APP_LOCK.can()") is True)
    # гость включить не может
    A.evaluate("APP_SETTINGS.open()"); A.wait_for_timeout(400)
    ok('в настройках есть строка замка, выключена', A.is_visible('#stLock') and A.get_attribute('#stLock','aria-checked')=='false')
    A.click('#stLock'); A.wait_for_timeout(500)
    ok('гостю замок не включается', A.evaluate("APP_LOCK.on()") is False and A.get_attribute('#stLock','aria-checked')=='false')
    A.evaluate("APP_SETTINGS.back && APP_SETTINGS.back()"); A.wait_for_timeout(200)
    register(A,'mekan@test.tm'); uid=A.evaluate("APP_SERVER.myId()")
    A.evaluate("APP_SETTINGS.open()"); A.wait_for_timeout(400); A.click('#stLock'); A.wait_for_timeout(1200)
    ok('замок включён', A.evaluate("APP_LOCK.on()") is True and A.get_attribute('#stLock','aria-checked')=='true', str(A.evaluate("[localStorage.getItem('lock.on'),!!localStorage.getItem('lock.id')]")))
    ok('замок привязан к этой странице', A.evaluate("localStorage.getItem('lock.on')")==uid)
    ok('отпечаток в приложении не хранится: только номер ключа', len(A.evaluate("localStorage.getItem('lock.id')"))<200)
    # новый запуск: закрыто, потом само открывается по отпечатку
    cdp.send('WebAuthn.setUserVerified',{'authenticatorId':aid,'isUserVerified':False})
    A.reload(); A.wait_for_timeout(1500)
    ok('после запуска экран замка поверх всего', A.is_visible('#lockPage') and A.evaluate("document.documentElement.classList.contains('locked')"))
    top=A.evaluate("(function(){var e=document.elementFromPoint(206,300);return !!(e&&e.closest('#lockPage'));})()")
    ok('под замком ничего не нажать', top and A.evaluate("getComputedStyle(document.getElementById('app')).visibility")=='hidden')
    ok('чужой палец: замок не открылся, есть подсказка', A.is_visible('#lockPage') and len(A.inner_text('#lockNote'))>5, A.inner_text('#lockNote'))
    A.screenshot(path='/home/claude/wip/lock.png')
    ok('кнопка «назад» замок не снимает', A.evaluate("(window.APP&&APP.back?APP.back():true)") is not None and A.is_visible('#lockPage'))
    cdp.send('WebAuthn.setUserVerified',{'authenticatorId':aid,'isUserVerified':True})
    A.click('#lockGo'); A.wait_for_timeout(900)
    ok('свой палец: открылось', A.is_hidden('#lockPage') and not A.evaluate("document.documentElement.classList.contains('locked')") and A.evaluate("getComputedStyle(document.getElementById('app')).visibility")=='visible')
    ok('страница та же, вход не слетел', A.evaluate("APP_SERVER.myId()")==uid)
    # запуск со своим пальцем: открывается само, без нажатий
    A.reload(); A.wait_for_timeout(1800)
    ok('свой палец при запуске: открылось само', A.is_hidden('#lockPage') and not A.evaluate("document.documentElement.classList.contains('locked')"))
    # вернулись через долгое время
    A.evaluate("APP_LOCK._idle(0)"); cdp.send('WebAuthn.setUserVerified',{'authenticatorId':aid,'isUserVerified':False})
    A.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'));")
    A.wait_for_timeout(50); A.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange'));"); A.wait_for_timeout(900)
    ok('вернулись после перерыва: снова замок', A.is_visible('#lockPage'))
    # запасной путь: пароль
    with A.expect_navigation(): A.click('#lockPass')
    A.wait_for_timeout(1200)
    ok('«Войти по паролю»: замок снят, открыт экран входа', A.is_hidden('#lockPage') if A.locator('#lockPage').count() else True)
    ok('экран входа по паролю', A.is_visible('#auLogin') and A.evaluate("APP_LOCK.on()") is False)
    A.fill('#auLEmail','mekan@test.tm'); A.fill('#auLPass','Mekan2026'); A.wait_for_timeout(80)
    with A.expect_navigation(): A.click('#auLGo')
    A.wait_for_timeout(1000)
    ok('по паролю вошли в ту же страницу, замка нет', A.evaluate("APP_SERVER.myId()")==uid and A.locator('#lockPage:visible').count()==0)
    # выключение
    cdp.send('WebAuthn.setUserVerified',{'authenticatorId':aid,'isUserVerified':True})
    A.evaluate("APP_SETTINGS.open()"); A.wait_for_timeout(400); A.click('#stLock'); A.wait_for_timeout(1200); ok('включили снова', A.evaluate("APP_LOCK.on()") is True)
    A.click('#stLock'); A.wait_for_timeout(300); ok('выключили: замка нет', A.evaluate("APP_LOCK.on()") is False and A.get_attribute('#stLock','aria-checked')=='false')
    A.reload(); A.wait_for_timeout(900); ok('после выключения запуск без замка', A.locator('#lockPage:visible').count()==0)
    # замок чужой страницы снимается
    A.evaluate("localStorage.setItem('lock.on','someone-else'); localStorage.setItem('lock.id','AAAA')"); A.reload(); A.wait_for_timeout(1200)
    ok('замок от другой страницы снимается сам', A.locator('#lockPage:visible').count()==0 and A.evaluate("APP_LOCK.on()") is False)
    # устройство без отпечатка
    N,_,_=user(finger=False); register(N,'nofinger@test.tm'); N.evaluate("APP_SETTINGS.open()"); N.wait_for_timeout(400); N.click('#stLock'); N.wait_for_timeout(900)
    ok('без отпечатка в телефоне: замок не включается', N.evaluate("APP_LOCK.on()") is False and N.get_attribute('#stLock','aria-checked')=='false')
    # планшет
    T,tc,ta=user(800,1280); register(T,'tab@test.tm'); T.evaluate("APP_SETTINGS.open()"); T.wait_for_timeout(400); T.click('#stLock'); T.wait_for_timeout(1200)
    tc.send('WebAuthn.setUserVerified',{'authenticatorId':ta,'isUserVerified':False}); T.reload(); T.wait_for_timeout(1400)
    bx=T.locator('#lockPage').bounding_box(); gb=T.locator('#lockGo').bounding_box()
    ok('планшет: замок на весь экран', bx and bx['width']>=799 and bx['height']>=1279, str(bx))
    ok('планшет: кнопка по центру и на экране', gb and abs((gb['x']+gb['width']/2)-400)<3 and gb['y']+gb['height']<1280, str(gb))
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
