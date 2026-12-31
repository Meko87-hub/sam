from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8783','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8783/index.html'; bad=0; errs=[]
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
    def photo(pg):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files('shots/src.jpg'); pg.wait_for_timeout(1200)
    A=user(); page(A,'Мерет','meret')
    A.click('#fdNew'); A.wait_for_timeout(400); A.click('#poA .po-more-b >> text="Просто фото из жизни города"'); A.wait_for_timeout(300)
    photo(A); A.fill('#poText','Закат'); A.click('#poSend'); A.wait_for_timeout(1600)
    # кошелёк в «Я»
    A.evaluate("window.APP_FEED.go('me')"); A.wait_for_timeout(500)
    ok('в «Я» есть «Кошелёк» первой кнопкой', A.locator('#pfActions [data-act=wallet]').count()==1)
    A.click('#pfActions [data-act=wallet]'); A.wait_for_timeout(700)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» закрывает шторку кошелька', A.is_hidden('#fdPop')); A.click('#pfActions [data-act=wallet]'); A.wait_for_timeout(700)
    ok('пустой кошелёк: 0 TMT, операций нет', A.inner_text('#wlBalance').startswith('0') and 'Операций пока нет' in A.inner_text('#fdPopBody')); A.screenshot(path='shots/wallet_empty.png')
    A.click('#wlAdd'); A.wait_for_timeout(300)
    ok('пополнение: суммы 20/50/100/200, выбрано 50, способы', A.locator('.wl-amounts .po-opt').count()==4 and A.locator('.wl-amounts .po-opt.on').inner_text()=='50 TMT' and 'Наличными' in A.inner_text('#fdPopBody'))
    A.fill('#wlAmount','2'); A.click('#wlSend'); A.wait_for_timeout(300); ok('слишком мало — подсказка', 'от 5' in A.inner_text('.cp-res'))
    A.click('.wl-amounts .po-opt >> text="20 TMT"'); A.click('.po-opt >> text="Переводом"'); A.screenshot(path='shots/wallet_topup.png'); A.click('#wlSend'); A.wait_for_timeout(800)
    d=D(A); ok('заявка 20 TMT переводом', 'отправлена' in A.inner_text('#fdPopBody') and d['topups'][0]['amount']==20 and d['topups'][0]['method']=='bank')
    A.click('.wl-main >> text="К кошельку"'); A.wait_for_timeout(700)
    ok('ждёт оператора, баланс ещё 0', 'ждёт оператора' in A.inner_text('#fdPopBody') and A.inner_text('#wlBalance').startswith('0'))
    # оператор зачисляет (в фейке — прямой вызов)
    A.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('fake.db'));const t=d.topups[0];t.status='paid';d.wallets={};d.wallets[t.person]=20;d.wallet_tx=[{id:1,person:t.person,amount:20,kind:'topup',note:'Пополнение переводом',balance_after:20,created_at:new Date().toISOString()}];localStorage.setItem('fake.db',JSON.stringify(d))})()"); A.wait_for_timeout(300)
    A.evaluate("window.APP_FEED.wallet()"); A.wait_for_timeout(700)
    ok('после подтверждения: 20 TMT и запись в истории', A.inner_text('#wlBalance').startswith('20') and '+20' in A.inner_text('.wl-tx') and 'ждёт' not in A.inner_text('#fdPopBody')); A.screenshot(path='shots/wallet_full.png')
    # продвижение из кошелька
    A.evaluate("document.getElementById('fdPop').hidden=true"); A.evaluate("window.APP_FEED.fresh('all')"); A.wait_for_timeout(1500)
    A.locator('.fd-post').first.locator('[aria-label="Поднять"]').click(); A.wait_for_timeout(700)
    A.click('.bo-row >> nth=0'); A.wait_for_timeout(1000)
    ok('после заявки: оплатить из кошелька 5 TMT', A.is_visible('#wlPayBoost') and '5 TMT' in A.inner_text('#wlPayBoost') and 'На счету 20' in A.inner_text('#fdPopBody')); A.screenshot(path='shots/wallet_boost.png')
    A.click('#wlPayBoost'); A.wait_for_timeout(1000)
    d=D(A); o=d['boost_orders'][0]
    ok('оплачено из кошелька, включено, осталось 15', o['status']=='paid' and o['paid_by']=='wallet' and 'Готово' in A.inner_text('#fdPopBody') and '15 TMT' in A.inner_text('#fdPopBody'), A.inner_text('#fdPopBody'))
    # не хватает денег
    A.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('fake.db'));for(const k in d.wallets)d.wallets[k]=1;localStorage.setItem('fake.db',JSON.stringify(d))})()")
    A.evaluate("document.getElementById('fdPop').hidden=true"); A.wait_for_timeout(200)
    A.locator('.fd-post').first.locator('[aria-label="Поднять"]').click(); A.wait_for_timeout(700); A.click('.bo-row >> nth=1'); A.wait_for_timeout(1000)
    ok('не хватает: сколько и «Пополнить кошелёк»', 'не хватает 2 TMT' in A.inner_text('#fdPopBody') and A.locator('.wl-main >> text="Пополнить кошелёк"').count()==1, A.inner_text('#fdPopBody'))
    A.click('.wl-main >> text="Пополнить кошелёк"'); A.wait_for_timeout(300); ok('пополнение открыто с суммой 20', A.locator('.wl-amounts .po-opt.on').inner_text()=='20 TMT')
    # без базы 20
    N=user(extra="localStorage.setItem('fake.nowallet','1')"); N.evaluate("window.APP_FEED.wallet()"); N.wait_for_timeout(700)
    ok('без 20-wallet.txt: понятное сообщение', 'после обновления базы' in N.inner_text('#fdPopBody'))
    ok('ошибок на странице нет', not errs, errs[:3])
finally:
    srv.terminate()
print('ошибок:', bad)
