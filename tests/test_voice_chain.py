from playwright.sync_api import sync_playwright
import re
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/test_wake.py',encoding='utf-8').read(),re.S).group(1)
REC=REC.replace("var n=window.__next;","var n=(window.__queue&&window.__queue.length)?{text:window.__queue.shift()}:window.__next; window.__next={text:''};")
def last(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.add_init_script(MOCK); pg.add_init_script(REC); pg.on('pageerror',lambda e:print('ERR',e)); pg.on('console',lambda m:print('CON',m.text) if m.type=='error' else None); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(300)
    pg.evaluate("()=>{window.__queue=['нужен парикмахер завтра в 16:00 в районе Мир 2 с хорошим рейтингом','да','нужен ещё сантехник сегодня в районе Центр','да','нет спасибо']}")
    pg.click('#dockMic')
    seen=[]
    for i in range(40):
        pg.wait_for_timeout(400); m=last(pg)[:70]
        if not seen or seen[-1]!=m: seen.append(m)
        if i<8: print(i, pg.evaluate("[window.__queue.length, document.getElementById('micBtn').classList.contains('listening'), document.getElementById('aStatus').textContent, [...document.querySelectorAll('#log .msg.user')].map(e=>e.textContent).join('/')]"))
    for m in seen: print(' >',m)
    pg.on('pageerror',lambda e:print('ERR',e))
    print('запросов:',pg.evaluate("JSON.parse(localStorage.getItem('deals.requests')).map(r=>r.cat+' '+r.when+' '+r.time+' '+r.place+' '+r.status).join(' | ')"))
    print('toast:',pg.is_visible('#toast'),pg.inner_text('#toast'))
    pg.screenshot(path='shots/free_end.png')
    b.close()
