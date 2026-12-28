from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8887','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8887/index.html'; bad=0; errs=[]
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
    # клиент — третий человек
    C=user(); sync(B,C); page(C,'Сердар','serdar_k'); C.wait_for_timeout(500)
    d=D(C); sid3=[x for x in d['people'] if x['handle']=='serdar_k'][0]['id']
    # Мерет — сотрудник «вся страница» (с перепиской), принят
    d['shop_staff']={'shop-v':[aid]}; d['shop_staff_lvl']={'shop-v':{aid:2}}; d['shop_staff_rt']={'shop-v':{aid:['orders','chat','posts','menu','setup','coupons']}}
    for pg_ in (A,B,C): setdb(pg_,d)
    A.reload(); B.reload(); C.reload(); C.wait_for_timeout(1800)
    # клиент оформляет корзину у страницы: 5 товаров
    items=[{'id':'p%d'%i,'t':t,'q':q,'price':pr,'cur':'TMT','note':''} for i,(t,q,pr) in enumerate([('Чайник фарфоровый',2,150),('Пиала',6,20),('Скатерть',1,90),('Поднос',1,60),('Салфетки',4,5)])]
    r=C.evaluate("it=>window.APP_SERVER.orderNew({kind:'shop',id:'shop-v'},it,['ship']).then(function(r){return window.APP_SERVER.sendMessage(r.chat,'🛒 Заказ · 14 товаров · 590 TMT\\n\\nСтраница: Ресторан\\n1. Чайник фарфоровый — 2 × 150 TMT\\n2. Пиала — 6 × 20 TMT\\n‹order:'+r.id+'›').then(function(){return r})})",items)
    d=D(C); pc=[c for c in d['chats'] if c.get('shop')=='shop-v']
    ok('заказ у страницы ушёл в чат страницы, не в личный чат хозяина', r.get('page') and len(pc)==1 and r['chat']==pc[0]['id'] and not any((not c.get('shop')) and bid in (c['a'],c['b']) for c in d['chats']))
    oid=r['id']
    # сотрудник «заказы» без переписки видит заказ на пульте
    d['shop_staff_rt']['shop-v'][aid]=['orders','coupons']; d['shop_staff_lvl']['shop-v'][aid]=1
    for pg_ in (A,B,C): setdb(pg_,d)
    sync(C,A); sync(C,B); setdb(A,d); setdb(B,d)
    A.reload(); A.wait_for_timeout(1800); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200)
    A.click('#pfBiz .pf-biz-chip.staff'); A.wait_for_timeout(1700)
    ok('на странице у сотрудника кнопка «Пульт» с новым', A.is_visible('#bvDineBtn')); A.click('#bvDineBtn'); A.wait_for_timeout(1500)
    gc=A.locator('#dnShop .dn-card.goods')
    ok('на пульте в «Новых» — заказ товаров: покупатель, число товаров и сумма', gc.count()==1 and 'Товары' in gc.inner_text() and 'Сердар' in gc.inner_text() and '14 товаров' in gc.inner_text() and '590 TMT' in gc.inner_text(), gc.inner_text()[:200] if gc.count() else A.inner_text('#dnShop')[:200])
    ok('товаров много: видны первые три и кнопка «Показать все · ещё 2»', gc.locator('.dn-line').count()==3 and 'ещё 2' in gc.locator('[data-more]').inner_text() and 'доставка' in gc.inner_text())
    A.screenshot(path='wip/gp_new.png'); ok('пульт не шире экрана', side(A)<=0)
    gc.locator('[data-more]').click(); A.wait_for_timeout(400)
    ok('по касанию — все пять строк', A.locator('#dnShop .dn-card.goods .dn-line').count()==5)
    ok('без права «переписка» кнопки чата нет', A.locator('#dnShop .dn-card.goods [data-chat]').count()==0)
    A.locator('#dnShop .dn-card.goods button', has_text='Подтвердить').click(); A.wait_for_timeout(1500)
    o=[x for x in D(A)['orders'] if x['id']==oid][0]
    ok('сотрудник подтвердил заказ; записано, кто ответил', o['status']=='ok' and o.get('by')==aid)
    A.locator('#dnShop .dn-tab[data-tab=work]').click(); A.wait_for_timeout(500)
    gw=A.locator('#dnShop .dn-card.goods')
    ok('заказ переехал «В работе»: «Подтверждён», «Ответил: Мерет», кнопка «Выдан»', gw.count()==1 and 'Подтверждён' in gw.inner_text() and 'Ответил: Мерет' in gw.inner_text() and gw.locator('button', has_text='Выдан').count()==1, gw.inner_text()[:200] if gw.count() else '')
    A.screenshot(path='wip/gp_work.png')
    # хозяин: тот же заказ на пульте, есть чат с покупателем
    sync(A,B); B.reload(); B.wait_for_timeout(1700); own(B,'shop-v'); B.wait_for_timeout(600); B.click('#bvDineBtn'); B.wait_for_timeout(1500)
    B.locator('#dnShop .dn-tab[data-tab=work]').click(); B.wait_for_timeout(500)
    gb=B.locator('#dnShop .dn-card.goods')
    ok('хозяин видит тот же заказ и кто ответил; у него есть «Чат с покупателем»', gb.count()==1 and 'Ответил: Мерет' in gb.inner_text() and gb.locator('[data-chat]').count()==1)
    gb.locator('[data-chat]').click(); B.wait_for_timeout(1500)
    ok('чат с покупателем: карточка заказа с состоянием «Подтверждён»', B.is_visible('#chat') and B.inner_text('#chName')=='Сердар' and B.locator('#chLog .od').count()==1 and 'Подтверждён' in B.inner_text('#chLog .od'), B.inner_text('#chLog')[:200])
    ok('в карточке у хозяина кнопка продавца «Заказ выполнен»', B.locator('#chLog .od .od-act', has_text='Заказ выполнен').count()==1)
    # клиент видит карточку в чате страницы
    sync(B,C); C.evaluate("window.APP_CHAT.open()"); C.wait_for_timeout(1500); C.locator('#peList .pe-row', has_text='Ресторан «Айна»').click(); C.wait_for_timeout(1600)
    ok('у клиента в чате страницы — его заказ: «Подтверждён» и «Получил заказ»', C.locator('#chLog .od').count()==1 and 'Подтверждён' in C.inner_text('#chLog .od') and C.locator('#chLog .od .od-act', has_text='Получил заказ').count()==1, C.inner_text('#chLog')[:200])
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
