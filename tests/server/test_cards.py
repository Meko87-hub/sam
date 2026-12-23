from playwright.sync_api import sync_playwright
import subprocess, time, json, datetime
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8818','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8818/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def put(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_c'); B=user(); sync(A,B); page(B,'Айна Оразова','ayna_c'); sync(B,A)
    ids={x['handle']:x['id'] for x in D(B)['people']}; a,bb=ids['meret_c'],ids['ayna_c']
    person=A.evaluate("APP_SERVER.person('%s')"%bb); A.evaluate("p=>APP_CHAT.openWith(p)",person); A.wait_for_timeout(900)
    ok('чат открыт', A.is_visible('#chat'))
    A.click('#chPic'); A.wait_for_timeout(250)
    ok('в меню вложений есть «Открытка»', A.is_visible('#chAtt [data-a=card]') and 'Открытка' in A.inner_text('#chAtt [data-a=card]'))
    A.click('#chAtt [data-a=card]'); A.wait_for_timeout(400)
    ok('открылся выбор открытки на весь экран', A.is_visible('#cdPick') and 'для Айна Оразова' in A.inner_text('#cdFor'))
    bx=A.locator('#cdPick').bounding_box(); ok('окно на весь экран', bx['width']>=389 and bx['height']>=843, str(bx))
    occ=A.locator('#cdOcc .cdp-chip.on').inner_text(); ok('повод выбран сам по времени года (декабрь — Новый год)', 'Новый год' in occ, occ)
    ok('17 вариантов «кто он для вас», выбран «Просто поздравить»', A.locator('#cdRole .cdp-chip').count()==17 and 'Просто поздравить' in A.locator('#cdRole .cdp-chip.on').inner_text())
    ok('четыре рисунка, один помечен «Скоро»', A.locator('#cdArts .cdp-art').count()==4 and A.locator('#cdArts .cdp-art.soon').count()==1)
    t=A.input_value('#cdText'); ok('слова подставлены с именем получателя', t.startswith('Айна, с Новым годом!'), t)
    ok('кнопка отправки активна сразу (два нажатия до открытки)', A.is_enabled('#cdSend'))
    A.click('#cdOcc >> text=День рождения'); A.wait_for_timeout(200)
    A.click('#cdRole >> text=Мама'); A.wait_for_timeout(200); t1=A.input_value('#cdText')
    ok('роль «Мама»: слова для мамы', t1.startswith('Мамочка, с днём рождения!'), t1[:60])
    A.click('#cdOther'); A.wait_for_timeout(200); t2=A.input_value('#cdText')
    ok('«Другие слова» дают второй вариант', t2!=t1 and 'мама' in t2.lower(), t2[:60])
    A.click('#cdRole >> text=Руководитель'); A.wait_for_timeout(200); t3=A.input_value('#cdText')
    ok('руководителю — на «Вы» и по имени', 'Вас' in t3 and t3.startswith('Айна, '), t3[:70])
    A.click('#cdArts .cdp-art.soon'); A.wait_for_timeout(200); ok('рисунок «Скоро» не выбирается', A.locator('#cdArts .cdp-art.soon.on').count()==0)
    A.click('#cdArts .cdp-art >> nth=1'); A.wait_for_timeout(200); ok('второй рисунок выбран', A.locator('#cdArts .cdp-art').nth(1).get_attribute('class').find(' on')>0)
    ok('предпросмотр: рисунок, заголовок, слова', A.locator('#cdPrev .cd-art svg').count()==1 and A.inner_text('#cdPrev .cd-title')=='С днём рождения!' and 'Вас' in A.inner_text('#cdPrev .cd-text'))
    A.click('#cdRole >> text=Подруга'); A.wait_for_timeout(200); A.fill('#cdText','Айна, с днём рождения! Мои слова.'); A.wait_for_timeout(150)
    ok('свои слова попадают в предпросмотр', 'Мои слова.' in A.inner_text('#cdPrev .cd-text'))
    A.click('#cdOcc >> text=Новый год'); A.wait_for_timeout(200); ok('смена повода не стирает свои слова', A.input_value('#cdText').endswith('Мои слова.'))
    A.click('#cdOcc >> text=День рождения'); A.click('#cdArts .cdp-art >> nth=1'); A.wait_for_timeout(200)
    A.locator('#cdPrev').scroll_into_view_if_needed(); A.screenshot(path='/home/claude/wip/card_pick.png')
    A.fill('#cdText','   '); A.wait_for_timeout(100); ok('пустые слова отправить нельзя', A.is_disabled('#cdSend'))
    A.fill('#cdText','Айна, с днём рождения! Мои слова.'); A.wait_for_timeout(100)
    ok('«назад» закрывает выбор, чат остаётся', A.evaluate("APP_CARDS.back()") is True and A.is_hidden('#cdPick') and A.is_visible('#chat'))
    A.click('#chPic'); A.wait_for_timeout(200); A.click('#chAtt [data-a=card]'); A.wait_for_timeout(300)
    A.click('#cdOcc >> text=День рождения'); A.click('#cdRole >> text=Подруга'); A.click('#cdArts .cdp-art >> nth=2'); A.wait_for_timeout(200); A.click('#cdSend'); A.wait_for_timeout(1200)
    ok('после отправки выбор закрыт', A.is_hidden('#cdPick'))
    ok('в чате открытка: рисунок, заголовок, слова', A.locator('#chLog .ch-msg.card .cd-art svg').count()==1 and A.inner_text('#chLog .ch-msg.card .cd-title')=='С днём рождения!' and 'подруга' in A.inner_text('#chLog .ch-msg.card .cd-text'))
    ok('служебная метка в открытке не видна', '‹card' not in A.inner_text('#chLog'))
    msg=[m for m in D(A)['messages']][-1]['text']; ok('на сервере обычный текст с названием в первой строке', msg.startswith('🎂 Открытка «С днём рождения»') and msg.endswith('‹card:bday.2›'), msg[:50])
    mb=A.locator('#chLog .ch-msg.card').bounding_box(); ok('открытка в чате помещается по ширине', mb and mb['x']>=0 and mb['x']+mb['width']<=390, str(mb))
    A.screenshot(path='/home/claude/wip/card_chat.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(600)
    row=A.inner_text('#peList .pe-row'); ok('в списке чатов — название открытки, без метки и длинного текста', 'Открытка «С днём рождения»' in row and '‹card' not in row and 'подруга' not in row, row)
    # получатель, планшет
    T=user(800,1280); sync(A,T); T.evaluate("k=>{var d=JSON.parse(localStorage.getItem('fake.db'));}", 0)
    # входим как Айна: её запись из B
    sync(A,B); B.reload(); B.wait_for_timeout(900); B.evaluate("APP_CHAT.open()"); B.wait_for_timeout(700); B.click('#peList .pe-row'); B.wait_for_timeout(900)
    ok('получатель видит открытку', B.locator('#chLog .ch-msg.card .cd-art svg').count()==1 and 'подруга' in B.inner_text('#chLog .ch-msg.card .cd-text'))
    ok('у получателя это входящее сообщение', 'theirs' in (B.locator('#chLog .ch-msg.card').get_attribute('class') or ''))
    # день рождения: «Поздравить» сразу открывает выбор открытки ко дню рождения
    t=datetime.date.today(); d=D(B); d['bdays']={a:{'d':t.day,'m':t.month,'y':None,'show':True}}; d.setdefault('follows',[]).append({'who':bb,'person':a,'created_at':'2026-12-01T00:00:00Z'}); put(B,d)
    B.reload(); B.wait_for_timeout(3600)
    ok('карточка дня рождения появилась', B.is_visible('#bdCard'))
    B.click('#bdGo'); B.wait_for_timeout(1800)
    ok('«Поздравить»: открыт чат и сразу выбор открытки', B.is_visible('#cdPick') and 'День рождения' in B.locator('#cdOcc .cdp-chip.on').inner_text() and B.input_value('#cdText').startswith('Мерет, с днём рождения!'), B.input_value('#cdText')[:40] if B.locator('#cdText').count() else 'нет')
    # планшет
    sync(A,T); T.reload(); T.wait_for_timeout(700)
    T.evaluate("APP_CARDS.open({name:'Берды'}, false, function(){})"); T.wait_for_timeout(400)
    bx=T.locator('#cdPick').bounding_box(); sb=T.locator('#cdSend').bounding_box(); pv=T.locator('#cdPrev').bounding_box()
    ok('планшет: окно на весь экран, кнопка на экране', bx['width']>=799 and bx['height']>=1279 and sb['y']+sb['height']<=1280 and sb['x']>=0 and sb['x']+sb['width']<=800, str(sb))
    ok('планшет: предпросмотр не шире 360 и по центру', pv['width']<=361 and abs(pv['x']+pv['width']/2-400)<4, str(pv))
    T.screenshot(path='/home/claude/wip/card_tablet.png')
    # все рисунки и все роли рисуются без ошибок
    n=A.evaluate("(function(){var C=APP_CARDS,n=0,all=0;C.occasions.forEach(function(o){C.arts[o.id].forEach(function(a,i){C.rolesOf(o.id).forEach(function(r){all++;var x=C.node({occ:o,art:a,text:C.text(o.id,r.id,0,'Тест')});if(x.querySelector('svg')&&x.querySelector('.cd-text').textContent.length>20){n++;}});});});return [n,all,C.occasions.length];})()")
    ok('все сочетания повод × рисунок × роль рисуются', n[0]==n[1] and n[1]>300 and n[2]==7, str(n))
    # новые поводы
    A.evaluate("APP_CARDS.open({name:'Айна'}, false, function(t){window.__sent=t;})"); A.wait_for_timeout(300)
    ok('семь поводов', A.locator('#cdOcc .cdp-chip').count()==7)
    A.click('#cdRole >> text=Папа'); A.click('#cdOcc >> text=8 Марта'); A.wait_for_timeout(250)
    ok('8 Марта: только женские роли, «Папа» сброшен на общее', A.locator('#cdRole .cdp-chip').count()==10 and A.locator('#cdRole >> text=Папа').count()==0 and 'Просто поздравить' in A.locator('#cdRole .cdp-chip.on').inner_text() and A.input_value('#cdText').startswith('Айна, с 8 Марта!'), A.input_value('#cdText')[:40])
    for name,start in (('Рождество','Мамочка, с Рождеством!'),('Новруз','Мамочка, с праздником Новруз!'),('Курбан-байрам','Мамочка, с праздником Курбан-байрам!'),('Ораза-байрам','Мамочка, с праздником Ораза-байрам!')):
        A.click('#cdOcc >> text='+name); A.wait_for_timeout(150); A.click('#cdRole >> text=Мама'); A.wait_for_timeout(150)
        ok(name+': слова для мамы и три рисунка', A.input_value('#cdText').startswith(start) and A.locator('#cdArts .cdp-art').count()==3 and A.locator('#cdArts .cdp-art.soon').count()==1, A.input_value('#cdText')[:44])
    t1=A.input_value('#cdText'); A.click('#cdOther'); A.wait_for_timeout(150); ok('«Другие слова» работают и там, где у роли один текст', A.input_value('#cdText')!=t1)
    A.click('#cdSend'); A.wait_for_timeout(200); sent=A.evaluate("window.__sent"); ok('открытка Ораза-байрам упакована и читается обратно', sent.startswith('🌙 Открытка «С праздником Ораза-байрам»') and A.evaluate("t=>!!APP_CARDS.parse(t)",sent), sent[:44])
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
