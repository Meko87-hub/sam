from playwright.sync_api import sync_playwright
import re
t=open('scripts/test_wake.py',encoding='utf-8').read()
REC=re.search(r'REC="""(.*?)"""',t,re.S).group(1)
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
errs=[]; bad=0
def ov(pg): return pg.evaluate("""(()=>{const out=[];for(const e of document.querySelectorAll('.page:not([hidden]) *')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.right>innerWidth+1||r.left<-1||(!e.closest('.page-body')&&r.bottom>innerHeight+1))out.push((e.id||e.className||e.tagName)+':'+Math.round(r.right));if(e.children.length==0&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')out.push('clip:'+(e.className||e.tagName)+':'+e.textContent.slice(0,20));}return out.slice(0,6)})()""")
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    for name,w,h in [('phone',390,844),('small',360,640),('tablet',756,1210)]:
        pg=b.new_page(viewport={'width':w,'height':h}); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
        pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(300)
        o=[]
        pg.evaluate("()=>{window.__next={text:'Сломалась стиральная машина, не сливает воду' }}") if name=='small' else pg.evaluate("()=>{window.__next={text:'У меня течёт кран на кухне, нужно завтра'}}")
        pg.evaluate("document.getElementById('dockMic').click()"); pg.wait_for_timeout(450); pg.evaluate("()=>{window.__next={text:''}}"); pg.wait_for_timeout(900)
        for _ in range(3):
            m=pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
            if 'Сохранить?' in m: break
            pg.fill('#q','сегодня' if 'Когда нужно' in m else 'пропустить'); pg.press('#q','Enter'); pg.wait_for_timeout(300)
        pg.click('#suggest button >> text=Изменить'); pg.wait_for_timeout(300)
        assert pg.is_visible('#request'), name
        pg.click('#rSend'); pg.wait_for_timeout(400); s1=pg.inner_text('#fTitle'); pg.screenshot(path=f'shots/p_{name}_search.png'); o+=ov(pg)
        pg.wait_for_timeout(3000); n=pg.locator('.offer').count(); pg.screenshot(path=f'shots/p_{name}_offers.png'); o+=ov(pg)
        spoken=pg.evaluate("window.__spoken.map(x=>x.t).join(' ')")
        pg.click('.offer >> nth=0 >> button'); pg.wait_for_timeout(300); pg.screenshot(path=f'shots/p_{name}_confirm.png'); o+=ov(pg); terms=pg.locator('.terms li').count()
        pg.click('#fMain'); pg.wait_for_timeout(300); st=pg.inner_text('.d-status'); pg.screenshot(path=f'shots/p_{name}_chosen.png'); o+=ov(pg)
        pg.click('.d-act'); pg.wait_for_timeout(300); dis=pg.is_disabled('#fMain'); pg.click('.stars button >> nth=4'); pg.click('#fBody .r-chips button >> nth=0'); pg.wait_for_timeout(200); pg.screenshot(path=f'shots/p_{name}_rate.png'); o+=ov(pg)
        pg.click('#fMain'); pg.wait_for_timeout(300); st2=pg.inner_text('.d-status'); card=pg.inner_text('.d-card'); o+=ov(pg)
        pg.reload(); pg.evaluate("document.getElementById('dockDeals').click()"); pg.wait_for_timeout(300); st3=pg.inner_text('.d-status')
        good = s1=='Ищем мастеров' and n==3 and terms==6 and st=='Мастер выбран' and dis and st2=='Завершён' and st3=='Завершён' and '★★★★★' in card and not o
        bad+=(not good); print('OK ' if good else 'BAD',name,s1,n,terms,st,dis,st2,st3,o)
        if name=='phone': print('  ДайФу сказал:',spoken[-150:])
        # отмена выбранного заказа
        pg.evaluate("APP_DEALS.openRequest('')"); pg.fill('#rText','Собрать шкаф в спальне'); pg.click('#rSend'); pg.wait_for_timeout(3200); pg.click('.offer >> nth=2 >> button'); pg.click('#fMain'); pg.wait_for_timeout(300)
        pg.click('.d-card >> nth=0 >> .d-del'); pg.click('.d-card >> nth=0 >> .d-del'); pg.wait_for_timeout(200)
        g2 = pg.inner_text('.d-card >> nth=0 >> .d-status')=='3 предложения' and 'отмен' in pg.inner_text('#dInfo').lower(); bad+=(not g2); print('   отмена:', 'ok' if g2 else 'BAD', pg.inner_text('#dInfo')[:50])
        pg.close()
    b.close()
print('bad:',bad,'errors:',errs)
