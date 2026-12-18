from playwright.sync_api import sync_playwright
import re, subprocess, time, json
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8772','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8772/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq','fake.files'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def page(pg,name,handle):
    pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle)
    pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(200)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def lastgap(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#chLog .ch-msg')].pop();return Math.round(m.getBoundingClientRect().bottom-document.getElementById('chForm').getBoundingClientRect().top)})()")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    def user(w,h):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,permissions=['microphone'])
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto(U); pg.wait_for_timeout(400); return pg
    A=user(390,844); B=user(390,844)
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айлар','aylar_photo'); sync(B,A)
    A.evaluate("document.getElementById('dockPeople').click()"); A.wait_for_timeout(300); A.fill('#peQ','aylar'); A.wait_for_timeout(700); A.click('.pe-row'); A.wait_for_timeout(400); A.click('#pfRail [data-act=write]'); A.wait_for_timeout(500)
    ok('пустое поле: кнопка-микрофон и кнопка фото', 'mic' in A.get_attribute('#chSend','class') and A.is_visible('#chPic') and A.is_enabled('#chSend') and 'Записать' in A.get_attribute('#chSend','aria-label'))
    A.fill('#chText','Привет'); ok('с текстом кнопка становится стрелкой', 'mic' not in (A.get_attribute('#chSend','class') or '') and A.get_attribute('#chSend','aria-label')=='Отправить')
    A.click('#chSend'); A.wait_for_timeout(500); ok('текст уходит как раньше', A.locator('.ch-msg.mine').count()==1 and 'mic' in A.get_attribute('#chSend','class'))
    # ---- фото ----
    A.click('#chPic'); A.wait_for_timeout(200)
    with A.expect_file_chooser() as fc: A.click('#chAtt [data-a=gallery]')
    fc.value.set_files('shots/src.jpg'); A.wait_for_timeout(1500)
    db=json.loads(A.evaluate("localStorage.getItem('fake.db')")); files=json.loads(A.evaluate("localStorage.getItem('fake.files')") or '{}')
    pm=[m for m in db['messages'] if m.get('kind')=='photo']
    ok('фото на сервере, уменьшено до 1280', len(pm)==1 and '_1280x853.jpg' in pm[0]['file'] and pm[0]['text']=='📷 Фото', str(pm[:1]))
    key='chat-files:'+pm[0]['file'] if pm else ''; ok('файл лёг в папку чата, меньше 2 МБ, jpeg', key in files and files[key][0]<2097152 and files[key][1]=='image/jpeg', str(files.get(key)))
    box=A.evaluate("(()=>{const p=document.querySelector('.ch-msg.pic .ch-photo').getBoundingClientRect();return [Math.round(p.width),Math.round(p.height)]})()")
    ok('А: фото в пузыре, пропорции верные', A.locator('.ch-msg.pic.mine .ch-photo.ready').count()==1 and abs(box[0]/box[1]-1.5)<0.05 and A.locator('.ch-msg.pending').count()==0, str(box))
    ok('последнее сообщение на виду', lastgap(A)<=0, str(lastgap(A))); ok('чат не ползёт вбок', side(A)==0)
    A.click('.ch-photo'); A.wait_for_timeout(300); ok('касание открывает фото во весь экран', A.is_visible('#chView') and A.get_attribute('#chViewImg','src').startswith('blob:'))
    A.screenshot(path='shots/m_view.png'); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» закрывает фото, чат остаётся', A.is_hidden('#chView') and A.is_visible('#chat'))
    # ---- голосовое ----
    A.click('#chSend'); A.wait_for_timeout(700)
    ok('запись идёт: полоса, таймер, поле спрятано', A.is_visible('#chRec') and A.is_hidden('#chText') and A.is_hidden('#chPic') and A.is_hidden('#chEbtn') and 'Отправить голосовое' in A.get_attribute('#chSend','aria-label'))
    A.wait_for_timeout(2600); t=A.inner_text('#chRecTime'); ok('таймер считает', t in ('0:03','0:04'), t); A.screenshot(path='shots/m_rec.png')
    A.click('#chRecCancel'); A.wait_for_timeout(500); ok('отмена: ничего не ушло, поле вернулось', A.is_hidden('#chRec') and A.is_visible('#chText') and A.locator('.ch-msg').count()==2 and A.evaluate("navigator.mediaDevices?true:false"))
    A.click('#chSend'); A.wait_for_timeout(300); A.click('#chSend') if A.is_visible('#chRec') else None; A.wait_for_timeout(700)
    ok('запись короче секунды не уходит', A.locator('.ch-msg').count()==2, A.inner_text('#toast') if A.is_visible('#toast') else '')
    A.wait_for_timeout(600); A.click('#chSend'); A.wait_for_timeout(2400); A.click('#chSend'); A.wait_for_timeout(1500)
    db=json.loads(A.evaluate("localStorage.getItem('fake.db')")); vm=[m for m in db['messages'] if m.get('kind')=='voice']; files=json.loads(A.evaluate("localStorage.getItem('fake.files')"))
    ok('голосовое на сервере с длиной', len(vm)==1 and vm[0]['dur'] in (2,3) and vm[0]['file'].endswith('.webm'), str(vm[:1]))
    ok('файл записи не пустой, тип без кодека', vm and files['chat-files:'+vm[0]['file']][0]>500 and files['chat-files:'+vm[0]['file']][1]=='audio/webm', str(files.get('chat-files:'+vm[0]['file']) if vm else ''))
    ok('А: пузырь с кнопкой и длиной', A.locator('.ch-msg.voice.mine .ch-v-play').count()==1 and A.inner_text('.ch-msg.voice .ch-v-time') in ('0:02','0:03') and A.locator('.ch-msg.pending').count()==0)
    A.click('.ch-v-play'); A.wait_for_timeout(900); st=A.evaluate("document.querySelector('.ch-v').classList.contains('on')"); A.wait_for_timeout(2800)
    ok('запись проигрывается и сама останавливается', st and not A.evaluate("document.querySelector('.ch-v').classList.contains('on')"))
    ok('последнее сообщение на виду после голосового', lastgap(A)<=0); A.screenshot(path='shots/m_chat.png')
    # ---- получатель ----
    sync(A,B); B.reload(); B.wait_for_timeout(600); B.evaluate("document.getElementById('dockPeople').click()"); B.wait_for_timeout(600)
    ok('в списке чатов подпись голосового', '🎤 Голосовое сообщение' in B.inner_text('.pe-row'), B.inner_text('.pe-row'))
    B.click('.pe-row'); B.wait_for_timeout(1200)
    ok('Б видит фото и голосовое', B.locator('.ch-msg.pic.theirs .ch-photo.ready').count()==1 and B.locator('.ch-msg.voice.theirs').count()==1 and B.locator('.ch-photo.lost').count()==0)
    ok('у Б последнее на виду, вбок не ползёт', lastgap(B)<=0 and side(B)==0); B.screenshot(path='shots/m_recv.png')
    n=B.evaluate("caches.open('sam-chat-files').then(c=>c.keys()).then(k=>k.length)"); ok('фото легло в память устройства', n==1, str(n))
    B.click('.ch-v-play'); B.wait_for_timeout(700); n=B.evaluate("caches.open('sam-chat-files').then(c=>c.keys()).then(k=>k.length)"); ok('после прослушивания запись тоже в памяти', n==2, str(n)); B.wait_for_timeout(1500)
    B.evaluate("localStorage.setItem('fake.files','{}')"); B.click('#chBack'); B.wait_for_timeout(300); B.reload(); B.wait_for_timeout(500); B.evaluate("document.getElementById('dockPeople').click()"); B.wait_for_timeout(500); B.click('.pe-row'); B.wait_for_timeout(1200)
    ok('повторно фото берётся из памяти, сервер не нужен', B.locator('.ch-photo.ready').count()==1 and B.locator('.ch-photo.lost').count()==0)
    sync(A,B)
    B.locator('.ch-photo').dblclick(); B.wait_for_timeout(1200); ok('двойное касание по фото дарит звезду, а не открывает', B.is_hidden('#chView') and B.inner_text('#chStars')=='✦ 1')
    B.locator('.ch-photo').click(); B.wait_for_timeout(600); ok('одно касание по чужому фото открывает его', B.is_visible('#chView')); B.click('#chViewClose')
    # ---- запись и уход из чата ----
    B.click('#chSend'); B.wait_for_timeout(600); B.click('#chBack'); B.wait_for_timeout(500); B.click('.pe-row'); B.wait_for_timeout(700)
    ok('уход из чата обрывает запись', B.is_hidden('#chRec') and B.is_visible('#chText') and B.locator('.ch-msg.mine').count()==0)
    # ---- нет связи: повтор ----
    B.evaluate("localStorage.setItem('fake.offline','1')")
    B.click('#chPic'); B.wait_for_timeout(200)
    with B.expect_file_chooser() as fc: B.click('#chAtt [data-a=gallery]')
    fc.value.set_files('shots/src.jpg'); B.wait_for_timeout(1500); ok('без связи: фото помечено «не отправлено»', B.locator('.ch-msg.pic.failed .ch-again').count()==1)
    B.evaluate("localStorage.removeItem('fake.offline')"); B.click('.ch-again'); B.wait_for_timeout(1500)
    ok('повтор отправляет то же фото', B.locator('.ch-msg.pic.mine').count()==1 and B.locator('.ch-msg.failed').count()==0 and len([m for m in json.loads(B.evaluate("localStorage.getItem('fake.db')"))['messages'] if m.get('kind')=='photo'])==2)
    # ---- база без обновления ----
    B.evaluate("localStorage.setItem('fake.nomedia','1')")
    B.click('#chPic'); B.wait_for_timeout(200)
    with B.expect_file_chooser() as fc: B.click('#chAtt [data-a=gallery]')
    fc.value.set_files('shots/src.jpg'); B.wait_for_timeout(700)
    ok('без обновления базы: понятная строка, пузырь убран', 'после обновления базы' in B.inner_text('#chNote') and B.locator('.ch-msg.pic.mine').count()==1 and B.locator('.ch-msg.failed').count()==0, B.inner_text('#chNote'))
    B.fill('#chText','а текст идёт'); B.click('#chSend'); B.wait_for_timeout(600); ok('без обновления базы текст идёт', B.locator('.ch-msg.mine').count()==2 and B.locator('.ch-msg.failed').count()==0)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
