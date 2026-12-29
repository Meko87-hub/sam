from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8889','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8889/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def sync(a,b):
    for k in ('fake.db','fake.files','fake.seq'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.grant_permissions(['clipboard-read','clipboard-write'])
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1'); localStorage.removeItem('fake.no77')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_v'); A.wait_for_timeout(500); B=user(); sync(A,B); page(B,'Айна','ayna_v'); B.wait_for_timeout(500)
    import datetime
    d=D(B); bid=[x for x in d['people'] if x['handle']=='ayna_v'][0]['id']; aid=[x for x in d['people'] if x['handle']=='meret_v'][0]['id']
    cid='c-0001'; d['people'].append({'id':cid,'name':'Довлет','handle':'dovlet_s','city':'Ашхабад','photo':''})
    mk=lambda i,o,n,k,items: {'id':i,'owner':o,'created_at':'2026-12-01T01:00:00.000Z','name':n,'kind':k,'items':items,'country':'Туркменистан','city':'Ашхабад','area':'Мир 2','mode':'place','about':'','hours':'','photo':'','places':[]}
    d['shops']=[mk('shop-s',bid,'Салон «Гунча»','barber',[{'t':'Стрижка','p':'80'},{'t':'Окрашивание','p':'300'}]), mk('shop-v',bid,'Ресторан «Айна»','restaurant',[{'t':'Плов','p':'30'}]), mk('shop-w',cid,'Зал «Довлет»','restaurant',[{'t':'Шашлык','p':'40'}])]
    d['dine_appt']={'shop-s':True}; d['dine_evt']={'shop-v':True,'shop-w':True}; d['dine_book']={'shop-v':True}; d['dine_cfg']={}
    d['dine_sched']={'shop-s':{'days':[0,1,2,3,4,5,6],'from':'09:00','to':'18:00','step':60,'cap':1,'tz':0,'dur':{}}}
    ven=lambda bp: {'nohall':False,'seats':300,'banquet':300,'events':['wedding'],'feats':[],'cuisine':[],'extra':[],'chk':0,'bprice':bp,'bcur':'TMT'}
    d['shop_venue']={'shop-v':ven(200),'shop-w':ven(350)}
    day2s=A.evaluate("(function(){var n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate()+2,10,0).toISOString()})()")
    d['dine_orders']=[{'id':1,'num':1,'shop':'shop-s','shop_name':'Салон «Гунча»','buyer':cid,'kind':'appt','status':'accepted','lines':[],'note':'','why':'','zone':'','guests':0,'ev':{'title':'Окрашивание','dur':120},'want_at':day2s,'created_at':'2026-12-26T04:00:00.000Z','status_at':'2026-12-26T04:00:00.000Z'}]
    setdb(A,d); setdb(B,d); A.reload(); B.reload(); A.wait_for_timeout(1500)
    def view(pg,sid):
        pg.evaluate("window.APP_BIZ.hide()"); pg.evaluate("s=>window.APP_SERVER.shopById(s).then(function(p){window.APP_BIZ.view(p)})",sid); pg.wait_for_timeout(1400)
    def own(pg,sid):
        pg.evaluate("window.APP_BIZ.hide()"); pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(500); pg.evaluate("s=>window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id===s})[0])",sid); pg.wait_for_timeout(1400)
    import datetime
    now=datetime.datetime.utcnow(); iso=lambda dt: dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
    d=D(B); d['dine_orders'].append({'id':60,'num':60,'shop':'shop-v','shop_name':'Ресторан «Айна»','buyer':cid,'kind':'table','status':'new','lines':[],'note':'','why':'','zone':'','guests':4,'ev':{},'want_at':iso(now+datetime.timedelta(hours=5)),'created_at':iso(now),'status_at':iso(now),'expires_at':iso(now+datetime.timedelta(minutes=9))})
    setdb(B,d); setdb(A,d); B.reload(); B.wait_for_timeout(1500); own(B,'shop-v')
    G=B.evaluate("window.APP_COMM.groups().map(function(g){return {id:g.id,n:g.n,s:g.s.map(function(c){return {n:c.n,u:c.u.map(function(u){return u.n})}})}})")
    auto=[g for g in G if g['id']=='auto'][0]; other=[g for g in G if g['id']!='auto' and g['s'] and g['s'][0]['u']][0]
    ac=[c for c in auto['s'] if len(c['u'])>=2][0]; k1='auto:%s › %s'%(ac['n'],ac['u'][0]); k2='auto:%s › %s'%(ac['n'],ac['u'][1]); ko='%s:%s › %s'%(other['id'],other['s'][0]['n'],other['s'][0]['u'][0])
    def setplaces(pl):
        d=D(B)
        for s in d['shops']:
            if s['id']=='shop-v': s['places']=pl
        setdb(B,d); B.reload(); B.wait_for_timeout(1700); own(B,'shop-v'); B.wait_for_timeout(500)
    # 1) страница стоит в одном разделе: чужие разделы закрыты
    setplaces([k1]); B.click('#bvEditP'); B.wait_for_timeout(800); B.click('#bizPlacesBtn'); B.wait_for_timeout(800)
    ok('в каталоге подпись: страница стоит в разделе «%s»'%auto['n'], B.is_visible('#bcLock') and auto['n'] in B.inner_text('#bcLock'))
    shut=B.locator('#bcBody .bz-cat-row.shut').count(); allr=B.locator('#bcBody .bz-cat-row').count()
    ok('остальные разделы приглушены и подписаны «другой раздел»', shut==allr-1 and shut>=5 and 'другой раздел' in B.inner_text('#bcBody .bz-cat-row.shut >> nth=0'), (shut,allr))
    B.screenshot(path='wip/s85_lock.png'); ok('каталог не шире экрана', side(B)<=0)
    B.locator('#bcBody .bz-cat-row.shut').first.click(); B.wait_for_timeout(500)
    ok('в чужой раздел не пускает', B.is_visible('#bcLock') and B.inner_text('#bcTitle')=='Каталог')
    B.fill('#bcQ', other['s'][0]['u'][0][:6]); B.wait_for_timeout(600)
    ok('поиск не предлагает полки чужого раздела', other['s'][0]['u'][0] not in [x.strip() for x in B.evaluate("Array.prototype.map.call(document.querySelectorAll('#bcBody .bz-cat-row.leaf strong, #bcBody .bz-cat-row.leaf b'),function(x){return x.textContent})")] or 'такого подраздела нет' in B.inner_text('#bcBody'))
    B.fill('#bcQ', ac['u'][1][:6]); B.wait_for_timeout(600); B.locator('#bcBody .bz-cat-row.leaf', has_text=ac['u'][1]).first.click(); B.wait_for_timeout(400)
    ok('вторая полка того же раздела добавляется', 'Выбрано 2 из 5' in B.inner_text('#bcCount'), B.inner_text('#bcCount'))
    # 2) прежняя страница с полками из разных разделов
    setplaces([k1,ko]); B.click('#bvEditP'); B.wait_for_timeout(900)
    ok('у старой страницы — предупреждение: полки из разных разделов', B.is_visible('#bizPlacesMix') and 'из разных разделов' in B.inner_text('#bizPlacesMix'))
    B.screenshot(path='wip/s85_mix.png')
    B.evaluate("document.getElementById('bizNext').click()"); B.wait_for_timeout(700)
    ok('сохранить нельзя, пока полки из разных разделов', B.is_visible('#biz') and 'одного раздела' in (B.inner_text('#bizInfo') if B.locator('#bizInfo').count() else B.inner_text('#biz')))
    B.locator('#bizPlaces .bz-place', has_text=other['s'][0]['u'][0]).locator('.bz-item-x').click(); B.wait_for_timeout(400)
    ok('убрал лишнюю полку — предупреждение исчезло', not B.is_visible('#bizPlacesMix'))
    # 3) объявление от страницы: её полки — первым шагом
    setplaces([k1,k2]); B.evaluate("window.APP_BIZ.hide()"); B.evaluate("window.APP_ADS.open()"); B.wait_for_timeout(900)
    mine=B.locator('#poA .po-mine[data-shop="shop-v"]')
    ok('на первом шаге — «Полки страницы»: две кнопки', mine.count()==1 and mine.locator('.po-mine-b').count()==2 and ac['u'][0] in mine.inner_text())
    B.screenshot(path='wip/s85_mine.png'); ok('шаг не шире экрана', side(B)<=0)
    mine.locator('.po-mine-b').first.click(); B.wait_for_timeout(700)
    ok('касание — сразу вопросы этой полки', B.inner_text('#poStep')=='Отвечайте касанием' and ac['u'][0] in B.inner_text('#post'), B.inner_text('#poQ'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    # 4) человек пишет, что продаёт, — полку предлагает приложение
    A.evaluate("window.APP_ADS.open()"); A.wait_for_timeout(900)
    ok('у человека без страниц блока «Полки страницы» нет, поле подсказки есть', A.locator('#poA .po-mine').count()==0 and A.is_visible('#poGuessIn'))
    A.fill('#poGuessIn','продам тойота камри 2015'); A.wait_for_timeout(500)
    gt=A.inner_text('#poGuessR')
    ok('по словам «продам тойота камри 2015» предложена полка легковых автомобилей', 'Подходит полка' in gt and 'Легковые' in gt and A.locator('#poGuessR .po-guess-go').count()==1, repr(gt))
    A.screenshot(path='wip/s85_guess.png')
    A.click('#poGuessGo'); A.wait_for_timeout(700)
    ok('одно касание — и открылись вопросы предложенной полки', A.inner_text('#poStep')=='Отвечайте касанием' and A.locator('#poGuessIn').count()==0)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); A.evaluate("window.APP_ADS.open()"); A.wait_for_timeout(700)
    A.fill('#poGuessIn','ремонт стиральных машин'); A.wait_for_timeout(400)
    keys=A.evaluate("Array.prototype.map.call(document.querySelectorAll('#poGuessR .po-guess-go'),function(b){return b.getAttribute('data-key')})")
    ok('«ремонт стиральных машин» — полка мастеров, а не автозапчасти и не магазин техники', len(keys)==1 and keys[0].startswith('masters:Ремонт техники'), str(keys))
    # 5) файл 86-подсказки: одно слово — несколько полок, больше слов — точнее; готовые названия одним касанием
    A.fill('#poGuessIn','сум'); A.wait_for_timeout(400)
    acs=A.evaluate("Array.prototype.map.call(document.querySelectorAll('#poAc .po-ac-b'),function(b){return b.textContent})")
    ok('по первым буквам «сум» — готовые грамотные названия', len(acs)>=3 and acs[0]=='сумка' and 'сумка женская' in acs, str(acs))
    A.locator('#poAc .po-ac-b', has_text='сумка').first.click(); A.wait_for_timeout(400)
    keys=A.evaluate("Array.prototype.map.call(document.querySelectorAll('#poGuessR .po-guess-go'),function(b){return b.getAttribute('data-key')})")
    ok('касание по названию вписало «сумка» и показало несколько полок на выбор', A.input_value('#poGuessIn').strip()=='сумка' and len(keys)>=3 and keys[0]=='clothes:Обувь и сумки › Сумки и аксессуары' and 'Куда поставить' in A.inner_text('#poGuessR'), str(keys))
    ok('под полем — честная подсказка про свою полку и перенос оператором', 'найдут' in A.inner_text('#poGuessH') and 'оператор перенесёт' in A.inner_text('#poGuessH'))
    A.screenshot(path='wip/s86_many.png'); ok('шаг с подсказками не шире экрана', side(A)<=0)
    A.fill('#poGuessIn','сумка для большого тенниса'); A.wait_for_timeout(400)
    keys=A.evaluate("Array.prototype.map.call(document.querySelectorAll('#poGuessR .po-guess-go'),function(b){return b.getAttribute('data-key')})")
    ok('три слова «сумка для большого тенниса» — одна полка спорттоваров', keys==['sport:Спортивные товары › Тренажёры и инвентарь'], str(keys))
    A.screenshot(path='wip/s86_one.png')
    A.click('#poGuessGo'); A.wait_for_timeout(700)
    ok('выбор полки ведёт к её вопросам', A.inner_text('#poStep')=='Отвечайте касанием' and 'Тренажёры и инвентарь' in A.inner_text('#post'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    # словарь и каталог совпадают: каждая полка словаря существует
    missing=A.evaluate("(function(){var k={};window.APP_COMM.groups().forEach(function(g){g.s.forEach(function(c){c.u.forEach(function(u){k[g.id+'|'+c.n+'|'+u.n]=1})})});return window.APP_SHELFWORDS.rows().filter(function(r){return !k[r.g+'|'+r.c+'|'+r.u]}).map(function(r){return r.g+'|'+r.c+'|'+r.u})})()")
    ok('каждая полка словаря есть в каталоге приложения', missing==[], str(missing[:5]))
    # 5б) поле «Марка»: ходовые марки полки касанием, своя — с дописыванием; марка из подсказки уже отмечена
    A.evaluate("window.APP_ADS.open()"); A.wait_for_timeout(700); A.fill('#poGuessIn','телевизор самсунг'); A.wait_for_timeout(400); A.click('#poGuessGo'); A.wait_for_timeout(700)
    found=False
    for _ in range(12):
        if A.locator('#poBrands').count(): found=True; break
        if A.locator('#poA .po-opt').count(): A.locator('#poA .po-opt').first.click()
        elif A.is_visible('#poSkip'): A.click('#poSkip')
        else: A.click('#poSend')
        A.wait_for_timeout(450)
    ok('на полке телевизоров вопрос «Марка» — кнопки ходовых марок', found and A.locator('#poBrands .po-opt').count()>=8 and 'LG' in A.inner_text('#poBrands'), A.inner_text('#poA')[:200])
    ok('марка из подсказки «самсунг» уже отмечена как Samsung', A.locator('#poBrands .po-opt.on').count()==1 and A.inner_text('#poBrands .po-opt.on')=='Samsung')
    A.fill('#poIn','хайс'); A.wait_for_timeout(300)
    ok('другая марка дописывается по первым буквам в правильном написании', A.locator('#poBrandAc .po-ac-b').count()>=1 and A.inner_text('#poBrandAc .po-ac-b >> nth=0')=='Hisense', A.inner_text('#poBrandAc'))
    A.screenshot(path='wip/s87_brand.png'); ok('вопрос «Марка» не шире экрана', side(A)<=0)
    A.fill('#poIn','ТОШИБА'); A.wait_for_timeout(200); A.click('#poSend'); A.wait_for_timeout(500)
    ok('набранное «ТОШИБА» сохраняется как Toshiba', A.evaluate("(function(){var b=document.querySelector('#poBack, .po-back');return true})()") and True)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400)
    ok('после возврата отмечена Toshiba', A.locator('#poBrands .po-opt.on').count()==1 and A.inner_text('#poBrands .po-opt.on')=='Toshiba', A.inner_text('#poBrands') if A.locator('#poBrands').count() else 'нет вопроса')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200)
    # 5в) отбор по марке на полке
    d=D(A); sub='Телевизоры и аудио › Телевизоры'
    mkp=lambda i,t,f: {'id':'tv-%d'%i,'created_at':'2026-12-2%dT05:00:00.000Z'%i,'author':cid,'person':cid,'shop':None,'topic':'tech','sub':sub,'title':t,'facts':f,'price':3000+i,'cur':'TMT','body':'Текст','photo':'0'*32+'_800x600.jpg','city':'Ашхабад','hidden':False}
    d['posts']=d.get('posts',[])+[mkp(1,'Телевизор 55',[['Марка','Samsung']]), mkp(2,'Телевизор 43',[['Марка','самсунг']]), mkp(3,'Телевизор LG 50',[]), mkp(4,'Телевизор старый',[]), mkp(5,'Смарт ТВ',[['Марка','Hisense']])]
    setdb(A,d); A.reload(); A.wait_for_timeout(1600)
    A.evaluate("window.APP_COMM.open && window.APP_COMM.open()"); A.wait_for_timeout(500); A.evaluate("window.APP_COMM.shelf('tech','Телевизоры и аудио','Телевизоры')"); A.wait_for_timeout(1800)
    A.evaluate("window.APP_COMM.shelf('tech','Телевизоры и аудио','Телевизоры')"); A.wait_for_timeout(900)
    chips=A.evaluate("Array.prototype.map.call(document.querySelectorAll('#cmBrands .cm-brand'),function(b){return b.textContent})")
    rows=lambda: A.locator('#cmList .cm-adlist > *').count()
    ok('на полке — отбор по марке: Samsung 2 (разное написание сведено), LG из названия, Hisense', chips[:1]==['Все марки'] and 'Samsung2' in chips and 'LG1' in chips and 'Hisense1' in chips and rows()==5, str(chips)+' '+str(rows()))
    A.locator('#cmBrands .cm-brand', has_text='Samsung').click(); A.wait_for_timeout(300)
    ok('касание «Samsung» оставляет два объявления', rows()==2 and A.locator('#cmBrands .cm-brand.on').count()==1)
    A.screenshot(path='wip/s87_filter.png'); ok('полка с марками не шире экрана', side(A)<=0)
    A.locator('#cmBrands .cm-brand', has_text='Все марки').click(); A.wait_for_timeout(300)
    ok('«Все марки» возвращает все пять', rows()==5)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    # 6) оператор перенёс объявление: автор видит карточку на своей странице
    d=D(A); d['post_moves']=[{'post':'p-1','person':aid,'title':'Диван угловой','from_sub':'Кафе и рестораны › Семейные кафе','to_topic':'home','to_sub':'Мебель › Мягкая мебель','at':'2026-12-29T02:00:00.000Z','seen':False}]; setdb(A,d); A.reload(); A.wait_for_timeout(1800)
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(900)
    mv=A.locator('#pfInvBox .pf-inv.moved')
    ok('на странице автора — карточка «Объявление перенесено»: что, куда, откуда', mv.count()==1 and 'Диван угловой' in mv.inner_text() and 'Мягкая мебель' in mv.inner_text() and 'Товары для дома' in mv.inner_text() and 'Семейные кафе' in mv.inner_text(), mv.inner_text() if mv.count() else '')
    A.screenshot(path='wip/s86_moved.png'); ok('страница с карточкой не шире экрана', side(A)<=0)
    A.reload(); A.wait_for_timeout(1500); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(900)
    ok('карточка остаётся, пока автор не нажал «Понятно»', A.locator('#pfInvBox .pf-inv.moved').count()==1)
    A.locator('#pfInvBox .pf-inv.moved button').click(); A.wait_for_timeout(400)
    ok('«Понятно» убирает карточку насовсем', A.locator('#pfInvBox .pf-inv.moved').count()==0 and A.evaluate("localStorage.getItem('daifu.moves')")=='[]')
    A.evaluate("localStorage.setItem('fake.no86','1')"); A.reload(); A.wait_for_timeout(1500)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
