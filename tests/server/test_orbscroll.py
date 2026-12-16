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
        pg.reload(); pg.wait_for_timeout(900); pg.click('#orbSphere',force=True); pg.wait_for_timeout(500); pg.click('.orb-pl[data-go=comm]'); pg.wait_for_timeout(900); return pg
    A=user()
    A=user(412,915); vh=A.evaluate("innerHeight")
    def openv(where):
        A.click('#orbSphere',force=True); A.wait_for_timeout(450); A.click(f'.orb-pl[data-go={where}]'); A.wait_for_timeout(800)
    def vis_page(): return A.evaluate("[...document.querySelectorAll('section.page')].filter(s=>!s.hidden).map(s=>s.id).pop()")
    for w in ['comm','chats','me']:
        openv(w); pid=vis_page()
        body=A.evaluate(f"(()=>{{const b=document.querySelector('#{pid} > .page-body:not([hidden])');return b?Math.round(b.getBoundingClientRect().bottom):-1}})()")
        ok(f'{w} ({pid}): список до низа экрана', body>=vh-1, (body,vh))
        op0=A.evaluate("+getComputedStyle(document.getElementById('orbSphere')).opacity")
        A.evaluate(f"document.querySelector('#{pid} > .page-body').scrollBy(0,300)"); A.wait_for_timeout(450)
        op1=A.evaluate("+getComputedStyle(document.getElementById('orbSphere')).opacity")
        sh=A.evaluate(f"(()=>{{const b=document.querySelector('#{pid} > .page-body');return b.scrollHeight>b.clientHeight}})()")
        ok(f'{w}: сфера полупрозрачная при прокрутке', (op1<0.6 and op0==1) or not sh, (op0,op1,sh)); A.screenshot(path=f'shots/os_{w}.png'); A.wait_for_timeout(1200)
    # дела: кнопка «Новый запрос» над сферой
    A.evaluate("document.getElementById('dockDeals')&&document.getElementById('dockDeals').click()"); A.wait_for_timeout(700)
    if A.evaluate("!document.getElementById('deals').hidden"):
        btn=A.evaluate("Math.round(document.getElementById('dNew').getBoundingClientRect().bottom)"); top=A.evaluate("Math.round(document.getElementById('orbSphere').getBoundingClientRect().top)")
        ok('дела: кнопка над сферой', btn<top, (btn,top)); A.screenshot(path='shots/os_deals.png')
    openv('feed'); A.evaluate("document.getElementById('fdList').scrollBy(0,400)"); A.wait_for_timeout(300)
    ok('лента: сфера полупрозрачная при листании', A.evaluate("+getComputedStyle(document.getElementById('orbSphere')).opacity")<0.6)
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
