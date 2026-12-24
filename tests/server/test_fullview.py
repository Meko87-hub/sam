from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8857','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8857/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
SEED="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db')||'{}'),t=Date.now();d.people=d.people||[];d.posts=d.posts||[];
 var now=new Date().toISOString();
 d.people.push({id:'p2',handle:'aina',name:'Айна',city:'Ашхабад',about:'',photo:'',tags:[],seen_at:now,created_at:now});
 function hx(n){return ('0'.repeat(31)+n.toString(16)).slice(-32)}
 function ad(id,title,photo,pics,video,min){d.posts.push({id:id,author:'p2',created_at:new Date(t-min*60000).toISOString(),hidden:false,person:'p2',shop:null,topic:'clothes',body:'',city:'Ашхабад',photo:photo,pics:pics,video:video||null,sub:'Обувь и сумки › Кроссовки',title:title,facts:[['Я','Продаю']],price:450,cur:'TMT'});}
 ad('g1','Платье, девять фото',hx(1)+'_1200x1600.jpg',[2,3,4,5,6,7,8,9].map(function(n){return hx(n)+'_1200x1600.jpg'}),null,1);
 ad('g2','Сумка, одно фото',hx(20)+'_1200x1600.jpg',[],null,2);
 ad('g3','Куртка с видео',hx(30)+'_1200x1600.jpg',[hx(31)+'_1200x1600.jpg'],hx(32)+'.mp4',3);
 localStorage.setItem('fake.db',JSON.stringify(d))})()"""
OPEN="(function(t){var c=Array.from(document.querySelectorAll('.cm-adc')).filter(function(x){return x.textContent.indexOf(t)>=0})[0];if(c){c.click();}return !!c;})"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for name,(w,h) in [('ph',(390,844)),('tab',(800,1280))]:
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(300)
        pg.evaluate("localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))"); pg.reload(); pg.wait_for_timeout(900)
        pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(1200)
        pg.evaluate("window.APP_FEED.go('new')"); pg.wait_for_timeout(1500)
        def openAd(t):
            pg.evaluate(OPEN+"("+json.dumps(t)+")"); pg.wait_for_timeout(700)
        openAd('девять фото')
        ok(name+': объявление открыто, девять фото', pg.is_visible('#adView') and pg.locator('#adBody .fd-slide').count()==9)
        fit=pg.evaluate("Array.from(document.querySelectorAll('#adBody .fd-slide img.fg')).map(function(i){return getComputedStyle(i).objectFit})")
        ok(name+': вертикальное фото в окне объявления показано целиком, не обрезано', all(x=='contain' for x in fit) and len(fit)==9, str(fit[:3]))
        ok(name+': за фото — его размытая копия, пустых полей нет', pg.evaluate("Array.from(document.querySelectorAll('#adBody .fd-slide img.bk')).every(function(i){return getComputedStyle(i).display!=='none'})") and pg.locator('#adBody .fd-slide img.bk').count()==9)
        fb=pg.locator('#adBody .fd-full'); bb=fb.bounding_box(); ph=pg.locator('#adBody .fd-photo').bounding_box()
        ok(name+': кнопка «на весь экран» в углу фото, удобна пальцу', fb.count()==1 and bb and bb['width']>=44 and bb['height']>=44 and bb['x']+bb['width']<=ph['x']+ph['width'] and bb['y']+bb['height']<=ph['y']+ph['height']+1 and bb['y']>ph['y']+ph['height']/2, str(bb))
        pg.screenshot(path='/home/claude/wip/fv_ad_'+name+'.png')
        fb.click(); pg.wait_for_timeout(500)
        ok(name+': кнопка открывает просмотр на весь экран', pg.is_visible('#fullView') and pg.inner_text('#fvCount')=='1 из 9' and pg.locator('#fullView .fv-slide').count()==9)
        fvb=pg.locator('#fullView').bounding_box(); ok(name+': просмотр занимает весь экран', fvb['width']==w and fvb['height']==h, str(fvb))
        ok(name+': подсказка про жесты', pg.is_visible('#fvHint') and 'Листайте' in pg.inner_text('#fvHint') and 'вниз' in pg.inner_text('#fvHint'))
        pg.screenshot(path='/home/claude/wip/fv_open_'+name+'.png')
        pg.evaluate("(function(){var t=document.getElementById('fvTrack');t.scrollLeft=t.clientWidth*3;})()"); pg.wait_for_timeout(500)
        ok(name+': листаем вбок — счётчик и точки меняются', pg.inner_text('#fvCount')=='4 из 9' and pg.evaluate("Array.from(document.querySelectorAll('#fvDots i')).findIndex(function(d){return d.classList.contains('on')})")==3)
        pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(700); ok(name+': стрелка на клавиатуре листает', pg.inner_text('#fvCount')=='5 из 9')
        # жесты пальцем
        def ptr(kind,x,y,pid=1): pg.evaluate("([k,x,y,id])=>{var t=document.getElementById('fvTrack');t.dispatchEvent(new PointerEvent(k,{bubbles:true,pointerId:id,clientX:x,clientY:y,pointerType:'touch',isPrimary:id===1}))}",[kind,x,y,pid])
        def tap(x,y): ptr('pointerdown',x,y); ptr('pointerup',x,y)
        cx,cy=w/2,h/2
        tap(cx,cy); pg.wait_for_timeout(120); tap(cx,cy); pg.wait_for_timeout(400)
        tr=pg.evaluate("document.querySelectorAll('#fullView .fv-slide img')[4].style.transform")
        ok(name+': двойное касание увеличивает фото', 'scale(2.5)' in tr and pg.evaluate("document.getElementById('fvTrack').classList.contains('lock')"), tr)
        ptr('pointerdown',cx,cy); ptr('pointermove',cx+60,cy+40); ptr('pointerup',cx+60,cy+40); pg.wait_for_timeout(150)
        ok(name+': увеличенное фото двигается пальцем', 'translate(60px' in pg.evaluate("document.querySelectorAll('#fullView .fv-slide img')[4].style.transform"), pg.evaluate("document.querySelectorAll('#fullView .fv-slide img')[4].style.transform"))
        ok(name+': пока увеличено, вниз не закрывает', pg.is_visible('#fullView'))
        pg.wait_for_timeout(350); tap(cx,cy); pg.wait_for_timeout(120); tap(cx,cy); pg.wait_for_timeout(400)
        ok(name+': второе двойное касание возвращает размер', pg.evaluate("document.querySelectorAll('#fullView .fv-slide img')[4].style.transform")=='' and not pg.evaluate("document.getElementById('fvTrack').classList.contains('lock')"))
        ptr('pointerdown',cx-60,cy,1); ptr('pointerdown',cx+60,cy,2); ptr('pointermove',cx+160,cy,2); pg.wait_for_timeout(100)
        s=pg.evaluate("document.querySelectorAll('#fullView .fv-slide img')[4].style.transform"); ok(name+': два пальца увеличивают', 'scale(1.8' in s, s)
        ptr('pointermove',cx+60,cy,2); ptr('pointerup',cx+60,cy,2); ptr('pointerup',cx-60,cy,1); pg.wait_for_timeout(200)
        ok(name+': свели пальцы — фото вернулось', pg.evaluate("document.querySelectorAll('#fullView .fv-slide img')[4].style.transform")=='')
        pg.wait_for_timeout(350); tap(cx,cy); pg.wait_for_timeout(500); ok(name+': одно касание прячет подписи', pg.evaluate("document.getElementById('fullView').classList.contains('bare')"))
        tap(cx,cy); pg.wait_for_timeout(500); ok(name+': ещё касание возвращает', not pg.evaluate("document.getElementById('fullView').classList.contains('bare')"))
        ptr('pointerdown',cx,cy); ptr('pointermove',cx+5,cy+60); pg.wait_for_timeout(50); ptr('pointerup',cx+5,cy+60); pg.wait_for_timeout(350)
        ok(name+': потянули вниз чуть-чуть — осталось открыто', pg.is_visible('#fullView') and pg.evaluate("document.getElementById('fvTrack').style.transform")=='')
        ptr('pointerdown',cx,cy); ptr('pointermove',cx+5,cy+80); ptr('pointermove',cx+8,cy+200); pg.wait_for_timeout(50); ptr('pointerup',cx+8,cy+200); pg.wait_for_timeout(350)
        ok(name+': потянули вниз — закрылось, объявление на месте', pg.is_hidden('#fullView') and pg.is_visible('#adView'))
        ok(name+': лента фото в объявлении стоит на том же, пятом, фото', pg.evaluate("(function(){var s=document.querySelector('#adBody .fd-strip');return Math.round(s.scrollLeft/s.clientWidth)})()")==4)
        # касание самого фото
        pb=pg.locator('#adBody .fd-photo').bounding_box(); pg.mouse.click(pb['x']+pb['width']/2,pb['y']+pb['height']/3); pg.wait_for_timeout(500)
        ok(name+': касание фото в объявлении тоже открывает на весь экран, с того же фото', pg.is_visible('#fullView') and pg.inner_text('#fvCount')=='5 из 9')
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(300); ok(name+': «назад» закрывает просмотр, а не объявление', pg.is_hidden('#fullView') and pg.is_visible('#adView'))
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(400)
        openAd('одно фото'); pg.click('#adBody .fd-full'); pg.wait_for_timeout(400)
        ok(name+': одно фото — без счётчика и точек', pg.is_visible('#fullView') and pg.inner_text('#fvCount')=='' and pg.is_hidden('#fvDots'))
        pg.click('#fvClose'); pg.wait_for_timeout(300); ok(name+': крестик закрывает', pg.is_hidden('#fullView')); pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(400)
        openAd('с видео'); pg.wait_for_timeout(600)
        ok(name+': видео в окне объявления показано целиком', pg.evaluate("getComputedStyle(document.querySelector('#adBody .fd-photo video')).objectFit")=='contain')
        pg.click('#adBody .fd-full'); pg.wait_for_timeout(900)
        ok(name+': видео на весь экран: с кнопками управления, идёт', pg.is_visible('#fullView') and pg.inner_text('#fvCount')=='1 из 2' and pg.evaluate("(function(){var v=document.querySelector('#fullView video');return !!v&&v.controls&&!v.paused})()"), pg.evaluate("(function(){var v=document.querySelector('#fullView video');return v?[v.controls,v.paused,v.src.slice(-40)]:null})()"))
        ok(name+': ролик в объявлении под просмотром остановлен', pg.evaluate("document.querySelector('#adBody .fd-photo video').paused"))
        pg.screenshot(path='/home/claude/wip/fv_video_'+name+'.png')
        pg.evaluate("(function(){var t=document.getElementById('fvTrack');t.scrollLeft=t.clientWidth;})()"); pg.wait_for_timeout(500)
        ok(name+': ушли на фото — видео остановилось', pg.inner_text('#fvCount')=='2 из 2' and pg.evaluate("document.querySelector('#fullView video').paused"))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300); ok(name+': Esc закрывает', pg.is_hidden('#fullView'))
        pg.evaluate("window.APP_NAV.back()"); pg.wait_for_timeout(400)
        # лента: кнопка есть и там
        pg.evaluate("window.APP_FEED.go('all')") ; pg.wait_for_timeout(1200)
        n=pg.locator('#feed .fd-card .fd-full').count(); ok(name+': в ленте у публикаций с фото тоже есть кнопка', n>=1, n)
        ctx.close()
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('всё ok' if not bad else 'ошибок: '+str(bad))
