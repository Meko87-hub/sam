from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8779','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8779/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
S=lambda i,n,k:{"id":i,"owner":"u3","created_at":"2026-12-06T09:00:00Z","name":n,"kind":k,"items":[{"t":"Услуга","p":"30"}],"city":"Ашхабад","area":"Мир 2","mode":"place","about":"","hours":"","photo":""}
DB={"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],"people":[],"shops":[S('s1','Кафе «Айна»','cafe'),S('s2','Шаурма у Керима','fastfood'),S('s3','Сантехник Довлет','santeh')]}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("d=>{localStorage.setItem('fake.db',JSON.stringify(d));localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))}",DB)
        pg.reload(); pg.wait_for_timeout(900); pg.click('#orbSphere',force=True); pg.wait_for_timeout(500); pg.click('.orb-pl[data-go=comm]'); pg.wait_for_timeout(900); pg.click('#cmTabs button[data-tab=cat]'); pg.wait_for_timeout(200); return pg
    A=user()
    A=user(412,915)
    vh=A.evaluate("innerHeight")
    bot=A.evaluate("Math.round(document.getElementById('cmBody').getBoundingClientRect().bottom)")
    ok('список доходит до низа экрана', bot>=vh-1, (bot,vh))
    op0=A.evaluate("getComputedStyle(document.getElementById('orbSphere')).opacity")
    A.evaluate("document.getElementById('cmBody').scrollBy(0,700)"); A.wait_for_timeout(450)
    op1=A.evaluate("getComputedStyle(document.getElementById('orbSphere')).opacity")
    ok('при прокрутке сфера полупрозрачная', float(op0)==1 and float(op1)<0.6, (op0,op1)); A.screenshot(path='shots/cm_scroll.png')
    A.wait_for_timeout(1500); op2=A.evaluate("getComputedStyle(document.getElementById('orbSphere')).opacity")
    ok('после остановки снова обычная', float(op2)==1, op2)
    A.evaluate("document.getElementById('cmBody').scrollTo(0,1e6)"); A.wait_for_timeout(300)
    last=A.evaluate("Math.round([...document.querySelectorAll('.cm-tile')].pop().getBoundingClientRect().bottom)")
    top=A.evaluate("Math.round(document.getElementById('orbSphere').getBoundingClientRect().top)")
    ok('последняя плитка в конце выше сферы', last<top, (last,top)); A.screenshot(path='shots/cm_end.png')
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
