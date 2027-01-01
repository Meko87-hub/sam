import sys
exec(open('scripts/test_websw.py',encoding='utf-8').read().split("try:\n")[0].replace('8873','8902'))
W,H=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (1535,702); SS=open('scripts/shelf_seed.js',encoding='utf-8').read()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); x=b.new_context(viewport={'width':W,'height':H}); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript')); x.route('**/__pic/**',lambda r:r.fulfill(path=P[sum(map(ord,r.request.url))%len(P)],content_type='image/jpeg'))
    A=x.new_page(); er=[]; A.on('pageerror',lambda e:er.append(str(e)[:300])); A.goto('http://127.0.0.1:8902/'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate(S2,1); print(A.evaluate(SS)); A.reload(); A.wait_for_timeout(1800)
    s=lambda n: (A.wait_for_timeout(1200),A.screenshot(path='wip/sf_%s.png'%n))
    A.click('.wb-i[data-k=new]'); A.wait_for_timeout(800); A.evaluate("()=>APP_COMM.shelf('auto')"); s('group'); A.click('.wsf-c:has-text("Продажа автомобилей")'); s('com'); A.click('.wsf-u:has-text("Легковые")'); A.wait_for_timeout(500); A.click('.wsf-chip:has-text("Toyota")'); s('shelf'); A.fill('#wsfMax','1000'); s('none'); print(er)
finally: srv.terminate()
