# Страницы людей и дел на ноутбуке: своя, чужая, дело глазами гостя и хозяина
import subprocess,time,sys,json,glob
from playwright.sync_api import sync_playwright
W,H,T=(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]) if len(sys.argv)>3 else (1440,900,'p')
F=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read().replace("publicUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' +","publicUrl: '/__pic/' +")
SEED=open('scripts/web_seed.js',encoding='utf-8').read(); srv=subprocess.Popen(['python3','-m','http.server','8871','--directory','sam'],stdout=-3,stderr=-3); time.sleep(.8)
P=sorted(glob.glob('video/src/*.jpeg'))
S2="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db')),u=(JSON.parse(localStorage.getItem('sam.session')||'null')||{}).id;
if(!d.people.some(function(x){return x.id===u}))d.people.push({id:u,handle:'meko_dad',name:'Меко',city:'Алматы',about:'',photo:'',tags:[],seen_at:new Date().toISOString(),created_at:new Date().toISOString()});var base=d.posts.slice(0,7);base.forEach(function(p,i){var q=JSON.parse(JSON.stringify(p));q.id='m'+i;q.author=q.person=u;d.posts.push(q);});
function shop(id,o,n){return {id:id,owner:o,created_at:'2026-12-01T01:00:00.000Z',name:n,kind:'cafe',items:[{t:'Плов',p:'3000',c:'KZT'},{t:'Манты',p:'2500',c:'KZT'},{t:'Лагман',p:'2800',c:'KZT'},{t:'Самса',p:'600',c:'KZT'},{t:'Чай с травами'}],country:'Казахстан',city:'Алматы',area:'у парка',mode:'place',about:'Домашняя кухня рядом с парком. Готовим к семейным праздникам и на вынос.',hours:'каждый день 9–21',photo:'',places:['food:Кафе и рестораны › Национальная кухня']}}
d.shops=d.shops||[];d.shops.push(shop('shA','p2','Кафе «Айна»'));if(window.__own){d.shops.push(shop('shM',u,'Кафе «Мой дом»'));}
var q=JSON.parse(JSON.stringify(base[0]));q.id='sh1';q.shop='shA';d.posts.push(q);localStorage.setItem('fake.db',JSON.stringify(d));return u})()"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); x=b.new_context(viewport={'width':W,'height':H}); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript'))
    x.route('**/__pic/**',lambda r:r.fulfill(path=P[sum(map(ord,r.request.url))%len(P)],content_type='image/jpeg'))
    A=x.new_page(); er=[]; A.on('pageerror',lambda e:er.append(str(e)[:200])); U='http://127.0.0.1:8871/'; A.goto(U); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate('window.__own=1'); u=A.evaluate(S2); A.reload(); A.wait_for_timeout(1500)
    A.click('.wb-i[data-k=me]'); A.wait_for_timeout(1800); A.screenshot(path='wip/%s_me.png'%T)
    A.evaluate("document.getElementById('pfBody').scrollTop=400"); A.wait_for_timeout(300); A.screenshot(path='wip/%s_me2.png'%T)
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); sh={s['id']:s for s in d['shops']}
    A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(500); A.locator('.fd-card .fd-ava, .fd-card .fd-side button').first.click(); A.wait_for_timeout(1800); A.screenshot(path='wip/%s_other.png'%T)
    A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(300); A.evaluate("s=>window.APP_BIZ.view(s)",sh['shA']); A.wait_for_timeout(1800); A.screenshot(path='wip/%s_biz.png'%T)
    A.click('.wb-i[data-k=me]'); A.wait_for_timeout(400); A.evaluate("s=>window.APP_BIZ.view(s)",sh['shM']); A.wait_for_timeout(1800); A.screenshot(path='wip/%s_own.png'%T)
    A.wait_for_timeout(100); A.evaluate("document.getElementById('bvEditP').click()"); A.wait_for_timeout(1000); A.screenshot(path='wip/%s_edit.png'%T)
    print('ошибки:',er)
finally: srv.terminate()
