from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8796','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8796/index.html'; bad=0; errs=[]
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
import struct, wave
w=wave.open('/tmp/t.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b'\x00\x10'*8000); w.close()
open('/tmp/doc.pdf','wb').write(b'%PDF-1.4\n%test\n')
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(geo=False):
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True, **({'geolocation':{'latitude':37.95,'longitude':58.38},'permissions':['geolocation']} if geo else {})); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    A=user(True); B=user(); C=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,C); page(C,'Нурлы','nurly'); sync(C,A)
    write(A,'nurly','Салам'); write(A,'ayka','Привет'); people(A); A.click('.pe-item .pe-row >> text=Айка'); A.wait_for_timeout(600)
    A.click('#chPic'); A.wait_for_timeout(300)
    items=A.locator('#chAtt button').all_inner_texts()
    ok('скрепка: 7 пунктов как в Telegram', items==['Галерея','Камера','Файл','Геопозиция','Контакт','Музыка','Список'], items)
    A.screenshot(path='shots/at_panel.png')
    for k in range(40): A.evaluate("0")
    hh=A.evaluate("(()=>{const log=document.getElementById('chLog');for(let i=0;i<60;i++){const d=document.createElement('div');d.className='ch-msg mine';d.textContent='длинная переписка '+i;log.appendChild(d);}return document.getElementById('chAtt').getBoundingClientRect().height})()")
    ok('панель скрепки не сплющивается при длинной переписке', hh>=80, hh)
    if A.is_hidden('#chAtt'): A.click('#chPic'); A.wait_for_timeout(400)
    vis=A.evaluate("(()=>{const W=innerWidth;return [...document.querySelectorAll('#chAtt button')].filter(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=W&&r.width>40}).length})()")
    ok('все 7 действий скрепки видны без прокрутки', vis==7, vis); A.screenshot(path='shots/att_grid.png')
    A.click('#chAtt [data-a=gallery]'); ok('выбор пункта закрывает панель', A.is_hidden('#chAtt'))
    A.set_input_files('#chDoc','/tmp/doc.pdf'); A.wait_for_timeout(700)
    ok('файл: пузырь с именем и PDF', A.locator('.ch-msg.att-file').count()==1 and 'doc.pdf' in A.inner_text('.att-file') and A.inner_text('.att-file .ch-fext')=='PDF')
    A.set_input_files('#chMusic','/tmp/t.wav'); A.wait_for_timeout(700)
    ok('музыка: пузырь с названием', A.locator('.ch-msg.att-audio').count()==1 and 't' in A.inner_text('.att-audio strong'))
    A.click('.att-audio .ch-mplay'); A.wait_for_timeout(700); ok('музыка играет', 'on' in A.get_attribute('.att-audio .ch-music','class'))
    A.click('.att-audio .ch-mplay'); A.wait_for_timeout(200)
    A.click('#chPic'); A.click('#chAtt [data-a=geo]'); A.wait_for_timeout(900)
    ok('геопозиция по GPS', A.locator('.ch-msg.att-geo').count()==1 and '37.95000, 58.38000' in A.inner_text('.att-geo') and A.get_attribute('.att-geo a','href').startswith('geo:37.95,58.38'))
    A.click('#chPic'); A.click('#chAtt [data-a=contact]'); A.wait_for_timeout(300)
    ok('контакт: в списке Нурлы, нет самой Айки', A.is_visible('#chContacts') and 'Нурлы' in A.inner_text('#chCList') and 'Айка' not in A.inner_text('#chCList'))
    A.click('#chCList .ch-crow'); A.wait_for_timeout(700); ok('контакт отправлен', A.locator('.ch-msg.att-contact').count()==1 and '@nurly' in A.inner_text('.att-contact'))
    A.click('#chPic'); A.click('#chAtt [data-a=list]'); A.wait_for_timeout(300)
    A.fill('#chListTitle','К празднику'); A.fill('#chLItems .ch-lrow:nth-child(1) input','Торт'); A.fill('#chLItems .ch-lrow:nth-child(2) input','Цветы'); A.click('#chLAdd'); A.fill('#chLItems .ch-lrow:nth-child(3) input','Шары')
    A.screenshot(path='shots/at_listnew.png'); A.click('#chLSend'); A.wait_for_timeout(700)
    ok('список отправлен: 3 пункта', A.locator('.att-list .ch-litem').count()==3 and '0 из 3' in A.inner_text('.att-list'))
    A.screenshot(path='shots/at_chat.png')
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); kinds=[m['kind'] for m in d['messages'] if m['kind']!='text']
    ok('на сервере все виды', sorted(kinds)==sorted(['file','audio','geo','contact','list']), kinds)
    sync(A,B); people(B); B.click('.pe-item .pe-row'); B.wait_for_timeout(800)
    ok('у Айки все вложения видны', all(B.locator('.ch-msg.att-'+k).count()==1 for k in ['file','audio','geo','contact','list']))
    B.click('.att-list .ch-litem >> nth=1'); B.wait_for_timeout(500); ok('Айка отметила «Цветы»', '1 из 3' in B.inner_text('.att-list') and 'done' in B.get_attribute('.att-list .ch-litem >> nth=1','class'))
    sync(B,A); A.wait_for_timeout(10500); ok('у Мерета отметка появилась сама', '1 из 3' in A.inner_text('.att-list'), A.inner_text('.att-list'))
    B.click('.att-contact .ch-copen'); B.wait_for_timeout(800); ok('контакт открывает страницу', B.is_visible('#me') and B.inner_text('#pfName')=='Нурлы')
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
