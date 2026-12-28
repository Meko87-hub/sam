from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8851','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8851/index.html'; bad=0; errs=[]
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
        async with websockets.serve(relay,'localhost',8852): await asyncio.Future()
    asyncio.run(main())
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.5)
ARGS=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS)
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,permissions=['microphone','camera']); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script("localStorage.setItem('fake.ws','ws://localhost:8852'); window.addEventListener('DOMContentLoaded',()=>{ if(window.APP_CONFIG) APP_CONFIG.ice=[]; });")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    A=user(); B=user()
    D=lambda pg: json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
    def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    def idof(pg,h): return [x for x in D(pg)['people'] if x['handle']==h][0]['id']
    def openPage(pg,handle):
        pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(800); pg.click('.pe-row'); pg.wait_for_timeout(500)
    def home(pg):
        for _ in range(6):
            pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(150)
    def rules(pg):
        home(pg); pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(400); pg.evaluate("window.APP_SETTINGS.open()"); pg.wait_for_timeout(400); pg.click('#stCalls'); pg.wait_for_timeout(600)
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    aid=idof(A,'meret'); bid=idof(A,'ayka_g')
    # 1. страница человека: по умолчанию чужому позвонить нельзя
    openPage(A,'ayka'); cb=A.locator('.pf-go[data-act=call]')
    ok('на странице человека есть кнопка «Позвонить»', cb.count()==1 and cb.is_visible())
    A.screenshot(path='wip/call_page.png')
    cb.click(); A.wait_for_timeout(700)
    ok('по умолчанию чужому отказ с объяснением и кнопкой «Написать»', A.is_visible('#callNoBox') and 'близких' in A.inner_text('#callNoH') and A.is_visible('#callNoWrite') and A.is_hidden('#call'), A.inner_text('#callNoBox') if A.locator('#callNoBox').count() else '')
    ok('переписка при отказе не создаётся', not D(A).get('chats'))
    A.screenshot(path='wip/call_refuse.png')
    A.click('#callNoWrite'); A.wait_for_timeout(900)
    ok('«Написать» из отказа открывает переписку', A.is_hidden('#callNoBox') and A.is_visible('#chText'))
    A.fill('#chText','Здравствуйте'); A.click('#chSend'); A.wait_for_timeout(500)
    A.click('#chCall'); A.wait_for_timeout(800)
    ok('звонок из переписки тоже по правилу: отказ, «Написать» не предлагаем — мы уже в переписке', A.is_visible('#callNoBox') and A.is_hidden('#callNoWrite') and 'в переписке' in A.inner_text('#callNoP') and A.is_hidden('#call'), A.inner_text('#callNoBox'))
    A.click('#callNoOk'); A.wait_for_timeout(200); sync(A,B)
    # 2. настройка
    rules(B)
    ok('настройка: три варианта, выбран «друзья и подписки»', B.is_visible('#callRules') and B.locator('.cr-pick').count()==3 and B.get_attribute('#cr-near','aria-checked')=='true', B.inner_text('#crBody')[:200] if B.locator('#crBody').count() else '')
    B.screenshot(path='wip/call_rules.png')
    B.click('#cr-all'); B.wait_for_timeout(500)
    ok('выбрали «Все»: сохранено', B.get_attribute('#cr-all','aria-checked')=='true' and D(B)['call_rules'][bid]=='all')
    sync(B,A)
    # 3. теперь звонок проходит
    home(A); openPage(A,'ayka'); A.click('.pf-go[data-act=call]'); A.wait_for_timeout(1800)
    ok('«Все»: со страницы идёт звонок', A.is_visible('#call') and A.inner_text('#callName')=='Айка' and 'Звоним' in A.inner_text('#callStatus'), A.inner_text('#callStatus') if A.is_visible('#call') else A.inner_text('#callNoBox') if A.locator('#callNoBox').count() else '')
    B.wait_for_timeout(4500)
    ok('у Айки входящий', B.is_visible('#callIn') and B.inner_text('#callName')=='Мерет')
    B.click('#callNo'); A.wait_for_timeout(2500); ok('отклонила: экраны закрыты', A.is_hidden('#call') and B.is_hidden('#call'))
    # 4. телефон хозяйки проверяет правило сам: у Мерета старые сведения
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200)
    rules(B); B.click('#cr-none'); B.wait_for_timeout(500)
    d=D(A); d['call_rules'][bid]='all'; setdb(A,d)
    home(A); openPage(A,'ayka'); A.click('.pf-go[data-act=call]'); A.wait_for_timeout(1500)
    A.wait_for_timeout(5000)
    ok('обход: телефон хозяйки не зазвонил, звонящему — отказ', B.is_hidden('#call') and A.is_hidden('#call') and A.is_visible('#callNoBox'), (B.is_hidden('#call'), A.is_hidden('#call')))
    A.click('#callNoOk') if A.is_visible('#callNoOk') else A.click('#callNoWrite'); A.wait_for_timeout(200)
    sync(B,A); home(A); openPage(A,'ayka'); A.click('.pf-go[data-act=call]'); A.wait_for_timeout(800)
    ok('«Никто»: отказ «Звонки отключены»', A.is_visible('#callNoBox') and 'отключены' in A.inner_text('#callNoH'))
    A.click('#callNoOk'); A.wait_for_timeout(200)
    # 5. друзья звонят при правиле по умолчанию
    d=D(B); d['call_rules'][bid]='near'; d.setdefault('friends',[]).append({'who':aid,'whom':bid,'ok':True}); setdb(B,d); sync(B,A)
    home(A); openPage(A,'ayka'); A.click('.pf-go[data-act=call]'); A.wait_for_timeout(1500)
    ok('друг звонит при правиле «друзья и подписки»', A.is_visible('#call')); A.click('#callEnd'); A.wait_for_timeout(1200)
    d=D(A); d['friends']=[]; setdb(A,d); sync(A,B)
    # 6. страница дела
    d=D(B); now='2026-12-24T01:00:00.000Z'
    d.setdefault('shops',[]).append({'id':'shop-b','owner':bid,'created_at':now,'name':'Кафе «Айка»','kind':'cafe','items':[{'t':'Плов','p':'30'}],'city':'Ашхабад','area':'','mode':'place','about':'Домашняя кухня','hours':'9–22','photo':''})
    d.setdefault('posts',[]).extend([
      {'id':'ad-shop','author':bid,'created_at':now,'hidden':False,'person':None,'shop':'shop-b','topic':'food','body':'','city':'Ашхабад','photo':'0'*31+'1_1600x1200.jpg','pics':[],'sub':'Кафе и рестораны › Кафе','title':'Плов на заказ','facts':[],'price':30,'cur':'TMT'},
      {'id':'ad-man','author':bid,'created_at':now,'hidden':False,'person':bid,'shop':None,'topic':'clothes','body':'','city':'Ашхабад','photo':'0'*31+'2_1600x1200.jpg','pics':[],'sub':'Обувь и сумки › Кроссовки','title':'Кроссовки белые','facts':[['Я','Продаю']],'price':200,'cur':'TMT'}])
    setdb(B,d); sync(B,A); home(A); A.reload(); A.wait_for_timeout(1500)
    SHOP="{id:'shop-b',name:'Кафе «Айка»',kind:'cafe',items:[{t:'Плов',p:'30'}],city:'Ашхабад',area:'',mode:'place',about:'Домашняя кухня',hours:'9–22',photo:''}"
    A.evaluate("window.APP_BIZ.view("+SHOP+")"); A.wait_for_timeout(600)
    ok('страница дела: гостю видны «Позвонить» и «Написать», кнопок хозяина нет', A.is_visible('#bvCall') and A.is_visible('#bvWrite') and A.is_hidden('#bvOwner') and A.is_hidden('#bvCalls'))
    bx=A.locator('#bvCall').bounding_box(); ok('кнопки удобны пальцу', bx and bx['height']>=48 and bx['width']>=48, str(bx))
    A.screenshot(path='wip/call_biz.png')
    A.click('#bvCall'); A.wait_for_timeout(1800)
    ok('звонок по странице дела идёт, хотя личные звонки — только близким; на экране имя страницы', A.is_visible('#call') and A.inner_text('#callName')=='Кафе «Айка»', A.inner_text('#callName') if A.is_visible('#call') else '')
    sync(A,B); B.wait_for_timeout(4500)
    ok('хозяйке: входящий с пометкой страницы', B.is_visible('#callIn') and 'по странице «Кафе «Айка»»' in B.inner_text('#callStatus'), B.inner_text('#callStatus') if B.is_visible('#call') else '')
    B.screenshot(path='wip/call_biz_in.png')
    B.click('#callNo'); A.wait_for_timeout(2500)
    # 7. объявления: кнопка только там, где звонок примут
    OPEN="(function(t){var c=Array.from(document.querySelectorAll('.cm-adc')).filter(function(x){return x.textContent.indexOf(t)>=0})[0];if(c){c.click();}return !!c;})"
    home(A); A.evaluate("window.APP_FEED.go('new')"); A.wait_for_timeout(1500)
    A.evaluate(OPEN+"('Плов на заказ')"); A.wait_for_timeout(900)
    cl=A.locator('#adBody .cl-btn'); ok('объявление страницы дела: кнопка «Позвонить» видна', cl.count()==1 and cl.is_visible(), cl.count())
    bx=cl.bounding_box() if cl.count() else None; ok('кнопка на объявлении удобна пальцу и не вылезает', bx and bx['height']>=44 and bx['width']>=44 and bx['x']+bx['width']<=412, str(bx))
    A.screenshot(path='wip/call_ad.png')
    cl.click(); A.wait_for_timeout(1500); ok('с объявления идёт звонок', A.is_visible('#call') and A.inner_text('#callName')=='Кафе «Айка»'); A.click('#callEnd'); A.wait_for_timeout(1200)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400)
    A.evaluate(OPEN+"('Кроссовки белые')"); A.wait_for_timeout(900)
    ok('объявление человека, который принимает звонки только от близких: кнопки нет, «Написать» есть', A.locator('#adBody .cl-btn').count()==1 and A.is_hidden('#adBody .cl-btn') and A.locator('#adBody .fd-btn', has_text='Написать').count()==1)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    # 8. хозяйка отключает звонки по странице
    home(B); B.reload(); B.wait_for_timeout(1500); B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); B.wait_for_timeout(600)
    ok('хозяйке на своей странице: «Кто может звонить по странице», кнопок гостя нет', B.is_visible('#bvCalls') and B.is_hidden('#bvAct'), B.evaluate("window.APP_BIZ.pages().length"))
    B.click('#bvCalls'); B.wait_for_timeout(700)
    sw=B.locator('#cr-shop-shop-b'); ok('в настройке есть выключатель страницы дела, включён', sw.count()==1 and sw.get_attribute('aria-checked')=='true')
    B.screenshot(path='wip/call_rules_shop.png')
    sw.click(); B.wait_for_timeout(500); ok('выключили: сохранено', sw.get_attribute('aria-checked')=='false' and [s for s in D(B)['shops'] if s['id']=='shop-b'][0]['calls']=='none')
    sync(B,A); home(A); A.reload(); A.wait_for_timeout(1500); A.evaluate("window.APP_BIZ.view("+SHOP+")"); A.wait_for_timeout(900)
    ok('страница закрыла звонки: кнопки «Позвонить» у гостя нет, «Написать» есть', A.is_hidden('#bvCall') and A.is_visible('#bvWrite'))
    A.click('#bvWrite'); A.wait_for_timeout(1000)
    ok('«Написать» открывает переписку с тем, кто ведёт страницу', A.is_visible('#chText') and A.is_hidden('#bizView') and 'Айка' in A.inner_text('#chName'), A.inner_text('#chName') if A.locator('#chName').count() else '')
    # 9. база без файла 48: всё как раньше
    A.evaluate("localStorage.setItem('fake.no48','1')"); B.evaluate("localStorage.setItem('fake.no48','1')")
    # чат страницы (файл 81) без файла 48 в жизни не бывает: файл 81 ставится после 48. Проверяем только, что приложение не падает
    A.click('#chCall'); A.wait_for_timeout(1800); ok('без файла 48 звонок странице не начинается и ничего не ломается', A.is_hidden('#call'))
    rules(B); ok('без файла 48 настройка просит выполнить файл', 'файл «48' in B.inner_text('#crBody'), B.inner_text('#crBody'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
