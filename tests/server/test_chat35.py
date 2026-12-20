from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8794','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8794/index.html'; bad=0; errs=[]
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
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
        return pg
    def act(pg,sel,label):
        hold(pg,sel); pg.click('#chAct .ch-act-i:has-text("%s")'%label); pg.wait_for_timeout(500)
    A=user(); B=user(); C=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,C); page(C,'Батыр','batyr_k'); sync(C,A)
    write(A,'ayka','Первое'); write(A,'batyr','Привет, Батыр'); people(A); A.click('.pe-item .pe-row:has-text("Айка")'); A.wait_for_timeout(500)
    A.fill('#chText','Второе'); A.click('#chSend'); A.wait_for_timeout(400)
    sync(A,B); people(B); B.click('.pe-item .pe-row'); B.wait_for_timeout(600)
    # --- ответ ---
    act(B,'#chLog .ch-msg.theirs >> nth=0','Ответить')
    ok('полоска ответа над полем', B.is_visible('#chReply') and 'Первое' in B.inner_text('#chReply') and 'Мерет' in B.inner_text('#chReply'), B.inner_text('#chReply') if B.is_visible('#chReply') else '')
    B.fill('#chText','Отвечаю на первое'); B.click('#chSend'); B.wait_for_timeout(600)
    ok('после отправки полоска убрана, в сообщении цитата', not B.is_visible('#chReply') and B.locator('#chLog .ch-msg.mine .ch-quote').count()==1 and 'Первое' in B.inner_text('#chLog .ch-msg.mine .ch-quote'))
    m=[x for x in db(B)['messages'] if x['text']=='Отвечаю на первое'][0]; ok('в базе ответ ссылается на исходное', m['reply']==[x for x in db(B)['messages'] if x['text']=='Первое'][0]['id'], m)
    sync(B,A); A.click('#chBack'); A.wait_for_timeout(300); A.click('.pe-item .pe-row:has-text("Айка")'); A.wait_for_timeout(700)
    ok('собеседник видит цитату «Вы: Первое»', 'Вы' in A.inner_text('#chLog .ch-msg.theirs .ch-quote') and 'Первое' in A.inner_text('#chLog .ch-msg.theirs .ch-quote'))
    act(B,'#chLog .ch-msg.theirs >> nth=0','Ответить'); B.click('#chReply button'); B.wait_for_timeout(200); ok('крестик отменяет ответ', not B.is_visible('#chReply'))
    # --- закрепление ---
    act(A,'#chLog .ch-msg.theirs >> nth=0','Закрепить у себя')
    ok('закреплено: полоска под шапкой', A.is_visible('#chPins') and 'Отвечаю на первое' in A.inner_text('#chPins'), A.inner_text('#chPins') if A.is_visible('#chPins') else '')
    A.screenshot(path='shots/chat35.png')
    sync(A,B); B.click('#chBack'); B.wait_for_timeout(300); B.click('.pe-item .pe-row'); B.wait_for_timeout(700)
    ok('закрепление личное: у собеседника полоски нет', not B.is_visible('#chPins'))
    hold(A,'#chLog .ch-msg.theirs >> nth=0'); ok('в меню закреплённого «Открепить»', 'Открепить' in A.inner_text('#chAct')); A.click('#chAct .ch-act-i:has-text("Открепить")'); A.wait_for_timeout(600)
    ok('откреплено', not A.is_visible('#chPins') and len(db(A).get('msg_pins',[]))==0)
    # --- пересылка ---
    act(A,'#chLog .ch-msg.theirs >> nth=0','Переслать')
    ok('окно «Переслать» со списком чатов', A.is_visible('#chFwd') and 'Батыр' in A.inner_text('#chFwd') and 'Айка' in A.inner_text('#chFwd'), A.inner_text('#chFwd')[:200])
    A.click('#chFwd .ch-fwd-row:has-text("Батыр")'); A.wait_for_timeout(800)
    f=[x for x in db(A)['messages'] if x['text']=='Отвечаю на первое' and x.get('fwd')]
    ok('пересланное записано в чат с Батыром с пометкой «от Айки»', len(f)==1 and f[0]['fwd']=='Айка' and not A.is_visible('#chFwd'), f)
    A.click('#chBack'); A.wait_for_timeout(300); A.click('.pe-item .pe-row:has-text("Батыр")'); A.wait_for_timeout(700)
    ok('в чате с Батыром видно «Переслано от: Айка»', 'Переслано от: Айка' in A.inner_text('#chLog'))
    # --- без файла 35 ---
    A.evaluate("localStorage.setItem('fake.nochat35','1')")
    act(A,'#chLog .ch-msg.mine >> nth=0','Ответить'); A.fill('#chText','без файла 35'); A.click('#chSend'); A.wait_for_timeout(900)
    ok('без файла 35 сообщение уходит обычным', any(x['text']=='без файла 35' for x in db(A)['messages']) and 'Не отправлено' not in A.inner_text('#chLog'))
    act(A,'#chLog .ch-msg.mine >> nth=0','Закрепить у себя'); ok('без файла 35: подсказка про файл', 'файл 35' in A.inner_text('#toast'), A.inner_text('#toast'))
    print('ошибки страницы:',errs); bad+=len(errs)
    b.close()
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'BAD %d'%bad)
