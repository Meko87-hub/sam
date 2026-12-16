from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8801','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8801/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true');"+(';'+extra if extra else ''))
        pg.reload(); pg.wait_for_timeout(2600); return pg
    A=user()
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(200); A.click('.pf-main'); A.wait_for_timeout(200)
    A.fill('#meName','Мерет'); A.fill('#meCity','Ашхабад'); A.fill('#meHandle','meret'); A.wait_for_timeout(2300); A.click('#meEditClose'); A.click('#meClose'); A.wait_for_timeout(300)
    def post(t,c,s):
        A.evaluate("([t,c,s])=>window.APP_ADS.open({topic:t,comm:c,sub:s})",[t,c,s]); A.wait_for_timeout(250)
        for _ in range(14):
            if A.is_visible('#poWhere'): break
            A.click('#poSkip'); A.wait_for_timeout(80)
        A.click('#poSend'); A.wait_for_timeout(1100)
    post('auto','Автосервис','Автоэлектрика'); post('auto','Автосервис','Шиномонтаж'); post('jobs','Ищу работу','Водители')
    A.evaluate("window.APP_FEED.fresh()"); A.wait_for_timeout(1500)
    cats=A.locator('.fd-cat').all_inner_texts(); ok('категории: Для вас, потом темы по числу публикаций', cats==['Для вас','Авто','Работа'], str(cats))
    ok('выбрана «Для вас», 3 публикации и конец ленты', A.locator('.fd-cat.on').inner_text()=='Для вас' and A.locator('.fd-post').count()==3 and A.locator('.fd-endcard').count()==1)
    A.screenshot(path='shots/feed_cats.png')
    A.click('.fd-cat >> text="Работа"'); A.wait_for_timeout(300); ok('«Работа» оставляет своё', A.locator('.fd-post').count()==1 and 'водители' in A.inner_text('.fd-post').lower())
    A.reload(); A.wait_for_timeout(2600); ok('выбранная категория запоминается', A.locator('.fd-cat.on').inner_text()=='Работа')
    A.click('.fd-cat >> text="Для вас"'); A.wait_for_timeout(300)
    c=A.locator('.fd-post').first; bx=c.bounding_box(); x,y=bx['x']+bx['width']/2, bx['y']+bx['height']*0.35
    A.mouse.click(x,y); A.wait_for_timeout(120); A.mouse.click(x,y); A.wait_for_timeout(250)
    ok('двойное касание: вспышка звезды', A.locator('.fd-burst').count()==1); A.screenshot(path='shots/feed_star.png'); A.wait_for_timeout(1200)
    ok('звезда поставлена и сохранена', A.locator('.fd-post').first.locator('.fd-star.on').count()==1 and A.locator('.fd-post').first.locator('.fd-n').inner_text()=='1' and len(D(A).get('post_stars',[]))==1)
    A.locator('.fd-post').first.locator('.fd-star').click(); A.wait_for_timeout(600); ok('касание по звезде снимает её', A.locator('.fd-post').first.locator('.fd-star.on').count()==0 and len(D(A).get('post_stars',[]))==0)
    A.mouse.click(x,y); A.wait_for_timeout(600); ok('одно касание звезду не ставит', len(D(A).get('post_stars',[]))==0)
    A.locator('.fd-post').first.locator('.fd-star').click(); A.wait_for_timeout(500); ok('звезда запоминает тему для «Для вас»', sum(json.loads(A.evaluate("localStorage.getItem('feed.likes')")).values())==1)
    A.reload(); A.wait_for_timeout(2800); ok('после перезахода звезда видна', A.locator('.fd-star.on').count()==1)
    O=user("localStorage.setItem('fake.nopstar','1')"); 
    ok('без SQL звёзд кнопка звезды прячется', O.locator('.fd-star:visible').count()==0)
    E=user("localStorage.setItem('fake.db',JSON.stringify({}))"); ok('пустая лента: одна карточка-приглашение без конца ленты', E.locator('.fd-endcard').count()==0 and E.locator('.fd-card').count()>=1)
    ok('вбок не ползёт', A.evaluate("document.documentElement.scrollWidth-innerWidth")==0)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally: srv.terminate()
print('ошибок:',bad)
