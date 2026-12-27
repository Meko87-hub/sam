from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8872','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8872/index.html'; bad=0; errs=[]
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
    d=D(B); bid=[x for x in d['people'] if x['handle']=='ayna_v'][0]['id']
    shop={'id':'shop-v','owner':bid,'created_at':'2026-12-01T01:00:00.000Z','name':'Кафе «Айна»','kind':'cafe','items':[{'t':'Плов','p':'30'},{'t':'Манты','p':'5','c':'USD'},{'t':'Чай'}],'country':'Туркменистан','city':'Ашхабад','area':'Мир 2','mode':'place','about':'Домашняя кухня рядом с парком.','hours':'каждый день 9–21','photo':'','places':['food:Кафе и рестораны › Национальная кухня']}
    d.setdefault('shops',[]).append(shop)
    d.setdefault('posts',[]).append({'id':'ad-v','author':bid,'created_at':'2026-12-24T01:00:00.000Z','hidden':False,'person':bid,'shop':'shop-v','topic':'food','body':'Плов на заказ к празднику','city':'Ашхабад','photo':'','pics':[],'sub':'Кафе и рестораны › Национальная кухня','title':'Плов на заказ','facts':[],'price':30,'cur':'TMT'})
    aid=[x for x in d['people'] if x['handle']=='meret_v'][0]['id']
    cid='c-0001'; d['people'].append({'id':cid,'name':'Довлет','handle':'dovlet_s','city':'Мары','photo':''})
    d['dine_cfg']={'shop-v':True}
    base={'shop':'shop-v','shop_name':'Кафе «Айна»','buyer':aid,'note':'','why':'','zone':'','guests':2}
    d.setdefault('dine_orders',[]).extend([
      dict(base,id=1,num=1,kind='pickup',status='done',lines=[{'title':'Плов','price':30,'cur':'TMT','qty':2}],created_at='2026-12-20T09:00:00.000Z',status_at='2026-12-20T09:30:00.000Z'),
      dict(base,id=2,num=2,kind='table',status='accepted',lines=[],want_at='2026-12-30T14:00:00.000Z',created_at='2026-12-25T09:00:00.000Z',status_at='2026-12-25T09:05:00.000Z'),
      dict(base,id=3,num=3,kind='appt',status='done',lines=[],ev={'title':'Стрижка'},want_at='2026-12-21T10:00:00.000Z',created_at='2026-12-19T09:00:00.000Z',status_at='2026-12-21T11:00:00.000Z'),
      dict(base,id=4,num=4,kind='pickup',status='new',buyer=cid,lines=[{'title':'Манты','price':5,'cur':'USD','qty':1}],created_at='2026-12-26T04:00:00.000Z',status_at='2026-12-26T04:00:00.000Z',expires_at='2099-01-01T00:00:00.000Z')])
    d.setdefault('orders',[]).extend([
      {'id':'g1','buyer':aid,'seller':cid,'shop':None,'items':[{'title':'Кроссовки','price':400,'cur':'TMT','q':1}],'status':'new','asks':[],'created_at':'2026-12-24T09:00:00.000Z'},
      {'id':'g2','buyer':cid,'seller':bid,'shop':None,'items':[{'title':'Ковёр','price':900,'cur':'TMT','q':1}],'status':'done','asks':[],'created_at':'2026-12-18T09:00:00.000Z'}])
    setdb(A,d); setdb(B,d); A.reload(); B.reload(); A.wait_for_timeout(1500)
    import datetime
    now=datetime.datetime.utcnow(); iso=lambda dt: dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
    for o in d['dine_orders']:
        if o['id']==2: o['want_at']=iso(now+datetime.timedelta(hours=2)); o['note']='У окна'
    d['dine_orders'].append(dict(base,id=5,num=5,kind='event',status='new',buyer=cid,lines=[],guests=120,ev={'kind':'wedding','place':'hall'},want_at=iso(now+datetime.timedelta(days=3)),created_at=iso(now),status_at=iso(now),expires_at='2099-01-01T00:00:00.000Z'))
    d['dine_orders'].append(dict(base,id=6,num=6,kind='table',status='cancelled',buyer=cid,why='изменились планы',lines=[],want_at=iso(now-datetime.timedelta(days=2)),created_at=iso(now-datetime.timedelta(days=3)),status_at=iso(now-datetime.timedelta(days=2,hours=5))))
    d['dine_book']={'shop-v':True}; d['dine_evt']={'shop-v':True}
    setdb(B,d); B.reload(); B.wait_for_timeout(1500)
    B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(600); B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); B.wait_for_timeout(1500)
    ok('на странице дела кнопка называется «Кабинет»', 'Кабинет' in B.inner_text('#bvDineBtn'), B.inner_text('#bvDineBtn'))
    B.click('#bvDineBtn'); B.wait_for_timeout(900)
    ok('открылся «Бизнес-кабинет»: Заказы, Календарь, Клиенты', 'Бизнес-кабинет' in B.inner_text('#dnShop') and B.locator('#dnNav .dn-navb').all_inner_texts()[1:]==['Календарь','Клиенты'] and B.locator('#dnNav .dn-navb.on').get_attribute('data-sec')=='orders', str(B.locator('#dnNav .dn-navb').all_inner_texts()))
    ok('заказы сверху, «Настройки приёма» — под ними', B.evaluate("document.querySelector('#dnShop .dn-tabs').getBoundingClientRect().top < document.getElementById('dnSetBox').getBoundingClientRect().top") and 'НАСТРОЙКИ ПРИЁМА' in B.inner_text('#dnShop').upper())
    B.click('#dnNav [data-sec=cal]'); B.wait_for_timeout(400)
    tx=B.inner_text('#dnCal')
    ok('календарь: сегодня столик с гостями и заметкой, через три дня — свадьба на 120 гостей', B.locator('#dnCal .dn-cday').count()==2 and B.locator('#dnCal .dn-cday.today').count()==1 and 'Сегодня' in tx and 'Столик · 2 гостя' in tx and 'У окна' in tx and '120 гостей' in tx and 'ждёт ответа' in tx and 'подтверждено' in tx, tx[:400])
    ok('в календаре нет отменённого и выполненного', B.locator('#dnCal .dn-crow').count()==2)
    B.screenshot(path='wip/cab_cal.png'); ok('календарь не шире экрана', side(B)<=0)
    B.locator('#dnCal .dn-crow').nth(1).click(); B.wait_for_timeout(500)
    ok('нажатие на событие открывает его карточку в заказах', B.locator('#dnNav .dn-navb.on').get_attribute('data-sec')=='orders' and B.locator('#dnShop .dn-card.event').count()==1 and B.is_visible('#dnShop .dn-card.event'))
    B.click('#dnNav [data-sec=clients]'); B.wait_for_timeout(800)
    tc=B.inner_text('#dnClients')
    ok('клиенты: двое, со счётчиками, список только для хозяина', B.locator('#dnClList .dn-clrow').count()==2 and 'Всего клиентов: 2' in tc and 'Довлет' in tc and 'отмен: 1' in tc and 'Мерет' in tc, tc[:400])
    B.screenshot(path='wip/cab_clients.png')
    B.locator('#dnClList .dn-clrow', has_text='Довлет').click(); B.wait_for_timeout(700)
    tc=B.inner_text('#dnClients')
    ok('карточка клиента: цифры, заметка, история из трёх обращений с причиной отмены', B.is_visible('#dnClNote') and B.locator('#dnClHist .dn-card').count()==3 and 'изменились планы' in tc and 'обращений: 3' in tc, tc[:300])
    B.fill('#dnClNote','Любит столик у окна'); B.click('#dnClSave'); B.wait_for_timeout(600); B.click('#dnClStar'); B.wait_for_timeout(700)
    c=D(B)['dine_client']['shop-v'][cid]
    ok('заметка и «постоянный» сохранены', c['note']=='Любит столик у окна' and c['star'] is True and 'Постоянный клиент' in B.inner_text('#dnClStar'), str(c))
    B.screenshot(path='wip/cab_client.png'); ok('карточка клиента не шире экрана', side(B)<=0)
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(600)
    ok('«Назад» из карточки — в список; постоянный клиент первый, со звездой и заметкой', B.locator('#dnClList .dn-clrow').count()==2 and '★ Довлет' in B.locator('#dnClList .dn-clrow').first.inner_text() and 'Любит столик у окна' in B.inner_text('#dnClList'), B.inner_text('#dnClList')[:200])
    B.fill('#dnClFind','окна'); B.wait_for_timeout(800)
    ok('поиск по заметке', B.locator('#dnClList .dn-clrow').count()==1)
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); ok('«Назад» из клиентов — к заказам', B.locator('#dnNav .dn-navb.on').get_attribute('data-sec')=='orders' and B.is_visible('#dnShop'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); ok('ещё «Назад» — кабинет закрыт', not B.is_visible('#dnShop'))
    B.evaluate("localStorage.setItem('fake.no71','1')"); B.click('#bvDineBtn'); B.wait_for_timeout(700); B.click('#dnNav [data-sec=clients]'); B.wait_for_timeout(700)
    ok('без файла 71 — понятная подсказка, а не ошибка', 'файл «71' in B.inner_text('#dnClients'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
