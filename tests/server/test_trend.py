from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8791','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8791/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
    ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    A=ctx.new_page(); A.on('pageerror',lambda e:errs.append(str(e))); A.goto(U); A.wait_for_timeout(200)
    A.evaluate("localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'meret',name:'Мерет',city:'Ашхабад',photo:'',tags:[],synced:''}))"); A.reload(); A.wait_for_timeout(2600)
    def comm(): A.evaluate("window.APP_FEED.go('comm')"); A.wait_for_timeout(700)
    def post(sub_topic,comm_,sub,n=1):
        for _ in range(n):
            A.evaluate("([t,c,s])=>window.APP_ADS.open({topic:t,comm:c,sub:s})",[sub_topic,comm_,sub]); A.wait_for_timeout(250)
            for _ in range(14):
                if A.is_visible('#poWhere'): break
                A.click('#poSkip'); A.wait_for_timeout(90)
            A.click('#poSend'); A.wait_for_timeout(1100)
    comm(); ok('пусто: открыт каталог, вкладки видны', A.is_visible('#cmTabs') and A.locator('#cmTabs .on').inner_text()=='Каталог' and A.locator('.cm-tile').count()==22)
    A.click('#cmTabs button >> text="В тренде"'); A.wait_for_timeout(200); ok('пустой тренд говорит честно', 'Пока тихо' in A.inner_text('.cm-empty') and A.locator('.cm-tile').count()==0)
    A.click('.cm-empty button >> text="Открыть каталог"'); A.wait_for_timeout(200); ok('кнопка ведёт в каталог', A.locator('.cm-tile').count()==22)
    post('jobs','Ищу работу','Водители',1); post('auto','Автосервис','Автоэлектрика',3)
    A.evaluate("window.APP_FEED.go('feed')"); A.reload(); A.wait_for_timeout(2600); comm()
    ok('есть живое: сразу «В тренде»', A.locator('#cmTabs .on').inner_text()=='В тренде' and A.locator('.cm-tile').count()==0)
    rows=A.locator('.cm-hot').all_inner_texts(); ok('первым сообщество с 3 новыми за неделю, с меткой', len(rows)==2 and rows[0].startswith('Автосервис') and 'В тренде' in rows[0] and '3 новых за неделю' in rows[0], str(rows))
    ok('одно объявление: без слова «тренд»', 'Ищу работу' in rows[1] and 'В тренде' not in rows[1] and '1 объявление' in rows[1], rows[1] if len(rows)>1 else '')
    ads=A.locator('.cm-ad').count(); ok('свежие объявления с меткой раздела и полки', ads==4 and 'Авто и транспорт › Автоэлектрика' in A.locator('.cm-ad').first.inner_text(), A.locator('.cm-ad').first.inner_text()[:120]); A.screenshot(path='shots/trend.png')
    ok('отбор по темам: Все и две темы', A.locator('.cm-chip').all_inner_texts()==['Все','Авто и транспорт','Работа'], str(A.locator('.cm-chip').all_inner_texts()))
    A.click('.cm-chip >> text="Работа"'); A.wait_for_timeout(200); ok('тема оставляет своё', A.locator('.cm-hot').count()==1 and A.locator('.cm-ad').count()==1)
    A.click('.cm-chip >> text="Все"'); A.click('.cm-ad >> nth=0'); A.wait_for_timeout(400); ok('объявление открывается', A.is_visible('#adView')); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    A.click('.cm-hot >> nth=0'); A.wait_for_timeout(300); ok('сообщество открывается полкой', A.inner_text('#cmTitle')=='Автосервис' and A.is_hidden('#cmTabs') and A.locator('.cm-ad').count()==3)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); ok('«назад» возвращает в тренд', A.inner_text('#cmTitle')=='Сообщества' and A.locator('.cm-hot').count()==2)
    A.fill('#cmFind','плитка'); A.wait_for_timeout(200); ok('поиск общий, вкладки на время прячутся', A.is_hidden('#cmTabs') and A.locator('.cm-row').count()>=1); A.fill('#cmFind',''); A.wait_for_timeout(200)
    A.click('#cmTabs button >> text="Каталог"'); A.wait_for_timeout(200); ok('каталог на месте', A.locator('.cm-tile').count()==22); A.screenshot(path='shots/trend_cat.png')
    A.wait_for_timeout(900); ok('у 19 разделов картинка, у остальных иконка', A.locator('.cm-tile.pic').count()==19 and A.locator('.cm-tile.pic img').count()==19 and A.evaluate("[...document.querySelectorAll('.cm-tile.pic img')].every(i=>i.complete&&i.naturalWidth===480)"))
    ok('подпись раздела на картинке', A.locator('.cm-tile.pic strong').first.inner_text()=='Еда и рестораны'); A.screenshot(path='shots/tiles.png')
    s0=A.evaluate("[...document.querySelectorAll('.cm-tile.pic')].map(t=>t.querySelector('img:last-child').getAttribute('src')).join()"); A.wait_for_timeout(8000); s1=A.evaluate("[...document.querySelectorAll('.cm-tile.pic')].map(t=>t.querySelector('img:last-child').getAttribute('src')).join()")
    ch=sum(1 for x,z in zip(s0.split(','),s1.split(',')) if x!=z); ok('картинки меняются по одной, не все сразу', 1<=ch<=3 and A.evaluate("[...document.querySelectorAll('.cm-tile.pic')].every(t=>t.querySelectorAll('img').length<=2)"), str(ch)); A.screenshot(path='shots/tiles2.png')
    ok('вбок не ползёт', A.evaluate("document.documentElement.scrollWidth-innerWidth")==0); ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
