from playwright.sync_api import sync_playwright
import subprocess, time, json, datetime
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8815','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8815/index.html'; bad=0; errs=[]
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
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def rpc(pg,expr): return pg.evaluate("(async()=>{return await "+expr+"})()")
    A=user(); page(A,'Айна','ayna_b'); B=user(); sync(A,B); page(B,'Мерет','meret_b'); C=user(); sync(B,C); page(C,'Берды','berdy_b'); E=user(800,1280); sync(C,E); page(E,'Лейла','leyla_b')
    ids={x['handle']:x['id'] for x in D(E)['people']}; a,bb,c,e=ids['ayna_b'],ids['meret_b'],ids['berdy_b'],ids['leyla_b']
    t=datetime.date.today(); tm=t+datetime.timedelta(days=40)
    # Мерет дружит с Айной, Лейла подписана на Айну и на Берды, Берды ни на кого
    sync(E,B); rpc(B,"window.APP_SERVER.friendAsk('%s')"%a); sync(B,A); rpc(A,"window.APP_SERVER.friendAsk('%s')"%bb); sync(A,E)
    rpc(E,"window.APP_SERVER.follow('person','%s',true)"%a); rpc(E,"window.APP_SERVER.follow('person','%s',true)"%c)
    d=D(E); d['bdays']={a:{'d':t.day,'m':t.month,'y':1990,'show':True}, c:{'d':tm.day,'m':tm.month,'y':None,'show':True}}; put(E,d)
    for x in (A,B,C): sync(E,x)
    fr=[f for f in D(B).get('friends',[])]; ok('подготовка: дружба принята', any(f.get('ok') for f in fr), str(fr))
    # ---- друг: карточка при запуске
    B.reload(); B.wait_for_timeout(3600)
    ok('друг: при запуске всплыла карточка', B.is_visible('#bdCard'))
    txt=B.inner_text('#bdCard'); ok('в карточке имя, «день рождения», «Ваш друг» и кнопка', 'Айна' in txt and 'отмечает день рождения' in txt and 'Ваш друг' in txt and 'Поздравить' in txt, txt)
    bx=B.locator('#bdCard').bounding_box(); ok('карточка целиком на экране', bx and bx['x']>=0 and bx['x']+bx['width']<=390 and bx['y']>=0, str(bx))
    B.screenshot(path='/home/claude/wip/bday_card.png')
    B.click('#bdGo'); B.wait_for_timeout(1800)
    ok('«Поздравить» открывает чат с именинником', B.is_visible('#chat') and 'Айна' in B.inner_text('#chWho'), '')
    ok('и сразу выбор открытки ко дню рождения', B.is_visible('#cdPick') and 'День рождения' in B.locator('#cdOcc .cdp-chip.on').inner_text())
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); ok('«назад» закрывает выбор открытки, чат остаётся', B.is_hidden('#cdPick') and B.is_visible('#chat'))
    ok('карточка закрылась', B.locator('#bdCard').count()==0 or not B.is_visible('#bdCard'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(500)
    ok('в списке чатов блок «Сегодня день рождения»', B.is_visible('#peBday') and 'Сегодня день рождения' in B.inner_text('#peBday') and 'Айна' in B.inner_text('#peBday'), B.inner_text('#peBday') if B.locator('#peBday').count() else 'нет')
    B.screenshot(path='/home/claude/wip/bday_list.png')
    B.click('#peBday .pe-bd-one'); B.wait_for_timeout(800)
    ok('нажатие на аватарку в блоке — чат с ним', B.is_visible('#chat') and 'Айна' in B.inner_text('#chWho'))
    B.fill('#chText','С днём рождения!') if B.locator('#chText').count() else None
    (B.click('#chSend') if B.locator('#chSend').count() and B.is_enabled('#chSend') else None); B.wait_for_timeout(700)
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(600)
    ok('в строке чата у имени значок праздника', B.locator('#peList .pe-row strong.bd-name').count()>=1)
    B.reload(); B.wait_for_timeout(3600)
    ok('второй раз за день карточка не всплывает', B.locator('#bdCard').count()==0)
    B.evaluate("window.APP_CHAT.open()"); B.wait_for_timeout(600)
    ok('а блок в списке чатов остаётся весь день', B.is_visible('#peBday'))
    # ---- подписчик на планшете
    E.reload(); E.wait_for_timeout(3600)
    txt=E.inner_text('#bdCard') if E.locator('#bdCard').count() else ''
    ok('подписчик: карточка есть, «Вы подписаны»', 'Айна' in txt and 'Вы подписаны' in txt, txt)
    ok('подписчик: человек с другим днём не показан', 'Берды' not in txt)
    bx=E.locator('#bdCard').bounding_box(); ok('планшет: карточка по центру и не шире 560', bx and bx['width']<=561 and abs((bx['x']+bx['width']/2)-400)<3, str(bx))
    E.click('#bdCard .bd-x'); E.wait_for_timeout(500); ok('крестик закрывает карточку', E.locator('#bdCard').count()==0)
    E.evaluate("window.APP_CHAT.open()"); E.wait_for_timeout(700)
    ok('планшет: блок в списке чатов', E.is_visible('#peBday') and E.locator('#peBday .pe-bd-one').count()==1)
    # ---- посторонний и сам именинник
    C.reload(); C.wait_for_timeout(3600); C.evaluate("window.APP_CHAT.open()"); C.wait_for_timeout(600)
    ok('посторонний ничего не видит', C.locator('#bdCard').count()==0 and C.locator('#peBday').count()==0)
    A.reload(); A.wait_for_timeout(3600); A.evaluate("window.APP_CHAT.open()"); A.wait_for_timeout(600)
    ok('сам именинник себя в блоке не видит', A.locator('#bdCard').count()==0 and A.locator('#peBday').count()==0)
    # ---- скрытый день
    d=D(E); d['bdays'][a]['show']=False; put(E,d); E.evaluate("localStorage.removeItem('bday.told')"); E.reload(); E.wait_for_timeout(3600); E.evaluate("window.APP_CHAT.open()"); E.wait_for_timeout(600)
    ok('скрытый день рождения не показывается', E.locator('#bdCard').count()==0 and E.locator('#peBday').count()==0)
    # ---- база без файла 42
    d=D(E); d['bdays'][a]['show']=True; put(E,d); E.evaluate("localStorage.setItem('fake.no42','1')"); E.reload(); E.wait_for_timeout(3600); E.evaluate("window.APP_CHAT.open()"); E.wait_for_timeout(600)
    ok('без файла 42: тихо, без блока и ошибок', E.locator('#peBday').count()==0 and E.is_visible('#people'))
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
