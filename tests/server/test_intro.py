from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8779','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8779/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def shops(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}').get('shops',[])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844,url=U):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(400); return pg
    A=user()
    ok('у нового человека без страницы карточки нет', A.locator('#intro').count()==0)
    A.evaluate("localStorage.setItem('intro.test','1');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))"); A.reload(); A.wait_for_timeout(1600)
    ok('при запуске появилась карточка', A.is_visible('#intro') and A.is_visible('#inGo') and A.is_visible('#inSkip'))
    t1=A.inner_text('#intro .in-text strong'); ok('первая карточка — про DaiFu', t1=='Скажите DaiFu, что нужно', t1); A.screenshot(path='shots/intro1.png')
    A.click('#inSkip'); A.wait_for_timeout(500); ok('«Пропустить» закрывает', A.locator('#intro').count()==0)
    A.reload(); A.wait_for_timeout(1600); ok('в той же сессии второй раз не показывается', A.locator('#intro').count()==0)
    seen=[t1]
    for k in range(4):
        A.evaluate("sessionStorage.removeItem('intro.done')"); A.reload(); A.wait_for_timeout(1600); seen.append(A.inner_text('#intro .in-text strong'))
        if k==0: A.wait_for_timeout(600); A.screenshot(path='shots/intro2.png')
        if k==2: A.screenshot(path='shots/intro3.png')
    ok('каждый запуск — новая карточка', len(set(seen))==5, seen)
    A.click('#inGo'); A.wait_for_timeout(700); ok('карточка «Каналы и группы» открывает каналы', A.is_visible('#groups'), ''); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    A.evaluate("sessionStorage.removeItem('intro.done')"); A.reload(); A.wait_for_timeout(1600)
    ok('у раздела есть картинка и перечень сообществ', A.locator('#intro .in-art img').count()==1 and 'Внутри:' in A.inner_text('#intro .in-text p'), A.inner_text('#intro .in-text p'))
    name=A.inner_text('#intro .in-text strong'); A.click('#inGo'); A.wait_for_timeout(600)
    ok('«Открыть» ведёт в этот раздел', A.locator('#intro').count()==0 and A.is_visible('#comm') and A.inner_text('#cmTitle')==name, A.inner_text('#cmTitle'))
    A.evaluate("sessionStorage.removeItem('intro.done')"); A.reload(); A.wait_for_timeout(1600); A.wait_for_timeout(6200); ok('сама уходит через 6 секунд', A.locator('#intro').count()==0)
    A.evaluate("sessionStorage.removeItem('intro.done')"); A.reload(); A.wait_for_timeout(1600); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(500); ok('«Назад» закрывает карточку', A.locator('#intro').count()==0)
    A.evaluate("sessionStorage.removeItem('intro.done')"); A.reload(); A.wait_for_timeout(1600); A.click('#inOff'); A.wait_for_timeout(500)
    A.evaluate("sessionStorage.removeItem('intro.done')"); A.reload(); A.wait_for_timeout(1600); ok('«Не показывать» выключает насовсем', A.locator('#intro').count()==0 and A.evaluate("localStorage.getItem('intro.off')")=='1')
    A.evaluate("localStorage.removeItem('intro.off');sessionStorage.removeItem('intro.done')"); A.goto(U+'?r=abc'); A.wait_for_timeout(1600); ok('по ссылке карточка не мешает', A.locator('#intro').count()==0)
    n=A.evaluate("window.APP_INTRO.cards().length"); ok('всего карточек: 22 раздела и 5 возможностей', n==27, n)
    T=user(800,1280); T.evaluate("localStorage.setItem('intro.test','1');localStorage.setItem('intro.at','4');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))"); T.reload(); T.wait_for_timeout(2200); T.screenshot(path='shots/intro_tab.png'); ok('на планшете карточка не шире 400', T.evaluate("document.querySelector('.in-card').getBoundingClientRect().width")<=400)
    print('ошибки страницы:',errs); bad+=len(errs)
    b.close()
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'BAD %d'%bad)
