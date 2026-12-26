from playwright.sync_api import sync_playwright
import subprocess, time, json, base64, io
from PIL import Image
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8781','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8781/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def fdb(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
buf=io.BytesIO(); Image.new('RGB',(900,600),(180,90,30)).save(buf,'JPEG'); open('wip/dish.jpg','wb').write(buf.getvalue())
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844,name='Меко',handle='meko_dad'):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'%s',name:'%s',city:'Ашхабад',photo:'',tags:[],synced:''}))"%(handle,name)); pg.reload(); pg.wait_for_timeout(600); return pg
    A=user()
    # создаём кафе
    A.evaluate("window.APP_BIZ.start()"); A.wait_for_timeout(300)
    A.fill('#bizFind','кафе'); A.wait_for_timeout(200); A.click('#bizKinds .bz-kind-b >> nth=0'); A.wait_for_timeout(300)
    if A.is_visible('#bizPlacesBtn'):
        A.click('#bizPlacesBtn'); A.wait_for_timeout(300); A.fill('#bcQ','национальная кух'); A.wait_for_timeout(300); A.locator('#bcBody .bz-cat-row').first.click(); A.click('#bcDone'); A.wait_for_timeout(200)
    for _ in range(6):
        if A.is_visible('#bizName'): break
        A.click('#bizNext'); A.wait_for_timeout(300)
    A.fill('#bizName','Чайхана Ак Ёл')
    if A.is_visible('#vnSeats'): A.fill('#vnSeats','40')
    for _ in range(8):
        if A.is_visible('#bizView'): break
        if A.is_visible('#bizItem') and A.locator('#bizItems > *').count()==0: A.fill('#bizItem','Бизнес-ланч'); A.fill('#bizPrice','60'); A.click('#bizAdd')
        A.click('#bizNext'); A.wait_for_timeout(500)
    ok('страница кафе создана и открыта', A.is_visible('#bizView') and 'Чайхана' in A.inner_text('#bvName'), A.inner_text('#bizInfo') if A.is_visible('#bizInfo') else '')
    A.evaluate("document.getElementById('bizViewClose').click()"); A.wait_for_timeout(300)
    A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(600)
    ok('хозяину кафе: строка «Меню — Создать», вкладки «Меню» пока нет', A.is_visible('#bvMenuBtn') and 'Создать' in A.inner_text('#bvMenuBtn') and A.is_hidden('#bvTabMenu'), A.inner_text('#bvManage')[:200])
    A.click('#bvMenuBtn'); A.wait_for_timeout(300)
    ok('редактор меню открыт, пустой, с подсказкой и кнопкой', A.is_visible('#menuEd') and A.is_visible('#meAdd') and 'Соберите меню' in A.inner_text('#meBody'))
    A.click('#meAdd'); A.wait_for_timeout(300)
    ok('окно блюда: подсказки разделов', A.is_visible('#menuForm') and A.locator('#mfCats .mf-chip').count()==8 and A.is_visible('#mfMore') and A.is_hidden('#mfDel'))
    A.click('#mfSave'); A.wait_for_timeout(200); ok('без названия не сохраняет', 'название' in A.inner_text('#mfNote').lower())
    A.fill('#mfTitle','Плов с бараниной'); A.click('#mfSave'); A.wait_for_timeout(200); ok('без раздела не сохраняет', 'раздел' in A.inner_text('#mfNote').lower())
    A.click('#mfCats .mf-chip >> text="Горячие блюда"'); A.fill('#mfPrice','45x'); A.fill('#mfPortion','350 г'); A.fill('#mfBody','Рис, баранина, морковь, нут.')
    ok('цена — только цифры', A.input_value('#mfPrice')=='45')
    A.set_input_files('#mfFile','wip/dish.jpg'); A.wait_for_timeout(500)
    ok('фото выбрано и показано', A.locator('#mfPic img').count()==1 and A.is_visible('#mfNoPic'))
    A.screenshot(path='wip/menu_form.png')
    A.click('#mfMore'); A.wait_for_timeout(900)
    d=fdb(A).get('shop_menu',[])
    ok('блюдо сохранено с фото; окно открыто заново с тем же разделом', len(d)==1 and d[0]['title']=='Плов с бараниной' and d[0]['price']==45 and 'menu-' in d[0]['photo'] and A.is_visible('#menuForm') and A.input_value('#mfCat')=='Горячие блюда' and A.input_value('#mfTitle')=='', json.dumps(d,ensure_ascii=False)[:300])
    A.fill('#mfTitle','Манты'); A.fill('#mfPrice','40'); A.click('#mfMore'); A.wait_for_timeout(700)
    A.fill('#mfTitle','Чай зелёный'); A.fill('#mfCat','напитки'); A.fill('#mfPrice','10'); A.fill('#mfPortion','чайник'); A.click('#mfMore'); A.wait_for_timeout(700)
    A.fill('#mfTitle','Компот'); A.click('#mfCats .mf-chip >> text="напитки"'); A.fill('#mfPrice','8'); A.click('#mfSave'); A.wait_for_timeout(700)
    ok('четыре блюда, два раздела; редактор показывает итог', len(fdb(A)['shop_menu'])==4 and A.is_hidden('#menuForm') and A.locator('#meBody .me-row').count()==4 and A.locator('#meBody .me-cat').count()==2 and '4 позиции · 2 раздела' in A.inner_text('#meBody'), A.inner_text('#meBody')[:300])
    A.screenshot(path='wip/menu_ed.png'); ok('редактор не шире экрана', side(A)==0)
    # закончилось
    A.locator('#meBody .me-row', has_text='Манты').locator('.me-sw').click(); A.wait_for_timeout(400)
    ok('«закончилось» одним касанием', [x for x in fdb(A)['shop_menu'] if x['title']=='Манты'][0]['off'] is True and 'закончилось: 1' in A.inner_text('#meBody') and 'Нет' in A.locator('#meBody .me-row', has_text='Манты').inner_text())
    # порядок разделов
    A.locator('#meBody .me-cat', has_text='напитки').locator('.me-mv >> nth=0').click(); A.wait_for_timeout(400)
    ok('раздел поднят выше', fdb(A)['shop_menu_cats'][A.evaluate("window.APP_BIZ.pages()[0].id")]==['напитки','Горячие блюда'] and 'напитки' in A.locator('#meBody .me-cat').first.inner_text())
    A.locator('#meBody .me-cat', has_text='напитки').locator('.me-rn').click(); A.wait_for_timeout(200); A.fill('#meBody .me-cat.edit input','Напитки'); A.click('#meBody .me-ok'); A.wait_for_timeout(600)
    ok('раздел переименован', fdb(A)['shop_menu_cats'][A.evaluate("window.APP_BIZ.pages()[0].id")]==['Напитки','Горячие блюда'] and all(x['cat']!='напитки' for x in fdb(A)['shop_menu']))
    # правка и удаление
    A.locator('#meBody .me-row', has_text='Компот').locator('.me-go').click(); A.wait_for_timeout(300)
    ok('правка: поля заполнены, есть «Удалить», нет «добавить ещё»', A.input_value('#mfTitle')=='Компот' and A.input_value('#mfPrice')=='8' and A.is_visible('#mfDel') and A.is_hidden('#mfMore'))
    A.fill('#mfPrice','9'); A.click('#mfSave'); A.wait_for_timeout(600)
    ok('цена изменена', [x for x in fdb(A)['shop_menu'] if x['title']=='Компот'][0]['price']==9)
    A.locator('#meBody .me-row', has_text='Компот').locator('.me-go').click(); A.wait_for_timeout(300); A.click('#mfDel'); A.wait_for_timeout(200)
    ok('удаление спрашивает второй раз', 'Точно' in A.inner_text('#mfDel') and len(fdb(A)['shop_menu'])==4)
    A.click('#mfDel'); A.wait_for_timeout(600); ok('блюдо удалено', len(fdb(A)['shop_menu'])==3 and A.is_hidden('#menuForm'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    ok('«назад» закрывает редактор; на странице вкладка «Меню» и счётчик', A.is_hidden('#menuEd') and A.is_visible('#bizView') and A.is_visible('#bvTabMenu') and '3 позиции' in A.inner_text('#bvMenuBtn'))
    A.click('#bvTabMenu'); A.wait_for_timeout(300)
    ok('вкладка «Меню»: разделы-кнопки, блюда, «Закончилось»', A.locator('#bvMenu .mn-chip').count()==2 and A.locator('#bvMenu .mn-dish').count()==3 and 'Закончилось' in A.locator('#bvMenu .mn-dish', has_text='Манты').inner_text() and '45 ман.' in A.inner_text('#bvMenu') and '350 г' in A.inner_text('#bvMenu'), A.inner_text('#bvMenu')[:300])
    ok('страница не шире экрана', side(A)==0)
    A.evaluate("document.getElementById('bvTabs').scrollIntoView()"); A.wait_for_timeout(300); A.screenshot(path='wip/menu_view_ph.png')
    A.locator('#bvMenu .mn-dish', has_text='Плов').click(); A.wait_for_timeout(300)
    ok('блюдо крупно: фото, цена, порция, состав', A.is_visible('#mnDish') and A.locator('#mnDish .mn-big img').count()==1 and '45 ман.' in A.inner_text('#mnDish') and 'нут' in A.inner_text('#mnDish'))
    A.screenshot(path='wip/menu_dish.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» закрывает блюдо, страница на месте', A.is_hidden('#mnDish') and A.is_visible('#bizView'))
    # гость
    sid=A.evaluate("window.APP_BIZ.pages()[0].id"); dbs=A.evaluate("localStorage.getItem('fake.db')")
    B=user(800,1280,'Гость','guest_one'); B.evaluate("(d)=>{var mine=JSON.parse(localStorage.getItem('fake.db')||'{}'), all=JSON.parse(d); ['shops','shop_menu','shop_menu_cats'].forEach(function(k){mine[k]=all[k];}); localStorage.setItem('fake.db',JSON.stringify(mine));}",dbs); B.reload(); B.wait_for_timeout(700)
    shop=[x for x in json.loads(dbs)['shops'] if x['id']==sid][0]
    B.evaluate("(s)=>window.APP_BIZ.view(s)",{k:shop.get(k) for k in ('id','name','kind','items','city','area','mode','about','hours','photo','country','places')}); B.wait_for_timeout(900)
    ok('гость: вкладка «Меню» открыта сразу, управления нет', B.is_visible('#bvMenu') and B.get_attribute('#bvTabMenu','aria-selected')=='true' and B.is_hidden('#bvManage') and B.locator('#bvMenu .mn-dish').count()==3, B.inner_text('#bizViewBody')[:200])
    B.evaluate("document.getElementById('bvTabs').scrollIntoView()"); B.wait_for_timeout(300); B.screenshot(path='wip/menu_view_tab.png'); ok('планшет: не шире экрана', side(B)==0)
    B.click('#bvTabs [data-tab="items"]'); B.wait_for_timeout(200); ok('вкладка «Услуги» работает рядом с меню', B.is_visible('#bvItems') and B.is_hidden('#bvMenu') and B.inner_text('#bvTabs [data-tab="items"]') in ('Услуги','Фирменное'))
    # базы 58 ещё нет
    A.evaluate("localStorage.setItem('fake.no58','1')"); A.reload(); A.wait_for_timeout(600); A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(700)
    ok('без файла 58: страница открывается, строки и вкладки меню нет, ошибок нет', A.is_visible('#bizView') and A.is_hidden('#bvMenuBtn') and A.is_hidden('#bvTabMenu') and A.is_visible('#bvItems'))
    # снимки с настоящими картинками: показать хозяину, как выглядит
    A.evaluate("localStorage.removeItem('fake.no58')")
    demo=[('Горячие блюда','Плов с бараниной',45,'350 г','Рис, баранина, морковь, нут. Подаём с салатом ачык-чучук.','food-1-1',False),('Горячие блюда','Шашлык из баранины',38,'1 шампур','На саксауле, с луком и лепёшкой.','food-1-3',False),('Горячие блюда','Манты',40,'5 шт.','Рубленая баранина, тыква, сметана.','food-3-6',True),('Супы','Шурпа',30,'400 мл','Наваристый бульон, баранина, овощи.','food-1-5',False),('Супы','Лагман',35,'450 мл','',None,False),('Десерты','Капкейки',18,'2 шт.','Ваниль, шоколад, ягоды.','food-4-9',False),('Десерты','Мороженое',15,'3 шарика','','food-4-8',False),('Напитки','Чай зелёный',10,'чайник','',None,False),('Напитки','Компот',8,'0,5 л','',None,False)]
    A.evaluate("""(a)=>{var d=JSON.parse(localStorage.getItem('fake.db')), s=a[0]; d.shop_menu=a[1].map(function(x,i){return {id:100+i,shop:s,owner:d.shops.filter(function(q){return q.id===s;})[0].owner,cat:x[0],title:x[1],price:x[2],cur:'TMT',portion:x[3],body:x[4],photo:x[5]?'demo/'+x[5]:'',off:x[6]};}); d.shop_menu_cats[s]=['Горячие блюда','Супы','Десерты','Напитки']; localStorage.setItem('fake.db',JSON.stringify(d));}""",[sid,demo])
    for name,w,h in (('ph',390,844),('tab',800,1280)):
        A.set_viewport_size({'width':w,'height':h}); A.reload(); A.wait_for_timeout(600)
        A.evaluate("window.APP_SERVER.shopMediaUrl=function(p){return p&&p.indexOf('demo/')===0?'img/sub/'+p.slice(5)+'.webp':'';}")
        A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(900); A.click('#bvTabMenu'); A.wait_for_timeout(300)
        A.evaluate("document.getElementById('bvTabs').scrollIntoView()"); A.wait_for_timeout(700); A.screenshot(path='wip/menu_demo_%s.png'%name); ok('снимок %s: не шире экрана'%name, side(A)==0)
        if name=='ph':
            A.locator('#bvMenu .mn-dish', has_text='Плов').click(); A.wait_for_timeout(500); A.screenshot(path='wip/menu_demo_dish.png'); A.evaluate("window.APP_NAV.back()")
            A.click('#bvMenuBtn'); A.wait_for_timeout(500); A.screenshot(path='wip/menu_demo_ed.png'); A.locator('#meBody .me-row', has_text='Плов').locator('.me-go').click(); A.wait_for_timeout(500); A.screenshot(path='wip/menu_demo_form.png')
    ok('ошибок на страницах нет', not errs, errs[:3])
finally: srv.terminate()
print('плохих:',bad)
