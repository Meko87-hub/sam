from playwright.sync_api import sync_playwright
import re, subprocess, time, json
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
FAKE=open('scripts/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8766','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8766/'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844}); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    app=ctx.new_page(); op=ctx.new_page()
    for pg in (app,op): pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    app.add_init_script(MOCK); app.add_init_script(REC); app.goto(U+'index.html'); app.wait_for_timeout(300)
    def typ(t): app.fill('#q',t); app.press('#q','Enter'); app.wait_for_timeout(350)
    app.evaluate("document.getElementById('openAssistant').click()"); app.wait_for_timeout(200); typ('течёт кран на кухне завтра в районе Центр')
    app.click('#suggest button >> text=Добавить фото'); app.wait_for_timeout(300)
    app.set_input_files('#rFile',['/tmp/kran.jpg','/tmp/kran.jpg']); app.wait_for_timeout(900)
    ok('два фото в форме', app.locator('#rPhotos img').count()==2)
    app.evaluate("localStorage.setItem('fake.offline','1')"); app.click('#rSend'); app.wait_for_timeout(600)
    ok('без связи фото ждут', app.evaluate("localStorage.getItem('fake.files')") is None)
    app.evaluate("localStorage.removeItem('fake.offline')"); app.wait_for_timeout(9000)
    files=json.loads(app.evaluate("localStorage.getItem('fake.files')") or '{}'); d=json.loads(app.evaluate("localStorage.getItem('fake.db')"))
    r=d['requests'][0]; uid=r['user_id']
    ok('фото на сервере', len(files)==2 and all(k.startswith('request-photos:'+uid+'/'+r['id']+'/') and v[1]=='image/jpeg' and v[0]<400000 for k,v in files.items()), str(files)[:160])
    ok('список фото в запросе', r['photos']==[uid+'/'+r['id']+'/1.jpg', uid+'/'+r['id']+'/2.jpg'])
    loc=json.loads(app.evaluate("localStorage.getItem('deals.requests')"))[0]; ok('отмечено как отправленное', loc.get('photosSent') is True)
    op.goto(U+'operator.html'); op.fill('#email','op@test'); op.fill('#pass','pw'); op.click('#enter'); op.wait_for_timeout(600)
    ok('оператор видит фото', op.locator('.card .photos img').count()==2); op.screenshot(path='shots/op_photos.png')
    app.evaluate('APP_DEALS.openList()'); app.wait_for_timeout(300); app.click('.d-del'); app.click('.d-del'); app.wait_for_timeout(600)
    ok('удаление запроса удаляет фото', app.evaluate("localStorage.getItem('fake.files')")=='{}' and len(json.loads(app.evaluate("localStorage.getItem('fake.db')"))['requests'])==0)
    b.close()
finally: srv.terminate()
print('bad:',bad,'errors:',errs)
