# Доставка, шаг 3: минимальный заказ, «бесплатно от суммы», статус «В пути», связь с покупателем
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8933'))
import json
VIEW="id=>{var d=JSON.parse(localStorage.getItem('fake.db'));window.APP_BIZ.view(d.shops.filter(x=>x.id===id)[0])}"
SEED2="""(z)=>{var d=JSON.parse(localStorage.getItem('fake.db'));var s=d.shops.filter(x=>x.id==='shA')[0];s.lat=43.238;s.lng=76.945;
d.shop_menu=[{id:901,shop:'shA',owner:'p2',title:'Плов',price:2500,cur:'KZT',portion:'350 г',cat:'Горячее',body:'',photo:'',off:false,pos:1},{id:902,shop:'shA',owner:'p2',title:'Чай',price:500,cur:'KZT',portion:'',cat:'Горячее',body:'',photo:'',off:false,pos:2}];d.shop_menu_cats={shA:['Горячее']};
d.dine_cfg={shA:true};d.dine_orders=[];d.shop_delivery=z?{shA:z}:{};localStorage.setItem('fake.db',JSON.stringify(d))}"""
def db(A): return json.loads(A.evaluate("localStorage.getItem('fake.db')"))
def cart(A,dish='Чай'):
    A.evaluate(VIEW,'shA'); A.wait_for_timeout(1300); A.locator('#bvMenu .mn-dish',has_text=dish).locator('.dn-b.plus').click(); A.wait_for_timeout(250); A.click('#dnBar'); A.wait_for_timeout(900)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    # продавец ставит правила
    M=mk(b,390,800,True); M.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.shop_delivery={shM0:{zones:{city:{on:true,price:700}},cur:'KZT'}};localStorage.setItem('fake.db',JSON.stringify(d))}"); M.reload(); M.wait_for_timeout(1800)
    M.evaluate(VIEW,'shM0'); M.wait_for_timeout(1300); M.click('#bvDeliverySet'); M.wait_for_timeout(900)
    ok('в настройках доставки есть «Сумма заказа»: два необязательных поля',M.is_visible('#dlvMin') and M.is_visible('#dlvFree') and M.input_value('#dlvMin')=='' and 'Можно оставить пустым' in M.inner_text('#dlvSet .dlv-rules'))
    M.fill('#dlvMin','3000'); M.fill('#dlvFree','1000'); M.click('#dlvSave'); M.wait_for_timeout(400); ok('«бесплатно от» меньше минимума не сохранить','не может быть меньше' in M.inner_text('#dlvNote'),M.inner_text('#dlvNote'))
    M.fill('#dlvFree','10000'); M.evaluate("document.querySelector('#dlvSet .dlv-rules').scrollIntoView({block:'center'})"); M.screenshot(path='wip/dl3_set.png'); M.click('#dlvSave'); M.wait_for_timeout(1100)
    r=db(M)['shop_delivery']['shM0']; ok('сохранено: минимум 3000, бесплатно от 10000, зона на месте',r.get('min')==3000 and r.get('free')==10000 and r['zones']['city']['price']==700,r)
    t=M.inner_text('#bvDelivery'); ok('на странице: «заказ от 3 000 … · бесплатно от 10 000 …»','заказ от 3 000' in t and 'бесплатно от 10 000' in t,t)
    M.click('#bvDeliverySet'); M.wait_for_timeout(900); ok('при повторном открытии правила на месте',M.input_value('#dlvMin')=='3000' and M.input_value('#dlvFree')=='10000'); M.fill('#dlvMin',''); M.fill('#dlvFree',''); M.click('#dlvSave'); M.wait_for_timeout(1000)
    r=db(M)['shop_delivery']['shM0']; ok('поля очищены — правил нет',not r.get('min') and not r.get('free'),r); ok('продавец: ошибок нет',not M.er,M.er)
    # покупатель
    B=mk(b,390,800,True); B.evaluate(SEED2,{'zones':{'city':{'on':True,'price':700}},'cur':'KZT','min':2000,'free':5000}); B.reload(); B.wait_for_timeout(1800); cart(B,'Чай'); B.click('#dnCart .dn-opt[data-v=delivery]'); B.wait_for_timeout(1300)
    q=B.inner_text('#dlvQuote'); ok('чай за 500 при минимуме 2 000: «добавьте ещё на 1 500», отправить нельзя',('Доставка при заказе от 2 000' in q) and ('ещё на 1 500' in q) and B.is_disabled('#dnSend') and not B.is_visible('#dnDlvSum'),q); B.evaluate("document.getElementById('dlvQuote').scrollIntoView({block:'center'})"); B.screenshot(path='wip/dl3_min.png')
    B.locator('#dnCart .dn-line',has_text='Чай').locator('.dn-b.plus').click(); B.wait_for_timeout(300)
    for _ in range(3): B.locator('#dnCart .dn-line',has_text='Чай').locator('.dn-b.plus').click(); B.wait_for_timeout(250)
    B.wait_for_timeout(1300); q=B.inner_text('#dlvQuote'); ok('5 чаёв = 2 500: доставка 700 и подсказка «ещё на 2 500 — и бесплатно»',('700' in q) and ('Ещё на 2 500' in q) and ('доставка бесплатно' in q) and not B.is_disabled('#dnSend'),q)
    ok('форма «Доставка» не сбросилась при изменении количества',B.is_visible('#dlvStreet') and B.evaluate("document.querySelector('#dnCart .dn-opt[data-v=delivery]').classList.contains('on')"))
    for _ in range(5): B.locator('#dnCart .dn-line',has_text='Чай').locator('.dn-b.plus').click(); B.wait_for_timeout(250)
    B.wait_for_timeout(1300); q=B.inner_text('#dlvQuote'); ok('10 чаёв = 5 000: доставка бесплатно, в кнопке доплаты нет',('бесплатно' in q) and ('заказ от 5 000' in q) and 'доставка' not in B.inner_text('#dnSend') and 'бесплатно' in B.inner_text('#dnDlvSum'),q+' | '+B.inner_text('#dnSend')); B.evaluate("document.getElementById('dlvQuote').scrollIntoView({block:'center'})"); B.screenshot(path='wip/dl3_free.png')
    B.fill('#dlvStreet','Абая'); B.fill('#dlvHouse','12'); B.click('#dnSend'); B.wait_for_timeout(1200); o=db(B)['dine_orders']; ok('заказ ушёл с доставкой 0',len(o)==1 and o[0]['deliv_price']==0 and o[0]['kind']=='delivery',o)
    ok('покупатель: ошибок нет',not B.er,B.er)
    # без файла 95: всё как на шаге 2
    N=mk(b,390,800,True); N.evaluate(SEED2,{'zones':{'city':{'on':True,'price':700}},'cur':'KZT','min':2000}); N.evaluate("localStorage.setItem('fake.no95','1')"); N.reload(); N.wait_for_timeout(1800); cart(N,'Чай'); N.click('#dnCart .dn-opt[data-v=delivery]'); N.wait_for_timeout(1300)
    ok('без файла 95: цена считается по-старому, отправить можно',('700' in N.inner_text('#dlvQuote')) and not N.is_disabled('#dnSend') and not N.er,N.inner_text('#dlvQuote'))
    N.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.shop_delivery.shM0={zones:{city:{on:true,price:1}},cur:'KZT'};localStorage.setItem('fake.db',JSON.stringify(d))}"); N.reload(); N.wait_for_timeout(1800); N.evaluate(VIEW,'shM0'); N.wait_for_timeout(1300); N.click('#bvDeliverySet'); N.wait_for_timeout(900)
    ok('без файла 95: полей «Сумма заказа» у продавца нет, зоны работают',N.locator('#dlvMin').count()==0 and N.is_visible('#dlvSet .dlv-zone[data-z=city]') and not N.er,N.er)
    # пульт: «Передал курьеру» → «В пути» → «Доставлен»
    od=dict(o[0]); od.update({'shop':'shM0','buyer':'p2','status':'accepted','deliv_price':700})
    S=mk(b,390,800,True); S.evaluate("(o)=>{var d=JSON.parse(localStorage.getItem('fake.db'));var s=d.shops.filter(x=>x.id==='shM0')[0];s.places=['food:Кафе и рестораны › Национальная кухня'];d.dine_cfg={shM0:true};d.dine_orders=[o];localStorage.setItem('fake.db',JSON.stringify(d))}",od); S.reload(); S.wait_for_timeout(1800)
    S.evaluate("document.getElementById('meBtn').click()"); S.wait_for_timeout(700); S.evaluate("()=>{APP_BIZ.view(APP_BIZ.pages()[0])}"); S.wait_for_timeout(1200); S.evaluate("window.APP_DINE.pult()"); S.wait_for_timeout(1300)
    S.evaluate("()=>{var t=[].filter.call(document.querySelectorAll('#dnShop button'),b=>/В работе/.test(b.textContent))[0];if(t){t.click()}}"); S.wait_for_timeout(900)
    t=S.inner_text('#dnShop'); ok('принятая доставка: кнопка «Передал курьеру», а не «Заказ готов»','Передал курьеру' in t and 'Заказ готов' not in t,t[:300])
    ok('продавцу: «Возьмите с покупателя за доставку», «Звонок в DaiFu», «Написать»','Возьмите с покупателя за доставку' in t and S.locator('#dnShop .dlv-call').count()==1 and S.locator('#dnShop .dlv-write').count()==1); S.screenshot(path='wip/dl3_pult.png')
    S.locator('#dnShop button',has_text='Передал курьеру').click(); S.wait_for_timeout(1200); t=S.inner_text('#dnShop'); ok('после передачи: «Доставлен» и «Не застали»',db(S)['dine_orders'][0]['status']=='ready' and 'Доставлен' in t and 'Не застали' in t,t[:300])
    S.locator('#dnShop button',has_text='Доставлен').first.click(); S.wait_for_timeout(1200); ok('доставлен: заказ выполнен',db(S)['dine_orders'][0]['status']=='done'); ok('пульт: ошибок нет',not S.er,S.er)
    # покупатель видит «Курьер в пути»
    B.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.dine_orders[0].status='ready';localStorage.setItem('fake.db',JSON.stringify(d))}"); B.reload(); B.wait_for_timeout(1800); B.evaluate(VIEW,'shA'); B.wait_for_timeout(1500)
    B.evaluate("()=>{var x=document.getElementById('dnBar')||document.querySelector('.dn-live');if(x){x.click()}}"); B.wait_for_timeout(1000); t=B.inner_text('body')
    ok('покупатель: «Курьер в пути», шаги «В пути» и «Доставлен»','Курьер в пути' in t and 'В пути' in t and 'Доставлен' in t,[x for x in t.split('\n') if 'пути' in x or 'Готов' in x][:6]); B.screenshot(path='wip/dl3_way.png')
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
