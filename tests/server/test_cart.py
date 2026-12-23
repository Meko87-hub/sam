from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8841','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8841/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
SEED="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db')||'{}'),t=Date.now();d.people=d.people||[];d.posts=d.posts||[];
 var now=new Date().toISOString();
 d.people.push({id:'p2',handle:'aina',name:'Айна Мередова',city:'Ашхабад',about:'',photo:'',tags:[],seen_at:now,created_at:now});
 d.people.push({id:'p3',handle:'kerim',name:'Керим',city:'Ашхабад',about:'',photo:'',tags:[],seen_at:now,created_at:now});
 function hx(n){return ('0'.repeat(31)+n.toString(16)).slice(-32)}
 function ad(id,who,topic,sub,title,price,facts,min){d.posts.push({id:id,author:who,created_at:new Date(t-min*60000).toISOString(),hidden:false,person:who,shop:null,topic:topic,body:'',city:'Ашхабад',photo:hx(min)+'_1600x1200.jpg',pics:[],sub:sub,title:title,facts:facts||[],price:price,cur:price===null?'':'TMT'});}
 ad('g1','p2','clothes','Обувь и сумки › Кроссовки','Кроссовки Nike, 42 размер',450,[['Я','Продаю']],1);
 ad('g2','p2','clothes','Спортивная одежда › Костюмы','Спортивный костюм',300,[['Я','Продаю']],2);
 ad('g3','p3','tech','Смартфоны и гаджеты › Наушники и часы','Наушники беспроводные',null,[],3);
 ad('x1','p3','masters','Мастера по дому › Сантехники','Сантехник, выезд',100,[],4);
 ad('x2','p3','clothes','Обувь и сумки › Кроссовки','Куплю кроссовки 43',200,[['Я','Куплю']],5);
 ad('x3','p3','auto','Продажа автомобилей › Легковые','Toyota Camry',300000,[],6);
 ad('x4','p3','clothes','Ткани, пошив и ремонт › Пошив на заказ','Пошив платьев',500,[],7);
 localStorage.setItem('fake.db',JSON.stringify(d))})()"""
OPEN="(function(t){var c=Array.from(document.querySelectorAll('.cm-adc')).filter(function(x){return x.textContent.indexOf(t)>=0})[0];if(c){c.click();}return !!c;})"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for name,(w,h) in [('ph',(390,844)),('tab',(800,1280))]:
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(300)
        pg.evaluate("localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))"); pg.reload(); pg.wait_for_timeout(900)
        pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(1200)
        ok(name+': пустая корзина — значка нет', pg.locator('#cartFeed').count()==1 and pg.is_hidden('#cartFeed'))
        pg.evaluate("window.APP_FEED.go('new')"); pg.wait_for_timeout(1500)
        ok(name+': объявления на месте, значка в шапке нет', pg.locator('.cm-adc').count()==7 and pg.is_hidden('#cartComm'), pg.locator('.cm-adc').count())
        def openAd(t):
            pg.evaluate(OPEN+"("+json.dumps(t)+")"); pg.wait_for_timeout(500)
        def closeAd():
            pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(350)
        for t in ['Сантехник','Куплю кроссовки','Toyota Camry','Пошив платьев']:
            openAd(t); ok(name+': у «'+t+'» кнопки «В корзину» нет', pg.is_visible('#adView') and pg.locator('#adBody .cart-add').count()==0); closeAd()
        openAd('Кроссовки Nike'); ok(name+': у товара есть «В корзину»', pg.inner_text('#adBody .cart-add')=='В корзину')
        bb=pg.locator('#adBody .cart-add').bounding_box(); ok(name+': кнопка удобна пальцу и не вылезает', bb and bb['height']>=44 and bb['x']>=0 and bb['x']+bb['width']<=w, str(bb))
        pg.click('#adBody .cart-add'); pg.wait_for_timeout(300)
        ok(name+': надпись на кнопке в одну строку', pg.locator('#adBody .cart-add').bounding_box()['height']<=60)
        ok(name+': одно нажатие — товар в корзине, со страницы не ушли', pg.inner_text('#adBody .cart-add')=='В корзине ✓' and pg.is_visible('#adView') and pg.evaluate("APP_CART.count()")==1)
        ok(name+': подсказка «Добавлено» с кнопкой «Открыть»', pg.is_visible('#cartSnack') and 'Добавлено' in pg.inner_text('#cartSnack') and pg.is_visible('#cartSnackOpen'))
        pg.screenshot(path='/home/claude/wip/cart_add_'+name+'.png')
        closeAd(); ok(name+': в шапке объявлений значок со счётчиком 1', pg.is_visible('#cartComm') and pg.inner_text('#cartComm .cart-n')=='1')
        openAd('Спортивный костюм'); pg.click('#adBody .cart-add'); pg.wait_for_timeout(200); closeAd()
        openAd('Наушники'); pg.click('#adBody .cart-add'); pg.wait_for_timeout(200)
        pg.click('#adBody .cart-add'); pg.wait_for_timeout(400); ok(name+': повторное нажатие открывает корзину', pg.is_visible('#cartPage'))
        ok(name+': шапка корзины: 3 товара, 2 продавца', pg.inner_text('#cartSub')=='3 товара · 2 продавца', pg.inner_text('#cartSub'))
        gs=pg.locator('.cartp-group'); ok(name+': товары разложены по продавцам', gs.count()==2 and 'Айна' in gs.nth(0).inner_text() and gs.nth(0).locator('.cartp-item').count()==2 and 'Керим' in gs.nth(1).inner_text() and gs.nth(1).locator('.cartp-item').count()==1)
        ok(name+': итог первого продавца 750 TMT', '750 TMT' in gs.nth(0).locator('.cartp-sum').inner_text(), gs.nth(0).locator('.cartp-sum').inner_text())
        ok(name+': у товара без цены — «по договорённости»', 'по договорённости' in gs.nth(1).inner_text().lower())
        pg.click('.cartp-item[data-id=g1] .cartp-q button >> nth=1'); pg.wait_for_timeout(200)
        ok(name+': «+» увеличил количество и сумму', pg.inner_text('.cartp-item[data-id=g1] .cartp-q b')=='2' and '1 200 TMT' in pg.locator('.cartp-group').nth(0).locator('.cartp-sum').inner_text() and pg.inner_text('#cartSub').startswith('4 товара'), pg.inner_text('#cartSub'))
        pg.fill('.cartp-item[data-id=g1] .cartp-notein','42 размер, чёрные'); pg.wait_for_timeout(150)
        pg.screenshot(path='/home/claude/wip/cart_'+name+'.png')
        nb=pg.locator('.cartp-item[data-id=g1] .cartp-notein').bounding_box(); ok(name+': поле пожелания широкое', nb['width']>=170, nb['width'])
        ok(name+': корзина не шире экрана', pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")==0 and pg.evaluate("(function(){var r=document.getElementById('cartPage').getBoundingClientRect();return r.width>300&&r.height>500})()"))
        pg.reload(); pg.wait_for_timeout(1300)
        ok(name+': после перезапуска корзина и пожелание на месте, значок на главной', pg.is_visible('#cartFeed') and pg.inner_text('#cartFeed .cart-n')=='4' and pg.evaluate("JSON.parse(localStorage.getItem('cart.v1'))[0].note")=='42 размер, чёрные')
        cb=pg.locator('#cartFeed').bounding_box(); fb=pg.locator('#fdSaved').bounding_box(); tb=pg.locator('#fdTabs').bounding_box()
        ok(name+': кружок корзины в ленте под значками, в пределах экрана, вкладки не задеты', cb and cb['x']>=0 and cb['x']+cb['width']<=w and cb['y']>=tb['y']+tb['height']-4 and cb['width']>=44, [cb,tb])
        tabs=pg.evaluate("Array.from(document.querySelectorAll('#fdTabs button')).every(function(b){var r=b.getBoundingClientRect(),p=b.parentElement.getBoundingClientRect();return r.right<=p.right+1})"); ok(name+': все вкладки ленты видны целиком', tabs)
        fbtn=pg.locator('.fd-post.has-cap .fd-btns .cart-add').first; ok(name+': в ленте у товара кнопка корзины рядом с «Написать»', fbtn.count()==1 and fbtn.is_visible() and fbtn.bounding_box()['x']+fbtn.bounding_box()['width']<=w-60, str(fbtn.bounding_box() if fbtn.count() else None))
        pg.screenshot(path='/home/claude/wip/cart_feed_'+name+'.png')
        pg.click('#cartFeed'); pg.wait_for_timeout(300)
        # --- шаг 2: оформление заказа ---
        g0=pg.locator('.cartp-group').nth(0)
        ok(name+': под продавцом вопросы и кнопка «Оформить заказ»', g0.locator('.cartp-ask').count()==4 and g0.locator('.cartp-ask.on').count()==2 and g0.locator('.cartp-go').inner_text()=='Оформить заказ', g0.locator('.cartp-ask').all_inner_texts())
        ok(name+': несколько вещей — вопрос про скидку за несколько, одежда — про примерку', 'за несколько вещей' in g0.locator('.cartp-ask[data-ask=sale]').inner_text() and g0.locator('.cartp-ask[data-ask=fit]').count()==1 and pg.locator('.cartp-group').nth(1).locator('.cartp-ask[data-ask=fit]').count()==0)
        g0.locator('.cartp-ask[data-ask=fit]').click(); pg.wait_for_timeout(100); ok(name+': вопрос включается касанием', g0.locator('.cartp-ask.on').count()==3)
        pg.locator('.cartp-go').nth(0).scroll_into_view_if_needed(); pg.screenshot(path='/home/claude/wip/cart_go_'+name+'.png')
        g0.locator('.cartp-go').click(); pg.wait_for_timeout(1200)
        d=json.loads(pg.evaluate("localStorage.getItem('fake.db')")); od=d.get('orders',[]); ms=d.get('messages',[])
        ok(name+': заказ записан на сервере: продавец, 2 товара, вопросы', len(od)==1 and od[0]['seller']=='p2' and len(od[0]['items'])==2 and od[0]['items'][0]['q']==2 and set(od[0]['asks'])=={'sale','ship','fit'} and od[0]['status']=='new', str(od)[:200])
        mt=ms[-1]['text'] if ms else ''; ok(name+': продавцу ушло сообщение-заказ', mt.startswith('🛒 Заказ · 3 товара · 1 200 TMT') and '1. Кроссовки Nike, 42 размер — 2 × 450 TMT' in mt and 'Пожелание: 42 размер, чёрные' in mt and 'Можно примерить?' in mt and mt.endswith('‹order:'+od[0]['id']+'›'), mt[:120])
        ok(name+': товары этого продавца ушли из корзины, чужие остались', pg.locator('.cartp-group').count()==1 and 'Керим' in pg.inner_text('.cartp-group') and pg.evaluate("APP_CART.count()")==1)
        ok(name+': подсказка «Заказ отправлен» с кнопкой «Открыть чат»', pg.is_visible('#cartSnack') and 'Заказ отправлен' in pg.inner_text('#cartSnack') and pg.is_visible('#cartSnackAct'))
        pg.click('#cartSnackAct'); pg.wait_for_timeout(1300)
        ok(name+': открылся чат с продавцом, заказ — карточкой', pg.is_hidden('#cartPage') and pg.is_visible('#chat') and pg.locator('#chLog .ch-msg.order .od').count()==1 and 'Айна' in pg.inner_text('#chName'))
        oc=pg.locator('#chLog .ch-msg.order'); tx=oc.inner_text()
        ok(name+': в карточке товары, пожелание, итог и вопросы; метки не видно', oc.locator('.od-item').count()==2 and '42 размер, чёрные' in tx and '1 200 TMT' in tx and oc.locator('.od-asks span').count()==3 and '‹order' not in tx, tx[:160])
        ob=oc.bounding_box(); ok(name+': карточка заказа помещается по ширине', ob and ob['x']>=0 and ob['x']+ob['width']<=w, str(ob))
        pg.screenshot(path='/home/claude/wip/cart_chat_'+name+'.png')
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(700)
        if pg.is_visible('#peList'):
            row=pg.inner_text('#peList .pe-row'); ok(name+': в списке чатов — заголовок заказа одной строкой', 'Заказ · 3 товара' in row and '‹order' not in row and 'Кроссовки' not in row, row)
        for _ in range(4):
            if pg.is_visible('#cartFeed'): break
            pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(400)
        # база без файла 45: частному продавцу заказ всё равно доходит
        pg.evaluate("localStorage.setItem('fake.no45','1')"); pg.click('#cartFeed'); pg.wait_for_timeout(300)
        pg.locator('.cartp-go').click(); pg.wait_for_timeout(1200)
        d=json.loads(pg.evaluate("localStorage.getItem('fake.db')")); mt=d['messages'][-1]['text']
        ok(name+': без файла 45 заказ частному продавцу уходит сообщением', mt.startswith('🛒 Заказ · 1 товар') and mt.endswith('‹order:-›') and len(d.get('orders',[]))==1 and pg.evaluate("APP_CART.count()")==0, mt[:80])
        pg.evaluate("localStorage.removeItem('fake.no45')")
        # возвращаем три товара для проверок удаления
        pg.evaluate("localStorage.setItem('cart.v1', JSON.stringify([{id:'g1',t:'Кроссовки Nike, 42 размер',price:450,cur:'TMT',sk:'p:p2',skind:'man',sid:'p2',sn:'Айна Мередова',sp:'',q:2,note:''},{id:'g2',t:'Спортивный костюм',price:300,cur:'TMT',sk:'p:p2',skind:'man',sid:'p2',sn:'Айна Мередова',sp:'',q:1,note:''},{id:'g3',t:'Наушники',price:null,cur:'',sk:'p:p3',skind:'man',sid:'p3',sn:'Керим',sp:'',q:1,note:''}])); APP_CART.reload()")
        pg.wait_for_timeout(200); pg.evaluate("APP_CART.open()"); pg.wait_for_timeout(300)
        pg.click('.cartp-item[data-id=g3] .cartp-del'); pg.wait_for_timeout(250)
        ok(name+': убрали товар — продавец без товаров исчез', pg.locator('.cartp-group').count()==1 and pg.inner_text('#cartSub')=='3 товара · 1 продавец', pg.inner_text('#cartSub'))
        pg.click('#cartClear'); pg.wait_for_timeout(150); ok(name+': очистка просит подтверждение', pg.locator('.cartp-item').count()==2)
        pg.click('#cartClear'); pg.wait_for_timeout(250); ok(name+': очистили — пустая корзина с подсказкой', 'Корзина пуста' in pg.inner_text('#cartBody') and pg.evaluate("APP_CART.count()")==0)
        ok(name+': «назад» закрывает корзину', pg.evaluate("window.APP_NAV.back()") is not False and pg.is_hidden('#cartPage') and pg.is_hidden('#cartFeed'))
        ctx.close()
    ok('ошибок на странице нет', not errs, errs[:3])
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
