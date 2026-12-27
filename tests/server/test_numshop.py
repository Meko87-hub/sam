from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8891','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8891/index.html'; bad=0; errs=[]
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
    B=user(); page(B,'Айна','ayna_v'); B.wait_for_timeout(500)
    bid=[x for x in D(B)['people'] if x['handle']=='ayna_v'][0]['id']
    KEY=B.evaluate("Object.keys(localStorage).filter(function(k){try{var v=JSON.parse(localStorage.getItem(k));return v&&v.id==='%s'&&!Array.isArray(v)}catch(e){return false}})[0]"%bid)
    def setdb(d): B.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    def back(n=6):
        for _ in range(n):
            B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(120)
    def openShop():
        back(); B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(300); B.evaluate("window.APP_SETTINGS.open()"); B.wait_for_timeout(400); B.click('#stNums'); B.wait_for_timeout(800); B.click('#mnShop'); B.wait_for_timeout(900)
    openShop()
    ok('в «Моих номерах» — золотая кнопка «Витрина красивых номеров», она открывает витрину', B.is_visible('#numShop') and B.locator('.nsh-item').count()==60)
    ch=B.locator('.nsh-chip'); ok('группы с ценами: «Все» и шесть групп', ch.count()==7 and 'Особые' in ch.nth(1).inner_text() and '10 000 TMT' in ch.nth(1).inner_text(), ch.all_inner_texts())
    f=B.locator('.nsh-item').first; ok('первыми идут самые красивые: «11 111» за 10 000 TMT', f.inner_text().split('\n')[0].strip()=='11 111' and '10 000 TMT' in f.inner_text(), f.inner_text())
    bx=f.bounding_box(); ok('карточки номеров удобны пальцу и стоят в два столбца', bx['height']>=70 and bx['width']>=150 and abs(B.locator('.nsh-item').nth(1).bounding_box()['y']-bx['y'])<2, str(bx))
    ok('продажа закрыта — честная строка «скоро»', B.is_visible('#nshSoon') and 'скоро' in B.inner_text('#nshSoon').lower())
    B.screenshot(path='/home/claude/wip/shop_grid.png')
    f.click(); B.wait_for_timeout(400)
    ok('карточка номера: что получает покупатель; кнопка «Скоро» выключена', B.is_visible('#nshAsk') and B.inner_text('#nshPick').strip()=='11 111' and B.inner_text('#nshWant')=='Скоро' and B.is_disabled('#nshWant') and 'бессрочно' in B.inner_text('.nsh-why') and 'денег не принимает' in B.inner_text('.nsh-why'))
    B.screenshot(path='/home/claude/wip/shop_soon.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); ok('«назад» закрывает карточку, витрина остаётся', B.is_hidden('#nshAsk') and B.is_visible('#numShop'))
    # поиск и группы
    B.fill('#nshQ','777'); B.wait_for_timeout(900)
    tx=[x.split('\n')[0].replace(' ','') for x in B.locator('.nsh-item').all_inner_texts()]; ok('поиск по любимым цифрам', len(tx)>3 and all('777' in x for x in tx), tx[:5])
    B.fill('#nshQ','77 777'); B.wait_for_timeout(900); ok('точное совпадение — первым', B.locator('.nsh-item').first.get_attribute('data-num')=='77777')
    B.fill('#nshQ','90909090'); B.wait_for_timeout(900); ok('ничего не нашлось — понятная строка', B.locator('.nsh-item').count()==0 and 'свободных номеров нет' in B.inner_text('.nsh-none'))
    B.fill('#nshQ',''); B.wait_for_timeout(900); B.click('.nsh-chip[data-tier="n9"]'); B.wait_for_timeout(900)
    tx=[x.split('\n')[0].replace(' ','') for x in B.locator('.nsh-item').all_inner_texts()]; ok('группа «9 цифр»: только девятизначные, цена группы', len(tx)==60 and all(len(x)==9 for x in tx) and '120 TMT' in B.locator('.nsh-item').first.inner_text(), tx[:3])
    wd=B.locator('.nsh-item .nsh-plate').first.evaluate("e=>[e.scrollWidth,e.clientWidth]"); ok('длинный номер помещается в табличку', wd[0]<=wd[1]+1, str(wd))
    B.evaluate("(function(){var b=document.getElementById('nshBody');b.scrollTop=b.scrollHeight;})()"); B.wait_for_timeout(1100)
    ok('листаю вниз — подгружаются ещё', B.locator('.nsh-item').count()>60, B.locator('.nsh-item').count())
    # продажа открыта, но почты нет
    d=D(B); d['people'].append({'id':'seller','handle':'sam_nomera','name':'Номера ДайФу','city':'Ашхабад','about':'','photo':'','tags':[],'seen_at':'2026-12-25T01:00:00.000Z','created_at':'2026-12-01T01:00:00.000Z'})
    d['num_shop']['sale']=True; d['num_shop']['contact']='seller'; setdb(d); openShop()
    ok('продажа открыта: строки «скоро» нет', B.locator('#nshSoon').count()==0)
    B.fill('#nshQ','77777'); B.wait_for_timeout(900); B.locator('.nsh-item').first.click(); B.wait_for_timeout(400)
    ok('без подтверждённой почты — «Нужна почта», с объяснением', B.inner_text('#nshWant')=='Нужна почта' and B.is_disabled('#nshWant') and 'почт' in B.inner_text('#nshNote'))
    u=json.loads(B.evaluate("k=>localStorage.getItem(k)",KEY)); u['email']='ayna@mail.tm'; B.evaluate("([k,v])=>localStorage.setItem(k,v)",[KEY,json.dumps(u)])
    openShop(); B.fill('#nshQ','77777'); B.wait_for_timeout(900); B.locator('.nsh-item').first.click(); B.wait_for_timeout(400)
    ok('с почтой — кнопка «Хочу этот номер» и честное условие про 24 часа', B.inner_text('#nshWant')=='Хочу этот номер' and B.is_enabled('#nshWant') and '24 часа' in B.inner_text('#nshNote'))
    B.screenshot(path='/home/claude/wip/shop_want.png')
    B.click('#nshWant'); B.wait_for_timeout(1100)
    hd=B.locator('#nshHold'); ok('номер забронирован: наверху — бронь с номером, ценой и сроком', hd.is_visible() and '77 777' in hd.inner_text() and '10 000 TMT' in hd.inner_text() and 'До ' in hd.inner_text() and B.is_hidden('#nshAsk'), hd.inner_text() if hd.count() else '')
    ok('забронированный номер из витрины исчез', B.locator('.nsh-item[data-num="77777"]').count()==0 and [i for i in D(B)['num_shop']['items'] if i['num']=='77777'][0]['status']=='held')
    B.screenshot(path='/home/claude/wip/shop_hold.png')
    B.locator('.nsh-item').first.click(); B.wait_for_timeout(400); ok('вторую бронь взять нельзя', B.is_disabled('#nshWant') and 'уже есть бронь' in B.inner_text('#nshWant').lower()); B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200)
    B.click('#nshWrite'); B.wait_for_timeout(1500)
    ok('«Написать продавцу» открывает переписку с готовой фразой про номер', B.is_visible('#chText') and 'Номера ДайФу' in B.inner_text('#chName') and '77 777' in B.input_value('#chText'), B.input_value('#chText') if B.locator('#chText').count() else '')
    # отказ
    openShop(); B.click('#nshCancel'); B.wait_for_timeout(200); ok('отказ — со вторым нажатием', B.inner_text('#nshCancel')=='Точно отказаться?' and B.is_visible('#nshHold'))
    B.click('#nshCancel'); B.wait_for_timeout(1000); ok('отказался: брони нет, номер снова в витрине', B.locator('#nshHold').count()==0 and [i for i in D(B)['num_shop']['items'] if i['num']=='77777'][0]['status']=='free')
    # оплачено: номер в «Моих номерах»
    d=D(B); d.setdefault('owned_numbers',[]).append({'num':'77777','owner':bid,'mail':'ayna@mail.tm'}); [i for i in d['num_shop']['items'] if i['num']=='77777'][0]['status']='sold'; setdb(d)
    back(); B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(300); B.evaluate("window.APP_SETTINGS.open()"); B.wait_for_timeout(400); B.click('#stNums'); B.wait_for_timeout(900)
    ok('после оплаты номер лежит в «Моих номерах», кнопка витрины осталась', '77 777' in B.inner_text('.mn-own') and B.is_visible('#mnShop'))
    B.evaluate("localStorage.setItem('fake.no52','1')"); B.click('#mnShop'); B.wait_for_timeout(800); ok('без файла 52 витрина просит выполнить файл', 'файл «52' in B.inner_text('#nshBody'))
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('всё ok' if not bad else 'ошибок: '+str(bad))
