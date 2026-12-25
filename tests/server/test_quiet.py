from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8857','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8857/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def setdb(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def sync(a,b):
    for k in ('fake.db','fake.files','fake.seq'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_q'); A.wait_for_timeout(500); B=user(); sync(A,B); page(B,'Айна','ayna_q'); B.wait_for_timeout(500)
    d=D(B); aid=[x for x in d['people'] if x['handle']=='meret_q'][0]['id']; bid=[x for x in d['people'] if x['handle']=='ayna_q'][0]['id']
    for h,n in [('wife_q','Гульшат'),('bro_q','Батыр')]: d['people'].append({'id':'p-'+h,'handle':h,'name':n,'city':'Ашхабад','about':'','photo':'','tags':[],'seen_at':'2026-12-25T01:00:00.000Z','created_at':'2026-12-02T01:00:00.000Z'})
    d.setdefault('friends',[]).extend([{'who':aid,'whom':bid,'ok':True,'created_at':'2026-12-20T01:00:00.000Z'},{'who':aid,'whom':'p-wife_q','ok':True,'created_at':'2026-12-21T01:00:00.000Z'}])
    d.setdefault('follows',[]).append({'who':aid,'person':'p-bro_q','shop':None,'created_at':'2026-12-22T01:00:00.000Z'})
    setdb(A,d); setdb(B,d); A.reload(); B.reload(); A.wait_for_timeout(1500)
    A.evaluate("window.APP_CALL.rules()"); A.wait_for_timeout(900)
    ok('в «Кто может мне звонить» появились «Тихие часы» и «Семья и близкие»', A.is_visible('#crQuiet') and A.is_visible('#crFamily') and 'Выключены' in A.inner_text('#crQuiet') and 'Никого' in A.inner_text('#crFamily'), A.inner_text('#crBody')[:300])
    A.click('#crQuiet'); A.wait_for_timeout(400)
    ok('окно тихих часов: выключены, время скрыто', A.is_visible('#crQuietBox') and 'on' in A.get_attribute('#qtOff','class') and A.is_hidden('#qtFrom'))
    A.click('#qtOn'); A.wait_for_timeout(200)
    ok('«По часам»: по умолчанию с 22:00 до 8:00, понятная подпись', A.input_value('#qtFrom')=='22:00' and A.input_value('#qtTo')=='08:00' and 'с 22:00 до 8:00 следующего дня' in A.inner_text('#qtNote'), A.inner_text('#qtNote'))
    A.fill('#qtTo','22:00'); A.wait_for_timeout(200); ok('одинаковое начало и конец — сохранить нельзя', A.is_disabled('#qtSave') and 'не должны совпадать' in A.inner_text('#qtNote'))
    A.locator('#crQuietBox .cr-chip').nth(1).click(); A.wait_for_timeout(200); ok('быстрый выбор 23:00–8:00', A.input_value('#qtFrom')=='23:00' and A.input_value('#qtTo')=='08:00')
    A.screenshot(path='wip/quiet_edit.png'); A.click('#qtSave'); A.wait_for_timeout(700)
    q=D(A)['call_quiet'][aid]; ok('сохранено с часовым поясом устройства, строка обновилась', q['from']=='23:00' and q['to']=='08:00' and q['tz'] and 'с 23:00 до 8:00' in A.inner_text('#crQuiet'), q)
    A.click('#crFamily'); A.wait_for_timeout(1300)
    nm=[x.strip() for x in A.locator('#cfList .cf-row .pv-txt b').all_inner_texts()]
    ok('в списке — друзья и те, на кого подписан; чужих нет', sorted(nm)==['Айна','Батыр','Гульшат'], nm)
    A.locator('#cfList .cf-row[data-id="p-wife_q"]').click(); A.wait_for_timeout(700)
    ok('добавил жену: она наверху и отмечена', D(A)['call_family'][aid]==['p-wife_q'] and A.locator('#cfList .cf-row').first.get_attribute('data-id')=='p-wife_q' and A.locator('#cfList .cf-row').first.get_attribute('aria-checked')=='true' and 'Дозвонится всегда' in A.locator('#cfList .cf-row').first.inner_text())
    A.fill('#cfQ','бат'); A.wait_for_timeout(300); ok('поиск по имени', [x.strip() for x in A.locator('#cfList .cf-row .pv-txt b').all_inner_texts()]==['Батыр'])
    A.fill('#cfQ',''); A.wait_for_timeout(200); A.screenshot(path='wip/quiet_family.png')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    ok('«назад» возвращает к настройке, в строке — имя близкого', A.is_hidden('#callFam') and A.is_visible('#callRules') and 'Гульшат' in A.inner_text('#crFamily'))
    A.screenshot(path='wip/quiet_rules.png')
    # звонящий: тихие часы
    sync(A,B); B.evaluate("localStorage.setItem('fake.clock','23:30 5')"); B.reload(); B.wait_for_timeout(1500)
    B.evaluate("id=>window.APP_CALL.to({person:{id:id,name:'Мерет',handle:'meret_q'}},false)",aid); B.wait_for_timeout(900)
    ok('в тихие часы другу — отказ с часами и кнопкой «Написать»', B.is_visible('#callNoBox') and B.inner_text('#callNoH')=='Сейчас тихие часы' and 'с 23:00 до 8:00' in B.inner_text('#callNoP') and B.is_visible('#callNoWrite') and B.is_hidden('#call'), B.inner_text('#callNoP'))
    B.screenshot(path='wip/quiet_no.png'); B.click('#callNoOk')
    B.evaluate("localStorage.setItem('fake.clock','12:00 5')"); B.evaluate("id=>window.APP_CALL.to({person:{id:id,name:'Мерет',handle:'meret_q'}},false)",aid); B.wait_for_timeout(1200)
    ok('днём звонок идёт', B.is_hidden('#callNoBox') and B.is_visible('#call')); B.evaluate("document.getElementById('callEnd').click()"); B.wait_for_timeout(1300)
    d=D(B); d['call_family'][aid]=[bid]; setdb(B,d); B.evaluate("localStorage.setItem('fake.clock','23:30 5')")
    B.evaluate("id=>window.APP_CALL.to({person:{id:id,name:'Мерет',handle:'meret_q'}},false)",aid); B.wait_for_timeout(1200)
    ok('близкий дозванивается и в тихие часы', B.is_hidden('#callNoBox') and B.is_visible('#call')); B.evaluate("document.getElementById('callEnd').click()"); B.wait_for_timeout(1300)
    # выключение и база без файла 55
    A.click('#crQuiet'); A.wait_for_timeout(300); A.click('#qtOff'); A.click('#qtSave'); A.wait_for_timeout(700)
    ok('выключил тихие часы', aid not in D(A)['call_quiet'] and 'Выключены' in A.inner_text('#crQuiet'))
    A.evaluate("localStorage.setItem('fake.no55','1'); window.APP_CALL.rules()"); A.wait_for_timeout(900)
    ok('без файла 55 новых строк нет, остальное работает', A.locator('#crQuiet').count()==0 and A.locator('#crFamily').count()==0 and A.is_visible('#cr-near'))
    ok('ошибок нет', not errs, errs)
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
