from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8784','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8784/index.html'; bad=0; errs=[]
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
    def user(extra='',w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')")
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def photo(pg):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files('shots/src.jpg'); pg.wait_for_timeout(1200)
    def tap(pg,text): pg.click(f'#poA .po-opt >> text="{text}"'); pg.wait_for_timeout(180)
    Q=lambda pg: pg.inner_text('#poQ')
    A=user(); A.click('#fdNew'); A.wait_for_timeout(500); ok('без страницы объявление не подать', A.is_visible('#meEdit') and A.is_hidden('#post'))
    A.click('#meEditClose'); A.wait_for_timeout(200); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); page(A,'Мерет','meret')
    # ---- автомобиль: вопросы и ответы касанием ----
    A.click('#fdNew'); A.wait_for_timeout(400)
    ok('шаг 1: «Расскажи ДайФу» и разделы плитками', Q(A)=='О чём объявление?' and A.locator('#poA .po-tile').count()==24 and A.locator('#poA .po-tile').first.get_attribute('id')=='poTell' and A.is_hidden('#poFoot') and A.is_hidden('#orb')); A.screenshot(path='shots/ad_1.png')
    A.click('#poA .po-tile >> text="Авто и транспорт"'); A.wait_for_timeout(200); A.click('#poA .cm-row >> text="Продажа автомобилей"'); A.wait_for_timeout(200)
    ok('шаг 3: полки', 'какая полка' in Q(A) and A.locator('#poA .po-opt').count()==10); tap(A,'Легковые')
    ok('вопрос о кузове', Q(A)=='Какой кузов?'); tap(A,'Седан')
    ok('вопрос о марке: 12 ходовых марок кнопками и поле для другой', Q(A)=='Какая марка?' and A.locator('#poBrands .po-opt').count()==12 and A.is_visible('#poIn')); A.screenshot(path='shots/ad_brand.png'); tap(A,'Toyota')
    ms=A.locator('#poA .po-opt').all_inner_texts(); ok('модели выбранной марки', Q(A)=='Какая модель?' and ms[:4]==['Camry','Corolla','Land Cruiser','Land Cruiser Prado'] and 'Highlander' in ms, str(ms[:5])); A.screenshot(path='shots/ad_model.png'); tap(A,'Camry')
    ok('год: список лет', Q(A)=='Какой год выпуска?' and A.locator('#poA .po-opt').first.inner_text()=='2026'); A.screenshot(path='shots/ad_year.png'); tap(A,'2018')
    ok('цвет с образцами', Q(A)=='Какой цвет?' and A.locator('#poA .po-opt.col i').count()==16); A.screenshot(path='shots/ad_color.png'); tap(A,'Белый')
    ok('пробег: число и км или мили', Q(A)=='Какой пробег?' and A.locator('#poA .po-opt').all_inner_texts()==['км','миль'] and A.is_visible('#poSend')); A.fill('#poIn','120000abc'); ok('в пробеге только цифры', A.input_value('#poIn')=='120000'); tap(A,'миль'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(200)
    tap(A,'Автомат'); ok('можно пропустить вопрос', Q(A)=='На чём ездит?' and A.is_visible('#poSkip')); A.click('#poSkip'); A.wait_for_timeout(200); tap(A,'Отличное')
    ok('после состояния — торг', Q(A)=='Торг возможен?'); tap(A,'Торг возможен')
    ok('вопрос об обмене: пять вариантов', Q(A)=='Рассматриваете обмен?' and A.locator('#poA .po-opt').all_inner_texts()==['Без обмена','Обмен возможен','Обмен с моей доплатой','Обмен с вашей доплатой','Только обмен']); A.screenshot(path='shots/ad_swap.png'); tap(A,'Обмен с вашей доплатой')
    ok('вопрос о кредите и рассрочке с честной подсказкой', Q(A)=='Продаёте в кредит или рассрочку?' and A.locator('#poA .po-opt').all_inner_texts()==['Только полная оплата','Возможна рассрочка','Возможен кредит'] and 'кредитов не выдаёт' in A.inner_text('#post')); tap(A,'Возможна рассрочка')
    ok('цена: сумма и 15 валют', Q(A)=='За сколько продаёте?' and A.locator('#poA .po-opts .po-opt').count()==15 and A.locator('#poA .po-opt.on').inner_text()=='TMT'); A.fill('#poIn','15000'); tap(A,'USD'); A.screenshot(path='shots/ad_price.png')
    sm=A.inner_text('#poSum'); ok('сверху видны данные ответы', 'Марка: Toyota' in sm and 'Пробег: 120 000 миль' in sm and 'Топливо' not in sm, sm[:120])
    A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(300)
    rv=A.inner_text('.po-review'); ok('итог: заголовок, цена, ответы', 'Toyota Camry, 2018' in rv and '15 000 USD' in rv and 'Седан' in rv and 'Белый' in rv, rv[:120])
    ok('без фото публиковать нельзя: кнопка закрыта и говорит, что сделать', A.is_disabled('#poSend') and A.inner_text('#poSend')=='Сначала добавьте фото' and 'хотя бы одно фото' in A.inner_text('#post'))
    ok('предложена картинка раздела с честным пояснением', A.is_visible('#poIllus') and 'Иллюстрация' in A.inner_text('#poIllus') and A.get_attribute('#poIllus img','src').startswith('img/'), A.get_attribute('#poIllus img','src')); A.screenshot(path='wip/ad_nophoto.png')
    A.click('#poIllus'); A.wait_for_timeout(600)
    ok('картинка раздела встала с пометкой «Иллюстрация», публиковать можно', A.locator('#poMedia .po-mt').count()==1 and 'Иллюстрация' in A.inner_text('#poMedia') and A.is_enabled('#poSend') and A.inner_text('#poSend')=='Опубликовать' and not A.locator('#poIllus').count())
    A.fill('#poText','Один хозяин, не битая'); A.screenshot(path='wip/ad_illus.png')
    A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1500)
    ps=D(A).get('posts',[]); x=ps[0] if ps else {}
    ok('объявление на сервере со всеми ответами', len(ps)==1 and x['topic']=='auto' and x['sub']=='Продажа автомобилей › Легковые' and x['title']=='Toyota Camry, 2018' and x['price']==15000 and x['cur']=='USD' and ['Марка','Toyota'] in x['facts'] and ['Пробег','120 000 миль'] in x['facts'] and bool(x.get('photo')) and ['_illus','1'] in x['facts'] and not any(f[0]=='Топливо' for f in x['facts']), str(x)[:260])
    ok('открыта полка, объявление на ней', A.is_visible('#comm') and A.inner_text('#cmTitle')=='Легковые' and 'Продажа автомобилей' in A.inner_text('#cmSub') and A.locator('.cm-ad').count()==1 and 'Toyota Camry, 2018' in A.inner_text('.cm-ad') and '15 000 USD' in A.inner_text('.cm-ad'), A.inner_text('#cmList')[:120]); A.screenshot(path='shots/ad_shelf.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('над объявлениями плитки полок', A.locator('.cm-subs .cm-mini').count()==10 and '1 объявление' in A.inner_text('.cm-subs .cm-mini >> nth=0')); A.click('.cm-subs .cm-mini >> text="Внедорожники"'); A.wait_for_timeout(200); ok('на чужой полке его нет', A.locator('.cm-ad').count()==0); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200)
    A.click('.cm-ad'); A.wait_for_timeout(400); t=A.inner_text('#adBody'); ok('объявление открывается целиком', A.is_visible('#adView') and 'Toyota Camry, 2018' in t and 'Один хозяин' in t and 'Мерет' in t and A.is_hidden('#orb'), t[:100]); A.screenshot(path='shots/ad_view.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); ok('«назад» возвращает на полку', A.is_hidden('#adView') and A.is_visible('#comm'))
    ok('в сообществе с полками кнопки «Подать объявление» нет', A.locator('.cm-acts').count()==0); A.click('.cm-subs .cm-mini >> nth=0'); A.wait_for_timeout(300)
    A.click('.cm-acts .pf-main'); A.wait_for_timeout(300); ok('«Подать объявление» в последнем подразделе сразу задаёт вопросы, полку не спрашивает', A.is_visible('#post') and 'какая полка' not in Q(A), Q(A)); ok('полка под мастером спрятана, тексты не накладываются', A.is_hidden('#comm')); A.screenshot(path='shots/ad_over.png'); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); ok('«назад» закрывает мастер', A.is_hidden('#post') and A.is_visible('#comm')); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    A.evaluate("window.APP_FEED.go('feed')"); A.wait_for_timeout(600); c=A.locator('.fd-card').first.inner_text(); ok('в ленте у объявления короткая подпись: название, цена, главное', 'Toyota Camry, 2018' in c and '15 000 USD' in c and A.locator('.fd-ad .fd-cap').count()>=1 and A.locator('.fd-ad .fd-fact').count()>=5 and not A.locator('.fd-ad .fd-fact').first.is_visible(), c[:120]); A.screenshot(path='shots/ad_feed.png')
    # ---- возврат к ответу и другая марка ----
    A.click('#fdNew'); A.click('#poA .po-tile >> text="Авто и транспорт"'); A.click('#poA .cm-row >> text="Продажа автомобилей"'); tap(A,'Легковые'); tap(A,'Седан'); A.fill('#poIn','победа'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(200)
    ok('своя марка: модель пишется руками', Q(A)=='Какая модель?' and A.is_visible('#poIn')); A.fill('#poIn','968'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(200)
    A.click('#poSum .po-opt >> text="Марка: победа"'); A.wait_for_timeout(200); ok('касание по ответу возвращает к вопросу', Q(A)=='Какая марка?')
    A.evaluate("window.APP_NAV.back();window.APP_NAV.back();window.APP_NAV.back();window.APP_NAV.back();window.APP_NAV.back()"); A.wait_for_timeout(300); ok('«назад» по шагам закрывает мастер', A.is_hidden('#post'))
    # ---- страна, регион, город ----
    A.evaluate("window.APP_ADS.open({topic:'jobs',comm:'Ищу работу',sub:'Водители'})"); A.wait_for_timeout(300)
    A.click('#poProfAc .po-ac-b >> nth=0'); A.wait_for_timeout(150); A.click('#poSend'); A.wait_for_timeout(200)   # профессия обязательна
    [(A.click('#poSkip'), A.wait_for_timeout(120)) for _ in range(4)]; A.click('#poSend'); A.wait_for_timeout(150); [(A.click('#poSkip'), A.wait_for_timeout(120)) for _ in range(4)]
    ok('место взято со страницы: страна и город', A.inner_text('#poWhere strong')=='Туркменистан › Ашхабад', A.inner_text('#poWhere')); A.screenshot(path='shots/ad_where.png')
    A.click('#poWhere'); A.wait_for_timeout(200); ok('шаг: страна, 12 стран и «Другая»', Q(A)=='В какой стране?' and A.locator('#poA .po-opt').count()==13 and A.locator('#poA .po-opt.on').inner_text()=='Туркменистан'); A.screenshot(path='shots/ad_country.png')
    tap(A,'Туркменистан'); ok('шаг: регион, 6 регионов', 'какой регион' in Q(A) and A.locator('#poA .po-opt').count()==6); tap(A,'Марыйский велаят')
    ok('шаг: города региона', Q(A)=='Какой город или посёлок?' and 'Байрамали' in A.locator('#poA .po-opt').all_inner_texts()); A.screenshot(path='shots/ad_city.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» возвращает к региону', 'какой регион' in Q(A)); tap(A,'Марыйский велаят'); tap(A,'Байрамали')
    ok('место выбрано', A.inner_text('#poWhere strong')=='Туркменистан › Марыйский велаят › Байрамали')
    A.click('#poWhere'); tap(A,'Россия'); ok('страна без регионов: сразу города', Q(A)=='Какой город или посёлок?' and 'Казань' in A.locator('#poA .po-opt').all_inner_texts()); tap(A,'Другой город или посёлок'); A.fill('#poIn','Елабуга'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(200)
    ok('свой город пишется руками', A.inner_text('#poWhere strong')=='Россия › Елабуга'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1400)
    w=[q for q in D(A)['posts'] if q['topic']=='jobs'][0]; ok('место на сервере', w['city']=='Елабуга' and ['_country','Россия'] in w['facts'] and not any(f[0]=='_region' for f in w['facts']), str(w)[:200])
    ok('чужая страна видна в строке объявления', 'Россия, Елабуга' in A.inner_text('.cm-job'), A.inner_text('.cm-job')[:90])
    A.evaluate("window.APP_ADS.open({topic:'jobs',comm:'Ищу работу',sub:'Водители'})"); A.wait_for_timeout(300); A.click('#poWhere') if False else None
    A.click('#poProfAc .po-ac-b >> nth=0'); A.wait_for_timeout(150); A.click('#poSend'); A.wait_for_timeout(200)
    [(A.click('#poSkip'), A.wait_for_timeout(120)) for _ in range(4)]; A.click('#poSend'); A.wait_for_timeout(150); [(A.click('#poSkip'), A.wait_for_timeout(120)) for _ in range(4)]
    ok('место запомнено для следующего объявления', A.inner_text('#poWhere strong')=='Россия › Елабуга'); A.click('#poWhere'); tap(A,'Туркменистан'); tap(A,'город Ашхабад'); ok('регион с одним городом не спрашивает город', A.inner_text('#poWhere strong')=='Туркменистан › Ашхабад')
    A.evaluate("for(var i=0;i<16;i++)window.APP_NAV.back()"); A.wait_for_timeout(300); A.evaluate("window.APP_FEED.go('feed')"); A.wait_for_timeout(300)
    # ---- попутчики ----
    A.click('#fdNew'); A.click('#poA .po-tile >> text="Авто и транспорт"'); A.click('#poA .cm-row >> text="Попутчики"'); tap(A,'Между городами')
    ok('попутчики: подразделы без названий городов', A.evaluate("window.APP_COMM.groups().filter(function(g){return g.id==='auto'})[0].s[1].u.map(function(u){return u.n||u}).join('|')")=='Между городами|Регулярные поездки|В аэропорт и на вокзал|К морю и на отдых|Посылки с попутчиком|За границу')
    tap(A,'Водитель: есть места')
    ok('откуда: поле с подсказкой и список стран', Q(A)=='Откуда едете?' and A.is_visible('#poIn') and A.locator('#poA .pt-list .po-opt').count()==12, Q(A))
    A.fill('#poIn','ашх'); A.wait_for_timeout(300); sg=A.locator('#poA .lg-sug button').all_inner_texts()
    ok('пишем «ашх» — готовая точка со страной', sg[:1]==['Туркменистан, Ашхабад'], str(sg)); A.screenshot(path='wip/ride_from.png'); A.locator('#poA .lg-sug button').first.click(); A.wait_for_timeout(300)
    ok('куда: тот же вопрос', Q(A)=='Куда едете?'); A.click('#poA .pt-list .po-opt >> text="Туркменистан"'); A.wait_for_timeout(250)
    ok('страна выбрана — регионы', 'Марыйский велаят' in A.locator('#poA .po-opt').all_inner_texts() and A.is_visible('#poA .pt-crumb')); tap(A,'Марыйский велаят')
    ok('регион выбран — города и своё поле', 'Мары' in A.locator('#poA .po-opt').all_inner_texts() and 'Байрамали' in A.locator('#poA .po-opt').all_inner_texts() and A.is_visible('#poIn')); A.screenshot(path='wip/ride_city.png'); tap(A,'Мары')
    for v in ['Завтра','Утром','2','Небольшая сумка']: tap(A,v)
    ok('цена с человека, валюта запомнена', 'с человека' in Q(A) and A.locator('#poA .po-opt.on').inner_text()=='USD'); A.fill('#poIn','50'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(200); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1400)
    r=[q for q in D(A)['posts'] if q['topic']=='auto' and 'Попутчики' in q['sub']]
    ok('попутка: заголовок маршрутом', len(r)==1 and r[0]['title']=='Ашхабад → Мары, завтра' and r[0]['price']==50 and r[0]['cur']=='USD' and ['_unit','с человека'] in r[0]['facts'], str(r[:1])[:200])
    ok('цена показана с единицей', '50 USD с человека' in A.inner_text('.cm-ad'), A.inner_text('.cm-ad')[:80])
    f=dict((x,y) for x,y in r[0]['facts'] if not x.startswith('_'))
    ok('точки записаны по порядку: страна, регион, город', f.get('Откуда')=='Туркменистан, Ашхабад' and f.get('Куда')=='Туркменистан, Марыйский велаят, Мары', str(f))
    row=A.inner_text('.cm-ad')
    ok('в списке: метка «Водитель», короткий маршрут, когда и места', 'Водитель' in row and 'Ашхабад → Мары' in row and 'мест: 2' in row and A.is_visible('#lgBar') and A.locator('#lgBar [data-side]').all_inner_texts()==['Все','Водители','Пассажиры'] and A.locator('#lgOwn').count()==0, row[:160])
    A.screenshot(path='wip/ride_list.png')
    A.fill('#lgTo','марыйский'); A.wait_for_timeout(450); n1=A.locator('#cmList .lg-list .cm-ad').count(); A.fill('#lgTo','Дашогуз'); A.wait_for_timeout(450); n2=A.locator('#cmList .lg-list .cm-ad').count(); A.fill('#lgTo',''); A.click('#lgBar [data-side=cargo]'); A.wait_for_timeout(300); n3=A.locator('#cmList .lg-list .cm-ad').count(); A.click('#lgBar [data-side=""]'); A.wait_for_timeout(200)
    ok('отбор: по региону находит, по другому городу — нет, «Пассажиры» — пусто', (n1,n2,n3)==(1,0,0), str((n1,n2,n3)))
    # ---- квартира: только хозяева, район с подсказками, договорная цена ----
    A.evaluate("window.APP_ADS.open()"); A.click('#poA .po-tile >> text="Недвижимость"'); A.click('#poA .cm-row >> text="Продажа от хозяев"'); tap(A,'Квартиры')
    ok('первым спрашивает, хозяин ли', Q(A)=='Кто подаёт объявление?' and A.locator('#poA .po-opt').all_inner_texts()==['Хозяин','Родственник хозяина'] and 'Посредников' in A.inner_text('#poHint'))
    tap(A,'Хозяин'); tap(A,'3'); A.fill('#poIn','78'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); tap(A,'4'); tap(A,'Кирпичный'); tap(A,'Евроремонт'); tap(A,'С мебелью'); tap(A,'Документы готовы')
    A.fill('#poIn','мир'); A.wait_for_timeout(200); ok('район: подсказки справочника', 'Мир 2' in A.locator('#poA .bz-sug button').all_inner_texts()); A.click('#poA .bz-sug button >> text="Мир 2"'); A.wait_for_timeout(200)
    tap(A,'Цена договорная'); rv=A.inner_text('.po-review'); ok('итог квартиры', '3-комн. квартира, 78 м²' in rv and 'Договорная' in rv and 'Мир 2' in rv, rv[:140])
    photo(A); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1500); fl=[q for q in D(A)['posts'] if q['topic']=='realty']
    ok('квартира на сервере с фото', len(fl)==1 and fl[0]['photo'] and fl[0].get('price') is None and ['Цена','Договорная'] in fl[0]['facts'] and ['Район','Мир 2'] in fl[0]['facts'])
    # ---- простая публикация ----
    A.evaluate("window.APP_FEED.go('feed')"); A.click('#fdNew'); A.click('#poA .po-tile >> text="Просто фото из жизни города"'); A.wait_for_timeout(200)
    ok('простая публикация: без фото нельзя', A.is_disabled('#poSend') and 'фото' in A.inner_text('#poSend')); photo(A); A.fill('#poText','Закат над Копетдагом'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1500)
    pl=[q for q in D(A)['posts'] if q['topic']=='life']; ok('простая публикация уходит в ленту, не на полку', len(pl)==1 and not pl[0].get('sub') and A.is_hidden('#comm') and 'Закат' in A.locator('.fd-card').first.inner_text())
    # ---- чужой человек, жалоба, удаление ----
    B=user(); sync(A,B); page(B,'Айлар','aylar'); B.reload(); B.wait_for_timeout(1300)
    nB=B.locator('.fd-post').count(); withPic=len([q for q in D(B)['posts'] if (q.get('photo') or q.get('video')) and not (['_illus','1'] in (q.get('facts') or []) and not q.get('video'))]); ok('Б видит в ленте публикации со своим фото и видео; объявления с картинкой раздела остаются в каталоге', nB==withPic and nB<5, (nB,withPic))
    c2=B.locator('.fd-ad').first; ok('у чужого объявления «Написать», флажка жалобы нет', 'Написать' in c2.inner_text() and c2.locator('[aria-label="Пожаловаться"]').count()==0 and B.locator('.fd-ad [aria-label="Пожаловаться"]').count()==0)
    fl=B.locator('.fd-post:not(.fd-ad)').first.locator('[aria-label="Пожаловаться"]'); fl.click(); B.wait_for_timeout(300); fl.click(); B.wait_for_timeout(700); ok('жалоба в два касания убирает публикацию', len(D(B)['post_reports'])==1 and B.locator('.fd-post').count()==nB-1)
    dl=A.locator('.fd-post').first.locator('[aria-label="Удалить публикацию"]'); dl.click(); A.wait_for_timeout(300); dl.click(); A.wait_for_timeout(800); ok('автор удаляет свою в два касания', len(D(A)['posts'])==4)
    # ---- сбои ----
    A.evaluate("window.APP_ADS.open({topic:'jobs',comm:'Ищу работу',sub:'Водители'})"); A.wait_for_timeout(300); ok('с полки «Работа» сразу вопрос о профессиях: профессии этой полки', Q(A)=='Кем вы можете работать?' and 'Водитель-экспедитор' in A.locator('#poProfAc .po-ac-b').all_inner_texts())
    A.click('#poProfAc .po-ac-b >> text="Водитель легкового автомобиля"'); A.wait_for_timeout(150); A.click('#poSend'); A.wait_for_timeout(200)
    [(A.click('#poSkip'), A.wait_for_timeout(150)) for _ in range(4)]; A.click('#poSend'); A.wait_for_timeout(150); [(A.click('#poSkip'), A.wait_for_timeout(150)) for _ in range(4)]
    A.wait_for_timeout(100); A.evaluate("localStorage.setItem('fake.offline','1')"); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(900)
    ok('без связи: ответы на месте, можно повторить', A.is_visible('#post') and 'Нет связи' in A.inner_text('#poInfo') and 'Ищу работу: водитель легкового автомобиля' in A.inner_text('.po-review'))
    A.evaluate("localStorage.removeItem('fake.offline')"); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1400); ok('повтор публикует', any(q['title']=='Ищу работу: водитель легкового автомобиля' for q in D(A)['posts']))
    O=user("localStorage.setItem('fake.noads','1');localStorage.setItem('me.profile',JSON.stringify({handle:'old_db',name:'Старая база',city:'Ашхабад',photo:'',tags:[],synced:''}))"); O.wait_for_timeout(2500)
    O.evaluate("window.APP_ADS.open({topic:'jobs',comm:'Ищу работу',sub:'Водители'})"); O.wait_for_timeout(300)
    O.click('#poProfAc .po-ac-b >> nth=0'); O.wait_for_timeout(150); O.click('#poSend'); O.wait_for_timeout(200)
    [(O.click('#poSkip'), O.wait_for_timeout(120)) for _ in range(4)]; O.click('#poSend'); O.wait_for_timeout(150); [(O.click('#poSkip'), O.wait_for_timeout(120)) for _ in range(4)]
    O.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); O.wait_for_timeout(450); O.click('#poSend'); O.wait_for_timeout(1000); ok('база без обновления: понятная строка', 'после обновления базы' in O.inner_text('#poInfo'), O.inner_text('#poInfo'))
    O.evaluate("for(var i=0;i<12;i++)window.APP_NAV.back()"); O.wait_for_timeout(400); ok('лента на старой базе работает', O.is_hidden('#post') and O.is_visible('#feed'))
    T=user(w=800,h=1280,extra="localStorage.setItem('me.profile',JSON.stringify({handle:'tab',name:'Планшет',city:'Ашхабад',photo:'',tags:[],synced:''}))"); T.wait_for_timeout(2500); T.evaluate("window.APP_ADS.open()"); T.wait_for_timeout(300)
    ok('планшет: вбок не ползёт', T.evaluate("document.documentElement.scrollWidth-innerWidth")==0); T.screenshot(path='shots/ad_tab.png')
    ok('телефон: вбок не ползёт', A.evaluate("document.documentElement.scrollWidth-innerWidth")==0)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
