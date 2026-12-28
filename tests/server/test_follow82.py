from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8885','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8885/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def sync(a,b):
    for k in ('fake.db','fake.files','fake.seq'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.grant_permissions(['clipboard-read','clipboard-write'])
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1'); localStorage.removeItem('fake.no77')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_v'); A.wait_for_timeout(500); B=user(); sync(A,B); page(B,'Айна','ayna_v'); B.wait_for_timeout(500)
    import datetime
    d=D(B); bid=[x for x in d['people'] if x['handle']=='ayna_v'][0]['id']; aid=[x for x in d['people'] if x['handle']=='meret_v'][0]['id']
    cid='c-0001'; d['people'].append({'id':cid,'name':'Довлет','handle':'dovlet_s','city':'Ашхабад','photo':''})
    mk=lambda i,o,n,k,items: {'id':i,'owner':o,'created_at':'2026-12-01T01:00:00.000Z','name':n,'kind':k,'items':items,'country':'Туркменистан','city':'Ашхабад','area':'Мир 2','mode':'place','about':'','hours':'','photo':'','places':[]}
    d['shops']=[mk('shop-s',bid,'Салон «Гунча»','barber',[{'t':'Стрижка','p':'80'},{'t':'Окрашивание','p':'300'}]), mk('shop-v',bid,'Ресторан «Айна»','restaurant',[{'t':'Плов','p':'30'}]), mk('shop-w',cid,'Зал «Довлет»','restaurant',[{'t':'Шашлык','p':'40'}])]
    d['dine_appt']={'shop-s':True}; d['dine_evt']={'shop-v':True,'shop-w':True}; d['dine_book']={'shop-v':True}; d['dine_cfg']={}
    d['dine_sched']={'shop-s':{'days':[0,1,2,3,4,5,6],'from':'09:00','to':'18:00','step':60,'cap':1,'tz':0,'dur':{}}}
    ven=lambda bp: {'nohall':False,'seats':300,'banquet':300,'events':['wedding'],'feats':[],'cuisine':[],'extra':[],'chk':0,'bprice':bp,'bcur':'TMT'}
    d['shop_venue']={'shop-v':ven(200),'shop-w':ven(350)}
    day2s=A.evaluate("(function(){var n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate()+2,10,0).toISOString()})()")
    d['dine_orders']=[{'id':1,'num':1,'shop':'shop-s','shop_name':'Салон «Гунча»','buyer':cid,'kind':'appt','status':'accepted','lines':[],'note':'','why':'','zone':'','guests':0,'ev':{'title':'Окрашивание','dur':120},'want_at':day2s,'created_at':'2026-12-26T04:00:00.000Z','status_at':'2026-12-26T04:00:00.000Z'}]
    setdb(A,d); setdb(B,d); A.reload(); B.reload(); A.wait_for_timeout(1500)
    def view(pg,sid):
        pg.evaluate("window.APP_BIZ.hide()"); pg.evaluate("s=>window.APP_SERVER.shopById(s).then(function(p){window.APP_BIZ.view(p)})",sid); pg.wait_for_timeout(1400)
    def own(pg,sid):
        pg.evaluate("window.APP_BIZ.hide()"); pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(500); pg.evaluate("s=>window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id===s})[0])",sid); pg.wait_for_timeout(1400)
    import datetime
    now=datetime.datetime.utcnow(); iso=lambda dt: dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
    d=D(B); d['dine_orders'].append({'id':60,'num':60,'shop':'shop-v','shop_name':'Ресторан «Айна»','buyer':cid,'kind':'table','status':'new','lines':[],'note':'','why':'','zone':'','guests':4,'ev':{},'want_at':iso(now+datetime.timedelta(hours=5)),'created_at':iso(now),'status_at':iso(now),'expires_at':iso(now+datetime.timedelta(minutes=9))})
    setdb(B,d); setdb(A,d); B.reload(); B.wait_for_timeout(1500); own(B,'shop-v')
    d=D(A); d['follows']=[{'who':aid,'person':bid,'created_at':'2026-12-01T00:00:00Z'},{'who':aid,'shop':'shop-v','created_at':'2026-12-02T00:00:00Z'},{'who':aid,'shop':'shop-w','created_at':'2026-12-03T00:00:00Z'}]
    setdb(A,d); A.reload(); A.wait_for_timeout(1700); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1500)
    cells=A.evaluate("Array.prototype.map.call(document.querySelectorAll('#pfStats > *'),function(x){return x.innerText.replace(/\\s+/g,' ').trim()})")
    ok('в ряду по-прежнему четыре ячейки; «Подписки» считает только людей', len(cells)==4 and any(c.startswith('1') and 'Подписки' in c for c in cells), str(cells))
    A.locator('#pfStats > *', has_text='Подписки').click(); A.wait_for_timeout(1200)
    ok('в «Подписках» два переключателя: «Люди 1» и «Бизнес 2»', A.is_visible('#pplSub') and A.locator('#pplSub button').count()==2 and 'Люди' in A.inner_text('#pplSub button[data-sub=people]') and '1' in A.inner_text('#pplSub button[data-sub=people]') and '2' in A.inner_text('#pplSub button[data-sub=biz]'))
    ok('«Люди»: только человек', A.locator('#pplList .ppl-row').count()==1 and 'Айна' in A.inner_text('#pplList'))
    A.screenshot(path='wip/f82_people.png')
    A.click('#pplSub button[data-sub=biz]'); A.wait_for_timeout(1000)
    ok('«Бизнес»: только страницы дел, людей нет', A.locator('#pplList .ppl-row').count()==2 and 'Ресторан «Айна»' in A.inner_text('#pplList') and 'Зал «Довлет»' in A.inner_text('#pplList') and '@ayna_v' not in A.inner_text('#pplList'))
    A.screenshot(path='wip/f82_biz.png'); ok('список не шире экрана', side(A)<=0)
    A.locator('#pplTabs button, .ppl-tab', has_text='Друзья').first.click(); A.wait_for_timeout(800)
    ok('в «Друзьях» и «Подписчиках» переключателя нет', not A.is_visible('#pplSub'))
    A.evaluate("localStorage.setItem('fake.no82','1')"); A.reload(); A.wait_for_timeout(1700); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1500)
    A.locator('#pfStats > *', has_text='Подписки').click(); A.wait_for_timeout(1200)
    ok('без файла 82 — общий список, как раньше', not A.is_visible('#pplSub') and A.locator('#pplList .ppl-row').count()==3)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
