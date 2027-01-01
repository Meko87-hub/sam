# Ноутбук: страница человека и страница бизнеса — главное видно без прокрутки, у кнопок связи есть подписи
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8915'))
J="""()=>{var V=s=>[].filter.call(document.querySelectorAll(s),x=>x.offsetParent!==null)[0],R=e=>e?e.getBoundingClientRect():null,so=R(V('.pf-social')),st=R(V('.pf-stats')),ra=V('.pf-rail.main.side'),rr=R(ra),tb=R(V('.pf-tabs')),fo=[].filter.call(document.querySelectorAll('.pf-social button, .bz-follow, #bvFollow'),x=>x.offsetParent!==null)[0],fr=R(fo),av=R(V('.pf-ava'));
 return {h:innerHeight,stats:!!st&&st.bottom<=innerHeight,follow:!!fr&&fr.bottom<=innerHeight+1,ftxt:fo?fo.textContent:'',labels:ra?[].map.call(ra.querySelectorAll('.pf-rb'),b=>{var l=b.querySelector('.pf-rl');return l&&l.offsetParent!==null&&l.getBoundingClientRect().height>8?l.textContent:''}).join(','):'',railIn:!!rr&&!!tb&&rr.right<=tb.left+2&&rr.bottom<=innerHeight,over:document.documentElement.scrollWidth<=innerWidth,ava:av?Math.round(av.width):0}}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for (w,h) in [(1366,625),(1535,702),(1920,950)]:
        A=mk(b,w,h); t='%dx%d: '%(w,h)
        A.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));APP_ME.show(d.people.filter(x=>x.handle==='kerim')[0])}"); A.wait_for_timeout(1500); r=A.evaluate(J)
        ok(t+'человек: цифры и «Подписаться» видны без прокрутки',r['stats'] and r['follow'] and 'Подписаться' in r['ftxt'],r)
        ok(t+'человек: у кнопок подписи «Видеозвонок, Позвонить, Написать»',r['labels']=='Видеозвонок,Позвонить,Написать',r); ok(t+'человек: кнопки связи не заходят на публикации',r['railIn'] and r['over'],r)
        if w==1535:
            A.screenshot(path='wip/wp_person.png'); A.click('.pf-rail.main.side [data-act=write]'); A.wait_for_timeout(1000); ok('«Написать» открывает переписку',A.is_visible('#chat'))
        A.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));(window.APP_BIZ.view||window.APP_BIZ.show)(d.shops.filter(x=>x.id==='shA')[0])}"); A.wait_for_timeout(1600); r=A.evaluate(J)
        ok(t+'бизнес: цифры и «Подписаться» видны без прокрутки',r['stats'] and r['follow'],r); ok(t+'бизнес: подписи «Позвонить, Написать»',r['labels']=='Позвонить,Написать',r); ok(t+'бизнес: кнопки связи на месте',r['railIn'] and r['over'],r)
        if w==1535: A.screenshot(path='wip/wp_biz.png')
        ok(t+'без ошибок',not A.er,A.er); A.context.close()
    M=mk(b,390,800,True); M.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));APP_ME.show(d.people.filter(x=>x.handle==='kerim')[0])}"); M.wait_for_timeout(1400)
    ok('телефон: Земля прежнего размера',M.evaluate("getComputedStyle(document.querySelector('.pf-ava')).zoom")in('1','normal')); ok('телефон: без ошибок',not M.er,M.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
