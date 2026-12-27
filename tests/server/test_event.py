from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8795','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8795/index.html'; bad=0; errs=[]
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
    A.evaluate("(s)=>{var d=JSON.parse(localStorage.getItem('fake.db')); d.shop_venue=d.shop_venue||{}; d.shop_venue[s]={nohall:false,seats:150,banquet:300,events:['wedding','jubilee','memorial'],feats:['parking'],cuisine:['turkmen'],extra:['outside','halal'],chk:2,bprice:150,bcur:'TMT'}; localStorage.setItem('fake.db',JSON.stringify(d));}",sid)
    KEYS.extend(['dine_evt','shop_venue'])
    def openA():
        A.reload(); A.wait_for_timeout(700); A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(900)
    openA(); A.evaluate("window.APP_DINE.settings()"); A.wait_for_timeout(500)
    ok('у заведения три переключателя: заказы, бронь, заявки на мероприятия', A.is_visible('#dnAccept') and A.is_visible('#dnBookSw') and A.is_visible('#dnEvtSw') and 'выключены' in A.inner_text('#dnEvtSw'))
    A.click('#dnEvtSw'); A.wait_for_timeout(600)
    ok('приём заявок включён', fdb(A)['dine_evt'][sid] is True and 'Принимаем заявки' in A.inner_text('#dnEvtSw'))
    B=user(390,844,'Айна','aina_guest'); sync(A,B); B.evaluate("(a)=>{var m=JSON.parse(localStorage.getItem('fake.db')), all=JSON.parse(a); ['dine_evt','shop_venue'].forEach(function(k){m[k]=all[k];}); localStorage.setItem('fake.db',JSON.stringify(m));}",A.evaluate("localStorage.getItem('fake.db')")); B.reload(); B.wait_for_timeout(700)
    shop=[x for x in fdb(A)['shops'] if x['id']==sid][0]; SH={k:shop.get(k) for k in ('id','name','kind','items','city','area','mode','about','hours','photo','country','places')}
    def openB():
        B.evaluate("(s)=>window.APP_BIZ.view(s)",SH); B.wait_for_timeout(1000)
    openB()
    ok('гость: кнопка «Заявка на мероприятие» на странице', B.is_visible('#bvEvent') and 'Заявка на мероприятие' in B.inner_text('#bvEvent'))
    B.evaluate("document.getElementById('bvEvent').scrollIntoView({block:'center'})"); B.wait_for_timeout(700); B.screenshot(path='wip/ev_btn.png')
    B.click('#bvEvent'); B.wait_for_timeout(800)
    ok('окно заявки: только события этого заведения и «Другое», подсказка вместимости, выбор места', B.is_visible('#dnEvent') and B.locator('#dnEvKinds .dn-opt').count()==4 and 'Свадьба' in B.inner_text('#dnEvKinds') and 'Садака' not in B.inner_text('#dnEvKinds') and 'до 300 гостей' in B.inner_text('#dnEvCap') and B.is_visible('#dnEvPlace'), B.inner_text('#dnEvKinds'))
    B.click('#dnEvSend'); B.wait_for_timeout(200); ok('без числа гостей не отправляет', B.is_visible('#dnEvErr') and 'гостей' in B.inner_text('#dnEvErr') and not fdb(B).get('dine_orders'))
    B.click('#dnEvKinds .dn-opt[data-v=wedding]'); B.wait_for_timeout(200); B.fill('#dnEvGuests','250x'); B.click('#dnEvPlace .dn-opt[data-v=out]'); B.wait_for_timeout(200)
    ok('гости — только цифры; для выезда появилось поле адреса', B.input_value('#dnEvGuests')=='250' and B.is_visible('#dnEvAddr'))
    B.click('#dnEvSend'); B.wait_for_timeout(200); ok('выезд без адреса не отправляет', 'адрес' in B.inner_text('#dnEvErr'))
    B.fill('#dnEvAddr','ул. Махтумкули, двор дома 5'); B.fill('#dnEvBudget','150'); B.fill('#dnEvNote','Нужна сцена и тамада'); B.wait_for_timeout(200)
    ok('кнопка называет день и гостей', '250 гостей' in B.inner_text('#dnEvSend'))
    B.screenshot(path='wip/ev_sheet.png'); ok('окно заявки не шире экрана', side(B)==0)
    B.click('#dnEvSend'); B.wait_for_timeout(800)
    o=fdb(B)['dine_orders'][0]
    ok('заявка отправлена: свадьба, 250 гостей, выезд с адресом, бюджет', o['kind']=='event' and o['guests']==250 and o['ev']['event']=='wedding' and o['ev']['outside'] is True and 'Махтумкули' in o['ev']['addr'] and o['ev']['budget']==150 and o['note']=='Нужна сцена и тамада', json.dumps(o,ensure_ascii=False)[:300])
    ok('статус: «Заявка № 1 · Ждём ответа», сутки на ответ, билет, событие и место', B.is_visible('#dnStatus') and 'Заявка № 1' in B.inner_text('#dnStatus') and 'Ждём ответа' in B.inner_text('#dnStTitle') and 'осталось 23 ч' in B.inner_text('#dnStSub') and '250' in B.inner_text('#dnStatus .dn-ticket') and 'Свадьба' in B.inner_text('#dnStatus') and 'Выезд: ул. Махтумкули' in B.inner_text('#dnStatus') and 'до 150 ман.' in B.inner_text('#dnStatus') and B.is_visible('#dnCancel'), B.inner_text('#dnStSub'))
    B.screenshot(path='wip/ev_wait.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    ok('кнопка на странице: «Ваша заявка · свадьба · … · Ждём ответа»', 'Ваша заявка' in B.inner_text('#bvEvent') and 'свадьба' in B.inner_text('#bvEvent') and 'Ждём ответа' in B.inner_text('#bvEvent'))
    sync(B,A); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); openA()
    ok('хозяин: «Заказы — 1 новый»', '1 новый' in A.inner_text('#bvDineBtn'))
    A.click('#bvDineBtn'); A.wait_for_timeout(600); card=A.locator('#dnShop .dn-card').first
    ok('карточка заявки: событие и гости, день, выезд с адресом, бюджет, пожелание, сутки на ответ, поле ответа', 'Свадьба · 250 гостей' in card.inner_text() and 'Выезд: ул. Махтумкули' in card.inner_text() and 'до 150 ман. на гостя' in card.inner_text() and 'сцена и тамада' in card.inner_text() and 'ответьте за 23 ч' in card.inner_text() and card.locator('.dn-reply').count()==1 and 'Принять заявку' in card.inner_text(), card.inner_text())
    A.screenshot(path='wip/ev_shop.png'); ok('страница заказов не шире экрана', side(A)==0)
    card.locator('.dn-reply').fill('Можем: 160 ман. на гостя, предоплата 30%'); card.locator('.dn-yes').click(); A.wait_for_timeout(700)
    ok('принята с ответом гостю; дальше «Состоялось / Не состоялось»', fdb(A)['dine_orders'][0]['status']=='accepted' and fdb(A)['dine_orders'][0]['why']=='Можем: 160 ман. на гостя, предоплата 30%' and 'Состоялось' in A.inner_text('#dnShop .dn-card') and 'Ваш ответ: Можем' in A.inner_text('#dnShop .dn-card'))
    sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1300)
    ok('гость: сверху «Заведение ответило на вашу заявку»', B.is_visible('#dnAlert') and 'ответило' in B.inner_text('#dnAlert'), B.inner_text('#dnAlert') if B.locator('#dnAlert').count() else '')
    B.click('#dnAlert'); B.wait_for_timeout(700)
    ok('окно: «Заведение готово принять», ответ заведения виден, есть «Написать заведению» и отмена', 'готово принять' in B.inner_text('#dnStTitle') and '160 ман.' in B.inner_text('#dnStSub') and B.is_visible('#dnWrite') and B.is_visible('#dnCancel') and B.locator('#dnStatus .dn-tp.now').inner_text()=='Принята')
    B.screenshot(path='wip/ev_ok.png')
    A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(700)
    ok('состоялось', fdb(A)['dine_orders'][0]['status']=='done')
    sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1300)
    ok('после мероприятия гость может оценить заведение', 'состоялось' in B.inner_text('#dnStTitle').lower() and B.is_visible('#dnRate'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); ok('кнопка снова «Заявка на мероприятие»', 'Заявка на мероприятие' in B.inner_text('#bvEvent'))
    B.evaluate("window.APP_DINE.mine()"); B.wait_for_timeout(600); ok('в «Заказы и брони» заявка видна', 'Свадьба' in B.inner_text('#ordersPage') and 'Мероприятие состоялось' in B.inner_text('#ordersPage'))
    B.evaluate("localStorage.setItem('fake.no64','1')"); B.reload(); B.wait_for_timeout(700); openB()
    ok('без файла 64: кнопки заявки нет, ошибок нет', B.is_hidden('#bvEvent') and B.is_visible('#bizView'))
    ok('ошибок на страницах нет', not errs, errs[:3])
finally: srv.terminate()
print('плохих:',bad)
