from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8868','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8868/index.html'; bad=0; errs=[]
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
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(700)
    rail=A.locator('.pf-rb',has_text='Мои заказы')
    ok('на личной странице одна кнопка «Мои заказы», «Заказы в кафе» больше нет', rail.count()==1 and A.locator('.pf-rb',has_text='Заказы в кафе').count()==0)
    rail.first.click(); A.wait_for_timeout(1000)
    tx=A.inner_text('#ordersPage')
    ok('один список: товар, еда, бронь и запись вместе — 4 строки', A.is_visible('#ordersPage') and A.locator('#ordersBody .orp-row').count()==1 and A.locator('#ordersBody .dn-row').count()==3, tx[:300])
    rows=A.locator('#ordersBody > button'); first2=[rows.nth(i).inner_text() for i in range(2)]
    ok('сверху «Сейчас в работе»: бронь и товар; ниже «История»', 'СЕЙЧАС В РАБОТЕ' in tx.upper() and 'ИСТОРИЯ' in tx.upper() and 'Столик' in first2[0] and 'Довлет' in first2[1], str(first2))
    ok('отбор: Все, Товары, Еда, Брони и записи', A.locator('#ordersFilter .orp-chip').all_inner_texts()==['Все','Товары','Еда','Брони и записи'], str(A.locator('#ordersFilter .orp-chip').all_inner_texts()))
    A.screenshot(path='wip/all_orders.png')
    A.click('#ordersFilter .orp-chip[data-k=book]'); A.wait_for_timeout(700)
    ok('«Брони и записи»: две строки — столик и стрижка', A.locator('#ordersBody > button').count()==2 and 'Стрижка' in A.inner_text('#ordersBody') and 'Столик' in A.inner_text('#ordersBody'))
    A.click('#ordersFilter .orp-chip[data-k=food]'); A.wait_for_timeout(700)
    ok('«Еда»: один заказ', A.locator('#ordersBody > button').count()==1 and 'Плов' in A.inner_text('#ordersBody'))
    A.locator('#ordersBody .dn-row').first.click(); A.wait_for_timeout(500)
    ok('нажатие открывает заказ поверх списка', A.is_visible('#dnStatus') and A.locator('#dnStatus').bounding_box() is not None and A.evaluate("(function(){var r=document.getElementById('dnStTitle').getBoundingClientRect(); var e=document.elementFromPoint(r.left+5,r.top+5); return !!(e&&e.closest('#dnStatus'));})()"))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    ok('«Назад» возвращает в список', A.is_visible('#ordersPage') and not A.is_visible('#dnStatus'))
    ok('список не шире экрана', side(A)<=0)
    A.click('#ordersPage .orp-tabs [data-tab=sell]'); A.wait_for_timeout(800)
    ok('«Заказали у меня» у покупателя пусто, отбора нет', 'пока ничего не заказали' in A.inner_text('#ordersBody') and A.is_hidden('#ordersFilter'))
    # ---- хозяйка страницы дела
    B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(700); B.locator('.pf-rb',has_text='Мои заказы').first.click(); B.wait_for_timeout(900)
    ok('у хозяйки «Я заказал» пусто — понятная подсказка', 'Заказов пока нет' in B.inner_text('#ordersBody'))
    B.click('#ordersPage .orp-tabs [data-tab=sell]'); B.wait_for_timeout(900)
    tb=B.inner_text('#ordersBody')
    ok('«Заказали у меня»: страница дела с «1 новый» и продажа товара', B.locator('#ordersBody .dn-row[data-shop]').count()==1 and '1 новый' in tb and 'Кафе «Айна»' in tb and B.locator('#ordersBody .orp-row').count()==1 and 'Довлет' in tb, tb[:300])
    B.screenshot(path='wip/all_sell.png')
    B.locator('#ordersBody .dn-row[data-shop]').click(); B.wait_for_timeout(900)
    ok('нажатие открывает входящие заказы страницы', B.is_visible('#dnShop') and B.locator('#dnShop .dn-card').count()==1 and 'Манты' in B.inner_text('#dnShop'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); ok('«Назад» — снова общий список', B.is_visible('#ordersPage') and not B.is_visible('#dnShop'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); ok('ещё «Назад» — список закрыт', not B.is_visible('#ordersPage'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
