# Сколько процессорного времени тратит весь браузер (рисование тоже) на каждом экране веб-версии
import os
exec(open('scripts/test_websw.py',encoding='utf-8').read().split("try:\n")[0].replace('8873','8880'))
if os.environ.get('ROOT'): srv.terminate(); srv=subprocess.Popen(['python3','-m','http.server','8880','--directory',os.environ['ROOT']],stdout=-3,stderr=-3); time.sleep(.8)
def cpu():
    t={}
    for d in os.listdir('/proc'):
        if d.isdigit():
            try:
                c=open('/proc/%s/cmdline'%d).read()
                if 'perfmark' not in c and 'chrome' not in c: continue
                f=open('/proc/%s/stat'%d).read().rsplit(')',1)[1].split(); k='gpu' if 'type=gpu' in c else 'renderer' if 'type=renderer' in c else 'other'; t[k]=t.get(k,0)+(int(f[11])+int(f[12]))*10
            except Exception: pass
    return t
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); x=b.new_context(viewport={'width':1535,'height':702},device_scale_factor=1.25); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript')); x.route('**/__pic/**',lambda r:r.fulfill(path=P[sum(map(ord,r.request.url))%len(P)],content_type='image/jpeg'))
    A=x.new_page(); A.goto('http://127.0.0.1:8880/'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate(S2,2); A.reload(); A.wait_for_timeout(2500)
    def rest(n,ms=4000):
        A.wait_for_timeout(1500); a=cpu(); A.wait_for_timeout(ms); z=cpu(); f=A.evaluate("()=>new Promise(r=>{var n=0,t=performance.now();(function k(){n++;performance.now()-t<1000?requestAnimationFrame(k):r(n)})()})")
        an=A.evaluate("[...new Set(document.getAnimations().filter(a=>a.playState==='running').map(a=>(a.effect.target.id||a.effect.target.className||a.effect.target.nodeName)+'/'+a.animationName))].slice(0,8)")
        print('%-22s рисование %5d | страница %5d мс/с | кадров %d | %s'%(n,(z.get('gpu',0)-a.get('gpu',0))*1000/ms,(z.get('renderer',0)-a.get('renderer',0))*1000/ms,f,an))
    rest('Лента')
    for k in ('new','jobs','chats','comm','calls'): A.click('.wb-i[data-k=%s]'%k); rest(k)
    A.click('#webMe'); rest('Личная'); A.click('.wb-act[data-k=set]'); rest('Окно'); A.click('.ws-i[data-s=wallet]') if A.locator('.ws-i').count() else None; rest('Окно кошелёк'); A.keyboard.press('Escape'); A.click('#webBiz'); rest('Бизнес'); A.click('.wb-act[data-b=orders]'); rest('Пульт')
finally: srv.terminate()
