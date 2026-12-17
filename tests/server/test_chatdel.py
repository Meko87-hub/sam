from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8791','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8791/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def page(pg,name,handle):
    pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('.pf-main'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(200)
def write(pg,handle,text):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(700); pg.click('.pe-row'); pg.wait_for_timeout(300)
    pg.click('#pfRail [data-act=write]'); pg.wait_for_timeout(500); pg.fill('#chText',text); pg.click('#chSend'); pg.wait_for_timeout(400); pg.click('#chBack'); pg.wait_for_timeout(300)
def people(pg):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(700)
def names(pg): return pg.locator('.pe-item .pe-mid strong').all_inner_texts()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    A=user(); B=user(); C=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,C); page(C,'Нурлы','nurly'); sync(C,A)
    write(A,'ayka','Салам, Айка!'); write(A,'nurly','Привет, Нурлы')
    people(A); ok('у А два чата', len(names(A))==2, names(A))
    # удержание
    r=A.locator('.pe-item .pe-row').nth(0).bounding_box(); x,y=r['x']+r['width']/2,r['y']+r['height']/2
    A.mouse.move(x,y); A.mouse.down(); A.wait_for_timeout(300); ok('во время удержания окно ещё не открыто', A.is_hidden('#peAsk')); A.wait_for_timeout(450); A.mouse.up(); A.wait_for_timeout(200)
    ok('удержание: спрашивает про этот чат', A.is_visible('#peAsk') and '«Нурлы»' in A.inner_text('#peAskTitle') and 'только у вас' in A.inner_text('#peAskText'), A.inner_text('#peAskTitle'))
    ok('текст не выделяется', A.evaluate("String(window.getSelection())")=='' )
    ok('чат не открылся', A.is_hidden('#chat'))
    A.screenshot(path='shots/cd_ask.png')
    A.click('#peAskNo'); A.wait_for_timeout(200); ok('«Отмена»: чат на месте', A.is_hidden('#peAsk') and len(names(A))==2)
    # свайп справа налево по второй строке
    r=A.locator('.pe-item .pe-row').nth(1).bounding_box(); y=r['y']+r['height']/2
    A.mouse.move(r['x']+r['width']-30,y); A.mouse.down(); 
    for k in range(1,8): A.mouse.move(r['x']+r['width']-30-k*20,y+1); A.wait_for_timeout(16)
    A.mouse.up(); A.wait_for_timeout(350)
    ok('свайп открывает красную кнопку', 'open' in A.get_attribute('.pe-item >> nth=1','class') and A.is_visible('.pe-item >> nth=1 >> .pe-del'))
    ok('после свайпа чат не открылся', A.is_hidden('#chat') and A.is_hidden('#peAsk'))
    A.screenshot(path='shots/cd_swipe.png')
    A.click('.pe-item >> nth=1 >> .pe-row'); A.wait_for_timeout(350); ok('касание закрывает кнопку, не открывая чат', 'open' not in A.get_attribute('.pe-item >> nth=1','class') and A.is_hidden('#chat'))
    A.mouse.move(r['x']+r['width']-30,y); A.mouse.down()
    for k in range(1,8): A.mouse.move(r['x']+r['width']-30-k*20,y+1); A.wait_for_timeout(16)
    A.mouse.up(); A.wait_for_timeout(350)
    who=names(A)[1]; A.click('.pe-item >> nth=1 >> .pe-del'); A.wait_for_timeout(200); ok('кнопка «Удалить» спрашивает', A.is_visible('#peAsk') and who in A.inner_text('#peAskTitle'))
    A.click('#peAskYes'); A.wait_for_timeout(600); ok('чат удалён из списка', names(A)==[x for x in ['Нурлы','Айка'] if x!=who], names(A))
    A.wait_for_timeout(300); people(A); ok('после обновления не вернулся', who not in names(A), names(A))
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); ok('у собеседника переписка осталась (на сервере сообщения целы)', len(d['messages'])==2 and len(d['chat_clears'])==1)
    # через три точки
    A.click('.pe-item .pe-row'); A.wait_for_timeout(500); A.click('#chMenu'); A.wait_for_timeout(150)
    ok('в меню есть «Удалить чат»', A.is_visible('#chDelete') and A.inner_text('#chDelete')=='Удалить чат')
    A.click('#chDelete'); A.wait_for_timeout(150); ok('первое нажатие переспрашивает', 'ещё раз' in A.inner_text('#chDelete') and A.is_visible('#chat')); A.screenshot(path='shots/cd_menu.png')
    A.click('#chDelete'); A.wait_for_timeout(700); ok('второе: чат закрыт, список пуст', A.is_hidden('#chat') and A.is_visible('#people') and names(A)==[], names(A))
    # собеседник пишет снова — чат возвращается только с новым
    sync(A,B); people(B); ok('у Айки чат на месте', 'Мерет' in names(B), names(B))
    B.click('.pe-item .pe-row'); B.wait_for_timeout(500); ok('у Айки старое сообщение видно', 'Салам, Айка' in B.inner_text('#chLog'))
    B.fill('#chText','Ты где пропал?'); B.click('#chSend'); B.wait_for_timeout(400); sync(B,A)
    people(A); ok('новое сообщение вернуло чат', names(A)==['Айка'], names(A))
    A.click('.pe-item .pe-row'); A.wait_for_timeout(500); log=A.inner_text('#chLog'); ok('только новое, старого нет', 'Ты где пропал' in log and 'Салам, Айка' not in log, log.replace('\n',' | '))
    A.click('#chBack'); A.wait_for_timeout(300)
    # база не обновлена
    A.evaluate("localStorage.setItem('fake.nochatdel','1')"); r=A.locator('.pe-item .pe-row').nth(0).bounding_box()
    A.mouse.move(r['x']+50,r['y']+30); A.mouse.down(); A.wait_for_timeout(750); A.mouse.up(); A.wait_for_timeout(200); A.click('#peAskYes'); A.wait_for_timeout(600)
    ok('без обновления базы: чат вернулся и объяснение', names(A)==['Айка'] and 'обновления базы' in A.inner_text('#peInfo'), A.inner_text('#peInfo'))
    A.keyboard.press('Escape')
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
