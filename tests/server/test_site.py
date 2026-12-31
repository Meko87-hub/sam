# Сайт /welcome/: окна, вкладки, меню, ссылки, картинки, телефон 360; приложение не перехватывает адрес сайта
import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8872','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8); U='http://127.0.0.1:8872/'; bad=0
def ok(n,v,d=''):
    global bad
    print(('ok  ' if v else 'BAD ')+n,'' if v else d); bad+=0 if v else 1
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); x=b.new_context(viewport={'width':1440,'height':900}); A=x.new_page(); er=[]
    A.on('pageerror',lambda e:er.append(str(e))); A.on('response',lambda r:er.append('%d %s'%(r.status,r.url)) if r.status>=400 and '127.0.0.1' in r.url else None)
    A.goto(U+'welcome/'); A.wait_for_timeout(1500)
    ok('22 окна и дверь',A.locator('.win').count()==22 and A.locator('.door').count()==1); A.click('.win[data-g=auto]'); ok('окно: свет и что внутри',A.inner_text('#plName')=='Авто и транспорт' and 'Попутчики' in A.inner_text('#plList') and A.locator('.win.sel').count()==1)
    for i in range(5):
        A.locator('[role=tab]').nth(i).click(); A.wait_for_timeout(250); ok('вкладка %d: один экран с картинкой'%(i+1),A.locator('.pan:visible').count()==1 and A.evaluate("document.querySelector('.pan:not([hidden]) img').naturalWidth")==780)
    A.locator('[role=tab]').nth(4).press('ArrowRight'); ok('стрелки листают вкладки по кругу',A.locator('[role=tab]').nth(0).get_attribute('aria-selected')=='true')
    A.add_style_tag(content='html{scroll-behavior:auto!important}')
    A.evaluate("(async()=>{for(let y=0;y<document.body.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}})()"); A.wait_for_timeout(800)
    ok('все картинки загрузились',A.evaluate("[...document.images].filter(i=>i.offsetParent&&!i.naturalWidth).map(i=>i.src)")==[]); A.screenshot(path='wip/site_d.png',full_page=True)
    ls=A.evaluate("[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.href))]"); miss=[l for l in ls if A.request.get(l).status>=400]; ok('ссылки живые',not miss,str(miss))
    ids=A.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].map(a=>a.getAttribute('href').slice(1)).filter(i=>i&&!document.getElementById(i))"); ok('пункты меню ведут на свои места',ids==[],str(ids))
    ok('файл и дата из сборки',A.inner_text('#fSize')=='5 МБ' and '2026' in A.inner_text('#fDate'))
    ok('ролик не грузится сам',not A.locator('#vid').get_attribute('src')); A.locator('#rolik').scroll_into_view_if_needed(); A.click('#play'); A.wait_for_timeout(2500)
    ok('ролик играет со звуком',A.evaluate("(function(){var v=document.getElementById('vid');return v.currentTime>0.5&&!v.muted&&/720/.test(v.src)&&Math.round(v.duration)===96&&v.controls})()"),A.evaluate("[vid.currentTime,vid.error&&vid.error.message,vid.src].join(' ')"))
    A.evaluate("vid.dispatchEvent(new Event('ended'))"); ok('в конце зовёт зарегистрироваться',A.is_visible('#fin a')); A.locator('#rolik').screenshot(path='wip/fin.png'); A.evaluate("vid.pause()")
    for w in (360,390,820,1024):
        A.set_viewport_size({'width':w,'height':800}); A.wait_for_timeout(200); ok('%d px: вбок не ползёт'%w,A.evaluate("document.documentElement.scrollWidth-innerWidth")<=0)
    A.set_viewport_size({'width':390,'height':844}); A.evaluate("scrollTo(0,0)"); A.click('.burger'); ok('меню открывается',A.is_visible('#menu')); A.screenshot(path='wip/site_menu.png'); A.click('#menu a[href="#biznes"]'); A.wait_for_timeout(300); ok('пункт закрывает меню и ведёт к разделу',A.is_hidden('#menu') and 0<=A.locator('#biznes').bounding_box()['y']<200); A.evaluate("(async()=>{for(let y=0;y<document.body.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,50))}scrollTo(0,0)})()"); A.wait_for_timeout(600); A.screenshot(path='wip/site_m.png',full_page=True)
    ok('ошибок нет',not er,str(er[:4]))
    import re as _re
    A.set_viewport_size({'width':1440,'height':900}); A.goto(U+'welcome/'); A.wait_for_timeout(600); raw=A.content(); ok('нигде нет города и страны запуска',not _re.search('ашхабад|туркмен|манат|махтумкули|для тоя|и той',raw,_re.I)); A.screenshot(path='wip/site_d1.png')
    # «Зарегистрироваться» ведёт сразу на регистрацию, обычное открытие — на вход
    F=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
    for q,want in (('?join=1','auStart'),('','auLogin')):
        y=b.new_context(viewport={'width':390,'height':844},has_touch=True); y.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript')); y.add_init_script("localStorage.setItem('auth.test','true')")
        J=y.new_page(); J.goto(U+q); J.wait_for_timeout(2600); ok('открытие «%s» показывает %s'%(q,want),J.is_visible('#'+want) and 'join' not in J.url,J.url); 
        if q: ok('регистрация по почте, без номера',J.is_visible('#auEmail') and J.is_hidden('#auPhoneBox') and J.is_hidden('#auTabs')); J.screenshot(path='wip/join.png')
        y.close()
    # приложение уже открывали: его фоновый помощник не должен подменять сайт собой
    B=x.new_page(); B.goto(U); B.wait_for_timeout(3000); B.reload(); B.wait_for_timeout(1500); B.goto(U+'welcome/'); B.wait_for_timeout(800); ok('после приложения сайт открывается сайтом',B.locator('.win').count()==22,B.title())
    og=b.new_context(viewport={'width':1200,'height':630}).new_page(); og.goto(U+'welcome/'); og.add_style_tag(content='.top{display:none!important}.hero{padding-top:40px!important}.acts,.fine{display:none!important}.lead{padding-bottom:200px!important}'); og.wait_for_timeout(2600); og.screenshot(path='sam/welcome/img/og.jpg',type='jpeg',quality=85)
finally: srv.terminate()
print('ошибок:',bad)
