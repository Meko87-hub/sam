from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8843','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8843/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files','fake.seq'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.grant_permissions(['clipboard-read','clipboard-write'])
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_n'); A.wait_for_timeout(600)
    pl=A.locator('#pfSub ~ .nm')
    ok('своя страница: под именем табличка с номером', pl.count()==1 and pl.is_visible() and pl.inner_text().strip()=='482 177 3055', pl.inner_text() if pl.count() else '')
    ok('номер основателя — золотая табличка', 'founder' in (pl.get_attribute('class') or ''))
    pb=pl.bounding_box(); ok('табличка по центру и в пределах экрана', pb and abs((pb['x']+pb['width']/2)-195)<12 and pb['x']>=0 and pb['x']+pb['width']<=390 and pb['height']>=36, str(pb))
    A.screenshot(path='/home/claude/wip/num_me.png')
    pl.click(); A.wait_for_timeout(300); ok('нажатие копирует номер', A.evaluate("navigator.clipboard.readText()")=='482 177 3055')
    (A.click('#meClose') if A.is_visible('#meClose') else A.evaluate('window.APP_NAV.back()')); A.wait_for_timeout(300)
    B=user(800,1280); sync(A,B); page(B,'Айна','ayna_n'); B.wait_for_timeout(600)
    pb2=B.locator('#pfSub ~ .nm'); ok('у второго человека свой номер, другой', pb2.inner_text().strip()=='712 592 7337', pb2.inner_text() if pb2.count() else '')
    sync(B,A); A.reload(); A.wait_for_timeout(900)
    A.evaluate("APP_CHAT.open()"); A.wait_for_timeout(600)
    ok('в поиске подсказка про номер', 'номер' in A.get_attribute('#peQ','placeholder'))
    A.fill('#peQ','7125'); A.wait_for_timeout(500); ok('часть номера: просим ввести все 10 цифр', A.is_visible('#peEmpty') and '10 цифр' in A.inner_text('#peEmpty') and 'Осталось: 6' in A.inner_text('#peEmpty') and A.locator('#peList .pe-row').count()==0, A.inner_text('#peEmpty'))
    A.fill('#peQ','712 592 7337'); A.wait_for_timeout(900); r=A.locator('#peList .pe-row')
    ok('полный номер с пробелами: человек найден, номер в строке', r.count()==1 and 'Айна' in r.inner_text() and '712 592 7337' in r.inner_text() and '@ayna_n' in r.inner_text(), r.inner_text() if r.count() else A.inner_text('#peEmpty'))
    A.screenshot(path='/home/claude/wip/num_find.png')
    A.fill('#peQ','7125927338'); A.wait_for_timeout(900); ok('неверный номер: «никого нет»', A.locator('#peList .pe-row').count()==0 and 'По этому номеру никого нет' in A.inner_text('#peEmpty'), A.inner_text('#peEmpty'))
    A.fill('#peQ','ayna'); A.wait_for_timeout(900); ok('поиск по имени работает как раньше', A.locator('#peList .pe-row').count()==1)
    A.fill('#peQ','7125927337'); A.wait_for_timeout(900); A.click('#peList .pe-row'); A.wait_for_timeout(900)
    pa=A.locator('#pfSub ~ .nm'); ok('на чужой странице виден её номер', pa.count()==1 and pa.is_visible() and pa.inner_text().strip()=='712 592 7337', pa.inner_text() if pa.count() else '')
    A.screenshot(path='/home/claude/wip/num_other.png')
    A.evaluate("localStorage.setItem('fake.no47','1')"); A.reload(); A.wait_for_timeout(900); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(900)
    ok('без файла 47 таблички нет и ошибок нет', A.locator('#pfSub ~ .nm').count()==0 or A.locator('#pfSub ~ .nm').is_hidden())
    ok('ошибок на странице нет', not errs, errs[:3])
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
