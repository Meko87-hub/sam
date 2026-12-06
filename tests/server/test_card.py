from playwright.sync_api import sync_playwright
import re, subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8773','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8773/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def people(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}').get('people',[])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user():
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400); return pg
    # 1. подробное фото: сжимается и страница уходит
    A=user(); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(200); A.click('.pf-main'); A.wait_for_timeout(200)
    with A.expect_file_chooser() as fc: A.click('#meAva')
    fc.value.set_files('shots/noise.jpg'); A.wait_for_timeout(900)
    n=A.evaluate("JSON.parse(localStorage.getItem('me.profile')).photo.length"); ok('подробное фото сжато до предела сервера', 1000<n<=60000, str(n))
    A.fill('#meName','Сельби'); A.fill('#meHandle','slbi_xm'); A.wait_for_timeout(2600)
    pp=people(A); ok('страница с фото дошла до сервера', len(pp)==1 and pp[0]['handle']=='slbi_xm' and len(pp[0]['photo'])==n, A.inner_text('#meInfo'))
    ok('подпись: вас можно найти', 'найти как @slbi_xm' in A.inner_text('#meHandleNote'), A.inner_text('#meHandleNote'))
    # 2. страница прежней версии с тяжёлым фото: чинится сама при запуске
    B=user()
    big=B.evaluate("(()=>{const c=document.createElement('canvas');c.width=c.height=320;const x=c.getContext('2d'),d=x.createImageData(320,320);for(let i=0;i<d.data.length;i++)d.data[i]=Math.random()*255;x.putImageData(d,0,0);return c.toDataURL('image/jpeg',0.95)})()")
    ok('заготовка тяжелее предела', len(big)>70000, str(len(big)))
    B.evaluate("([p,db])=>{localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',photo:p,tags:[],synced:''}));localStorage.setItem('fake.db',db)}",[big,A.evaluate("localStorage.getItem('fake.db')")])
    B.reload(); B.wait_for_timeout(5000)
    pp=people(B); mine=[x for x in pp if x['handle']=='meko_dad']
    ok('старая страница с тяжёлым фото ушла сама, без захода в настройки', len(mine)==1 and 0<len(mine[0]['photo'])<=60000, str([len(x['photo']) for x in mine]))
    B.evaluate("document.getElementById('dockPeople').click()"); B.wait_for_timeout(400); ok('поиск открыт, заслонки нет', B.is_hidden('#peGate'))
    B.fill('#peQ','slbi'); B.wait_for_timeout(800); ok('находит по началу имени с подчёркиванием', B.locator('.pe-row').count()==1 and 'Сельби' in B.inner_text('.pe-row'))
    B.fill('#peQ','@slbi_xm'); B.wait_for_timeout(800); ok('находит по полному @имени', B.locator('.pe-row').count()==1)
    # 3. сервер недоступен: честная строка и повтор
    C=user(); C.evaluate("localStorage.setItem('fake.offline','1')"); C.evaluate("document.getElementById('meBtn').click()"); C.wait_for_timeout(200); C.click('.pf-main'); C.fill('#meName','Айка'); C.fill('#meHandle','ayka_test'); C.wait_for_timeout(2600)
    print('  строки:', C.inner_text('#meHandleNote'), '|', C.inner_text('#meInfo'))
    ok('без связи: человеку сказано, что страница не ушла', 'связ' in (C.inner_text('#meHandleNote')+C.inner_text('#meInfo')).lower())
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
