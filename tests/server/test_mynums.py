from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8855','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8855/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files','fake.seq'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.grant_permissions(['clipboard-read','clipboard-write'])
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle,city='Ашхабад'):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity',city); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    B=user(); page(B,'Айна','ayna_m'); B.wait_for_timeout(500)
    bid=[x for x in D(B)['people'] if x['handle']=='ayna_m'][0]['id']
    KEY=B.evaluate("Object.keys(localStorage).filter(function(k){try{var v=JSON.parse(localStorage.getItem(k));return v&&v.id==='%s'&&!Array.isArray(v)}catch(e){return false}})[0]"%bid)
    def setdb(d): B.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    def shop(i,name,at): return {'id':i,'owner':bid,'created_at':at,'name':name,'kind':'cafe','items':[],'city':'Ашхабад','area':'','mode':'place','about':'','hours':'','photo':''}
    def openNums():
        for _ in range(5):
            B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(120)
        B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(300); B.evaluate("window.APP_SETTINGS.open()"); B.wait_for_timeout(400); B.click('#stNums'); B.wait_for_timeout(900)
    openNums()
    ok('«Мои номера»: личный номер виден, именных нет — честная подсказка про витрину', B.is_visible('#myNums') and '482 7355' in B.inner_text('#mnPersonal') and B.is_visible('#mnEmpty') and 'витрине' in B.inner_text('#mnEmpty') and B.is_visible('#mnShop'), B.inner_text('#mnBody')[:200])
    B.screenshot(path='/home/claude/wip/mn_empty.png')
    # почта, две страницы дел и именной номер, записанный владельцем базы
    u=json.loads(B.evaluate("k=>localStorage.getItem(k)",KEY)); u['email']='ayna@mail.tm'; B.evaluate("([k,v])=>localStorage.setItem(k,v)",[KEY,json.dumps(u)])
    d=D(B); d.setdefault('auth',[]).append({'id':bid,'email':'ayna@mail.tm'}); d.setdefault('shops',[]).extend([shop('shop-1','Кафе «Айна»','2026-12-01T01:00:00.000Z'),shop('shop-2','Пекарня «Айна»','2026-12-02T01:00:00.000Z')])
    d['owned_numbers']=[{'num':'77888','owner':bid,'mail':'ayna@mail.tm'}]; setdb(d); B.reload(); B.wait_for_timeout(1500)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); B.wait_for_timeout(800); B.click('#bizViewClose'); B.wait_for_timeout(200)   # первая страница получила бесплатный номер
    openNums()
    own=B.locator('.mn-own'); ok('именной номер: золотая табличка, «свободен», выключатели по страницам', own.count()==1 and '77 888' in own.inner_text() and 'Свободен' in own.inner_text() and own.locator('.pv-row').count()==3 and own.locator('.pv-row[data-me]').count()==1, own.inner_text() if own.count() else B.inner_text('#mnBody'))
    ok('страницы дел: у первой рабочий номер, вторая без номера', '391 6284' in B.inner_text('.mn-row[data-shop=shop-1]') and 'Без номера' in B.inner_text('.mn-row[data-shop=shop-2]'))
    B.screenshot(path='/home/claude/wip/mn_list.png')
    own.locator('.pv-row[data-shop=shop-2]').click(); B.wait_for_timeout(400)
    ok('подтверждение: что произойдёт, кнопка «Согласен»', B.is_visible('#mnAsk') and 'Пекарня «Айна»' in B.inner_text('#mnAsk') and B.inner_text('#mnYes')=='Согласен')
    B.click('#mnYes'); B.wait_for_timeout(700)
    ok('дальше — код из письма на мою почту', B.is_visible('#mnCode') and 'ayna@mail.tm' in B.inner_text('#mnAsk') and B.is_disabled('#mnCodeOk'), B.inner_text('#mnAsk'))
    ok('без кода номер не встал', not [s for s in D(B)['shops'] if s['id']=='shop-2'][0].get('num'))
    B.screenshot(path='/home/claude/wip/mn_code.png')
    B.fill('#mnCode','000000'); B.click('#mnCodeOk'); B.wait_for_timeout(600)
    ok('неверный код: отказ, окно осталось', B.is_visible('#mnCode') and not [s for s in D(B)['shops'] if s['id']=='shop-2'][0].get('num'))
    B.fill('#mnCode','123456'); B.click('#mnCodeOk'); B.wait_for_timeout(1200)
    ok('верный код: номер стоит на странице', B.is_hidden('#mnAsk') and [s for s in D(B)['shops'] if s['id']=='shop-2'][0].get('num')=='77888' and 'Стоит на странице «Пекарня «Айна»»' in B.inner_text('.mn-own'), B.inner_text('.mn-own'))
    # общий номер на вторую страницу: код свежий, второй раз не спрашиваем
    B.locator('.mn-own .pv-row[data-shop=shop-1]').click(); B.wait_for_timeout(400)
    tx=B.inner_text('#mnAsk'); ok('вторая страница: предупреждение про общий номер и про прежний номер страницы', 'общим для страниц' in tx and 'сам выберет страницу' in tx and '391 6284' in tx and '90 дней' in tx, tx)
    B.screenshot(path='/home/claude/wip/mn_share.png')
    B.click('#mnYes'); B.wait_for_timeout(1200)
    ok('код свежий — второй раз не спрашиваем; номер общий для двух страниц', B.is_hidden('#mnAsk') and 'Общий для 2 страниц' in B.inner_text('.mn-own') and all(s.get('num')=='77888' for s in D(B)['shops']))
    for _ in range(5):
        B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(120)
    B.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); B.wait_for_timeout(900)
    pl=B.locator('#bizView .bz-hero .nm'); ok('на странице дела теперь золотая табличка именного номера', pl.is_visible() and 'gold' in pl.get_attribute('class') and pl.inner_text().strip()=='77 888', pl.inner_text())
    B.screenshot(path='/home/claude/wip/mn_page.png'); B.click('#bizViewClose'); B.wait_for_timeout(200)
    def find(q):
        B.evaluate("document.getElementById('dockPeople').click()"); B.wait_for_timeout(300); B.fill('#peQ',''); B.fill('#peQ',q); B.wait_for_timeout(1300)
    find('77888'); ok('поиск по общему номеру показывает обе страницы', B.locator('#peList .pe-shop').count()==2)
    find('101113916284'); ok('по прежнему бесплатному номеру страницу всё ещё находят', B.locator('#peList .pe-shop').count()==1 and 'Кафе «Айна»' in B.inner_text('#peList .pe-shop'))
    # снять; код устарел — спросим снова
    B.evaluate("localStorage.setItem('fake.otpAt','1')"); openNums()
    B.locator('.mn-own .pv-row[data-shop=shop-1]').click(); B.wait_for_timeout(400); ok('снятие тоже с подтверждением', 'Снять номер' in B.inner_text('#mnAsk'))
    B.click('#mnYes'); B.wait_for_timeout(600); ok('код устарел — просим новый', B.is_visible('#mnCode'))
    B.fill('#mnCode','123456'); B.click('#mnCodeOk'); B.wait_for_timeout(1200)
    s1=[s for s in D(B)['shops'] if s['id']=='shop-1'][0]; ok('сняли: бесплатный номер вернулся на свою страницу', s1.get('num')=='101113916284' and 'Стоит на странице «Пекарня' in B.inner_text('.mn-own'), s1.get('num'))
    # страницу удалили — номер остался и свободен
    d=D(B); d['shops']=[s for s in d['shops'] if s['id']!='shop-2']; setdb(d); openNums()
    ok('страницу удалили: номер остался у хозяйки и свободен', 'Свободен' in B.inner_text('.mn-own'))
    # номер ждёт после возвращения
    d=D(B); d['owned_numbers'][0]['owner']=None; setdb(d); B.evaluate("localStorage.setItem('fake.otpAt','1')"); openNums()
    ok('номер ждёт хозяйку: кнопка «Вернуть номер»', 'Ждёт вас' in B.inner_text('.mn-own') and B.locator('.mn-own .mn-btn').count()==1)
    B.screenshot(path='/home/claude/wip/mn_wait.png')
    B.click('.mn-own .mn-btn'); B.wait_for_timeout(300); B.click('#mnYes'); B.wait_for_timeout(600); B.fill('#mnCode','123456'); B.click('#mnCodeOk'); B.wait_for_timeout(1200)
    ok('после кода номер снова её', D(B)['owned_numbers'][0]['owner']==bid and 'Свободен' in B.inner_text('.mn-own'))
    # именной номер на личной странице
    me_row=lambda: B.locator('.mn-own .pv-row[data-me]')
    base=[x for x in D(B)['people'] if x['id']==bid][0]['num']
    ok('личная страница: номер свободен — выключатель доступен', me_row().is_enabled() and 'Сделать этот номер своим личным' in me_row().inner_text(), me_row().inner_text())
    me_row().click(); B.wait_for_timeout(400); tx=B.inner_text('#mnAsk')
    ok('подтверждение: прежний номер будут находить 90 дней', 'личным номером' in tx and '90 дней' in tx and B.inner_text('#mnYes')=='Согласен', tx)
    B.click('#mnYes'); B.wait_for_timeout(700)
    if B.is_visible('#mnCode'): B.fill('#mnCode','123456'); B.click('#mnCodeOk')
    B.wait_for_timeout(1300); pp=[x for x in D(B)['people'] if x['id']==bid][0]
    ok('номер встал на личную страницу, обычный ждёт', pp['num']=='77888' and pp.get('freeNum')==base and 'Стоит на вашей личной странице' in B.inner_text('.mn-own') and me_row().get_attribute('aria-checked')=='true', B.inner_text('.mn-own'))
    ok('пока номер на личной — на страницы дел его не поставить', B.locator('.mn-own .pv-row[data-shop]').first.is_disabled() and 'Сначала снимите номер с личной страницы' in B.inner_text('.mn-own'))
    B.screenshot(path='/home/claude/wip/mn_me.png')
    me_row().click(); B.wait_for_timeout(400); ok('снятие: подтверждение и обычный номер в тексте', 'с личной страницы' in B.inner_text('#mnAsk') and base[-4:] in B.inner_text('#mnAsk'), B.inner_text('#mnAsk'))
    B.click('#mnYes'); B.wait_for_timeout(700)
    if B.is_visible('#mnCode'): B.fill('#mnCode','123456'); B.click('#mnCodeOk')
    B.wait_for_timeout(1300); pp=[x for x in D(B)['people'] if x['id']==bid][0]
    ok('сняли: обычный номер вернулся, именной свободен', pp['num']==base and 'Свободен' in B.inner_text('.mn-own'))
    B.evaluate("localStorage.setItem('fake.no53','1')"); openNums(); ok('без файла 53 выключателя личной страницы нет, остальное работает', me_row().count()==0 and B.locator('.mn-own').count()==1, (me_row().count(), B.locator('.mn-own .pv-row[data-shop]').count(), B.inner_text('#mnBody')[:300]))
    B.evaluate("localStorage.removeItem('fake.no53')")
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); ok('«назад» закрывает раздел', B.is_hidden('#myNums'))
    B.evaluate("localStorage.setItem('fake.no50','1')"); openNums(); ok('без файла 50 раздел просит выполнить файл', 'файл «50' in B.inner_text('#mnBody'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('всё ok' if not bad else 'ошибок: '+str(bad))
