from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8841','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8841/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
CASES=[
 ('мне нужны кроссовки','Кроссовки'),('спортивная обувь','Кроссовки'),('хочу найти посуду','Посуда'),('хочу пиццу','Пицца и бургеры'),
 ('где купить кеды','Кроссовки'),('кастрюля','Посуда'),('шаурма','Фастфуд и шаурма'),('хочу плов','Национальная кухня'),
 ('нужен телефон самсунг','Смартфоны'),('купить холодильник','Холодильники и плиты'),('хочу снять квартиру','Квартиры надолго'),
 ('куплю квартиру в Мары','Квартиры'),('квартира посуточно','Посуточно'),('аптека','Аптеки рядом'),('лекарство от кашля','Аптеки рядом'),
 ('куртку мужу','Верхняя одежда|Мужская одежда'),('туфли женские','Женская обувь'),('обувь ребенку','Детская обувь'),('обувь','Обувь и сумки'),
 ('джинсы','Одежда и обувь'),('торт на день рождения','Торты'),('цветы','Цветы и букеты'),('ищу работу','Ищу сотрудников'),
 ('нужен сотрудник в магазин','Ищу работу'),('цемент','Цемент и сухие смеси'),('шины на камри','Шины и диски'),('хочу купить машину','Продажа автомобилей'),
 ('корм для кошки','Зоотовары и корма'),('чайник','Посуда'),('стиральная машина','Стиральные машины'),('диван','Мебель'),('ковер','Ковры'),
 ('духи','Парфюмерия'),('куда сходить с детьми','Развлекательные центры'),('гостиница в Авазе','Гостиницы'),('кофе','Кофейни'),
 ('игрушки','Игрушки'),('доставка еды','Доставка еды'),('сколько стоит айфон','Смартфоны'),
]
NOT=['маникюр','сломался холодильник','ремонт обуви','нужен сантехник','течёт кран','как подать объявление','привет']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
    ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
    pg.evaluate("localStorage.setItem('orb.told','true')"); pg.reload(); pg.wait_for_timeout(1000)
    miss=pg.evaluate("""APP_FIND._dict.filter(function(e){return e.comm!=='*' && !APP_FIND._place(e.topic,e.comm,e.sub.charAt(0)==='@'?'':e.sub);}).map(function(e){return e.topic+'|'+e.comm+'|'+e.sub;}).concat(APP_FIND._dict.filter(function(e){var p=APP_FIND._place(e.topic,e.comm==='*'?'':e.comm,e.sub.charAt(0)==='@'?'':e.sub);return p&&e.sub&&e.sub.charAt(0)!=='@'&&e.comm!=='*'&&!p.u;}).map(function(e){return 'нет полки '+e.comm+'|'+e.sub;}))""")
    ok('все пути словаря существуют', not miss, miss)
    for q,want in CASES:
        r=pg.evaluate("q=>{var C=APP_CATALOG,pr=C.find(q,1)[0],f=APP_FIND.find(q,pr);return f?[APP_FIND.label(f),f.c?f.c.n:'',f.how]:null}",q)
        good=r and all(w in (r[0],r[1]) for w in want.split('|'))
        ok(q,good,r)
    for q in NOT:
        r=pg.evaluate("q=>{var C=APP_CATALOG,pr=C.find(q,1)[0],f=APP_FIND.find(q,pr);return f?APP_FIND.label(f):null}",q)
        ok('не полка: '+q, r is None or q=='маникюр', r)
    # полный путь через ДайФу
    def say(q):
        pg.evaluate("APP_FEED.go('feed'); document.getElementById('openAssistant').click()"); pg.wait_for_timeout(300)
        pg.fill('#q',q); pg.press('#q','Enter'); pg.wait_for_timeout(900)
    say('ДайФу, мне нужны кроссовки')
    ok('панель закрыта, открыта полка', pg.is_hidden('#assistant') and pg.is_visible('#comm') and pg.inner_text('#cmTitle')=='Кроссовки', pg.inner_text('#cmTitle'))
    pg.screenshot(path='shots/find_shoes.png')
    say('хочу найти посуду'); ok('посуда', pg.inner_text('#cmTitle')=='Посуда', pg.inner_text('#cmTitle'))
    say('хочу пиццу'); ok('пицца', pg.inner_text('#cmTitle')=='Пицца и бургеры', pg.inner_text('#cmTitle')); pg.screenshot(path='shots/find_pizza.png')
    say('джинсы'); ok('раздел целиком', pg.inner_text('#cmTitle')=='Одежда и обувь', pg.inner_text('#cmTitle'))
    pg.evaluate("window.APP_NAV && window.APP_NAV.back()"); pg.wait_for_timeout(300)
    ok('назад из раздела → общий экран поиска', pg.inner_text('#cmTitle')=='Поиск', pg.inner_text('#cmTitle'))
    say('нужен сантехник'); ok('мастер — по-прежнему запрос', pg.is_visible('#assistant') and 'Сантехник' in pg.inner_text('#log'))
    say('отмена'); pg.evaluate("document.getElementById('closeAssistant') ? document.getElementById('closeAssistant').click() : (document.getElementById('assistant').hidden=true)")
    # поиск в Объявлениях
    pg.evaluate("APP_FEED.go('find')"); pg.wait_for_timeout(300); pg.evaluate("window.APP_COMM.find(true)"); pg.fill('#cmFind','кеды'); pg.wait_for_timeout(300)
    ok('поиск «кеды» в Объявлениях', 'Спортивная одежда' in pg.inner_text('#cmList'), pg.inner_text('#cmList')[:80])
    pg.evaluate("window.APP_COMM.find(true)"); pg.fill('#cmFind','кастрюля'); pg.wait_for_timeout(300); ok('поиск «кастрюля»', 'Посуда и кухня' in pg.inner_text('#cmList'))
    # продажа: сразу подача объявления с разобранной фразой
    pg.evaluate("APP_FEED.go('feed'); document.getElementById('meBtn').click()"); pg.wait_for_timeout(300); pg.click('#pfEdit'); pg.wait_for_timeout(200)
    pg.fill('#meName','Мерет'); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle','meret'); pg.wait_for_timeout(2300); pg.click('#meEditClose'); pg.evaluate('window.APP_NAV.back()'); pg.wait_for_timeout(300)
    say('продам кроссовки найк, 300 манат'); pg.wait_for_timeout(400)
    ok('продажа → подача объявления на полке «Кроссовки»', pg.is_visible('#post') and 'Кроссовки' in pg.inner_text('#post'), pg.inner_text('#post')[:160].replace('\n',' | '))
    pg.screenshot(path='shots/find_sell.png')
    b.close()
finally:
    srv.terminate()
print('ошибки страницы:',errs); print('ИТОГ:', 'BAD '+str(bad) if bad else 'всё ok')
