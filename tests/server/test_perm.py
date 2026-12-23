from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8820','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8820/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
STUB="""
(() => {
  let saved = null; window.__subs = 0;
  /* stub.fresh = телефон ещё ни о чём не спрашивал: все ответы «не решено» */
  try { if (localStorage.getItem('stub.fresh')) {
    const asked = {};
    const q = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = d => asked[d.name] ? q(d) : Promise.resolve({ state: 'prompt' });
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = c => gum(c).then(s => { if (c.audio) asked.microphone = 1; if (c.video) asked.camera = 1; return s; });
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' });
  } } catch (e) {}
  const fake = { endpoint: 'https://fcm.example/send/xyz', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }; }, unsubscribe() { saved = null; localStorage.removeItem('stub.sub'); return Promise.resolve(true); } };
  try { if (localStorage.getItem('stub.sub')) { saved = fake; } } catch (e) {}
  if (window.PushManager) {
    PushManager.prototype.subscribe = function () { saved = fake; localStorage.setItem('stub.sub','1'); localStorage.setItem('stub.count', String(+(localStorage.getItem('stub.count')||0)+1)); return Promise.resolve(fake); };
    PushManager.prototype.getSubscription = function () { return Promise.resolve(saved); };
  }
})();
"""
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    def user(perms,w=412,h=915,fresh=False):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,permissions=perms); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script(STUB)
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1'); localStorage.setItem('auth.test','true');"+("localStorage.setItem('stub.fresh','1');" if fresh else '')); pg.reload(); pg.wait_for_timeout(1200); return pg
    def register(pg,mail):
        if pg.is_visible('#auLogin'): pg.click('#auNew'); pg.wait_for_timeout(200)
        else: pg.evaluate("APP_AUTH.open({join:true})"); pg.wait_for_timeout(300)
        pg.fill('#auEmail',mail); (pg.is_checked('#auTerms') or pg.check('#auTerms')); pg.click('#auGo'); pg.wait_for_timeout(400)
        pg.fill('#auOtp','123456'); pg.wait_for_timeout(600); pg.fill('#auPNew','Mekan2026'); pg.wait_for_timeout(80); pg.click('#auPGo'); pg.wait_for_timeout(600)
        pg.click('#auCountry .au-chip >> nth=0'); pg.wait_for_timeout(300); (pg.locator('#auRegion .au-chip').count() and pg.click('#auRegion .au-chip >> nth=0')); pg.wait_for_timeout(300); pg.click('#auCity .au-chip >> nth=0'); pg.wait_for_timeout(300); pg.click('#auDone'); pg.wait_for_timeout(1800)
    def login(pg,mail):
        pg.fill('#auLEmail',mail); pg.fill('#auLPass','Mekan2026'); pg.wait_for_timeout(80)
        with pg.expect_navigation(): pg.click('#auLGo')
        pg.wait_for_timeout(2500)
    def logout(pg):
        pg.evaluate("APP_AUTH.logout()"); pg.wait_for_timeout(500)
        with pg.expect_navigation(): pg.click('#outYes')
        pg.wait_for_timeout(1500)
    # ---- новый человек, телефон ещё ничего не спрашивал
    A=user(['microphone','camera'],fresh=True); register(A,'mekan@test.tm')
    ok('после регистрации окно «Разрешения» показано один раз', A.is_visible('#auPerm'))
    ok('в окне три пункта: микрофон, камера, уведомления', A.locator('#auPerms .au-pm').count()==3 and A.locator('#auPerms [data-p=cam]').count()==1 and 'Камера' in A.inner_text('#auPerms [data-p=cam]'))
    ok('подсказка про «Только в этот раз»', 'Только в этот раз' in A.inner_text('#auPerm'))
    A.screenshot(path='/home/claude/wip/perm.png')
    A.click('#auPermGo'); A.wait_for_timeout(2500)
    st={k:A.locator('#auPerms [data-p=%s] em'%k).inner_text() for k in ('mic','cam','push')}
    ok('микрофон и камера получены одним вопросом', st['mic']=='Разрешено' and st['cam']=='Разрешено', str(st))
    if A.inner_text('#auPermGo')=='Готово': A.click('#auPermGo')
    A.wait_for_timeout(600)
    ok('окно закрыто, отметка «спрошено» стоит', A.is_hidden('#auPerm') and A.evaluate("localStorage.getItem('perm.asked')")=='true')
    A.reload(); A.wait_for_timeout(1800); ok('при следующем запуске окна нет', A.is_hidden('#auth') or A.is_hidden('#auPerm'))
    # ---- выход и вход: ничего не спрашиваем заново
    logout(A)
    ok('после выхода отметка «спрошено» сохранилась', A.evaluate("localStorage.getItem('perm.asked')")=='true')
    login(A,'mekan@test.tm')
    ok('ПОСЛЕ ВХОДА окно «Разрешения» не появляется', A.is_hidden('#auPerm') and A.evaluate("APP_SERVER.registered()") is True)
    A.evaluate("APP_CHAT.open()"); A.wait_for_timeout(700)
    logout(A); login(A,'mekan@test.tm'); ok('и после второго входа тоже', A.is_hidden('#auPerm'))
    # ---- человек отложил плашку уведомлений: после выхода и входа она не возвращается
    L=user(['microphone','camera'],fresh=True); register(L,'later@test.tm')
    if L.is_visible('#auPerm'): L.click('#auPermSkip'); L.wait_for_timeout(400)
    L.evaluate("APP_CHAT.open()"); L.wait_for_timeout(800)
    ok('уведомления ещё не спрашивали: плашка есть', L.is_visible('#pushBar'))
    L.click('#pushLater'); L.wait_for_timeout(300); ok('«позже» убирает плашку', L.is_hidden('#pushBar'))
    L.evaluate("APP_NAV.back()"); logout(L); login(L,'later@test.tm'); L.evaluate("APP_CHAT.open()"); L.wait_for_timeout(900)
    ok('ПОСЛЕ ВХОДА отложенная плашка не возвращается', L.is_hidden('#pushBar'))
    # ---- телефон уже всё разрешил: окно не показываем совсем, уведомления включаются сами
    G=user(['notifications','microphone','camera']); register(G,'ready@test.tm')
    ok('всё уже разрешено: окна «Разрешения» нет', G.is_hidden('#auPerm') and G.evaluate("localStorage.getItem('perm.asked')")=='true')
    G.reload(); G.wait_for_timeout(2500)
    gid=G.evaluate("APP_SERVER.myId()"); subs=[x for x in D(G).get('push_subs',[]) if x.get('person')==gid]
    ok('уведомления подписались сами, без вопроса', len(subs)==1 and G.evaluate("localStorage.getItem('stub.sub')")=='1', str(len(subs)))
    G.evaluate("APP_CHAT.open()"); G.wait_for_timeout(700); ok('плашки «Включите уведомления» нет', G.is_hidden('#pushBar'))
    G.evaluate("APP_NAV.back()"); logout(G)
    ok('при выходе подписка снята (чужие уведомления не придут)', G.evaluate("localStorage.getItem('stub.sub')") is None and len([x for x in D(G).get('push_subs',[]) if x.get('person')==gid])==0)
    login(G,'ready@test.tm'); G.wait_for_timeout(1500)
    ok('ПОСЛЕ ВХОДА уведомления включились сами', len([x for x in D(G).get('push_subs',[]) if x.get('person')==gid])==1)
    G.evaluate("APP_CHAT.open()"); G.wait_for_timeout(700)
    ok('ПОСЛЕ ВХОДА плашки «Включите уведомления» нет', G.is_hidden('#pushBar'))
    ok('окна «Разрешения» тоже нет', G.is_hidden('#auPerm'))
    # ---- планшет: окно разрешений помещается
    T=user(['microphone','camera'],800,1280,fresh=True); register(T,'tab@test.tm'); bx=T.locator('#auPermGo').bounding_box()
    ok('планшет: окно разрешений на экране', T.is_visible('#auPerm') and bx and bx['y']+bx['height']<=1280 and bx['x']>=0 and bx['x']+bx['width']<=800, str(bx))
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
