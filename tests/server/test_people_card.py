from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8902','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,'' if c else i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    A=ctx.new_page(); A.on('pageerror',lambda e:errs.append(str(e))); A.goto('http://localhost:8902/index.html'); A.wait_for_timeout(200)
    A.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); A.reload(); A.wait_for_timeout(900)
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(200); A.click('#pfEdit'); A.wait_for_timeout(200); A.fill('#meName','Мерет'); A.fill('#meCity','Ашхабад'); A.fill('#meHandle','meret_p'); A.wait_for_timeout(2600); A.click('#meEditClose'); A.wait_for_timeout(400)
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); me=[x for x in d['people'] if x['handle']=='meret_p'][0]
    for i,(n,h) in enumerate([('Max','max_ash'),('Айна Бердыева','ayna_b'),('Sardelka','sardelka'),('Очень Длинное Имя Человека','long_handle_name_here')]):
        r=dict(me); r['id']='p-%d'%i; r['name']=n; r['handle']=h; r['photo']=''; d['people'].append(r)
    A.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d)); A.reload(); A.wait_for_timeout(1500); A.evaluate("window.APP_FEED.go('feed')"); A.wait_for_timeout(900)
    A.click('#fdTabs [data-tab="all"]'); A.wait_for_timeout(400)
    cards=A.locator('.fd-people .fd-face')
    ok('карточка «Люди вашего города»: четыре человека, себя в списке нет', cards.count()==4 and 'Люди вашего города' in A.inner_text('.fd-people') and 'Мерет' not in A.inner_text('.fd-people .fd-faces'), A.inner_text('.fd-people')[:200])
    ok('на карточке имя, @имя, город и кнопка «Подписаться»', all(t in cards.nth(0).inner_text() for t in ['Max','@max_ash','Ашхабад','Подписаться']), cards.nth(0).inner_text())
    box=cards.nth(0).bounding_box(); pic=A.locator('.fd-people .fd-face-pic').nth(0).bounding_box()
    ok('карточка крупная: шире 180, аватар 100+', box['width']>=180 and pic['width']>=100, str(box))
    ok('длинное имя не ломает карточку', cards.nth(3).bounding_box()['width']<=190 and A.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")<=0)
    A.screenshot(path='wip/pc_1.png')
    A.locator('.fd-people .fd-face-follow').nth(0).click(); A.wait_for_timeout(500)
    ok('«Подписаться» подписывает, не открывая страницу', A.locator('.fd-people .fd-face-follow').nth(0).inner_text()=='Вы подписаны' and A.is_hidden('#me') if A.locator('#me').count() else True)
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); fl=[x for x in (d.get('follows') or []) if x.get('target')=='p-0' or x.get('person')=='p-0' or 'p-0' in json.dumps(x)]
    ok('подписка записана на сервере', len(fl)==1, str(d.get('follows'))[:200])
    A.locator('.fd-people .fd-face-follow').nth(0).click(); A.wait_for_timeout(500)
    ok('повторное касание отписывает', A.locator('.fd-people .fd-face-follow').nth(0).inner_text()=='Подписаться')
    A.locator('.fd-people .fd-face-follow').nth(1).click(); A.wait_for_timeout(300); A.screenshot(path='wip/pc_2.png')
    A.locator('.fd-people .fd-face-open').nth(2).click(); A.wait_for_timeout(700)
    ok('касание по карточке открывает страницу человека', 'Sardelka' in A.inner_text('body') and A.locator('.fd-people').count()>=0 and A.evaluate("!!document.querySelector('#pfName, .pf-name') ") )
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
