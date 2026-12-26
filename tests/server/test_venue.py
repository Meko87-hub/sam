from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8793','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8793/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
def fdb(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w,h,name,handle):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'%s',name:'%s',city:'Ашхабад',photo:'',tags:[],synced:''}))"%(handle,name)); pg.reload(); pg.wait_for_timeout(700); return pg
    A=user(390,844,'Меко','meko_dad')
    A.evaluate("window.APP_BIZ.start()"); A.wait_for_timeout(300)
    ok('новая анкета: блока «О заведении» нет, пока вид не выбран', A.is_hidden('#bzVenue'))
    A.fill('#bizFind','программист'); A.wait_for_timeout(200); A.click('#bizKinds .bz-kind-b >> nth=0'); A.wait_for_timeout(300)
    ok('программист: блока нет, шаги 1–5', A.is_hidden('#bzVenue') and A.inner_text('#bzWhere h3 > i')=='4')
    A.evaluate("window.APP_BIZ.start()"); A.wait_for_timeout(300)
    A.fill('#bizFind','ресторан'); A.wait_for_timeout(200); A.click('#bizKinds .bz-kind-b >> nth=0'); A.wait_for_timeout(400)
    ok('ресторан: появился шаг 4 «О заведении», следующий стал пятым', A.is_visible('#bzVenue') and A.inner_text('#bzVenue h3 > i')=='4' and 'О заведении' in A.inner_text('#bzVenue h3') and A.inner_text('#bzWhere h3 > i')=='5' and A.inner_text('#bzMedia h3 > i')=='6', A.inner_text('#bzVenue h3'))
    ok('в блоке: места, банкет, четыре набора кнопок, уровень цен, цена банкета', A.is_visible('#vnSeats') and A.is_visible('#vnBanq') and A.locator('#vnSet_events .vn-chip').count()==11 and A.locator('#vnSet_feats .vn-chip').count()==10 and A.locator('#vnSet_cuisine .vn-chip').count()==11 and A.locator('#vnSet_extra .vn-chip').count()==5 and A.locator('#vnChk .vn-chip').count()==3 and A.is_visible('#vnBprice'))
    if A.is_visible('#bizPlacesBtn'):
        A.click('#bizPlacesBtn'); A.wait_for_timeout(300); A.fill('#bcQ','национальная кух'); A.wait_for_timeout(300); A.locator('#bcBody .bz-cat-row').first.click(); A.click('#bcDone'); A.wait_for_timeout(200)
    A.fill('#bizName','Ресторан Алтын Асыр'); A.fill('#bizItem','Банкет'); A.fill('#bizPrice','150'); A.click('#bizAdd'); A.wait_for_timeout(200)
    A.click('#bizNext'); A.wait_for_timeout(400)
    ok('без числа мест не публикуется: блок подсвечен, подсказка', A.is_hidden('#bizView') and 'need' in A.get_attribute('#bzVenue','class') and 'посадочных мест' in A.inner_text('#bizInfo'), A.inner_text('#bizInfo'))
    A.fill('#vnSeats','120x'); A.fill('#vnBanq','200')
    ok('в числах только цифры; подсветка снята', A.input_value('#vnSeats')=='120' and 'need' not in A.get_attribute('#bzVenue','class'))
    for c in ('wedding','birthday','memorial','sadaka','whole'): A.click('#vnSet_events .vn-chip[data-c=%s]'%c)
    for c in ('parking','prayer','cabins'): A.click('#vnSet_feats .vn-chip[data-c=%s]'%c)
    A.click('#vnSet_cuisine .vn-chip[data-c=turkmen]'); A.click('#vnSet_cuisine .vn-chip[data-c=grill]'); A.click('#vnSet_extra .vn-chip[data-c=halal]'); A.click('#vnChk .vn-chip[data-c="2"]'); A.fill('#vnBprice','150'); A.wait_for_timeout(200)
    A.click('#vnSet_events .vn-chip[data-c=birthday]'); A.wait_for_timeout(150)
    ok('кнопки отмечаются и снимаются касанием', A.locator('#vnSet_events .vn-chip.on').count()==4 and A.locator('#vnChk .vn-chip.on').count()==1)
    A.evaluate("document.getElementById('bzVenue').scrollIntoView()"); A.wait_for_timeout(300); A.screenshot(path='wip/venue_form.png'); ok('анкета не шире экрана', side(A)==0)
    for _ in range(4):
        if A.is_visible('#bizView'): break
        A.click('#bizNext'); A.wait_for_timeout(700)
    sid=A.evaluate("window.APP_BIZ.pages()[0].id"); v=fdb(A).get('shop_venue',{}).get(sid)
    ok('страница создана, сведения записаны', A.is_visible('#bizView') and v and v['seats']==120 and v['banquet']==200 and sorted(v['events'])==['memorial','sadaka','wedding','whole'] and v['chk']==2 and v['bprice']==150 and 'halal' in v['extra'], json.dumps(v,ensure_ascii=False) if v else A.inner_text('#bizInfo'))
    A.wait_for_timeout(600)
    ok('на странице карточка: места, банкет, цена, уровень и значки', A.is_visible('#bvVenue') and '120' in A.inner_text('#bvVenue') and 'до 200' in A.inner_text('#bvVenue') and 'от 150 ман.' in A.inner_text('#bvVenue') and 'Средние цены' in A.inner_text('#bvVenue') and 'Свадьба' in A.inner_text('#bvVenue') and 'Садака' in A.inner_text('#bvVenue') and 'Намазхана' in A.inner_text('#bvVenue') and 'Халяль' in A.inner_text('#bvVenue') and 'День рождения' not in A.inner_text('#bvVenue'), A.inner_text('#bvVenue'))
    A.evaluate("document.getElementById('bvVenue').scrollIntoView({block:'center'})"); A.wait_for_timeout(1200); A.screenshot(path='wip/venue_view.png'); ok('страница не шире экрана', side(A)==0)
    A.evaluate("document.getElementById('bizViewBody').scrollTop=0"); A.click('#bvEdit'); A.wait_for_timeout(700)
    ok('правка: блок заполнен прежними ответами', A.input_value('#vnSeats')=='120' and A.locator('#vnSet_events .vn-chip.on').count()==4 and A.locator('#vnChk .vn-chip.on').inner_text()=='Средние цены' and A.input_value('#vnBprice')=='150')
    A.click('#vnNoHall'); A.wait_for_timeout(200)
    ok('«Зала нет» выключает поля мест', A.is_disabled('#vnSeats') and A.get_attribute('#vnNoHall','aria-checked')=='true')
    A.click('#vnNoHall'); A.fill('#vnSeats','150'); A.click('#bizNext'); A.wait_for_timeout(1200)
    ok('изменение сохранено и видно на странице', fdb(A)['shop_venue'][sid]['seats']==150 and '150' in A.inner_text('#bvVenue'))
    # планшет и база без файла 62
    A.set_viewport_size({'width':800,'height':1280}); A.wait_for_timeout(300); A.evaluate("document.getElementById('bvVenue').scrollIntoView({block:'center'})"); A.wait_for_timeout(600); A.screenshot(path='wip/venue_view_tab.png'); ok('планшет: не шире экрана', side(A)==0)
    A.evaluate("localStorage.setItem('fake.no62','1')"); A.reload(); A.wait_for_timeout(700); A.evaluate("window.APP_BIZ.view(window.APP_BIZ.pages()[0])"); A.wait_for_timeout(800)
    ok('без файла 62: страница открывается без карточки', A.is_visible('#bizView') and A.is_hidden('#bvVenue'))
    A.click('#bvEdit'); A.wait_for_timeout(700); ok('без файла 62: в анкете блока нет, сохранить можно', A.is_hidden('#bzVenue'))
    A.click('#bizNext'); A.wait_for_timeout(1200); ok('страница сохранилась без блока', A.is_visible('#bizView'))
    ok('ошибок на страницах нет', not errs, errs[:3])
finally: srv.terminate()
print('плохих:',bad)
