# Веб-версия: меню, поиск, лента, объявления, чаты в две колонки, защита начатого объявления; телефон и планшет не изменились
import subprocess,time,re,json
from playwright.sync_api import sync_playwright
F=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read(); srv=subprocess.Popen(['python3','-m','http.server','8867','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(.8); U='http://127.0.0.1:8867/'; bad=0
SEED=open('scripts/web_seed.js',encoding='utf-8').read()
def ok(n,v,d=''):
    global bad
    print(('ok  ' if v else 'BAD ')+n,'' if v else d); bad+=0 if v else 1
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def page(w,h,touch=False,path='',seed=True):
        x=b.new_context(viewport={'width':w,'height':h},has_touch=touch); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript'))
        A=x.new_page(); A.er=[]; A.on('pageerror',lambda e:A.er.append(str(e)[:200])); A.goto(U+path); A.wait_for_timeout(900)
        if seed: A.evaluate(SEED); A.reload(); A.wait_for_timeout(1500)
        return A
    over=lambda A:A.evaluate("document.documentElement.scrollWidth-innerWidth")
    import sys
    SZ=((1440,900),(1366,768),(1920,1080),(1100,700)) if len(sys.argv)<2 else [tuple(map(int,q.split('x'))) for q in sys.argv[1].split(',')]
    for w,h in SZ:
        A=page(w,h); n='%dx%d: '%(w,h)
        ok(n+'меню и поиск видны, сферы нет',A.is_visible('#webSide') and A.is_visible('#webTop') and A.is_hidden('#orbSphere'))
        sb=A.locator('#webSide').bounding_box(); v=A.locator('#webVoice').bounding_box(); ok(n+'меню помещается целиком',v['y']+v['height']<=h and A.evaluate("webSide.scrollHeight-webSide.clientHeight")<=0,str(v))
        c=A.locator('.fd-card').first; ph=c.locator('.fd-photo').bounding_box(); tx=c.locator('.fd-text').bounding_box(); ok(n+'лента: снимок слева, рассказ справа, не перекрываются',ph['x']+ph['width']<=tx['x'] and tx['x']+tx['width']<=w and ph['x']>=sb['width'] and tx['y']+tx['height']<=h,str((ph,tx)))
        ok(n+'в рассказе видны название, цена и «Написать»',c.locator('.fd-who').is_visible() and c.locator('.fd-price').is_visible() and c.locator('.fd-btn.main').is_visible())
        c.evaluate("c=>{var t=c.querySelector('.fd-text'),f=document.createElement('div');f.className='zz';f.style.cssText='order:3;height:900px';t.insertBefore(f,t.firstChild)}"); m=c.locator('.fd-btn.main').bounding_box(); ok(n+'длинное описание: «Написать» всё равно видна',m['y']>0 and m['y']+m['height']<=h-24,str(m)); c.evaluate("c=>c.querySelector('.zz').remove()")
        A.keyboard.press('ArrowDown'); A.wait_for_timeout(900); ok(n+'стрелка вниз листает ленту',A.evaluate("fdList.scrollTop")>h/2-80,A.evaluate("fdList.scrollTop"))
        for k,sel in (('new','#comm'),('jobs','#cmJobTop'),('chats','#people'),('comm','#groups'),('me','#me'),('orders','#ordersPage'),('wallet','#fdPop'),('set','#webSet'),('calls','.dl'),('saved','#feed'),('feed','#feed')):
            if k=='wallet' and w<=1180: continue   # в узком меню из значков кошелёк открывается через «Настройки»
            if k=='wallet': A.evaluate("()=>{var l=document.getElementById('webMineL');if(!l||l.hidden||!l.offsetParent){document.getElementById('webMineH').click()}}"); A.wait_for_timeout(300)
            A.click('[data-k=%s]'%k); A.wait_for_timeout(450); A.screenshot(path='wip/wq_%s.png'%k) if w==1440 else None; ok(n+'меню → '+k,A.locator(sel).first.is_visible() and ('on' in A.locator('[data-k=%s]'%k).get_attribute('class').split()) and A.is_visible('#webSide'),A.evaluate("[...document.querySelectorAll('[data-k].on')].map(x=>x.dataset.k)"))
            if over(A)>0: ok(n+k+': вбок не ползёт',False,over(A))
            if k in ('wallet','set'): A.keyboard.press('Escape'); A.wait_for_timeout(150)
        ok(n+'в меню только разделы, название экрана сверху',A.locator('#webSide .wb-i').count()==6 and A.inner_text('.wb-title strong')=='Лента' and len(A.inner_text('.wb-title span'))>5)
        ok(n+'под снимком нет карточек, снимок до низа',A.locator('.wb-nx,.wb-next').count()==0 and h-40<=ph['y']+ph['height']<=h,str(ph))
        A.click('.wb-i[data-k=new]'); A.wait_for_timeout(400); A.click('#cmTabs [data-tab=trend]'); A.wait_for_timeout(700); xs=A.evaluate("[...new Set([...document.querySelectorAll('.cm-adc')].map(e=>Math.round(e.getBoundingClientRect().x)))].length"); ok(n+'объявления в %s колонки'%xs,xs>=(3 if w<1300 else 4),xs)
        ct=A.locator('.wb-cat:visible'); bx=[c.bounding_box() for c in ct.all()]; ok(n+'разделы одним рядом',len([b for b in bx if b['y']<A.locator('.wb-cats').bounding_box()['y']+60])>=6)
        ct.nth(1).click(); A.wait_for_timeout(500); ok(n+'раздел открылся, ряд спрятан',A.is_hidden('.wb-cats') and A.is_visible('#cmList')); A.click('.wb-i[data-k=new]'); A.wait_for_timeout(400); A.click('#cmTabs [data-tab=trend]'); A.wait_for_timeout(600)
        A.locator('.cm-adc').first.click(); A.wait_for_timeout(900); ph=A.locator('#adBody .fd-photo').bounding_box(); tx=A.locator('#adBody .fd-text').bounding_box(); m=A.locator('#adBody .fd-btn.main').bounding_box(); cl=A.locator('#adwBack').bounding_box(); ti=A.locator('#adBody .fd-who').evaluate("e=>{var r=document.createRange();r.selectNodeContents(e);r=r.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}")
        ok(n+'объявление: две колонки, кнопка «Написать» видна сразу',ph['x']+ph['width']<=tx['x'] and m['y']+m['height']<=h,str((ph,tx,m))); ok(n+'«Назад» не на названии',cl['x']>=ti['x']+ti['width'] or cl['y']+cl['height']<=ti['y'],str((cl,ti)))
        A.click('#adBody .fd-btn.main'); A.wait_for_timeout(1000); ok(n+'«Написать»: список слева, переписка справа',A.is_visible('#people') and A.is_visible('#chat') and A.locator('#people').bounding_box()['x']+A.locator('#people').bounding_box()['width']<=A.locator('#chat').bounding_box()['x']+1)
        ok(n+'открытый чат отмечен в списке',A.locator('#peList .pe-row.now').count()==1); ok(n+'без ошибок',not A.er,str(A.er[:3])); A.context.close()
    A=page(1440,900)
    A.keyboard.press('/'); A.keyboard.type('электрик'); A.keyboard.press('Enter'); A.wait_for_timeout(1500); ok('поиск сверху: найден электрик, лишнего нет',A.locator('#cmList .cm-adc',has_text='Электрик').count()==1 and not A.locator('#cmList .cm-adc',has_text='Торт').count(),A.inner_text('#comm')[:300]); ok('поле поиска одно',A.is_hidden('#cmFind')); A.screenshot(path='wip/w_find.png')
    A.click('.wb-i[data-k=chats]'); A.wait_for_timeout(500); ok('чат не выбран: подсказка справа',A.is_visible('#webEmpty')); A.locator('#peList .pe-row').nth(1).click(); A.wait_for_timeout(700); A.locator('#peList .pe-row').nth(2).click(); A.wait_for_timeout(700); ok('переключаемся между чатами одним нажатием',A.inner_text('#chName')=='Анна Светлова' and A.is_hidden('#webEmpty'),A.inner_text('#chName'))
    A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(500); A.locator('.fd-card').first.locator('.wb-asks button').first.click(); A.wait_for_timeout(1200); ok('готовый вопрос: чат открыт, вопрос в строке, сам не отправлен',A.is_visible('#chat') and A.input_value('#chText')!='' ,A.input_value('#chText')); A.fill('#chText',''); A.locator('#peList .pe-row').nth(2).click(); A.wait_for_timeout(700)
    A.fill('#chText','Завтра в 12:00 удобно'); A.keyboard.press('Enter'); A.wait_for_timeout(900); ok('Enter отправляет, список обновился',A.locator('#chLog .ch-msg').last.inner_text().startswith('Завтра') and 'Завтра' in A.inner_text('#peList'),A.inner_text('#peList')[:200])
    A.locator('#chLog .ch-msg').first.click(button='right'); A.wait_for_timeout(300); ok('правая кнопка: действия с сообщением',A.is_visible('#chReact')); A.screenshot(path='wip/w_ctx.png'); A.mouse.click(1300,300); A.wait_for_timeout(200)
    A.click('#webAdd'); A.wait_for_timeout(500); ok('«Подать объявление» открывает форму',A.is_visible('#post') and A.is_hidden('#chat')); A.locator('.po-tile').first.click(); A.wait_for_timeout(500)
    A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(300); ok('начатое объявление не теряется: меню переспросило',A.is_visible('#post')); A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(300); ok('второе нажатие уходит',A.is_hidden('#post'))
    ok('без ошибок',not A.er,str(A.er[:3])); A.context.close()
    # перетаскивание и вставка снимка, страницы людей
    S2=re.search(r'S2="""(.*?)"""',open('scripts/shot_webpage.py',encoding='utf-8').read(),re.S).group(1)
    A=page(1440,900); A.evaluate('window.__own=1'); A.evaluate(S2); A.reload(); A.wait_for_timeout(1500)
    PNG="""(async(t)=>{var c=document.createElement('canvas');c.width=900;c.height=600;c.getContext('2d').fillRect(0,0,900,600);var b=await new Promise(r=>c.toBlob(r,'image/png')),d=new DataTransfer();d.items.add(new File([b],'s.png',{type:'image/png'}));var e=t==='paste'?new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}):new DragEvent(t,{dataTransfer:d,bubbles:true,cancelable:true});document.body.dispatchEvent(e)})"""
    A.click('.wb-i[data-k=chats]'); A.wait_for_timeout(400); A.locator('#peList .pe-row').first.click(); A.wait_for_timeout(600); n=A.locator('#chLog .ch-msg').count()
    A.evaluate(PNG+"('dragover')"); A.wait_for_timeout(200); ok('тащим снимок в чат: подсказка на экране',A.is_visible('#webDrop')); A.evaluate(PNG+"('drop')"); A.wait_for_timeout(1500); ok('снимок отправлен в чат',A.locator('#chLog .ch-msg').count()==n+1 and A.is_hidden('#webDrop'))
    A.evaluate(PNG+"('paste')"); A.wait_for_timeout(900); ok('Ctrl+V: сначала переспросили',A.locator('#chLog .ch-msg').count()==n+1); A.evaluate(PNG+"('paste')"); A.wait_for_timeout(1500); ok('второе Ctrl+V отправляет',A.locator('#chLog .ch-msg').count()==n+2)
    A.click('#webMe'); A.wait_for_timeout(1500); h=A.locator('#me .pf-hero').bounding_box(); g=A.locator('#pfGrid').bounding_box(); ok('моя страница: слева я, справа публикации с ценой',A.locator('#pfGrid .pf-post').count()==7 and h['x']+h['width']<=g['x'] and '18 000 KZT' in A.inner_text('#pfGrid'),str((h,g)))
    st=A.locator('#me .pf-stats').bounding_box(); ok('моя страница: цифры видны без прокрутки, кнопки переехали в меню',st['y']+st['height']<=900 and not A.is_visible('#pfActions') and A.locator('#webMineL .wb-m').count()>=6,str(st))
    A.locator('#pfGrid .pf-post').first.click(); A.wait_for_timeout(600); ok('публикация открывается',A.is_visible('#adView')); A.locator('#adwBack:visible, #adClose:visible').first.click(); A.wait_for_timeout(300); ok('и возвращает на страницу',A.is_visible('#me'))
    A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(500); A.locator('.fd-card .fd-ava, .fd-card .fd-side button').first.click(); A.wait_for_timeout(1500); r=A.locator('#pfRail').bounding_box(); g=A.locator('#pfGrid').bounding_box(); ok('чужая страница: кнопки связи не закрывают публикации, «Моя страница» не горит',A.is_visible('#me') and A.locator('#pfGrid .pf-post').count()>=2 and r['x']+r['width']<=g['x'] and 'on' not in A.locator('#webMe').get_attribute('class').split(),str((r,g)))
    ok('страницы: вбок не ползёт, без ошибок',over(A)<=0 and not A.er,str(A.er[:3])); A.context.close()
    A=page(390,844,True); A.evaluate(S2); A.reload(); A.wait_for_timeout(1500); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200); ok('телефон: публикации на моей странице',A.locator('#pfGrid .pf-post').count()==7 and over(A)<=0); A.context.close()
    # новый человек: вход закрывает всё, меню не мешает
    x=b.new_context(viewport={'width':1440,'height':900}); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript')); x.add_init_script("localStorage.setItem('auth.test','true')"); A=x.new_page(); A.goto(U); A.wait_for_timeout(2500); ok('до входа меню спрятано',A.is_visible('#auLogin') and not A.is_visible('#webSide')); x.close()
    for w,h in ((390,844),(800,1280),(1280,800)):
        A=page(w,h,True); ok('касание %dx%d: всё по-прежнему'%(w,h),A.is_visible('#orbSphere') and not A.locator('#webSide').count() and not A.evaluate("document.documentElement.classList.contains('web')")); A.context.close()
    A=page(1440,900,path='?web=0'); A.goto(U+'?web=0'); A.wait_for_timeout(900); ok('?web=0 выключает',not A.locator('#webSide').count()); A.context.close()
finally: srv.terminate()
print('ошибок:',bad)
