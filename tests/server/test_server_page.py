from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':800,'height':1000}); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('**supabase.co/**', lambda r: r.abort())
    pg.goto('file:///home/claude/sam/server-test.html')
    print('lib:',pg.evaluate("typeof supabase.createClient"),'| server available:',pg.evaluate("APP_SERVER.available()"))
    pg.click('#go'); pg.wait_for_function("document.getElementById('go').disabled===false",timeout=30000)
    print(pg.inner_text('#sum')); print(pg.input_value('#report')[:300]); b.close()
print('errors:',errs)
