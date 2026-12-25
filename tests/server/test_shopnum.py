from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8853','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8853/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files','fake.seq'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.grant_permissions(['clipboard-read','clipboard-write'])
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle,city='Ашхабад'):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity',city); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_s'); A.wait_for_timeout(500); B=user(); sync(A,B); page(B,'Айна','ayna_s'); B.wait_for_timeout(500)
    bid=[x for x in D(B)['people'] if x['handle']=='ayna_s'][0]['id']; now='2026-12-24T01:00:00.000Z'
    def shop(i,name,at): return {'id':i,'owner':bid,'created_at':at,'name':name,'kind':'cafe','items':[{'t':'Плов','p':'30'}],'city':'Ашхабад','area':'','mode':'place','about':'','hours':'','photo':''}
    d=D(B); d.setdefault('shops',[]).extend([shop('shop-1','Кафе «Айна»','2026-12-01T01:00:00.000Z'),shop('shop-2','Пекарня «Айна»','2026-12-02T01:00:00.000Z')]); B.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    B.reload(); B.wait_for_timeout(1500)
    ok('у хозяйки две страницы дел', B.evaluate("window.APP_BIZ.pages().length")==2)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-1'})[0])"); B.wait_for_timeout(900)
    pl=B.locator('#bizView .bz-hero .nm')
    ok('первая страница дела: зелёная табличка с рабочим номером', pl.count()==1 and pl.is_visible() and 'biz' in pl.get_attribute('class') and pl.inner_text().replace('\n',' ').strip()=='101 11 391 6284', pl.inner_text() if pl.count() else '')
    ok('подсказки «нет номера» у неё нет', B.is_hidden('#bvNoNum'))
    pb=pl.bounding_box(); ok('табличка по центру и удобна пальцу', pb and abs((pb['x']+pb['width']/2)-195)<14 and pb['height']>=36, str(pb))
    B.screenshot(path='/home/claude/wip/shopnum_own.png')
    pl.click(); B.wait_for_timeout(400); B.click('#nsCopy'); B.wait_for_timeout(300); ok('нажатие копирует номер', B.evaluate("navigator.clipboard.readText()")=='101 11 391 6284')
    B.click('#bizViewClose'); B.wait_for_timeout(300)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-2'})[0])"); B.wait_for_timeout(900)
    ok('вторая страница: таблички нет, хозяйке честная подсказка', B.locator('#bizView .bz-hero .nm').count()==1 and B.is_hidden('#bizView .bz-hero .nm') and B.is_visible('#bvNoNum') and 'Подключить номер' in B.inner_text('#bvNoNum') and B.is_visible('#bvGetNum'))
    B.screenshot(path='/home/claude/wip/shopnum_none.png'); B.click('#bizViewClose'); B.wait_for_timeout(200)
    sync(B,A); A.reload(); A.wait_for_timeout(1300)
    def find(pg,q):
        pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',''); pg.fill('#peQ',q); pg.wait_for_timeout(1300)
    find(A,'391 6284'); r=A.locator('#peList .pe-shop')
    ok('поиск: 7 цифр в своём городе находят страницу дела', r.count()==1 and 'Кафе «Айна»' in r.inner_text() and 'Страница дела' in r.inner_text() and '101 11 391 6284' in r.inner_text() and A.is_hidden('#peEmpty'), r.inner_text() if r.count() else A.inner_text('#peEmpty'))
    A.screenshot(path='/home/claude/wip/shopnum_find.png')
    find(A,'101113916284'); r=A.locator('#peList .pe-shop'); ok('поиск: все 12 цифр находят страницу дела', r.count()==1)
    r.click(); A.wait_for_timeout(1200)
    ok('нажатие открывает страницу дела с номером; гостю подсказки хозяина не видны', A.is_visible('#bizView') and A.inner_text('#bvName')=='Кафе «Айна»' and A.is_visible('#bizView .bz-hero .nm') and A.is_hidden('#bvNoNum') and A.is_hidden('#bvOwner'))
    A.screenshot(path='/home/claude/wip/shopnum_guest.png'); A.click('#bizViewClose'); A.wait_for_timeout(300)
    find(A,'101113916285'); ok('чужого номера нет — понятное сообщение', A.locator('#peList .pe-shop').count()==0 and A.is_visible('#peEmpty'))
    # база без файла 49
    A.evaluate("localStorage.setItem('fake.no49','1')"); A.reload(); A.wait_for_timeout(1300)
    find(A,'101113916284'); ok('без файла 49 поиск не ломается', A.locator('#peList .pe-shop').count()==0 and A.is_visible('#peEmpty'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200)
    A.evaluate("window.APP_BIZ.view({id:'shop-1',name:'Кафе «Айна»',kind:'cafe',items:[],city:'Ашхабад',area:'',mode:'place',about:'',hours:'',photo:''})"); A.wait_for_timeout(900)
    ok('без файла 49 страница дела открывается, таблички нет', A.is_visible('#bizView') and A.is_hidden('#bizView .bz-hero .nm'))
    # номер города для второй страницы — по заявке (файл 54)
    setdb=lambda pg,d: pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    def p2(): B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-2'})[0])"); B.wait_for_timeout(900)
    B.reload(); B.wait_for_timeout(1500); p2(); B.click('#bvGetNum'); B.wait_for_timeout(700)
    ok('продажа закрыта: цена видна, кнопка «Скоро»', B.is_visible('#bznAsk') and 'пекарня «айна»' in B.inner_text('#bznAsk').lower() and '80 TMT' in B.inner_text('#bznAsk') and B.inner_text('#bznWant')=='Скоро' and B.is_disabled('#bznWant'), B.inner_text('#bznAsk')[:200])
    B.screenshot(path='wip/bzn_soon.png'); B.click('#bznClose'); B.wait_for_timeout(200)
    aid=[x for x in D(B)['people'] if x['handle']=='meret_s'][0]['id']; d=D(B); d['num_shop']['sale']=True; d['num_shop']['contact']=aid; setdb(B,d)
    B.click('#bvGetNum'); B.wait_for_timeout(700)
    ok('продажа открыта: «Подключить номер» и пояснение про один платёж', B.inner_text('#bznWant')=='Подключить номер' and B.is_enabled('#bznWant') and 'пока вы её не удалите' in B.inner_text('#bznAsk') and B.is_visible('#bznGold'))
    B.screenshot(path='wip/bzn_open.png'); B.click('#bznWant'); B.wait_for_timeout(900)
    od=[o for o in D(B)['num_shop']['orders'] if o.get('kind')=='biz']
    ok('заявка оформлена на 24 часа и видна хозяйке', len(od)==1 and od[0]['shop']=='shop-2' and od[0]['price']==80 and 'Заявка принята' in B.inner_text('#bznAsk') and B.is_visible('#bznWrite') and B.is_visible('#bznCancel'), B.inner_text('#bznAsk')[:200])
    B.screenshot(path='wip/bzn_wait.png')
    B.click('#bznWrite'); B.wait_for_timeout(1500)
    ok('«Написать продавцу» открывает чат с готовой фразой', B.is_visible('#chText') and 'Пекарня «Айна»' in B.input_value('#chText') and B.is_hidden('#bznAsk'), B.input_value('#chText') if B.is_visible('#chText') else '')
    B.reload(); B.wait_for_timeout(1500); B.evaluate("window.APP_NUMSHOP.open()"); B.wait_for_timeout(900)
    ok('в витрине эта заявка не выглядит как бронь красивого номера', B.locator('#nshHold').count()==0)
    B.locator('.nsh-item').first.click(); B.wait_for_timeout(400); ok('но вторую заявку оформить нельзя', B.inner_text('#nshWant')=='У вас уже есть заявка' and B.is_disabled('#nshWant'))
    B.evaluate("window.APP_NAV.back(); window.APP_NAV.back()"); B.wait_for_timeout(300)
    p2(); B.click('#bvGetNum'); B.wait_for_timeout(700); B.click('#bznCancel'); B.wait_for_timeout(200); B.click('#bznCancel'); B.wait_for_timeout(900)
    ok('отказ в два нажатия: заявка снята, снова можно подключить', [o['status'] for o in D(B)['num_shop']['orders'] if o.get('kind')=='biz']==['cancel'] and B.inner_text('#bznWant')=='Подключить номер')
    B.click('#bznClose'); B.evaluate("window.APP_BIZ.hide&&window.APP_BIZ.hide()"); B.wait_for_timeout(300)
    B.evaluate("window.APP_NUM.mine()"); B.wait_for_timeout(1000)
    ok('в «Моих номерах» у страницы без номера кнопка «Подключить»', B.locator('#myNums .mn-row[data-shop="shop-2"] .mn-get').count()==1 and B.locator('#myNums .mn-row[data-shop="shop-1"] .mn-get').count()==0)
    B.click('#myNums .mn-row[data-shop="shop-2"] .mn-get'); B.wait_for_timeout(700); ok('она открывает тот же лист', B.is_visible('#bznAsk') and B.inner_text('#bznWant')=='Подключить номер')
    d=D(B); [s for s in d['shops'] if s['id']=='shop-2'][0]['num']='101115550101'; setdb(B,d); B.click('#bznClose'); B.wait_for_timeout(200)
    B.evaluate("window.APP_NUMSHOP.forShop({id:'shop-2',name:'Пекарня «Айна»'})"); B.wait_for_timeout(700); ok('оператор выдал номер: лист сообщает, что номер подключён', 'Номер уже подключён' in B.inner_text('#bznAsk'))
    B.click('#bznClose'); d=D(B); [s for s in d['shops'] if s['id']=='shop-2'][0]['num']=None; setdb(B,d); B.evaluate("localStorage.setItem('fake.no54','1')")
    B.evaluate("window.APP_NUMSHOP.forShop({id:'shop-2',name:'Пекарня «Айна»'})"); B.wait_for_timeout(700); ok('без файла 54 — спокойное «скоро появится»', 'скоро появится' in B.inner_text('#bznAsk'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('всё ok' if not bad else 'ошибок: '+str(bad))
