from playwright.sync_api import sync_playwright
import re
t=open('scripts/test_wake.py',encoding='utf-8').read()
REC=re.search(r'REC="""(.*?)"""',t,re.S).group(1)
REC=REC.replace("var n=window.__next;","var n=(window.__queue&&window.__queue.length)?{text:window.__queue.shift()}:window.__next; window.__next={text:''};")
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
errs=[]; bad=0
def last(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
def chk(name,cond,info=''):
    global bad; bad+=(not cond); print('OK ' if cond else 'BAD',name,'|',info)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    ctx=b.new_context(viewport={'width':390,'height':844},geolocation={'latitude':37.95,'longitude':58.38},permissions=['geolocation'])
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(300)
    def typ(q):
        if pg.is_hidden('#assistant'):
            for sel in ['#fClose','#rClose','#dClose']:
                if pg.is_visible(sel): pg.click(sel); pg.wait_for_timeout(150)
            pg.click('.ask-text'); pg.wait_for_timeout(200)
        pg.fill('#q',q); pg.press('#q','Enter'); pg.wait_for_timeout(250)
    opts=lambda: pg.evaluate("[...document.querySelectorAll('#suggest button')].map(b=>b.textContent)")
    # 1. всё сказано одной фразой: один вопрос (где) и подтверждение
    typ('DaiFu, у меня течёт кран на кухне, нужно завтра'); chk('спрашивает только место','районе' in last(pg),last(pg)[:50]); print('   ',opts())
    typ('Парахат 7'); chk('подтверждение', 'Сантехник' in last(pg) and 'Завтра, Парахат 7' in last(pg) and 'Сохранить?' in last(pg), last(pg)); print('   ',opts()); pg.screenshot(path='shots/dlg_confirm.png')
    typ('да'); pg.wait_for_timeout(300); chk('сохранён без формы', pg.is_hidden('#request') and 'Нужно что-нибудь ещё?' in last(pg), last(pg)[:60]); typ('нет, спасибо'); pg.wait_for_timeout(300); chk('ответ на «нет»', last(pg).startswith('Хорошо. Скажу'), last(pg)[:40]); pg.wait_for_timeout(4200); chk('сообщение о предложениях', pg.is_visible('#toast.tap') and 'Есть предложения' in pg.inner_text('#toast')); pg.click('#toast'); pg.wait_for_timeout(300); chk('по нажатию открылись предложения', pg.is_visible('#flow') and pg.locator('.offer').count()==3)
    pg.wait_for_timeout(2900); chk('три предложения', pg.locator('.offer').count()==3, pg.inner_text('.offer-price >> nth=0').replace('\n',' '))
    # 2. только профессия: что, когда, где
    typ('парикмахер'); chk('спрашивает что сделать','опишите' in last(pg).lower(),last(pg)[:60])
    typ('стрижка и борода'); chk('спрашивает когда','сегодня, завтра' in last(pg),last(pg)[:50])
    typ('ээ не знаю'); chk('переспрашивает один раз','одно из трёх' in last(pg))
    pg.click('#suggest button >> text=Завтра'); pg.wait_for_timeout(250); chk('спрашивает где','районе' in last(pg))
    pg.click('#suggest button >> text=Определить место'); pg.wait_for_timeout(900); chk('место по кнопке','место определено' in last(pg) and 'Парикмахер: стрижка и борода' in last(pg), last(pg))
    pg.click('#suggest button >> text=Добавить фото'); pg.wait_for_timeout(300)
    chk('форма с готовыми полями', pg.is_visible('#request') and pg.input_value('#rText')=='стрижка и борода' and pg.evaluate("document.querySelector('#rCats .on').textContent")=='Парикмахер' and pg.evaluate("document.querySelector('#rWhen .on').textContent")=='Завтра' and pg.inner_text('#rGeo')=='Место определено')
    # 3. отмена и адрес в самой фразе
    typ('нужен электрик, искрит розетка, сегодня, на улице Гёроглы'); chk('всё понял сам, сразу подтверждение','Сохранить?' in last(pg) and 'Гёроглы' in last(pg), last(pg))
    typ('отмена'); chk('отмена','отменён' in last(pg)); chk('после отмены обычные подсказки', len(opts())==6)
    typ('как найти мастера'); chk('вопросы работают как раньше','Как найти мастера' in last(pg))
    # 4. голосом: после вопроса DaiFu сам слушает ответ
    pg.click('#closeAssistant'); pg.evaluate("()=>{window.__queue=['У меня не морозит холодильник','сегодня','пропустить','да сохранить']}"); pg.evaluate("document.getElementById('dockMic').click()"); pg.wait_for_timeout(500)
    chk('голос: спрашивает когда','сегодня, завтра' in last(pg),last(pg)[:40])
    pg.wait_for_timeout(1600); chk('голос: сам услышал ответ','районе' in last(pg),last(pg)[:40])
    pg.wait_for_timeout(1600); chk('голос: подтверждение','Сохранить?' in last(pg),last(pg))
    for _ in range(12):
        if 'что-нибудь ещё' in last(pg): break
        pg.wait_for_timeout(500)
    chk('голос: сохранён, спрашивает про ещё', 'Нужно что-нибудь ещё?' in last(pg) and pg.is_hidden('#flow'), last(pg)[:50])
    pg.wait_for_timeout(1500); chk('голос: слушает ответ сам', pg.evaluate("document.getElementById('micBtn').classList.contains('listening')") or pg.evaluate("(window.__starts||0)")>4)
    pg.wait_for_timeout(3600); pg.click('#toast'); pg.wait_for_timeout(300); chk('цена диагностики', 'диагностика' in pg.inner_text('.offer-price >> nth=0'), pg.inner_text('.offer-price >> nth=0').replace('\n',' '))
    # 5. другая страна: валюта меняется без правки ядра
    pg.evaluate("APP_REGION.set('ru')"); pg.click('#fClose'); pg.evaluate("APP_DEALS.openRequest('')"); pg.fill('#rText','течёт кран'); pg.click('#rSend'); pg.wait_for_timeout(3000)
    chk('рубли', '₽' in pg.inner_text('.offer-price >> nth=0'), pg.inner_text('.offer-price >> nth=0').replace('\n',' ')); pg.click('.offer >> nth=0 >> button'); pg.wait_for_timeout(200); print('   ',pg.inner_text('.terms li >> nth=1').replace('\n',' ')[:60])
    ctx.close(); b.close()
print('bad:',bad,'errors:',errs)
