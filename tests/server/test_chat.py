from playwright.sync_api import sync_playwright
import re, subprocess, time, json
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
FAKE=open('scripts/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8768','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8768/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def fillpage(pg,name,handle,city):
    pg.click('#meBtn'); pg.wait_for_timeout(200); pg.click('.pf-main'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity',city); pg.fill('#meHandle',handle); pg.wait_for_timeout(2000)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w,h):
        ctx=b.new_context(viewport={'width':w,'height':h}); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto(U); pg.wait_for_timeout(400); return pg
    A=user(390,844); B=user(756,1210)
    # без страницы чат закрыт
    A.click('#dockPeople'); A.wait_for_timeout(300); ok('без страницы: приглашение', A.is_visible('#peGate') and A.is_disabled('#peQ'))
    A.click('#peGateBtn'); A.wait_for_timeout(200); ok('кнопка ведёт в настройку', A.is_visible('#meEdit'))
    A.fill('#meHandle','@Ме ret!'); ok('имя очищается', A.input_value('#meHandle')=='ret'); A.wait_for_timeout(200); ok('короткое имя', 'четырёх' in A.inner_text('#meHandleNote'))
    A.fill('#meName','Мерет'); A.fill('#meCity','Ашхабад'); A.fill('#meHandle','meret'); A.wait_for_timeout(2200)
    ok('А: страница на сервере', 'найти как @meret' in A.inner_text('#meHandleNote') and len(json.loads(A.evaluate("localStorage.getItem('fake.db')"))['people'])==1, A.inner_text('#meHandleNote'))
    sync(A,B)
    B.click('#meBtn'); B.wait_for_timeout(200); B.click('.pf-main'); B.fill('#meName','Айлар'); B.fill('#meHandle','meret'); B.wait_for_timeout(900)
    ok('Б: занятое имя', 'занято' in B.inner_text('#meHandleNote'), B.inner_text('#meHandleNote'))
    B.fill('#meHandle','aylar_photo'); B.wait_for_timeout(2200); ok('Б: страница на сервере', len(json.loads(B.evaluate("localStorage.getItem('fake.db')"))['people'])==2)
    sync(B,A)
    # А ищет Б и пишет
    A.click('#meEditClose'); A.click('#meClose'); A.click('#dockPeople'); A.wait_for_timeout(300)
    ok('со страницей: поиск открыт, чатов нет', A.is_hidden('#peGate') and 'Чатов пока нет' in A.inner_text('#peEmpty'))
    A.fill('#peQ','@ayl'); A.wait_for_timeout(700); rows=A.locator('.pe-row').all_inner_texts(); ok('поиск по @имени', len(rows)==1 and 'Айлар' in rows[0] and '@aylar_photo' in rows[0], str(rows))
    A.fill('#peQ','айл'); A.wait_for_timeout(700); ok('поиск по имени', A.locator('.pe-row').count()==1)
    A.fill('#peQ','мерет'); A.wait_for_timeout(700); ok('себя в поиске нет', A.locator('.pe-row').count()==0 and 'Никого не нашлось' in A.inner_text('#peEmpty'))
    A.fill('#peQ','aylar'); A.wait_for_timeout(700); A.click('.pe-row'); A.wait_for_timeout(300)
    ok('страница найденного человека', A.is_visible('#me') and A.inner_text('#pfName')=='Айлар' and '@aylar_photo' in A.inner_text('#pfSub') and A.locator('#pfRail .pf-rb').count()==3 and A.locator('#pfRare [data-act=flag]').count()==1)
    A.click('#pfRail [data-act=save]'); A.wait_for_timeout(200); ok('закрепил человека', A.inner_text('#pfRail [data-act=save] .pf-rl')=='Закреплено' and json.loads(A.evaluate("localStorage.getItem('me.saved')"))[0]['handle']=='aylar_photo')
    A.screenshot(path='shots/chat_person.png')
    A.click('#pfRail [data-act=write]'); A.wait_for_timeout(500); ok('чат открылся', A.is_visible('#chat') and A.inner_text('#chName')=='Айлар' and 'начало переписки' in A.inner_text('#chLog'))
    ok('пустое не отправить', A.is_disabled('#chSend'))
    geo=A.evaluate("(()=>{const r=id=>document.getElementById(id).getBoundingClientRect(), f=r('chForm'), l=r('chLog'), h=document.querySelector('.ch-head').getBoundingClientRect(); return [document.getElementById('chForm').parentNode.id, Math.round(h.top), Math.round(l.bottom)<=Math.round(f.top)+1, Math.round(f.bottom), innerHeight]})()")
    ok('шапка сверху, поле внизу, всё внутри экрана без прокрутки', geo[0]=='chat' and geo[1]==0 and geo[2] and geo[3]<=geo[4], str(geo))
    A.fill('#chText','Здравствуйте, Айлар! Видел ваши фотографии гор.'); A.click('#chSend'); A.wait_for_timeout(300)
    A.fill('#chText','Вы снимаете семейные праздники?'); A.click('#chSend'); A.wait_for_timeout(400)
    ok('два своих сообщения', A.locator('.ch-msg.mine').count()==2 and A.locator('.ch-msg.pending').count()==0 and A.locator('.ch-tick.read').count()==0 and A.inner_text('.ch-day')=='Сегодня')
    sync(A,B)
    # Б получает
    B.click('#meEditClose'); B.click('#meClose'); B.wait_for_timeout(200); B.click('#dockPeople'); B.wait_for_timeout(500)
    r=B.inner_text('.pe-row'); ok('Б: чат в списке с непрочитанными', 'Мерет' in r and 'семейные праздники' in r and B.inner_text('.pe-badge')=='2', r.replace('\n',' | '))
    B.screenshot(path='shots/chat_list.png')
    B.click('.pe-row'); B.wait_for_timeout(600); ok('Б видит сообщения', B.locator('.ch-msg.theirs').count()==2)
    B.fill('#chText','Здравствуйте! Да, снимаю. Когда у вас праздник?'); B.click('#chSend'); B.wait_for_timeout(400)
    B.screenshot(path='shots/chat_tablet.png')
    sync(B,A); A.wait_for_timeout(3600)
    ok('А: ответ пришёл сам', A.locator('.ch-msg.theirs').count()==1 and 'Когда у вас праздник' in A.inner_text('.ch-msg.theirs'))
    ok('А: свои сообщения прочитаны', A.locator('.ch-tick.read').count()==2)
    A.screenshot(path='shots/chat_phone.png')
    # эффекты и смайлики
    ok('главный экран на паузе под чатом', A.evaluate("document.documentElement.hasAttribute('data-cover') && getComputedStyle(document.querySelector('.globe-map > div')).animationPlayState")=='paused')
    ok('эффекты появления закончились и не повторяются', A.evaluate("[...document.querySelectorAll('.ch-msg.new')].every(e=>e.getAnimations().every(a=>a.playState==='finished'))"))
    A.click('#chEbtn'); A.wait_for_timeout(250); ok('панель смайликов', A.is_visible('#chEmoji') and A.locator('#chEgrid button').count()>=40 and A.locator('#chEtabs button').count()==4)
    A.locator('#chEgrid button').nth(0).click(); A.locator('#chEgrid button').nth(11).click(); ok('смайлики попали в поле', A.input_value('#chText')=='😀😍', A.input_value('#chText'))
    A.click('#chSend'); A.wait_for_timeout(120); ok('искры при отправке', A.locator('.ch-burst i').count()==9)
    last=A.locator('.ch-msg').last; ok('одни смайлики крупно', 'big' in last.get_attribute('class') and 'new' in last.get_attribute('class'), last.get_attribute('class'))
    for k in range(5): A.locator('#chEgrid button').nth(20+k).click(); A.click('#chSend'); A.wait_for_timeout(250)
    A.wait_for_timeout(700)
    vis=A.evaluate("(()=>{const l=document.getElementById('chLog').getBoundingClientRect(), m=[...document.querySelectorAll('.ch-msg')].pop().getBoundingClientRect(), p=document.getElementById('chEmoji').getBoundingClientRect(); return [Math.round(m.bottom), Math.round(l.bottom), Math.round(p.top)]})()")
    ok('последний смайлик не закрыт панелью', vis[0]<=vis[1] and vis[0]<=vis[2], str(vis))
    A.screenshot(path='shots/chat_emoji2.png')
    A.wait_for_timeout(900); ok('искры убраны', A.locator('.ch-burst').count()==0)
    A.screenshot(path='shots/chat_emoji.png')
    eb=A.locator('#chEbtn').bounding_box(); ok('переключатель маленький, слева от поля', eb['width']<=42 and eb['x']<60 and A.locator('#chEbtn').get_attribute('aria-label')=='Клавиатура', str(eb))
    A.click('#chEbtn'); A.wait_for_timeout(250); ok('со смайликов на клавиатуру', A.is_hidden('#chEmoji') and A.evaluate("document.activeElement.id")=='chText' and A.locator('#chEbtn').get_attribute('aria-label')=='Смайлики')
    A.click('#chEbtn'); A.wait_for_timeout(250); ok('с клавиатуры на смайлики', A.is_visible('#chEmoji') and A.evaluate("document.activeElement.id")!='chText')
    ok('лишних кнопок в панели нет', A.locator('#chEmoji button').count()==A.locator('#chEtabs button').count()+A.locator('#chEgrid button').count())
    ok('высота приложения равна видимой части экрана', A.evaluate("Math.round(document.querySelector('.app').getBoundingClientRect().height)===Math.round(window.visualViewport.height) && window.scrollY===0"))
    A.locator('#chEtabs button').nth(0).click(); A.wait_for_timeout(150); ok('недавние смайлики', A.locator('#chEtabs button').count()==5 and '😍' in A.locator('#chEgrid button').all_inner_texts() and '😀' in A.locator('#chEgrid button').all_inner_texts() and len(A.locator('#chEgrid button').all_inner_texts())<=24, str(A.locator('#chEgrid button').all_inner_texts()[:3]))
    A.click('#chEbtn'); A.fill('#chText','Спасибо 🙏 жду'); A.click('#chSend'); A.wait_for_timeout(300); ok('текст со смайликом обычным пузырём', 'big' not in A.locator('.ch-msg').last.get_attribute('class'))
    A.wait_for_timeout(3300); ok('после обновления эффект не повторяется', A.locator('.ch-msg.new').count()==0 or A.evaluate("[...document.querySelectorAll('.ch-msg.new')].every(e=>e.getAnimations().every(a=>a.playState==='finished'))"))
    sync(A,B); B.wait_for_timeout(3400); ok('Б: новые сообщения с эффектом, крупный смайлик', B.locator('.ch-msg.theirs.big').count()==6 and B.locator('.ch-msg.theirs').count()==9, str(B.locator('.ch-msg.theirs').count()))
    B.screenshot(path='shots/chat_emoji_tablet.png')
    sz=B.evaluate("(()=>{const t=getComputedStyle(document.querySelector('.ch-msg.theirs.big')),m=getComputedStyle(document.querySelector('.ch-msg.theirs.big'));return [t.fontSize,t.backgroundColor,t.borderTopWidth]})()"); ok('у получателя смайлик того же размера и без рамки', sz==['54px','rgba(0, 0, 0, 0)','0px'], str(sz))
    sky=B.evaluate("(()=>{const r=document.querySelector('#chat > .pf-sky').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),getComputedStyle(document.querySelector('#chat > .pf-sky')).animationName]})()"); ok('небо в чате на весь экран и движется', sz and sky[0]>=B.viewport_size['width'] and sky[1]>=B.viewport_size['height'] and sky[2]=='chatsky', str(sky))
    # сообщение приходит, когда А не в чате
    A.click('#chBack'); A.wait_for_timeout(300); A.click('#peClose'); sync(A,B)
    B.fill('#chText','Напишите дату, я посмотрю календарь.'); B.click('#chSend'); B.wait_for_timeout(400); sync(B,A)
    A.evaluate("window.APP_CHAT.open()"); A.wait_for_timeout(500); ok('закреплённый вверху «Людей»', A.locator('.pe-pins .pe-pin').count()==1 and 'Айлар' in A.inner_text('.pe-pin')); ok('А: непрочитанное в списке', A.inner_text('.pe-badge')=='1' and A.evaluate("document.getElementById('dockPeople').classList.contains('news')"))
    A.click('.pe-row'); A.wait_for_timeout(600); sync(A,B); B.wait_for_timeout(3600); ok('Б: галочки «прочитано»', B.locator('.ch-tick.read').count()==2, B.locator('.ch-tick.read').count())
    # нет связи
    A.evaluate("localStorage.setItem('fake.offline','1')"); A.fill('#chText','12 декабря'); A.click('#chSend'); A.wait_for_timeout(500)
    ok('без связи: не отправлено и можно повторить', A.locator('.ch-msg.failed').count()==1 and A.locator('.ch-again').count()==1)
    A.evaluate("localStorage.removeItem('fake.offline')"); A.click('.ch-again'); A.wait_for_timeout(500); ok('повтор отправил', A.locator('.ch-msg.failed').count()==0 and A.locator('.ch-msg.mine').count()==10, A.locator('.ch-msg.mine').count())
    sync(A,B)
    # блокировка и жалоба
    B.wait_for_timeout(3400); B.click('#chMenu'); B.click('#chBlock'); B.wait_for_timeout(300); ok('Б заблокировал', 'заблокировали' in B.inner_text('#chNote')); sync(B,A)
    A.fill('#chText','Вы тут?'); A.click('#chSend'); A.wait_for_timeout(500); ok('А: сообщение не ушло', A.locator('.ch-msg.failed').count()==1 and 'ограничил' in A.inner_text('#chNote'))
    B.click('#chMenu'); B.click('#chReport'); B.click('#chReport'); B.wait_for_timeout(300); d=json.loads(B.evaluate("localStorage.getItem('fake.db')")); ok('жалоба записана', len(d.get('reports',[]))==1 and 'Жалоба отправлена' in B.inner_text('#toast'))
    B.click('#chMenu'); ok('кнопка меняется на «Разблокировать»', B.inner_text('#chBlock')=='Разблокировать')
    # страница собеседника из чата и вёрстка
    A.click('#chWho'); A.wait_for_timeout(300); ok('страница из чата', A.is_visible('#me') and A.inner_text('#pfName')=='Айлар'); A.click('#meClose'); A.wait_for_timeout(300); ok('назад к людям', A.is_visible('#people'))
    A.click('.pe-pin'); A.wait_for_timeout(500); ok('закреплённый открывает страницу', A.is_visible('#me') and A.inner_text('#pfName')=='Айлар'); A.click('#pfRare [data-act=flag]'); A.click('#pfRare [data-act=flag]'); A.wait_for_timeout(300); ok('жалоба со страницы в два касания', 'Жалоба отправлена' in A.inner_text('#toast')); A.click('#meClose'); A.wait_for_timeout(200)
    for nm,pg in (('телефон',A),('планшет',B)):
        ov=pg.evaluate("[...document.querySelectorAll('#chat *, #people *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)&&!e.closest('.pf-sky')}).length"); ok(nm+': ничего не вылезает', ov==0, ov)
    # режим показа
    C=b.new_page(viewport={'width':390,'height':844}); C.add_init_script(MOCK); C.add_init_script(REC); C.goto(U+'?demo'); C.wait_for_timeout(300); C.click('#dockPeople'); C.wait_for_timeout(300); ok('показ: пример страницы вместо чата', C.is_visible('#pfDemo') and C.is_hidden('#people'))
    b.close()
finally: srv.terminate()
print('bad:',bad,'errors:',errs)
