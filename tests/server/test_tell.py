from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8833','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8833/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')"); 
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    REC="""window.SpeechRecognition=window.webkitSpeechRecognition=function(){var s=this;s.start=function(){setTimeout(function(){s.onstart&&s.onstart();setTimeout(function(){s.onresult&&s.onresult({results:[[{transcript:'Продаю Тойоту Камри 2015 года белая автомат'}],[{transcript:'пробег 120 тысяч км цена 150 тысяч манат'}]]});},100);},50);};s.stop=function(){setTimeout(function(){s.onend&&s.onend();},20);};s.abort=s.stop;};"""
    A=user(); A.add_init_script(REC); A.reload(); A.wait_for_timeout(1500); page(A,'Мерет','meret')
    A.click('#fdNew'); A.wait_for_timeout(400)
    ok('первая плитка «Расскажи ДайФу»', A.locator('#poA .po-tile').first.get_attribute('id')=='poTell'); A.screenshot(path='shots/tell_tile.png')
    A.click('#poTell'); A.wait_for_timeout(300)
    ok('экран: микрофон и поле, «Готово» выключена', A.is_visible('#poMic') and A.is_visible('#poTellText') and A.is_disabled('#poSend'))
    A.click('#poMic'); A.wait_for_timeout(500); ok('слушает: красный пульс', 'on' in A.get_attribute('#poMic','class')); A.screenshot(path='shots/tell_listen.png')
    ok('речь в поле', 'Камри' in A.input_value('#poTellText') and '150 тысяч манат' in A.input_value('#poTellText'), A.input_value('#poTellText'))
    A.click('#poMic'); A.wait_for_timeout(200); A.click('#poSend'); A.wait_for_timeout(500)
    sm=A.inner_text('#poSum'); ok('полка и ответы заполнены', 'Легковые' in sm and 'Марка: Toyota' in sm and 'Модель: Camry' in sm and 'Год: 2015' in sm and 'Пробег: 120 000 км' in sm, sm.replace('\n',' | '))
    ok('ДайФу сообщил, сколько понял', 'Заполнено ответов' in A.inner_text('#poInfo'), A.inner_text('#poInfo'))
    ok('первый вопрос — Кузов (не сказан)', A.inner_text('#poQ')=='Какой кузов?'); A.screenshot(path='shots/tell_after.png')
    A.click('#poA .po-opt >> text="Седан"'); A.wait_for_timeout(200)
    ok('после ответа — сразу следующий пустой (топливо)', A.inner_text('#poQ')=='На чём ездит?', A.inner_text('#poQ'))
    A.click('#poA .po-opt >> text="Бензин"'); A.wait_for_timeout(200); A.click('#poA .po-opt >> text="Отличное"'); A.wait_for_timeout(300)
    ok('итог: заголовок и описание из речи', 'Toyota Camry, 2015' in A.inner_text('.po-review') and 'Камри' in A.input_value('#poText'))
    A.click('#poSend'); A.wait_for_timeout(1500)
    d=D(A); ps=d.get('posts',[]); ok('объявление опубликовано на полке', len(ps)==1 and ps[0]['sub']=='Продажа автомобилей › Легковые' and ps[0]['price']==150000 and ps[0]['cur']=='TMT', (ps[0].get('sub'),ps[0].get('price')) if ps else '')
    # текстом, без распознавания; непонятная фраза
    B=user(); B.add_init_script("window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;"); B.reload(); B.wait_for_timeout(1500); page(B,'Айлар','aylar')
    B.click('#fdNew'); B.wait_for_timeout(400); B.click('#poTell'); B.wait_for_timeout(300); ok('без распознавания: только поле, без микрофона', B.locator('#poMic').count()==0 and B.is_visible('#poTellText'))
    B.fill('#poTellText','Сдаю двухкомнатную квартиру надолго, 5 этаж, с мебелью, 3000 манат'); B.click('#poSend'); B.wait_for_timeout(500)
    sm=B.inner_text('#poSum'); ok('аренда: полка и ответы', 'Квартиры надолго' in sm and 'Комнат: 2' in sm and 'Мебель: С мебелью' in sm, sm.replace('\n',' | '))
    B.click('#poBack'); B.wait_for_timeout(200)
    for i in range(8):
        if B.is_visible('#poTell'): break
        B.click('#poBack'); B.wait_for_timeout(150)
    B.click('#poTell'); B.wait_for_timeout(200); B.fill('#poTellText','абракадабра'); B.click('#poSend'); B.wait_for_timeout(400)
    ok('не понял — выбор раздела и подсказка', B.is_visible('#poTell') and 'Не понял' in B.inner_text('#poInfo'))
    ok('ошибок нет', not errs, errs[:3])
finally:
    srv.terminate()
print('ошибок:', bad)
