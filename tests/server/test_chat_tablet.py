from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8795','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8795/index.html'; bad=0; errs=[]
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
        ctx=b.new_context(viewport={'width':756,'height':1165},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
        return pg
    def act(pg,sel,label):
        hold(pg,sel); pg.click('#chAct .ch-act-i:has-text("%s")'%label); pg.wait_for_timeout(500)
    A=user(); B=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    write(A,'ayka','Первое'); people(A); A.click('.pe-item .pe-row:has-text("Айка")'); A.wait_for_timeout(500)
    for i in range(16):
        A.fill('#chText','Сообщение %d'%i); A.click('#chSend'); A.wait_for_timeout(150)
    A.wait_for_timeout(500)
    for nth in (-1,-3,2):
        sel='#chLog .ch-msg >> nth=%d'%nth
        A.locator(sel).scroll_into_view_if_needed(); hold(A,sel)
        r=A.evaluate("(()=>{var a=document.getElementById('chAct').getBoundingClientRect(),r=document.getElementById('chReact').getBoundingClientRect();return {a:[a.left,a.top,a.right,a.bottom].map(Math.round),r:[r.left,r.top,r.width,r.height].map(Math.round),n:document.querySelectorAll('#chAct .ch-act-i').length}})()")
        ok('планшет, сообщение %d: панель действий целиком на экране, все пункты видны'%nth, r['r']==[0,0,756,1165] and r['a'][1]>=60 and r['a'][3]<=1165-70 and r['a'][0]>=0 and r['a'][2]<=756 and r['n']>=5 and A.is_visible('#chAct .ch-act-i.del'), r)
        A.screenshot(path='shots/chat_tablet%d.png'%nth); A.mouse.click(20,300); A.wait_for_timeout(300)
    print('ошибки страницы:',errs); print('ИТОГ:', 'всё ok' if not bad and not errs else 'есть ошибки')
finally:
    srv.terminate()
