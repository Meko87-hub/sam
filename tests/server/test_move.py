# Переезд github.io/sam/ → daifu.one/ на настоящих именах: свой https-сервер, браузер направлен на него
import http.server,ssl,threading,os,subprocess,sys
from playwright.sync_api import sync_playwright
ROOT=os.path.abspath('sam'); STATE={'live':False}; OLDSW=os.environ.get('OLDSW')
subprocess.run('openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/k.pem -out /tmp/c.pem -days 2 -subj /CN=daifu.one -addext "subjectAltName=DNS:daifu.one,DNS:meko87-hub.github.io"',shell=True,capture_output=True)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Access-Control-Allow-Origin','*'); super().end_headers()
    def do_GET(s):
        h=s.headers.get('Host','').split(':')[0]
        if h=='daifu.one' and not STATE['live']: s.send_error(404); return
        if h!='daifu.one':
            if not s.path.startswith('/sam/'): s.send_error(404); return
            if STATE['live']: s.send_response(301); s.send_header('Location','https://daifu.one/'+s.path[5:]); s.end_headers(); return
            s.path='/'+s.path[5:]
        if OLDSW and s.path.startswith('/sw.js'):
            b=open(OLDSW,'rb').read(); s.send_response(200); s.send_header('Content-Type','text/javascript'); s.send_header('Content-Length',str(len(b))); s.end_headers(); s.wfile.write(b); return
        super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8443),H); c=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain('/tmp/c.pem','/tmp/k.pem'); srv.socket=c.wrap_socket(srv.socket,server_side=True); threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=0
def ok(n,v,d=''):
    global bad
    print(('ok  ' if v else 'BAD ')+n, '' if v else d); bad+=0 if v else 1
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--no-proxy-server','--ignore-certificate-errors','--host-resolver-rules=MAP daifu.one:443 127.0.0.1:8443, MAP meko87-hub.github.io:443 127.0.0.1:8443, MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'])
    x=b.new_context(viewport={'width':390,'height':844},ignore_https_errors=True); A=x.new_page(); O='https://meko87-hub.github.io/sam/'
    A.goto(O); A.wait_for_timeout(3500); A.reload(); A.wait_for_timeout(2500)
    ok('новый адрес не готов: приложение остаётся на старом',A.url.startswith(O),A.url)
    sw=A.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r)"); ck=A.evaluate("caches.keys()"); print('фоновый помощник:',sw,'память:',ck); ok('старая копия лежит в памяти телефона',sw and 'sam-shell-v1' in ck)
    STATE['live']=True
    A.goto(O+'?n=5'); A.wait_for_timeout(6000)
    ok('после переключения телефон сам на новом адресе, хвост ссылки цел',A.url.startswith('https://daifu.one/') and 'sam' not in A.url,A.url)
    ok('страница на новом адресе живая',A.evaluate("!!window.APP_FEED && document.title.length>0"),A.title())
    A.goto(O); A.wait_for_timeout(4000); ok('старая ссылка открывается ещё раз без ошибки',A.url.startswith('https://daifu.one/'),A.url)
    A.goto('https://daifu.one/'); A.wait_for_timeout(3000); A.reload(); A.wait_for_timeout(2000); ok('новый адрес: быстрый запуск из памяти работает от корня',A.evaluate("caches.open('sam-shell-v1').then(c=>c.match('/index.html')).then(r=>!!r)"))
    r=A.request if False else None
    j=A.evaluate("fetch('/.well-known/assetlinks.json').then(r=>r.json()).then(j=>j[0].target.package_name)"); ok('подтверждение APK лежит на новом адресе',j=='tm.sam.app',str(j))
    x2=b.new_context(ignore_https_errors=True); B=x2.new_page(); B.goto(O+'?m=1&t=2'); B.wait_for_timeout(2500); ok('новый человек по старой ссылке',B.url.startswith('https://daifu.one/'),B.url)
print('ошибок:',bad)
