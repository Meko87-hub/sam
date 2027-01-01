# Доставка, шаг 2: покупатель выбирает «Доставка», пишет адрес, видит цену по зоне и отправляет заказ
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8932'))
import json
VIEW="id=>{var d=JSON.parse(localStorage.getItem('fake.db'));window.APP_BIZ.view(d.shops.filter(x=>x.id===id)[0])}"
SEED2="""(z)=>{var d=JSON.parse(localStorage.getItem('fake.db'));var s=d.shops.filter(x=>x.id==='shA')[0];s.lat=43.238;s.lng=76.945;
d.shop_menu=[{id:901,shop:'shA',owner:'p2',title:'Плов',price:2500,cur:'KZT',portion:'350 г',cat:'Горячее',body:'',photo:'',off:false,pos:1},{id:902,shop:'shA',owner:'p2',title:'Чай',price:500,cur:'KZT',portion:'',cat:'Горячее',body:'',photo:'',off:false,pos:2}];d.shop_menu_cats={shA:['Горячее']};
d.dine_cfg={shA:true};d.dine_orders=[];d.shop_delivery=z?{shA:{zones:z,cur:'KZT'}}:{};localStorage.setItem('fake.db',JSON.stringify(d))}"""
def db(A): return json.loads(A.evaluate("localStorage.getItem('fake.db')"))
def cart(A):
    A.evaluate(VIEW,'shA'); A.wait_for_timeout(1300); A.locator('#bvMenu .mn-dish',has_text='Плов').locator('.dn-b.plus').click(); A.wait_for_timeout(250); A.click('#dnBar'); A.wait_for_timeout(900)
