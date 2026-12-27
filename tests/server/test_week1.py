from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8875','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8875/index.html'; bad=0; errs=[]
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
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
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
    # ---- 1. длительность услуги
    own(B,'shop-s'); B.evaluate("window.APP_DINE.settings()"); B.wait_for_timeout(500)
    B.click('#dnSchedEdit'); B.wait_for_timeout(300)
    ok('в расписании — своя длительность для каждой услуги', B.locator('#dnSchedDur select').count()==2 and B.locator('#dnSchedDur select').nth(1).input_value()=='0')
    B.locator('#dnSchedDur select').nth(0).select_option('30'); B.locator('#dnSchedDur select').nth(1).select_option('120'); B.screenshot(path='wip/w1_dur_edit.png'); B.click('#dnSchedSave'); B.wait_for_timeout(700)
    sc=D(B)['dine_sched']['shop-s']
    ok('длительность сохранена и видна в расписании', sc['dur']=={'Стрижка':30,'Окрашивание':120} and 'Окрашивание — 2 ч' in B.inner_text('#dnSchedBox') and 'Стрижка — 30 мин' in B.inner_text('#dnSchedBox'), B.inner_text('#dnSchedBox')[:200])
    B.evaluate("window.APP_DINE.pult()"); B.wait_for_timeout(600); B.click('#dnNav [data-sec=cal]'); B.wait_for_timeout(400)
    ok('календарь мастера: запись с временем окончания', 'до 12:00' in B.inner_text('#dnCal') and 'Окрашивание' in B.inner_text('#dnCal'), B.inner_text('#dnCal')[:120])
    setdb(A,D(B)); view(A,'shop-s'); A.click('#bvVisit'); A.wait_for_timeout(900)
    ok('гость видит длительность у услуг', '30 мин' in A.inner_text('#dnVsList') and '2 ч' in A.inner_text('#dnVsList'), A.inner_text('#dnVsList'))
    A.locator('#dnVsList .dn-pick', has_text='Стрижка').click(); A.wait_for_timeout(200); A.click('#dnVsDays [data-d="2"]'); A.wait_for_timeout(300)
    tm=lambda: {b.inner_text(): b.is_disabled() for b in A.locator('#dnVsTimes .dn-time').all()}
    s=tm()
    ok('стрижка 30 минут: шаг полчаса; 9:30 свободно, 10:00–11:30 занято окрашиванием, 12:00 свободно, последнее — 17:30', s.get('09:30') is False and s.get('10:00') is True and s.get('11:30') is True and s.get('12:00') is False and '17:30' in s and '18:00' not in s, str(s))
    A.locator('#dnVsList .dn-pick', has_text='Окрашивание').click(); A.wait_for_timeout(300); s=tm()
    ok('окрашивание 2 часа: 9:00 и 9:30 не встают перед занятым, 12:00 свободно, последнее — 16:00', s.get('09:00') is True and s.get('09:30') is True and s.get('12:00') is False and '16:00' in s and '16:30' not in s, str(s))
    A.locator('#dnVsTimes .dn-time', has_text='12:00').click(); A.wait_for_timeout(200)
    ok('на кнопке — время начала и конца', '12:00–14:00' in A.inner_text('#dnVsSend'), A.inner_text('#dnVsSend'))
    A.screenshot(path='wip/w1_visit.png')
    A.locator('#dnVsList .dn-pick', has_text='Стрижка').click(); A.wait_for_timeout(200)
    A.locator('#dnVsTimes .dn-time', has_text='09:30').click(); A.wait_for_timeout(150); A.locator('#dnVsList .dn-pick', has_text='Окрашивание').click(); A.wait_for_timeout(250)
    ok('сменили услугу на длинную — неподходящее время сброшено', 'Выберите время' in A.inner_text('#dnVsSend'))
    A.locator('#dnVsTimes .dn-time', has_text='14:00').click(); A.wait_for_timeout(150); A.click('#dnVsSend'); A.wait_for_timeout(900)
    o=[x for x in D(A)['dine_orders'] if x['buyer']==aid][0]
    ok('запись отправлена с длительностью 120 минут', o['ev']['dur']==120 and o['ev']['title']=='Окрашивание', str(o['ev']))
    # ---- 2. ссылка и QR
    setdb(B,D(A)); own(B,'shop-s'); B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300)
    ok('под шестерёнкой: приём заказов, ссылка и QR, логотип', B.locator('#bvSetList .bz-setrow').count()>=3 and B.is_visible('#bvSetDine') and B.is_visible('#bvSetLink')); B.screenshot(path='wip/set_gear.png'); B.click('#bvSetDine'); B.wait_for_timeout(600)
    ok('в кабинете кнопка «Ссылка и QR для Instagram»', B.is_visible('#dnLinkBtn') and 'Instagram' in B.inner_text('#dnLinkBtn'))
    B.click('#dnLinkBtn'); B.wait_for_timeout(1500)
    url=B.input_value('#dnLinkUrl')
    ok('ссылка ведёт на страницу и сразу на запись; есть шаги для Instagram и QR', url.endswith('?m=shop-s&a=1') and B.get_attribute('#dnQrCanvas','data-link')==url and B.locator('#dnQr .dn-how li').count()==3 and B.locator('#dnQrT').count()==0 and 'Ссылка и QR' in B.inner_text('#dnQr'), url)
    B.screenshot(path='wip/w1_link.png'); ok('окно ссылки не шире экрана', side(B)<=0)
    B.click('#dnLinkCopy'); B.wait_for_timeout(300)
    C=user(); setdb(C,D(A)); C.goto(U+'?m=shop-s&a=1'); C.wait_for_timeout(4500)
    ok('по ссылке открывается страница и сразу окно записи', C.is_visible('#bizView') and C.is_visible('#dnVisit') and 'Гунча' in C.inner_text('#dnVisit') and 'a=1' not in C.url, C.url)
    C.close()
    # ---- 3. занятые даты и цена
    own(B,'shop-v'); B.click('#bvDineBtn'); B.wait_for_timeout(900); B.click('#dnNav [data-sec=cal]'); B.wait_for_timeout(600)
    D1=(datetime.date.today()+datetime.timedelta(days=20)).isoformat()
    ok('в календаре зала — «Занятые даты зала»', B.is_visible('#dnBusyBox') and B.is_visible('#dnBusyDate'))
    B.fill('#dnBusyDate',D1); B.click('#dnBusyAdd'); B.wait_for_timeout(600)
    ok('дата отмечена занятой', D(B)['shop_busy']['shop-v']==[D1] and B.locator('#dnBusyList .mf-chip').count()==1, str(D(B).get('shop_busy')))
    B.screenshot(path='wip/w1_busy.png')
    setdb(A,D(B)); A.evaluate("window.APP_BIZ.hide(); window.APP_VENUE.find()"); A.wait_for_timeout(1200)
    ok('в подборе есть дата события и цена на гостя', A.is_visible('#vfDay') and A.locator('#vfPrice .vn-chip').count()==5)
    A.fill('#vfDay',D1); A.wait_for_timeout(1000)
    cards=A.locator('#vfRes .vf-card').all_inner_texts()
    ok('с датой: свободный зал первым, у занятого пометка', len(cards)==2 and 'Довлет' in cards[0] and 'дата свободна' in cards[0] and 'Айна' in cards[1] and 'занято на эту дату' in cards[1], str(cards))
    A.screenshot(path='wip/w1_find.png'); ok('подбор не шире экрана', side(A)<=0)
    A.locator('#vfPrice .vn-chip', has_text='до 250').click(); A.wait_for_timeout(900)
    cards=A.locator('#vfRes .vf-card').all_inner_texts()
    ok('цена до 250 на гостя — остался один зал', len(cards)==1 and 'Айна' in cards[0] and '200' in cards[0], str(cards))
    A.evaluate("localStorage.setItem('fake.no73','1')"); A.click('#vfDayAny'); A.wait_for_timeout(900)
    ok('без файла 73 подбор работает по-старому и честно говорит про цену', A.locator('#vfRes .vf-card').count()==2 and A.is_visible('#vfOld'))
    A.evaluate("localStorage.removeItem('fake.no73')"); A.evaluate("window.APP_VENUE.back()")
    view(A,'shop-v'); A.click('#bvEvent'); A.wait_for_timeout(900); A.fill('#dnEvDate',D1); A.wait_for_timeout(300)
    ok('в заявке на мероприятие — предупреждение о занятом дне', A.is_visible('#dnEvBusy') and 'занятым' in A.inner_text('#dnEvBusy'))
    A.fill('#dnEvDate',(datetime.date.today()+datetime.timedelta(days=21)).isoformat()); A.wait_for_timeout(300)
    ok('на свободный день предупреждения нет', not A.is_visible('#dnEvBusy'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200)
    # ---- 4. скрытая страница и передача владельцу
    B.evaluate("window.APP_DINE.settings()"); B.wait_for_timeout(500)
    ok('в кабинете карточка «Передача страницы владельцу»', B.is_visible('#dnHandBox') and 'открыта всем' in B.inner_text('#dnDraftSw'))
    B.click('#dnDraftSw'); B.wait_for_timeout(700)
    ok('страница скрыта', [x for x in D(B)['shops'] if x['id']=='shop-v'][0].get('draft') is True and 'скрыта' in B.inner_text('#dnDraftSw'))
    setdb(A,D(B))
    ok('чужой человек скрытую страницу не откроет; в подборе её нет', A.evaluate("window.APP_SERVER.shopById('shop-v').then(function(p){return p?1:0})")==0 and A.evaluate("window.APP_SERVER.shopVenueFind('',0,0,{}).then(function(l){return l.length})")==1)
    B.click('#dnHandMake'); B.wait_for_timeout(1500)
    curl=B.input_value('#dnLinkUrl'); tok=curl.split('claim=')[1]
    ok('ссылка для владельца: окно с текстом, ссылкой и QR', '?claim=' in curl and len(tok)==24 and 'Ссылка для владельца' in B.inner_text('#dnQr') and B.get_attribute('#dnQrCanvas','data-link')==curl, curl)
    B.screenshot(path='wip/w1_claim_link.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(400)
    ok('в карточке видно, что ссылка действует', B.is_visible('#dnHandShow') and B.is_visible('#dnHandOff') and 'никто не открывал' in B.inner_text('#dnHandBox'), B.inner_text('#dnHandBox')[:200])
    setdb(A,D(B)); A.goto(U+'?claim='+tok); A.wait_for_timeout(4500)
    ok('получатель видит окно «Вам передают страницу»', A.is_visible('#dnClaim') and 'Айна' in A.inner_text('#dnClaim') and 'claim=' not in A.url, A.url)
    A.screenshot(path='wip/w1_claim.png')
    A.click('#dnClaimSee'); A.wait_for_timeout(1500)
    ok('можно сначала посмотреть страницу: она открылась, внизу «Забрать страницу»', A.is_visible('#bizView') and 'Айна' in A.inner_text('#bizView') and A.is_visible('#dnClaimBar'))
    A.screenshot(path='wip/w1_claim_bar.png')
    A.click('#dnClaimBarGo'); A.wait_for_timeout(400); A.click('#dnClaimGo'); A.wait_for_timeout(2500)
    sv=[x for x in D(A)['shops'] if x['id']=='shop-v'][0]
    ok('страница передана: хозяин — получатель, открыта всем, ссылка погашена', sv['owner']==aid and sv['draft'] is False and 'shop-v' not in D(A).get('shop_claims',{}), str(sv.get('owner')))
    ok('у нового хозяина открылась его страница с кнопкой «Кабинет», плашки больше нет', A.is_visible('#bizView') and A.is_visible('#bvDineBtn') and not A.is_visible('#dnClaimBar') and A.evaluate("window.APP_BIZ.pages().some(function(p){return p.id==='shop-v'})"))
    setdb(B,D(A)); B.reload(); B.wait_for_timeout(1500); B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(700)
    ok('у прежнего хозяина страницы больше нет', B.evaluate("window.APP_BIZ.pages().map(function(p){return p.id}).join()")=='shop-s')
    A.goto(U+'?claim='+tok); A.wait_for_timeout(4000)
    ok('старая ссылка второй раз не срабатывает', not A.is_visible('#dnClaim'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
