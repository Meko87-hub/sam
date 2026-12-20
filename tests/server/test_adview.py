from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8793','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8793/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
SEED="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db')||'{}'),t=Date.now();d.people=d.people||[];d.posts=d.posts||[];
 var me=(d.people[0]||{}).id; d.people.push({id:'p2',handle:'aina',name:'Айна Мередова',city:'Ашхабад',about:'',photo:'',tags:[],seen_at:new Date().toISOString(),created_at:new Date().toISOString()});
 function hx(n){return ('0'.repeat(31)+n.toString(16)).slice(-32)}
 d.posts.push({id:'a1',author:'p2',created_at:new Date(t-7*60000).toISOString(),hidden:false,person:'p2',shop:null,topic:'auto',body:'Один хозяин, не бита, не крашена. Торг у машины.',city:'Ашхабад',photo:hx(1)+'_1600x1200.jpg',pics:[hx(2)+'_1600x1200.jpg',hx(3)+'_1200x1600.jpg'],sub:'Продажа автомобилей › Легковые',title:'Toyota Highlander, 2016',facts:[['Кузов','Кроссовер'],['Марка','Toyota'],['Модель','Highlander'],['Год','2016'],['Цвет','Белый'],['Пробег','115 000 миль'],['Коробка','Автомат'],['Топливо','Бензин'],['_country','Туркменистан']],price:385000,cur:'TMT'});
 d.posts.push({id:'a2',author:'p2',created_at:new Date(t-3600000).toISOString(),hidden:false,person:'p2',shop:null,topic:'realty',body:'',city:'Ашхабад',photo:hx(4)+'_1600x1200.jpg',pics:[],sub:'Продажа › Квартиры',title:'3-комнатная квартира в новом доме с ремонтом и мебелью, 11 этаж',facts:[['Комнат','3'],['Площадь','120 м²'],['Этаж','11 из 12']],price:1250000,cur:'TMT'});
 d.posts.push({id:'a3',author:'p2',created_at:new Date(t-7200000).toISOString(),hidden:false,person:'p2',shop:null,topic:'tech',body:'Отдам недорого',city:'Мары',photo:null,pics:[],sub:'Телефоны › Смартфоны',title:'iPhone 13',facts:[['Память','128 ГБ']],cur:''});
 localStorage.setItem('fake.db',JSON.stringify(d))})()"""
PIC="(()=>{document.querySelectorAll('.cm-adc-pic img, #adBody .fd-slide img').forEach(function(i){var sl=i.closest('.fd-slide');i.src=(sl&&!sl.classList.contains('wide'))?'tests/server/t.jpg':'tests/server/w.jpg'})})()"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for name,(w,h) in [('tab',(800,1280)),('ph',(390,844))]:
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(300)
        pg.evaluate("localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))"); pg.reload(); pg.wait_for_timeout(900)
        pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(1200)
        pg.evaluate("window.APP_FEED.go('new')"); pg.wait_for_timeout(1500)
        txt=pg.inner_text('#cmList')
        ok(name+': в тренде нет «Живые сообщества», только карточки объявлений', 'ЖИВЫЕ СООБЩЕСТВА' not in txt.upper() and pg.locator('.cm-adc').count()==3 and pg.locator('.cm-hot, .cm-sec').count()==0, txt[:120])
        hs=pg.evaluate("Array.from(document.querySelectorAll('.cm-adc')).map(c=>{var r=c.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]})")
        ok(name+': все карточки одного размера', len(set(map(tuple,hs)))==1, hs)
        g=pg.evaluate("(()=>{var l=document.getElementById('cmList').getBoundingClientRect(),c=document.querySelectorAll('.cm-adc'),a=c[0].getBoundingClientRect(),z=c[c.length>1&&innerWidth>=640?1:0].getBoundingClientRect();return [Math.round(a.left-l.left),Math.round(l.right-z.right)]})()")
        ok(name+': карточки занимают всю ширину списка', g[0]<=1 and g[1]<=1, g)
        c0=pg.inner_text('.cm-adc >> nth=0'); ok(name+': на карточке название, цена, главное, место и число фото', all(x in c0 for x in ['Toyota Highlander, 2016','385 000','Кроссовер','Ашхабад','3 фото','Легковые']), c0.replace('\n',' | '))
        ok(name+': без цены и без фото карточка той же высоты и с понятной строкой', 'Цена по договорённости' in pg.inner_text('.cm-adc >> nth=2'))
        pg.evaluate(PIC); pg.wait_for_timeout(600); pg.screenshot(path='shots/trend_%s.png'%name)
        pg.click('.cm-adc >> nth=0'); pg.wait_for_timeout(900)
        r=pg.evaluate("(()=>{var v=document.getElementById('adBody').getBoundingClientRect(),x=document.getElementById('adClose').getBoundingClientRect(),ph=document.querySelector('#adBody .fd-photo').getBoundingClientRect(),t=document.querySelector('#adBody .fd-text').getBoundingClientRect(),s=document.querySelector('#adBody .fd-side').getBoundingClientRect();return {v:[Math.round(v.left),Math.round(v.top),Math.round(v.width),Math.round(v.height)],x:[Math.round(x.width),Math.round(x.height)],ph:[Math.round(ph.top),Math.round(ph.width),Math.round(ph.height)],tt:Math.round(t.top),sb:Math.round(s.bottom),sw:Math.round(s.width)}})()")
        ok(name+': окно объявления на весь экран, крестик обычного размера', r['v']==[0,0,w,h] and r['x'][0]<=48 and r['x'][1]<=48, r)
        ok(name+': фото сверху крупно, текст под ним, полоса действий прижата к низу', r['ph'][0]<=20 and r['ph'][2]>=h*0.3 and r['tt']>=r['ph'][0]+r['ph'][2]-2 and abs(r['sb']-h)<=2, r)
        tx=pg.inner_text('#adBody'); ok(name+': название, цена, все сведения, описание, счётчик фото', all(x in tx for x in ['Toyota Highlander, 2016','385 000','Кроссовер','Бензин','Один хозяин','1 / 3','Написать']), tx.replace('\n',' | ')[:300])
        ok(name+': страница не ползёт вбок', pg.evaluate("document.getElementById('adBody').scrollWidth-document.getElementById('adBody').clientWidth")<=0)
        pg.evaluate(PIC); pg.wait_for_timeout(700); pg.screenshot(path='shots/adview_%s.png'%name)
        pg.evaluate("document.getElementById('adBody').scrollTop=99999"); pg.wait_for_timeout(300); pg.screenshot(path='shots/adview_%s2.png'%name)
        pg.click('#adBody .fd-btns button >> text="Написать"'); pg.wait_for_timeout(900)
        top=pg.evaluate("(()=>{var e=document.elementFromPoint(innerWidth/2,innerHeight/2);return e&&e.closest('section')?e.closest('section').id:''})()")
        ok(name+': «Написать» открывает чат, объявление и каталог под ним спрятаны', pg.is_visible('#chat') and pg.is_hidden('#adView') and pg.is_hidden('#comm') and top=='chat' and 'Айна' in pg.inner_text('#chName'), top); pg.screenshot(path='shots/adview_%s_chat.png'%name)
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(600)
        ok(name+': «Назад» из чата возвращает к тому же объявлению', pg.is_hidden('#chat') and pg.is_visible('#adView') and 'Toyota Highlander' in pg.inner_text('#adBody') and pg.is_visible('#comm'))
        pg.click('#adBody .fd-btns button >> text="Страница"'); pg.wait_for_timeout(900); ok(name+': «Страница» открывает страницу автора без объявления под ней', pg.is_hidden('#adView') and 'Айна' in pg.inner_text('#pfName'), '')
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(600); ok(name+': и возвращает к объявлению', pg.is_visible('#adView'))
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(400); ok(name+': «Назад» из объявления возвращает в «В тренде»', pg.is_hidden('#adView') and pg.is_visible('#comm') and pg.locator('.cm-adc').count()==3)
        ctx.close()
    print('ошибки страницы:',errs); bad+=len(errs)
    b.close()
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'BAD %d'%bad)
