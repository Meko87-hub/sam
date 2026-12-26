from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8867','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8867/index.html'; bad=0; errs=[]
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
    cid='c-0001'; d['people'].append({'id':cid,'name':'Довлет','handle':'dovlet_s','city':'Мары','photo':''})
    d.setdefault('dine_orders',[]).extend([
      {'id':'o1','num':1,'shop':'shop-v','buyer':[x for x in d['people'] if x['handle']=='meret_v'][0]['id'],'kind':'pickup','status':'done','lines':[],'stars':5,'rate_note':'Очень вкусный плов, приду ещё','rated_at':'2026-12-20T10:00:00.000Z','created_at':'2026-12-20T09:00:00.000Z'},
      {'id':'o2','num':2,'shop':'shop-v','buyer':cid,'kind':'table','status':'done','lines':[],'stars':3,'rate_note':'','rated_at':'2026-12-22T10:00:00.000Z','created_at':'2026-12-22T09:00:00.000Z'},
      {'id':'o3','num':3,'shop':'shop-v','buyer':cid,'kind':'table','status':'done','lines':[],'stars':4,'rate_note':'Во второй раз лучше','rated_at':'2026-12-24T10:00:00.000Z','created_at':'2026-12-24T09:00:00.000Z'}])
    d.setdefault('follows',[]).append({'who':cid,'shop':'shop-v','created_at':'2026-12-10T10:00:00.000Z'})
    setdb(A,d); setdb(B,d); A.reload(); B.reload(); A.wait_for_timeout(1500)
    A.evaluate("s=>window.APP_BIZ.view(s)",shop); A.wait_for_timeout(1300)
    ok('гость видит: 1 подписчик, рейтинг ★ 4,5 от двух оценок, счётчик фото', A.inner_text('#bvStFol')=='1' and A.inner_text('#bvStFolL')=='Подписчик' and A.inner_text('#bvStRate')=='★ 4,5' and A.inner_text('#bvStRateL')=='2 оценки' and A.inner_text('#bvStMedia')=='0', A.inner_text('#bvStats'))
    ok('на вкладках остались счётчики услуг и объявлений', A.get_attribute('#bvTabs [data-tab=items]','data-n')=='3' and A.get_attribute('#bvTabs [data-tab=ads]','data-n')=='1')
    bx=A.evaluate("(function(){var a=document.querySelector('#bizView .pf-ava').getBoundingClientRect(), g=document.getElementById('bvGlobe').getBoundingClientRect(); var e=document.elementFromPoint(g.left+g.width*0.5, g.top+g.height*0.12); return [Math.round(a.width), Math.round(g.width), !!(e&&e.closest('#bvGlobe'))];})()")
    ok('на телефоне фото страницы крупное (136), земной шар виден и не обрезан', bx[0]==136 and bx[1]>=300 and bx[2], str(bx))
    A.click('#bvFollow'); A.wait_for_timeout(500)
    ok('подписался — счётчик сразу 2 подписчика', A.inner_text('#bvStFol')=='2' and A.inner_text('#bvStFolL')=='Подписчика' and 'подписаны' in A.inner_text('#bvFollow'))
    A.click('#bvFolBtn'); A.wait_for_timeout(300)
    ok('гостю список подписчиков не открывается', not A.locator('#bvSoc:visible').count())
    A.click('#bvRateBtn'); A.wait_for_timeout(700)
    tx=A.inner_text('#bvSoc')
    ok('окно рейтинга: 4,5, раскладка по звёздам, пояснение о честности', A.is_visible('#bvSoc') and '4,5' in tx and A.locator('#bvSoc .bz-rbar').count()==5 and 'только тот, кто сделал заказ' in tx, tx[:200])
    ok('отзывы: два (от клиента — последний), новые сверху, свой помечен', A.locator('#bvRevList .bz-rev').count()==2 and 'Довлет' in A.locator('#bvRevList .bz-rev').nth(0).inner_text() and 'Во второй раз лучше' in tx and 'Мерет · вы' in A.locator('#bvRevList .bz-rev').nth(1).inner_text() and 'Очень вкусный плов' in tx, tx[-300:])
    ok('окно не шире экрана', side(A)<=0); A.screenshot(path='wip/soc_rate.png'); A.click('#bvSocX'); A.wait_for_timeout(200)
    A.screenshot(path='wip/soc_guest.png')
    # ---- хозяйка
    sync(A,B); B.reload(); B.wait_for_timeout(1300); B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(500)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])") if B.evaluate("!!(window.APP_BIZ.pages)") else B.evaluate("s=>window.APP_BIZ.view(s)",shop); B.wait_for_timeout(1300)
    own=B.is_visible('#bvManage')
    ok('хозяйка на своей странице видит те же цифры', own and B.inner_text('#bvStFol')=='2' and B.inner_text('#bvStRate')=='★ 4,5', B.inner_text('#bvStats'))
    B.click('#bvFolBtn'); B.wait_for_timeout(700)
    ok('хозяйке открыт список: двое, с именами', B.is_visible('#bvSoc') and B.locator('#bvFolList .bz-frow').count()==2 and 'Мерет' in B.inner_text('#bvFolList') and 'Довлет' in B.inner_text('#bvFolList'), B.inner_text('#bvSoc')[:200])
    B.fill('#bvFolFind','довл'); B.wait_for_timeout(700)
    ok('поиск по имени', B.locator('#bvFolList .bz-frow').count()==1); B.screenshot(path='wip/soc_fol.png'); B.click('#bvSocX')
    # ---- альбом
    B.click('#bvStats [data-tab=media]'); B.wait_for_timeout(400)
    ok('альбом пуст: у хозяйки плитка «+» и подсказка', B.is_visible('#bvAlbAdd') and 'Альбом пока пуст' in B.inner_text('#bvEmpty'))
    import struct, zlib
    def png(c):
        raw=b''.join(b'\x00'+bytes(c)*64 for _ in range(64)); ch=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
        return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',64,64,8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw))+ch(b'IEND',b'')
    B.set_input_files('#bvAlbFile',[{'name':'a.png','mimeType':'image/png','buffer':png((200,60,60))},{'name':'b.png','mimeType':'image/png','buffer':png((60,160,220))}]); B.wait_for_timeout(2500)
    ok('два фото добавлены прямо со страницы: счётчик 2, плитки на месте', B.inner_text('#bvStMedia')=='2' and B.locator('#bvMedia .bz-gt:not(.add)').count()==2 and len(D(B).get('shop_media',[]))==2, B.inner_text('#bvStMedia'))
    B.screenshot(path='wip/soc_album.png')
    B.locator('#bvMedia .bz-gt:not(.add)').first.click(); B.wait_for_timeout(400)
    ok('в просмотре у хозяйки есть «Удалить»', B.is_visible('#bvZoomDel')); B.click('#bvZoomDel'); B.wait_for_timeout(200)
    ok('удаление с подтверждением', 'Точно' in B.inner_text('#bvZoomDel') and len(D(B)['shop_media'])==2); B.click('#bvZoomDel'); B.wait_for_timeout(700)
    ok('удалено: осталось одно', len(D(B)['shop_media'])==1 and B.inner_text('#bvStMedia')=='1'); B.click('#bvZoomX')
    sync(B,A); A.reload(); A.wait_for_timeout(1200); A.evaluate("s=>window.APP_BIZ.view(s)",shop); A.wait_for_timeout(1300); A.click('#bvStats [data-tab=media]'); A.wait_for_timeout(400)
    ok('гость видит альбом без «+» и без «Удалить»', A.locator('#bvMedia .bz-gt').count()==1 and not A.locator('#bvAlbAdd').count()); A.locator('#bvMedia .bz-gt').first.click(); A.wait_for_timeout(300); ok('гость: кнопки «Удалить» нет', not A.is_visible('#bvZoomDel')); A.click('#bvZoomX')
    # ---- база без файла 67
    A.evaluate("localStorage.setItem('fake.no67','1')"); A.reload(); A.wait_for_timeout(1200); A.evaluate("s=>window.APP_BIZ.view(s)",shop); A.wait_for_timeout(1300)
    ok('без файла 67 страница работает, ошибок нет', A.is_visible('#bizView') and A.inner_text('#bvStFol') in ('0','—'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
