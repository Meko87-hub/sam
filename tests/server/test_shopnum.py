from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8853','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8853/index.html'; bad=0; errs=[]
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
    def page(pg,name,handle,city='Ашхабад'):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity',city); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_s'); A.wait_for_timeout(500); B=user(); sync(A,B); page(B,'Айна','ayna_s'); B.wait_for_timeout(500)
    bid=[x for x in D(B)['people'] if x['handle']=='ayna_s'][0]['id']; now='2026-12-24T01:00:00.000Z'
    def shop(i,name,at): return {'id':i,'owner':bid,'created_at':at,'name':name,'kind':'cafe','items':[{'t':'Плов','p':'30'}],'city':'Ашхабад','area':'','mode':'place','about':'','hours':'','photo':''}
    d=D(B); d.setdefault('shops',[]).extend([shop('shop-1','Кафе «Айна»','2026-12-01T01:00:00.000Z'),shop('shop-2','Пекарня «Айна»','2026-12-02T01:00:00.000Z')]); B.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    B.reload(); B.wait_for_timeout(1500)
    ok('у хозяйки две страницы дел', B.evaluate("window.APP_BIZ.pages().length")==2)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-1'})[0])"); B.wait_for_timeout(900)
    pl=B.locator('#bizView .bz-hero .nm')
    ok('первая страница дела: зелёная табличка с рабочим номером', pl.count()==1 and pl.is_visible() and 'biz' in pl.get_attribute('class') and pl.inner_text().replace('\n',' ').strip()=='101 11 391 6284', pl.inner_text() if pl.count() else '')
    ok('подсказки «нет номера» у неё нет', B.is_hidden('#bvNoNum'))
    pb=pl.bounding_box(); ok('табличка по центру и удобна пальцу', pb and abs((pb['x']+pb['width']/2)-195)<14 and pb['height']>=36, str(pb))
    B.screenshot(path='/home/claude/wip/shopnum_own.png')
    pl.click(); B.wait_for_timeout(400); B.click('#nsCopy'); B.wait_for_timeout(300); ok('нажатие копирует номер', B.evaluate("navigator.clipboard.readText()")=='101 11 391 6284')
    B.click('#bizViewClose'); B.wait_for_timeout(300)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-2'})[0])"); B.wait_for_timeout(900)
    ok('вторая страница: таблички нет, хозяйке честная подсказка', B.locator('#bizView .bz-hero .nm').count()==1 and B.is_hidden('#bizView .bz-hero .nm') and B.is_visible('#bvNoNum') and 'подключить позже' in B.inner_text('#bvNoNum'))
    B.screenshot(path='/home/claude/wip/shopnum_none.png'); B.click('#bizViewClose'); B.wait_for_timeout(200)
    sync(B,A); A.reload(); A.wait_for_timeout(1300)
    def find(pg,q):
        pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',''); pg.fill('#peQ',q); pg.wait_for_timeout(1300)
    find(A,'391 6284'); r=A.locator('#peList .pe-shop')
    ok('поиск: 7 цифр в своём городе находят страницу дела', r.count()==1 and 'Кафе «Айна»' in r.inner_text() and 'Страница дела' in r.inner_text() and '101 11 391 6284' in r.inner_text() and A.is_hidden('#peEmpty'), r.inner_text() if r.count() else A.inner_text('#peEmpty'))
    A.screenshot(path='/home/claude/wip/shopnum_find.png')
    find(A,'101113916284'); r=A.locator('#peList .pe-shop'); ok('поиск: все 12 цифр находят страницу дела', r.count()==1)
    r.click(); A.wait_for_timeout(1200)
    ok('нажатие открывает страницу дела с номером; гостю подсказки хозяина не видны', A.is_visible('#bizView') and A.inner_text('#bvName')=='Кафе «Айна»' and A.is_visible('#bizView .bz-hero .nm') and A.is_hidden('#bvNoNum') and A.is_hidden('#bvOwner'))
    A.screenshot(path='/home/claude/wip/shopnum_guest.png'); A.click('#bizViewClose'); A.wait_for_timeout(300)
    find(A,'101113916285'); ok('чужого номера нет — понятное сообщение', A.locator('#peList .pe-shop').count()==0 and A.is_visible('#peEmpty'))
    # база без файла 49
    A.evaluate("localStorage.setItem('fake.no49','1')"); A.reload(); A.wait_for_timeout(1300)
    find(A,'101113916284'); ok('без файла 49 поиск не ломается', A.locator('#peList .pe-shop').count()==0 and A.is_visible('#peEmpty'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200)
    A.evaluate("window.APP_BIZ.view({id:'shop-1',name:'Кафе «Айна»',kind:'cafe',items:[],city:'Ашхабад',area:'',mode:'place',about:'',hours:'',photo:''})"); A.wait_for_timeout(900)
    ok('без файла 49 страница дела открывается, таблички нет', A.is_visible('#bizView') and A.is_hidden('#bizView .bz-hero .nm'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('всё ok' if not bad else 'ошибок: '+str(bad))
