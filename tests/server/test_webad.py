exec(open('scripts/shot_sf.py',encoding='utf-8').read().split("try:\n")[0].replace('8902','8905'))
EX="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db'));function hx(k){return ('0'.repeat(31)+k.toString(16)).slice(-32)}var p=d.posts.filter(x=>x.title==='Toyota Corolla, 2018')[0];p.pics=[hx(5)+'_1600x900.jpg',hx(9)+'_1600x900.jpg',hx(14)+'_1600x900.jpg'];p.body='Один хозяин, обслуживалась у дилера. Зимняя резина в подарок. Торг у машины.';p.facts=p.facts.concat([['Год','2018'],['Пробег','64 000 км'],['Цвет','Белый'],['Торг','Небольшой']]);localStorage.setItem('fake.db',JSON.stringify(d))})()"""
def mk(b,w=W,h=H,touch=False):
    x=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript')); x.route('**/__pic/**',lambda r:r.fulfill(path=P[sum(map(ord,r.request.url))%len(P)],content_type='image/jpeg'))
    A=x.new_page(); A.er=[]; A.on('pageerror',lambda e:A.er.append(str(e)[:300])); A.goto('http://127.0.0.1:8905/'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate(S2,1); A.evaluate(SS); A.evaluate(EX); A.reload(); A.wait_for_timeout(1800); return A
def openad(A,t='Corolla'):
    A.evaluate("()=>{APP_FEED.go('new');APP_COMM.shelf('auto','Продажа автомобилей','Легковые')}"); A.wait_for_timeout(1000); A.locator('.cm-adc, .cm-ad',has_text=t).first.click(); A.wait_for_timeout(1200)

J="""()=>{var c=document.querySelector('#adBody .ad-web'); if(!c) return null; var q=s=>c.querySelector(s), R=e=>e?e.getBoundingClientRect():null, m=R(q('.fd-btns .main')), ph=R(q('.adw-ph')), rr=R(q('.adw-r')), pr=R(q('.fd-price'));
 return {btn:!!m&&m.bottom<=innerHeight&&m.width>100, ph:!!ph&&ph.width>400&&ph.top<innerHeight-200, right:!!rr&&rr.right<=innerWidth&&rr.left>=ph.right, price:!!pr&&pr.top<m.top, over:document.documentElement.scrollWidth<=innerWidth&&c.scrollWidth<=c.clientWidth+1, crumbs:c.querySelectorAll('.adw-crumb').length, close:getComputedStyle(document.getElementById('adClose')).display, acts:[].map.call(c.querySelectorAll('.adw-acts .fd-act:not([hidden])'),x=>x.getAttribute('data-t')).join(','), th:c.querySelectorAll('#adwThumbs button').length, sim:c.querySelectorAll('.adw-sc').length, page:[].some.call(c.querySelectorAll('.fd-btns *'),x=>x.textContent==='Страница')}}"""
ON="[].findIndex.call(document.querySelectorAll('#adwThumbs button'),x=>x.classList.contains('on'))"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for (w,h) in [(1024,700),(1366,702),(1535,702),(1920,1000),(2560,1300)]:
        A=mk(b,w,h); openad(A); r=A.evaluate(J); t='%dx%d: '%(w,h)
        ok(t+'страница оформлена',bool(r))
        if not r: continue
        ok(t+'«Написать» видна без прокрутки',r['btn'],r); ok(t+'фото крупное',r['ph'],r); ok(t+'правая колонка на месте, ничего не вылезает',r['right'] and r['over'],r); ok(t+'цена выше кнопок',r['price'])
        ok(t+'путь из трёх разделов и одна кнопка «Назад»',r['crumbs']==3 and r['close']=='none',r)
        ok(t+'действия подписаны словами',all(x in r['acts'] for x in ['Нравится','В избранное','Поделиться']),r['acts'])
        ok(t+'нет второй кнопки «Страница»',not r['page']); ok(t+'нет ошибок',not A.er,A.er)
        if w==1535:
            ok('похожие объявления есть',r['sim']>=1,r); ok('миниатюры по числу фото',r['th']==4,r)
            A.click('.adw-ar.r'); A.wait_for_timeout(800); ok('стрелка листает фото',A.evaluate(ON)==1)
            A.keyboard.press('ArrowRight'); A.wait_for_timeout(800); ok('клавиша → листает',A.evaluate(ON)==2)
            A.click('#adwThumbs button:first-child'); A.wait_for_timeout(800); ok('миниатюра возвращает к первому фото',A.evaluate(ON)==0)
            ok('на первом фото стрелки «назад» нет',A.evaluate("document.querySelector('.adw-ar.l').disabled"))
            A.click('.adw-ph .fd-slide'); A.wait_for_timeout(700); fv=A.evaluate("!!document.querySelector('.fv:not([hidden])')"); ok('нажатие на фото открывает его на весь экран',fv)
            A.keyboard.press('Escape'); A.wait_for_timeout(600); ok('Esc закрывает фото, объявление остаётся',A.evaluate("!document.querySelector('.fv:not([hidden])') && !document.getElementById('adView').hidden"))
            t0=A.evaluate("document.querySelector('#adBody .fd-who').textContent"); A.evaluate("document.getElementById('adBody').scrollTop=600"); A.click('.adw-sc'); A.wait_for_timeout(800)
            t1=A.evaluate("[document.querySelector('#adBody .fd-who').textContent,document.getElementById('adBody').scrollTop]"); ok('похожее открывается тут же, сверху',t1[0]!=t0 and t1[1]==0,t1)
            A.evaluate("document.querySelectorAll('.adw-crumb')[2].click()"); A.wait_for_timeout(1000); ok('раздел в пути ведёт на полку',A.evaluate("document.getElementById('adView').hidden && !document.getElementById('comm').hidden && !!document.getElementById('wsfGrid')"))
            openad(A); A.keyboard.press('Escape'); A.wait_for_timeout(700); ok('Esc возвращает на полку',A.evaluate("document.getElementById('adView').hidden && !document.getElementById('comm').hidden"))
            openad(A); A.click('#adwBack'); A.wait_for_timeout(700); ok('«Назад» возвращает на полку',A.evaluate("document.getElementById('adView').hidden && !document.getElementById('comm').hidden"))
            openad(A); f=A.query_selector('#adwFol')
            if f: f.click(); A.wait_for_timeout(400); ok('подписка одним нажатием',A.evaluate("document.getElementById('adwFol').disabled"))
            A.click('.adw-acts .fd-save'); A.wait_for_timeout(400); ok('«В избранное» отмечается',A.evaluate("document.querySelector('.adw-acts .fd-save').classList.contains('on')"))
            A.click('#adwWho'); A.wait_for_timeout(1000); ok('нажатие на продавца открывает его страницу',A.evaluate("document.getElementById('adView').hidden"))
            openad(A,'Hyundai'); r2=A.evaluate("()=>{var c=document.querySelector('#adBody .ad-web'); return c&&{ill:!!c.querySelector('.adw-ill img[src]'), note:(c.querySelector('.adw-illn')||{}).textContent||'', th:!!c.querySelector('#adwThumbs'), btn:c.querySelector('.fd-btns .main').getBoundingClientRect().bottom<=innerHeight}}")
            ok('без фото: картинка раздела с честной подписью',bool(r2) and r2['ill'] and 'не добавил фото' in r2['note'] and not r2['th'] and r2['btn'],r2)
            ok('нет ошибок после всех действий',not A.er,A.er)
    A=mk(b,390,800,True); A.evaluate("()=>{APP_COMM.shelf('auto','Продажа автомобилей','Легковые')}"); A.wait_for_timeout(1000); A.locator('.cm-adc, .cm-ad',has_text='Corolla').first.click(); A.wait_for_timeout(1200)
    r=A.evaluate("({open:!document.getElementById('adView').hidden, web:!!document.querySelector('.ad-web'), close:getComputedStyle(document.getElementById('adClose')).display})")
    ok('телефон: страница объявления прежняя',r['open'] and not r['web'] and r['close']!='none',r)
    Q=mk(b,1366,625); openad(Q,'Camry'); r=Q.evaluate("(()=>{var g=s=>document.querySelector(s).getBoundingClientRect();return [g('.ad-web .fd-btns .main').top,g('.ad-web .wb-asks').top,g('.ad-web .adw-acts').top,document.querySelectorAll('.ad-web .wb-asks button').length,g('.ad-web .fd-btns .main').height,innerHeight]})()")
    ok('«Написать» стоит первой: выше быстрых вопросов и прочих действий',r[0]<r[1]<r[2],r); ok('быстрых вопросов не больше трёх, подпись «Быстрый вопрос продавцу»',1<=r[3]<=3 and 'Быстрый вопрос продавцу' in Q.inner_text('.ad-web .wb-asks'),r)
    ok('«Написать» — самая крупная кнопка и видна без прокрутки на экране 625',r[4]>=58 and r[0]+r[4]<r[5],r); ok('экран 1366: ошибок нет',not Q.er,Q.er)
    b.close()
finally:
    srv.terminate()
print('ИТОГО ошибок:',bad)
