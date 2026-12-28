from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8881','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8881/index.html'; bad=0; errs=[]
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
    B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300); B.click('#bvSetStaff'); B.wait_for_timeout(700)
    tx=B.inner_text('#stSheet')
    ok('окно: счётчик «0 из 2», выбор уровня, что остаётся только у хозяина', 'Сотрудников: 0 из 10' in tx and B.locator('#stNewLvl button').count()==2 and 'Только вы' in tx and 'чёрный список' in tx)
    B.fill('#stIn','@meret_v'); B.click('#stNewLvl button[data-l="2"]'); B.wait_for_timeout(200)
    ok('уровень переключился, @имя не стёрлось', B.input_value('#stIn')=='@meret_v' and 'Вся страница' in B.inner_text('#stNewHint'))
    B.click('#stAdd'); B.wait_for_timeout(700)
    d=D(B); ok('приглашение отправлено: человек ещё не сотрудник', d['shop_staff_inv']['shop-v']==[aid] and d['shop_staff'].get('shop-v',[])==[] and 'Ждём ответа' in B.inner_text('#stList') and B.locator('#stList .st-card.wait').count()==1 and 'Сотрудников: 1 из 10' in B.inner_text('#stCnt'))
    B.screenshot(path='wip/st2_owner.png'); ok('окно не шире экрана', side(B)<=0)
    # человек видит приглашение
    setdb(A,D(B)); A.reload(); A.wait_for_timeout(1800); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200)
    inv=A.locator('#pfInvBox .pf-inv'); ok('на личной странице — приглашение с «Принять» и «Отказаться»', inv.count()==1 and 'Ресторан «Айна»' in inv.inner_text() and 'приглашает вас' in inv.inner_text() and inv.locator('button').count()==2, A.inner_text('#pfBiz')[:150] if A.locator('#pfBiz').count() else '')
    A.screenshot(path='wip/st2_invite.png')
    inv.locator('button.yes').click(); A.wait_for_timeout(1500)
    d=D(A); ok('принял: стал сотрудником, приглашение пропало, появился значок страницы', d['shop_staff']['shop-v']==[aid] and d['shop_staff_inv']['shop-v']==[] and A.locator('#pfInvBox .pf-inv').count()==0 and A.locator('#pfBiz .pf-biz-chip.staff').count()==1 and 'сотрудник' in A.inner_text('#pfBiz .pf-biz-chip.staff'))
    A.screenshot(path='wip/st2_chip.png'); ok('личная страница не шире экрана', side(A)<=0)
    A.click('#pfBiz .pf-biz-chip.staff'); A.wait_for_timeout(1600)
    ok('значок открывает страницу работодателя в рабочем виде', A.is_visible('#bizView') and A.inner_text('#bvName')=='Ресторан «Айна»' and A.is_visible('#bvStaffBar') and A.is_visible('#bvManage') and A.is_visible('#bvEditP'))
    ok('гостевых кнопок нет: сотрудник не «пишет» сам себе', not A.is_visible('#bvMain') and not A.is_visible('#bvAct'))
    A.evaluate("document.getElementById('bvSetBtn').click()"); A.wait_for_timeout(400)
    ok('под шестерёнкой: приём заказов и «уйти»; сотрудников, логотипа и удаления нет', A.is_visible('#bvSetDine') and A.is_visible('#bvSetLeave') and A.locator('#bvSetStaff').count()==0 and A.locator('#bvSetLogo').count()==0 and not A.is_visible('#bvDel') and not A.is_visible('#bvGetNum'))
    A.screenshot(path='wip/st2_gear.png'); A.evaluate("document.getElementById('bvSetX').click()"); A.wait_for_timeout(200); A.screenshot(path='wip/st2_page.png')
    ok('в «От кого?» у сотрудника есть страница работодателя', any(x['id']=='shop-v' for x in A.evaluate("window.APP_BIZ.work()")) and not any(x['id']=='shop-v' for x in A.evaluate("window.APP_BIZ.pages()")))
    # хозяин понижает уровень
    setdb(B,D(A)); B.reload(); B.wait_for_timeout(1500); own(B,'shop-v'); B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300); B.click('#bvSetStaff'); B.wait_for_timeout(700)
    ok('у хозяина: сотрудник принят, уровень «Вся страница»', B.locator('#stList .st-card.wait').count()==0 and 'on' in (B.get_attribute('#stList .st-seg button[data-l="2"]','class') or ''))
    B.click('#stList .st-seg button[data-l="1"]'); B.wait_for_timeout(700)
    ok('уровень сменился на «Заказы»', D(B)['shop_staff_lvl']['shop-v'][aid]==1 and 'on' in (B.get_attribute('#stList .st-seg button[data-l="1"]','class') or ''))
    # права по отдельности
    B.click('#stList .st-tune'); B.wait_for_timeout(300)
    ok('«Настроить права»: шесть переключателей, включены «Заказы» и «Купоны»', B.locator('#stRights .st-right').count()==6 and sorted(B.evaluate("Array.prototype.map.call(document.querySelectorAll('#stRights .st-right.on'),function(x){return x.getAttribute('data-r')})"))==['coupons','orders'])
    B.screenshot(path='wip/st3_rights.png'); ok('окно прав не шире экрана', side(B)<=0)
    B.click('#stRights .st-right[data-r="menu"]'); B.wait_for_timeout(700)
    d=D(B); ok('включили «Меню и цены»: право записано, готовый уровень не подсвечен, подпись «Свои права»', sorted(d['shop_staff_rt']['shop-v'][aid])==['coupons','menu','orders'] and B.locator('#stList .st-seg button.on').count()==0 and 'Свои права' in B.inner_text('#stList') and B.is_visible('#stRights'))
    B.click('#stRights .st-right[data-r="orders"]'); B.wait_for_timeout(500); B.click('#stRights .st-right[data-r="coupons"]'); B.wait_for_timeout(500); B.click('#stRights .st-right[data-r="menu"]'); B.wait_for_timeout(500)
    ok('последнее право выключить нельзя', D(B)['shop_staff_rt']['shop-v'][aid]==['menu'])
    B.fill('#stIn','@dovlet_s'); B.click('#stAdd'); B.wait_for_timeout(700)
    ok('второй приглашён; лимит десять — поле ввода на месте', B.locator('#stIn').count()==1 and 'Сотрудников: 2 из 10' in B.inner_text('#stCnt'))
    B.locator('#stList .st-card.wait .st-del').click(); B.wait_for_timeout(200); B.locator('#stList .st-card.wait .st-del').click(); B.wait_for_timeout(700)
    ok('приглашение отменяется в два касания', D(B)['shop_staff_inv']['shop-v']==[] and B.locator('#stIn').count()==1)
    # сотрудник только с правом «меню»: страница открывается, меню правит, заказов и публикаций нет
    setdb(A,D(B)); A.reload(); A.wait_for_timeout(1800); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200)
    A.click('#pfBiz .pf-biz-chip.staff'); A.wait_for_timeout(1600)
    ok('право «меню»: страница открыта, можно править; в «От кого?» страницы нет; под шестерёнкой нет приёма заказов', A.is_visible('#bizView') and A.is_visible('#bvEditP') and 'меню и цены' in A.inner_text('#bvStaffBar') and 'заказы' not in A.inner_text('#bvStaffBar') and not any(x['id']=='shop-v' for x in A.evaluate("window.APP_BIZ.work()")) and A.locator('#bvSetDine').count()==0 and not A.is_visible('#bvDineBtn'))
    A.click('#bvEditP'); A.wait_for_timeout(700)
    ok('анкета у сотрудника: открыты только услуги и альбом; название, вид дела и адрес закрыты, есть пояснение', A.is_visible('#biz') and not A.is_visible('#bzName') and not A.is_visible('#bzKind') and not A.is_visible('#bzWhere') and A.is_visible('#bizStaffNote') and 'только хозяин' in A.inner_text('#bizStaffNote') and A.is_visible('#bzItems') and A.is_visible('#bzMedia'))
    A.screenshot(path='wip/st5_form.png'); ok('анкета не шире экрана', side(A)<=0); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400)
    # настройки: блок «Аккаунты»
    A.evaluate("window.APP_BIZ.hide()"); A.evaluate("window.APP_SETTINGS.open()"); A.wait_for_timeout(1500)
    ok('в настройках блок «Аккаунты»: страница работодателя с подписью «Вы сотрудник»', A.is_visible('#stAcc') and 'Аккаунты' in A.inner_text('#stAcc') and A.locator('#stAcc .st-acc').count()==1 and 'Вы сотрудник' in A.inner_text('#stAcc .st-acc') and 'Ресторан «Айна»' in A.inner_text('#stAcc .st-acc'))
    A.screenshot(path='wip/st3_acc_staff.png'); ok('настройки не шире экрана', side(A)<=0)
    A.click('#stAcc .st-acc'); A.wait_for_timeout(1500); ok('строка открывает страницу работодателя', A.is_visible('#bizView') and A.inner_text('#bvName')=='Ресторан «Айна»')
    # хозяин: свои страницы в «Аккаунтах» со счётчиком новых заказов
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); B.evaluate("window.APP_BIZ.hide()")
    d=D(B); d['dine_orders'].append({'id':61,'num':61,'shop':'shop-v','shop_name':'Ресторан «Айна»','buyer':cid,'kind':'table','status':'new','lines':[],'note':'','why':'','zone':'','guests':2,'ev':{},'want_at':iso(now+datetime.timedelta(hours=6)),'created_at':iso(now),'status_at':iso(now),'expires_at':iso(now+datetime.timedelta(minutes=9))}); setdb(B,d)
    B.evaluate("window.APP_SETTINGS.open()"); B.wait_for_timeout(1600)
    rv=B.locator('#stAcc .st-acc[data-shop="shop-v"]')
    ok('у хозяина в «Аккаунтах» две его страницы; у ресторана счётчик новых', B.locator('#stAcc .st-acc').count()==2 and 'Ваша страница дела' in rv.inner_text() and rv.locator('.st-accn').is_visible() and rv.locator('.st-accn').inner_text() in ('1','2'), B.inner_text('#stAcc')[:200])
    B.screenshot(path='wip/st3_acc_owner.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); own(B,'shop-v'); B.evaluate("document.getElementById('bvSetBtn').click()"); B.wait_for_timeout(300); B.click('#bvSetStaff'); B.wait_for_timeout(700)
    B.click('#stList .st-seg button[data-l="1"]'); B.wait_for_timeout(700)
    ok('готовый уровень «Заказы» сбрасывает свои права', D(B)['shop_staff_lvl']['shop-v'][aid]==1 and aid not in D(B)['shop_staff_rt']['shop-v'])
    # сотрудник первого уровня: значок ведёт на пульт
    setdb(A,D(B)); A.reload(); A.wait_for_timeout(1800); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200)
    A.click('#pfBiz .pf-biz-chip.staff'); A.wait_for_timeout(1300)
    ok('уровень «Заказы»: значок открывает полную страницу работодателя с кнопкой «Пульт», без правки и без гостевых кнопок', A.is_visible('#bizView') and A.inner_text('#bvName')=='Ресторан «Айна»' and A.is_visible('#bvDineBtn') and not A.is_visible('#bvEditP') and not A.is_visible('#bvMain') and 'заказы' in A.inner_text('#bvStaffBar'))
    A.screenshot(path='wip/st4_orders_page.png'); A.click('#bvDineBtn'); A.wait_for_timeout(1200)
    ok('кнопка «Пульт» открывает пульт заказов', A.is_visible('#dnShop') and 'Пульт заказов' in A.inner_text('#dnShop .ppl-title') and not any(x['id']=='shop-v' for x in A.evaluate("window.APP_BIZ.work()")) and any(x['id']=='shop-v' for x in A.evaluate("window.APP_BIZ.work(true)")))
    # сотрудник выключает уведомления страницы для себя
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    d=D(A); d['shop_staff_rt']['shop-v'][aid]=['orders','menu','coupons']; d['shop_staff_lvl']['shop-v'][aid]=2; setdb(A,d); A.reload(); A.wait_for_timeout(1800); A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(1200)
    A.click('#pfBiz .pf-biz-chip.staff'); A.wait_for_timeout(1600); A.evaluate("document.getElementById('bvSetBtn').click()"); A.wait_for_timeout(400)
    ok('под шестерёнкой у сотрудника — «Уведомления этой страницы»', A.is_visible('#bvSetMute') and 'Включены' in A.inner_text('#bvSetMute'))
    A.click('#bvSetMute'); A.wait_for_timeout(700)
    ok('выключил уведомления страницы для себя', D(A)['shop_staff_mute']['shop-v'][aid]==True and 'Выключены' in A.inner_text('#bvSetMute'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
