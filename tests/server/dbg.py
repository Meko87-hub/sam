from playwright.sync_api import sync_playwright
import re
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('Microsoft Svetlana Online (Natural) - Russian (Russia)','svetlana',false)]"
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.add_init_script(MOCK); pg.goto('file:///home/claude/app/index.html')
    pg.click('#openAssistant'); pg.click('#vsDone'); pg.wait_for_timeout(200)
    m="(()=>{const a=document.getElementById('app'),s=document.getElementById('assistant');const r=s.getBoundingClientRect();return [a.scrollLeft,a.scrollTop,a.scrollWidth,a.scrollHeight,r.x,r.y,r.width,r.height, scrollX, scrollY]})()"
    print(pg.evaluate(m))
    for q in ['как найти мастера','мне одиноко','сколько стоит','кто видит мой номер','не могу уснуть']:
        pg.fill('#q',q); pg.press('#q','Enter'); pg.wait_for_timeout(250); print(q, pg.evaluate(m))
    pg.screenshot(path='shots/dbg.png'); b.close()
