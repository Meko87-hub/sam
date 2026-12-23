from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8821','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8821/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
# каждый кадр записываем, видно ли приложение без окна входа
WATCH="""
(() => { window.__seen = { app: 0, wait: 0, auth: 0, frames: 0 };
  const tick = () => { const h = document.documentElement, a = document.getElementById('auth'), app = document.getElementById('app');
    if (app) { window.__seen.frames++; const authOn = a && !a.hidden, wait = h.classList.contains('au-wait');
      if (wait) window.__seen.wait++; if (authOn) window.__seen.auth++; if (!wait && !authOn) window.__seen.app++; }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick); })();
"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(test=True,w=412,h=915):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script(WATCH)
        if test: ctx.add_init_script("try{localStorage.setItem('auth.test','true')}catch(e){}")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1'); localStorage.setItem('perm.asked','true');"+("localStorage.setItem('auth.test','true');" if test else '')); return pg
    A=user(); A.reload(); A.wait_for_timeout(2200)
    s=A.evaluate("window.__seen")
    ok('новый человек: приложение не мелькнуло ни в одном кадре', s['app']==0 and s['wait']>0 and s['auth']>0, str(s))
    ok('открыт экран входа, заставка снята', A.is_visible('#auLogin') and not A.evaluate("document.documentElement.classList.contains('au-wait')"))
    ok('окно входа появилось сразу, без проявления', A.evaluate("getComputedStyle(document.getElementById('auth')).animationName")=='none')
    ok('под окном входа ничего не просвечивает', A.evaluate("(function(){var e=document.elementFromPoint(200,60);return !!(e&&e.closest('#auth'));})()") and A.evaluate("getComputedStyle(document.getElementById('auth')).opacity")=='1')
    ok('клавиатура не выскакивает: поля не в фокусе', A.evaluate("document.activeElement && document.activeElement.tagName")!='INPUT')
    A.screenshot(path='/home/claude/wip/start_login.png')
    # регистрация и обычный запуск вошедшего человека
    A.click('#auNew'); A.fill('#auEmail','mekan@test.tm'); A.check('#auTerms'); A.click('#auGo'); A.wait_for_timeout(400); A.fill('#auOtp','123456'); A.wait_for_timeout(600); A.fill('#auPNew','Mekan2026'); A.wait_for_timeout(80); A.click('#auPGo'); A.wait_for_timeout(600)
    A.click('#auCountry .au-chip >> nth=0'); A.wait_for_timeout(300); (A.locator('#auRegion .au-chip').count() and A.click('#auRegion .au-chip >> nth=0')); A.wait_for_timeout(300); A.click('#auCity .au-chip >> nth=0'); A.wait_for_timeout(300); A.click('#auDone'); A.wait_for_timeout(1800)
    A.reload(); A.wait_for_timeout(2000); s=A.evaluate("window.__seen")
    ok('вошедший человек: заставки и окна входа нет, приложение сразу', s['wait']==0 and s['auth']==0 and s['app']>0 and A.is_hidden('#auth'), str(s))
    ok('у вошедшего приложение видно', A.evaluate("getComputedStyle(document.getElementById('app')).visibility")=='visible')
    # выход: экран входа без мелькания ленты
    A.evaluate("APP_AUTH.logout()"); A.wait_for_timeout(500)
    with A.expect_navigation(): A.click('#outYes')
    A.wait_for_timeout(2200); s=A.evaluate("window.__seen")
    ok('ПОСЛЕ ВЫХОДА лента не мелькает перед экраном входа', s['app']==0 and s['auth']>0, str(s))
    ok('после выхода: вход с запомненной почтой, без клавиатуры', A.is_visible('#auLogin') and A.input_value('#auLEmail')=='mekan@test.tm' and A.evaluate("document.activeElement.tagName")!='INPUT')
    A.fill('#auLPass','Mekan2026'); A.wait_for_timeout(80)
    with A.expect_navigation(): A.click('#auLGo')
    A.wait_for_timeout(2200); s=A.evaluate("window.__seen")
    ok('после входа приложение открывается без заставки', s['wait']==0 and s['app']>0 and A.is_hidden('#auth'), str(s))
    # сервер молчит: заставка не висит вечно
    N=user(); N.evaluate("localStorage.setItem('fake.offline','1')"); N.reload(); N.wait_for_timeout(10500)
    ok('нет связи: через 9 секунд заставка уходит сама', not N.evaluate("document.documentElement.classList.contains('au-wait')"))
    # автотесты без входа (гости) заставку не видят
    G=user(test=False); G.reload(); G.wait_for_timeout(1500); s=G.evaluate("window.__seen")
    ok('режим автотестов: заставки нет, приложение доступно', s['wait']==0 and s['app']>0)
    # планшет
    T=user(w=800,h=1280); T.reload(); T.wait_for_timeout(2200); s=T.evaluate("window.__seen"); bx=T.locator('#auth > .au-box').first.bounding_box()
    ok('планшет: без мелькания, окно по центру', s['app']==0 and bx and abs(bx['x']+bx['width']/2-400)<3, str(s))
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
