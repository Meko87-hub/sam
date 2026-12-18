from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8804','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8804/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def setD(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)", json.dumps(d))
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(url=U, extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')"+(';'+extra if extra else '')); pg.reload(); pg.wait_for_timeout(1500); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def tap(pg,t): pg.click(f'#poA .po-opt >> text="{t}"'); pg.wait_for_timeout(160)
    # магазин
    A=user(); page(A,'Салон Айна','aynasalon')
    uid=A.evaluate("JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.indexOf('fake.user')===0)||'fake.user')||'{}').id")
    d=D(A); me=[x for x in d['people'] if x['handle']=='aynasalon'][0]['id']; d.setdefault('shops',[]).append({'id':'s1','owner':me,'name':'Салон «Айна»','kind':'barber','city':'Ашхабад','created_at':'2026-12-01T00:00:00Z'}); setD(A,d); A.reload(); A.wait_for_timeout(2500)
    A.click('#fdNew'); A.wait_for_timeout(400)
    ok('у владельца дела первая плитка «Акция или скидка»', A.locator('#poA .po-tile').first.inner_text().startswith('Акция или скидка'))
    A.click('#poA .po-promo'); A.wait_for_timeout(200); ok('вопрос «Что по акции?»', A.inner_text('#poQ')=='Что по акции?')
    A.fill('#poIn','Мужская стрижка') if A.locator('#poIn').count() else A.locator('#poA input').fill('Мужская стрижка'); A.click('#poSend'); A.wait_for_timeout(200)
    A.locator('#poA input').fill('300'); A.click('#poSend'); A.wait_for_timeout(200)
    A.locator('#poA input').fill('320'); A.wait_for_timeout(100); ok('цена по акции выше обычной — предупреждение', 'ниже обычной' in A.inner_text('.po-calc')); A.click('#poSend'); A.wait_for_timeout(200); ok('и дальше не пускает', A.inner_text('#poQ')=='Цена по акции?')
    A.locator('#poA input').fill('240'); A.wait_for_timeout(100); ok('подсказка: −20% и экономия 60', '−20%' in A.inner_text('.po-calc') and '60' in A.inner_text('.po-calc')); A.screenshot(path='shots/promo_price.png'); A.click('#poSend'); A.wait_for_timeout(200)
    tap(A,'7 дней'); tap(A,'20'); tap(A,'10%')
    rv=A.inner_text('.po-review'); ok('итог акции: заголовок и −20%', 'Мужская стрижка' in rv and '−20%' in rv, rv[:120])
    A.click('#poSend'); A.wait_for_timeout(1800)
    d=D(A); ok('акция в базе: цены, срок, купоны, за друга', len(d.get('promos',[]))==1 and d['promos'][0]['old_price']==300 and d['promos'][0]['new_price']==240 and d['promos'][0]['max_coupons']==20 and d['promos'][0]['friend_pct']==10)
    ok('после публикации открыта вкладка «Акции»', A.locator('#fdTabs .on').inner_text()=='Акции' and A.locator('.fd-post').count()==1)
    A.wait_for_timeout(800); ok('своя акция: без кнопки купона, с подсказкой', 'Это ваша акция' in A.inner_text('.fd-post') and A.locator('.fd-badge').inner_text()=='−20%')
    # друг C и покупатель B
    C=user(); sync(A,C); C.reload(); C.wait_for_timeout(1200); page(C,'Сельби','selbi'); sync(C,A)
    B=user(U+'?ref=selbi&p=x'); sync(C,B); B.reload(); B.wait_for_timeout(1200); page(B,'Мерет','meret'); B.evaluate("window.APP_FEED.fresh('promo')"); B.wait_for_timeout(1600)
    box=B.locator('.fd-promo-box'); ok('покупатель видит якорь цены, остаток и кнопку', '300' in box.inner_text() and '240' in box.inner_text() and 'Осталось 20 из 20' in box.inner_text() and 'Взять купон' in box.inner_text(), box.inner_text()[:160])
    B.screenshot(path='shots/promo_card.png')
    B.click('.fd-promo-box .fd-btn'); B.wait_for_timeout(900)
    d=D(B); k=[x for x in d['coupons'] if not x['reward']][0]; sel=[x for x in d['people'] if x['handle']=='selbi'][0]['id']
    ok('купон выдан по ссылке Сельби', k['ref']==sel and len(k['code'])==6)
    ok('на карточке код и «взяли 1»', 'Ваш купон: '+k['code'] in B.inner_text('.fd-promo-box') and 'взяли 1' in B.inner_text('.fd-promo-box'))
    B.evaluate("window.APP_FEED.coupons()"); B.wait_for_timeout(800); ok('«Мои купоны»: код, копилка 0', k['code'] in B.inner_text('#fdPopBody') and 'Вы сэкономили' in B.inner_text('#fdPopBody')); B.screenshot(path='shots/promo_mine.png'); B.click('#fdPopClose')
    # магазин гасит
    sync(B,A); A.reload(); A.wait_for_timeout(2200); A.evaluate("window.APP_FEED.go('me')"); A.wait_for_timeout(500)
    ok('в «Я» у владельца есть «Погасить купон»', A.locator('#pfActions [data-act=redeem]').count()==1 and A.locator('#pfActions [data-act=coupons]').count()==1)
    A.click('#pfActions [data-act=redeem]'); A.wait_for_timeout(300); A.fill('#cpCode','ZZZZZZ'); A.click('#fdPopBody button[type=submit]'); A.wait_for_timeout(600); ok('чужой код — понятная ошибка', 'нет' in A.inner_text('.cp-res').lower())
    A.fill('#cpCode',k['code'].lower()); A.click('#fdPopBody button[type=submit]'); A.wait_for_timeout(700); ok('купон погашен, скидка 60', 'погашен' in A.inner_text('.cp-res') and '60' in A.inner_text('.cp-res'), A.inner_text('.cp-res')); A.screenshot(path='shots/promo_redeem.png')
    A.fill('#cpCode',k['code']); A.click('#fdPopBody button[type=submit]'); A.wait_for_timeout(600); ok('повторно не гасится', 'уже использован' in A.inner_text('.cp-res'))
    d=D(A); rw=[x for x in d['coupons'] if x['reward']]; ok('Сельби получила −10% за друга', len(rw)==1 and rw[0]['who']==sel and rw[0]['pct']==10)
    sync(A,B); B.reload(); B.wait_for_timeout(1500); B.evaluate("window.APP_FEED.coupons()"); B.wait_for_timeout(800); ok('копилка покупателя: 60', 'Вы сэкономили с СЭМом' in B.inner_text('#fdPopBody') and '60 TMT' in B.inner_text('#fdPopBody'), B.inner_text('#fdPopBody')[:120])
    B.click('#fdPopClose')
    # продвижение
    A.click('#fdPopClose'); A.evaluate("window.APP_FEED.go('feed')"); A.wait_for_timeout(500)
    A.locator('.fd-post').first.locator('[aria-label="Поднять"]').click(); A.wait_for_timeout(700)
    ok('продвижение: три услуги с ценами', A.locator('.bo-row').count()==3 and '5 TMT' in A.inner_text('#fdPopBody')); A.screenshot(path='shots/promo_boost.png')
    A.click('.bo-row >> nth=1'); A.wait_for_timeout(700); ok('заявка принята, ждёт оплаты', 'Заявка:' in A.inner_text('#fdPopBody') and D(A)['boost_orders'][0]['status']=='wait')
    A.click('#fdPopClose'); A.evaluate("window.APP_SAM && 0"); A.evaluate("window.supabase && 0")
    A.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('fake.db'));const o=d.boost_orders[0];o.status='paid';o.paid_at=new Date().toISOString();o.until=new Date(Date.now()+7*864e5).toISOString();localStorage.setItem('fake.db',JSON.stringify(d))})()")
    A.reload(); A.wait_for_timeout(2500); ok('после оплаты оператором — золотая рамка', A.locator('.fd-post.fd-color').count()==1)
    N=user(extra="localStorage.setItem('fake.nopromo','1')"); sync(A,N); N.reload(); N.wait_for_timeout(2200)
    ok('без 15-promo.txt: нет кнопки «Поднять», лента работает', N.locator('.fd-tt [aria-label="Поднять"]:visible').count()==0)
    ok('вбок не ползёт', B.evaluate("document.documentElement.scrollWidth-innerWidth")==0)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally: srv.terminate()
print('ошибок:',bad)
