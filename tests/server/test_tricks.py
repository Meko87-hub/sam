from playwright.sync_api import sync_playwright
import re, subprocess, time, json
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8771','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8771/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def page(pg,name,handle,tags):
    pg.click('#meBtn'); pg.wait_for_timeout(200); pg.click('.pf-main'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle)
    for t in tags: pg.click(f'#meTags button >> text="{t}"')
    pg.wait_for_timeout(2300); pg.click('#meEditClose'); pg.click('#meClose'); pg.wait_for_timeout(200)
def side(pg):
    return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w,h,url=U,fake=True):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        if fake: ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto(url); pg.wait_for_timeout(400); return pg
    A=user(390,844); B=user(390,844)
    tags=A.evaluate("(()=>{document.getElementById('meBtn').click();document.querySelector('.pf-main').click();const t=[...document.querySelectorAll('#meTags button')].map(x=>x.textContent);document.getElementById('meEditClose').click();document.getElementById('meClose').click();return t})()")
    print('теги:',tags[:8])
    page(A,'Мерет','meret',tags[:2]); sync(A,B); page(B,'Айлар','aylar_photo',[tags[1],tags[2],tags[3]]); sync(B,A)
    # ---- страница человека: общие интересы ----
    A.click('#dockPeople'); A.wait_for_timeout(300); A.fill('#peQ','aylar'); A.wait_for_timeout(700); A.click('.pe-row'); A.wait_for_timeout(400)
    chips=A.locator('#pfTags .pf-chip').all_inner_texts()
    ok('общий интерес первый и светится', A.locator('#pfTags .pf-chip.same').count()==1 and chips[0]==tags[1] and len(chips)==3, str(chips))
    ok('строка «Общих интересов: 1»', A.inner_text('.pf-same-n')=='Общих интересов: 1'); ok('страница не ползёт вбок', side(A)==0)
    A.screenshot(path='shots/t_person.png')
    A.click('#meBtn') if False else None
    # ---- чат: звёзды ----
    A.click('#pfRail [data-act=write]'); A.wait_for_timeout(500)
    for t in ['Привет! Видел ваши фото, очень красиво','Можно заказать съёмку на субботу?']:
        A.fill('#chText',t); A.click('#chSend'); A.wait_for_timeout(500)
    sync(A,B); B.reload(); t0=time.time()
    for _ in range(60):
        if B.is_visible('#homeLine'): break
        B.wait_for_timeout(250)
    print('строка появилась через', round(time.time()-t0,1), 'с')
    # ---- главный экран Б: спутник и строка ----
    ok('главная: строка о новых сообщениях', B.is_visible('#homeLine') and '2 новых сообщения' in B.inner_text('#homeLine'), B.inner_text('#homeLine'))
    ok('главная: золотой спутник на орбите', B.locator('#orbit .sat.msg').count()==2 and B.locator('#orbit .sat.req').count()==0)
    B.evaluate("localStorage.setItem('deals.requests',JSON.stringify([{id:'r1',status:'new',cat:'Сантехник',when:'Сегодня',text:'кран',offers:[]},{id:'r2',status:'rated',cat:'Юрист',when:'Завтра',text:'x',offers:[],stars:5}]))")
    B.wait_for_timeout(2300)
    ok('главная: запрос в работе считается, оценённый нет', '1 запрос в работе' in B.inner_text('#homeLine') and B.locator('#orbit .sat.req').count()==1, B.inner_text('#homeLine'))
    ok('главная не ползёт вбок', side(B)==0)
    gap=B.evaluate("Math.round(document.querySelector('.dock').getBoundingClientRect().top-document.querySelector('.quick').getBoundingClientRect().bottom)")
    ok('строка не давит на нижнюю панель', gap>=6, str(gap)); B.screenshot(path='shots/t_home.png')
    B.evaluate("localStorage.removeItem('deals.requests')")
    B.click('#homeLine .hl.msg'); B.wait_for_timeout(400); ok('касание строки открывает «Люди»', B.is_visible('#people'))
    B.click('.pe-row'); B.wait_for_timeout(900); ok('подсказка о звезде не ложится на подсказку о жестах', B.inner_text('#chNote')=='')
    B.wait_for_timeout(7000)
    ok('подсказка о звезде показана один раз', 'звезду' in B.inner_text('#chNote'), B.inner_text('#chNote'))
    ok('счётчик звёзд спрятан, пока звёзд нет', B.is_hidden('#chStars'))
    first=B.locator('.ch-msg.theirs').first
    first.click(); B.wait_for_timeout(600); ok('одно касание звезду не ставит', B.locator('.ch-msg.star').count()==0)
    first.dblclick(); B.wait_for_timeout(200); ok('звезда летит', B.locator('.ch-fly').count()==1)
    B.wait_for_timeout(1100); ok('двойное касание не оставляет выделенного слова', B.evaluate("String(window.getSelection())")=='')
    ok('Б: звезда на сообщении и в счётчике', B.locator('.ch-msg.star').count()==1 and B.inner_text('#chStars')=='✦ 1' and B.locator('.ch-fly').count()==0, B.inner_text('#chStars'))
    db=json.loads(B.evaluate("localStorage.getItem('fake.db')")); ok('звезда на сервере', sum(1 for m in db['messages'] if m.get('starred'))==1)
    B.screenshot(path='shots/t_star.png')
    B.fill('#chText','Здравствуйте! Да, суббота свободна'); B.click('#chSend'); B.wait_for_timeout(600)
    B.locator('.ch-msg.mine').first.dblclick(); B.wait_for_timeout(900); ok('своему сообщению звезду не поставить', B.inner_text('#chStars')=='✦ 1')
    sync(B,A); A.wait_for_timeout(6500)
    ok('А видит звезду на своём сообщении', A.locator('.ch-msg.mine.star').count()==1 and A.inner_text('#chStars')=='✦ 1', A.inner_text('#chStars') if A.is_visible('#chStars') else 'нет')
    A.locator('.ch-msg.theirs').first.dblclick(); A.wait_for_timeout(1200); ok('А дарит ответную: звёзд 2', A.inner_text('#chStars')=='✦ 2')
    A.click('#chStars'); A.wait_for_timeout(1900)
    ok('созвездие: две звезды и линия', A.is_visible('#chSky') and A.locator('#chSkyMap circle').count()==2 and A.locator('#chSkyMap path').count()==1 and '2 звезды' in A.inner_text('#chSkyN'), A.inner_text('#chSkyN'))
    A.screenshot(path='shots/t_sky.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» закрывает созвездие, чат остаётся', A.is_hidden('#chSky') and A.is_visible('#chat'))
    A.locator('.ch-msg.theirs').first.dblclick(); A.wait_for_timeout(5200); ok('повторное касание забирает звезду', A.inner_text('#chStars')=='✦ 1' and A.locator('.ch-msg.theirs.star').count()==0)
    hid=A.evaluate("(()=>{const l=document.getElementById('chLog'),m=[...l.querySelectorAll('.ch-msg')].pop();return Math.round(m.getBoundingClientRect().bottom-document.getElementById('chForm').getBoundingClientRect().top)})()")
    ok('последнее сообщение на виду', hid<=0, str(hid)); ok('чат не ползёт вбок', side(A)==0)
    # ---- реакции ----
    def hold(pg,loc,ms=600):
        bx=loc.bounding_box(); x=bx['x']+bx['width']/2; y=bx['y']+bx['height']/2
        pg.mouse.move(x,y); pg.mouse.down(); pg.wait_for_timeout(ms); pg.mouse.up(); pg.wait_for_timeout(250)
    th=A.locator('.ch-msg.theirs').first
    hold(A,th,200); ok('короткое нажатие меню не открывает', A.is_hidden('#chReact'))
    hold(A,th); ok('долгое нажатие открывает шесть реакций и «Копировать»', A.is_visible('#chReact') and A.locator('#chReactRow .rx').count()==7, str(A.locator('#chReactRow .rx').count())+' '+str(A.is_visible('#chReact')))
    rb=A.evaluate("(()=>{const r=document.getElementById('chReactRow').getBoundingClientRect();return [Math.round(r.left),Math.round(innerWidth-r.right),Math.round(r.top)]})()")
    A.wait_for_timeout(400)
    cp=A.evaluate("Math.round(innerWidth-document.querySelector('#chReactRow .rx.copy').getBoundingClientRect().right)")
    ok('меню целиком на экране', rb[0]>=8 and rb[1]>=8 and rb[2]>=60 and cp>=12, str(rb)+' '+str(cp)); A.screenshot(path='shots/r_menu.png')
    A.click('#chReactRow .rx >> nth=0'); A.wait_for_timeout(1200)
    ok('реакция на сообщении и в счётчике', A.is_hidden('#chReact') and A.inner_text('.ch-msg.theirs .ch-star')=='❤️' and A.locator('.ch-msg.theirs.star').count()==1 and A.inner_text('#chStars')=='✦ 2', A.inner_text('#chStars'))
    db=json.loads(A.evaluate("localStorage.getItem('fake.db')")); mm=[m for m in db['messages'] if m.get('react')]; ok('реакция на сервере, звезда заменена', len(mm)==1 and mm[0]['react']=='❤️' and not mm[0].get('starred'))
    A.wait_for_timeout(4500); ok('опрос реакцию не стирает', A.inner_text('.ch-msg.theirs .ch-star')=='❤️' and A.inner_text('#chStars')=='✦ 2')
    A.click('#chStars'); A.wait_for_timeout(500); lg=A.inner_text('#chSkyLegend'); fills=A.evaluate("[...document.querySelectorAll('#chSkyMap circle')].map(c=>c.style.fill)")
    ok('созвездие: звёзды разного цвета и подписи', '✦ 1' in lg and '❤️ 1' in lg and len(set(fills))==2, lg+' '+str(fills)); A.screenshot(path='shots/r_sky.png'); A.click('#chSkyClose')
    hold(A,th); ok('выбранная реакция подсвечена', A.locator('#chReactRow .rx.on').count()==1); A.click('#chReactRow .rx >> nth=4'); A.wait_for_timeout(1200)
    ok('реакцию можно сменить', A.inner_text('.ch-msg.theirs .ch-star')=='🔥' and A.inner_text('#chStars')=='✦ 2')
    sync(A,B); B.wait_for_timeout(6500); ok('Б видит реакцию на своём сообщении', B.locator('.ch-msg.mine.star .ch-star').first.inner_text()=='🔥', B.inner_text('#chStars'))
    hold(B,B.locator('.ch-msg.mine').first); ok('на своём сообщении меню не открывается', B.is_hidden('#chReact'))
    hold(A,th); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» закрывает меню, чат остаётся', A.is_hidden('#chReact') and A.is_visible('#chat'))
    hold(A,th); A.click('#chReactRow .rx >> nth=4'); A.wait_for_timeout(900); ok('тот же знак снимает реакцию', A.locator('.ch-msg.theirs.star').count()==0 and A.inner_text('#chStars')=='✦ 1')
    th.dblclick(); A.wait_for_timeout(1200); ok('двойное касание по-прежнему дарит золотую звезду', A.inner_text('.ch-msg.theirs .ch-star')=='✦' and A.inner_text('#chStars')=='✦ 2')
    th.dblclick(); A.wait_for_timeout(5200)
    # база без реакций: остаются звёзды
    A.evaluate("localStorage.setItem('fake.noreact','1')"); A.click('#chBack'); A.wait_for_timeout(300); A.click('.pe-row'); A.wait_for_timeout(900)
    hold(A,A.locator('.ch-msg.theirs').first); ok('без колонки реакций меню нет', A.is_hidden('#chReact'))
    A.locator('.ch-msg.theirs').first.dblclick(); A.wait_for_timeout(1200); ok('без колонки реакций звёзды работают', A.inner_text('#chStars')=='✦ 2')
    A.locator('.ch-msg.theirs').first.dblclick(); A.wait_for_timeout(5200); A.evaluate("localStorage.removeItem('fake.noreact')")
    # база без звёзд: чат работает как раньше
    A.evaluate("localStorage.setItem('fake.nostar','1')"); A.click('#chBack'); A.wait_for_timeout(300); A.click('.pe-row'); A.wait_for_timeout(900)
    A.locator('.ch-msg.theirs').first.dblclick(); A.wait_for_timeout(700)
    ok('без колонки звёзд: тихо выключено', A.is_hidden('#chStars') and A.locator('.ch-msg.star').count()==0 and A.locator('.ch-fly').count()==0)
    A.fill('#chText','проверка'); A.click('#chSend'); A.wait_for_timeout(700); ok('без колонки звёзд: сообщения идут', A.locator('.ch-msg.mine').count()==3 and A.locator('.ch-msg.failed').count()==0)
    # ---- помощник: волна ----
    D=user(390,844,U+'?demo',False)
    D.click('#openAssistant'); D.wait_for_timeout(300); ok('волна спрятана в тишине', D.evaluate("getComputedStyle(document.getElementById('aWave')).opacity")=='0' and D.get_attribute('html','data-voice') is None)
    D.evaluate("()=>{const s=window.speechSynthesis,old=s.speak;s.speak=(u)=>{setTimeout(()=>{u.onstart&&u.onstart()},30);setTimeout(()=>{u.onend&&u.onend()},700)}}")
    D.evaluate("()=>{window.__next={text:'сколько стоит приложение',hold:900}}"); D.click('#micBtn'); D.wait_for_timeout(350)
    ok('волна, пока слушает', D.get_attribute('html','data-voice')=='listen'); D.screenshot(path='shots/t_wave.png')
    seen=set()
    for _ in range(40):
        seen.add(D.get_attribute('html','data-voice')); D.wait_for_timeout(100)
    ok('волна, пока говорит, и гаснет после', 'speak' in seen and D.get_attribute('html','data-voice') is None, str(seen))
    # ---- предложения: влёт ----
    D.click('#aClose') if D.is_visible('#aClose') else D.evaluate("window.APP_NAV.back()"); D.wait_for_timeout(300)
    D.evaluate("()=>{window.__next={text:'У меня течёт кран на кухне, нужно сегодня',hold:150}}"); D.click('#dockMic'); D.wait_for_timeout(600); D.evaluate("()=>{window.__next={text:''}}"); D.wait_for_timeout(900)
    for _ in range(6):
        m=D.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
        if D.locator('.offer').count() or D.is_visible('#flow'): break
        D.fill('#q','да' if 'Сохранить?' in m else ('сегодня' if 'Когда нужно' in m else 'пропустить')); D.press('#q','Enter'); D.wait_for_timeout(500)
    D.evaluate("window.APP_DEALS.openList()"); D.wait_for_timeout(400); print('карточек:', D.locator('.d-card').count())
    D.click('.d-card .d-act'); 
    for _ in range(40):
        if D.locator('.offer').count(): break
        D.wait_for_timeout(250)
    D.wait_for_timeout(120); D.screenshot(path='shots/t_offers_fly.png')
    ok('помощник под окном не просвечивает', D.evaluate("getComputedStyle(document.getElementById('assistant')).visibility")=='hidden' or D.is_hidden('#assistant'))
    n=D.locator('.offer').count(); cls=D.evaluate("[...document.querySelectorAll('.offer')].map(x=>x.className)")
    ok('предложения подлетают с разных сторон', n>=2 and 'fly-mid' in cls[0] and 'best' in cls[0] and 'fly-l' in cls[1] and (n<3 or 'fly-r' in cls[2]), str(cls))
    D.wait_for_timeout(1300)
    op=D.evaluate("[...document.querySelectorAll('.offer')].map(x=>getComputedStyle(x).opacity+'|'+getComputedStyle(x).transform)")
    ok('после влёта карточки на месте', all(x in ('1|none','1|matrix(1, 0, 0, 1, 0, 0)') for x in op), str(op))
    box=D.evaluate("(()=>{const b=document.querySelector('.offer.best').getBoundingClientRect(),t=document.querySelector('.offer.best button').getBoundingClientRect();return [Math.round(b.width),Math.round(t.height)]})()")
    ok('лучший: кнопка видна, не ползёт вбок', box[1]>=44 and side(D)==0, str(box)); D.screenshot(path='shots/t_offers.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
