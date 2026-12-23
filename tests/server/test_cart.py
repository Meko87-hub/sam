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
        pg.click('#cartFeed'); pg.wait_for_timeout(300); pg.click('.cartp-item[data-id=g3] .cartp-del'); pg.wait_for_timeout(250)
        ok(name+': убрали товар — продавец без товаров исчез', pg.locator('.cartp-group').count()==1 and pg.inner_text('#cartSub')=='3 товара · 1 продавец', pg.inner_text('#cartSub'))
        pg.click('#cartClear'); pg.wait_for_timeout(150); ok(name+': очистка просит подтверждение', pg.locator('.cartp-item').count()==2)
        pg.click('#cartClear'); pg.wait_for_timeout(250); ok(name+': очистили — пустая корзина с подсказкой', 'Корзина пуста' in pg.inner_text('#cartBody') and pg.evaluate("APP_CART.count()")==0)
        ok(name+': «назад» закрывает корзину', pg.evaluate("window.APP_NAV.back()") is not False and pg.is_hidden('#cartPage') and pg.is_hidden('#cartFeed'))
        ctx.close()
    ok('ошибок на странице нет', not errs, errs[:3])
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
