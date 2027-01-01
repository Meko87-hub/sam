# Доставка товаров из корзины: «Доставить мне», адрес, цена по зоне, заказ уходит в чат с адресом
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8934'))
import json
SEED3="""(z)=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.shop_delivery=z?{shA:z}:{};d.orders=[];localStorage.setItem('fake.db',JSON.stringify(d));
localStorage.setItem('cart.v1',JSON.stringify([{id:'c1',t:'Платье летнее',price:9000,cur:'KZT',pic:'',sk:'s:shA',skind:'shop',sid:'shA',sn:'Кафе «Айна»',sp:'',tp:'clothes',q:1,note:'',at:Date.now()},{id:'c2',t:'Кроссовки',price:450,cur:'TMT',pic:'',sk:'p:p3',skind:'man',sid:'p3',sn:'Керим',sp:'',tp:'clothes',q:1,note:'',at:Date.now()}]))}"""
def db(A): return json.loads(A.evaluate("localStorage.getItem('fake.db')"))
G="#cartBody .cartp-group[data-seller='s:shA']"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    M=mk(b,390,800,True); M.evaluate(SEED3,None); M.reload(); M.wait_for_timeout(1800); M.evaluate("APP_CART.open()"); M.wait_for_timeout(1200)
    ok('доставка у страницы выключена: кнопки «Доставить мне» нет',M.is_visible(G) and M.locator('.cartp-dlv-b').count()==0)
    M.evaluate(SEED3,{'zones':{'city':{'on':True,'price':1200},'country':{'on':True,'price':3000}},'cur':'KZT','min':5000,'free':15000}); M.reload(); M.wait_for_timeout(1800); M.evaluate("APP_CART.open()"); M.wait_for_timeout(1500)
    ok('страница доставляет: у её товаров кнопка «Доставить мне», у частного продавца её нет',M.locator(G+' .cartp-dlv-b').count()==1 and M.locator('.cartp-dlv-b').count()==1)
    M.click(G+' .cartp-dlv-b'); M.wait_for_timeout(1400)
    ok('форма адреса без телефона; вопрос «Есть доставка?» скрыт',M.is_visible('#dlvStreet') and M.locator('#dlvPhone').count()==0 and not M.is_visible(G+' [data-ask=ship]'))
    q=M.inner_text('#dlvQuote'); ok('цена по городу 1 200 и подсказка «ещё на 6 000 — и бесплатно»',('по городу' in q) and ('1 200' in q) and ('Ещё на 6 000' in q),q)
    ok('цена доставки в кнопке',('доставка 1 200' in M.inner_text(G+' .cartp-go')) and not M.is_disabled(G+' .cartp-go'),M.inner_text(G+' .cartp-go'))
    M.click(G+' .cartp-go'); M.wait_for_timeout(900); ok('без улицы и дома не оформить',len(db(M).get('orders',[]))==0 and 'улицу и дом' in M.inner_text('body'))
    M.fill('#dlvCity','Астана'); M.wait_for_timeout(1500); q=M.inner_text('#dlvQuote'); ok('другой город страны: зона «по стране», 3 000',('по стране' in q) and ('3 000' in q),q)
    M.fill('#dlvCity','Ташкент'); M.wait_for_timeout(1500); ok('другая страна (зона выключена): «Сюда не доставляет», кнопка выключена',('Сюда не доставляет' in M.inner_text('#dlvQuote')) and M.is_disabled(G+' .cartp-go'),M.inner_text('#dlvQuote'))
    M.fill('#dlvCity','Алматы'); M.wait_for_timeout(1500); M.fill('#dlvStreet','Абая'); M.fill('#dlvHouse','12'); M.fill('#dlvMark','Синие ворота')
    M.evaluate("document.getElementById('dlvQuote').scrollIntoView({block:'center'})"); M.screenshot(path='wip/dl4_cart.png'); M.click(G+' .cartp-go'); M.wait_for_timeout(1500)
    d=db(M); o=d.get('orders',[]); ok('заказ создан: зона «город», доставка 1 200, адрес без телефона',len(o)==1 and o[0].get('deliv_zone')=='city' and o[0].get('deliv_price')==1200 and o[0]['deliv']['street']=='Абая' and 'phone' not in o[0]['deliv'],o)
    ok('вопрос о доставке в заказ не попал','ship' not in (o[0].get('asks') or []),o[0].get('asks'))
    msg=[m for m in d['messages'] if '‹order:' in (m.get('body') or m.get('text') or '')][-1]; t=msg.get('body') or msg.get('text')
    ok('в чат ушло: «Доставка по городу: 1 200 …» и «Адрес: Абая 12, Алматы. Ориентир: Синие ворота»','Доставка по городу: 1 200' in t and 'Адрес: Абая 12, Алматы. Ориентир: Синие ворота' in t and 'Есть доставка' not in t,t)
    ok('товары страницы ушли из корзины, частный остался',M.evaluate("APP_CART.count()")==1)
    ok('корзина: ошибок нет',not M.er,M.er)
    # минимум
    B=mk(b,390,800,True); B.evaluate(SEED3,{'zones':{'city':{'on':True,'price':1200}},'cur':'KZT','min':20000}); B.reload(); B.wait_for_timeout(1800); B.evaluate("APP_CART.open()"); B.wait_for_timeout(1500); B.click(G+' .cartp-dlv-b'); B.wait_for_timeout(1400)
    q=B.inner_text('#dlvQuote'); ok('минимум 20 000, в корзине 9 000: «добавьте ещё на 11 000», оформить с доставкой нельзя',('от 20 000' in q) and ('11 000' in q) and B.is_disabled(G+' .cartp-go'),q)
    B.click(G+' .cartp-dlv-b'); B.wait_for_timeout(600); ok('выключил «Доставить мне»: можно оформить как раньше, вопрос о доставке вернулся',not B.is_disabled(G+' .cartp-go') and B.is_visible(G+' [data-ask=ship]') and B.locator('#dlvStreet').count()==0)
    # без файла 96
    N=mk(b,390,800,True); N.evaluate(SEED3,{'zones':{'city':{'on':True,'price':1200}},'cur':'KZT'}); N.evaluate("localStorage.setItem('fake.no96','1')"); N.reload(); N.wait_for_timeout(1800); N.evaluate("APP_CART.open()"); N.wait_for_timeout(1500); N.click(G+' .cartp-dlv-b'); N.wait_for_timeout(1400); N.fill('#dlvStreet','Абая'); N.fill('#dlvHouse','1'); N.click(G+' .cartp-go'); N.wait_for_timeout(1200)
    ok('без файла 96: честное сообщение, заказ не потерян, можно оформить без доставки',('после обновления базы' in N.inner_text('body')) and N.evaluate("APP_CART.count()")==2 and not N.is_disabled(G+' .cartp-go') and not N.er,N.er)
    W2=mk(b,1910,900); W2.evaluate(SEED3,{'zones':{'city':{'on':True,'price':0}},'cur':'KZT'}); W2.reload(); W2.wait_for_timeout(2000); W2.evaluate("APP_CART.open()"); W2.wait_for_timeout(1500); W2.click(G+' .cartp-dlv-b'); W2.wait_for_timeout(1400)
    ok('ноутбук: форма на месте, доставка бесплатно',W2.is_visible('#dlvStreet') and 'бесплатно' in W2.inner_text('#dlvQuote') and not W2.er,W2.er); W2.screenshot(path='wip/dl4_web.png')
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
