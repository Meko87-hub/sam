# Веб-версия: переключатель «личная страница / бизнес» под логотипом
import subprocess,time,sys,glob,json
from playwright.sync_api import sync_playwright
F=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read(); SEED=open('scripts/web_seed.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8873','--directory','sam'],stdout=-3,stderr=-3); time.sleep(.8); bad=0
P=sorted(glob.glob('video/src/*.jpeg'))
if P: F=F.replace("publicUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' +","publicUrl: '/__pic/' +")
def ok(n,v,d=''):
    global bad
    print(('ok  ' if v else 'BAD ')+n,'' if v else d); bad+=0 if v else 1
S2="""(own)=>{var d=JSON.parse(localStorage.getItem('fake.db')),u=(JSON.parse(localStorage.getItem('sam.session')||'null')||{}).id;
if(!d.people.some(function(x){return x.id===u}))d.people.push({id:u,handle:'meko_dad',name:'Меко',city:'Алматы',about:'',photo:'',tags:[],seen_at:new Date().toISOString(),created_at:new Date().toISOString()});
function shop(id,o,n){return {id:id,owner:o,created_at:'2026-12-01T01:00:00.000Z',name:n,kind:'cafe',items:[{t:'Плов',p:'3000',c:'KZT'}],country:'Казахстан',city:'Алматы',area:'у парка',mode:'place',about:'Домашняя кухня рядом с парком.',hours:'каждый день 9–21',photo:'',places:['food:Кафе и рестораны › Национальная кухня']}}
d.shops=d.shops||[];d.shops.push(shop('shA','p2','Кафе «Айна»'));for(var i=0;i<own;i++)d.shops.push(shop('shM'+i,u,['Кафе «Мой дом»','Пекарня «Хлеб и мёд»'][i]));
localStorage.setItem('fake.db',JSON.stringify(d));return u}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def page(w,h,own):
        x=b.new_context(viewport={'width':w,'height':h}); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript'))
        if P: x.route('**/__pic/**',lambda r:r.fulfill(path=P[sum(map(ord,r.request.url))%len(P)],content_type='image/jpeg'))
        A=x.new_page(); A.er=[]; A.on('pageerror',lambda e:A.er.append(str(e)[:200])); A.goto('http://127.0.0.1:8873/'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate(S2,own); A.reload(); A.wait_for_timeout(2200); return A
    who=lambda A:A.inner_text('#wbMe .wb-who-t').split('\n'); pr=lambda A:(A.get_attribute('#webMe','aria-pressed'),A.get_attribute('#webBiz','aria-pressed'))
    # без бизнеса
    for w,h in ((1535,702),(1440,900),(1366,768),(1920,1080),(1100,700)):
        for own in (0,2):
            A=page(w,h,own); n='%dx%d, страниц %d: '%(w,h,own); A.screenshot(path='wip/sw_%d_%d.png'%(w,own))
            m=A.locator('#webMe').bounding_box(); z=A.locator('#webBiz').bounding_box(); g=A.locator('.wb-brand').bounding_box(); ok(n+'личная и бизнес под логотипом, меню без прокрутки',m['y']>=g['y']+g['height']-1 and (w<1181 or (abs(m['y']-z['y'])<2 and m['x']<z['x'])) and A.evaluate("webSide.scrollHeight-webSide.clientHeight")<=0,(m,z,A.evaluate("[webSide.scrollHeight,webSide.clientHeight]")))
            q=A.locator('#webGear').bounding_box(); ok(n+'шестерёнка в верхнем левом углу, раньше логотипа',q['x']<30 and q['y']<20 and (q['x']+q['width']<=g['x'] if w>1180 else q['y']+q['height']<=g['y']+1),(q,g))
            v=A.locator('#webVoice').bounding_box(); c=A.locator('.wb-nav').bounding_box(); ok(n+'сфера не налезает на разделы',v['y']>=c['y']+c['height']-1 and v['y']+v['height']<=h,(c,v)); ok(n+'разделов шесть',A.locator('#webSide .wb-i').count()==6)
            ok(n+'ошибок нет',not A.er,A.er); A.context.close()
    A=page(1535,702,0); ok('без бизнеса: плюс и приглашение','Создать бизнес-страницу' in A.inner_text('#webBiz') and '+' in A.inner_text('#webBiz') and A.is_hidden('.wb-chev'),A.inner_text('#webBiz'))
    ok('вверху справа: личная',who(A)==['Меко','Личная страница'],who(A)); A.click('#webBiz'); A.wait_for_timeout(1200); A.screenshot(path='wip/sw_create.png'); ok('заголовок анкеты',A.inner_text('.wb-title strong')=='Бизнес-страница',A.inner_text('.wb-title')); ok('плюс открывает создание страницы',A.is_visible('#biz') if A.locator('#biz').count() else A.evaluate("[...document.querySelectorAll('section:not([hidden])')].map(x=>x.id)").__contains__('bizEdit'),A.evaluate("[...document.querySelectorAll('section')].filter(x=>x.offsetWidth).map(x=>x.id)")); ok('без ошибок',not A.er,A.er); A.context.close()
    A=page(1535,702,2); ok('сначала личная',pr(A)==('true','false'),pr(A)); A.click('#webBiz'); A.wait_for_timeout(1500); A.screenshot(path='wip/sw_biz.png')
    ok('бизнес открылся и отмечен',A.is_visible('#bizView') and pr(A)==('false','true') and who(A)[1]=='Бизнес',(pr(A),who(A))); ok('заголовок «Ваш бизнес»',A.inner_text('.wb-title strong')=='Ваш бизнес',A.inner_text('.wb-title')); nm=who(A)[0]
    for k,s in (('orders','#dnShop'),('chats','#inbox')):
        A.click('.wb-act[data-b=%s]'%k); A.wait_for_timeout(1900); A.screenshot(path='wip/sw_%s.png'%k); ok('бизнес → '+k,A.is_visible(s) and A.inner_text('.wb-title strong')=={'orders':'Пульт','chats':'Клиенты'}[k] and 'on' in A.get_attribute('.wb-act[data-b=%s]'%k,'class'),A.inner_text('.wb-title'))
    ok('у бизнеса шестерёнка только в углу',A.is_hidden('#bvSetBtn') and A.is_visible('#webGear') and 'Кафе' in A.get_attribute('#webGear','title'),A.get_attribute('#webGear','title'))
    A.click('#webGear'); A.wait_for_timeout(700); A.screenshot(path='wip/sw_bizset.png'); ok('шестерёнка открывает настройки бизнеса, пульт закрыт',A.is_visible('#wsHost #bizName') and A.locator('#dnShop:visible,#inbox:visible').count()==0); A.keyboard.press('Escape'); A.wait_for_timeout(300); ok('Esc закрывает',A.is_hidden('#webSet') and A.is_visible('#bizView'))
    A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(400); A.click('#webGear'); A.wait_for_timeout(600); ok('из Ленты шестерёнка открывает настройки бизнеса, Лента на месте',A.is_visible('#wsHost #bizName') and A.is_hidden('#bizView')); A.keyboard.press('Escape'); A.wait_for_timeout(200)
    for k in ('feed','new','jobs','chats','comm'):
        A.click('.wb-i[data-k=%s]'%k); A.wait_for_timeout(500); ok('раздел %s: окна закрыты, бизнес остался'%k,A.is_hidden('#bizView') and A.locator('#dnShop:visible,#inbox:visible').count()==0 and pr(A)[1]=='true',(pr(A),who(A)))
    A.click('#webAdd'); A.wait_for_timeout(900); A.screenshot(path='wip/sw_post.png'); ok('объявление от имени бизнеса',A.evaluate("APP_ADS.who()")==nm and nm in A.inner_text('.wb-title'),(A.evaluate("APP_ADS.who()"),A.inner_text('.wb-title')))
    A.click('#webMe'); A.wait_for_timeout(1000); A.screenshot(path='wip/sw_me.png'); ok('вернулся на личную одним щелчком',pr(A)==('true','false') and A.is_visible('#me') and A.is_hidden('#bizView') and who(A)[0]=='Меко',(pr(A),who(A)))
    A.click('#webAdd'); A.wait_for_timeout(700); ok('объявление от себя',A.evaluate("APP_ADS.who()")=='',A.evaluate("APP_ADS.who()")); A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(400)
    A.evaluate("()=>{var l=APP_BIZ.pages();APP_SERVER.dineBadge=()=>Promise.resolve({shops:[{shop:l[0].id,fresh:3},{shop:l[1].id,fresh:2}]});APP_INBOX.badge=()=>{var o={};o[l[0].id]=1;return Promise.resolve(o)};APP_WEB.count()}"); A.wait_for_timeout(500); ok('на бизнесе цифра: заказы и клиенты вместе',A.inner_text('#webBiz em')=='4' and A.is_visible('#webBiz em'),A.inner_text('#webBiz'))
    A.click('.wb-chev'); A.wait_for_timeout(300); A.screenshot(path='wip/sw_list.png'); ok('список страниц: две и «ещё»',A.locator('#webMore .wb-pg').count()==3,A.inner_text('#webMore')); A.keyboard.press('Escape'); ok('Esc закрыл список',A.is_hidden('#webMore'))
    A.click('.wb-chev'); o=A.locator('#webMore .wb-pg').filter(has_text='Пекарня' if 'Кафе' in nm else 'Кафе'); o.click(); A.wait_for_timeout(1200); ok('вторая страница выбрана',who(A)[0]!=nm and who(A)[1]=='Бизнес',who(A)); n2=who(A)[0]
    A.reload(); A.wait_for_timeout(2200); ok('после перезагрузки выбор сохранён',who(A)[0]==n2 and pr(A)[1]=='true',who(A))
    A.click('.wb-i[data-k=feed]'); A.evaluate("s=>APP_BIZ.view(s)",[s for s in json.loads(A.evaluate("localStorage.getItem('fake.db')"))['shops'] if s['id']=='shA'][0]); A.wait_for_timeout(1000); ok('чужой бизнес не становится моим',who(A)[0]==n2 and A.inner_text('.wb-title strong')!='Ваш бизнес',(who(A),A.inner_text('.wb-title')))
    # бизнес удалили — снова личная
    A.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.shops=d.shops.filter(s=>s.id.indexOf('shM')<0);localStorage.setItem('fake.db',JSON.stringify(d))}"); A.reload(); A.wait_for_timeout(2200); ok('страниц больше нет: снова личная и плюс',who(A)[1]=='Личная страница' and 'Создать' in A.inner_text('#webBiz'),(who(A),A.inner_text('#webBiz')))
    ok('без ошибок',not A.er,A.er); A.context.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
