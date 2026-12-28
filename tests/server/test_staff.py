from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8879','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8879/index.html'; bad=0; errs=[]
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
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1'); localStorage.setItem('fake.no77','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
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
    B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300)
    ok('под шестерёнкой есть «Сотрудники»', B.is_visible('#bvSetStaff')); B.click('#bvSetStaff'); B.wait_for_timeout(700)
    ok('окно сотрудников (база без файла 77): пока никого', B.is_visible('#stSheet') and 'Только вы' in B.inner_text('#stSheet') and B.locator('#stNewLvl').count()==0 and 'пароль' in B.inner_text('#stSheet') and 'пока нет' in B.inner_text('#stList'))
    B.fill('#stIn','@net_takogo'); B.click('#stAdd'); B.wait_for_timeout(500)
    ok('неизвестное @имя — понятная ошибка', B.is_visible('#stErr') and '@именем нет' in B.inner_text('#stErr'))
    B.fill('#stIn','@Meret_V'); B.click('#stAdd'); B.wait_for_timeout(700)
    ok('сотрудник добавлен по @имени', D(B)['shop_staff']['shop-v']==[aid] and B.locator('#stList .st-row').count()==1 and 'Мерет' in B.inner_text('#stList'))
    B.screenshot(path='wip/st_sheet.png'); ok('окно не шире экрана', side(B)<=0)
    # сотрудник
    setdb(A,D(B)); A.reload(); A.wait_for_timeout(1500)
    A.evaluate("window.APP_ORDERS.open('sell')"); A.wait_for_timeout(1500)
    row=A.locator('#ordersPage .dn-row[data-shop="shop-v"]')
    ok('у сотрудника в «Моих заказах» — рабочая страница: «Вы сотрудник · Пульт заказов», 1 новый', row.count()==1 and 'Вы сотрудник' in row.inner_text() and '1 новый' in row.inner_text(), A.inner_text('#ordersPage')[:200])
    A.screenshot(path='wip/st_orders.png'); row.click(); A.wait_for_timeout(1000)
    ok('сотруднику открылся «Пульт заказов» с новой бронью', 'Пульт заказов' in A.inner_text('#dnShop .ppl-title') and A.locator('#dnShop .dn-card').count()==1 and A.locator('#dnSetBox').count()==0)
    A.locator('#dnShop .dn-card button', has_text='Подтвердить').first.click(); A.wait_for_timeout(900)
    o=[x for x in D(A)['dine_orders'] if x['id']==60][0]
    ok('сотрудник подтвердил бронь; записано, кто ответил', o['status']=='accepted' and o.get('by')==aid, str(o.get('status')))
    A.locator('#dnShop .dn-tab[data-tab=work]').click(); A.wait_for_timeout(400)
    ok('в карточке видно: «Ответил: Мерет»', 'Ответил: Мерет' in A.inner_text('#dnShop .dn-card'), A.inner_text('#dnShop .dn-card')[:160])
    A.screenshot(path='wip/st_pult.png')
    A.click('#dnNav [data-sec=clients]'); A.wait_for_timeout(700); ok('сотрудник видит клиентов', A.locator('#dnClList .dn-clrow').count()>=1)
    ok('настроек страницы сотруднику не дают', A.evaluate("window.APP_SERVER.dineBookAccept('shop-v', false).then(function(){return 'ok'}, function(e){return e.message})")=='Страница не найдена.' and A.evaluate("window.APP_SERVER.shopStaffList('shop-v').then(function(){return 'ok'}, function(e){return e.message})")=='Страница не найдена.')
    # хозяин убирает
    setdb(B,D(A)); B.reload(); B.wait_for_timeout(1500); own(B,'shop-v'); B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300); B.click('#bvSetStaff'); B.wait_for_timeout(700)
    B.click('#stList .st-del'); B.wait_for_timeout(200); ok('убрать — в два касания, рядом отдельная кнопка «Оставить»', 'Да, убрать' in B.inner_text('#stList .st-del') and B.is_visible('#stList .st-keep')); B.click('#stList .st-keep'); B.wait_for_timeout(200); ok('«Оставить» возвращает как было, сотрудник на месте', B.inner_text('#stList .st-del')=='Убрать' and B.locator('#stList .st-keep').count()==0 and len(D(B)['shop_staff']['shop-v'])==1); B.click('#stList .st-del'); B.wait_for_timeout(200); B.screenshot(path='wip/st5_sure.png'); B.click('#stList .st-del'); B.wait_for_timeout(700)
    ok('сотрудник убран', D(B)['shop_staff']['shop-v']==[] and 'пока нет' in B.inner_text('#stList'))
    setdb(A,D(B)); ok('доступ закрыт сразу', A.evaluate("window.APP_SERVER.dineList('shop-v').then(function(){return 'ok'}, function(e){return e.message})")=='Страница не найдена.')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); ok('«Назад» закрывает окно', not B.is_visible('#stSheet'))
    B.evaluate("localStorage.setItem('fake.no76','1')"); B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300); B.click('#bvSetStaff'); B.wait_for_timeout(700)
    ok('без файла 76 — понятная подсказка', 'файл «76' in B.inner_text('#stSheet'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
