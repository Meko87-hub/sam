from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8799','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8799/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def fdb(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
KEYS=['shops','shop_menu','shop_menu_cats','dine_orders','dine_cfg','people']
def sync(a,b):
    d=a.evaluate("localStorage.getItem('fake.db')")
    b.evaluate("(a)=>{var mine=JSON.parse(localStorage.getItem('fake.db')||'{}'), all=JSON.parse(a[0]); a[1].forEach(function(k){ if(k==='people'){ var ids={}; (mine.people||[]).forEach(function(p){ids[p.id]=1;}); (all.people||[]).forEach(function(p){ if(!ids[p.id]){ (mine.people=mine.people||[]).push(p);} }); } else if(all[k]!==undefined){ mine[k]=all[k]; } }); localStorage.setItem('fake.db',JSON.stringify(mine));}",[d,KEYS])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w,h,name,handle):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'%s',name:'%s',city:'Ашхабад',photo:'',tags:[],synced:''}))"%(handle,name)); pg.reload(); pg.wait_for_timeout(700); return pg
    A=user(390,844,'Меко','meko_dad')
    A.evaluate("window.APP_BIZ.start()"); A.wait_for_timeout(300)
    A.fill('#bizFind','парикмахер'); A.wait_for_timeout(200); A.click('#bizKinds .bz-kind-b >> nth=0'); A.wait_for_timeout(300)
    if A.is_visible('#bizPlacesBtn'):
        A.click('#bizPlacesBtn'); A.wait_for_timeout(300); A.fill('#bcQ','стриж'); A.wait_for_timeout(300); A.locator('#bcBody .bz-cat-row').first.click(); A.click('#bcDone'); A.wait_for_timeout(200)
    A.fill('#bizName','Салон Гунча'); A.fill('#bizItem','Стрижка'); A.fill('#bizPrice','80'); A.click('#bizAdd'); A.fill('#bizItem','Окрашивание'); A.fill('#bizPrice','300'); A.click('#bizAdd'); A.fill('#bizItem','Укладка'); A.click('#bizAdd')
    A.click('#bizMode [data-mode=both]')
    for _ in range(4):
        if A.is_visible('#bizView'): break
        A.click('#bizNext'); A.wait_for_timeout(700)
    sid=A.evaluate("window.APP_BIZ.pages()[0].id"); KEYS.append('dine_appt')
    def openA():
        A.reload(); A.wait_for_timeout(700); A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(900)
    openA()
    ok('салон (не еда): у хозяина кнопка «Записи», кнопки «Меню» нет', A.is_visible('#bvDineBtn') and 'Записи' in A.inner_text('#bvDineBtn') and A.is_hidden('#bvMenuBtn'), A.inner_text('#bvManage'))
    A.click('#bvDineBtn'); A.wait_for_timeout(500)
    ok('страница «Записи»: один переключатель — запись; переключателей еды нет', A.is_visible('#dnApptSw') and A.locator('#dnAccept').count()==0 and A.locator('#dnBookSw').count()==0 and A.locator('#dnEvtSw').count()==0 and 'Записи' in A.inner_text('#dnShop .ppl-title') and 'Включите запись' in A.inner_text('#dnShop'), A.inner_text('#dnShop')[:300])
    A.click('#dnApptSw'); A.wait_for_timeout(600)
    ok('запись включена', fdb(A)['dine_appt'][sid] is True and 'Принимаем записи' in A.inner_text('#dnApptSw') and 'Новых записей нет' in A.inner_text('#dnShop'))
    B=user(390,844,'Айна','aina_guest'); sync(A,B); B.evaluate("(a)=>{var m=JSON.parse(localStorage.getItem('fake.db')), all=JSON.parse(a); m.dine_appt=all.dine_appt; localStorage.setItem('fake.db',JSON.stringify(m));}",A.evaluate("localStorage.getItem('fake.db')")); B.reload(); B.wait_for_timeout(700)
    shop=[x for x in fdb(A)['shops'] if x['id']==sid][0]; SH={k:shop.get(k) for k in ('id','name','kind','items','city','area','mode','about','hours','photo','country','places')}
    def openB():
        B.evaluate("(s)=>window.APP_BIZ.view(s)",SH); B.wait_for_timeout(1000)
    openB()
    ok('клиент: кнопка «Записаться»; кнопок брони и мероприятия нет', B.is_visible('#bvVisit') and 'Записаться' in B.inner_text('#bvVisit') and B.is_hidden('#bvBook') and B.is_hidden('#bvEvent'))
    B.evaluate("document.getElementById('bvVisit').scrollIntoView({block:'center'})"); B.wait_for_timeout(700); B.screenshot(path='wip/vs_btn.png')
    B.click('#bvVisit'); B.wait_for_timeout(400)
    ok('окно записи: услуги из прайса с ценами и «Другое», дни, время с 8:00, выбор «приду / выезд»', B.is_visible('#dnVisit') and B.locator('#dnVsList .dn-pick').count()==4 and 'от 80 ман.' in B.inner_text('#dnVsList') and B.locator('#dnVsDays .dn-day').count()>=13 and B.is_visible('#dnVsPlace') and B.is_disabled('#dnVsSend'), B.inner_text('#dnVsList'))
    B.locator('#dnVsDays .dn-day[data-d="2"]').click(); B.wait_for_timeout(200)
    ok('послезавтра: 28 получасов с 08:00 до 21:30', B.locator('#dnVsTimes .dn-time').count()==28 and B.locator('#dnVsTimes .dn-time').first.inner_text()=='08:00' and B.locator('#dnVsTimes .dn-time').last.inner_text()=='21:30')
    B.locator('#dnVsTimes .dn-time', has_text='15:00').click(); B.wait_for_timeout(200); B.click('#dnVsSend'); B.wait_for_timeout(200)
    ok('без услуги не отправляет', 'услугу' in B.inner_text('#dnVsErr') and not fdb(B).get('dine_orders'))
    B.locator('#dnVsList .dn-pick', has_text='Окрашивание').click(); B.wait_for_timeout(200); B.click('#dnVsPlace .dn-opt[data-v=out]'); B.wait_for_timeout(200); B.click('#dnVsSend'); B.wait_for_timeout(200)
    ok('выезд без адреса не отправляет', 'адрес' in B.inner_text('#dnVsErr'))
    B.fill('#dnVsAddr','ул. Гёроглы, 12, кв. 5'); B.fill('#dnVsNote','Длинные волосы'); B.wait_for_timeout(200)
    ok('выбор сохранён: услуга отмечена, кнопка называет день и время', B.locator('#dnVsList .dn-pick.on').count()==1 and 'Окрашивание' in B.locator('#dnVsList .dn-pick.on').inner_text() and '15:00' in B.inner_text('#dnVsSend'))
    B.evaluate("document.querySelector('#dnVisit .mn-card').scrollTop=0"); B.wait_for_timeout(200); B.screenshot(path='wip/vs_sheet.png'); ok('окно записи не шире экрана', side(B)==0)
    B.click('#dnVsSend'); B.wait_for_timeout(800)
    o=fdb(B)['dine_orders'][0]
    ok('запись отправлена: услуга и цена из прайса, выезд с адресом', o['kind']=='appt' and o['ev']['title']=='Окрашивание' and o['ev']['price']==300 and o['ev']['outside'] is True and 'Гёроглы' in o['ev']['addr'] and o['note']=='Длинные волосы', json.dumps(o,ensure_ascii=False)[:300])
    ok('статус: «Запись № 1 · Ждём подтверждения», час на ответ, услуга, цена, место, отмена', B.is_visible('#dnStatus') and 'Запись № 1' in B.inner_text('#dnStatus') and 'Ждём подтверждения' in B.inner_text('#dnStTitle') and ('осталось 59:' in B.inner_text('#dnStSub') or 'осталось 60:00' in B.inner_text('#dnStSub')) and 'Окрашивание' in B.inner_text('#dnStatus') and 'от 300' in B.inner_text('#dnStatus .dn-ticket') and 'Выезд: ул. Гёроглы' in B.inner_text('#dnStatus') and B.is_visible('#dnCancel'), B.inner_text('#dnStSub'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    ok('кнопка на странице: «Ваша запись · … · Ждём подтверждения»', 'Ваша запись' in B.inner_text('#bvVisit') and 'Ждём подтверждения' in B.inner_text('#bvVisit'))
    sync(B,A); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); openA()
    ok('хозяин: «Записи — 1 новый»', '1 новый' in A.inner_text('#bvDineBtn'), A.inner_text('#bvDineBtn'))
    A.click('#bvDineBtn'); A.wait_for_timeout(600); card=A.locator('#dnShop .dn-card').first
    ok('карточка записи: услуга, день и время, выезд, цена, пожелание, поле ответа', 'Запись · Окрашивание' in card.inner_text() and '15:00' in card.inner_text() and 'Выезд: ул. Гёроглы' in card.inner_text() and 'от 300 ман.' in card.inner_text() and 'Длинные волосы' in card.inner_text() and card.locator('.dn-reply').count()==1 and 'Подтвердить' in card.inner_text(), card.inner_text())
    A.screenshot(path='wip/vs_shop.png')
    card.locator('.dn-no').click(); A.wait_for_timeout(200); ok('причины отказа — свои для записи', 'Это время занято' in A.inner_text('#dnShop .dn-card') and 'Блюдо закончилось' not in A.inner_text('#dnShop .dn-card'))
    A.locator('#dnShop .dn-card .pf-ghost', has_text='Не отклонять').click(); A.wait_for_timeout(200)
    A.locator('#dnShop .dn-card .dn-reply').fill('Буду в 15:10'); A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(700)
    ok('подтверждена с ответом; дальше «Услуга оказана / Не пришёл»', fdb(A)['dine_orders'][0]['status']=='accepted' and fdb(A)['dine_orders'][0]['why']=='Буду в 15:10' and 'Услуга оказана' in A.inner_text('#dnShop .dn-card'))
    sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1300)
    ok('клиент: сверху «Запись подтверждена»', B.is_visible('#dnAlert') and 'Запись подтверждена' in B.inner_text('#dnAlert'))
    B.click('#dnAlert'); B.wait_for_timeout(700)
    ok('окно: «Запись подтверждена», ответ мастера, «Написать мастеру», отмена', 'подтверждена' in B.inner_text('#dnStTitle') and 'Буду в 15:10' in B.inner_text('#dnStSub') and B.is_visible('#dnWrite') and 'мастеру' in B.inner_text('#dnWrite') and B.is_visible('#dnCancel'))
    B.screenshot(path='wip/vs_ok.png')
    A.locator('#dnShop .dn-card .dn-yes').click(); A.wait_for_timeout(700); sync(A,B); B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); B.wait_for_timeout(1300)
    ok('услуга оказана → клиент может оценить', fdb(A)['dine_orders'][0]['status']=='done' and 'оказана' in B.inner_text('#dnStTitle').lower() and B.is_visible('#dnRate'))
    B.evaluate("localStorage.setItem('fake.no65','1')"); B.reload(); B.wait_for_timeout(700); openB()
    ok('без файла 65: кнопки «Записаться» нет, ошибок нет', B.is_hidden('#bvVisit') and B.is_visible('#bizView'))
    ok('ошибок на страницах нет', not errs, errs[:3])
finally: srv.terminate()
print('плохих:',bad)
