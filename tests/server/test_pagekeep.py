from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8816','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8816/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def loc(pg): return json.loads(pg.evaluate("localStorage.getItem('me.profile')") or '{}')
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=412,h=915,flags=''):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(300); pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1');"+flags); pg.reload(); pg.wait_for_timeout(700); return pg
    def register(pg,mail):
        pg.evaluate("APP_AUTH.open({join:true})"); pg.wait_for_timeout(300); pg.fill('#auEmail',mail); pg.check('#auTerms'); pg.click('#auGo'); pg.wait_for_timeout(400)
        pg.fill('#auOtp','123456'); pg.wait_for_timeout(600); pg.fill('#auPNew','Mekan2026'); pg.wait_for_timeout(80); pg.click('#auPGo'); pg.wait_for_timeout(500)
        pg.evaluate("APP_AUTH.close()"); pg.wait_for_timeout(200)
    def login(pg,mail,pw='Mekan2026'):
        if not pg.is_visible('#auLogin'): pg.evaluate("APP_AUTH.open()"); pg.wait_for_timeout(300)
        pg.fill('#auLEmail',mail); pg.fill('#auLPass',pw); pg.wait_for_timeout(80)
        with pg.expect_navigation(): pg.click('#auLGo')
        pg.wait_for_timeout(1500)
    def logout(pg):
        pg.evaluate("APP_AUTH.logout()"); pg.wait_for_timeout(500)
        with pg.expect_navigation(): pg.click('#outYes')
        pg.wait_for_timeout(1200)
    A=user(); register(A,'mekan@test.tm'); uid=A.evaluate("APP_SERVER.myId()")
    A.evaluate("APP_ME.edit()"); A.wait_for_timeout(500)
    # --- имя для поиска подставляется само
    A.fill('#meName','Мекан'); A.wait_for_timeout(3200)
    h=A.input_value('#meHandle'); ok('@имя подставилось само из имени', h.startswith('mekan_') and len(h)==9, h)
    row=[x for x in D(A).get('people',[]) if x['id']==uid]
    ok('страница ушла на сервер уже после одного имени', len(row)==1 and row[0]['name']=='Мекан' and row[0]['handle']==h, str(row)[:160])
    # --- заполняем всё
    with A.expect_file_chooser() as fc: A.click('#meAva')
    fc.value.set_files('/home/claude/wip/face.jpg'); A.wait_for_timeout(900)
    A.fill('#meAbout','Строю приложение'); A.fill('#meCity','Ашхабад'); A.fill('#meHandle','mekan_tm'); A.wait_for_timeout(600)
    A.click('#meTags >> text=Футбол'); A.click('#meTags >> text=Бизнес')
    A.click('#meNets .me-net >> nth=0'); A.wait_for_timeout(200); A.fill('#meNetInput','mmeko87'); A.click('#meNetSave'); A.wait_for_timeout(200)
    A.fill('#mePinInput','https://t.me/durov/100'); A.click('#mePinSave'); A.wait_for_timeout(200)
    A.click('[data-vis=tags]'); A.wait_for_timeout(200)
    A.select_option('#meBdayD','14'); A.select_option('#meBdayM','7'); A.wait_for_timeout(3000)
    row=[x for x in D(A)['people'] if x['id']==uid][0]; ex=D(A).get('extra',{}).get(uid,{})
    ok('сервер: имя, @имя, о себе, город, фото', row['handle']=='mekan_tm' and row['about']=='Строю приложение' and row['city']=='Ашхабад' and row['photo'].startswith('data:image'), str({k:(v[:20] if isinstance(v,str) else v) for k,v in row.items()}))
    ok('сервер: скрытые интересы наружу не отданы', row['tags']==[] and ex.get('own',{}).get('tags')==['Футбол','Бизнес'], str(row['tags'])+str(ex.get('own',{}).get('tags')))
    ok('сервер: сеть и витрина сохранены, открытая часть отдельно', ex['own']['nets'].get('tg')=='mmeko87' and len(ex['own']['pins'])==1 and ex['pub'].get('nets',{}).get('tg')=='mmeko87' and len(ex['pub'].get('pins',[]))==1 and ex['own']['vis']['tags'] is False, json.dumps(ex,ensure_ascii=False)[:300])
    photo=row['photo']
    # --- выход и вход на том же устройстве
    logout(A)
    ok('после выхода на устройстве страницы нет', loc(A)=={} or not loc(A).get('name'))
    login(A,'mekan@test.tm'); A.wait_for_timeout(1500)
    l=loc(A)
    ok('ПОСЛЕ ВХОДА страница вернулась: имя, @имя, о себе, город', l.get('name')=='Мекан' and l.get('handle')=='mekan_tm' and l.get('about')=='Строю приложение' and l.get('city')=='Ашхабад', str({k:(v[:20] if isinstance(v,str) else v) for k,v in l.items()}))
    ok('ПОСЛЕ ВХОДА вернулось фото', l.get('photo')==photo)
    ok('ПОСЛЕ ВХОДА вернулись интересы, сеть, витрина, переключатель', l.get('tags')==['Футбол','Бизнес'] and l.get('nets',{}).get('tg')=='mmeko87' and len(l.get('pins',[]))==1 and l.get('vis',{}).get('tags') is False, str(l.get('tags'))+str(l.get('nets'))+str(l.get('vis')))
    A.evaluate("APP_ME.edit()"); A.wait_for_timeout(700)
    ok('в редакторе всё на месте', A.input_value('#meName')=='Мекан' and A.input_value('#meHandle')=='mekan_tm' and A.input_value('#meAbout')=='Строю приложение' and A.input_value('#meCity')=='Ашхабад' and A.locator('#mePic img').count()==1)
    ok('день рождения тоже на месте', A.input_value('#meBdayD')=='14' and A.input_value('#meBdayM')=='7')
    ok('кружок «Я» вверху с фото', A.locator('#meBtnPic img').count()==1)
    A.screenshot(path='/home/claude/wip/pagekeep.png')
    ok('возврат не вызвал лишней отправки: сервер не тронут', [x for x in D(A)['people'] if x['id']==uid][0]['photo']==photo and [x for x in D(A)['people'] if x['id']==uid][0]['name']=='Мекан')
    # --- второй выход-вход подряд (как делал человек весь день)
    logout(A); login(A,'mekan@test.tm'); A.wait_for_timeout(1500); l=loc(A)
    ok('второй выход и вход: страница снова на месте', l.get('name')=='Мекан' and l.get('photo')==photo and l.get('nets',{}).get('tg')=='mmeko87')
    # --- другое устройство
    B=user(); sync(A,B); login(B,'mekan@test.tm'); B.wait_for_timeout(1500); l=loc(B)
    ok('другое устройство: страница целиком пришла с сервера', l.get('name')=='Мекан' and l.get('handle')=='mekan_tm' and l.get('photo')==photo and len(l.get('pins',[]))==1, str(l.get('name')))
    # --- правка на одном устройстве видна на другом
    B.evaluate("APP_ME.edit()"); B.wait_for_timeout(500); B.fill('#meAbout','Новое о себе'); B.wait_for_timeout(2500)
    sync(B,A); A.reload(); A.wait_for_timeout(1800)
    ok('правка с другого устройства приходит при запуске', loc(A).get('about')=='Новое о себе', str(loc(A).get('about')))
    # --- несохранённая правка без связи не теряется и не затирается сервером
    A.evaluate("APP_ME.edit()"); A.wait_for_timeout(500); A.evaluate("localStorage.setItem('fake.offline','1')"); A.fill('#meCity','Мары'); A.wait_for_timeout(1800)
    A.evaluate("localStorage.removeItem('fake.offline')"); A.reload(); A.wait_for_timeout(3500)
    ok('правка без связи: не затёрта и дошла до сервера', loc(A).get('city')=='Мары' and [x for x in D(A)['people'] if x['id']==uid][0]['city']=='Мары', str(loc(A).get('city'))+' / '+[x for x in D(A)['people'] if x['id']==uid][0]['city'])
    # --- чужой человек видит открытое и не видит скрытое
    C=user(); sync(A,C); register(C,'guest@test.tm'); pub=C.evaluate("APP_SERVER.pagePub('%s')"%uid)
    ok('другой человек видит сеть и витрину (они открыты)', pub.get('nets',{}).get('tg')=='mmeko87' and len(pub.get('pins',[]))==1, str(pub))
    person=C.evaluate("APP_SERVER.person('%s')"%uid); ok('другой человек не видит скрытые интересы', person and person['tags']==[], str(person and person['tags']))
    C.evaluate("p=>APP_ME.show(p)",person); C.wait_for_timeout(900)
    ok('на чужой странице показана его сеть', C.locator('#pfNets .pf-net').count()==1)
    # --- база без файла 43: главное всё равно сохраняется и возвращается
    N=user(flags="localStorage.setItem('fake.no43','1');"); register(N,'old@test.tm'); nid=N.evaluate("APP_SERVER.myId()"); N.evaluate("APP_ME.edit()"); N.wait_for_timeout(500)
    N.fill('#meName','Айна'); N.wait_for_timeout(3200); N.fill('#meCity','Дашогуз'); N.wait_for_timeout(2500)
    logout(N); N.evaluate("localStorage.setItem('fake.no43','1')"); login(N,'old@test.tm'); N.wait_for_timeout(1500)
    ok('без файла 43: имя и город возвращаются после входа', loc(N).get('name')=='Айна' and loc(N).get('city')=='Дашогуз', str(loc(N).get('name'))+str(loc(N).get('city')))
    # --- новичок: пустая страница остаётся пустой, ошибок нет
    Z=user(); register(Z,'new@test.tm'); Z.reload(); Z.wait_for_timeout(1500)
    ok('новый человек: пусто и спокойно', not loc(Z).get('name'))
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
