from playwright.sync_api import sync_playwright
import re
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCKT=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1)
DESK=MOCKT % "[mk('Microsoft Svetlana Online (Natural) - Russian (Russia)','svetlana',false),mk('Microsoft Dmitry Online (Natural) - Russian (Russia)','dmitry',false)]"
ANDR=MOCKT % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
errs=[]; bad=0
def last(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
def overflow(pg):
    return pg.evaluate("""(()=>{const out=[];for(const e of document.querySelectorAll('.top,.hero,.hero *,.dock,.dock *,.assistant:not([hidden]) *,.page:not([hidden]) *,.sheet:not([hidden]) *')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(e.closest('.a-log,.page-body,.sheet-card,.a-suggest'))continue;if(r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1)out.push((e.id||e.className||e.tagName)+':'+Math.round(r.right)+'x'+Math.round(r.bottom));}return out.slice(0,6)})()""")
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    for name,w,h,mock in [('phone',390,844,ANDR),('lapS',1280,640,DESK),('tabL2',1080,700,ANDR),('small',360,640,ANDR),('tabletP',756,1210,ANDR),('tabletL',1210,756,ANDR),('desk',1366,768,DESK)]:
        pg=b.new_page(viewport={'width':w,'height':h}); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
        pg.add_init_script(mock); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(300)
        pg.screenshot(path=f'shots/f_{name}_home.png'); o1=overflow(pg)
        appw=pg.evaluate("document.getElementById('app').getBoundingClientRect().width")
        # 1 касание: микрофон на первом экране -> сразу слушает -> задача -> готовый запрос
        pg.evaluate("()=>{window.__next={text:'У меня течёт кран на кухне, нужно завтра',hold:150}}")
        pg.evaluate("document.getElementById('dockMic').click()"); pg.wait_for_timeout(60); lis=pg.evaluate("document.getElementById('micBtn').classList.contains('listening')")
        pg.wait_for_timeout(450); pg.evaluate("()=>{window.__next={text:''}}"); pg.wait_for_timeout(900)
        for _ in range(3):
            m=pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
            if 'Сохранить?' in m: break
            pg.fill('#q','сегодня' if 'Когда нужно' in m else 'пропустить'); pg.press('#q','Enter'); pg.wait_for_timeout(300)
        pg.click('#suggest button >> text=Изменить'); pg.wait_for_timeout(300)
        ok = pg.is_visible('#request') and not pg.is_visible('#voiceSheet')
        cat=pg.evaluate("(document.querySelector('#rCats .on')||{}).textContent"); wh=pg.evaluate("(document.querySelector('#rWhen .on')||{}).textContent")
        txt=pg.input_value('#rText') if ok else ''
        pg.screenshot(path=f'shots/f_{name}_request.png'); o2=overflow(pg)
        can=ok and not pg.is_disabled('#rSend')
        if can: pg.click('#rSend'); pg.wait_for_timeout(300); pg.click('#fClose'); pg.wait_for_timeout(300)
        cards=pg.locator('.d-card').count(); o3=overflow(pg)
        good = ok and lis and cat=='Сантехник' and wh=='Завтра' and cards==1 and not(o1 or o2 or o3) and abs(appw-w)<1
        bad += (not good)
        print('OK ' if good else 'BAD',name,'appw',appw,'listening',lis,'request',ok,cat,wh,repr(txt[:30]),'cards',cards,o1,o2,o3)
        # помощник: вопросы не превращаются в запрос; настройки и звук в одном окне
        pg.click('#dClose'); pg.click('.ask-text'); pg.wait_for_timeout(250)
        for q,exp in [('как найти мастера','Как найти мастера'),('мне одиноко','Одиноч'),('сколько стоит приложение','бесплатн')]:
            pg.fill('#q',q); pg.press('#q','Enter'); pg.wait_for_timeout(200)
            g = (exp.lower() in last(pg).lower()) and pg.is_visible('#assistant'); bad+=(not g); print('   ','ok ' if g else 'BAD',q,'->',last(pg)[:40].replace('\n',' '))
        pg.screenshot(path=f'shots/f_{name}_sam.png'); o4=overflow(pg)
        pg.click('#voiceBtn'); pg.wait_for_timeout(250); pg.screenshot(path=f'shots/f_{name}_sheet.png'); o5=overflow(pg)
        pg.click('#soundBtn'); s1=pg.get_attribute('#soundBtn','aria-pressed'); pg.click('#soundBtn'); pg.click('#vsDone'); pg.wait_for_timeout(200)
        g = s1=='false' and not pg.is_visible('#voiceSheet') and not(o4 or o5); bad+=(not g); print('   ','ok ' if g else 'BAD','sheet/sound',s1,o4,o5)
        pg.close()
    b.close()
print('bad:',bad,'errors:',errs)
