# Мгновенный запуск: приложение открывается из памяти без сети и само подхватывает новую версию.
from playwright.sync_api import sync_playwright
import subprocess, time, shutil, os, re
SRC='/home/claude/sam'; DST='/tmp/sam_shell'
shutil.rmtree(DST,ignore_errors=True); shutil.copytree(SRC,DST,ignore=shutil.ignore_patterns('.git','android','node_modules','shots'))
FAKE=open(SRC+'/tests/server/fake_supabase.js',encoding='utf-8').read(); open(DST+'/js/vendor/supabase.js','w',encoding='utf-8').write(FAKE)
def serve(): 
    p=subprocess.Popen(['python3','-m','http.server','8871','--bind','127.0.0.1','--directory',DST],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8); return p
srv=serve(); U='http://127.0.0.1:8871/index.html'; bad=0
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844}); ctx.grant_permissions(['notifications'])
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(U); pg.wait_for_timeout(2500); pg.evaluate("localStorage.setItem('orb.told','true')")
    ok('помощник телефона включён', pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!(r&&r.active))"))
    pg.reload(); pg.wait_for_timeout(2500)
    keys=pg.evaluate("caches.open('sam-shell-v1').then(c=>c.keys()).then(k=>k.map(x=>new URL(x.url).pathname+new URL(x.url).search))")
    ok('страница, стили и скрипты лежат в памяти', any(k=='/index.html' for k in keys) and any('/css/app.css?v=' in k for k in keys) and any('/js/app.js?v=' in k for k in keys) and len(keys)>20, len(keys))
    ok('файл установки и условия в память не попадают', not any('download' in k or 'terms' in k for k in keys))
    srv.terminate(); srv.wait(); time.sleep(0.5)
    pg.goto(U); pg.wait_for_timeout(2500)
    ok('без сети приложение открывается из памяти', pg.locator('#app').count()==1 and pg.evaluate("!!window.APP_FEED && !!window.APP_ROOMS"), errs[:2])
    pg.goto(U+'?r=aa000000-0000-4000-8000-000000000001'); pg.wait_for_timeout(1500); ok('и по ссылке с параметром тоже', pg.evaluate("!!window.APP_FEED"))
    # новая версия на сервере
    html=open(DST+'/index.html',encoding='utf-8').read(); old=re.search(r'\?v=(\d{6,})',html).group(1); new=str(int(old)+1)
    open(DST+'/index.html','w',encoding='utf-8').write(html.replace('?v='+old,'?v='+new).replace('</body>','<meta name="probe" content="v2"></body>'))
    srv=serve()
    pg.goto(U); pg.wait_for_timeout(5000)
    ok('новая версия подхватилась сама (без действий человека)', pg.evaluate("!!document.querySelector('meta[name=probe]')"))
    pg.goto(U); pg.wait_for_timeout(2500)
    keys=pg.evaluate("caches.open('sam-shell-v1').then(c=>c.keys()).then(k=>k.map(x=>new URL(x.url).search))")
    ok('файлы прошлой версии убраны из памяти', not any(('v='+old) in k for k in keys) and any(('v='+new) in k for k in keys), [k for k in keys if old in k][:3])
    ok('перезагрузка была одна, без зацикливания', pg.evaluate("performance.getEntriesByType('navigation').length")==1)
    b.close()
finally:
    srv.terminate()
print('ошибки страницы:',errs[:3]); print('ИТОГ:', 'BAD '+str(bad) if bad else 'всё ok')
