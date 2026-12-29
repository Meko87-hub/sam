from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8895','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8895/index.html'; bad=0; errs=[]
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
    def tap(t): A.click('#poA .po-opt >> text="%s"'%t); A.wait_for_timeout(250)
    def walk(role, stop=40):
        seen=[]
        for _ in range(stop):
            if A.is_hidden('#post') or A.locator('.po-review').count(): break
            q=Q(); seen.append(q)
            if q=='За сколько продаёте?' or 'бюджет' in q: break
            if A.is_visible('#poIn') and A.is_visible('#poSkip'): A.click('#poSkip')
            elif A.locator('#poA .po-opt').count(): A.locator('#poA .po-opt').first.click()
            elif A.is_visible('#poSkip'): A.click('#poSkip')
            else: A.click('#poSend')
            A.wait_for_timeout(250)
        return seen
    # грузовые: марка и модель кнопками
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Продажа автомобилей',sub:'Грузовые и автобусы'})"); A.wait_for_timeout(500)
    tap('Продаю'); tap('Самосвал')
    bt=A.locator('#poBrands .po-opt').all_inner_texts()
    ok('грузовые: вопрос «Какая марка?» — кнопки, первой КамАЗ', Q()=='Какая марка?' and bt[:3]==['КамАЗ','МАЗ','ГАЗ'] and len(bt)==12, str(bt))
    A.fill('#poIn','хов'); A.wait_for_timeout(300)
    ok('«хов» дописывается до Howo', A.locator('#poBrandAc .po-ac-b').count()>=1 and A.inner_text('#poBrandAc .po-ac-b >> nth=0')=='Howo', A.inner_text('#poBrandAc'))
    A.screenshot(path='wip/s88_truck.png'); A.fill('#poIn',''); tap('КамАЗ')
    ms=A.locator('#poA .po-opt').all_inner_texts()
    ok('модели КамАЗа кнопками и «Другое»', Q()=='Какая модель?' and '5511' in ms and '65115' in ms and ms[-1]=='Другое', str(ms))
    tap('5511'); seen=walk('Продаю')
    ok('продавца грузовика спрашивают про торг, обмен и рассрочку — перед ценой', seen[-4:]==['Торг возможен?','Рассматриваете обмен?','Продаёте в кредит или рассрочку?','За сколько продаёте?'], str(seen))
    A.evaluate("window.APP_NAV.back()"); A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    # покупателя про обмен и кредит не спрашиваем
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Продажа автомобилей',sub:'Спецтехника'})"); A.wait_for_timeout(500); tap('Куплю'); tap('Экскаватор')
    ok('спецтехника: свои марки', Q()=='Какая марка?' and 'Caterpillar' in A.inner_text('#poBrands') and 'Komatsu' in A.inner_text('#poBrands'))
    tap('Komatsu'); ok('у марки без списка моделей модель пишут сами', Q()=='Какая модель?' and A.is_visible('#poIn')); A.click('#poSkip'); A.wait_for_timeout(250)
    seen=walk('Куплю')
    ok('покупателя про обмен и рассрочку не спрашивают', 'Рассматриваете обмен?' not in seen and 'Продаёте в кредит или рассрочку?' not in seen and 'Торг возможен?' not in seen, str(seen))
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    for sh,mk in (('Мото и вело','Yamaha'),('Прицепы','Schmitz'),('Электромобили','Tesla')):
        A.evaluate("s=>window.APP_ADS.open({topic:'auto',comm:'Продажа автомобилей',sub:s})",sh); A.wait_for_timeout(500); tap('Продаю'); A.locator('#poA .po-opt').first.click(); A.wait_for_timeout(250)
        ok('%s: марки кнопками (%s)'%(sh,mk), Q()=='Какая марка?' and mk in A.inner_text('#poBrands'), A.inner_text('#poA')[:120])
        A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    # легковые: набрал «лада» — сохраняется как Lada, модели Lada
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Продажа автомобилей',sub:'Легковые'})"); A.wait_for_timeout(500); tap('Седан')
    A.fill('#poIn','шко'); A.wait_for_timeout(300); ok('легковые: «шко» → Skoda', A.inner_text('#poBrandAc .po-ac-b >> nth=0')=='Skoda', A.inner_text('#poBrandAc'))
    A.fill('#poIn','лада'); A.click('#poSend'); A.wait_for_timeout(300)
    ms=A.locator('#poA .po-opt').all_inner_texts(); ok('набрано «лада» — модели Lada кнопками', Q()=='Какая модель?' and 'Priora' in ms and 'Vesta' in ms, str(ms[:6]))
    ok('в ответах марка записана как Lada', 'Марка: Lada' in A.inner_text('#poSum'), A.inner_text('#poSum'))
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    # отбор на полке
    d=D(A); me=[x for x in d['people'] if x['handle']=='meret_a'][0]['id']; sub='Продажа автомобилей › Легковые'
    mk=lambda i,t,f: {'id':'car-%d'%i,'created_at':'2026-12-2%dT05:00:00.000Z'%i,'author':me,'person':me,'shop':None,'topic':'auto','sub':sub,'title':t,'facts':f,'price':10000+i,'cur':'USD','body':'Текст','photo':'0'*32+'_800x600.jpg','city':'Ашхабад','hidden':False}
    d['posts']=[mk(1,'Toyota Camry, 2018',[['Марка','Toyota'],['Модель','Camry'],['Обмен','Обмен возможен'],['Кредит','Возможна рассрочка']]), mk(2,'Toyota Corolla, 2015',[['Марка','Toyota'],['Модель','Corolla'],['Обмен','Без обмена'],['Кредит','Только полная оплата']]), mk(3,'Toyota Camry, 2012',[['Марка','Toyota'],['Модель','Camry']]), mk(4,'Kia Rio, 2019',[['Марка','Kia'],['Модель','Rio'],['Обмен','Только обмен']]), mk(5,'Продам ладу приору',[])]
    setdb(A,d); A.reload(); A.wait_for_timeout(1600)
    A.evaluate("window.APP_COMM.shelf('auto','Продажа автомобилей','Легковые')"); A.wait_for_timeout(1800); A.evaluate("window.APP_COMM.shelf('auto','Продажа автомобилей','Легковые')"); A.wait_for_timeout(900)
    tx=lambda sel: A.evaluate("s=>Array.prototype.map.call(document.querySelectorAll(s),function(b){return b.textContent})",sel)
    rows=lambda: A.locator('#cmList .cm-adlist .cm-ad').count()
    ok('на полке: «Обмен 2», «Рассрочка или кредит 1»', tx('#cmDeal .cm-brand')==['Обмен2','Рассрочка или кредит1'], str(tx('#cmDeal .cm-brand')))
    ok('марки: Toyota 3, Kia 1, Lada 1 (из названия старого объявления)', tx('#cmBrands .cm-brand')==['Все марки','Toyota3','Kia1','Lada1'] and rows()==5, str(tx('#cmBrands .cm-brand')))
    ok('модели не показаны, пока марка не выбрана', A.locator('#cmModels').count()==0)
    A.locator('#cmBrands .cm-brand', has_text='Toyota').click(); A.wait_for_timeout(300)
    ok('выбрана Toyota — ряд моделей: Camry 2, Corolla 1', tx('#cmModels .cm-brand')==['Все модели','Camry2','Corolla1'] and rows()==3, str(tx('#cmModels .cm-brand')))
    A.locator('#cmModels .cm-brand', has_text='Camry').click(); A.wait_for_timeout(300); ok('Toyota Camry — два объявления', rows()==2)
    A.locator('#cmDeal .cm-brand', has_text='Обмен').click(); A.wait_for_timeout(300)
    ok('плюс «Обмен» — одно объявление', rows()==1 and 'Camry, 2018' in A.inner_text('#cmList .cm-adlist'))
    A.screenshot(path='wip/s88_filter.png'); ok('полка с отбором не шире экрана', side(A)<=0)
    A.locator('#cmBrands .cm-brand', has_text='Kia').click(); A.wait_for_timeout(300); ok('смена марки сбрасывает модель: Kia с обменом — одно', rows()==1 and 'Kia Rio' in A.inner_text('#cmList .cm-adlist'))
    A.locator('#cmDeal .cm-brand', has_text='Рассрочка').click(); A.wait_for_timeout(300)
    ok('ничего не подошло — честная строка, а не пустота', rows()==0 and 'Уберите одно из условий' in A.inner_text('#cmList'))
    # ---- шаг 2: автотовары ----
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Запчасти и шины',sub:'Запчасти'})"); A.wait_for_timeout(500); tap('Продаю'); tap('Тормоза')
    ok('запчасти: «Для какой марки автомобиля?» — марки машин кнопками', Q()=='Для какой марки автомобиля?' and A.locator('#poBrands .po-opt').all_inner_texts()[:3]==['Toyota','Hyundai','Kia'] and 'Denso' not in A.inner_text('#poBrands'), A.inner_text('#poA')[:120])
    A.screenshot(path='wip/s89_part.png'); tap('Toyota')
    ok('затем модель этой марки кнопками', Q()=='Для какой модели?' and 'Camry' in A.locator('#poA .po-opt').all_inner_texts()); tap('Camry')
    ok('в ответах: Для марки Toyota, Для модели Camry', 'Для марки: Toyota' in A.inner_text('#poSum') and 'Для модели: Camry' in A.inner_text('#poSum'), A.inner_text('#poSum'))
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Запчасти и шины',sub:'Шины и диски'})"); A.wait_for_timeout(500); tap('Продаю'); tap('Шины летние'); tap('R16')
    ok('шины: ширина и профиль — кнопками', Q()=='Какая ширина шины?' and '215' in A.locator('#poA .po-opt').all_inner_texts()); tap('215'); ok('профиль', Q()=='Какой профиль?'); tap('60')
    ok('шины: марки шин кнопками', Q()=='Какая марка?' and A.locator('#poBrands .po-opt').all_inner_texts()[:3]==['Michelin','Bridgestone','Continental'], A.inner_text('#poBrands')[:80])
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Запчасти и шины',sub:'Масла и автохимия'})"); A.wait_for_timeout(500); tap('Продаю'); tap('Моторное масло')
    ok('масла: марки масел кнопками', Q()=='Какая марка?' and 'Castrol' in A.inner_text('#poBrands') and 'Mobil' in A.inner_text('#poBrands')); tap('Castrol')
    ok('вязкость — кнопками', Q()=='Какая вязкость?' and '5W-30' in A.locator('#poA .po-opt').all_inner_texts())
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    d=D(A); mk2=lambda i,sb,t,f: {'id':'g-%d'%i,'created_at':'2026-12-2%dT05:00:00.000Z'%(i%9),'author':me,'person':me,'shop':None,'topic':'auto','sub':'Запчасти и шины › '+sb,'title':t,'facts':f,'price':100+i,'cur':'TMT','body':'Текст','photo':'0'*32+'_800x600.jpg','city':'Ашхабад','hidden':False}
    d['posts']=d['posts']+[mk2(1,'Запчасти','Тормоза для Toyota Camry',[['Вид','Тормоза'],['Для марки','Toyota'],['Для модели','Camry']]), mk2(2,'Запчасти','Оптика для Toyota Corolla',[['Вид','Оптика'],['Для марки','Toyota'],['Для модели','Corolla']]), mk2(3,'Запчасти','Тормоза для Kia Rio',[['Вид','Тормоза'],['Для марки','Kia'],['Для модели','Rio']]), mk2(4,'Запчасти','Подвеска',[['Вид','Подвеска'],['Для автомобиля','киа серато 2015']]),
      mk2(5,'Шины и диски','Шины летние Michelin',[['Вид','Шины летние'],['Радиус','R16'],['Марка','Michelin']]), mk2(6,'Шины и диски','Шины зимние Hankook',[['Вид','Шины зимние'],['Радиус','R17'],['Марка','Hankook']]), mk2(7,'Шины и диски','Шины летние мишлен',[['Вид','Шины летние'],['Радиус','R16'],['Марка','мишлен']])]
    setdb(A,d); A.reload(); A.wait_for_timeout(1600)
    A.evaluate("window.APP_COMM.shelf('auto','Запчасти и шины','Запчасти')"); A.wait_for_timeout(1800); A.evaluate("window.APP_COMM.shelf('auto','Запчасти и шины','Запчасти')"); A.wait_for_timeout(900)
    ok('запчасти: ряд видов и ряд «для марки» (старое объявление «киа серато» посчитано как Kia)', tx('#cmKinds .cm-brand')==['Все виды','Тормоза2','Оптика1','Подвеска1'] and tx('#cmBrands .cm-brand')==['Для всех марок','Kia2','Toyota2'], str(tx('#cmKinds .cm-brand'))+str(tx('#cmBrands .cm-brand')))
    A.locator('#cmBrands .cm-brand', has_text='Toyota').click(); A.wait_for_timeout(300); A.locator('#cmKinds .cm-brand', has_text='Тормоза').click(); A.wait_for_timeout(300)
    ok('Toyota + Тормоза — одно объявление; модели Toyota показаны', rows()==1 and tx('#cmModels .cm-brand')==['Все модели','Camry1','Corolla1'], str(tx('#cmModels .cm-brand')))
    A.screenshot(path='wip/s89_parts.png'); ok('полка запчастей не шире экрана', side(A)<=0)
    A.evaluate("window.APP_COMM.shelf('auto','Запчасти и шины','Шины и диски')"); A.wait_for_timeout(900)
    ok('шины: вид, радиус и марка шин (Michelin 2 — оба написания)', tx('#cmKinds .cm-brand')==['Все виды','Шины летние2','Шины зимние1'] and tx('#cmSizes .cm-brand')==['Любой радиус','R162','R171'] and tx('#cmBrands .cm-brand')==['Все марки','Michelin2','Hankook1'] and rows()==3, str(tx('#cmSizes .cm-brand'))+str(tx('#cmBrands .cm-brand')))
    A.locator('#cmSizes .cm-brand', has_text='R17').click(); A.wait_for_timeout(300); ok('R17 — одно объявление', rows()==1)
    A.screenshot(path='wip/s89_tires.png')
    # ---- шаг 3: автоуслуги ----
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Автосервис',sub:'Ремонт'})"); A.wait_for_timeout(500); tap('Предлагаю услугу'); tap('Замена масла')
    ok('мастера спрашивают, с какими машинами работает', Q()=='С какими машинами работаете?' and A.locator('#poA .po-opt').all_inner_texts()[:3]==['Все марки','Японские и корейские','Немецкие и европейские'], str(A.locator('#poA .po-opt').all_inner_texts()))
    A.screenshot(path='wip/s90_master.png'); tap('Японские и корейские'); seen=walk('Предлагаю')
    ok('мастера не спрашивают «Какая у вас машина?», но спрашивают про запчасти и гарантию', 'Какая у вас машина?' not in seen and 'Чьи запчасти?' in seen, str(seen))
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Автосервис',sub:'Ремонт'})"); A.wait_for_timeout(500); tap('Ищу мастера'); tap('Тормоза')
    ok('клиента спрашивают «Какая у вас машина?» — марки кнопками', Q()=='Какая у вас машина?' and A.locator('#poBrands .po-opt').count()==12 and 'Toyota' in A.inner_text('#poBrands'), A.inner_text('#poA')[:100])
    A.screenshot(path='wip/s90_client.png'); tap('Hyundai'); ok('модель кнопками', Q()=='Какая модель?' and 'Elantra' in A.locator('#poA .po-opt').all_inner_texts()); tap('Elantra'); seen=walk('Ищу')
    ok('клиента не спрашивают про запчасти мастера, гарантию и «с какими машинами»', 'Чьи запчасти?' not in seen and 'С какими машинами работаете?' not in seen, str(seen))
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    d=D(A); mk3=lambda i,t,f: {'id':'s-%d'%i,'created_at':'2026-12-2%dT05:00:00.000Z'%i,'author':me,'person':me,'shop':None,'topic':'auto','sub':'Автосервис › Ремонт','title':t,'facts':f,'price':50+i,'cur':'TMT','body':'Текст','photo':'0'*32+'_800x600.jpg','city':'Ашхабад','hidden':False}
    d['posts']=d['posts']+[mk3(1,'Замена масла',[['Я','Предлагаю услугу'],['Услуга','Замена масла'],['Марки','Японские и корейские']]), mk3(2,'Тормоза',[['Я','Предлагаю услугу'],['Услуга','Тормоза'],['Марки','Все марки']]), mk3(3,'Тормоза для Hyundai Elantra',[['Я','Ищу мастера'],['Услуга','Тормоза'],['Для марки','Hyundai'],['Для модели','Elantra']]), mk3(4,'Подвеска',[['Я','Ищу мастера'],['Услуга','Подвеска'],['Автомобиль','тойота камри 2015']])]
    setdb(A,d); A.reload(); A.wait_for_timeout(1600)
    A.evaluate("window.APP_COMM.shelf('auto','Автосервис','Ремонт')"); A.wait_for_timeout(1800); A.evaluate("window.APP_COMM.shelf('auto','Автосервис','Ремонт')"); A.wait_for_timeout(900)
    ok('полка услуг: «Мастера и заявки», услуги, специализация, машина клиента', tx('#cmRoles .cm-brand')==['Мастера и заявки','Ищу мастера2','Предлагаю услугу2'] and tx('#cmKinds .cm-brand')[:2]==['Все услуги','Тормоза2'] and tx('#cmSizes .cm-brand')==['Любые машины','Все марки1','Японские и корейские1'] and tx('#cmBrands .cm-brand')==['Машина: любая','Hyundai1','Toyota1'], str(tx('#cmRoles .cm-brand'))+str(tx('#cmKinds .cm-brand'))+str(tx('#cmSizes .cm-brand'))+str(tx('#cmBrands .cm-brand')))
    A.locator('#cmRoles .cm-brand', has_text='Предлагаю').click(); A.wait_for_timeout(300); A.locator('#cmKinds .cm-brand', has_text='Тормоза').click(); A.wait_for_timeout(300)
    ok('«Предлагаю услугу» + «Тормоза» — один мастер', rows()==1)
    A.screenshot(path='wip/s90_shelf.png'); ok('полка услуг не шире экрана', side(A)<=0)
    # мойка и химчистка: цена по размеру машины — две группы
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Автосервис',sub:'Мойка и химчистка'})"); A.wait_for_timeout(500); tap('Предлагаю услугу'); tap('Химчистка салона')
    ok('мойка, мастер: «Какие машины обслуживаете?» — две ценовые группы и «Любые»', Q()=='Какие машины обслуживаете?' and A.locator('#poA .po-opt').all_inner_texts()==['Легковые, внедорожники, минивэны','Грузовые и автобусы','Любые'], str(A.locator('#poA .po-opt').all_inner_texts()))
    A.screenshot(path='wip/s91_wash.png'); ok('вопрос не шире экрана', side(A)<=0)
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    A.evaluate("window.APP_ADS.open({topic:'auto',comm:'Автосервис',sub:'Мойка и химчистка'})"); A.wait_for_timeout(500); tap('Ищу мастера'); tap('Мойка кузова')
    ok('мойка, клиент: «Какая у вас машина?» — две группы', Q()=='Какая у вас машина?' and A.locator('#poA .po-opt').all_inner_texts()==['Легковые, внедорожники, минивэны','Грузовые и автобусы'])
    A.evaluate("for(var i=0;i<20;i++){window.APP_NAV.back()}"); A.wait_for_timeout(400)
    d=D(A); mk4=lambda i,t,f: {'id':'w-%d'%i,'created_at':'2026-12-2%dT05:00:00.000Z'%i,'author':me,'person':me,'shop':None,'topic':'auto','sub':'Автосервис › Мойка и химчистка','title':t,'facts':f,'price':30+i,'cur':'TMT','body':'Текст','photo':'0'*32+'_800x600.jpg','city':'Ашхабад','hidden':False}
    d['posts']=d['posts']+[mk4(1,'Мойка кузова',[['Я','Предлагаю услугу'],['Услуга','Мойка кузова'],['Машина','Легковые, внедорожники, минивэны']]), mk4(2,'Мойка кузова',[['Я','Предлагаю услугу'],['Услуга','Мойка кузова'],['Машина','Грузовые и автобусы']]), mk4(3,'Химчистка салона',[['Я','Предлагаю услугу'],['Услуга','Химчистка салона'],['Машина','Легковые, внедорожники, минивэны']])]
    setdb(A,d); A.reload(); A.wait_for_timeout(1600)
    A.evaluate("window.APP_COMM.shelf('auto','Автосервис','Мойка и химчистка')"); A.wait_for_timeout(1800); A.evaluate("window.APP_COMM.shelf('auto','Автосервис','Мойка и химчистка')"); A.wait_for_timeout(900)
    ok('полка мойки: отбор по группе машин', tx('#cmSizes .cm-brand')==['Любые машины','Легковые, внедорожники, минивэны2','Грузовые и автобусы1'], str(tx('#cmSizes .cm-brand')))
    A.locator('#cmSizes .cm-brand', has_text='Грузовые').click(); A.wait_for_timeout(300); ok('«Грузовые и автобусы» — одна мойка', rows()==1)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
