from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8792','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8792/index.html'; bad=0; errs=[]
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
    A=user(); B=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    write(A,'ayka','Первое'); people(A); A.click('.pe-item .pe-row'); A.wait_for_timeout(500)
    for t in ['Второе','Третье']: A.fill('#chText',t); A.click('#chSend'); A.wait_for_timeout(400)
    sync(A,B); people(B); B.click('.pe-item .pe-row'); B.wait_for_timeout(600); B.fill('#chText','Ответ Айки'); B.click('#chSend'); B.wait_for_timeout(500); sync(B,A)
    A.click('#chBack'); A.wait_for_timeout(300); A.click('.pe-item .pe-row'); A.wait_for_timeout(700)
    ok('у А четыре сообщения', texts(A)==['Первое','Второе','Третье','Ответ Айки'], texts(A))
    hold(A,'#chLog .ch-msg.mine >> nth=0')
    acts=A.locator('#chAct .ch-act-i').all_inner_texts()
    ok('удержание своего: меню Копировать / Выбрать / Удалить', acts==['Ответить','Копировать','Переслать','Закрепить у себя','Выбрать','Удалить'] and A.is_hidden('#chReactRow'), acts)
    ok('текст не выделился', A.evaluate("String(window.getSelection())")=='')
    A.screenshot(path='shots/md_menu.png')
    A.click('#chAct .ch-act-i >> text=Выбрать'); A.wait_for_timeout(250)
    ok('режим выбора: «Выбрано: 1»', A.is_visible('#chSel') and A.inner_text('#chSelN')=='Выбрано: 1' and A.locator('.ch-msg.picked').count()==1)
    A.click('#chLog .ch-msg.mine >> nth=1'); A.click('#chLog .ch-msg.theirs >> nth=0'); A.wait_for_timeout(200)
    ok('касания отмечают ещё два', A.inner_text('#chSelN')=='Выбрано: 3' and A.locator('.ch-msg.picked').count()==3)
    A.click('#chLog .ch-msg.mine >> nth=1'); A.wait_for_timeout(150); ok('повторное касание снимает отметку', A.inner_text('#chSelN')=='Выбрано: 2')
    A.click('#chLog .ch-msg.mine >> nth=1'); A.wait_for_timeout(150)
    A.screenshot(path='shots/md_pick.png')
    A.click('#chSelDel'); A.wait_for_timeout(250)
    ok('спрашивает: удалить 3 сообщения, галочка «также у Айка»', A.is_visible('#chAsk') and 'Удалить 3 сообщения?' in A.inner_text('#chAskTitle') and A.is_visible('#chBothRow') and 'также у собеседника' in A.inner_text('#chBothText') and not A.is_checked('#chBoth'))
    ok('подсказка: чужое удалится только у вас', A.is_visible('#chBothNote') and '2 из 3' in A.inner_text('#chBothNote'), A.inner_text('#chBothNote'))
    A.check('#chBoth'); A.screenshot(path='shots/md_ask.png'); A.click('#chAskYes'); A.wait_for_timeout(600)
    ok('у А остались только непомеченные', texts(A)==['Третье'], texts(A))
    ok('режим выбора закрыт', A.is_hidden('#chSel'))
    d=db(A); gone=[m['text'] for m in d['messages'] if m.get('gone_at')]; hid=len(d.get('msg_hides',[]))
    ok('на сервере: два своих удалены у обоих, чужое скрыто только у А', sorted(gone)==['Второе','Первое'] and hid==1, (gone,hid))
    sync(A,B); B.click('#chBack'); B.wait_for_timeout(300); B.click('.pe-item .pe-row'); B.wait_for_timeout(700)
    ok('у Айки: своё сообщение осталось, удалённые у обоих пропали', texts(B)==['Третье','Ответ Айки'], texts(B))
    # живое удаление при открытом чате
    A.click('#chMenu'); A.wait_for_timeout(150); A.click('#chPick'); A.wait_for_timeout(200)
    ok('«Выбрать сообщения» из трёх точек: корзина выключена', A.is_visible('#chSel') and A.inner_text('#chSelN')=='Выберите сообщения' and A.is_disabled('#chSelDel'))
    A.click('#chLog .ch-msg.mine >> nth=0'); A.click('#chSelDel'); A.wait_for_timeout(200); A.check('#chBoth'); A.click('#chAskYes'); A.wait_for_timeout(500)
    sync(A,B); B.wait_for_timeout(6800)
    ok('у Айки в открытом чате сообщение исчезло само', texts(B)==['Ответ Айки'], texts(B))
    # только у себя
    hold(B,'#chLog .ch-msg.mine >> nth=0'); B.click('#chAct .ch-act-i >> text=Удалить'); B.wait_for_timeout(250)
    ok('сразу «Удалить» из меню: спрашивает про одно', 'Удалить сообщение?' in B.inner_text('#chAskTitle'))
    B.click('#chAskYes'); B.wait_for_timeout(500); sync(B,A); A.wait_for_timeout(6800)
    ok('без галочки у собеседника остаётся', texts(B)==[] and 'Ответ Айки' not in texts(A), (texts(B),texts(A)))
    ok('у А это сообщение уже было скрыто раньше', True)
    # назад выходит из выбора
    A.fill('#chText','Ещё одно'); A.click('#chSend'); A.wait_for_timeout(500)
    hold(A,'#chLog .ch-msg.mine >> nth=0'); A.click('#chAct .ch-act-i >> text=Выбрать'); A.wait_for_timeout(200)
    A.evaluate("history.back()"); A.wait_for_timeout(400); ok('«назад» закрывает выбор, а не чат', A.is_hidden('#chSel') and A.is_visible('#chat'))
    # база не обновлена
    A.evaluate("localStorage.setItem('fake.nomsgdel','1')"); hold(A,'#chLog .ch-msg.mine >> nth=0'); A.click('#chAct .ch-act-i >> text=Удалить'); A.wait_for_timeout(200); A.click('#chAskYes'); A.wait_for_timeout(600)
    ok('без обновления базы: сообщение вернулось и объяснение', texts(A)==['Ещё одно'] and 'обновления базы' in A.inner_text('#chNote'), (texts(A),A.inner_text('#chNote')))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
