from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8799','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8799/index.html'; bad=0; errs=[]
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
    A=user(); page(A,'Мерет','meret'); A.evaluate("localStorage.setItem('app.hand','left')")
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(500)
    ok('крестика на своей странице нет', A.is_hidden('#meClose'))
    bs=A.locator('#pfActions .pf-rb').evaluate_all("e=>e.map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.y),Math.round(r.x)]})")
    tb=A.locator('#pfStats').bounding_box(); ok('кнопки в один ряд под цифрами, не поверх вкладок', len(set(y for y,x in bs))==1 and bs[0][0]>tb['y']+tb['height'] and A.locator('#pfRail .pf-rb').count()==0, bs)
    ok('под «Я» ничего не просвечивает: тёмная подложка на месте', A.evaluate("(()=>{const c=document.querySelector('.cosmos');const s=getComputedStyle(c);return s.display!=='none'&&s.visibility==='visible'&&s.opacity==='1'&&s.backgroundColor==='rgb(1, 3, 12)'})()"))
    rail=A.locator('#pfActions .pf-rl').all_inner_texts(); ok('под цифрами кошелёк, купоны и запросы', rail==['Кошелёк','Мои купоны','Мои запросы'], rail)
    r_n=A.locator('#pfName').bounding_box(); r_e=A.locator('#pfEdit').bounding_box()
    ok('карандаш справа от имени, маленький', A.is_visible('#pfEdit') and r_e['x']>r_n['x']+r_n['width']-2 and abs((r_e['y']+r_e['height']/2)-(r_n['y']+r_n['height']/2))<10 and r_e['width']<=34)
    ri=A.locator('#pfInvite').bounding_box(); ro=A.locator('#pfSettings').bounding_box()
    ok('шестерёнка слева вверху, «Пригласить» справа вверху', ro['x']<60 and ri['x']>300 and ri['y']<120 and ro['y']<120, (ri,ro))
    A.screenshot(path='shots/me_top.png')
    A.click('#pfEdit'); A.wait_for_timeout(300); ok('карандаш открывает настройку страницы', A.is_visible('#meEdit')); A.click('#meEditClose'); A.wait_for_timeout(300)
    A.click('#pfInvite'); A.wait_for_timeout(700); ok('«Пригласить» = приглашение и «поделиться»', A.is_visible('#invite') and 'поделиться' in A.inner_text('#invTitle').lower()); A.click('#invX'); A.wait_for_timeout(200)
    # гость: выход предупреждает
    A.click('#pfSettings'); A.wait_for_timeout(400); A.click('#stLogout'); A.wait_for_timeout(400)
    ok('гость: предупреждение и «Привязать номер»', A.is_visible('#outAsk') and 'Сначала сохраните' in A.inner_text('#outTitle') and A.is_visible('#outLink') and A.inner_text('#outYes')=='Всё равно выйти')
    A.screenshot(path='shots/me_out_guest.png')
    A.click('#outNo'); A.wait_for_timeout(200); ok('«Отмена» ничего не делает', A.is_hidden('#outAsk') and A.is_visible('#settings')); A.click('#stBack'); A.wait_for_timeout(200)
    # регистрируемся и выходим
    A.evaluate("APP_AUTH.open({join:true})"); A.wait_for_timeout(200); A.click('#auTabs [data-m=phone]'); A.fill('#auPhone','65123456'); (A.is_checked('#auTerms') or A.check('#auTerms')); A.click('#auGo'); A.wait_for_timeout(400); A.fill('#auOtp','123456'); A.wait_for_timeout(600)
    A.click('#auRegion .au-chip >> text=Ашхабад'); A.wait_for_timeout(100)
    if A.locator('#auCity .au-chip').count(): A.click('#auCity .au-chip >> nth=0')
    A.click('#auDone'); A.wait_for_timeout(600)
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(400); A.click('#pfSettings'); A.wait_for_timeout(400); A.click('#stLogout'); A.wait_for_timeout(400)
    ok('зарегистрирован: «Выйти из СЭМ?» с подсказкой номера', A.inner_text('#outTitle')=='Выйти из СЭМ?' and '+993' in A.inner_text('#outText') and '56' in A.inner_text('#outText') and A.is_hidden('#outLink'), A.inner_text('#outText'))
    A.screenshot(path='shots/me_out.png')
    oldid=lst(A,'sam.session')['id']
    A.click('#outYes'); A.wait_for_timeout(2500)
    ok('после выхода — первый экран входа, приложение не закрылось', A.is_visible('#auth') and A.is_visible('#auStart') and A.locator('#auLater').count()==0)
    ok('личное стёрто, настройки остались', lst(A,'me.profile') is None and A.evaluate("localStorage.getItem('app.hand')")=='left')
    (A.is_visible('#auPhone') or A.click('#auTabs [data-m=phone]')); A.fill('#auPhone','65123456'); (A.is_checked('#auTerms') or A.check('#auTerms')); A.click('#auGo'); A.wait_for_timeout(400); A.fill('#auOtp','123456'); A.wait_for_timeout(2500)
    ok('вошли снова по номеру — та же запись', lst(A,'sam.session')['id']==oldid)
    # ссылка друга открывает его страницу
    F=user(); sync(A,F); F.goto(U+'?invite=meret'); F.wait_for_timeout(1500)
    ok('по ссылке друга сразу открывается его страница', F.is_visible('#me') and F.inner_text('#pfName')=='Мерет' and F.is_visible('#meClose'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
