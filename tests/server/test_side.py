from playwright.sync_api import sync_playwright
import re
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
JS="""()=>[...document.querySelectorAll('.page-body, .ch-log, .log, .page, .assistant, .app')].filter(e=>e.offsetParent!==null||e.classList.contains('app')).map(e=>{e.scrollLeft=500;const moved=e.scrollLeft;e.scrollLeft=0;return [e.id||e.className, e.scrollWidth-e.clientWidth, moved, getComputedStyle(e).overflowX]}).filter(x=>x[1]>1&&x[3]!=='hidden'&&x[3]!=='clip')"""
bad=0
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    for name,w,h in [('phone360',360,780),('phone',390,844),('tablet',756,1210)]:
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        pg=ctx.new_page(); pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(400)
        steps=[('главная',None),('своя страница',"APP_ME.open()"),('пример страницы',"APP_ME.demo()"),('настройка',"APP_ME.edit()"),('дела',"APP_DEALS.openList()"),('помощник',"document.getElementById('openAssistant').click()")]
        for label,js in steps:
            if js: pg.evaluate(js); pg.wait_for_timeout(350)
            r=pg.evaluate(JS)
            if r: bad+=1; print('BAD',name,label,r)
        # жест пальцем вбок на странице человека
        pg.evaluate("APP_ME.demo()"); pg.wait_for_timeout(300)
        pg.evaluate("document.getElementById('pfBody').scrollBy(300,0)"); x=pg.evaluate("document.getElementById('pfBody').scrollLeft")
        print(name,'сдвиг вбок после попытки:',x)
        ctx.close()
    b.close()
print('bad:',bad)
