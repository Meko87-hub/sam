from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('scripts/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8832','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8832/'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':1000,'height':900})
    ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    op=ctx.new_page(); op.on('pageerror',lambda e:errs.append(str(e))); op.goto(U+'operator.html'); op.wait_for_timeout(300)
    op.evaluate("localStorage.setItem('fake.db',JSON.stringify({topups:[{id:1,person:'u1',amount:50,method:'cash',status:'wait',created_at:new Date().toISOString()},{id:2,person:'u1',amount:20,method:'bank',status:'wait',created_at:new Date().toISOString()}],wallets:{u2:7},wallet_tx:[],boost_orders:[],profiles:[{id:'op',role:'operator'}]}))")
    op.fill('#email','op@test'); op.fill('#pass','pw'); op.click('#enter'); op.wait_for_timeout(500)
    op.click('[data-f=money]'); op.wait_for_timeout(700)
    t=op.inner_text('#list'); ok('видны 2 пополнения и сумма в кошельках', 'ждут подтверждения: 2' in t and 'Всего денег в кошельках людей: 7' in t and '+50 TMT · наличными' in t, t[:200])
    btn=op.locator('.card.new .bar button').first; btn.click(); op.wait_for_timeout(100); ok('просит подтвердить', 'Точно получены' in btn.inner_text()); btn.click(); op.wait_for_timeout(900)
    d=json.loads(op.evaluate("localStorage.getItem('fake.db')"))
    ok('зачислено 50 в кошелёк u1', d['wallets'].get('u1')==50 and d['topups'][0]['status']=='paid' and 'Зачислено' in op.inner_text('#msg'))
    ok('осталась одна заявка', 'ждут подтверждения: 1' in op.inner_text('#list')); op.screenshot(path='shots/wallet_operator.png')
    ok('ошибок нет', not errs, errs[:2])
finally:
    srv.terminate()
print('ошибок:', bad)
