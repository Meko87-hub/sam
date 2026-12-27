from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8787','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8787/index.html'; bad=0; errs=[]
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
    A.evaluate("window.APP_DINE.settings()"); A.wait_for_timeout(500); A.click('#dnAccept'); A.wait_for_timeout(600); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    A.click('#bvMenuBtn'); A.wait_for_timeout(400)
    ok('в редакторе меню кнопка «QR-меню на стол»', A.is_visible('#meQr'))
    A.click('#meQr'); A.wait_for_timeout(1500)
    link=A.get_attribute('#dnQrCanvas','data-link')
    ok('окно QR: картинка собрана, ссылка на страницу без стола', A.is_visible('#dnQr') and link and link.endswith('?m='+sid), str(link))
    A.evaluate("()=>new Promise(function(ok){var s=document.createElement('script');s.src='js/vendor/jsqr.js';s.onload=ok;document.head.appendChild(s);})")
    DEC="()=>{var c=document.getElementById('dnQrCanvas'),k=document.createElement('canvas');k.width=540;k.height=750;var g=k.getContext('2d');g.drawImage(c,0,0,540,750);var d=g.getImageData(0,0,540,750),r=window.jsQR(d.data,d.width,d.height);return r?r.data:'';}"   # кадр камеры: картинка целиком, уменьшенная вдвое
    ok('QR на тёмной картинке читается сканером и ведёт на меню', A.evaluate(DEC)==link, A.evaluate(DEC))
    for _ in range(5): A.locator('#dnQr .dn-guests .dn-b.plus').click(); A.wait_for_timeout(120)
    A.wait_for_timeout(900); link5=A.get_attribute('#dnQrCanvas','data-link')
    ok('стол 5: ссылка с &t=5, код читается', A.inner_text('#dnQrT')=='5' and link5.endswith('&t=5') and A.evaluate(DEC)==link5, str(link5))
    A.screenshot(path='wip/qr_dark.png')
    A.click('#dnQr .dn-opt[data-v=light]'); A.wait_for_timeout(900)
    ok('светлая для печати: код читается', A.evaluate(DEC)==link5)
    A.locator('#dnQrCanvas').screenshot(path='wip/qr_light.png'); ok('окно QR не шире экрана', side(A)==0)
    with A.expect_download() as dl: A.click('#dnQrSave')
    ok('«Сохранить картинку» отдаёт PNG с понятным именем', dl.value.suggested_filename=='QR-меню стол 5.png', dl.value.suggested_filename)
    # гость приходит по QR-коду
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
    ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    B=ctx.new_page(); B.on('pageerror',lambda e:errs.append(str(e))); B.goto(U); B.wait_for_timeout(400)
    B.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'aina_guest',name:'Айна',city:'Ашхабад',photo:'',tags:[],synced:''}))"); B.reload(); B.wait_for_timeout(600); sync(A,B)
    B.goto(link5.replace('http://localhost:8787/index.html',U)); B.wait_for_timeout(3600); B.evaluate(PICS)
    ok('ссылка из QR открывает страницу заведения сразу на меню; адрес очищен', B.is_visible('#bizView') and 'Чайхана' in B.inner_text('#bvName') and B.is_visible('#bvMenu') and '?m=' not in B.url, B.url)
    ok('подсказка «Вы за столом 5»', 'за столом 5' in B.inner_text('#bvMenu'))
    B.locator('#bvMenu .mn-dish', has_text='Чай').locator('.dn-b.plus').click(); B.wait_for_timeout(200); B.click('#dnBar'); B.wait_for_timeout(300)
    ok('оформление: «Стол 5», сразу «В зале» и «Как можно скорее»', B.is_visible('#dnTbl') and 'Стол 5' in B.inner_text('#dnTbl') and B.locator('#dnCart .dn-opt[data-v=hall].on').count()==1 and B.locator('#dnCart .dn-opt[data-v=asap].on').count()==1)
    B.fill('#dnNote','Без сахара'); B.screenshot(path='wip/qr_cart.png'); B.click('#dnSend'); B.wait_for_timeout(700)
    ok('в заказ записан стол', fdb(B)['dine_orders'][0]['note']=='Стол 5. Без сахара' and fdb(B)['dine_orders'][0]['kind']=='hall')
    sync(B,A); A.evaluate("window.APP_NAV.back()"); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); openA(); A.click('#bvDineBtn'); A.wait_for_timeout(600)
    card=A.locator('#dnShop .dn-card').first
    ok('заведение: на карточке значок «Стол 5», пожелание без приставки', A.locator('#dnShop .dn-card .dn-tno').inner_text()=='Стол 5' and '«Без сахара»' in card.inner_text() and 'Стол 5.' not in card.inner_text(), card.inner_text())
    A.screenshot(path='wip/qr_shop.png')
    for _ in range(3): A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(700)
    ok('заказ выдан', fdb(A)['dine_orders'][0]['status']=='done')
    sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1300)
    ok('гость: «Выдан» и блок «Оцените заведение»', 'Выдан' in B.inner_text('#dnStTitle') and B.is_visible('#dnRate') and 'Оцените заведение' in B.inner_text('#dnRate') and B.is_hidden('#dnRateSend'))
    B.locator('#dnRate .od-star').nth(4).click(); B.wait_for_timeout(200)
    ok('пять звёзд: «Отлично», появилось поле и кнопка', 'Отлично' in B.inner_text('#dnRate') and B.is_visible('#dnRateSend') and B.locator('#dnRate .od-star.on').count()==5)
    B.fill('#dnRateNote','Чай отличный'); B.screenshot(path='wip/rate.png'); B.click('#dnRateSend'); B.wait_for_timeout(700)
    o=fdb(B)['dine_orders'][0]
    ok('оценка сохранена; окно показывает «Ваша оценка»', o['stars']==5 and o['rate_note']=='Чай отличный' and 'Ваша оценка' in B.inner_text('#dnRate') and '★★★★★' in B.inner_text('#dnRate'))
    B.locator('#dnRate .dn-link').click(); B.wait_for_timeout(200); B.locator('#dnRate .od-star').nth(3).click(); B.click('#dnRateSend'); B.wait_for_timeout(700)
    ok('оценку можно изменить', fdb(B)['dine_orders'][0]['stars']==4)
    sync(B,A); A.click('#dnShop .dn-tab[data-tab=past]'); A.wait_for_timeout(9000)
    ok('заведение видит оценку гостя и его слова', 'Оценка гостя' in A.inner_text('#dnShop .dn-card') and 'Чай отличный' in A.inner_text('#dnShop .dn-card'), A.inner_text('#dnShop .dn-card')[-200:])
    ok('ошибок на страницах нет', not errs, errs[:3])
finally: srv.terminate()
print('плохих:',bad)
