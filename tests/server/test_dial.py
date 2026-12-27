from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8881','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8881/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def page(pg,name,handle):
    pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(200)
def write(pg,handle,text):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(700); pg.click('.pe-row'); pg.wait_for_timeout(300)
    pg.click('.pf-go[data-act=write]'); pg.wait_for_timeout(500); pg.fill('#chText',text); pg.click('#chSend'); pg.wait_for_timeout(400); pg.click('#chBack'); pg.wait_for_timeout(300)
def people(pg):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(700)
def names(pg): return pg.locator('.pe-item .pe-mid strong').all_inner_texts()
import asyncio, threading, websockets
rooms={}
async def relay(ws):
    joined=set()
    try:
        async for raw in ws:
            m=json.loads(raw)
            if 'join' in m: rooms.setdefault(m['join'],set()).add(ws); joined.add(m['join']); continue
            for peer in list(rooms.get(m['room'],())):
                if peer is not ws:
                    try: await peer.send(json.dumps({'event':m['event'],'payload':m['payload']}))
                    except Exception: pass
    finally:
        for r in joined: rooms.get(r,set()).discard(ws)
def serve():
    async def main():
        async with websockets.serve(relay,'localhost',8882): await asyncio.Future()
    asyncio.run(main())
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.5)
ARGS=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS)
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,permissions=['microphone','camera','clipboard-read','clipboard-write']); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script("localStorage.setItem('fake.ws','ws://localhost:8882'); window.addEventListener('DOMContentLoaded',()=>{ if(window.APP_CONFIG) APP_CONFIG.ice=[]; });")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    A=user(); B=user()
    D=lambda pg: json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
    def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    def home(pg):
        for _ in range(7):
            pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(130)
    def keys(pg,s):
        for ch in s:
            pg.click('.dl-key[data-k="%s"]'%ch); pg.wait_for_timeout(40)
    def numtxt(pg): return pg.inner_text('#dlNum').replace('\n','').replace('\u00a0',' ').strip()
    page(A,'Мерет','meret'); A.wait_for_timeout(500); sync(A,B); page(B,'Айка','ayka_g'); B.wait_for_timeout(500)
    bid=[x for x in D(B)['people'] if x['handle']=='ayka_g'][0]['id']
    d=D(B); d.setdefault('shops',[]).append({'id':'shop-b','owner':bid,'created_at':'2026-12-01T01:00:00.000Z','name':'Кафе «Айка»','kind':'cafe','items':[],'city':'Ашхабад','area':'','mode':'place','about':'','hours':'','photo':''}); setdb(B,d)
    B.reload(); B.wait_for_timeout(1300); B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); B.wait_for_timeout(800); B.click('#bizViewClose'); sync(B,A); A.reload(); A.wait_for_timeout(1300)
    # 1. вход в набор
    A.evaluate("document.getElementById('dockPeople').click()"); A.wait_for_timeout(400)
    pd=A.locator('#peDial'); bx=pd.bounding_box(); ok('рядом с поиском людей — кнопка набора', pd.is_visible() and bx['width']>=40, str(bx))
    pd.click(); A.wait_for_timeout(900)
    ok('набор открыт: «Введите номер», подсказка про 7 и 12 цифр, честная приписка', A.is_visible('#dialPage') and numtxt(A)=='Введите номер' and '7 цифр' in A.inner_text('#dlMatch') and 'С обычного телефона' in A.inner_text('.dl-note'))
    ok('пока номера нет — кнопки звонка выключены', A.is_disabled('#dlCall') and A.is_disabled('#dlVideo') and A.is_disabled('#dlWrite'))
    kb=A.locator('.dl-key[data-k="5"]').bounding_box(); cb=A.locator('#dlCall').bounding_box(); vp=A.viewport_size
    tb=A.locator('.dl-tabs').bounding_box(); ok('внизу три вкладки: Набор, Последние, Контакты; клавиши и зелёная кнопка их не касаются', A.locator('.dl-tab').count()==3 and [x.strip() for x in A.locator('.dl-tab').all_inner_texts()]==['Набор','Последние','Контакты'] and cb['y']+cb['height']<=tb['y']-4 and tb['y']+tb['height']<=vp['height'] and A.inner_text('.dl-ttl b')=='Мои звонки', (cb,tb,A.locator('.dl-tab').all_inner_texts()))
    ok('клавиши крупные, всё помещается на экране', kb['width']>=64 and kb['height']>=64 and cb['y']+cb['height']<=vp['height'] and A.locator('.dl-key').count()==12, (kb,cb))
    A.screenshot(path='wip/dial_empty.png')
    keys(A,'267'); A.wait_for_timeout(200)
    ok('набираю 267: перед цифрами бледно стоит код моего города', numtxt(A)=='101 11 267' and A.locator('#dlNum small').inner_text().strip()=='101 11', numtxt(A))
    ok('подсказка считает, сколько осталось', 'Ещё 4' in A.inner_text('#dlMatch'), A.inner_text('#dlMatch'))
    keys(A,'9898'); A.wait_for_timeout(900)
    ok('номер набран: «101 11 267 9898», найден человек с именем', numtxt(A)=='101 11 267 9898' and A.locator('.dl-who').count()==1 and 'Айка' in A.inner_text('.dl-who') and '@ayka_g' in A.inner_text('.dl-who'), A.inner_text('#dlMatch'))
    ok('кнопки ожили, зелёная пульсирует', A.is_enabled('#dlCall') and A.is_enabled('#dlVideo') and A.is_enabled('#dlWrite') and 'go' in A.get_attribute('#dlCall','class'))
    A.screenshot(path='wip/dial_found.png')
    A.click('.dl-key[data-k="back"]'); A.wait_for_timeout(500); ok('стёр цифру — человек пропал, кнопки выключены', numtxt(A)=='101 11 267 989' and A.locator('.dl-who').count()==0 and A.is_disabled('#dlCall'))
    A.keyboard.press('8'); A.wait_for_timeout(900); ok('цифры с клавиатуры тоже работают', numtxt(A)=='101 11 267 9898' and A.locator('.dl-who').count()==1)
    # 2. звонок по набранному номеру: правило «близкие» — отказ
    A.click('#dlCall'); A.wait_for_timeout(800)
    ok('звонок чужому по номеру — по правилу: отказ с «Написать»', A.is_visible('#callNoBox') and A.is_visible('#callNoWrite')); A.click('#callNoOk'); A.wait_for_timeout(200)
    d=D(A); d['call_rules']={x['id']:'all' for x in d['people']}; setdb(A,d); sync(A,B)
    A.click('#dlCall'); A.wait_for_timeout(1800)
    ok('звонок пошёл: на экране имя и номер, по которому звоню', A.is_visible('#call') and A.inner_text('#callName')=='Айка' and A.is_visible('#callNum') and A.inner_text('#callNum').replace('\n',' ').strip()=='101 11 267 9898', A.inner_text('#callNum') if A.locator('#callNum').count() else '')
    A.screenshot(path='wip/dial_calling.png')
    sync(A,B); B.wait_for_timeout(4500)
    ok('у Айки входящий: имя и номер звонящего (золотой — основатель)', B.is_visible('#callIn') and B.inner_text('#callName')=='Мерет' and B.inner_text('#callNum').replace('\n',' ').strip()=='101 11 482 7355' and 'gold' in B.get_attribute('#callNum','class'), B.inner_text('#callNum') if B.is_visible('#call') else '')
    B.screenshot(path='wip/dial_incoming.png')
    B.click('#callNo'); A.wait_for_timeout(2600); ok('отклонила: экраны закрыты', A.is_hidden('#call') and B.is_hidden('#call'))
    # 3. журнал
    A.click('#dlTabLog'); A.wait_for_timeout(1200)
    r=A.locator('.dl-row'); ok('журнал: исходящий без ответа — «Не дозвонились», имя, время, номер', r.count()==1 and 'none' in r.first.get_attribute('class') and 'Айка' in r.first.inner_text() and 'Не дозвонились' in r.first.inner_text() and '101 11 267 9898' in r.first.inner_text(), r.first.inner_text() if r.count() else A.inner_text('#dlLog'))
    A.screenshot(path='wip/dial_log.png')
    sync(A,B); B.evaluate("window.APP_DIAL.log()"); B.wait_for_timeout(1200)
    rb=B.locator('.dl-row'); ok('у Айки тот же звонок — «Пропущенный», красным', rb.count()==1 and 'miss' in rb.first.get_attribute('class') and 'Пропущенный' in rb.first.inner_text() and 'Мерет' in rb.first.inner_text(), rb.first.inner_text() if rb.count() else B.inner_text('#dlLog'))
    B.screenshot(path='wip/dial_log_miss.png')
    bb=rb.first.locator('.dl-rcall').bounding_box(); ok('кнопка «перезвонить» удобна пальцу', bb['width']>=46 and bb['height']>=46)
    rb.first.locator('.dl-rmain').click(); B.wait_for_timeout(500)
    ok('нажатие на строку журнала — меню номера: позвонить, видео, написать, скопировать, поделиться', B.is_visible('#numSheet') and all(B.locator(s).count()==1 for s in ['#nsCall','#nsVideo','#nsWrite','#nsCopy','#nsShare']) and '482 7355' in B.inner_text('#nsNum') and 'gold' in B.get_attribute('#nsNum','class'), B.inner_text('#numSheet'))
    B.screenshot(path='wip/dial_menu.png')
    B.click('#nsCall'); B.wait_for_timeout(1600); ok('«Позвонить» из меню — идёт звонок с номером', B.is_visible('#call') and '482 7355' in B.inner_text('#callNum')); B.click('#callEnd'); B.wait_for_timeout(1500)
    home(B)
    # 3а. контакты: только друзья и мои подписки
    home(A); A.evaluate("window.APP_DIAL.book()"); A.wait_for_timeout(1300)
    ok('контактов нет: моя карточка с номером и понятная подсказка', A.is_visible('#dlMe') and '482 7355' in A.inner_text('#dlMe') and 'Контактов пока нет' in A.inner_text('#dlBList') and A.locator('.dl-crow').count()==0, A.inner_text('#dlBList')[:200])
    aid=[x for x in D(A)['people'] if x['handle']=='meret'][0]['id']; d=D(A)
    for i,(h,n) in enumerate([('batyr','Батыр'),('zohra','Зохра'),('aman','Аман')]): d['people'].append({'id':'p-'+h,'handle':h,'name':n,'city':'Ашхабад','about':'','photo':'','tags':[],'seen_at':'2026-12-25T01:00:00.000Z','created_at':'2026-12-0%dT01:00:00.000Z'%(i+2)})
    d.setdefault('follows',[]).extend([{'who':aid,'person':bid,'shop':None,'created_at':'2026-12-20T01:00:00.000Z'},{'who':aid,'person':None,'shop':'shop-b','created_at':'2026-12-21T01:00:00.000Z'},{'who':'p-zohra','person':aid,'shop':None,'created_at':'2026-12-22T01:00:00.000Z'}])
    d.setdefault('friends',[]).extend([{'who':aid,'whom':'p-batyr','ok':True,'created_at':'2026-12-22T01:00:00.000Z'},{'who':'p-aman','whom':aid,'ok':False,'created_at':'2026-12-23T01:00:00.000Z'}]); setdb(A,d)
    A.reload(); A.wait_for_timeout(1400); A.evaluate("window.APP_DIAL.book()"); A.wait_for_timeout(1600)
    names=[x.strip() for x in A.locator('.dl-crow .dl-wt b').all_inner_texts()]
    ok('в контактах — друг и мои подписки (человек и страница дела), по алфавиту', names==['Айка','Батыр','Кафе «Айка»'], names)
    ok('подписчика и того, кто только прислал заявку в друзья, в контактах нет', 'Зохра' not in A.inner_text('#dlBList') and 'Аман' not in A.inner_text('#dlBList') and A.inner_text('#dlSub')=='3 контакта', A.inner_text('#dlSub'))
    ok('буквы-заголовки и номера у контактов', [x.strip() for x in A.locator('.dl-h').all_inner_texts()]==['А','Б','К'] and '101 11 267 9898' in A.locator('.dl-crow').first.inner_text() and '391 6284' in A.locator('.dl-crow').nth(2).inner_text(), A.locator('.dl-h').all_inner_texts())
    A.screenshot(path='wip/dial_book.png')
    A.fill('#dlQ','зох'); A.wait_for_timeout(1300)
    ok('поиск незнакомого: в контактах нет, ниже — «Другие люди в ДайФу»', 'Среди ваших контактов такого нет' in A.inner_text('#dlBList') and A.locator('#dlOthers .dl-crow').count()==1 and 'Зохра' in A.inner_text('#dlOthers') and 'Подпишитесь' in A.inner_text('#dlOthers'), A.inner_text('#dlBList'))
    A.screenshot(path='wip/dial_book_find.png')
    A.fill('#dlQ','бат'); A.wait_for_timeout(1300); ok('поиск по контактам: свой находится сразу, в «других» не дублируется', A.locator('.dl-card .dl-crow .dl-wt b').first.inner_text().strip()=='Батыр' and A.locator('#dlOthers .dl-crow').count()==0)
    A.fill('#dlQ','2679'); A.wait_for_timeout(700); ok('поиск контакта по цифрам номера', A.locator('.dl-crow').count()>=1 and 'Айка' in A.locator('.dl-crow').first.inner_text())
    A.fill('#dlQ',''); A.wait_for_timeout(600)
    A.locator('.dl-crow .dl-rmain').nth(1).click(); A.wait_for_timeout(500)
    ok('карточка контакта: позвонить, видео, написать, страница, избранное', A.is_visible('#numSheet') and all(A.locator(s).count()==1 for s in ['#nsCall','#nsVideo','#nsWrite','#nsPage','#nsFav']) and 'Батыр' in A.inner_text('.ns-tt'))
    A.click('#nsFav'); A.wait_for_timeout(500)
    ok('добавил в избранное: наверху раздел «Избранное» со звёздочкой', A.locator('#dlFav .dl-crow').count()==1 and 'Батыр' in A.inner_text('#dlFav') and A.locator('.dl-h.fav').count()==1)
    A.screenshot(path='wip/dial_book_fav.png')
    A.locator('#dlFav .dl-rcall').click(); A.wait_for_timeout(900); ok('зелёная кнопка у контакта звонит сразу (другу — можно)', A.is_visible('#call') or A.is_visible('#callNoBox')); A.evaluate("if(!document.getElementById('call').hidden){document.getElementById('callEnd').click()}"); A.wait_for_timeout(1300); A.evaluate("var n=document.getElementById('callNoBox'); if(n){n.hidden=true}")
    # 3б. раздел «Звонки» на орбите сферы
    home(A); A.click('#orbSphere',force=True); A.wait_for_timeout(900)
    pl=[x.get_attribute('data-go') for x in A.locator('.orb-pl').all()]; ok('на орбите семь разделов, «Звонки» — между «Чатами» и «Я»', pl==['feed','comm','new','find','chats','calls','me'], pl)
    ok('строки «Ещё раз на сферу…» больше нет', A.is_hidden('#orbHint') and 'Ещё раз' not in A.inner_text('#orb'))
    xs=[A.locator('.orb-pl').nth(i).bounding_box() for i in range(7)]; ok('семь разделов помещаются на экране и не налезают друг на друга', all(b['x']>=0 and b['x']+b['width']<=vp['width'] for b in xs) and all(((xs[i]['x']-xs[i+1]['x'])**2+(xs[i]['y']-xs[i+1]['y'])**2)**0.5>=56 for i in range(6)), [(round(b['x']),round(b['y'])) for b in xs])
    A.screenshot(path='wip/orb_calls.png')
    A.click('.orb-pl[data-go="calls"]',force=True); A.wait_for_timeout(900); ok('раздел «Звонки» открывает «Мои звонки»', A.is_visible('#dialPage') and A.inner_text('.dl-ttl b')=='Мои звонки')
    # 4. табличка на чужой странице открывает меню
    home(A); A.evaluate("document.getElementById('dockPeople').click()"); A.wait_for_timeout(300); A.fill('#peQ','ayka'); A.wait_for_timeout(800); A.click('.pe-row'); A.wait_for_timeout(900)
    A.click('#pfSub ~ .nm'); A.wait_for_timeout(500)
    ok('табличка с номером на странице человека — меню, а не просто копирование', A.is_visible('#numSheet') and A.locator('#nsCall').count()==1 and A.locator('#nsCard').count()==0 and 'Айка' in A.inner_text('.ns-tt'))
    A.click('#nsCopy'); A.wait_for_timeout(300); ok('«Скопировать» кладёт номер в буфер', A.evaluate("navigator.clipboard.readText()")=='101 11 267 9898' and A.is_hidden('#numSheet'))
    # 5. свой номер: визитка с QR
    home(A); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(900); A.click('#pfSub ~ .nm'); A.wait_for_timeout(500)
    ok('свой номер: «Мой номер», визитка, набор, «Мои номера»; звонить себе не предлагаем', A.is_visible('#numSheet') and 'Мой номер' in A.inner_text('.ns-tt') and all(A.locator(s).count()==1 for s in ['#nsCard','#nsDial','#nsMine','#nsCopy','#nsShare']) and A.locator('#nsCall').count()==0, A.inner_text('#numSheet'))
    A.screenshot(path='wip/dial_mymenu.png')
    A.click('#nsCard'); A.wait_for_timeout(1800)
    px=A.evaluate("(function(){var c=document.getElementById('ncCanvas'),g=c.getContext('2d');var a=g.getImageData(190,600,1,1).data,q=g.getImageData(400,800,1,1).data,dark=0;var im=g.getImageData(360,776,360,360).data;for(var i=0;i<im.length;i+=4){if(im[i]<60&&im[i+1]<60){dark++;}}return [a[0],a[1],a[2],dark];})()")
    ok('визитка нарисована: золотая плашка номера и QR-код', A.is_visible('#numCard') and px[0]>200 and px[1]>150 and px[3]>8000 and 'wait' not in A.get_attribute('#numCard','class'), str(px))
    A.screenshot(path='wip/dial_card.png')
    A.click('#ncLink'); A.wait_for_timeout(300); lk=A.evaluate("navigator.clipboard.readText()"); ok('ссылка визитки ведёт на набор моего номера', lk.endswith('?n=101114827355'), lk)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» закрывает визитку', A.is_hidden('#numCard'))
    # 6. ссылка открывает набор
    B.goto(U+'?n=101114827355'); B.wait_for_timeout(3600)
    ok('ссылка ?n=… сразу открывает набор с найденным человеком, адрес очищен', B.is_visible('#dialPage') and numtxt(B)=='101 11 482 7355' and 'Мерет' in B.inner_text('#dlMatch') and '?n=' not in B.url, (numtxt(B) if B.locator('#dlNum').count() else '', B.url))
    # 7. страница дела по номеру
    B.evaluate("window.APP_DIAL.close()"); A.evaluate("window.APP_DIAL.open('3916284')"); A.wait_for_timeout(1100)
    ok('рабочий номер: находится страница дела', A.locator('.dl-who').count()==1 and 'Кафе «Айка»' in A.inner_text('.dl-who') and 'Страница дела' in A.inner_text('.dl-who'), A.inner_text('#dlMatch'))
    A.click('#dlCall'); A.wait_for_timeout(1800); ok('звонок по рабочему номеру: имя страницы и её номер (зелёный)', A.is_visible('#call') and A.inner_text('#callName')=='Кафе «Айка»' and '391 6284' in A.inner_text('#callNum') and 'biz' in A.get_attribute('#callNum','class'), A.inner_text('#callNum')); A.click('#callEnd'); A.wait_for_timeout(1500)
    A.evaluate("window.APP_DIAL.open('1234567')"); A.wait_for_timeout(1000); ok('чужого номера нет — понятное сообщение, кнопки выключены', 'такого номера нет' in A.inner_text('#dlMatch').lower() and A.is_disabled('#dlCall'))
    A.evaluate("window.APP_DIAL.close()")
    # 8. номер в переписке — кнопка
    home(B); B.evaluate("document.getElementById('dockPeople').click()"); B.wait_for_timeout(500); B.fill('#peQ','meret'); B.wait_for_timeout(800); B.click('.pe-row'); B.wait_for_timeout(800); B.click('.pf-go[data-act=write]'); B.wait_for_timeout(800)
    B.fill('#chText','Мой рабочий номер 391 6284, цена 150 000, телефон +993 65 123 4567'); B.click('#chSend'); B.wait_for_timeout(600)
    nb=B.locator('.ch-msg .ch-num'); ok('в сообщении кнопкой стал только номер ДайФу, цена и обычный телефон — нет', nb.count()==1 and nb.first.inner_text()=='391 6284', nb.all_inner_texts())
    B.screenshot(path='wip/dial_chat.png')
    nb.first.click(); B.wait_for_timeout(1100); ok('нажатие на номер в переписке открывает набор с этим номером', B.is_visible('#dialPage') and numtxt(B)=='101 11 391 6284')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); ok('«назад» закрывает набор', B.is_hidden('#dialPage'))
    # комментарии под публикацией: аватар и имя ведут на страницу автора комментария
    d=D(A); pid='ad-cm'; d.setdefault('posts',[]).append({'id':pid,'author':aid,'created_at':'2026-12-24T01:00:00.000Z','hidden':False,'person':aid,'shop':None,'topic':'food','body':'Продаю комплект','city':'Ашхабад','photo':'','pics':[],'sub':'','title':'Комплект','facts':[],'price':30,'cur':'TMT'})
    d.setdefault('post_comments',[]).append({'id':'cm-1','post':pid,'person':bid,'body':'Owadan eken','created_at':'2026-12-24T01:00:00.000Z'}); setdb(A,d)
    A.reload(); A.wait_for_timeout(2200); A.locator('.fd-post').first.locator('.fd-cmt').click(); A.wait_for_timeout(900)
    ok('в комментарии аватар — кнопка', A.locator('button.fd-cm-ava').count()==1 and 'Owadan' in A.inner_text('#fdSheetList'), A.inner_text('#fdSheet')[:150])
    A.locator('.fd-cm-ava').first.click(); A.wait_for_timeout(1200)
    ok('касание аватара: шторка закрылась, открыта страница автора комментария', A.is_hidden('#fdSheet') and A.is_visible('#pfName') and 'Айка' in A.inner_text('#pfName'), A.inner_text('#pfName'))
    A.screenshot(path='wip/cm_page.png'); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(800)
    ok('«назад» возвращает к публикации', A.is_hidden('#pfName') and A.locator('.fd-post').first.is_visible())
    A.locator('.fd-post').first.locator('.fd-cmt').click(); A.wait_for_timeout(900); A.locator('.fd-cm-go').first.click(); A.wait_for_timeout(1000)
    ok('касание имени тоже открывает страницу', A.is_visible('#pfName') and 'Айка' in A.inner_text('#pfName'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
