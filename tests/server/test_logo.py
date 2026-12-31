from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8877','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8877/index.html'; bad=0; errs=[]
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
    from PIL import Image
    Image.new('RGBA',(400,300),(220,40,40,255)).save('wip/logo_src.png'); Image.new('RGB',(900,700),(40,90,160)).save('wip/photo_src.jpg')
    own(B,'shop-v')
    ok('у хозяина без логотипа рядом с названием маленькая кнопка «+ лого»', B.is_visible('#bvLogo.add') and 'лого' in B.inner_text('#bvLogo') and B.locator('#bvLogo').bounding_box()['width']<=50, B.inner_text('#bvLogo'))
    view(A,'shop-v'); ok('гость без логотипа ничего лишнего не видит', A.locator('#bvLogo').count()==0)
    B.click('#bvLogo'); B.wait_for_timeout(300)
    ok('окно логотипа: коротко, с предупреждением про номера и ссылки', B.is_visible('#lgoSheet') and 'без номеров телефонов и ссылок' in B.inner_text('#lgoWarn') and 'без предупреждения' in B.inner_text('#lgoWarn') and B.is_visible('#lgoPick'))
    B.screenshot(path='wip/logo_sheet.png')
    B.set_input_files('#lgoFile','wip/logo_src.png'); B.wait_for_timeout(1500)
    d=D(B); lp=d.get('shop_logo',{}).get('shop-v','')
    ok('логотип загружен и записан', lp.endswith('.png') and '/shop-v/logo-' in lp and B.locator('#bvLogo img').count()==1 and B.is_visible('#lgoDel'), lp)
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    ok('«Назад» закрывает окно; логотип стоит слева от названия', not B.is_visible('#lgoSheet') and B.evaluate("document.getElementById('bvLogo').getBoundingClientRect().right <= document.getElementById('bvName').getBoundingClientRect().left + 1"))
    B.screenshot(path='wip/logo_hero.png'); ok('страница не шире экрана', side(B)<=0)
    setdb(A,D(B)); A.reload(); A.wait_for_timeout(1200); view(A,'shop-v'); ok('гость видит логотип, но нажать его не может', A.locator('span#bvLogo img').count()==1)
    # альбом
    B.click('#bvTabs [data-tab=media]'); B.wait_for_timeout(500)
    ok('в альбоме переключатель «Логотип на фото и видео», включён', B.is_visible('#bvAlbMark') and B.get_attribute('#bvAlbMark','aria-checked')=='true' and 'Логотип на фото и видео' in B.inner_text('#bvAlbMark'))
    B.screenshot(path='wip/logo_album.png')
    B.evaluate("window.__st=[]; (function(){var L=window.APP_LOGO,o=L.stamp; L.stamp=function(b,id){window.__st.push(id); return o(b,id);};})()")
    B.set_input_files('#bvAlbFile','wip/photo_src.jpg'); B.wait_for_timeout(2500)
    ok('фото в альбом: логотип впечатан (в картинку и в миниатюру)', len(B.evaluate("window.__st"))>=1 and len(D(B).get('shop_media',[]))==1, str(B.evaluate("window.__st")))
    B.click('#bvAlbMark'); B.wait_for_timeout(200); B.evaluate("window.__st=[]"); B.set_input_files('#bvAlbFile','wip/photo_src.jpg'); B.wait_for_timeout(2500)
    ok('выключили — логотип не ставится, выбор запомнен', B.evaluate("window.__st")==[] and len(D(B)['shop_media'])==2 and B.get_attribute('#bvAlbMark','aria-checked')=='false')
    B.click('#bvAlbMark'); B.wait_for_timeout(200)
    # объявление от имени страницы
    B.evaluate("window.APP_BIZ.hide(); window.APP_FEED.go('feed')"); B.wait_for_timeout(600)
    B.click('#fdNew'); B.wait_for_timeout(400); B.click('#poA .po-tile >> text="Авто и транспорт"'); B.wait_for_timeout(200); B.click('#poA .po-tr.c >> text="Логистика"'); B.wait_for_timeout(200); B.click('#poA .po-opt >> text="Тент и фура"'); B.wait_for_timeout(200)
    for _ in range(12):
        if B.is_visible('#poText'): break
        B.click('#poSkip'); B.wait_for_timeout(150)
    ok('в объявлении есть выбор «От кого»; у человека переключателя логотипа нет', B.is_visible('#poWho') and B.locator('#poLogo').count()==0)
    B.click('#poWho .po-opt >> text="Ресторан «Айна»"'); B.wait_for_timeout(600)
    ok('от имени страницы с логотипом — переключатель «Логотип на фото и видео»', B.is_visible('#poLogo') and B.get_attribute('#poLogo','aria-checked')=='true')
    B.evaluate("document.getElementById('poLogo').scrollIntoView({block:'center'})"); B.screenshot(path='wip/logo_ad.png')
    with B.expect_file_chooser() as fc: B.click('#poPhoto')
    fc.value.set_files('wip/photo_src.jpg'); B.wait_for_timeout(1500); B.evaluate("window.__st=[]"); B.click('#poSend'); B.wait_for_timeout(2000)
    ps=D(B).get('posts',[])
    ok('объявление опубликовано от страницы, логотип впечатан в фото', len(ps)==1 and ps[0]['shop']=='shop-v' and B.evaluate("window.__st")==['shop-v'], str(B.evaluate("window.__st")))
    B.evaluate("document.getElementById('comm').hidden=true"); own(B,'shop-v'); B.click('#bvTabs [data-tab=media]'); B.wait_for_timeout(400)
    # убрать
    B.click('#bvLogo'); B.wait_for_timeout(300); B.click('#lgoDel'); B.wait_for_timeout(200); B.click('#lgoDel'); B.wait_for_timeout(900)
    ok('логотип убирается в два касания', 'shop-v' not in D(B).get('shop_logo',{}) and B.is_visible('#bvLogo.add'))
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); ok('без логотипа переключателя в альбоме нет', B.locator('#bvAlbMark').count()==0)
    B.evaluate("localStorage.setItem('fake.no75','1')"); B.reload(); B.wait_for_timeout(1500); own(B,'shop-v')
    ok('без файла 75 кнопки логотипа нет и ничего не ломается', B.locator('#bvLogo').count()==0)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
