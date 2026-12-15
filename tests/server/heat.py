from playwright.sync_api import sync_playwright
import subprocess, time, json, sys
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8797','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); c=b.new_context(viewport={'width':390,'height':844}); c.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    A=c.new_page(); A.goto('http://localhost:8797/index.html'); A.evaluate("localStorage.setItem('orb.told','true')"); A.reload(); A.wait_for_timeout(2500)
    r=A.evaluate("""()=>{const out={};for(const a of document.getAnimations()){const t=a.effect&&a.effect.target;if(!t)continue;const vis=t.getClientRects().length>0&&getComputedStyle(t).visibility!=='hidden';const k=(a.animationName||a.constructor.name)+' @'+(t.id||t.className||t.tagName)+(vis?'':' [скрыт]');out[k]=(out[k]||0)+1;}return out;}""")
    for k,v in sorted(r.items()): print(v,k)
    def meas(lbl, js=''):
        if js: A.evaluate(js)
        A.wait_for_timeout(300); cdp=c.new_cdp_session(A); cdp.send('Performance.enable'); m1={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}; A.wait_for_timeout(3000); m2={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
        print(lbl, 'стиль/с', round((m2['RecalcStyleCount']-m1['RecalcStyleCount'])/3), 'задачи мс/с', round((m2['TaskDuration']-m1['TaskDuration'])*1000/3))
    meas('лента')
    meas('без сферы', "document.getElementById('orbSphere').style.animation='none'")
    meas('и без космоса', "document.querySelectorAll('.cosmos *').forEach(e=>e.style.animation='none');document.styleSheets[0].insertRule('.cosmos *::after,.cosmos *::before{animation:none!important}',0)")
    A.evaluate("location.reload()"); A.wait_for_timeout(2500)
    meas('сообщества', "window.APP_FEED.go('comm')")
    meas('без движения неба', "document.querySelector('.cosmos > .pf-sky').style.animation='none'")
    meas('и без кометы', "document.querySelectorAll('.cosmos .pf-sky b').forEach(e=>e.style.animation='none')")
    meas('сообщества без космоса', "document.querySelectorAll('.cosmos *').forEach(e=>e.style.animation='none');document.styleSheets[0].insertRule('.cosmos *::after,.cosmos *::before{animation:none!important}',0)")
    meas('и без сферы', "document.getElementById('orbSphere').style.animation='none'")
    cdp=c.new_cdp_session(A); cdp.send('Performance.enable'); m1={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}; A.wait_for_timeout(5000); m2={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
    for k in ['TaskDuration','LayoutCount','RecalcStyleCount','ScriptDuration']: print(k, round(m2[k]-m1[k],3))
    if len(sys.argv)>1: A.screenshot(path='shots/heat.png')
finally: srv.terminate()
