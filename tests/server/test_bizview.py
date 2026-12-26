from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8859','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8859/index.html'; bad=0; errs=[]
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
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_v'); A.wait_for_timeout(500); B=user(); sync(A,B); page(B,'Айна','ayna_v'); B.wait_for_timeout(500)
    d=D(B); bid=[x for x in d['people'] if x['handle']=='ayna_v'][0]['id']
    shop={'id':'shop-v','owner':bid,'created_at':'2026-12-01T01:00:00.000Z','name':'Кафе «Айна»','kind':'cafe','items':[{'t':'Плов','p':'30'},{'t':'Манты','p':'5','c':'USD'},{'t':'Чай'}],'country':'Туркменистан','city':'Ашхабад','area':'Мир 2','mode':'place','about':'Домашняя кухня рядом с парком.','hours':'каждый день 9–21','photo':'','places':['food:Кафе и рестораны › Национальная кухня']}
    d.setdefault('shops',[]).append(shop)
    d.setdefault('posts',[]).append({'id':'ad-v','author':bid,'created_at':'2026-12-24T01:00:00.000Z','hidden':False,'person':bid,'shop':'shop-v','topic':'food','body':'Плов на заказ к празднику','city':'Ашхабад','photo':'','pics':[],'sub':'Кафе и рестораны › Национальная кухня','title':'Плов на заказ','facts':[],'price':30,'cur':'TMT'})
    setdb(A,d); setdb(B,d); A.reload(); B.reload(); A.wait_for_timeout(1500)
    A.evaluate("s=>window.APP_BIZ.view(s)",shop); A.wait_for_timeout(1300)
    ok('гость: открыта страница дела на фоне Земли, как личная', A.is_visible('#bizView') and A.is_visible('#bvGlobe') and A.inner_text('#bvName')=='Кафе «Айна»' and 'Туркменистан, Ашхабад' in A.inner_text('#bvWhere'))
    r=A.locator('#bvAct').bounding_box(); n=A.locator('#bvName').bounding_box(); vp=A.viewport_size
    ok('две стеклянные кнопки справа, у имени: «Позвонить» и «Написать»', A.is_visible('#bvCall') and A.is_visible('#bvWrite') and r['x']+r['width']<=vp['width'] and r['x']>vp['width']*0.7 and A.locator('#bvAct .pf-rb').count()==2, str(r))
    cb=A.locator('#bvCall').bounding_box(); ok('кнопки удобны пальцу и не закрывают название', cb['width']>=48 and cb['height']>=48 and n['x']+n['width']<=r['x']+4, [cb,n,r])
    ok('счётчики: 3 услуги, 0 фото, 1 объявление', A.text_content('#bvStItems')=='3' and A.inner_text('#bvStMedia')=='0' and A.text_content('#bvStAds')=='1')
    ok('вкладка «Услуги и цены»: строки с ценой и валютой', A.locator('#bvItems .bz-line').count()==3 and 'от 30 ман.' in A.inner_text('#bvItems') and 'от 5 USD' in A.inner_text('#bvItems') and A.is_hidden('#bvAds'))
    ok('гостю видны «Подписаться» и «Поделиться», кнопок хозяина нет', A.is_visible('#bvFollow') and A.inner_text('#bvFollow')=='Подписаться' and A.is_visible('#bvShare') and A.is_hidden('#bvOwner') and A.is_hidden('#bvPower') and A.is_hidden('#bvSecret'))
    ok('страница не ползёт вбок', side(A)==0); A.screenshot(path='wip/bv_guest.png')
    A.click('#bvTabs [data-tab=media]'); A.wait_for_timeout(200); ok('вкладка «Фото и видео»: честно пусто', A.is_hidden('#bvItems') and A.is_visible('#bvEmpty') and 'пока нет' in A.inner_text('#bvEmpty'))
    A.click('#bvTabs [data-tab=ads]'); A.wait_for_timeout(500)
    ok('касание счётчика открывает вкладку «Объявления» с объявлением страницы', A.get_attribute('#bvTabs [data-tab=ads]','aria-selected')=='true' and A.locator('#bvAds .bz-adrow').count()==1 and 'Плов на заказ' in A.inner_text('#bvAds') and '30 TMT' in A.inner_text('#bvAds'), A.inner_text('#bvAds'))
    A.screenshot(path='wip/bv_ads.png')
    A.locator('#bvAds .bz-adrow').first.click(); A.wait_for_timeout(700); ok('объявление открывается', A.is_visible('#adView') and 'Плов на заказ' in A.inner_text('#adBody')); A.click('#adClose'); A.wait_for_timeout(300)
    A.evaluate("document.getElementById('bizViewBody').scrollTop=0"); A.click('#bvFollow'); A.wait_for_timeout(700)
    aid=[x for x in D(A)['people'] if x['handle']=='meret_v'][0]['id']
    ok('подписался на страницу', A.inner_text('#bvFollow')=='Вы подписаны' and any(f.get('shop')=='shop-v' and f['who']==aid for f in D(A).get('follows',[])), D(A).get('follows'))
    A.click('#bvFollow'); A.wait_for_timeout(700); ok('отписался', A.inner_text('#bvFollow')=='Подписаться' and not any(f.get('shop')=='shop-v' for f in D(A).get('follows',[])))
    A.evaluate("document.getElementById('bizViewBody').scrollTop=200"); A.wait_for_timeout(120)
    ok('пока экран движется, кнопки полупрозрачные; остановился — снова яркие', 'dim' in A.get_attribute('#bvAct','class') and (A.wait_for_timeout(600) or True) and 'dim' not in A.get_attribute('#bvAct','class'))
    A.evaluate("document.getElementById('bizViewBody').scrollTop=0"); A.click('#bvWrite'); A.wait_for_timeout(1200); ok('«Написать» открывает переписку', A.is_visible('#chText'))
    # хозяйка
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-v'})[0])"); B.wait_for_timeout(1200)
    ok('хозяйка: кнопок гостя нет; полоска заполнения, «Изменить», карандаш у названия, угловые «Настройки» и «Поделиться»', B.is_hidden('#bvAct') and B.is_hidden('#bvMain') and B.is_visible('#bvPower') and B.is_visible('#bvEdit') and B.is_visible('#bvEditP') and B.is_visible('#bvSetBtn') and B.is_visible('#bvShareC') and B.is_hidden('#bvSet'))
    B.click('#bvSetBtn'); B.wait_for_timeout(300)
    ok('«Настройки»: подпись об опубликованной странице и «Удалить страницу»; «назад» закрывает', B.is_visible('#bvSet') and B.is_visible('#bvSecret') and 'опубликована' in B.inner_text('#bvSecret') and B.is_visible('#bvDel'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); ok('окно настроек закрыто, страница на месте', B.is_hidden('#bvSet') and B.is_visible('#bizView'))
    mb=B.locator('#bvManage').bounding_box(); tb=B.locator('#bvTabs').bounding_box(); ab=B.locator('#bvAbout').bounding_box()
    ok('кнопки хозяина — в ряд под цифрами, выше вкладок, как на личной странице', B.is_visible('#bvManage') and mb['y']+mb['height']<=tb['y'] and B.locator('#bvManage #bvEdit').count()==1 and B.locator('#bvManage #bvCalls').count()==1 and B.evaluate("getComputedStyle(document.getElementById('bvName')).fontSize")>='34px')
    ok('место в каталоге выбрано — красных строк «Исправить» нет', B.is_hidden('#bvTodo'))
    d=D(B); [s for s in d['shops'] if s['id']=='shop-v'][0]['places']=[]; setdb(B,d); B.reload(); B.wait_for_timeout(1500)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-v'})[0])"); B.wait_for_timeout(1200)
    ok('места в каталоге нет — красная строка с кнопкой «Исправить»', B.is_visible('#bvTodo') and 'место в каталоге' in B.inner_text('#bvTodo') and 'Исправить' in B.inner_text('#bvTodo'))
    B.screenshot(path='wip/bv_owner.png')
    B.click('#bvTodo .bz-todo-row'); B.wait_for_timeout(500); ok('«Исправить» открывает анкету', B.is_visible('#biz') and B.inner_text('#bizTitle')=='Изменить страницу')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300); B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages().filter(function(p){return p.id==='shop-v'})[0])"); B.wait_for_timeout(1000)
    ok('у хозяйки те же вкладки и счётчики', B.text_content('#bvStItems')=='3' and B.locator('#bvTabs button:visible').count()==3)
    B.screenshot(path='wip/bv_owner.png', full_page=False)
    T=user(800,1280); sync(A,T); T.reload(); T.wait_for_timeout(1300); T.evaluate("s=>window.APP_BIZ.view(s)",shop); T.wait_for_timeout(1300)
    ok('планшет: страница не ползёт вбок, кнопки на месте', side(T)==0 and T.is_visible('#bvCall')); T.screenshot(path='wip/bv_tab.png')
    ok('ошибок нет', not errs, errs)
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
