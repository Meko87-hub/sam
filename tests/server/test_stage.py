from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8897','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8897/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,'' if c else i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def sync(X,Y):
    Y.evaluate("v=>{localStorage.setItem('fake.db',v[0]); if(v[1]!==null){localStorage.setItem('fake.seq',v[1])}}",[X.evaluate("localStorage.getItem('fake.db')"),X.evaluate("localStorage.getItem('fake.seq')")])
def mk(b):
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
    pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); return pg
def reg(pg,name,handle):
    pg.reload(); pg.wait_for_timeout(900); pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(400)
def feed(pg): pg.reload(); pg.wait_for_timeout(1600); pg.evaluate("window.APP_FEED.go('feed')"); pg.wait_for_timeout(900)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    A=mk(b); reg(A,'Аман','aman_a')
    C=mk(b); sync(A,C); reg(C,'Джемал','cemal_c'); sync(C,A)
    d=D(C); aid=[x for x in d['people'] if x['handle']=='aman_a'][0]['id']; cid=[x for x in d['people'] if x['handle']=='cemal_c'][0]['id']
    post=lambda i,sub,t,f: {'id':'st-%d'%i,'created_at':'2026-12-2%dT05:00:00.000Z'%i,'author':aid,'person':aid,'shop':None,'topic':'fun','sub':'Праздники и той › '+sub,'title':t,'facts':f,'price':500+i,'cur':'TMT','body':'Веду той на двух языках','photo':'0'*32+'_600x800.jpg','city':'Ашхабад','hidden':False}
    d['posts']=[post(1,'Ведущие','Ведущий на той',[['Я','Предлагаю услугу'],['Услуга','Ведущий на той'],['_unit','от']]), post(2,'Музыканты','Певец',[['Я','Предлагаю услугу'],['Услуга','Певец или певица']]), post(3,'Музыканты','Дутарист',[['Услуга','Дутарист и бахши']]),
               {'id':'x-1','created_at':'2026-12-25T05:00:00.000Z','author':aid,'person':aid,'shop':None,'topic':'home','sub':'Мебель › Мягкая мебель','title':'Диван','facts':[],'price':900,'cur':'TMT','body':'Текст','photo':'0'*32+'_600x800.jpg','city':'Ашхабад','hidden':False}]
    setdb(C,d); sync(C,A)
    tx=lambda pg,sel: pg.evaluate("s=>Array.prototype.map.call(document.querySelectorAll(s),function(b){return b.textContent})",sel)
    # ---- зритель ----
    feed(C)
    ok('в ленте появилась вкладка «Сцена»', tx(C,'#fdTabs button')==['Друзья','Подписки','Для вас','Сцена','Акции'], str(tx(C,'#fdTabs button')))
    ok('пять вкладок помещаются на телефоне без прокрутки', C.evaluate("(function(){var t=document.getElementById('fdTabs');return t.scrollWidth<=t.clientWidth+1})()"))
    C.click('#fdTabs [data-tab="stage"]'); C.wait_for_timeout(500)
    ok('первый вход — одна карточка-знакомство', C.is_visible('#sgIntroOk') and 'Артисты вашего города' in C.inner_text('#sgBody') and '«Пригласить»' in C.inner_text('#sgBody'), C.inner_text('body')[:200])
    C.screenshot(path='wip/st_intro.png'); C.click('#sgIntroOk'); C.wait_for_timeout(300)
    ok('ряд кнопок: Все · Певцы · Музыканты · Ведущие · Танцы и шоу · Детям и «Выйти на Сцену»', tx(C,'#fdStage .sg-kind')==['Все','Певцы','Музыканты','Ведущие','Танцы и шоу','Детям','+ Выйти на Сцену'], str(tx(C,'#fdStage .sg-kind')))
    posts=lambda pg: pg.evaluate("Array.prototype.map.call(document.querySelectorAll('#fdList .fd-post'),function(c){return c.getAttribute('data-post')})")
    ok('на Сцене только артисты: три объявления, дивана нет', sorted(posts(C))==['st-1','st-2','st-3'], str(posts(C)))
    C.click('#fdStage [data-kind="sing"]'); C.wait_for_timeout(300); ok('«Певцы» — один', posts(C)==['st-2'], str(posts(C)))
    C.click('#fdStage [data-kind="music"]'); C.wait_for_timeout(300); ok('«Музыканты» — дутарист', posts(C)==['st-3'], str(posts(C)))
    C.click('#fdStage [data-kind="kids"]'); C.wait_for_timeout(300); ok('«Детям» — пока никого, честная надпись', posts(C)==[] and 'Здесь пока никого' in C.inner_text('#fdList'))
    C.click('#fdStage [data-kind="host"]'); C.wait_for_timeout(300); ok('«Ведущие» — один', posts(C)==['st-1'], str(posts(C)))
    inv=C.locator('#fdList .fd-post[data-post="st-1"] .sg-invite')
    ok('на карточке артиста главная кнопка «Пригласить» видна', inv.count()==1 and inv.is_visible() and inv.inner_text()=='Пригласить')
    C.screenshot(path='wip/st_feed.png'); ok('Сцена не шире экрана', side(C)<=0)
    feed(C)
    ok('вкладка запомнилась, карточка-знакомство второй раз не показывается', C.evaluate("document.querySelector('#fdTabs .on').textContent")=='Сцена' and (C.locator('#sgSheet').count()==0 or C.is_hidden('#sgSheet')))
    # ---- артист отмечает занятый день ----
    feed(A); A.click('#fdTabs [data-tab="stage"]'); A.wait_for_timeout(400); A.click('#sgIntroOk'); A.wait_for_timeout(300); A.click('#fdStage [data-kind="host"]'); A.wait_for_timeout(300)
    mb=A.locator('#fdList .fd-post[data-post="st-1"] .fd-btn', has_text='Мои занятые даты')
    ok('у своего объявления — «Мои занятые даты», кнопки «Пригласить» нет', mb.count()==1 and A.locator('#fdList .fd-post[data-post="st-1"] .sg-invite').count()==0)
    mb.first.click(); A.wait_for_timeout(500); A.click('#sgSheet .sg-cal-arrow >> nth=1'); A.wait_for_timeout(200)
    days=A.evaluate("Array.prototype.map.call(document.querySelectorAll('#sgSheet .sg-day'),function(b){return b.getAttribute('data-day')})"); busy=days[9]; free=days[14]
    A.click('#sgSheet .sg-day[data-day="%s"]'%busy); A.wait_for_timeout(500)
    ok('касание отмечает день занятым, месяц не перескакивает', A.locator('#sgSheet .sg-day.busy[data-day="%s"]'%busy).count()==1 and 'Занятых дней: 1' in A.inner_text('#sgBody'), A.inner_text('#sgBody')[-90:])
    A.screenshot(path='wip/st_busy.png'); sync(A,C)
    # ---- зритель приглашает ----
    feed(C); C.click('#fdStage [data-kind="host"]'); C.wait_for_timeout(300)
    C.locator('#fdList .fd-post[data-post="st-1"] .sg-invite').click(); C.wait_for_timeout(600)
    ok('окно приглашения: четыре вопроса', all(t in C.inner_text('#sgBody') for t in ['1. Когда праздник?','2. Какой праздник?','3. Сколько гостей?','4. Где?']))
    C.click('#sgSheet .sg-cal-arrow >> nth=1'); C.wait_for_timeout(300)
    ok('занятый день артиста закрыт для выбора', C.locator('#sgSheet .sg-day.busy[data-day="%s"]'%busy).is_disabled())
    C.evaluate("document.getElementById('sgSend').click()"); C.wait_for_timeout(300); ok('без ответов приглашение не уходит', not D(C).get('stage_invites'))
    C.click('#sgSheet .sg-day[data-day="%s"]'%free); C.wait_for_timeout(250)
    ok('после выбора дня календарь остался на том же месяце', C.locator('#sgSheet .sg-day.on[data-day="%s"]'%free).count()==1 and 'Выбрано:' in C.inner_text('#sgBody'))
    for t in ('Той','100–200','Зал или ресторан'): C.evaluate("t=>{Array.prototype.forEach.call(document.querySelectorAll('#sgSheet .sg-chip'),function(b){if(b.textContent===t){b.click()}})}",t); C.wait_for_timeout(150)
    C.screenshot(path='wip/st_invite.png'); ok('окно приглашения не шире экрана', side(C)<=0)
    C.evaluate("document.getElementById('sgSend').click()"); C.wait_for_timeout(1600)
    d=D(C); iv=d.get('stage_invites') or []
    ok('приглашение записано: артист, день, праздник, гости, место', len(iv)==1 and iv[0]['artist']==aid and iv[0]['day']==free and iv[0]['event']=='Той' and iv[0]['guests']=='100–200' and iv[0]['place']=='Зал или ресторан', str(iv))
    msgs=[m for m in d.get('messages',[]) if 'Приглашение со Сцены' in (m.get('text') or '')]
    ok('артисту ушло сообщение в чат со всеми ответами', len(msgs)==1 and msgs[0]['sender']==cid and 'Ведущий на той' in msgs[0]['text'] and 'Гостей: 100–200' in msgs[0]['text'] and 'Праздник: Той' in msgs[0]['text'], str(msgs)[:300])
    ok('зритель оказался в чате с артистом', C.is_visible('#chat') and 'Приглашение со Сцены' in C.inner_text('#chat'), C.inner_text('body')[:200])
    C.screenshot(path='wip/st_chat.png')
    # ---- выйти на Сцену ----
    feed(C); C.click('#sgJoin'); C.wait_for_timeout(400)
    ok('«Выйти на Сцену»: пять вариантов «кто вы» и напоминание о своём видео', tx(C,'#sgSheet .sg-join-b')==['Певец или певица','Музыкант или группа','Ведущий или тамада','Танцы и шоу','Аниматор для детей'] and 'только своё выступление' in C.inner_text('#sgBody'), str(tx(C,'#sgSheet .sg-join-b')))
    C.screenshot(path='wip/st_join.png'); C.click('#sgSheet .sg-join-b >> text="Ведущий или тамада"'); C.wait_for_timeout(800)
    ok('выбор открывает вопросы полки «Ведущие»', C.is_visible('#post') and 'Ведущие' in C.inner_text('#post'), C.inner_text('body')[:160])
    # ---- без файла 87 ----
    C.evaluate("localStorage.setItem('fake.no87','1')"); feed(C); C.click('#fdStage [data-kind="sing"]'); C.wait_for_timeout(300)
    C.locator('#fdList .fd-post[data-post="st-2"] .sg-invite').click(); C.wait_for_timeout(500); C.click('#sgSheet .sg-cal-arrow >> nth=1'); C.wait_for_timeout(200); C.click('#sgSheet .sg-day[data-day="%s"]'%free); C.wait_for_timeout(200)
    for t in ('Той','До 50','Дома'): C.evaluate("t=>{Array.prototype.forEach.call(document.querySelectorAll('#sgSheet .sg-chip'),function(b){if(b.textContent===t){b.click()}})}",t); C.wait_for_timeout(150)
    C.evaluate("document.getElementById('sgSend').click()"); C.wait_for_timeout(900)
    ok('без файла 87 окно остаётся, приложение не ломается', C.is_visible('#sgSheet') and not errs, str(errs[:2]))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
