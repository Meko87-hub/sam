from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8836','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8836/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')"); 
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    A=user(extra="localStorage.setItem('auth.test','true');localStorage.setItem('fake.sms','off');localStorage.setItem('fake.needreg','1');"); A.wait_for_timeout(700)
    (A.is_visible('#auNew') and A.click('#auNew')); (A.is_visible('#auPhone') or A.click('#auTabs [data-m=phone]')); A.fill('#auPhone','65123456'); A.check('#auTerms'); A.click('#auGo'); A.wait_for_timeout(700)
    A.click('#auRegion .au-chip >> text=Марыйский велаят'); A.wait_for_timeout(150); A.click('#auCity .au-chip >> text=Мары'); A.wait_for_timeout(150); A.click('#auDone'); A.wait_for_timeout(900)
    if A.is_visible('#auPermSkip'): A.click('#auPermSkip'); A.wait_for_timeout(400)
    A.evaluate("window.APP_ME && window.APP_ME.edit && 0"); page(A,'Мерет','meret')
    uid=A.evaluate("Object.keys(JSON.parse(localStorage.getItem('fake.db')).accounts)[0]")
    A.evaluate("window.APP_FEED.go('me')"); A.wait_for_timeout(500); A.click('#pfSettings'); A.wait_for_timeout(500)
    ok('в настройках есть «Удалить учётную запись»', A.is_visible('#stDelete'))
    A.click('#stDelete'); A.wait_for_timeout(200)
    ok('окно удаления: что удалится, галочка, кнопка выключена', A.is_visible('#delAsk') and 'навсегда' in A.inner_text('#delAsk') and A.is_disabled('#delYes')); A.screenshot(path='shots/del_ask.png')
    A.evaluate("window.APP_NAV.back()"); ok('назад закрывает окно, настройки остаются', A.is_hidden('#delAsk') and A.is_visible('#settings'))
    # деньги в кошельке
    A.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('fake.db'));d.wallets={};d.wallets['%s']=15;localStorage.setItem('fake.db',JSON.stringify(d))})()" % uid)
    A.click('#stDelete'); A.check('#delSure'); A.click('#delYes'); A.wait_for_timeout(600)
    ok('с деньгами — не удаляет и объясняет', 'В кошельке 15' in A.inner_text('#delNote') and A.is_visible('#delAsk'), A.inner_text('#delNote'))
    A.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('fake.db'));d.wallets={};localStorage.setItem('fake.db',JSON.stringify(d))})()")
    A.click('#delYes'); A.wait_for_timeout(1800)
    d=D(A); ok('на сервере всё удалено', uid not in d.get('accounts',{}) and not any(p.get('id')==uid for p in d.get('people',[])) and any(x['id']==uid for x in d.get('deleted_accounts',[])))
    ok('после удаления — экран входа и прощальная подсказка', A.is_visible('#auth') and 'удалена' in A.inner_text('#toast'), A.inner_text('#toast'))
    ok('на устройстве личного не осталось', A.evaluate("localStorage.getItem('me.profile')") is None and A.evaluate("localStorage.getItem('terms.ver')") is None)
    ok('ошибок нет', not errs, errs[:3])
finally:
    srv.terminate()
print('ошибок:', bad)
