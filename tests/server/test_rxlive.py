from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8793','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8793/index.html'; bad=0; errs=[]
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
def hold(pg,sel):
    r=pg.locator(sel).bounding_box(); pg.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2); pg.mouse.down(); pg.wait_for_timeout(600); pg.mouse.up(); pg.wait_for_timeout(250)
def texts(pg): return pg.locator('#chLog .ch-msg .ch-text').all_inner_texts()
def db(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    A=user(); B=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    write(A,'ayka','Привет Айка'); sync(A,B); people(B); B.click('.pe-item .pe-row'); B.wait_for_timeout(1500)
    hold(B,'#chLog .ch-msg.theirs >> nth=0'); B.wait_for_timeout(900)
    an=B.evaluate("[...document.querySelectorAll('#chReactRow .rx-e')].map(e=>getComputedStyle(e).animationName)")
    ok('шесть живых смайликов', an==['rxBeat','rxLaugh','rxThumb','rxPray','rxFire','rxWow'], an)
    tr=B.evaluate("(()=>{const e=document.querySelector('.rx-4');const a=getComputedStyle(e).transform;return new Promise(r=>setTimeout(()=>r([a,getComputedStyle(e).transform]),230))})()")
    ok('огонь реально двигается', tr[0]!=tr[1], tr)
    ok('выделение текста выключено', B.evaluate("getComputedStyle(document.querySelector('.ch-msg')).userSelect")=='none' and B.evaluate("getComputedStyle(document.querySelector('.rx')).userSelect")=='none' and B.evaluate("String(getSelection())")=='')
    ok('меню действий под реакциями', B.locator('#chAct .ch-act-i').all_inner_texts()==['Копировать','Выбрать','Удалить'])
    B.screenshot(path='shots/rx_live.png')
    B.emulate_media(reduced_motion='reduce'); B.wait_for_timeout(200)
    ok('при «уменьшить движение» смайлики всё равно живые', B.evaluate("getComputedStyle(document.querySelector('.rx-0')).animationName")=='rxBeat')
    B.click('#chReactRow .rx >> nth=0'); B.wait_for_timeout(1000)
    ok('реакция поставлена, значок на сообщении', B.locator('.ch-msg.theirs.star .ch-star.emo').count()==1)
    ok('в поле ввода текст выделять можно', B.evaluate("getComputedStyle(document.getElementById('chText')).userSelect")!='none')
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
