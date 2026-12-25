from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8781','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8781/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def shops(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}').get('shops',[])
S=lambda i,n,lat,lng:{"id":i,"owner":"u3","created_at":"2026-12-06T09:00:00Z","name":n,"kind":"cafe","items":[{"t":"Плов"}],"city":"Ашхабад","area":"Мир 2","street":"","mark":"","lat":lat,"lng":lng,"mode":"place","about":"","hours":"","photo":""}
DB={"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],"people":[],"shops":[S('s1','Дальнее кафе',37.99,58.45),S('s2','Ближнее кафе',37.951,58.381),S('s3','Кафе без точки',None,None)]}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(geo=True,extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,geolocation={'latitude':37.95,'longitude':58.38} if geo else None,permissions=['geolocation'] if geo else [])
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("d=>{localStorage.setItem('fake.db',JSON.stringify(d));localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))}",DB)
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def wizard(pg):
        pg.evaluate("window.APP_BIZ.start()"); pg.click('#bizKinds .bz-group >> text="Другое"'); pg.wait_for_timeout(200); (pg.is_visible('#bizPlacesBtn') and (pg.click('#bizPlacesBtn'), pg.wait_for_timeout(300), pg.fill('#bcQ','доставка'), pg.wait_for_timeout(300), pg.locator('#bcBody .bz-cat-row').first.click(), pg.click('#bcDone'), pg.wait_for_timeout(200))); pg.fill('#bizItem','Услуга'); pg.click('#bizNext'); pg.wait_for_timeout(200)
    A=user(); wizard(A)
    ok('шаг «Где»: улица, ориентир и кнопка точки', A.is_visible('#bizStreet') and A.is_visible('#bizMark') and 'поставить точку' in A.inner_text('#bizGeo'))
    A.fill('#bizArea','мир 2'); A.fill('#bizStreet','ул. Айтакова, 12'); A.fill('#bizMark','напротив аптеки, синие ворота')
    A.click('#bizGeo'); A.wait_for_timeout(700); ok('точка ставится одним касанием', 'Точка поставлена' in A.inner_text('#bizGeo') and 'bz-geo on' in A.get_attribute('#bizGeo','class')); A.screenshot(path='shots/a_step.png')
    A.click('#bizGeo'); A.wait_for_timeout(200); ok('вторым касанием убирается', 'поставить точку' in A.inner_text('#bizGeo')); A.click('#bizGeo'); A.wait_for_timeout(700)
    A.click('#bizNext'); A.fill('#bizName','Салон «Гюль»'); A.click('#bizNext'); A.wait_for_timeout(900)
    s=[x for x in shops(A) if x['name']=='Салон «Гюль»']
    ok('адрес и точка на сервере', len(s)==1 and s[0]['area']=='Мир 2' and s[0]['street']=='ул. Айтакова, 12' and s[0]['mark'].startswith('напротив') and abs(s[0]['lat']-37.95)<1e-4 and abs(s[0]['lng']-58.38)<1e-4, str({k:s[0].get(k) for k in ['area','street','mark','lat','lng']}) if s else '')
    ok('адрес виден на странице', 'ул. Айтакова, 12' in A.inner_text('#bvAddr') and 'синие ворота' in A.inner_text('#bvAddr')); A.screenshot(path='shots/a_view.png')
    A.click('#bvEdit'); A.wait_for_timeout(300)
    ok('при правке адрес и точка на месте', A.input_value('#bizStreet')=='ул. Айтакова, 12' and 'Точка поставлена' in A.inner_text('#bizGeo'))
    A.evaluate("window.APP_NAV.back();window.APP_NAV.back()"); A.wait_for_timeout(300)
    # рядом в сообществах
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); A.evaluate("window.APP_COMM.open()"); A.wait_for_timeout(900); A.click('#cmTabs button[data-tab=cat]'); A.wait_for_timeout(200)
    A.click('.cm-tile >> nth=0'); A.click('.cm-mini >> nth=0'); A.wait_for_timeout(300)
    names=lambda: A.locator('.cm-shop strong').all_inner_texts()
    ok('до касания порядок обычный, расстояний нет', names()[:1]==['Дальнее кафе'] and A.locator('.cm-far').count()==0 and 'ближе ко мне' in A.inner_text('.cm-near'), str(names()))
    A.click('.cm-near'); A.wait_for_timeout(900)
    ok('после касания ближние первыми, без точки последним', names()==['Ближнее кафе','Дальнее кафе','Кафе без точки'], str(names()))
    far=A.locator('.cm-far').all_inner_texts(); ok('расстояния показаны', len(far)==2 and 'м от вас' in far[0] and 'км от вас' in far[1], str(far)); A.screenshot(path='shots/a_near.png')
    A.click('.cm-shop >> nth=1'); A.wait_for_timeout(400); ok('расстояние на странице дела', 'км от вас' in A.inner_text('#bvAddr'), A.inner_text('#bvAddr'))
    # отказ в доступе к месту
    N=user(geo=False); wizard(N); N.click('#bizGeo'); N.wait_for_timeout(1200)
    ok('без разрешения: понятная строка, мастер идёт дальше', 'поставить точку' in N.inner_text('#bizGeo') and ('не разрешили' in N.inner_text('#bizGeoNote') or 'Не получилось' in N.inner_text('#bizGeoNote')) and N.is_enabled('#bizNext'), N.inner_text('#bizGeoNote'))
    # база без обновления
    O=user(extra="localStorage.setItem('fake.noaddr','1')"); O.evaluate("window.APP_COMM.open()"); O.wait_for_timeout(900); O.click('#cmTabs button[data-tab=cat]'); O.wait_for_timeout(200); O.click('.cm-tile >> nth=0'); O.click('.cm-mini >> nth=0'); O.wait_for_timeout(300)
    ok('без обновления базы страницы видны', O.locator('.cm-shop').count()==3)
    O.evaluate("window.APP_NAV.back();window.APP_NAV.back();window.APP_NAV.back()"); O.wait_for_timeout(300); wizard(O); O.fill('#bizStreet','ул. Ленина, 5'); O.click('#bizNext'); O.fill('#bizName','Без адреса'); O.click('#bizNext'); O.wait_for_timeout(1200)
    ok('без обновления базы страница сохраняется без адреса', any(x['name']=='Без адреса' for x in shops(O)) and O.is_visible('#bizView'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
