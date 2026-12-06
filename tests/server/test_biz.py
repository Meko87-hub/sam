from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8775','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8775/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def shops(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}').get('shops',[])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844,url=U):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(400); return pg
    A=user()
    A.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))"); A.reload(); A.wait_for_timeout(600)
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(500)
    ok('на своей странице есть «Моё дело»', A.is_visible('#pfBiz') and 'Создать страницу для работы' in A.inner_text('#pfBiz'), A.inner_text('#pfBiz')); A.screenshot(path='shots/b_strip.png')
    A.click('.pf-biz-chip.add'); A.wait_for_timeout(300)
    ok('мастер открыт на шаге 1, «Дальше» выключено', A.is_visible('#biz') and A.is_hidden('#me') and A.inner_text('#bizSub')=='Шаг 1 из 4' and A.is_disabled('#bizNext'))
    ok('25 групп', A.locator('#bizKinds .bz-group').count()==25); A.screenshot(path='shots/b_step1.png')
    A.click('#bizKinds .bz-group >> text="Еда и кафе"'); A.wait_for_timeout(200); ok('группа раскрыта', A.locator('#bizKinds .bz-kind-b').count()==9)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» внутри группы возвращает к группам', A.is_visible('#biz') and A.locator('#bizKinds .bz-group').count()==25)
    A.fill('#bizFind','цвет'); A.wait_for_timeout(200); ok('поиск по названию', 'Цветы' in A.inner_text('#bizKinds'), A.inner_text('#bizKinds'))
    A.fill('#bizFind','ыыыы'); A.wait_for_timeout(200); ok('неизвестное слово ведёт в «Другое дело»', A.locator('#bizKinds .bz-kind-b').count()==1 and 'Другое дело' in A.inner_text('#bizKinds'))
    A.fill('#bizFind','кафе'); A.wait_for_timeout(200); A.click('#bizKinds .bz-kind-b >> nth=0'); A.wait_for_timeout(300)
    ok('выбор вида сразу ведёт на шаг 2', A.inner_text('#bizSub')=='Шаг 2 из 4' and 'Кафе, ресторан' in A.inner_text('#bizItemsHint') and A.is_disabled('#bizNext'))
    A.fill('#bizItem','Плов'); A.fill('#bizPrice','30 ман'); ok('в цене остаются только цифры', A.input_value('#bizPrice')=='30'); A.click('#bizAdd'); A.wait_for_timeout(150)
    A.fill('#bizItem','Манты'); A.press('#bizItem','Enter'); A.wait_for_timeout(150); A.fill('#bizItem','Плов'); A.click('#bizAdd'); A.wait_for_timeout(150)
    ok('две строки, повтор отклонён', A.locator('.bz-item').count()==2 and 'уже есть' in A.inner_text('#bizInfo') and A.is_enabled('#bizNext'))
    A.fill('#bizItem','Шашлык'); A.screenshot(path='shots/b_step2.png'); A.click('#bizNext'); A.wait_for_timeout(300)
    ok('недописанная строка добавляется сама', A.inner_text('#bizSub')=='Шаг 3 из 4')
    ok('город подставлен из личной страницы', A.input_value('#bizCity')=='Ашхабад' and A.is_enabled('#bizNext'))
    A.fill('#bizArea','Мир 2'); A.click('#bizMode [data-mode=both]'); A.screenshot(path='shots/b_step3.png'); A.click('#bizNext'); A.wait_for_timeout(300)
    ok('шаг 4: без названия не опубликовать', A.inner_text('#bizSub')=='Шаг 4 из 4' and A.is_disabled('#bizNext') and A.inner_text('#bizNext')=='Опубликовать страницу')
    with A.expect_file_chooser() as fc: A.click('#bizPic')
    fc.value.set_files('shots/noise.jpg'); A.wait_for_timeout(900)
    A.fill('#bizName','Кафе «Айна»'); ok('страница не ползёт вбок', side(A)==0); A.screenshot(path='shots/b_step4.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» возвращает на шаг 3, данные целы', A.inner_text('#bizSub')=='Шаг 3 из 4' and A.input_value('#bizArea')=='Мир 2')
    A.click('#bizNext'); A.wait_for_timeout(200); ok('название сохранилось при возврате', A.input_value('#bizName')=='Кафе «Айна»'); A.click('#bizNext'); A.wait_for_timeout(900)
    ss=shops(A)
    ok('страница на сервере', len(ss)==1 and ss[0]['name']=='Кафе «Айна»' and ss[0]['kind']=='cafe' and ss[0]['items']==[{'t':'Плов','p':'30'},{'t':'Манты'},{'t':'Шашлык'}] and ss[0]['area']=='Мир 2' and ss[0]['mode']=='both' and 0<len(ss[0]['photo'])<=60000, str({k:(v if k!='photo' else len(v)) for k,v in (ss[0] if ss else {}).items()}))
    ok('открыта бизнес-страница', A.is_visible('#bizView') and A.is_hidden('#biz') and A.inner_text('#bvName')=='Кафе «Айна»' and A.inner_text('#bvKind')=='Кафе, ресторан' and 'Мир 2' in A.inner_text('#bvWhere') and A.locator('.bz-line').count()==3)
    ok('полоска заполнения и подсказка', 'Заполнено на 67%' in A.inner_text('#bvPct') and 'точку' in A.inner_text('#bvTip'), A.inner_text('#bvPct')+' '+A.inner_text('#bvTip'))
    ok('страница не ползёт вбок', side(A)==0); A.wait_for_timeout(900); A.screenshot(path='shots/b_view.png')
    A.click('#bvEdit'); A.wait_for_timeout(300); ok('правка: поля заполнены', A.inner_text('#bizTitle')=='Изменить страницу' and A.locator('#bizKinds .bz-group.on').count()==1)
    A.click('#bizKinds .bz-group.on'); A.click('#bizKinds .bz-kind-b.on'); A.click('#bizNext'); A.click('#bizNext'); A.wait_for_timeout(200)
    ok('при правке видны описание и часы', A.is_visible('#bizAbout') and A.inner_text('#bizNext')=='Сохранить')
    A.fill('#bizAbout','Домашняя кухня, готовим на углях'); A.fill('#bizHours','каждый день 9–23'); A.click('#bizNext'); A.wait_for_timeout(900)
    ss=shops(A); ok('правка сохранена, страница одна', len(ss)==1 and ss[0]['about'].startswith('Домашняя') and ss[0]['hours']=='каждый день 9–23')
    ok('заполнено на 89%: не хватает только точки', 'Заполнено на 89%' in A.inner_text('#bvPct') and A.is_visible('#bvAbout') and 'каждый день' in A.inner_text('#bvHours'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    ok('«назад» возвращает на личную страницу с делом в полоске', A.is_visible('#me') and A.is_hidden('#bizView') and 'Кафе «Айна»' in A.inner_text('#pfBiz') and '+ Ещё' in A.inner_text('#pfBiz')); A.screenshot(path='shots/b_strip2.png')
    # три страницы: кнопка пропадает
    for nm in ['Доставка «Айна»','Пекарня «Айна»']:
        A.click('.pf-biz-chip.add'); A.wait_for_timeout(200); A.click('#bizKinds .bz-group >> text="Другое"'); A.wait_for_timeout(200)
        A.fill('#bizItem','Услуга'); A.click('#bizNext'); A.click('#bizNext'); A.fill('#bizName',nm); A.click('#bizNext'); A.wait_for_timeout(800); A.click('#bizViewClose'); A.wait_for_timeout(300)
    ok('три страницы: кнопки «+» больше нет', len(shops(A))==3 and A.locator('.pf-biz-chip').count()==3 and A.locator('.pf-biz-chip.add').count()==0)
    ok('полоска листается, страница вбок не ползёт', side(A)==0)
    # чужой человек: владельца не видит, своих страниц нет
    B=user(); B.evaluate("([d])=>{localStorage.setItem('fake.db',d);localStorage.setItem('me.profile',JSON.stringify({handle:'ayka',name:'Айка',photo:'',tags:[],synced:''}))}",[A.evaluate("localStorage.getItem('fake.db')")]); B.reload(); B.wait_for_timeout(500)
    B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(700); ok('у другого человека чужих дел в полоске нет', B.locator('.pf-biz-chip').count()==1 and B.locator('.pf-biz-chip.add').count()==1)
    # удаление в два касания
    A.click('.pf-biz-chip >> nth=2'); A.wait_for_timeout(300); A.click('#bvDel'); A.wait_for_timeout(200)
    ok('первое касание только спрашивает', A.inner_text('#bvDel')=='Удалить навсегда?' and len(shops(A))==3)
    A.click('#bvDel'); A.wait_for_timeout(700); ok('второе удаляет и возвращает на страницу', len(shops(A))==2 and A.is_visible('#me') and A.locator('.pf-biz-chip.add').count()==1)
    # после перезагрузки список с сервера
    A.evaluate("localStorage.removeItem('biz.pages')"); A.reload(); A.wait_for_timeout(500); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(800)
    ok('после перезагрузки дела приходят с сервера', A.locator('.pf-biz-chip:not(.add)').count()==2)
    # нет связи при публикации
    A.click('.pf-biz-chip.add'); A.click('#bizKinds .bz-group >> text="Другое"'); A.fill('#bizItem','Услуга'); A.click('#bizNext'); A.click('#bizNext'); A.fill('#bizName','Без связи')
    A.evaluate("localStorage.setItem('fake.offline','1')"); A.click('#bizNext'); A.wait_for_timeout(700)
    ok('без связи: мастер остаётся, данные целы', A.is_visible('#biz') and 'Нет связи' in A.inner_text('#bizInfo') and A.input_value('#bizName')=='Без связи' and A.is_enabled('#bizNext'), A.inner_text('#bizInfo'))
    A.evaluate("localStorage.removeItem('fake.offline')"); A.click('#bizNext'); A.wait_for_timeout(800); ok('повтор публикует', len(shops(A))==3 and A.is_visible('#bizView'))
    # база без обновления
    C=user(); C.evaluate("localStorage.setItem('fake.noshops','1');localStorage.setItem('me.profile',JSON.stringify({handle:'third',name:'Третий',photo:'',tags:[],synced:''}))"); C.reload(); C.wait_for_timeout(500); C.evaluate("document.getElementById('meBtn').click()"); C.wait_for_timeout(800)
    ok('без обновления базы полоска спрятана, страница работает', C.is_hidden('#pfBiz') and C.is_visible('#me'))
    # режим показа
    D=user(url=U+'?demo'); D.evaluate("document.getElementById('meBtn').click()"); D.wait_for_timeout(500); ok('в режиме показа «Моё дело» нет', D.is_hidden('#pfBiz'))
    # планшет
    T=user(800,1280); T.evaluate("([d])=>{localStorage.setItem('fake.db',d)}",[A.evaluate("localStorage.getItem('fake.db')")]); T.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'tab',name:'Планшет',photo:'',tags:[],synced:''}))"); T.reload(); T.wait_for_timeout(500); T.evaluate("document.getElementById('meBtn').click()"); T.wait_for_timeout(600); T.click('.pf-biz-chip.add'); T.wait_for_timeout(300)
    ok('планшет: мастер не ползёт вбок', side(T)==0); T.screenshot(path='shots/b_tab.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
