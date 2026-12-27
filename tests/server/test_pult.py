from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8878','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8878/index.html'; bad=0; errs=[]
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
    import datetime
    now=datetime.datetime.utcnow(); iso=lambda dt: dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
    own(B,'shop-v')
    ok('кнопка на странице дела называется «Пульт»', 'Пульт' in B.inner_text('#bvDineBtn') and B.get_attribute('#bvDineBtn','aria-label')=='Пульт заказов')
    B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300)
    rows=B.locator('#bvSetList .bz-setrow b').all_inner_texts()
    ok('под шестерёнкой: приём заказов, ссылка и QR, логотип', rows[:2]==['Приём заказов','Ссылка и QR для Instagram'] and 'Логотип' in rows, str(rows))
    B.screenshot(path='wip/p_gear.png'); B.click('#bvSetDine'); B.wait_for_timeout(700)
    ok('экран «Приём заказов»: переключатели, зоны, ссылка, передача — и без списка заказов', 'Приём заказов' in B.inner_text('#dnShop .ppl-title') and B.is_visible('#dnBookSw') and B.is_visible('#dnEvtSw') and B.is_visible('#dnLinkBtn') and B.is_visible('#dnHandBox') and B.locator('#dnNav').count()==0 and B.locator('#dnShop .dn-tabs').count()==0)
    B.screenshot(path='wip/p_set.png'); ok('настройки не шире экрана', side(B)<=0)
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); B.click('#bvDineBtn'); B.wait_for_timeout(900)
    ok('«Пульт заказов»: только работа', 'Пульт заказов' in B.inner_text('#dnShop .ppl-title') and B.locator('#dnNav .dn-navb').count()==3 and B.locator('#dnSetBox').count()==0 and B.locator('#dnLinkBtn').count()==0 and B.locator('#dnHandBox').count()==0)
    # новый заказ приходит сам
    B.evaluate("window.__ch=0; (function(){var AC=window.AudioContext||window.webkitAudioContext; if(AC){var o=AC.prototype.createOscillator; AC.prototype.createOscillator=function(){window.__ch+=1; return o.apply(this,arguments);};}})()")
    d=D(B); d['dine_orders'].append({'id':50,'num':50,'shop':'shop-v','shop_name':'Ресторан «Айна»','buyer':aid,'kind':'event','status':'new','lines':[],'note':'','why':'','zone':'','guests':25,'ev':{'kind':'birthday','place':'hall'},'want_at':iso(now+datetime.timedelta(days=6)),'created_at':iso(now),'status_at':iso(now),'expires_at':iso(now+datetime.timedelta(hours=20))})
    setdb(B,d); B.wait_for_timeout(7000)
    ok('новая заявка появилась на пульте сама, со звуком', B.locator('#dnShop .dn-card').count()==1 and B.evaluate("window.__ch")>=1 and B.locator('#dnShop .dn-tab.on').get_attribute('data-tab')=='new', str(B.evaluate("window.__ch")))
    B.locator('#dnShop .dn-card .dn-no, #dnShop .dn-card [data-a=decline], #dnShop .dn-card button', has_text='Отклонить').first.click(); B.wait_for_timeout(300)
    rs=B.locator('#dnShop .dn-card .mf-chip').all_inner_texts()
    ok('причины отказа для мероприятия — свои, без «Блюдо закончилось»', 'Эта дата занята' in rs and 'Не подходит число гостей' in rs and 'Блюдо закончилось' not in rs, str(rs))
    B.screenshot(path='wip/p_pult.png')
    # нет интернета
    ctxB=B.context; ctxB.set_offline(True); B.evaluate("window.dispatchEvent(new Event('offline'))"); B.wait_for_timeout(500)
    ok('пропала сеть — полоса сверху; на пульте — про заказы', B.is_visible('#netBar') and 'новые заказы не приходят' in B.inner_text('#netBar') and not B.locator('#netBar.ok').count(), B.inner_text('#netBar'))
    B.screenshot(path='wip/p_offline.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(5800)
    ok('на обычном экране — «Нет интернета. Проверьте подключение»', B.is_visible('#netBar') and 'Проверьте подключение' in B.inner_text('#netBar'), B.inner_text('#netBar'))
    ctxB.set_offline(False); B.evaluate("window.dispatchEvent(new Event('online'))"); B.wait_for_timeout(1200)
    ok('сеть вернулась — «Снова в сети»', B.locator('#netBar.ok').count()==1 and 'Снова в сети' in B.inner_text('#netBar'), B.inner_text('#netBar'))
    B.wait_for_timeout(2600); ok('и полоса сама пропадает', not B.is_visible('#netBar'))
    ok('ошибок в консоли нет', not [e for e in errs if 'ERR_INTERNET' not in e and 'Failed to fetch' not in e], str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
