from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8837','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8837/index.html'; bad=0; errs=[]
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
    MOCK="""Object.defineProperty(navigator,'permissions',{value:{query:function(q){return Promise.resolve({state:{microphone:'granted',camera:'denied',geolocation:'prompt'}[q.name]||'prompt'});}},configurable:true});
      Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:function(ok){setTimeout(function(){ok({coords:{latitude:37.9,longitude:58.4}});},30);}},configurable:true});"""
    A=user(); A.add_init_script(MOCK); A.reload(); A.wait_for_timeout(1500); page(A,'Мерет','meret')
    A.evaluate("window.APP_FEED.go('me')"); A.wait_for_timeout(500)
    ok('в «Я» справа вверху шестерёнка «Настройки»', A.is_visible('#pfSettings') and 'Настройки' in A.inner_text('#pfSettings'))
    A.click('#pfSettings'); A.wait_for_timeout(500)
    ok('экран настроек открыт: фото, имя и @имя сверху', A.is_visible('#settings') and 'Мерет' in A.inner_text('#stProfile') and '@meret' in A.inner_text('#stProfile'))
    ok('под настройками ничего не просвечивает', A.evaluate("getComputedStyle(document.querySelector('.cosmos')).display")!='none')
    rows=A.locator('#settings .st-row .st-tt').all_inner_texts()
    ok('строки по группам', rows==['Мой профиль','Кто видит мою страницу','Звонки', 'Мои номера', 'Кто может мне звонить','Мои заказы','Кошелёк','Пригласить друзей','Уведомления','Проверить уведомления','Голос DaiFu','Открытия при запуске','Память приложения','Микрофон','Камера','Геопозиция','С чего начать','Условия и правила','Безопасные сделки','Вход по отпечатку или лицу', 'Пароль для входа','Выйти','Удалить учётную запись'] and 'Доступ' in A.inner_text('#settings') and 'Помощь' in A.inner_text('#settings'), rows)
    ok('разрешения с состоянием', A.inner_text('#st-mic .st-ts')=='Разрешено' and A.inner_text('#st-cam .st-ts')=='Выключено' and A.inner_text('#st-geo .st-ts')=='Спросит')
    ok('версия внизу', 'версия ' in A.inner_text('#stVer'))
    A.screenshot(path='shots/settings.png'); A.evaluate("document.getElementById('stBody').scrollTop=9999"); A.wait_for_timeout(300); ok('прокручивается до «Удалить»', A.evaluate("document.getElementById('stBody').scrollTop")>200); A.screenshot(path='shots/settings2.png'); A.evaluate("document.getElementById('stBody').scrollTop=0")
    A.click('#st-cam'); A.wait_for_timeout(300); ok('выключенная камера — подсказка, как включить', 'настройках телефона' in A.inner_text('#toast'))
    A.click('#st-geo'); A.wait_for_timeout(400); ok('геопозиция: спросили — разрешено', A.inner_text('#st-geo .st-ts')=='Разрешено')
    A.evaluate("window.APP_PUSH.enable=function(){return Promise.resolve(true)}; window.APP_PUSH.state=function(){return window.__on?'on':'off'}; window.APP_PUSH.off=function(){window.__on=false;return Promise.resolve()}; 0")
    A.evaluate("window.APP_PUSH.enable=function(){window.__on=true;return Promise.resolve(true)}; 0")
    A.click('#stPush'); A.wait_for_timeout(300); ok('уведомления: переключатель включается', 'on' in A.get_attribute('#stPush','class'))
    A.click('#stPush'); A.wait_for_timeout(300); ok('и выключается', 'on' not in A.get_attribute('#stPush','class'))
    A.click('#stSafe'); A.wait_for_timeout(500); ok('«Безопасные сделки» открывают нужный раздел', A.get_attribute('#tvFrame','src')=='terms.html#safe'); A.evaluate('window.APP_NAV.back()'); A.wait_for_timeout(200); A.click('#stTerms'); A.wait_for_timeout(500); ok('условия открываются поверх', A.is_visible('#termsView')); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('назад — снова настройки', A.is_hidden('#termsView') and A.is_visible('#settings'))
    A.click('#stVoice'); A.wait_for_timeout(400); ok('голос DaiFu открывается', A.is_visible('#voiceSheet') and A.is_hidden('#settings')); A.click('#vsDone'); A.wait_for_timeout(300)
    A.click('#pfSettings'); A.wait_for_timeout(300); A.click('#stMe'); A.wait_for_timeout(400); ok('«Мой профиль» открывает изменение страницы', A.is_visible('#meEdit')); A.click('#meEditClose'); A.wait_for_timeout(300)
    A.click('#pfSettings'); A.wait_for_timeout(300); A.click('#stLogout'); A.wait_for_timeout(500); ok('«Выйти» — окно выхода', A.is_visible('#outAsk')); A.click('#outNo')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('назад закрывает настройки', A.is_hidden('#settings') and A.is_visible('#me'))
    ok('ошибок нет', not errs, errs[:3])
finally:
    srv.terminate()
print('ошибок:', bad)
