from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8883','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8883/index.html'; bad=0; errs=[]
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
    # клиент пишет странице
    view(C,'shop-v'); ok('у клиента на странице есть «Написать»', C.is_visible('#bvWrite')); C.click('#bvWrite'); C.wait_for_timeout(1500)
    ok('открылся чат со страницей: название страницы, а не человек; звонков и блокировки нет', C.is_visible('#chat') and C.inner_text('#chName')=='Ресторан «Айна»' and 'Страница дела' in C.inner_text('#chStatus') and not C.is_visible('#chCall') and 'pg' in (C.get_attribute('#chat','class') or ''))
    C.fill('#chText','Есть столик на вечер?'); C.click('#chSend'); C.wait_for_timeout(900)
    d=D(C); pc=[c for c in d['chats'] if c.get('shop')=='shop-v']
    ok('сообщение ушло в чат страницы, а не в личный чат с хозяином', len(pc)==1 and pc[0]['client']==sid3 and pc[0]['last_text']=='Есть столик на вечер?' and not any((not c.get('shop')) and bid in (c['a'],c['b']) and sid3 in (c['a'],c['b']) for c in d['chats']))
    C.screenshot(path='wip/ib_client.png'); ok('чат не шире экрана', side(C)<=0)
    cid_chat=pc[0]['id']
    # хозяин: кнопка «Сообщения» и список
    sync(C,B); B.reload(); B.wait_for_timeout(1700); own(B,'shop-v'); B.wait_for_timeout(900)
    ok('у хозяина на странице кнопка «Чаты»: 1 ждёт', B.is_visible('#bvInboxBtn') and '1 ждёт' in B.inner_text('#bvInboxBtn'), B.inner_text('#bvInboxBtn') if B.locator('#bvInboxBtn').count() else '')
    B.screenshot(path='wip/ib_btn.png'); B.click('#bvInboxBtn'); B.wait_for_timeout(1000)
    row=B.locator('#ibBody .ib-row')
    ok('«Сообщения»: клиент, текст и значок непрочитанного', B.is_visible('#inbox') and row.count()==1 and 'Сердар' in row.inner_text() and 'Есть столик' in row.inner_text() and row.locator('.pe-badge').inner_text()=='1' and 'Ждут ответа: 1' in B.inner_text('#ibCount'))
    B.screenshot(path='wip/ib_list.png'); ok('список не шире экрана', side(B)<=0)
    ok('в личных чатах хозяина этой переписки нет', not any(c['id']==cid_chat for c in B.evaluate("window.APP_SERVER.chats()")))
    row.click(); B.wait_for_timeout(1400)
    ok('хозяин открыл разговор: имя клиента, подпись «Клиент · страница»', B.is_visible('#chat') and B.inner_text('#chName')=='Сердар' and 'Клиент · Ресторан «Айна»' in B.inner_text('#chStatus') and B.locator('#chLog .ch-msg.theirs').count()==1)
    B.fill('#chText','Здравствуйте! Да, есть на 19:00.'); B.click('#chSend'); B.wait_for_timeout(900)
    ok('хозяин ответил от имени страницы', [m for m in D(B)['messages'] if m['chat_id']==cid_chat][-1]['sender']==bid)
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(1500)
    ok('«Назад» из разговора возвращает к «Сообщениям» страницы; всем ответили', B.is_visible('#inbox') and B.is_visible('#bizView') and 'Всем ответили' in B.inner_text('#ibCount') and 'Вы: ' not in '' and 'Айна: Здравствуйте' in B.inner_text('#ibBody .ib-row'), B.inner_text('#ibBody')[:120] if B.locator('#ibBody').count() else '')
    # сотрудник отвечает тоже
    sync(B,A); A.reload(); A.wait_for_timeout(1800); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200)
    A.click('#pfBiz .pf-biz-chip.staff'); A.wait_for_timeout(1700)
    ok('у сотрудника с правом «переписка» на странице работодателя есть «Сообщения»', A.is_visible('#bvInboxBtn') and 'переписка' in A.inner_text('#bvStaffBar'))
    A.click('#bvInboxBtn'); A.wait_for_timeout(1000); A.locator('#ibBody .ib-row').click(); A.wait_for_timeout(1500)
    ok('сотрудник видит разговор: сообщение клиента слева, ответ хозяина справа с его именем', A.locator('#chLog .ch-msg.theirs').count()==1 and A.locator('#chLog .ch-msg.mate').count()==1 and 'Айна' in A.inner_text('#chLog .ch-msg.mate .ch-by'), A.inner_text('#chLog')[:200])
    A.fill('#chText','Столик у окна оставим за вами.'); A.click('#chSend'); A.wait_for_timeout(900)
    A.screenshot(path='wip/ib_team.png'); ok('чат команды не шире экрана', side(A)<=0)
    # клиент видит оба ответа с именами
    sync(A,C); C.evaluate("window.APP_NAV.back()"); C.wait_for_timeout(600)
    C.evaluate("window.APP_CHAT.open()"); C.wait_for_timeout(1500)
    lr=C.locator('#peList .pe-row', has_text='Ресторан «Айна»')
    ok('у клиента в списке чатов — страница под своим названием, 2 непрочитанных', lr.count()==1 and lr.locator('.pe-badge').inner_text()=='2', C.inner_text('#peList')[:200])
    lr.click(); C.wait_for_timeout(1600)
    by=C.evaluate("Array.prototype.map.call(document.querySelectorAll('#chLog .ch-msg.theirs .ch-by'),function(x){return x.textContent})")
    ok('клиент видит ответы и кто ответил: Айна и Мерет', C.locator('#chLog .ch-msg.theirs').count()==2 and by==['Айна','Мерет'], str(by))
    C.screenshot(path='wip/ib_client2.png')
    C.click('#chWho'); C.wait_for_timeout(1500); ok('шапка чата открывает страницу дела, а не человека', C.is_visible('#bizView') and C.inner_text('#bvName')=='Ресторан «Айна»')
    # сняли право — сообщений нет
    d=D(A); d['shop_staff_rt']['shop-v'][aid]=['orders']; d['shop_staff_lvl']['shop-v'][aid]=1; setdb(A,d); A.reload(); A.wait_for_timeout(1800); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200)
    A.click('#pfBiz .pf-biz-chip.staff'); A.wait_for_timeout(1700)
    ok('без права «переписка» кнопки «Сообщения» нет и список закрыт', not A.is_visible('#bvInboxBtn') and A.evaluate("window.APP_SERVER.shopInbox('shop-v').then(function(){return 'ok'}, function(e){return e.message})")=='Страница не найдена.')
    # база без файла 81: «Написать» работает по-старому
    C.evaluate("localStorage.setItem('fake.no81','1')"); C.reload(); C.wait_for_timeout(1700); view(C,'shop-v'); C.click('#bvWrite'); C.wait_for_timeout(1500)
    ok('без файла 81 «Написать» открывает прежний личный чат', C.is_visible('#chat') and C.inner_text('#chName')=='Айна')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
