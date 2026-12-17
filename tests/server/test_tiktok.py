from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8802','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8802/index.html'; bad=0; errs=[]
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
        pg.evaluate("localStorage.setItem('orb.told','true')"+(';'+extra if extra else '')); pg.reload(); pg.wait_for_timeout(1500); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('.pf-main'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret')
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Автосервис',sub:'Автоэлектрика'})"); A.wait_for_timeout(250)
    for _ in range(14):
        if A.is_visible('#poWhere'): break
        A.click('#poSkip'); A.wait_for_timeout(80)
    A.click('#poSend'); A.wait_for_timeout(1200); A.evaluate("window.APP_FEED.fresh()"); A.wait_for_timeout(1200)
    ok('верхняя строка: «+» слева, 4 вкладки, лупа и флажок справа', A.is_visible('#fdNew') and A.locator('#fdTabs button').all_inner_texts()==['Друзья','Подписки','Для вас','Акции'] and A.is_visible('#fdFind') and A.is_visible('#fdSaved'))
    ok('открыта «Для вас»', A.locator('#fdTabs .on').inner_text()=='Для вас')
    s=A.locator('.fd-post').first.locator('.fd-tt'); ok('колонка как в TikTok: автор, лайк, комментарии, избранное, поделиться', s.locator('.fd-ava').count()==1 and s.locator('.fd-like').count()==1 and s.locator('.fd-cmt').count()==1 and s.locator('.fd-save').count()==1 and s.locator('.fd-share').count()==1)
    ok('на свою публикацию «+» подписки нет', A.locator('.fd-post').first.locator('.fd-follow:visible').count()==0)
    A.screenshot(path='shots/tt_a.png')
    B=user(); sync(A,B); B.reload(); B.wait_for_timeout(1200); page(B,'Айлар','aylar'); B.reload(); B.wait_for_timeout(1800)
    c=B.locator('.fd-post').first
    ok('у чужой публикации есть «+»', c.locator('.fd-follow:visible').count()==1)
    c.locator('.fd-follow').click(); B.wait_for_timeout(700); ok('подписка: «+» исчезает, запись в базе', c.locator('.fd-follow:visible').count()==0 and len(D(B).get('follows',[]))==1)
    bx=c.bounding_box(); x,y=bx['x']+bx['width']/2, bx['y']+bx['height']*0.35
    B.mouse.click(x,y); B.wait_for_timeout(120); B.mouse.click(x,y); B.wait_for_timeout(250); ok('двойное касание: вспышка сердца', B.locator('.fd-burst').count()==1); B.screenshot(path='shots/tt_like.png'); B.wait_for_timeout(1000)
    ok('лайк: красное сердце и 1', c.locator('.fd-like.on').count()==1 and c.locator('.fd-like .fd-n').inner_text()=='1')
    c.locator('.fd-save').click(); B.wait_for_timeout(700); ok('в избранное: флажок жёлтый и 1', c.locator('.fd-save.on').count()==1 and c.locator('.fd-save .fd-n').inner_text()=='1')
    c.locator('.fd-share').click(); B.wait_for_timeout(700); ok('поделиться считает', c.locator('.fd-share .fd-n').inner_text()=='1')
    c.locator('.fd-cmt').click(); B.wait_for_timeout(700); ok('комментарии открываются шторкой, сфера прячется', B.is_visible('#fdSheet') and 'Будьте первым' in B.inner_text('#fdSheetList') and B.is_hidden('#orb'))
    B.fill('#fdSheetIn','ты дебил'); B.click('#fdSheetSend'); B.wait_for_timeout(800); ok('грубость не проходит', 'fdSheetIn' and len([k for k in D(B).get('post_comments',[])])==0)
    B.fill('#fdSheetIn','Хороший мастер, рекомендую!'); B.click('#fdSheetSend'); B.wait_for_timeout(1200)
    ok('комментарий появился с именем', 'Айлар' in B.inner_text('#fdSheetList') and 'Хороший мастер' in B.inner_text('#fdSheetList') and 'Комментарии · 1' in B.inner_text('#fdSheetTitle')); B.screenshot(path='shots/tt_cm.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); ok('«назад» закрывает шторку, число под облачком 1', B.is_hidden('#fdSheet') and c.locator('.fd-cmt .fd-n').inner_text()=='1')
    B.click('#fdSaved'); B.wait_for_timeout(400); ok('флажок наверху показывает избранное', B.locator('.fd-post').count()==1 and B.locator('#fdSaved.on').count()==1)
    B.click('#fdSaved'); B.wait_for_timeout(300)
    B.click('#fdTabs >> text="Подписки"'); B.wait_for_timeout(400); ok('«Подписки»: публикация того, на кого подписан', B.locator('.fd-post').count()==1)
    B.click('#fdTabs >> text="Акции"'); B.wait_for_timeout(300); ok('«Акции» пока пустые с объяснением', B.locator('.fd-post').count()==0 and 'Акций пока нет' in B.inner_text('#fdList'))
    B.click('#fdTabs >> text="Друзья"'); B.wait_for_timeout(600); ok('«Друзья» без переписки — подсказка', 'публикации друзей' in B.inner_text('#fdList'))
    B.click('#fdTabs >> text="Для вас"'); B.wait_for_timeout(300)
    B.reload(); B.wait_for_timeout(2200); c=B.locator('.fd-post').first
    ok('после перезахода всё на месте', c.locator('.fd-like.on').count()==1 and c.locator('.fd-save.on').count()==1 and c.locator('.fd-follow:visible').count()==0 and c.locator('.fd-cmt .fd-n').inner_text()=='1')
    sync(B,A); A.reload(); A.wait_for_timeout(2000); A.locator('.fd-post').first.locator('.fd-cmt').click(); A.wait_for_timeout(800)
    act=A.locator('.fd-cm-act').first; ok('автор публикации может удалить чужой комментарий', act.inner_text()=='Удалить')
    act.click(); A.wait_for_timeout(200); act.click(); A.wait_for_timeout(800); ok('удалён', len(D(A).get('post_comments',[]))==0)
    A.click('#fdSheetClose'); A.wait_for_timeout(200)
    A.click('#fdFind'); A.wait_for_timeout(400); ok('лупа открывает поиск', A.is_visible('#comm') and A.evaluate("document.activeElement.id")=='cmFind')
    O=user("localStorage.setItem('fake.nofeed','1')"); sync(A,O); O.reload(); O.wait_for_timeout(2000)
    ok('без 14-feed.txt: лайк есть, остальное спрятано', O.locator('.fd-post .fd-like:visible').count()>=1 and O.locator('.fd-post .fd-cmt:visible').count()==0 and O.locator('.fd-post .fd-save:visible').count()==0)
    ok('вбок не ползёт', B.evaluate("document.documentElement.scrollWidth-innerWidth")==0)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally: srv.terminate()
print('ошибок:',bad)
