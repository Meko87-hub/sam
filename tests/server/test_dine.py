from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8783','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8783/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def fdb(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
KEYS=['shops','shop_menu','shop_menu_cats','dine_orders','dine_cfg','people']
def sync(a,b):
    d=a.evaluate("localStorage.getItem('fake.db')")
    b.evaluate("(a)=>{var mine=JSON.parse(localStorage.getItem('fake.db')||'{}'), all=JSON.parse(a[0]); a[1].forEach(function(k){ if(k==='people'){ var ids={}; (mine.people||[]).forEach(function(p){ids[p.id]=1;}); (all.people||[]).forEach(function(p){ if(!ids[p.id]){ (mine.people=mine.people||[]).push(p);} }); } else if(all[k]!==undefined){ mine[k]=all[k]; } }); localStorage.setItem('fake.db',JSON.stringify(mine));}",[d,KEYS])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w,h,name,handle):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'%s',name:'%s',city:'Ашхабад',photo:'',tags:[],synced:''}))"%(handle,name)); pg.reload(); pg.wait_for_timeout(700); return pg
    A=user(390,844,'Меко','meko_dad')
    A.evaluate("window.APP_BIZ.start()"); A.wait_for_timeout(300)
    A.fill('#bizFind','кафе'); A.wait_for_timeout(200); A.click('#bizKinds .bz-kind-b >> nth=0'); A.wait_for_timeout(300)
    if A.is_visible('#bizPlacesBtn'):
        A.click('#bizPlacesBtn'); A.wait_for_timeout(300); A.fill('#bcQ','национальная кух'); A.wait_for_timeout(300); A.locator('#bcBody .bz-cat-row').first.click(); A.click('#bcDone'); A.wait_for_timeout(200)
    for _ in range(6):
        if A.is_visible('#bizName'): break
        A.click('#bizNext'); A.wait_for_timeout(300)
    A.fill('#bizName','Чайхана Ак Ёл')
    if A.is_visible('#vnSeats'): A.fill('#vnSeats','40')
    for _ in range(8):
        if A.is_visible('#bizView'): break
        if A.is_visible('#bizItem') and A.locator('#bizItems > *').count()==0: A.fill('#bizItem','Бизнес-ланч'); A.fill('#bizPrice','60'); A.click('#bizAdd')
        A.click('#bizNext'); A.wait_for_timeout(500)
    sid=A.evaluate("window.APP_BIZ.pages()[0].id")
    demo=[('Горячие блюда','Плов с бараниной',45,'350 г','Рис, баранина, морковь, нут.','food-1-1',False),('Горячие блюда','Шашлык из баранины',38,'1 шампур','На саксауле, с луком и лепёшкой.','food-1-3',False),('Горячие блюда','Манты',40,'5 шт.','Рубленая баранина, тыква.','',True),('Супы','Шурпа',30,'400 мл','Наваристый бульон, баранина, овощи.','food-1-5',False),('Напитки','Чай зелёный',10,'чайник','','',False)]
    A.evaluate("""(a)=>{var d=JSON.parse(localStorage.getItem('fake.db')), s=a[0]; d.shop_menu=a[1].map(function(x,i){return {id:100+i,shop:s,owner:d.shops.filter(function(q){return q.id===s;})[0].owner,cat:x[0],title:x[1],price:x[2],cur:'TMT',portion:x[3],body:x[4],photo:x[5]?'demo/'+x[5]:'',off:x[6]};}); d.shop_menu_cats=d.shop_menu_cats||{}; d.shop_menu_cats[s]=['Горячие блюда','Супы','Напитки']; localStorage.setItem('fake.db',JSON.stringify(d));}""",[sid,demo])
    PICS="window.APP_SERVER.shopMediaUrl=function(p){return p&&p.indexOf('demo/')===0?'img/sub/'+p.slice(5)+'.webp':'';}"
    def openA():
        A.reload(); A.wait_for_timeout(700); A.evaluate(PICS); A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(900)
    openA()
    ok('хозяин: строка «Заказы — выключены», в своём меню «+» нет', A.is_visible('#bvDineBtn') and 'выключены' in A.inner_text('#bvDineBtn') and A.locator('#bvMenu .dn-step').count()==0, A.inner_text('#bvManage')[:200])
    A.click('#bvDineBtn'); A.wait_for_timeout(500); A.click('#dnOffGo'); A.wait_for_timeout(500)
    ok('страница заказов: приём выключен, честная подсказка', A.is_visible('#dnShop') and 'Заказы по меню выключены' in A.inner_text('#dnAccept'))
    A.click('#dnAccept'); A.wait_for_timeout(600); sw_txt=A.inner_text('#dnAccept'); A.evaluate("window.APP_DINE.pult()"); A.wait_for_timeout(600)
    ok('приём включён', fdb(A)['dine_cfg'][sid] is True and 'Принимаем заказы' in sw_txt and 'Новых заказов и броней нет' in A.inner_text('#dnShop'))
    # гость
    B=user(390,844,'Айна','aina_guest'); sync(A,B); B.reload(); B.wait_for_timeout(700); B.evaluate(PICS)
    shop=[x for x in fdb(A)['shops'] if x['id']==sid][0]; SH={k:shop.get(k) for k in ('id','name','kind','items','city','area','mode','about','hours','photo','country','places')}
    def openB():
        B.evaluate("(s)=>window.APP_BIZ.view(s)",SH); B.wait_for_timeout(1000)
    openB()
    ok('гость: у блюд «+», у закончившегося — нет; полосы заказа пока нет', B.locator('#bvMenu .mn-dish .dn-step').count()==4 and B.locator('#bvMenu .mn-dish.off .dn-step').count()==0 and B.is_hidden('#dnBar'), str(B.locator('#bvMenu .mn-dish .dn-step').count()))
    plov=B.locator('#bvMenu .mn-dish', has_text='Плов'); plov.locator('.dn-b.plus').click(); B.wait_for_timeout(250)
    ok('«+» добавляет, окно блюда не открывается, появилась полоса', B.is_hidden('#mnDish') and B.is_visible('#dnBar') and '45 ман.' in B.inner_text('#dnBar') and B.locator('#bvMenu .mn-dish', has_text='Плов').locator('.dn-step b').inner_text()=='1')
    B.locator('#bvMenu .mn-dish', has_text='Плов').locator('.dn-b.plus').click(); B.wait_for_timeout(200); B.locator('#bvMenu .mn-dish', has_text='Чай').locator('.dn-b.plus').click(); B.wait_for_timeout(200)
    ok('счётчик и сумма: 3 позиции, 100 ман.', '100 ман.' in B.inner_text('#dnBar') and B.inner_text('#dnBar .dn-n')=='3', B.inner_text('#dnBar'))
    B.locator('#bvMenu .mn-dish', has_text='Шурпа').click(); B.wait_for_timeout(300)
    ok('окно блюда: «Добавить в заказ» со счётчиком', B.is_visible('#mnDish') and 'Добавить в заказ' in B.inner_text('#mnDish') and B.locator('#mnDish .dn-step.big').count()==1)
    B.locator('#mnDish .dn-b.plus').click(); B.wait_for_timeout(300)
    ok('добавил из окна блюда: «В заказе», 130 ман.', 'В заказе' in B.inner_text('#mnDish') and '130 ман.' in B.inner_text('#dnBar'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200)
    B.evaluate("document.getElementById('bvTabs').scrollIntoView()"); B.wait_for_timeout(400); B.screenshot(path='wip/ord_menu.png'); ok('страница не шире экрана', side(B)==0)
    B.reload(); B.wait_for_timeout(700); B.evaluate(PICS); openB()
    ok('корзина пережила перезапуск', B.is_visible('#dnBar') and '130 ман.' in B.inner_text('#dnBar'))
    B.click('#dnBar'); B.wait_for_timeout(300)
    ok('оформление: три строки, итог, способ и время', B.is_visible('#dnCart') and B.locator('#dnCart .dn-line').count()==3 and '130 ман.' in B.inner_text('#dnCart .dn-total') and B.locator('#dnCart .dn-opt.on').count()==2 and 'Оплата — в заведении' in B.inner_text('#dnCart'))
    B.locator('#dnCart .dn-line', has_text='Шурпа').locator('.dn-b >> nth=0').click(); B.wait_for_timeout(250)
    ok('убрал блюдо в окне заказа', B.locator('#dnCart .dn-line').count()==2 and '100 ман.' in B.inner_text('#dnCart .dn-total') and '100 ман.' in B.inner_text('#dnSend'))
    B.click('#dnCart .dn-opt[data-v=hall]'); B.wait_for_timeout(200); B.locator('#dnCart .dn-guests .dn-b.plus').click(); B.locator('#dnCart .dn-guests .dn-b.plus').click(); B.wait_for_timeout(200)
    ok('«В зале»: счётчик гостей', B.inner_text('#dnGuests')=='4')
    B.click('#dnCart .dn-opt[data-v=time]'); B.wait_for_timeout(200); B.click('#dnSend'); B.wait_for_timeout(200)
    ok('«Ко времени» без времени не отправляет', B.is_visible('#dnErr') and 'время' in B.inner_text('#dnErr').lower() and not fdb(B).get('dine_orders'))
    B.fill('#dnTime','23:55'); B.wait_for_timeout(200); ok('подсказка времени', '23:55' in B.inner_text('#dnTimeHint'))
    B.fill('#dnNote','Столик у окна'); B.screenshot(path='wip/ord_cart.png'); ok('окно заказа не шире экрана', side(B)==0)
    B.click('#dnSend'); B.wait_for_timeout(800)
    o=fdb(B)['dine_orders'][0]
    ok('заказ отправлен: в зале, 4 гостя, 2 строки, цены записаны', o['kind']=='hall' and o['guests']==4 and len(o['lines'])==2 and o['lines'][0]['price']==45 and o['lines'][0]['qty']==2 and o['note']=='Столик у окна' and o['want_at'], json.dumps(o,ensure_ascii=False)[:300])
    ok('статус: «Ждём ответа», таймер 10 минут, отмена', B.is_visible('#dnStatus') and 'Ждём ответа' in B.inner_text('#dnStTitle') and 'осталось 9:' in B.inner_text('#dnStSub') and B.is_visible('#dnCancel') and B.locator('#dnStatus .dn-tp.now').inner_text()=='Отправлен', B.inner_text('#dnStSub'))
    B.screenshot(path='wip/ord_wait.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    ok('полоса «Заказ № 1 · Ждём ответа»; «+» спрятаны, есть подсказка', B.is_visible('#dnBar') and 'Заказ № 1' in B.inner_text('#dnBar') and B.locator('#bvMenu .dn-step').count()==0 and 'уже есть заказ' in B.inner_text('#bvMenu'))
    # заведение
    sync(B,A); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); openA()
    ok('хозяин: «Заказы — 1 новый»', '1 новый' in A.inner_text('#bvDineBtn'), A.inner_text('#bvDineBtn'))
    A.click('#bvDineBtn'); A.wait_for_timeout(600)
    card=A.locator('#dnShop .dn-card').first
    ok('карточка заказа: номер, зал и гости, время, гость и его история, строки, итог, пожелание, таймер', A.locator('#dnShop .dn-card').count()==1 and '№ 1' in card.inner_text() and '4 гостя' in card.inner_text() and '23:55' in card.inner_text() and 'Айна' in card.inner_text() and 'первый заказ' in card.inner_text() and '2 ×' in card.inner_text() and '100 ман.' in card.inner_text() and 'Столик у окна' in card.inner_text() and 'ответьте за' in card.inner_text(), card.inner_text())
    A.screenshot(path='wip/ord_shop.png'); ok('страница заказов не шире экрана', side(A)==0)
    card.locator('.dn-no').click(); A.wait_for_timeout(200); ok('«Отклонить» спрашивает причину', A.locator('#dnShop .dn-card .mf-chip').count()==4)
    A.locator('#dnShop .dn-card .pf-ghost', has_text='Не отклонять').click(); A.wait_for_timeout(200)
    A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(700)
    ok('принят: перешёл «В работе», кнопка «Заказ готов»', fdb(A)['dine_orders'][0]['status']=='accepted' and A.locator('#dnShop .dn-tab.on').get_attribute('data-tab')=='work' and 'Заказ готов' in A.inner_text('#dnShop .dn-card'))
    sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1200)
    ok('гость: сверху «Заказ № 1 принят», полоса обновилась', B.is_visible('#dnAlert') and 'принят' in B.inner_text('#dnAlert') and 'готовится' in B.inner_text('#dnBar'), B.inner_text('#dnBar'))
    B.click('#dnAlert'); B.wait_for_timeout(700)
    ok('уведомление открывает заказ: «Принят, готовится», отменить уже нельзя', B.is_visible('#dnStatus') and 'Принят' in B.inner_text('#dnStTitle') and B.locator('#dnCancel').count()==0 and B.locator('#dnStatus .dn-tp.now').inner_text()=='Принят')
    A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(600); sync(A,B)
    B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1200)
    ok('готов: окно гостя обновилось само', 'Готов' in B.inner_text('#dnStTitle'), B.inner_text('#dnStTitle'))
    B.screenshot(path='wip/ord_ready.png')
    A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(600)
    ok('выдан: ушёл в историю', fdb(A)['dine_orders'][0]['status']=='done' and A.locator('#dnShop .dn-card').count()==0)
    A.click('#dnShop .dn-tab[data-tab=past]'); A.wait_for_timeout(200); ok('история: заказ «Выдан»', 'Выдан' in A.inner_text('#dnShop .dn-card'))
    sync(A,B); B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); B.reload(); B.wait_for_timeout(700); B.evaluate(PICS); openB()
    ok('после выдачи «+» вернулись, полосы нет', B.locator('#bvMenu .dn-step').count()==4 and B.is_hidden('#dnBar'))
    B.evaluate("window.APP_DINE.mine()"); B.wait_for_timeout(600)
    ok('«Мои заказы»: один заказ, «Выдан»', B.is_visible('#ordersPage') and B.locator('#ordersPage .dn-row').count()==1 and 'Выдан' in B.inner_text('#ordersPage') and 'Чайхана' in B.inner_text('#ordersPage'))
    B.locator('#ordersPage .dn-row').click(); B.wait_for_timeout(400); B.click('#dnAgain'); B.wait_for_timeout(500)
    ok('«Повторить заказ» собирает ту же корзину', B.is_visible('#dnCart') and B.locator('#dnCart .dn-line').count()==2 and '100 ман.' in B.inner_text('#dnCart .dn-total'))
    B.click('#dnCart .dn-opt[data-v=pickup]'); B.click('#dnCart .dn-opt[data-v=asap]'); B.wait_for_timeout(200); B.click('#dnSend'); B.wait_for_timeout(700)
    ok('второй заказ: «Заберу сам», как можно скорее, № 2', fdb(B)['dine_orders'][1]['kind']=='pickup' and fdb(B)['dine_orders'][1]['want_at'] is None and fdb(B)['dine_orders'][1]['num']==2)
    # 10 минут без ответа
    B.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db')); d.dine_orders[1].expires_at=new Date(Date.now()-1000).toISOString(); localStorage.setItem('fake.db',JSON.stringify(d));}")
    B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1200)
    ok('не ответили за 10 минут: гость видит честно', 'не ответило' in B.inner_text('#dnStTitle') and 'ничего не должны' in B.inner_text('#dnStSub'), B.inner_text('#dnStatus')[:200])
    # новый заказ → заведению уведомление поверх приложения
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); B.reload(); B.wait_for_timeout(700); openB()
    B.locator('#bvMenu .mn-dish', has_text='Чай').locator('.dn-b.plus').click(); B.click('#dnBar'); B.wait_for_timeout(300); B.click('#dnSend'); B.wait_for_timeout(700)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); A.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); A.wait_for_timeout(800)
    sync(B,A); A.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); A.wait_for_timeout(1200)
    ok('заведение: сверху «Новый заказ · Чайхана Ак Ёл»', A.is_visible('#dnAlert') and 'Новый заказ' in A.inner_text('#dnAlert') and 'Чайхана' in A.inner_text('#dnAlert'), A.inner_text('#dnAlert') if A.locator('#dnAlert').count() else 'нет')
    A.click('#dnAlert'); A.wait_for_timeout(700)
    ok('уведомление открывает заказы; у гостя уже видна история «выполнено: 1»', A.is_visible('#dnShop') and A.locator('#dnShop .dn-card.st-new').count()==1 and 'выполнено: 1' in A.inner_text('#dnShop .dn-card'))
    A.locator('#dnShop .dn-card .dn-no').click(); A.wait_for_timeout(200); A.locator('#dnShop .dn-card .mf-chip', has_text='Мы закрыты').click(); A.wait_for_timeout(600)
    ok('отклонён с причиной', fdb(A)['dine_orders'][2]['status']=='declined' and fdb(A)['dine_orders'][2]['why']=='Мы закрыты')
    sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1200)
    ok('гость видит отказ и причину', 'Отклонён' in B.inner_text('#dnStTitle') and 'Мы закрыты' in B.inner_text('#dnStSub'))
    # планшет и база без файла 59
    B.set_viewport_size({'width':800,'height':1280}); B.evaluate("window.APP_NAV.back()"); B.reload(); B.wait_for_timeout(700); B.evaluate(PICS); openB()
    B.locator('#bvMenu .mn-dish', has_text='Плов').locator('.dn-b.plus').click(); B.wait_for_timeout(300); B.evaluate("document.getElementById('bvTabs').scrollIntoView()"); B.wait_for_timeout(400); B.screenshot(path='wip/ord_tab.png'); ok('планшет: не шире экрана', side(B)==0 and B.is_visible('#dnBar'))
    B.evaluate("localStorage.setItem('fake.no59','1')"); B.reload(); B.wait_for_timeout(700); openB()
    ok('без файла 59: меню видно, «+» и полосы нет, ошибок нет', B.locator('#bvMenu .mn-dish').count()==5 and B.locator('#bvMenu .dn-step').count()==0 and B.is_hidden('#dnBar'))
    ok('ошибок на страницах нет', not errs, errs[:3])
finally: srv.terminate()
print('плохих:',bad)
