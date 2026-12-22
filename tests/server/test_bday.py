from playwright.sync_api import sync_playwright
import subprocess, time, json, datetime
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8814','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8814/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def bd(pg,uid): return (json.loads(pg.evaluate("localStorage.getItem('fake.db')")).get('bdays') or {}).get(uid)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=412,h=915):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(600); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    def register(pg,mail):
        pg.evaluate("APP_AUTH.open({join:true})"); pg.wait_for_timeout(300); pg.fill('#auEmail',mail); pg.check('#auTerms'); pg.click('#auGo'); pg.wait_for_timeout(400)
        pg.fill('#auOtp','123456'); pg.wait_for_timeout(600); pg.fill('#auPNew','Mekan2026'); pg.wait_for_timeout(80); pg.click('#auPGo'); pg.wait_for_timeout(500)
        pg.evaluate("APP_AUTH.close()"); pg.wait_for_timeout(200)
    A=user(); register(A,'mekan@test.tm'); uid=A.evaluate("APP_SERVER.myId()")
    A.evaluate("APP_ME.edit()"); A.wait_for_timeout(600)
    ok('на странице есть блок «День рождения»', A.is_visible('#meBdayBox') and A.is_visible('#meBdayD') and A.is_visible('#meBdayM') and A.is_visible('#meBdayY'))
    ok('31 день и 12 месяцев словами', A.locator('#meBdayD option').count()==32 and A.locator('#meBdayM option').count()==13 and A.locator('#meBdayM option').nth(3).inner_text()=='марта')
    ok('по умолчанию «видят друзья» включено', A.get_attribute('#meBdayShow','aria-checked')=='true')
    A.select_option('#meBdayD','1'); A.wait_for_timeout(900)
    ok('только день: просит месяц, не сохраняет', 'день и месяц' in A.inner_text('#meBdayNote') and bd(A,uid) is None)
    A.select_option('#meBdayM','3'); A.wait_for_timeout(1100)
    ok('день и месяц без года сохраняются', bd(A,uid)=={'d':1,'m':3,'y':None,'show':True} and '1 марта' in A.inner_text('#meBdayNote'), str(bd(A,uid))+' | '+A.inner_text('#meBdayNote'))
    A.select_option('#meBdayD','31'); A.select_option('#meBdayM','2'); A.wait_for_timeout(1000)
    ok('31 февраля: предупреждение, прежняя дата на месте', 'нет такого дня' in A.inner_text('#meBdayNote') and bd(A,uid)['d']==1)
    A.select_option('#meBdayD','29'); A.wait_for_timeout(1100)
    ok('29 февраля без года можно', bd(A,uid)=={'d':29,'m':2,'y':None,'show':True}, str(bd(A,uid)))
    A.fill('#meBdayY','1987'); A.wait_for_timeout(1000)
    ok('29 февраля 1987 года не бывает', 'нет такого дня' in A.inner_text('#meBdayNote') and bd(A,uid)['y'] is None)
    A.select_option('#meBdayD','1'); A.select_option('#meBdayM','3'); A.wait_for_timeout(1100)
    ok('с годом сохраняется', bd(A,uid)=={'d':1,'m':3,'y':1987,'show':True}, str(bd(A,uid)))
    A.fill('#meBdayY','a1b9'); ok('в год попадают только цифры', A.input_value('#meBdayY')=='19')
    young=str(datetime.date.today().year-10); A.fill('#meBdayY',young); A.wait_for_timeout(1100)
    ok('моложе 18: понятный отказ, год не сохранён', '18' in A.inner_text('#meBdayNote') and bd(A,uid)['y']==1987, A.inner_text('#meBdayNote'))
    A.fill('#meBdayY','1987'); A.wait_for_timeout(300); A.click('#meBdayShow'); A.wait_for_timeout(1100)
    ok('выключатель скрывает день', bd(A,uid)['show'] is False and A.get_attribute('#meBdayShow','aria-checked')=='false' and 'скрыт' in A.inner_text('#meBdayNote'), A.inner_text('#meBdayNote'))
    A.reload(); A.wait_for_timeout(700); A.evaluate("APP_ME.edit()"); A.wait_for_timeout(700)
    ok('после перезапуска поля заполнены с сервера', A.input_value('#meBdayD')=='1' and A.input_value('#meBdayM')=='3' and A.input_value('#meBdayY')=='1987' and A.get_attribute('#meBdayShow','aria-checked')=='false')
    ok('в памяти устройства дня рождения нет', '1987' not in A.evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.indexOf('fake.')!==0).map(k=>localStorage.getItem(k)))"))
    A.select_option('#meBdayD',''); A.select_option('#meBdayM',''); A.fill('#meBdayY',''); A.wait_for_timeout(1000)
    ok('очистил поля — день убран', bd(A,uid) is None and 'убран' in A.inner_text('#meBdayNote'))
    A.locator('#meBdayBox').scroll_into_view_if_needed(); A.select_option('#meBdayD','14'); A.select_option('#meBdayM','7'); A.wait_for_timeout(1100); A.screenshot(path='/home/claude/wip/bday_field.png')
    # база ещё не обновлена
    N=user(); N.evaluate("localStorage.setItem('fake.no42','1')"); register(N,'old@test.tm'); N.evaluate("APP_ME.edit()"); N.wait_for_timeout(700)
    N.select_option('#meBdayD','5'); N.select_option('#meBdayM','5'); N.wait_for_timeout(1100)
    ok('файл 42 не выполнен: спокойная подсказка, ошибок нет', 'обновления базы' in N.inner_text('#meBdayNote'), N.inner_text('#meBdayNote'))
    # планшет
    T=user(800,1280); register(T,'tab@test.tm'); T.evaluate("APP_ME.edit()"); T.wait_for_timeout(700); T.locator('#meBdayBox').scroll_into_view_if_needed()
    bx=[T.locator(s).bounding_box() for s in ('#meBdayD','#meBdayM','#meBdayY')]
    ok('планшет: три поля в ряд и на экране', all(x and x['x']>=0 and x['x']+x['width']<=800 for x in bx) and abs(bx[0]['y']-bx[2]['y'])<2 and bx[0]['x']<bx[1]['x']<bx[2]['x'], str(bx))
    ok('поля высотой не меньше 48', all(x['height']>=48 for x in bx))
    ok('ошибок на странице нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