OPTS="[].map.call(document.querySelectorAll('#dnCart .dn-seg')[0].querySelectorAll('.dn-opt'),o=>o.getAttribute('data-v')).join()"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctxs=[]
    M=mk(b,390,800,True); M.evaluate(SEED2,None); M.reload(); M.wait_for_timeout(1800); cart(M)
    ok('доставка у продавца выключена: в оформлении только «Заберу сам» и «В зале»',M.evaluate(OPTS)=='pickup,hall',M.evaluate(OPTS))
    M.evaluate(SEED2,{'city':{'on':True,'price':700},'out':{'on':True,'price':3000,'km':40}}); M.evaluate("localStorage.removeItem('dine.cart.shA')"); M.reload(); M.wait_for_timeout(1800); cart(M)
    ok('продавец включил доставку: появилась третья кнопка «Доставка»',M.evaluate(OPTS)=='pickup,hall,delivery',M.evaluate(OPTS))
    M.click('#dnCart .dn-opt[data-v=delivery]'); M.wait_for_timeout(1200)
    ok('форма адреса: город подставлен из профиля, улица, дом, квартира, ориентир, телефон',M.is_visible('#dlvStreet') and M.input_value('#dlvCity')=='Алматы' and M.is_visible('#dlvHouse') and M.is_visible('#dlvFlat') and M.is_visible('#dlvMark') and M.is_visible('#dlvPhone') and M.is_visible('#dlvGeo'))
    ok('цена посчитана сразу: по городу 700',('по городу' in M.inner_text('#dlvQuote')) and '700' in M.inner_text('#dlvQuote') and 'ok' in M.get_attribute('#dlvQuote','class'),M.inner_text('#dlvQuote'))
    ok('доставка видна отдельной строкой и в кнопке',M.is_visible('#dnDlvSum') and '700' in M.inner_text('#dnDlvSum') and 'доставка 700' in M.inner_text('#dnSend') and '2 500' in M.inner_text('#dnSend'),M.inner_text('#dnSend'))
    ok('подпись про оплату при получении','оплачиваете при получении' in M.inner_text('#dnCart'))
    M.click('#dnSend'); M.wait_for_timeout(700); ok('без улицы и дома не отправить',len(db(M)['dine_orders'])==0 and 'улицу и дом' in M.inner_text('#dnCart'),M.inner_text('#dnCart')[-200:])
    M.fill('#dlvCity','Мары'); M.wait_for_timeout(1500)
    ok('другой город другой страны: «Сюда не доставляет», кнопка выключена',('Сюда не доставляет' in M.inner_text('#dlvQuote') or 'покажите точку' in M.inner_text('#dlvQuote')) and M.is_disabled('#dnSend') and not M.is_visible('#dnDlvSum'),M.inner_text('#dlvQuote'))
    M.screenshot(path='wip/dl2_no.png')
    M.fill('#dlvCity','Алматы'); M.wait_for_timeout(1500); M.fill('#dlvStreet','Абая'); M.fill('#dlvHouse','12'); M.fill('#dlvFlat','7'); M.fill('#dlvMark','Синие ворота'); M.fill('#dlvPhone','abc'); M.click('#dnSend'); M.wait_for_timeout(700)
    ok('кривой телефон не проходит',len(db(M)['dine_orders'])==0 and 'Телефон' in M.inner_text('#dnCart'))
    M.fill('#dlvPhone','+7 700 123 45 67'); M.evaluate("document.getElementById('dlvQuote').scrollIntoView({block:'center'})"); M.screenshot(path='wip/dl2_form.png'); M.click('#dnSend'); M.wait_for_timeout(1200)
    o=db(M)['dine_orders']; ok('заказ ушёл: вид «доставка», адрес, цена 700, зона «город»',len(o)==1 and o[0]['kind']=='delivery' and o[0]['deliv']['street']=='Абая' and o[0]['deliv']['house']=='12' and o[0]['deliv_price']==700 and o[0]['deliv_zone']=='city',o)
    t=M.inner_text('body'); ok('покупатель видит адрес и цену доставки в статусе заказа',M.is_visible('.dlv-where') and 'Абая 12' in M.inner_text('.dlv-where') and '700' in M.inner_text('.dlv-where') and 'Доставка' in t,M.inner_text('.dlv-where') if M.is_visible('.dlv-where') else '')
    ok('покупателю его телефон в карточке не дублируется ссылкой',M.locator('.dlv-where .dlv-tel').count()==0); M.screenshot(path='wip/dl2_status.png')
    sv=json.loads(M.evaluate("localStorage.getItem('dlv.addr')")); ok('адрес запомнен на устройстве без телефона и точки',sv.get('street')=='Абая' and 'phone' not in sv and 'lat' not in sv,sv)
    ok('телефон: ошибок нет',not M.er,M.er)
    # за город по точке GPS
    c2=b.new_context(viewport={'width':390,'height':800},has_touch=True,geolocation={'latitude':43.40,'longitude':77.10},permissions=['geolocation']); 
    G=mk(b,390,800,True,ctx=c2) if 'ctx' in mk.__code__.co_varnames else None
    if G is None:
        G=mk(b,390,800,True); G.context.grant_permissions(['geolocation']); G.context.set_geolocation({'latitude':43.40,'longitude':77.10})
    G.evaluate(SEED2,{'out':{'on':True,'price':3000,'km':40}}); G.evaluate("localStorage.removeItem('dine.cart.shA');localStorage.removeItem('dlv.addr')"); G.reload(); G.wait_for_timeout(1800); cart(G); G.click('#dnCart .dn-opt[data-v=delivery]'); G.wait_for_timeout(1200); G.fill('#dlvCity',''); G.wait_for_timeout(1300)
    ok('только «за город», точки нет: просит показать точку',('покажите точку' in G.inner_text('#dlvQuote')) and G.is_disabled('#dnSend'),G.inner_text('#dlvQuote'))
    G.click('#dlvGeo'); G.wait_for_timeout(1800); q=G.inner_text('#dlvQuote'); ok('точка поставлена: за город, километры и цена 3 000',('за город' in q) and ('км' in q) and '3 000' in q and 'Убрать точку' in G.inner_text('#dlvGeo'),q)
    G.evaluate("document.getElementById('dlvGeo').scrollIntoView({block:'center'})"); G.screenshot(path='wip/dl2_out.png'); G.fill('#dlvMark','Поляна у реки, белая палатка'); G.click('#dnSend'); G.wait_for_timeout(1200)
    o=db(G)['dine_orders']; ok('за город отправляется без улицы: точка и километры в заказе',len(o)==1 and o[0]['deliv_zone']=='out' and o[0]['deliv']['lat']==43.4 and o[0]['deliv'].get('km',0)>0,o)
    ok('в статусе есть ссылка «Открыть точку на карте»',G.locator('.dlv-where .dlv-map').count()==1)
    G.context.set_geolocation({'latitude':44.85,'longitude':78.0}); G.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.dine_orders=[];localStorage.setItem('fake.db',JSON.stringify(d));localStorage.removeItem('dine.cart.shA')}"); G.reload(); G.wait_for_timeout(1800); cart(G); G.click('#dnCart .dn-opt[data-v=delivery]'); G.wait_for_timeout(1000); G.click('#dlvGeo'); G.wait_for_timeout(1800)
    ok('слишком далеко: честный отказ с километрами',('Слишком далеко' in G.inner_text('#dlvQuote')) and G.is_disabled('#dnSend'),G.inner_text('#dlvQuote')); ok('GPS: ошибок нет',not G.er,G.er)
    # продавец видит адрес и телефон
    d=db(M); 
    S=mk(b,390,800,True); S.evaluate("(o)=>{var d=JSON.parse(localStorage.getItem('fake.db'));var s=d.shops.filter(x=>x.id==='shM0')[0];s.places=['food:Кафе и рестораны › Национальная кухня'];d.dine_cfg={shM0:true};o.shop='shM0';o.buyer='p2';d.dine_orders=[o];localStorage.setItem('fake.db',JSON.stringify(d))}",d['dine_orders'][0]); S.reload(); S.wait_for_timeout(1800)
    S.evaluate("document.getElementById('meBtn').click()"); S.wait_for_timeout(700); S.evaluate("()=>{APP_BIZ.view(APP_BIZ.pages()[0])}"); S.wait_for_timeout(1200); S.evaluate("window.APP_DINE.pult()"); S.wait_for_timeout(1500)
    ok('продавец: в карточке заказа адрес, ориентир, цена доставки и звонок',S.locator('#dnShop .dlv-where').count()>=1 and 'Абая 12' in S.inner_text('#dnShop') and 'Синие ворота' in S.inner_text('#dnShop') and S.locator('#dnShop .dlv-tel').count()==1 and 'Доставка' in S.inner_text('#dnShop'),S.inner_text('#dnShop')[:400]); S.screenshot(path='wip/dl2_seller.png'); ok('продавец: ошибок нет',not S.er,S.er)
    # без файла 94 и ноутбук
    N=mk(b,390,800,True); N.evaluate(SEED2,{'city':{'on':True,'price':700}}); N.evaluate("localStorage.setItem('fake.no94','1')"); N.reload(); N.wait_for_timeout(1800); cart(N); N.click('#dnCart .dn-opt[data-v=delivery]'); N.wait_for_timeout(1200)
    ok('без файла 94: честно «после обновления базы», отправить нельзя',('после обновления базы' in N.inner_text('#dlvQuote')) and N.is_disabled('#dnSend') and not N.er,N.inner_text('#dlvQuote'))
    N.click('#dnCart .dn-opt[data-v=pickup]'); N.wait_for_timeout(400); ok('…а «Заберу сам» работает как раньше',not N.is_disabled('#dnSend') and not N.is_visible('#dlvStreet'))
    W2=mk(b,1910,900); W2.evaluate(SEED2,{'city':{'on':True,'price':0}}); W2.reload(); W2.wait_for_timeout(2000); cart(W2); W2.click('#dnCart .dn-opt[data-v=delivery]'); W2.wait_for_timeout(1300)
    ok('ноутбук: форма адреса на месте, бесплатная доставка так и написана',W2.is_visible('#dlvStreet') and 'бесплатно' in W2.inner_text('#dlvQuote') and 'доставка' not in W2.inner_text('#dnSend'),W2.inner_text('#dlvQuote')+' | '+W2.inner_text('#dnSend')); W2.screenshot(path='wip/dl2_web.png'); ok('ноутбук: ошибок нет',not W2.er,W2.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
