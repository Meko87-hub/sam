from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8783','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8783/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')"); 
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def photo(pg):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files('shots/src.jpg'); pg.wait_for_timeout(1200)
    A=user()
    ok('кнопка «+» видна в ленте', A.is_visible('#fdNew'))
    A.click('#fdNew'); A.wait_for_timeout(500); ok('без страницы публиковать нельзя: открыты настройки', A.is_visible('#meEdit') and A.is_hidden('#post'))
    A.click('#meEditClose'); (A.click('#meClose') if A.is_visible('#meClose') else A.evaluate('window.APP_NAV.back()')); A.wait_for_timeout(200); page(A,'Мерет','meret')
    A.click('#fdNew'); A.wait_for_timeout(400)
    ok('экран публикации: 24 плитки (с «Расскажи ДайФу»), сферы нет', A.is_visible('#post') and A.locator('#poA .po-tile').count()==24 and A.is_hidden('#orb')); A.click('#poA .po-tile >> text="Просто фото из жизни города"'); A.wait_for_timeout(200); ok('без фото кнопка выключена', A.is_disabled('#poSend') and A.locator('#poWho').count()==0)
    photo(A); ok('фото выбрано', A.locator('#poMedia img').count()==1)
    A.fill('#poText','Закат над Копетдагом'); A.screenshot(path='shots/po_new.png')
    ok('теперь можно публиковать', A.is_enabled('#poSend')); A.click('#poSend'); A.wait_for_timeout(1500)
    d=D(A); ps=d.get('posts',[]); f=json.loads(A.evaluate("localStorage.getItem('fake.files')"))
    ok('публикация на сервере', len(ps)==1 and ps[0]['topic']=='life' and ps[0]['body']=='Закат над Копетдагом' and ps[0]['person'] and not ps[0]['shop'] and ps[0]['city']=='Ашхабад' and ps[0]['photo'].endswith('_1600x1067.jpg'), str(ps[:1]))
    ok('фото в хранилище, меньше 1 МБ', ('posts:'+ps[0]['photo']) in f and f['posts:'+ps[0]['photo']][0]<1000000)
    ok('лента открыта, публикация первой', A.is_hidden('#post') and A.is_visible('#orbSphere') and A.locator('.fd-card').first.inner_text().count('Закат над Копетдагом')==1)
    ok('у своей публикации корзина, а не жалоба', A.locator('.fd-post [aria-label="Удалить публикацию"]').count()==1 and A.locator('.fd-post [aria-label="Пожаловаться"]').count()==0 and A.locator('.fd-post .fd-btn').count()==0); A.screenshot(path='shots/po_feed.png')
    # дело
    A.evaluate("window.APP_BIZ.start()"); A.click('#bizKinds .bz-group >> text="Еда и кафе"'); A.click('#bizKinds .bz-kind-b >> nth=0'); A.fill('#bizItem','Плов'); A.click('#bizNext'); A.click('#bizNext'); A.fill('#bizName','Кафе «Айна»'); A.click('#bizNext'); A.wait_for_timeout(900); A.click('#bizViewClose'); A.wait_for_timeout(300); A.evaluate("window.APP_FEED.go('feed')"); A.wait_for_timeout(300)
    A.click('#fdNew'); A.wait_for_timeout(300); A.click('#poA .po-tile >> text="Просто фото из жизни города"'); A.wait_for_timeout(200); ok('есть выбор «От кого»', A.is_visible('#poWho') and A.locator('#poWho .po-opt').all_inner_texts()==['От себя','Кафе «Айна»'])
    photo(A); A.fill('#poText','Сегодня плов на углях'); A.click('#poWho .po-opt >> nth=1'); A.wait_for_timeout(150); A.click('#poSend'); A.wait_for_timeout(1500)
    ps=D(A)['posts']; ok('публикация от имени дела', len(ps)==2 and ps[1]['shop'] and not ps[1]['person'] and ps[1]['topic']=='life')
    t=A.locator('.fd-card').first.inner_text(); ok('в ленте от имени дела, с кнопкой', 'Кафе «Айна»' in t and 'Дело' in t and 'Открыть страницу' in t and 'Мерет' not in t, t[:90])
    ok('отдельной карточки дела нет: оно уже в ленте публикацией', A.locator('.fd-card:not(.fd-post):not(.fd-people):not(.fd-endcard)').count()==0)
    # другой человек
    B=user(); sync(A,B); page(B,'Айлар','aylar'); B.reload(); B.wait_for_timeout(1200)
    ok('Б видит обе публикации', B.locator('.fd-post').count()==2)
    c2=B.locator('.fd-post').nth(1); ok('у чужой публикации «Написать» и жалоба', 'Написать' in c2.inner_text() and c2.locator('[aria-label="Пожаловаться"]').count()==1 and c2.locator('[aria-label="Удалить публикацию"]').count()==0)
    B.locator('.fd-post').first.locator('.fd-btn.main').click(); B.wait_for_timeout(500); ok('кнопка ведёт на страницу дела, владельца не видно', B.is_visible('#bizView') and B.is_hidden('#bvOwner')); B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(400)
    fl=B.locator('.fd-post').nth(1).locator('[aria-label="Пожаловаться"]'); B.evaluate("document.getElementById('fdList').scrollTop=document.querySelectorAll('.fd-post')[1].offsetTop"); B.wait_for_timeout(500)
    fl.click(); B.wait_for_timeout(300); ok('первое касание только спрашивает', len(D(B).get('post_reports',[]))==0 and B.locator('.fd-post').count()==2)
    fl.click(); B.wait_for_timeout(700); ok('второе отправляет жалобу и убирает публикацию', len(D(B)['post_reports'])==1 and B.locator('.fd-post').count()==1)
    B.reload(); B.wait_for_timeout(1200); ok('после перезагрузки тот, кто пожаловался, её не видит', B.locator('.fd-post').count()==1)
    # удаление
    sync(B,A); A.evaluate("localStorage.removeItem('x')"); A.reload(); A.wait_for_timeout(1200)
    A.evaluate("document.getElementById('fdList').scrollTop=document.querySelectorAll('.fd-post')[1].offsetTop"); A.wait_for_timeout(500)
    dl=A.locator('.fd-post').nth(1).locator('[aria-label="Удалить публикацию"]'); dl.click(); A.wait_for_timeout(300); dl.click(); A.wait_for_timeout(800)
    ok('автор удаляет публикацию в два касания, файл тоже', len(D(A)['posts'])==1 and A.locator('.fd-post').count()==1 and len([k for k in json.loads(A.evaluate("localStorage.getItem('fake.files')")) if k.startswith('posts:')])==1)
    # без связи
    A.click('#fdNew'); A.click('#poA .po-tile >> text="Просто фото из жизни города"'); A.wait_for_timeout(200); photo(A); A.evaluate("localStorage.setItem('fake.offline','1')"); A.click('#poSend'); A.wait_for_timeout(900)
    ok('без связи: экран остаётся, можно повторить', A.is_visible('#post') and 'Нет связи' in A.inner_text('#poInfo') and A.is_enabled('#poSend'))
    A.evaluate("localStorage.removeItem('fake.offline')"); A.evaluate("window.APP_NAV.back();window.APP_NAV.back()"); A.wait_for_timeout(300); ok('«назад» закрывает экран публикации', A.is_hidden('#post') and A.is_visible('#orbSphere'))
    # база без обновления
    O=user("localStorage.setItem('fake.noposts','1')"); ok('без обновления базы кнопки «+» нет, лента работает', O.is_hidden('#fdNew') and O.locator('.fd-card').count()>=1)
    ok('вбок не ползёт', A.evaluate("document.documentElement.scrollWidth-innerWidth")==0)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
