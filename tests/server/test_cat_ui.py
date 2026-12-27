from playwright.sync_api import sync_playwright
import re
t=open('scripts/test_wake.py',encoding='utf-8').read()
REC=re.search(r'REC="""(.*?)"""',t,re.S).group(1)
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
errs=[]; bad=0
def last(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(300)
    pg.click('.ask-text'); pg.wait_for_timeout(200)
    def say(q, kind, exp):
        global bad
        if pg.is_hidden('#assistant'):
            if pg.is_visible('#request'): pg.click('#rClose'); pg.wait_for_timeout(150)
            if pg.is_visible('#deals'): pg.click('#dClose')
            pg.click('.ask-text'); pg.wait_for_timeout(200)
        pg.fill('#q',q); pg.press('#q','Enter'); pg.wait_for_timeout(250)
        if kind=='req':
            for _ in range(4):
                m=last(pg)
                if 'Сохранить?' in m: break
                pg.fill('#q','сегодня' if 'Когда нужно' in m else ('нужна помощь специалиста' if 'опишите' in m.lower() else 'пропустить')); pg.press('#q','Enter'); pg.wait_for_timeout(250)
            got=last(pg)[:60]; ok=last(pg).startswith('Запрос готов. '+exp+':')
            pg.fill('#q','отмена'); pg.press('#q','Enter'); pg.wait_for_timeout(200)
        else:
            ok=pg.is_visible('#assistant') and exp.lower() in last(pg).lower(); got=last(pg)[:60].replace('\n',' ')
        bad+=(not ok); print('OK ' if ok else 'BAD',q,'->',got)
    say('ДайФу, мне нужен юрист составить договор','req','Юрист')
    say('хочу подстричься завтра','req','Парикмахер')
    say('парикмахер','req','Парикмахер')
    say('болит зуб','req','Стоматолог')
    say('репетитор по математике для сына','req','Репетитор по математике')
    say('как найти мастера','faq','Как найти мастера')
    say('мне одиноко','faq','Одиноч')
    say('я электрик, беру заказы','faq','вы предлагаете услугу «Электрик»')
    say('делаю ремонт стиральных машин','faq','вы предлагаете услугу')
    say('ищу работу сантехником','faq','вы предлагаете услугу «Сантехник»')
    say('продаю аккумуляторы','faq','что-то предлагаете')
    say('где купить аккумулятор для машины','faq','Поиск товаров')
    say('требуется продавец в магазин','faq','Вакансии')
    say('на кухне пахнет газом','faq','газовую службу')
    say('не хочу жить','faq','жаль')
    # разговор -> «Изменить» -> форма с подсказками; затем предложения юриста
    pg.fill('#q','нужен юрист составить договор'); pg.press('#q','Enter'); pg.wait_for_timeout(250)
    pg.fill('#q','сегодня'); pg.press('#q','Enter'); pg.wait_for_timeout(250); pg.fill('#q','пропустить'); pg.press('#q','Enter'); pg.wait_for_timeout(250)
    pg.click('#suggest button >> text=Изменить'); pg.wait_for_timeout(300)
    chips=pg.evaluate("[...document.querySelectorAll('#rCats button')].map(b=>b.textContent)"); print('   кнопки:',chips)
    pg.click('#rSend'); pg.wait_for_timeout(3100)
    info=pg.evaluate("[document.querySelector('.offer-name span').textContent, document.querySelector('.offer-price').textContent]"); print('   предложение:',info)
    ok='документы проверены' in info[0] and 'первая встреча' in info[1]; bad+=(not ok)
    pg.click('.offer >> nth=0 >> button'); pg.wait_for_timeout(200); print('   условия:',pg.locator('.terms li').count())
    pg.click('#fClose'); pg.evaluate("APP_DEALS.openRequest('')"); pg.fill('#rText','нужно починить'); pg.wait_for_timeout(100)
    pg.click('#rCats button >> nth=2'); manual=pg.evaluate("document.querySelector('#rCats .on').textContent"); pg.fill('#rText','нужно починить кран'); pg.wait_for_timeout(100)
    keep=pg.evaluate("document.querySelector('#rCats .on').textContent"); ok=manual==keep; bad+=(not ok); print('OK ' if ok else 'BAD','ручной выбор сохраняется:',manual,'->',keep)
    b.close()
print('bad:',bad,'errors:',errs)
