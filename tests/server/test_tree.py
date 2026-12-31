from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8893','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8893/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,'' if c else i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
    ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    A=ctx.new_page(); A.on('pageerror',lambda e:errs.append(str(e))); A.goto(U); A.wait_for_timeout(200)
    A.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); A.reload(); A.wait_for_timeout(900)
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(200); A.click('#pfEdit'); A.wait_for_timeout(200)
    A.fill('#meName','Мерет'); A.fill('#meCity','Ашхабад'); A.fill('#meHandle','meret_a'); A.wait_for_timeout(2600); A.click('#meEditClose'); A.wait_for_timeout(400)
    Q=lambda: A.inner_text('#poQ')
    TOP="(s)=>{const e=document.querySelector(s).getBoundingClientRect(),b=document.getElementById('poBody').getBoundingClientRect();return e.top-b.top}"
    A.evaluate("window.APP_ADS.open()"); A.wait_for_timeout(1200)
    ok('один вопрос, 22 раздела, поля и микрофона нет', Q()=='Что вы предлагаете или ищете?' and A.locator('.po-tile').count()==22 and A.locator('#poA input,#poA textarea,#poTell').count()==0 and A.inner_text('#poStep')=='Выберите раздел')
    vis=A.evaluate("(()=>{const b=document.getElementById('poBody').getBoundingClientRect();return [...document.querySelectorAll('.po-tile')].filter(e=>{const r=e.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom}).length})()")
    print('разделов на первом экране:',vis); ok('на первом экране не меньше 10 разделов', vis>=10)
    ok('картинки у видимых плиток загрузились', A.locator('.po-tile .po-pic.on').count()>=vis, str(A.locator('.po-tile .po-pic.on').count())); A.screenshot(path='wip/tree1.png')
    A.click('.po-tile[data-g=auto]'); A.wait_for_timeout(700)
    ok('раздел раскрылся: подразделы с картинками и числом', A.locator('.po-tr.c').count()>=5 and A.locator('.po-tr.u').count()==0 and A.locator('.po-tr.c small').count()==A.locator('.po-tr.c').count() and A.inner_text('#poStep')=='Теперь выберите подраздел')
    ok('раскрытый раздел подъехал к верху', 0<=A.evaluate(TOP,'.po-tile.open')<=20, str(A.evaluate(TOP,'.po-tile.open')))
    bx=A.locator('.po-tr.c').first.bounding_box(); ok('строка подраздела: картинка 56, высота не меньше 60', A.locator('.po-tr.c .po-pic').first.bounding_box()['width']==56 and bx['height']>=60); A.screenshot(path='wip/tree2.png')
    A.click('.po-tr.c >> text="Автосервис"'); A.wait_for_timeout(700); nu=A.locator('.po-tr.u').count()
    ok('подраздел раскрылся: полки с картинками', nu>=5 and A.locator('.po-tr.c.open').count()==1, str(nu)); ok('подраздел подъехал к верху', 0<=A.evaluate(TOP,'.po-tr.c.open')<=20); ok('вбок не ползёт', side(A)<=0); A.screenshot(path='wip/tree3.png')
    A.click('.po-tr.c.open'); A.wait_for_timeout(300); ok('повторное касание сворачивает подраздел', A.locator('.po-tr.u').count()==0 and A.locator('.po-tile.open').count()==1)
    A.evaluate("document.querySelector('.po-tile[data-g=clothes]').click()"); A.wait_for_timeout(500); ok('другой раздел: прежний свернулся сам', A.locator('.po-tile.open').count()==1 and A.get_attribute('.po-tile.open','data-g')=='clothes')
    A.click('.po-tile.open'); A.wait_for_timeout(300); ok('повторное касание сворачивает раздел', A.locator('.po-tile.open').count()==0 and A.locator('.po-tr').count()==0)
    A.click('.po-tile[data-g=auto]'); A.wait_for_timeout(300); A.click('.po-tr.c >> text="Автосервис"'); A.wait_for_timeout(300); A.click('.po-tr.u >> text="Шиномонтаж"'); A.wait_for_timeout(500)
    ok('выбрано: строка места с «Изменить», ниже первый вопрос', 'Авто и транспорт › Автосервис › Шиномонтаж' in A.inner_text('#poSum .shelf') and 'Изменить' in A.inner_text('#poSum .shelf') and A.locator('.po-tile').count()==0 and Q()!='Что вы предлагаете или ищете?', A.inner_text('#poSum')); q1=Q()
    A.locator('#poA .po-opt').first.click(); A.wait_for_timeout(400); ok('вопросы по одному: ответ свернулся в строку, открылся следующий', Q()!=q1 and A.locator('#poSum .po-opt.sum').count()==2, Q()); A.screenshot(path='wip/tree4.png')
    A.click('#poSum .shelf'); A.wait_for_timeout(500); ok('«Изменить» возвращает в раскрытый подраздел, выбранное отмечено', A.locator('.po-tr.u.on').count()==1 and 'Шиномонтаж' in A.inner_text('.po-tr.u.on'))
    A.click('#poBack'); A.wait_for_timeout(300); ok('назад: подраздел свернут', A.locator('.po-tr.u').count()==0 and A.locator('.po-tr.c').count()>0)
    A.click('#poBack'); A.wait_for_timeout(300); ok('назад: раздел свернут', A.locator('.po-tr').count()==0 and A.is_visible('#post'))
    A.click('#poBack'); A.wait_for_timeout(300); ok('назад: экран закрыт', A.is_hidden('#post'))
    A.evaluate("window.APP_ADS.open()"); A.wait_for_timeout(500); A.click('.po-tile[data-g=jobs]'); A.wait_for_timeout(300); A.click('.po-tr.c >> text="Ищу работу"'); A.wait_for_timeout(400)
    ok('работа: сферы тоже с картинками', A.locator('.po-tr.u').count()==18); A.click('.po-tr.u >> text="Водители"'); A.wait_for_timeout(400)
    ok('сфера выбрана: сразу профессии этой сферы', Q()=='Кем вы можете работать?' and 'Водитель такси' in A.locator('#poProfAc .po-ac-b').all_inner_texts()); A.click('#poBack'); A.wait_for_timeout(300); ok('назад из профессий: к сферам', A.locator('.po-tr.u').count()==18)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); A.evaluate("window.APP_ADS.open()") if A.is_hidden('#post') else None; A.wait_for_timeout(300)
    # голос ДайФу: фраза из разговора по-прежнему ставит объявление на полку
    A.evaluate("window.APP_ADS.open({voice:'Продам Тойота Камри 2015 года, 150 тысяч манат'})"); A.wait_for_timeout(600)
    ok('голос: машина сразу на полке, строка места видна', 'Продажа автомобилей' in A.inner_text('#poSum') and A.locator('.po-tile').count()==0, A.inner_text('#poBody')[:200])
    A.click('#poSum .shelf'); A.wait_for_timeout(400); ok('голос: «Изменить» открывает «матрёшку»', A.locator('.po-tr.u').count()>3)
    A.evaluate("window.APP_ADS.open({voice:'абракадабра'})"); A.wait_for_timeout(500); ok('голос не понял: плитки и понятная строка', A.locator('.po-tile').count()==22 and 'Не понял' in A.inner_text('#poInfo')); 
    y=A.evaluate("(()=>{const r=document.getElementById('poInfo').getBoundingClientRect();return [r.top,innerHeight]})()"); ok('строка «Не понял» видна на экране', 0<y[0]<y[1], str(y))
    A.evaluate("window.APP_ADS.open()"); A.wait_for_timeout(400)
    A.evaluate("document.querySelector('#poMore').scrollIntoView()"); A.wait_for_timeout(200); ok('внизу «Ещё»: просто фото; акции без страницы дела нет', A.locator('#poMore .po-more-b').count()==1 and A.locator('.po-promo').count()==0)
    A.click('#poMore .po-more-b'); A.wait_for_timeout(300); ok('просто фото: последний шаг', A.inner_text('#poStep')=='Последний шаг')
    bad_pic=A.evaluate("(()=>{let n=0,t=0;window.APP_COMM.groups().forEach(g=>g.s.forEach(c=>{t++;if(!window.APP_COMM.pic.com(c))n++;c.u.forEach(u=>{t++;if(!window.APP_COMM.pic.sub(c,u))n++})}));return [n,t]})()"); print('без картинки / всего подразделов и полок:',bad_pic)
    A.set_viewport_size({'width':360,'height':740}); A.evaluate("window.APP_NAV.back()"); A.evaluate("window.APP_ADS.open()"); A.wait_for_timeout(300); wide=[]
    for g in A.evaluate("window.APP_COMM.groups().map(g=>g.id)"):
        A.evaluate("(g)=>{const o=document.querySelector('.po-tile.open'); if(!o||o.dataset.g!==g){document.querySelector('.po-tile[data-g='+g+']').click()}}",g); A.wait_for_timeout(60)
        if side(A)>0 or A.evaluate("[...document.querySelectorAll('.po-tr strong,.po-tile strong')].some(e=>e.scrollWidth>e.clientWidth+1)"): wide.append(g)
    ok('360px: все 22 раздела раскрываются, ничего не вылезает', not wide, str(wide))
    ok('ошибок страницы нет', not errs, str(errs))
finally:
  srv.terminate()
print('ошибок:',bad)
