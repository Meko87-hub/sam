# Ноутбук: «Мои заказы» и «Избранное» на всю ширину
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8909'))
OS=open('scripts/myorders_seed.js').read()
def mk2(b,w=W,h=H,touch=False):
    A=mk(b,w,h,touch); A.evaluate(OS); A.reload(); A.wait_for_timeout(1800); return A
SAVE="""async t=>{APP_FEED.go('new');APP_COMM.shelf('auto','Продажа автомобилей','Легковые');await new Promise(r=>setTimeout(r,900));for(const x of t){var c=[].filter.call(document.querySelectorAll('.cm-adc, .cm-ad'),e=>e.textContent.indexOf(x)>=0)[0];if(!c)continue;c.click();await new Promise(r=>setTimeout(r,700));var s=document.querySelector('#adBody .fd-save');if(s&&!s.classList.contains('on'))s.click();await new Promise(r=>setTimeout(r,300));document.getElementById('adClose').click();await new Promise(r=>setTimeout(r,400));}}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for (w,h) in [(1024,700),(1535,702),(1920,1000)]:
        A=mk2(b,w,h); t='%dx%d: '%(w,h)
        A.evaluate("APP_WEB.go('orders')"); A.wait_for_timeout(1500)
        r=A.evaluate("""()=>{var p=document.getElementById('ordersPage'),b=document.getElementById('ordersBody'),rows=[].filter.call(b.children,x=>x.tagName==='BUTTON'),xs=new Set(rows.map(x=>Math.round(x.getBoundingClientRect().left))),f=document.getElementById('ordersFilter'),chips=[].map.call(f.children,c=>{var q=c.getBoundingClientRect(),o=f.getBoundingClientRect();return q.top>=o.top-1&&q.bottom<=o.bottom+1&&q.height>30});
          return {open:!p.hidden,rows:rows.length,cols:xs.size,head:getComputedStyle(p.querySelector('.cartp-head')).display,chips:chips.length,chipsOk:chips.every(Boolean),hs:[].map.call(b.querySelectorAll('.orp-h'),x=>x.textContent).join('|'),wide:[].every.call(b.querySelectorAll('.orp-h'),x=>x.getBoundingClientRect().width>b.clientWidth-80),over:document.documentElement.scrollWidth<=innerWidth&&b.scrollWidth<=b.clientWidth+1,left:p.getBoundingClientRect().left}}""")
        ok(t+'заказы открыты, строк 10',r['open'] and r['rows']==10,r); ok(t+'заказы в %d колонки'%r['cols'],r['cols']>=(1 if w<1100 else 2) and (w<1900 or r['cols']>=3),r)
        ok(t+'второго заголовка нет, меню слева на месте',r['head']=='none' and r['left']>60,r); ok(t+'кнопки отбора видны целиком',r['chips']==4 and r['chipsOk'],r)
        ok(t+'«Сейчас в работе» и «История» во всю ширину',r['hs']=='Сейчас в работе|История' and r['wide'],r); ok(t+'ничего не вылезает',r['over'],r)
        if w==1535:
            A.screenshot(path='wip/wm_orders.png')
            A.click('#ordersFilter [data-k=goods]'); A.wait_for_timeout(900); ok('отбор «Товары»: только товары',A.evaluate("[].filter.call(document.getElementById('ordersBody').children,x=>x.tagName==='BUTTON').length")==3)
            A.click('#ordersPage [data-tab=sell]'); A.wait_for_timeout(1100); ok('«Заказали у меня»: страница дела и товар',A.evaluate("document.getElementById('ordersBody').textContent").count('Кафе «Мой дом»')==1 and 'Новый заказ' in A.evaluate("document.getElementById('ordersBody').textContent")); A.screenshot(path='wip/wm_sell.png')
            A.click('#ordersPage [data-tab=buy]'); A.wait_for_timeout(1100); A.locator('#ordersBody .orp-row').first.click(); A.wait_for_timeout(1000); ok('заказ товара открывает переписку с продавцом',A.is_visible('#chat'))
        A.evaluate("APP_WEB.go('saved')"); A.wait_for_timeout(1000)
        r=A.evaluate("()=>{var n=document.querySelector('#svPage .sv-none');return {none:!!n&&n.getBoundingClientRect().width>300,tabs:getComputedStyle(document.getElementById('fdTabs')).display,b:!!document.getElementById('svToAds')}}")
        ok(t+'избранное пустое: понятная подсказка и две кнопки, вкладок ленты нет',r['none'] and r['tabs']=='none' and r['b'],r)
        if w==1535: A.click('#svToAds'); A.wait_for_timeout(800); ok('«Смотреть объявления» ведёт в объявления',A.is_visible('#comm'))
        A.evaluate(SAVE,['Toyota Corolla','Hyundai Accent','Kia Rio']); A.evaluate("APP_WEB.go('saved')"); A.wait_for_timeout(1100)
        r=A.evaluate("""()=>{var c=[].slice.call(document.querySelectorAll('#svGrid .sv-card')),xs=new Set(c.map(x=>Math.round(x.getBoundingClientRect().left)));return {n:c.length,cols:xs.size,img:c.every(x=>!!x.querySelector('.sv-ph img')||!!x.querySelector('.sv-ph.txt')),price:c.filter(x=>x.querySelector('.sv-t b')).length,over:document.documentElement.scrollWidth<=innerWidth,cnt:document.querySelector('.sv-tt p').textContent,feed:!!document.querySelector('.fd-list.fd-savedgrid .fd-card')}}""")
        ok(t+'избранное плиткой: %d в %d колонки'%(r['n'],r['cols']),r['n']>=2 and r['cols']>=2 and not r['feed'],r); ok(t+'у каждой плитки картинка и цена, число сверху',r['img'] and r['price']==r['n'] and r['cnt'].startswith(str(r['n'])),r); ok(t+'ничего не вылезает (избранное)',r['over']); ok(t+'стрелок ленты в избранном нет',A.evaluate("[].every.call(document.querySelectorAll('.wb-step'),e=>getComputedStyle(e).display==='none')"))
        if w==1535:
            A.screenshot(path='wip/wm_saved.png'); n0=r['n']
            A.locator('#svGrid .sv-o').first.click(); A.wait_for_timeout(900); ok('плитка открывает страницу объявления',A.is_visible('#adView') and A.evaluate("!!document.querySelector('#adBody .ad-web')"))
            A.click('#adwBack'); A.wait_for_timeout(600); ok('«Назад» возвращает в избранное',A.evaluate("!!document.getElementById('svGrid') && document.getElementById('adView').hidden"))
            A.locator('#svGrid .sv-x').first.click(); A.wait_for_timeout(700); ok('крестик убирает из избранного сразу',A.evaluate("document.querySelectorAll('#svGrid .sv-card').length")==n0-1)
            A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(700); ok('лента после избранного обычная',A.evaluate("!document.querySelector('.fd-savedgrid') && getComputedStyle(document.getElementById('fdTabs')).display!=='none' && !!document.querySelector('#fdList .fd-card, .fd-list .fd-card')"))
        ok(t+'без ошибок',not A.er,A.er); A.context.close()
    M=mk2(b,390,800,True); M.evaluate("APP_ORDERS.open()"); M.wait_for_timeout(1300)
    r=M.evaluate("()=>{var p=document.getElementById('ordersPage'),b=document.getElementById('ordersBody');return {head:getComputedStyle(p.querySelector('.cartp-head')).display,disp:getComputedStyle(b).display}}")
    ok('телефон: «Мои заказы» прежние',r['head']!='none' and r['disp']!='grid',r)
    M.evaluate("document.getElementById('ordersBack').click()"); M.evaluate("APP_FEED.go('feed')"); M.wait_for_timeout(500); M.evaluate("document.getElementById('fdSaved').click()"); M.wait_for_timeout(600)
    ok('телефон: избранное прежней лентой',M.evaluate("!document.getElementById('svPage') && !document.querySelector('.fd-savedgrid')")); ok('телефон: без ошибок',not M.er,M.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
