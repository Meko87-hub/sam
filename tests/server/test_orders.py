from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8842','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8842/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def put(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def sync(a,b):
    for k in ('fake.db','fake.files','fake.seq'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def chat(pg,other):
        person=pg.evaluate("APP_SERVER.person('%s')"%other); pg.evaluate("p=>APP_CHAT.openWith(p)",person); pg.wait_for_timeout(1100)
    def reopen(pg,src,other):
        sync(src,pg); pg.reload(); pg.wait_for_timeout(1000); chat(pg,other)
    A=user(); page(A,'Мерет','meret_o'); B=user(800,1280); sync(A,B); page(B,'Айна Продавец','ayna_o'); sync(B,A)
    ids={x['handle']:x['id'] for x in D(B)['people']}; a,s=ids['meret_o'],ids['ayna_o']
    # покупатель А оформляет заказ у продавца Б
    A.reload(); A.wait_for_timeout(900)
    A.evaluate("""s=>{localStorage.setItem('cart.v1', JSON.stringify([{id:'g1',t:'Кроссовки Nike',price:450,cur:'TMT',sk:'p:'+s,skind:'man',sid:s,sn:'Айна Продавец',sp:'',tp:'clothes',q:2,note:'42 размер'},{id:'g2',t:'Спортивный костюм',price:300,cur:'TMT',sk:'p:'+s,skind:'man',sid:s,sn:'Айна Продавец',sp:'',tp:'clothes',q:1,note:''}])); APP_CART.reload(); APP_CART.open();}""",s); A.wait_for_timeout(400)
    ok('в шапке корзины есть «Мои заказы»', A.is_visible('#cartOrders'))
    A.click('.cartp-ask[data-ask=fit]'); A.click('.cartp-go'); A.wait_for_timeout(1200); A.click('#cartSnackAct'); A.wait_for_timeout(1300)
    oid=D(A)['orders'][0]['id']
    card=A.locator('#chLog .od[data-order="%s"]'%oid); ok('покупатель: на карточке состояние «Ждём ответа продавца»', card.count()==1 and card.locator('.od-state').inner_text()=='Ждём ответа продавца', card.inner_text()[-120:])
    ok('покупатель: из кнопок только «Отменить»', card.locator('.od-act').all_inner_texts()==['Отменить'], card.locator('.od-act').all_inner_texts())
    # продавец Б видит заказ
    reopen(B,A,a)
    cb=B.locator('#chLog .od[data-order="%s"]'%oid); ok('продавец: «Новый заказ» и три кнопки', cb.locator('.od-state').inner_text().startswith('Новый заказ') and cb.locator('.od-act').all_inner_texts()==['Подтвердить','Ответить на вопросы','Нет в наличии'], cb.locator('.od-act').all_inner_texts())
    bb=cb.bounding_box(); ok('продавец (планшет): карточка в пределах экрана, кнопки удобны пальцу', bb['x']>=0 and bb['x']+bb['width']<=800 and cb.locator('.od-act').first.bounding_box()['height']>=44, str(bb))
    B.screenshot(path='/home/claude/wip/order_seller.png')
    cb.locator('.od-act >> text=Ответить на вопросы').click(); B.wait_for_timeout(300)
    ok('окно ответа: скидка, доставка, примерка — то, о чём спросили; наличия нет', B.is_visible('#orSheet') and B.locator('#orSheet .ors-chips').count()==3 and B.locator('#orSheet .ors-chips[data-f=stock]').count()==0)
    B.click('#orSend'); B.wait_for_timeout(200); ok('пустой ответ не отправляется', B.is_visible('#orSheet') and D(B)['orders'][0]['status']=='new')
    B.click('#orSheet .ors-chips[data-f=sale] >> text="10%"'); B.fill('#orSheet [data-own=ship]','20 TMT'); B.click('#orSheet .ors-chips[data-f=fit] >> text="Примерить можно"'); B.fill('#orNote','Привезу завтра после 18:00'); B.wait_for_timeout(150)
    B.screenshot(path='/home/claude/wip/order_sheet.png')
    B.click('#orSend'); B.wait_for_timeout(1400)
    o=D(B)['orders'][0]; ok('ответ записан: состояние offer, скидка, доставка, примерка, приписка', o['status']=='offer' and o['reply']=={'sale':'10%','ship':'Платная: 20 TMT','fit':'Примерить можно','note':'Привезу завтра после 18:00'}, str(o['reply']))
    mt=D(B)['messages'][-1]['text']; ok('в чат ушёл ответ по заказу', mt.startswith('💬 Ответ по заказу') and 'Скидка: 10%' in mt and 'Доставка: Платная: 20 TMT' in mt and mt.endswith('‹oreply:%s.offer›'%oid), mt)
    ok('окно закрылось, ответ в чате карточкой без метки', B.is_hidden('#orSheet') and B.locator('#chLog .ch-msg.oreply .odr').count()==1 and '‹oreply' not in B.inner_text('#chLog'))
    ok('продавец: карточка заказа обновилась — ждём покупателя', cb.locator('.od-state').inner_text()=='Ждём решения покупателя' and 'Изменить ответ' in cb.locator('.od-act').all_inner_texts() and cb.locator('.od-reply').count()==1, cb.locator('.od-state').inner_text())
    # покупатель видит ответ и соглашается
    reopen(A,B,s); card=A.locator('#chLog .od[data-order="%s"]'%oid)
    ok('покупатель: «Продавец ответил», видит условия, кнопки «Согласен» и «Отменить»', card.locator('.od-state').inner_text().startswith('Продавец ответил') and 'Скидка: 10%' in card.locator('.od-reply').inner_text() and card.locator('.od-act').all_inner_texts()==['Согласен','Отменить'], card.locator('.od-act').all_inner_texts())
    A.screenshot(path='/home/claude/wip/order_buyer.png')
    card.locator('.od-act >> text=Отменить').click(); A.wait_for_timeout(200); ok('отмена просит второе нажатие', D(A)['orders'][0]['status']=='offer' and 'ещё раз' in card.locator('.od-act.quiet').inner_text())
    A.wait_for_timeout(3200); card.locator('.od-act >> text=Согласен').click(); A.wait_for_timeout(1400)
    ok('согласие: заказ подтверждён, сообщение в чате', D(A)['orders'][0]['status']=='ok' and D(A)['messages'][-1]['text'].startswith('✅ Согласен с условиями') and card.locator('.od-state').inner_text()=='Подтверждён', card.locator('.od-state').inner_text())
    ok('ответ продавца покупатель не затёр', D(A)['orders'][0]['reply']['sale']=='10%')
    ok('после подтверждения: «Получил заказ» и «Отменить»', card.locator('.od-act').all_inner_texts()==['Получил заказ','Отменить'], card.locator('.od-act').all_inner_texts())
    # «Мои заказы»
    A.evaluate("APP_ORDERS.open()"); A.wait_for_timeout(800)
    r=A.locator('#ordersBody .orp-row'); ok('покупатель: в «Мои покупки» один заказ с продавцом, суммой и состоянием', r.count()==1 and 'Айна Продавец' in r.inner_text() and '3 товара · 1 200 TMT' in r.inner_text() and 'Подтверждён' in r.inner_text(), r.inner_text() if r.count() else '')
    A.screenshot(path='/home/claude/wip/orders_list.png')
    A.click('.orp-tabs button[data-tab=sell]'); A.wait_for_timeout(500); ok('покупатель: «Мои продажи» пусты с подсказкой', 'Продаж пока нет' in A.inner_text('#ordersBody'))
    A.click('.orp-tabs button[data-tab=buy]'); A.wait_for_timeout(500); A.click('#ordersBody .orp-row'); A.wait_for_timeout(1200)
    ok('нажатие на заказ открывает чат с продавцом', A.is_hidden('#ordersPage') and A.is_visible('#chat') and 'Айна' in A.inner_text('#chName'))
    # продавец отмечает выполнение
    reopen(B,A,a); cb=B.locator('#chLog .od[data-order="%s"]'%oid)
    ok('продавец: подтверждён, кнопка «Заказ выполнен»', cb.locator('.od-act').all_inner_texts()==['Заказ выполнен'], cb.locator('.od-act').all_inner_texts())
    cb.locator('.od-act').click(); B.wait_for_timeout(1400)
    ok('выполнен: кнопок больше нет', D(B)['orders'][0]['status']=='done' and cb.locator('.od-state').inner_text()=='Выполнен' and cb.locator('.od-act').count()==0)
    # --- оценка продавца ---
    ok('продавец: пока оценки нет, блока оценки не видит', cb.locator('.od-rate').count()==0)
    reopen(A,B,s); card=A.locator('#chLog .od[data-order="%s"]'%oid)
    ok('покупатель: после выполнения — «Оцените продавца» и пять звёзд', card.locator('.od-rate.ask').count()==1 and card.locator('.od-star').count()==5 and card.locator('.od-rate-more').is_hidden(), card.locator('.od-rate').inner_text() if card.locator('.od-rate').count() else '')
    sb=card.locator('.od-star').nth(4).bounding_box(); ok('звёзды удобны пальцу', sb['width']>=44 and sb['height']>=44, str(sb))
    card.locator('.od-star').nth(3).click(); A.wait_for_timeout(150)
    ok('нажали 4-ю звезду: горят четыре, слово «Хорошо», появилось поле и кнопка', card.locator('.od-star.on').count()==4 and card.locator('.od-rate-word').inner_text()=='Хорошо' and card.locator('.od-rate-more').is_visible())
    card.locator('.od-star').nth(4).click(); card.locator('.od-rate-more input').fill('Быстро привезли, спасибо'); A.wait_for_timeout(100)
    A.locator('#chLog .od-rate').scroll_into_view_if_needed(); A.screenshot(path='/home/claude/wip/rate_ask.png')
    card.locator('.od-rate-more .od-act').click(); A.wait_for_timeout(1400)
    o=D(A)['orders'][0]; ok('оценка записана: 5 звёзд и слова', o.get('stars')==5 and o.get('rate_note')=='Быстро привезли, спасибо', str({k:o.get(k) for k in ('stars','rate_note')}))
    mt=D(A)['messages'][-1]['text']; ok('продавцу ушло сообщение об оценке', mt.startswith('⭐ Оценка заказа: 5 из 5') and 'Быстро привезли' in mt and mt.endswith('‹oreply:%s.rate›'%oid), mt)
    ok('покупатель: на карточке «Ваша оценка» и пять звёзд, звёзды больше не нажать', card.locator('.od-rate b').inner_text()=='Ваша оценка' and card.locator('.od-rate .rt-stars i.on').count()==5 and card.locator('.od-star').count()==0)
    ok('в чате оценка — карточкой со звёздами, без метки', A.locator('#chLog .ch-msg.oreply .odr.s-rate .rt-stars i.on').count()==5 and '‹oreply' not in A.inner_text('#chLog'))
    A.screenshot(path='/home/claude/wip/rate_done.png')
    reopen(B,A,a); cb=B.locator('#chLog .od[data-order="%s"]'%oid)
    ok('продавец: видит «Оценка покупателя», звёзды и слова', cb.locator('.od-rate b').inner_text()=='Оценка покупателя' and cb.locator('.od-rate .rt-stars i.on').count()==5 and 'Быстро привезли' in cb.locator('.od-rate').inner_text())
    ok('рейтинг продавца: 5,0 от одного покупателя', A.evaluate("APP_SERVER.ratingsFor(['%s'],[])"%s)=={'people':{s:[5,1]},'shops':{}}, str(A.evaluate("APP_SERVER.ratingsFor(['%s'],[])"%s)))
    A.evaluate("""s=>{localStorage.setItem('cart.v1', JSON.stringify([{id:'g9',t:'Футболка',price:100,cur:'TMT',sk:'p:'+s,skind:'man',sid:s,sn:'Айна Продавец',sp:'',tp:'clothes',q:1,note:''}])); APP_CART.reload(); APP_CART.open();}""",s); A.wait_for_timeout(700)
    ok('в корзине у продавца значок рейтинга «★ 5,0 (1)»', A.locator('.cartp-seller .rt').is_visible() and A.locator('.cartp-seller .rt').inner_text().replace('\n','')=='★5,0(1)', A.locator('.cartp-seller .rt').inner_text() if A.locator('.cartp-seller .rt').count() else '')
    A.screenshot(path='/home/claude/wip/rate_cart.png'); A.evaluate("APP_CART.back()")
    person=A.evaluate("APP_SERVER.person('%s')"%s); A.evaluate("p=>{APP_FEED.leave&&APP_FEED.leave(); APP_ME.show(Object.assign({remote:true},p))}",person); A.wait_for_timeout(800)
    ok('на странице продавца рядом с именем значок рейтинга', A.locator('#pfName ~ .rt, .pf-nrow .rt').first.is_visible(), A.locator('.pf-nrow').inner_text() if A.locator('.pf-nrow').count() else '')
    A.screenshot(path='/home/claude/wip/rate_page.png')
    A.evaluate("APP_ORDERS.open('buy')"); A.wait_for_timeout(800); ok('в «Мои покупки» у заказа звёзды', A.locator('#ordersBody .orp-row .rt-stars i.on').count()==5); A.evaluate("APP_ORDERS.back()")
    B.evaluate("APP_ORDERS.open('sell')"); B.wait_for_timeout(800); rb=B.locator('#ordersBody .orp-row')
    ok('продавец: заказ в «Мои продажи» с покупателем', rb.count()==1 and 'Мерет' in rb.inner_text() and 'Выполнен' in rb.inner_text(), rb.inner_text() if rb.count() else '')
    ok('«назад» закрывает «Мои заказы»', B.evaluate("APP_ORDERS.back()") is True and B.is_hidden('#ordersPage'))
    # посторонний
    C=user(); sync(B,C); page(C,'Гость','guest_o'); ok('посторонний заказа не получает', C.evaluate("APP_SERVER.orders(['%s'])"%oid)==[])
    # настройки
    A.evaluate("localStorage.setItem('fake.no45','1')"); A.evaluate("APP_ORDERS.open()"); A.wait_for_timeout(700); ok('без файла 45 — спокойная подсказка', 'после обновления базы' in A.inner_text('#ordersBody'), A.inner_text('#ordersBody'))
    ok('ошибок на странице нет', not errs, errs[:3])
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
