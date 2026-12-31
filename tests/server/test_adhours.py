from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8784','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8784/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(extra='',w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')")
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def photo(pg):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files('shots/src.jpg'); pg.wait_for_timeout(1200)
    def tap(pg,text): pg.click(f':is(#poA .po-opt, #poA .po-tr.u) >> text="{text}"'); pg.wait_for_timeout(180)
    Q=lambda pg: pg.inner_text('#poQ')
    A=user(); A.click('#fdNew'); A.wait_for_timeout(500); ok('без страницы объявление не подать', A.is_visible('#meEdit') and A.is_hidden('#post'))
    A.click('#meEditClose'); A.wait_for_timeout(200); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); page(A,'Мерет','meret')
    # ---- автомобиль: вопросы и ответы касанием ----
    A.click('#fdNew'); A.wait_for_timeout(400)
    ok('шаг 1: 22 раздела плитками, поля и микрофона нет', Q(A)=='Что вы предлагаете или ищете?' and A.locator('#poA .po-tile').count()==22 and A.locator('#poA input, #poTell').count()==0 and A.is_hidden('#poFoot') and A.is_hidden('#orb')); A.screenshot(path='shots/ad_1.png')
    names=A.locator('#poA .po-tile').all_inner_texts(); g=[n for n in names if 'доров' in n or 'едицин' in n][0]
    A.click('#poA .po-tile >> text="%s"'%g.strip()); A.wait_for_timeout(200); A.click('#poA .po-tr.c >> text="Аптеки и оптика"'); A.wait_for_timeout(200); tap(A,'Аптеки рядом')
    for _ in range(8):
        if Q(A)=='Когда работаете?': break
        if A.locator('#poA .po-opt').count(): A.locator('#poA .po-opt').first.click()
        elif A.is_visible('#poSkip'): A.click('#poSkip')
        A.wait_for_timeout(250)
    ok('в объявлении часы работы выбираются кнопками, а не текстом', Q(A)=='Когда работаете?' and A.locator('#poA .hr-pick').count()==1 and not A.locator('#poA input[type=text]').count(), Q(A))
    A.locator('#poA .hr-chip',has_text='Пн–Пт').click(); A.select_option('#poA .hr-from','08:00'); A.select_option('#poA .hr-to','20:00'); A.screenshot(path='wip/hours_ad.png'); A.click('#poSend'); A.wait_for_timeout(300)
    ok('ответ записан: Пн–Пт · 08:00–20:00', 'Часы работы: Пн–Пт · 08:00–20:00' in A.inner_text('#poSum'), A.inner_text('#poSum'))
    ok('ошибок в консоли нет', not errs if 'errs' in globals() else True)
finally:
    srv.terminate()
print('плохих:',bad)
