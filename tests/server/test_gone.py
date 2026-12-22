from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8811','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8811/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(600)
    old=pg.evaluate("APP_SERVER.myId()")
    ok('есть запись на устройстве', bool(old), str(old))
    pg.evaluate("id=>localStorage.setItem('fake.gone',id)",old)
    r=pg.evaluate("APP_SERVER.authStart('email','new@test.tm').then(r=>({ok:1,mode:r.mode}),e=>({ok:0,m:e.message}))")
    ok('код отправился после удаления записи', r.get('ok')==1 and r.get('mode')=='link', json.dumps(r,ensure_ascii=False))
    new=pg.evaluate("APP_SERVER.myId()")
    ok('заведена новая запись', bool(new) and new!=old, f'{old} -> {new}')
    v=pg.evaluate("APP_SERVER.authVerify('email','new@test.tm','123456','link').then(r=>({ok:1}),e=>({ok:0,m:e.message}))")
    ok('код принят', v.get('ok')==1, json.dumps(v,ensure_ascii=False))
    ok('запись зарегистрирована', pg.evaluate("APP_SERVER.registered()") is True)
    # запись на месте: второй раз не выходим
    r2=pg.evaluate("APP_SERVER.authStart('email','two@test.tm').then(r=>({ok:1,mode:r.mode}),e=>({ok:0,m:e.message}))")
    ok('живая запись не сбрасывается', pg.evaluate("APP_SERVER.myId()")==new and r2.get('ok')==1, json.dumps(r2,ensure_ascii=False))
    # запуск с удалённой записью: приложение само выходит и открывается заново
    cur=pg.evaluate("APP_SERVER.myId()"); pg.evaluate("id=>localStorage.setItem('fake.gone',id)",cur); pg.evaluate("sessionStorage.removeItem('sam.gone')")
    pg.reload(); pg.wait_for_timeout(1800)
    after=pg.evaluate("APP_SERVER.myId()")
    ok('при запуске удалённая запись заменена новой', bool(after) and after!=cur, f'{cur} -> {after}')
    ok('новая запись гостевая', pg.evaluate("APP_SERVER.registered()") is False)
    pg.reload(); pg.wait_for_timeout(1200)
    ok('дальше запись не меняется', pg.evaluate("APP_SERVER.myId()")==after)
    ok('ошибок на странице нет', not errs, str(errs[:2]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
