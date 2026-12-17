from playwright.sync_api import sync_playwright
import re
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1)
V="[mk('Microsoft Irina - Russian (Russia)','irina',true),mk('Microsoft Svetlana Online (Natural) - Russian (Russia)','svetlana',false),mk('Microsoft Dmitry Online (Natural) - Russian (Russia)','dmitry',false)]"
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script(MOCK % V); pg.goto('file:///home/claude/app/index.html')
    pg.evaluate("document.getElementById('openAssistant').click()"); pg.wait_for_timeout(200); pg.click('.vs-kind .pick >> nth=0'); pg.click('#vsDone'); pg.wait_for_timeout(200)
    print('F on:',pg.get_attribute('#vsF','aria-pressed'))
    pg.click('#vsM'); pg.wait_for_timeout(100); print('M on:',pg.get_attribute('#vsM','aria-pressed'), pg.evaluate('window.__spoken.slice(-1)[0].v'))
    pg.fill('#q','сколько стоит'); pg.press('#q','Enter'); pg.wait_for_timeout(150); print(pg.evaluate('window.__spoken.slice(-1)[0].v'))
    pg.click('#vsF'); pg.wait_for_timeout(100); print('F again:',pg.evaluate('window.__spoken.slice(-1)[0].v'), pg.evaluate("localStorage.getItem('sam.voice')"))
    pg.screenshot(path='shots/switch.png')
    pg2=b.new_page(viewport={'width':360,'height':640}); pg2.add_init_script(MOCK % V); pg2.goto('file:///home/claude/app/index.html'); pg2.evaluate("document.getElementById('openAssistant').click()"); pg2.click('#vsDone'); pg2.wait_for_timeout(200); pg2.screenshot(path='shots/switch_small.png')
    b.close()
print(errs)
