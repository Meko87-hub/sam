from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8800','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8800/index.html'; bad=0; errs=[]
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
    pg.click('.pf-go[data-act=write]'); pg.wait_for_timeout(500); pg.fill('#chText',text); pg.click('#chSend'); pg.wait_for_timeout(400); pg.click('#chBack'); pg.wait_for_timeout(300)
def people(pg):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(700)
def names(pg): return pg.locator('.pe-item .pe-mid strong').all_inner_texts()
STUB="""
(() => {
  let saved = null;
  /* телефон ещё не спрашивали про уведомления: ответ появляется только после вопроса */
  try { if (Notification.permission === 'granted') {
    let np = localStorage.getItem('stub.np') || 'default'; const rq = Notification.requestPermission.bind(Notification);
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => np });
    Notification.requestPermission = () => rq().then(p => { np = p; localStorage.setItem('stub.np', p); return p; });
  } } catch (e) {}
  const fake = { endpoint: 'https://fcm.example/send/xyz', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }; }, unsubscribe() { saved = null; localStorage.removeItem('stub.sub'); return Promise.resolve(true); } };
  try { if (localStorage.getItem('stub.sub')) { saved = fake; } } catch (e) {}
  if (window.PushManager) {
    PushManager.prototype.subscribe = function () { saved = fake; localStorage.setItem('stub.sub','1'); return Promise.resolve(fake); };
    PushManager.prototype.getSubscription = function () { return Promise.resolve(saved); };
  }
})();
"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    def user(perm=False):
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,permissions=(['notifications','microphone','camera'] if perm else ['microphone','camera'])); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script(STUB)
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(700); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    def db(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
    A=user(); B=user(True)
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    ok('фоновый помощник sw.js подключён', B.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r && r.active!==undefined)"))
    people(B); ok('над чатами плашка «Включите уведомления»', B.is_visible('#pushBar'))
    B.screenshot(path='shots/push_bar.png')
    B.click('#pushOn'); B.wait_for_timeout(800)
    ok('включили: подписка на сервере, плашка исчезла', any(s['endpoint']=='https://fcm.example/send/xyz' for s in db(B).get('push_subs',[])) and B.is_hidden('#pushBar') and B.evaluate("APP_PUSH.state()")=='on')
    sync(B,A); write(A,'ayka','Первое'); A.wait_for_timeout(300)
    ok('первое сообщение — сигнал сразу, без ожидания', len([x for x in db(A).get('notifies',[]) if x['kind']=='msg'])==1)
    people(A); A.click('.pe-item .pe-row'); A.wait_for_timeout(500)
    A.fill('#chText','Второе'); A.click('#chSend'); A.fill('#chText','Третье'); A.click('#chSend'); A.wait_for_timeout(2200)
    n=[x for x in db(A).get('notifies',[]) if x['kind']=='msg']
    ok('сообщения: серия после первого — одним уведомлением', len(n)==2, n)
    chat_id=n[-1]['chat'] if n else ''
    _d=db(A); _d['call_rules']={x['id']:'all' for x in _d['people']}; A.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(_d))
    A.evaluate("APP_CONFIG.ice=[]"); A.click('#chCall'); A.wait_for_timeout(2500)
    ok('звонок: сигнал «звонок» сразу', any(x['kind']=='call' for x in db(A).get('notifies',[])))
    A.click('#callEnd'); A.wait_for_timeout(600)
    # уведомление, когда ДайФу закрыт
    ctx=B.context; cdp=ctx.new_cdp_session(B)
    regs=[]; cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(e['registrations'])); cdp.send('ServiceWorker.enable'); B.wait_for_timeout(500)
    rid=[r['registrationId'] for r in regs if not r.get('isDeleted')][0]
    B.goto('about:blank'); B.wait_for_timeout(300)
    cdp2=ctx.new_cdp_session(B); cdp2.send('ServiceWorker.enable')
    cdp2.send('ServiceWorker.deliverPushMessage',{'origin':'http://localhost:8800','registrationId':rid,'data':json.dumps({'type':'call','title':'📞 Звонок — Мерет','body':'Нажмите, чтобы ответить','tag':'call-'+chat_id,'url':U+'?call='+chat_id})})
    B.wait_for_timeout(1200); B.goto(U); B.wait_for_timeout(900)
    nots=B.evaluate("navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(l=>l.map(n=>({t:n.title,b:n.body,ri:n.requireInteraction,a:n.actions.map(x=>x.title)})))")
    ok('ДайФу закрыт: телефон показал звонок с кнопками', any(x['t']=='Мерет' and x['b']=='Входящий звонок' and 'Нажмите' not in x['b'] and x['ri'] and x['a']==['Ответить','Отклонить'] for x in nots), nots)
    sync(A,B); B.goto(U+'?chat='+chat_id); B.wait_for_timeout(2500)
    ok('нажатие на уведомление открывает этот чат', B.is_visible('#chat') and 'Мерет' in B.inner_text('#chName') and 'chat=' not in B.url, B.url)
    # подписки на сервере стёрли (переезд на новый адрес): телефон сам возвращает свою при следующем запуске
    _d=db(B); _d['push_subs']=[]; B.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(_d)); B.goto(U); B.wait_for_timeout(2500)
    ok('стёртая подписка вернулась при запуске, ровно одна', len(db(B).get('push_subs',[]))==1, str(db(B).get('push_subs')))
    # выход отписывает телефон
    B.evaluate("APP_PUSH.off()"); B.wait_for_timeout(500); ok('при выходе подписка удаляется', not any(s['endpoint']=='https://fcm.example/send/xyz' for s in db(B).get('push_subs',[])))
    # функция notify ещё не подключена на сервере: понятное сообщение, а не «файл 19»
    B.evaluate("localStorage.setItem('fake.nofn','1')"); r=B.evaluate("APP_PUSH.enable()"); B.wait_for_timeout(400)
    ok('без функции notify — сообщение про неё', r is False and 'функция notify' in B.inner_text('#toast') and 'файл 19' not in B.inner_text('#toast'), B.inner_text('#toast'))
    B.evaluate("localStorage.removeItem('fake.nofn')")
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
