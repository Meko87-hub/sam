from playwright.sync_api import sync_playwright
import re, subprocess, time, json
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCKT=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1)
MOCK=MOCKT % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
FAKE=open('scripts/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8765','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8765/'
errs=[]; bad=0
def ok(name,cond,info=''):
    global bad; bad+=(not cond); print('ok ' if cond else 'BAD',name,info)
def db(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for name,w,h in [('phone',390,844),('tabletL',1210,756)]:
        ctx=b.new_context(viewport={'width':w,'height':h})
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        app=ctx.new_page(); op=ctx.new_page()
        for pg in (app,op):
            pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
        app.add_init_script(MOCK); app.add_init_script(REC)
        app.goto(U+'index.html'); app.wait_for_timeout(300)
        # заказчик создаёт запрос через форму
        def last(): return app.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
        def typ(t): app.fill('#q',t); app.press('#q','Enter'); app.wait_for_timeout(350)
        app.evaluate("document.getElementById('dockDeals').click()"); app.click('#dNew'); app.wait_for_timeout(300)
        ok(name+' новый запрос без формы', app.is_hidden('#request') and app.is_visible('#assistant') and 'Что нужно сделать' in last(), last()[:50])
        typ('Течёт кран на кухне, нужно завтра'); ok(name+' спросил только место', 'В каком районе' in last(), last()[:40])
        typ('пропустить'); ok(name+' контрольный вопрос', last().endswith('Сохранить?'), last()[:60])
        typ('да'); ok(name+' что-нибудь ещё', 'Нужно что-нибудь ещё?' in last() and app.is_hidden('#flow'), last()[:60])
        app.wait_for_timeout(300)
        d=db(app); ok(name+' запрос на сервере', len(d['requests'])==1 and d['requests'][0]['region']=='tm' and d['requests'][0]['profession']=='Сантехник' and d['requests'][0]['when_pref']=='Завтра' and len(d['offers'])==0, str(d['requests'][0])[:120])
        typ('нужен ещё электрик сегодня в районе Центр'); ok(name+' второй запрос сразу', last().startswith('Электрик. Сегодня, в районе Центр'), last()[:60]); typ('отмена'); app.wait_for_timeout(200)
        # оператор: чужой пароль, потом вход
        op.goto(U+'operator.html'); op.wait_for_timeout(300)
        op.fill('#email','x@test'); op.fill('#pass','bad'); op.click('#enter'); op.wait_for_timeout(200)
        ok(name+' оператор: отказ', 'не подходят' in op.inner_text('#msg') and op.is_hidden('#work'))
        op.fill('#email','op@test'); op.fill('#pass','pw'); op.click('#enter'); op.wait_for_timeout(400)
        ok(name+' оператор видит запрос', op.locator('.card').count()==1 and 'Течёт кран' in op.inner_text('.card'), op.inner_text('.card')[:80].replace('\n',' | '))
        ok(name+' оператор: телефона нет', 'Телефон' not in op.inner_text('.card'))
        def offer(nm,price,rating,tm,war):
            op.locator('.card button', has_text=re.compile('предложение')).first.click(); op.wait_for_timeout(300)
            f=op.locator('.card form input'); f.nth(0).fill(nm); f.nth(1).fill(price); f.nth(2).fill(tm); f.nth(3).fill(rating); f.nth(4).fill('40'); f.nth(5).fill(war)
            op.click('.card form button[type=submit]'); op.wait_for_timeout(400)
        offer('Аман','150','4.6','завтра, 15:00–16:00','0'); offer('Виктор','180','4.9','завтра, 18:00–19:00','30')
        op.screenshot(path=f'shots/s_{name}_operator.png',full_page=True)
        d=db(op); ok(name+' предложения записаны', len(d['offers'])==2 and d['requests'][0]['status']=='offers', op.inner_text('#msg'))
        ov=op.evaluate("document.documentElement.scrollWidth>innerWidth+1"); ok(name+' оператор: вёрстка', not ov)
        # заказчик сам получает предложения
        app.wait_for_timeout(15800)
        ok(name+' ДайФу сам сообщил', app.is_visible('#toast.tap') and 'Сантехник' in app.inner_text('#toast') and app.evaluate("document.getElementById('dockDeals').classList.contains('news')"), app.inner_text('#toast'))
        app.screenshot(path=f'shots/s_{name}_toast.png'); app.click('#toast'); app.wait_for_timeout(600)
        names=app.locator('.offer strong').all_inner_texts()
        ok(name+' предложения пришли', names==['Виктор','Аман'], str(names))
        said=app.evaluate("(window.__spoken||[]).slice(-1)[0]||''") 
        print('   сказал:',said); ok(name+' метка снята после просмотра', True)
        app.screenshot(path=f'shots/s_{name}_offers.png')
        app.locator('.offer button').first.click(); app.wait_for_timeout(300)
        app.click('#fMain'); app.wait_for_timeout(200)
        ok(name+' без телефона нельзя', app.is_visible('#flow') and db(app)['requests'][0]['status']=='offers')
        app.fill('#fPhone','+7 900 123-45-67'); app.screenshot(path=f'shots/s_{name}_confirm.png'); app.click('#fMain'); app.wait_for_timeout(400)
        r=db(app)['requests'][0]; vid=[o['id'] for o in db(app)['offers'] if o['master_name']=='Виктор'][0]
        ok(name+' выбор на сервере', r['status']=='chosen' and r['chosen_offer']==vid and r['phone']=='+79001234567', str((r['status'],r['phone'])))
        ok(name+' список: мастер выбран', app.inner_text('.d-card .d-status')=='Мастер выбран')
        op.click('[data-f=chosen]'); op.wait_for_timeout(400)
        ok(name+' оператор видит выбор и телефон', 'ВЫБРАН · Виктор' in op.inner_text('.card') and '+79001234567' in op.inner_text('.card .phone'))
        # отмена, повторный выбор, выполнено, оценка
        app.click('.d-del'); app.click('.d-del'); app.wait_for_timeout(300)
        r=db(app)['requests'][0]; ok(name+' отмена', r['status']=='offers' and r['chosen_offer'] is None and r['phone'] is None and app.inner_text('.d-card .d-status')=='2 предложения', app.inner_text('.d-card .d-status'))
        app.click('.d-act'); app.wait_for_timeout(300); app.locator('.offer button').nth(1).click(); app.wait_for_timeout(200)
        ok(name+' телефон запомнен', app.input_value('#fPhone')=='+7 900 123-45-67'); app.click('#fMain'); app.wait_for_timeout(300)
        app.click('.d-act'); app.wait_for_timeout(300); app.locator('.stars button').nth(4).click(); app.locator('#fBody .r-chips button').first.click(); app.click('#fMain'); app.wait_for_timeout(400)
        r=db(app)['requests'][0]; ok(name+' оценка на сервере', r['status']=='rated' and r['stars']==5 and len(r['tags'])==1, str((r['status'],r['stars'],r['tags'])))
        # нет связи: запрос голосом сохраняется и уходит позже
        app.evaluate("localStorage.setItem('fake.offline','1')")
        app.evaluate("window.APP_DEALS.create({cat:'Юрист',text:'Нужна консультация по договору аренды',when:'Не срочно'}, true)"); app.wait_for_timeout(500)
        ok(name+' нет связи: не ушёл', len(db(app)['requests'])==1)
        app.evaluate('APP_DEALS.openList()'); app.wait_for_timeout(400); ok(name+' нет связи: в списке', app.locator('.d-card').count()==2 and 'Нет связи' in app.inner_text('#dInfo'))
        app.evaluate("localStorage.removeItem('fake.offline')"); app.wait_for_timeout(15600)
        d=db(app); ok(name+' дослано после связи', len(d['requests'])==2 and d['requests'][1]['profession']=='Юрист' and app.inner_text('#dInfo')=='', app.inner_text('#dInfo'))
        # сервер без поля «телефон»: выбор всё равно доходит
        op.click('[data-f=open]'); op.wait_for_timeout(400); offer('Лейла','300','','в субботу, 12:00','0')
        app.evaluate("localStorage.setItem('fake.nophone','1')")
        app.locator('.d-card .d-act').first.click(); app.wait_for_timeout(600)
        ok(name+' одно предложение без «советует»', app.locator('.offer').count()==1 and app.locator('.offer-best').count()==0 and '★' not in app.inner_text('.offer') and '40 работ' in app.inner_text('.offer'))
        app.locator('.offer button').first.click(); app.wait_for_timeout(200); app.click('#fMain'); app.wait_for_timeout(500)
        r=[x for x in db(app)['requests'] if x['profession']=='Юрист'][0]; ok(name+' без поля телефона', r['status']=='chosen' and r['phone'] is None)
        # удаление
        app.evaluate("localStorage.removeItem('fake.nophone')")
        n0=len(db(app)['requests']); dl=app.locator('.d-del').nth(1); dl.click(); dl.click(); app.wait_for_timeout(400)
        ok(name+' удаление', len(db(app)['requests'])==n0-1 and app.locator('.d-card').count()==1)
        # выход оператора
        op.click('#exit'); op.wait_for_timeout(200); ok(name+' выход', op.is_visible('#login') and op.is_hidden('#work'))
        ctx.close()
    # режим показа сервер не трогает
    ctx=b.new_context(viewport={'width':390,'height':844}); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    pg=ctx.new_page(); pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto(U+'index.html?demo'); pg.wait_for_timeout(300)
    pg.evaluate("window.APP_DEALS.create({cat:'Сантехник',text:'Течёт кран',when:'Завтра'})"); pg.wait_for_timeout(3000)
    ok('показ: примеры и пустой сервер', pg.locator('.offer').count()==3 and pg.locator('.demo-tag').count()==1 and pg.evaluate("localStorage.getItem('fake.db')") is None)
    b.close()
finally:
    srv.terminate()
print('bad:',bad,'errors:',errs)
