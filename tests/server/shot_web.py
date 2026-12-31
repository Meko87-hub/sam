# Главные экраны приложения на ноутбуке: python3 shot_web.py [ширина высота метка]
import subprocess,time,sys,json,re
from playwright.sync_api import sync_playwright
W,H,TAG=(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]) if len(sys.argv)>3 else (1440,900,'w')
F=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read().replace("publicUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' +","publicUrl: '/__pic/' +"); srv=subprocess.Popen(['python3','-m','http.server','8869','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(.8)
SEED=open('scripts/web_seed.js',encoding='utf-8').read()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); x=b.new_context(viewport={'width':W,'height':H}); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript'))
    def pic(r):
        m=re.search(r'0{8,}([0-9a-f]+)_',r.request.url); n=int(m.group(1),16) if m else 0; f='video/src/%02d.jpeg'%n if 1<=n<=52 else 'video/src/03.jpeg'; r.fulfill(path=f,content_type='image/jpeg')
    x.route(re.compile(r'_1600x900'),pic)
    A=x.new_page(); er=[]; A.on('pageerror',lambda e:er.append(str(e)[:200])); A.goto('http://127.0.0.1:8869/'); A.wait_for_timeout(1200); print('seed:',A.evaluate(SEED)); A.reload(); A.wait_for_timeout(1800)
    def s(n): A.screenshot(path='wip/%s_%s.png'%(TAG,n))
    s('feed')
    for n,js in (('comm',"APP_WEB.go('new')"),('trend',"document.querySelector('#cmTabs [data-tab=trend]').click()"),('ad',"document.querySelector('.cm-adc').click()"),('jobs',"APP_WEB.go('jobs')"),('rooms',"APP_WEB.go('comm')"),('people',"APP_WEB.go('chats')"),('chat',"document.querySelector('#peList .pe-row').click()"),('me',"APP_WEB.go('me')"),('post',"document.getElementById('webAdd').click()"),('settings',"APP_WEB.go('set')"),('orders',"APP_WEB.go('orders')")):
        try: A.evaluate(js); A.wait_for_timeout(1300); s(n)
        except Exception as e: print(n,str(e)[:160])
        print('ошибки:',er)
finally: srv.terminate()
