from playwright.sync_api import sync_playwright
import subprocess, time, json, datetime
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8817','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8817/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def put(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def srvrow(pg,uid): return [x for x in D(pg)['people'] if x['id']==uid][0]
def ago(days): return (datetime.datetime.utcnow()-datetime.timedelta(days=days)).isoformat()+'Z'
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=412,h=915,flags=''):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(300); pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1');"+flags); pg.reload(); pg.wait_for_timeout(700); return pg
    def register(pg,mail):
        pg.evaluate("APP_AUTH.open({join:true})"); pg.wait_for_timeout(300); pg.fill('#auEmail',mail); pg.check('#auTerms'); pg.click('#auGo'); pg.wait_for_timeout(400)
        pg.fill('#auOtp','123456'); pg.wait_for_timeout(600); pg.fill('#auPNew','Mekan2026'); pg.wait_for_timeout(80); pg.click('#auPGo'); pg.wait_for_timeout(500)
        pg.evaluate("APP_AUTH.close()"); pg.wait_for_timeout(200)
    A=user(); register(A,'mekan@test.tm'); uid=A.evaluate("APP_SERVER.myId()"); A.evaluate("APP_ME.edit()"); A.wait_for_timeout(500)
    A.fill('#meName','Мекан'); A.wait_for_timeout(3200); auto=A.input_value('#meHandle')
    # первые сутки: меняется свободно, без вопросов
    A.fill('#meHandle','mekan_tm'); A.wait_for_timeout(3000)
    ok('первые сутки: имя меняется сразу, без подтверждения', srvrow(A,uid)['handle']=='mekan_tm' and A.is_hidden('#meHAsk'), srvrow(A,uid)['handle'])
    # страница старше суток
    d=D(A); [x.update(created_at=ago(5)) for x in d['people'] if x['id']==uid]; d['people'].append({'id':'other-1','handle':'zanyato','name':'Другой','about':'','city':'','photo':'','tags':[],'created_at':ago(30),'seen_at':ago(1)})
    d['hlog']=[{'person':'other-2','handle':'svobodno_nedavno','at':ago(10)}]; put(A,d); A.reload(); A.wait_for_timeout(1500); A.evaluate("APP_ME.edit()"); A.wait_for_timeout(600)
    A.fill('#meHandle','zanyato'); A.wait_for_timeout(1300)
    ok('занятое имя: отказ, вопроса нет', 'занято' in A.inner_text('#meHandleNote') and A.is_hidden('#meHAsk'))
    A.fill('#meHandle','svobodno_nedavno'); A.wait_for_timeout(1300)
    ok('недавно освободившееся: отказ', 'недавно освободилось' in A.inner_text('#meHandleNote') and A.is_hidden('#meHAsk'), A.inner_text('#meHandleNote'))
    A.fill('#meHandle','mekan_new'); A.wait_for_timeout(1300)
    t=A.inner_text('#meHAskText') if A.is_visible('#meHAsk') else ''
    ok('свободное имя: появился вопрос с правилами', '@mekan_tm' in t and '@mekan_new' in t and '180 дней' in t and '90 дней' in t and 'останутся с вами' in t, t)
    ok('до ответа имя на сервере прежнее', srvrow(A,uid)['handle']=='mekan_tm')
    A.fill('#meAbout','Пишу о себе'); A.wait_for_timeout(2500)
    ok('пока вопрос открыт, остальные поля сохраняются со старым именем', srvrow(A,uid)['about']=='Пишу о себе' and srvrow(A,uid)['handle']=='mekan_tm')
    A.locator('#meHAsk').scroll_into_view_if_needed(); A.screenshot(path='/home/claude/wip/handle_ask.png')
    A.click('#meHNo'); A.wait_for_timeout(300)
    ok('«Оставить прежнее»: поле вернулось, имя не тронуто', A.input_value('#meHandle')=='mekan_tm' and A.is_hidden('#meHAsk') and srvrow(A,uid)['handle']=='mekan_tm')
    A.fill('#meHandle','mekan_new'); A.wait_for_timeout(1300); A.click('#meHYes'); A.wait_for_timeout(2500)
    ok('«Сменить имя»: имя на сервере новое', srvrow(A,uid)['handle']=='mekan_new' and A.is_hidden('#meHAsk'), srvrow(A,uid)['handle'])
    ok('данные страницы остались', srvrow(A,uid)['name']=='Мекан' and srvrow(A,uid)['about']=='Пишу о себе')
    # сервер записал смену: следующая раньше 180 дней невозможна
    d=D(A); d['hlog'].append({'person':uid,'handle':'mekan_tm','at':ago(3)}); put(A,d)
    A.fill('#meHandle','mekan_third'); A.wait_for_timeout(1300)
    n=A.inner_text('#meHandleNote'); ok('вторая смена: отказ с датой, вопроса нет', '180 дней' in n and 'после' in n and A.is_hidden('#meHAsk'), n)
    A.fill('#meCity','Ашхабад'); A.wait_for_timeout(2500)
    ok('при отказе страница всё равно сохраняется с прежним именем', srvrow(A,uid)['city']=='Ашхабад' and srvrow(A,uid)['handle']=='mekan_new')
    A.evaluate("APP_ME.open()"); A.wait_for_timeout(300); A.evaluate("APP_ME.edit()"); A.wait_for_timeout(500)
    ok('после закрытия и открытия в поле настоящее имя', A.input_value('#meHandle')=='mekan_new')
    # через 180 дней снова можно
    d=D(A); [l.update(at=ago(181)) for l in d['hlog'] if l['person']==uid]; put(A,d)
    A.fill('#meHandle','mekan_third'); A.wait_for_timeout(1300); ok('через 180 дней вопрос появляется снова', A.is_visible('#meHAsk'))
    A.click('#meHNo')
    # база без файла 44: работает по-старому
    N=user(flags="localStorage.setItem('fake.no44','1');"); register(N,'old@test.tm'); nid=N.evaluate("APP_SERVER.myId()"); N.evaluate("APP_ME.edit()"); N.wait_for_timeout(500)
    N.fill('#meName','Айна'); N.wait_for_timeout(3200); N.fill('#meHandle','ayna_tm'); N.wait_for_timeout(3000)
    ok('без файла 44: имя сохраняется как раньше, ошибок нет', srvrow(N,nid)['handle']=='ayna_tm')
    # планшет
    T=user(800,1280); register(T,'tab@test.tm'); tid=T.evaluate("APP_SERVER.myId()"); T.evaluate("APP_ME.edit()"); T.wait_for_timeout(500); T.fill('#meName','Берды'); T.wait_for_timeout(3200)
    d=D(T); [x.update(created_at=ago(5)) for x in d['people'] if x['id']==tid]; put(T,d); T.reload(); T.wait_for_timeout(1500); T.evaluate("APP_ME.edit()"); T.wait_for_timeout(600)
    T.fill('#meHandle','berdy_new'); T.wait_for_timeout(1300); bx=T.locator('#meHAsk').bounding_box(); yb=T.locator('#meHYes').bounding_box()
    ok('планшет: вопрос на экране, кнопки не меньше 46', bx and bx['x']>=0 and bx['x']+bx['width']<=800 and yb['height']>=46, str(bx))
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
