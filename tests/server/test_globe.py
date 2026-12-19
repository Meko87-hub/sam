from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8851','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    def open_(args):
        b=p.chromium.launch(channel='chrome',args=['--no-sandbox']+args)
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto('http://localhost:8851/index.html'); pg.wait_for_timeout(200); pg.evaluate("localStorage.setItem('orb.told','true')"); pg.reload(); pg.wait_for_timeout(1200); pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(2200); return b,pg
    S=lambda pg: json.loads(pg.evaluate("JSON.stringify(APP_GLOBE._state())"))
    b,pg=open_(['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    s=S(pg); ok('шар живой, снимки загружены', s['live'] and s['ready']==3 and s['running'], s)
    px=pg.evaluate("(()=>{var c=document.querySelector('.globe3d-cv'),g=c.getContext('webgl');APP_GLOBE._state();var a=new Uint8Array(4);return c.width})()")
    y0=S(pg)['yaw']; pg.wait_for_timeout(1000); y1=S(pg)['yaw']; ok('сам вращается', y1<y0, (y0,y1))
    box=pg.locator('.globe3d').bounding_box(); cx=box['x']+box['width']/2; cy=box['y']+box['height']*0.2
    pg.mouse.move(cx-50,cy); pg.mouse.down(); pg.mouse.move(cx,cy,steps=4); pg.mouse.move(cx+50,cy,steps=4); y2=S(pg)['yaw']; pg.mouse.up()
    ok('палец вправо поворачивает шар', y2<y1-0.3, (y1,y2))
    pg.wait_for_timeout(300); v=S(pg)['vel']; ok('после броска есть инерция', abs(v)>0.05, v)
    pg.wait_for_timeout(4000); v=S(pg)['vel']; ok('возвращается к своему ходу', abs(v)<0.1, v)
    ok('жест по вертикали не захвачен', pg.evaluate("getComputedStyle(document.querySelector('.globe3d-cv')).touchAction")=='pan-y')
    pg.click('#pfSettings'); pg.wait_for_timeout(700); a=S(pg)['yaw']; pg.wait_for_timeout(700); c=S(pg)['yaw']
    ok('под настройками стоит (батарея)', a==c and not S(pg)['running'], (a,c))
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(700); ok('после возврата снова идёт', S(pg)['running'])
    ok('старая Земля скрыта', not pg.is_visible('.pf-space'))
    pg.click('#pfEdit'); pg.wait_for_timeout(400); ok('карандаш работает', pg.is_visible('#meName')); pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(400)
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(700); ok('в ленте шар стоит', not S(pg)['running'])
    b.close()
    b,pg=open_(['--disable-gpu','--disable-3d-apis'])
    ok('без 3D: прежняя Земля из-за края', pg.evaluate("document.querySelector('.globe3d').classList.contains('flat')") and pg.is_visible('.pf-space') and not pg.is_visible('.pf-globe'))
    pg.screenshot(path='shots/globe_flat.png'); b.close()
finally: srv.terminate()
print('ошибки страницы:',errs); print('ИТОГ:', 'BAD '+str(bad) if bad else 'всё ok')
