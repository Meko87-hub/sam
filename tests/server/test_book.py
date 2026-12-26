from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8785','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8785/index.html'; bad=0; errs=[]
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
    def openA():
        A.reload(); A.wait_for_timeout(700); A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(900)
    openA()
    ok('кафе без меню: строка «Заказы» у хозяина есть', A.is_visible('#bvDineBtn') and 'выключены' in A.inner_text('#bvDineBtn'))
    A.click('#bvDineBtn'); A.wait_for_timeout(500)
    ok('два переключателя: заказы по меню и бронь', A.is_visible('#dnAccept') and A.is_visible('#dnBookSw') and 'выключена' in A.inner_text('#dnBookSw'))
    A.click('#dnBookSw'); A.wait_for_timeout(600)
    ok('бронь включена без меню', fdb(A)['dine_book'][sid] is True and 'Принимаем бронь' in A.inner_text('#dnBookSw'))
    ok('после включения брони — блок «Зоны зала» с готовыми вариантами', A.is_visible('#dnZoneBox') and 'Для курящих' in A.inner_text('#dnZoneBox') and 'Терраса' in A.inner_text('#dnZoneBox'))
    A.locator('#dnZoneBox .mf-chip', has_text='Общий зал').click(); A.wait_for_timeout(500); A.locator('#dnZoneBox .mf-chip', has_text='+ Для курящих').click(); A.wait_for_timeout(500)
    A.fill('#dnZoneIn','Второй этаж'); A.click('#dnZoneAdd'); A.wait_for_timeout(500)
    ok('три зоны: две готовые и своя', fdb(A)['dine_zones'][sid]==['Общий зал','Для курящих','Второй этаж'] and A.locator('#dnZoneBox .mf-chip.on').count()==3, str(fdb(A).get('dine_zones')))
    A.locator('#dnZoneBox .mf-chip.on', has_text='Второй этаж').click(); A.wait_for_timeout(500)
    ok('зону можно убрать касанием', fdb(A)['dine_zones'][sid]==['Общий зал','Для курящих'])
    A.screenshot(path='wip/book_zones.png')
    KEYS.append('dine_zones')
    B=user(390,844,'Айна','aina_guest'); sync(A,B); B.evaluate("(a)=>{var m=JSON.parse(localStorage.getItem('fake.db')), all=JSON.parse(a); m.dine_zones=all.dine_zones; localStorage.setItem('fake.db',JSON.stringify(m));}",A.evaluate("localStorage.getItem('fake.db')")); B.evaluate("(a)=>{var m=JSON.parse(localStorage.getItem('fake.db')), all=JSON.parse(a); m.dine_book=all.dine_book; localStorage.setItem('fake.db',JSON.stringify(m));}",A.evaluate("localStorage.getItem('fake.db')")); B.reload(); B.wait_for_timeout(700)
    KEYS.append('dine_book')
    shop=[x for x in fdb(A)['shops'] if x['id']==sid][0]; SH={k:shop.get(k) for k in ('id','name','kind','items','city','area','mode','about','hours','photo','country','places')}
    def openB():
        B.evaluate("(s)=>window.APP_BIZ.view(s)",SH); B.wait_for_timeout(1000)
    openB()
    ok('гость: кнопка «Забронировать столик» на странице', B.is_visible('#bvBook') and 'Забронировать столик' in B.inner_text('#bvBook'))
    B.screenshot(path='wip/book_btn.png'); ok('страница не шире экрана', side(B)==0)
    B.click('#bvBook'); B.wait_for_timeout(400)
    ok('окно брони: дни, время, гости; кнопка ждёт время', B.is_visible('#dnBook') and B.locator('#dnDays .dn-day').count()>=13 and B.locator('#dnTimes .dn-time').count()>0 and B.is_disabled('#dnBkSend') and 'Выберите время' in B.inner_text('#dnBkSend'))
    B.locator('#dnDays .dn-day[data-d="2"]').click(); B.wait_for_timeout(200)
    ok('послезавтра: все 30 получасов с 9:00', B.locator('#dnTimes .dn-time').count()==30 and B.locator('#dnTimes .dn-time').first.inner_text()=='09:00')
    B.locator('#dnTimes .dn-time', has_text='19:30').click(); B.wait_for_timeout(200)
    ok('в окне брони выбор зоны: «Любая» и зоны заведения', B.locator('#dnZones .dn-opt').count()==3 and B.locator('#dnZones .dn-opt.on').inner_text()=='Любая')
    B.locator('#dnZones .dn-opt', has_text='Для курящих').click(); B.wait_for_timeout(200)
    B.locator('#dnBook .dn-guests .dn-b.plus').click(); B.locator('#dnBook .dn-guests .dn-b.plus').click(); B.wait_for_timeout(200); B.fill('#dnBkNote','У окна, день рождения')
    ok('выбрано: кнопка называет день и время, 4 гостя', '19:30' in B.inner_text('#dnBkSend') and B.is_enabled('#dnBkSend') and B.inner_text('#dnBkGuests')=='4' and B.locator('#dnDays .dn-day.on').get_attribute('data-d')=='2')
    B.screenshot(path='wip/book_sheet.png'); ok('окно брони не шире экрана', side(B)==0)
    B.click('#dnBkSend'); B.wait_for_timeout(800)
    o=fdb(B)['dine_orders'][0]
    ok('бронь отправлена: столик, 4 гостя, без блюд', o.get('zone')=='Для курящих' and 'Для курящих' in B.inner_text('#dnStatus') and o['kind']=='table' and o['guests']==4 and o['lines']==[] and o['note']=='У окна, день рождения')
    ok('статус: «Бронь № 1 · Ждём подтверждения», билет, отсчёт, отмена', B.is_visible('#dnStatus') and 'Бронь № 1' in B.inner_text('#dnStatus') and 'Ждём подтверждения' in B.inner_text('#dnStTitle') and ('осталось 9:' in B.inner_text('#dnStSub') or 'осталось 10:00' in B.inner_text('#dnStSub')) and B.locator('#dnStatus .dn-ticket').count()==1 and '19:30' in B.inner_text('#dnStatus .dn-ticket') and B.is_visible('#dnCancel') and B.locator('#dnStatus .dn-tp').count()==3)
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    ok('кнопка на странице стала «Ваша бронь · … · Ждём подтверждения»', 'Ваша бронь' in B.inner_text('#bvBook') and 'Ждём подтверждения' in B.inner_text('#bvBook'))
    sync(B,A); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); openA(); A.click('#bvDineBtn'); A.wait_for_timeout(600)
    card=A.locator('#dnShop .dn-card').first
    ok('заведение: карточка брони — столик, гости, день и время, пожелание, «Подтвердить»', 'Столик · 4 гостя' in card.inner_text() and '19:30' in card.inner_text() and 'день рождения' in card.inner_text() and 'Подтвердить' in card.inner_text() and 'Итого' not in card.inner_text() and card.locator('.dn-zone').inner_text()=='Для курящих', card.inner_text())
    A.screenshot(path='wip/book_shop.png')
    card.locator('.dn-yes').click(); A.wait_for_timeout(700)
    ok('подтверждена: «В работе», кнопки «Гости пришли / Не пришли / Отменить бронь»', fdb(A)['dine_orders'][0]['status']=='accepted' and 'Гости пришли' in A.inner_text('#dnShop .dn-card') and 'Не пришли' in A.inner_text('#dnShop .dn-card') and 'Отменить бронь' in A.inner_text('#dnShop .dn-card'))
    sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1300)
    ok('гость: сверху «Бронь подтверждена», кнопка на странице зелёная', B.is_visible('#dnAlert') and 'Бронь подтверждена' in B.inner_text('#dnAlert') and 'Бронь подтверждена' in B.inner_text('#bvBook'), B.inner_text('#bvBook'))
    B.click('#dnAlert'); B.wait_for_timeout(700)
    ok('окно: «Бронь подтверждена · Вас ждут…», отменить можно', 'подтверждена' in B.inner_text('#dnStTitle') and 'Вас ждут' in B.inner_text('#dnStSub') and B.is_visible('#dnCancel') and B.locator('#dnStatus .dn-tp.now').inner_text()=='Подтверждена')
    B.screenshot(path='wip/book_ok.png')
    B.click('#dnCancel'); B.wait_for_timeout(200); B.click('#dnCancel'); B.wait_for_timeout(700)
    ok('гость отменил подтверждённую бронь', fdb(B)['dine_orders'][0]['status']=='cancelled' and 'Отменена' in B.inner_text('#dnStTitle'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    ok('кнопка снова «Забронировать столик»', 'Забронировать столик' in B.inner_text('#bvBook'))
    sync(B,A); A.click('#dnShop .dn-tab[data-tab=past]'); A.wait_for_timeout(9000)
    ok('заведение видит «Отменена гостем» в истории', 'Отменена гостем' in A.inner_text('#dnShop'), A.inner_text('#dnShop')[-200:])
    # вторая бронь: не пришли
    B.click('#bvBook'); B.wait_for_timeout(300); B.locator('#dnDays .dn-day[data-d="1"]').click(); B.locator('#dnTimes .dn-time', has_text='13:00').click(); B.wait_for_timeout(200); B.click('#dnBkSend'); B.wait_for_timeout(700)
    sync(B,A); A.click('#dnShop .dn-tab[data-tab=new]'); A.wait_for_timeout(9000)
    A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(700); A.locator('#dnShop .dn-card .dn-no').click(); A.wait_for_timeout(200); A.locator('#dnShop .dn-card .dn-no').click(); A.wait_for_timeout(700)
    ok('«Не пришли» со вторым подтверждением', fdb(A)['dine_orders'][1]['status']=='noshow')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); B.evaluate("window.APP_DINE.mine()"); B.wait_for_timeout(600)
    ok('«Заказы и брони»: две брони', B.locator('#ordersPage .dn-row').count()==2 and 'Столик' in B.inner_text('#ordersPage'))
    B.evaluate("localStorage.setItem('fake.no60','1')"); B.reload(); B.wait_for_timeout(700); openB()
    ok('без файла 60: кнопки брони нет, ошибок нет', B.is_hidden('#bvBook') and B.is_visible('#bizView'))
    A.evaluate("localStorage.setItem('fake.no60','1')"); A.evaluate("window.APP_NAV.back()"); openA(); A.click('#bvDineBtn'); A.wait_for_timeout(600)
    ok('без файла 60: у хозяина только переключатель заказов', A.is_visible('#dnAccept') and A.locator('#dnBookSw').count()==0)
    ok('ошибок на страницах нет', not errs, errs[:3])
finally: srv.terminate()
print('плохих:',bad)
