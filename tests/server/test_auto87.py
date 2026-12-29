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
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
