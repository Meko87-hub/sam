from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8861','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8861/index.html'; bad=0; errs=[]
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
        async with websockets.serve(relay,'localhost',8862): await asyncio.Future()
    asyncio.run(main())
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.5)
ARGS=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS)
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,permissions=['microphone','camera']); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script("localStorage.setItem('fake.ws','ws://localhost:8862'); window.addEventListener('DOMContentLoaded',()=>{ if(window.APP_CONFIG) APP_CONFIG.ice=[]; });")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    A=user(); B=user()
    D=lambda pg: json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
    def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    def home(pg):
        for _ in range(6):
            pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(150)
    def rules(pg):
        home(pg); pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(400); pg.evaluate("window.APP_SETTINGS.open()"); pg.wait_for_timeout(400); pg.click('#stCalls'); pg.wait_for_timeout(700)
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g')
    bid=[x for x in D(B)['people'] if x['handle']=='ayka_g'][0]['id']
    d=D(B); d.setdefault('shops',[]).append({'id':'shop-b','owner':bid,'created_at':'2026-12-01T01:00:00.000Z','name':'Кафе «Айка»','kind':'cafe','items':[{'t':'Плов','p':'30'}],'city':'Ашхабад','area':'','mode':'place','about':'','hours':'','photo':''})
    d.setdefault('posts',[]).append({'id':'ad-shop','author':bid,'created_at':'2026-12-24T01:00:00.000Z','hidden':False,'person':None,'shop':'shop-b','topic':'food','body':'','city':'Ашхабад','photo':'0'*31+'1_1600x1200.jpg','pics':[],'sub':'Кафе и рестораны › Кафе','title':'Плов на заказ','facts':[],'price':30,'cur':'TMT'})
    setdb(B,d); B.reload(); B.wait_for_timeout(1400)
    # хозяйка задаёт часы
    rules(B); hr=B.locator('#cr-hours-shop-b')
    ok('в настройке под страницей дела есть строка «Часы звонков: Круглосуточно»', hr.is_visible() and 'Круглосуточно' in hr.inner_text(), hr.inner_text() if hr.count() else '')
    hr.click(); B.wait_for_timeout(400)
    ok('окно часов: выбрано «Круглосуточно», поля времени скрыты', B.is_visible('#crHours') and 'on' in B.get_attribute('#hrAll','class') and B.is_hidden('#hrFrom'))
    B.click('#hrSet'); B.wait_for_timeout(200)
    ok('«По часам»: 9:00–20:00, все дни, понятная строка', B.input_value('#hrFrom')=='09:00' and B.input_value('#hrTo')=='20:00' and B.locator('.cr-day.on').count()==7 and 'каждый день с 9:00 до 20:00' in B.inner_text('#hrNote'), B.inner_text('#hrNote'))
    bx=B.locator('.cr-day').first.bounding_box(); ok('кнопки дней удобны пальцу', bx['height']>=44 and bx['width']>=40, str(bx))
    B.click('.cr-day[data-day="7"]'); B.wait_for_timeout(150); ok('убрали воскресенье: «пн–сб»', 'пн–сб с 9:00 до 20:00' in B.inner_text('#hrNote'), B.inner_text('#hrNote'))
    B.screenshot(path='wip/hours_edit.png')
    for dd in range(1,7): B.click('.cr-day[data-day="%d"]'%dd)
    B.wait_for_timeout(150); ok('ни одного дня: сохранить нельзя, подсказка', B.is_disabled('#hrSave') and 'хотя бы один день' in B.inner_text('#hrNote'))
    for dd in range(1,7): B.click('.cr-day[data-day="%d"]'%dd)
    B.fill('#hrTo','09:00'); B.wait_for_timeout(150); ok('начало равно концу: сохранить нельзя', B.is_disabled('#hrSave'))
    B.fill('#hrFrom','20:00'); B.fill('#hrTo','02:00'); B.wait_for_timeout(150); ok('через полночь: «до 2:00 следующего дня»', 'с 20:00 до 2:00 следующего дня' in B.inner_text('#hrNote') and B.is_enabled('#hrSave'), B.inner_text('#hrNote'))
    B.locator('.cr-chip').nth(1).click(); B.wait_for_timeout(150); ok('быстрая кнопка 9:00–21:00', B.input_value('#hrFrom')=='09:00' and B.input_value('#hrTo')=='21:00')
    B.fill('#hrTo','20:00'); B.click('#hrSave'); B.wait_for_timeout(600)
    h=[s for s in D(B)['shops'] if s['id']=='shop-b'][0].get('callh')
    ok('сохранено: часы, дни и часовой пояс устройства', B.is_hidden('#crHours') and h and h['from']=='09:00' and h['to']=='20:00' and h['days']==[1,2,3,4,5,6] and '/' in h['tz'] and 'Пн–сб с 9:00 до 20:00' in B.inner_text('#cr-hours-shop-b'), (h, B.inner_text('#cr-hours-shop-b')))
    B.screenshot(path='wip/hours_rules.png')
    B.click('#cr-shop-shop-b'); B.wait_for_timeout(400); ok('звонки по странице выключены — строка часов спрятана', B.is_hidden('#cr-hours-shop-b'))
    B.click('#cr-shop-shop-b'); B.wait_for_timeout(400); ok('включили обратно — часы на месте', B.is_visible('#cr-hours-shop-b') and 'Пн–сб' in B.inner_text('#cr-hours-shop-b'))
    home(B); B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); B.wait_for_timeout(800)
    ok('хозяйке на её странице: в строке настройки видны часы', 'пн–сб с 9:00 до 20:00' in B.inner_text('#bvCalls'), B.inner_text('#bvCalls'))
    B.click('#bizViewClose'); B.wait_for_timeout(200)
    # гость в рабочее время: четверг 10:30
    SHOP="{id:'shop-b',name:'Кафе «Айка»',kind:'cafe',items:[{t:'Плов',p:'30'}],city:'Ашхабад',area:'',mode:'place',about:'',hours:'',photo:''}"
    def view(clock):
        sync(B,A); A.evaluate("c=>localStorage.setItem('fake.clock',c)",clock); A.reload(); A.wait_for_timeout(1300); A.evaluate("window.APP_BIZ.view("+SHOP+")"); A.wait_for_timeout(800)
    view('10:30 4')
    ok('в часы: кнопка «Позвонить» обычная, под ней строка с часами', A.get_attribute('#bvCall','aria-label')=='Позвонить' and 'off' not in (A.get_attribute('#bvCall','class') or '') and A.is_visible('#bvCallHours') and 'пн–сб с 9:00 до 20:00' in A.inner_text('#bvCallHours'), A.inner_text('#bvCallHours'))
    A.click('#bvCall'); A.wait_for_timeout(1500); ok('в часы звонок идёт', A.is_visible('#call')); A.click('#callEnd'); A.wait_for_timeout(1200)
    # вне часов: четверг 21:15
    view('21:15 4')
    ok('вне часов: на кнопке «Звонки с 9:00», она приглушена; «Написать» на месте', A.get_attribute('#bvCall','aria-label')=='Звонки с 9:00' and 'off' in A.get_attribute('#bvCall','class') and A.is_visible('#bvWrite'), A.inner_text('#bvCall'))
    A.screenshot(path='wip/hours_closed.png')
    A.click('#bvCall'); A.wait_for_timeout(600)
    ok('нажатие: окно «Сейчас не время звонков» с часами и кнопкой «Написать», звонка нет', A.is_visible('#callNoBox') and 'не время' in A.inner_text('#callNoH') and 'пн–сб с 9:00 до 20:00' in A.inner_text('#callNoP') and A.is_visible('#callNoWrite') and A.is_hidden('#call'), A.inner_text('#callNoBox'))
    A.screenshot(path='wip/hours_refuse.png')
    A.click('#callNoWrite'); A.wait_for_timeout(1000); ok('«Написать» вне часов открывает переписку', A.is_visible('#chText'))
    # выходной: воскресенье 12:00
    view('12:00 7'); ok('выходной день: кнопка тоже «Звонки с 9:00»', A.get_attribute('#bvCall','aria-label')=='Звонки с 9:00')
    A.click('#bizViewClose'); A.wait_for_timeout(200)
    OPEN="(function(t){var c=Array.from(document.querySelectorAll('.cm-adc')).filter(function(x){return x.textContent.indexOf(t)>=0})[0];if(c){c.click();}return !!c;})"
    A.evaluate("window.APP_FEED.go('new')"); A.wait_for_timeout(1400); A.evaluate(OPEN+"('Плов на заказ')"); A.wait_for_timeout(900)
    ok('вне часов на объявлении кнопки звонка нет', A.locator('#adBody .cl-btn').count()==1 and A.is_hidden('#adBody .cl-btn'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    # обход: у звонящего старые сведения, телефон хозяйки сам не пускает звонок
    B.evaluate("localStorage.setItem('fake.clock','21:15 4')"); A.evaluate("localStorage.setItem('fake.clock','10:30 4')"); A.reload(); A.wait_for_timeout(1300); A.evaluate("window.APP_BIZ.view("+SHOP+")"); A.wait_for_timeout(800)
    A.click('#bvCall'); A.wait_for_timeout(1200); sync(A,B); A.wait_for_timeout(6000)
    ok('обход: телефон хозяйки вне часов не зазвонил, звонящему — отказ', B.is_hidden('#call') and A.is_hidden('#call') and A.is_visible('#callNoBox'))
    A.click('#callNoOk') if A.is_visible('#callNoOk') else None
    # круглосуточно
    B.evaluate("localStorage.removeItem('fake.clock')"); rules(B); B.click('#cr-hours-shop-b'); B.wait_for_timeout(300); B.click('#hrAll'); B.click('#hrSave'); B.wait_for_timeout(500)
    ok('вернули «Круглосуточно»', 'Круглосуточно' in B.inner_text('#cr-hours-shop-b') and not [s for s in D(B)['shops'] if s['id']=='shop-b'][0].get('callh'))
    view('03:00 7'); ok('круглосуточно: кнопка «Позвонить», строки часов нет', A.get_attribute('#bvCall','aria-label')=='Позвонить' and A.is_hidden('#bvCallHours'))
    # без файла 51
    A.evaluate("localStorage.setItem('fake.no51','1')"); A.reload(); A.wait_for_timeout(1300); A.evaluate("window.APP_BIZ.view("+SHOP+")"); A.wait_for_timeout(800)
    ok('без файла 51 страница дела работает как раньше', A.get_attribute('#bvCall','aria-label')=='Позвонить' and A.is_visible('#bvCall'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
