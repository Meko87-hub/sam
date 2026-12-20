from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8779','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8779/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
S=lambda i,n,k:{"id":i,"owner":"u3","created_at":"2026-12-06T09:00:00Z","name":n,"kind":k,"items":[{"t":"Услуга","p":"30"}],"city":"Ашхабад","area":"Мир 2","mode":"place","about":"","hours":"","photo":""}
DB={"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],"people":[],"shops":[S('s1','Кафе «Айна»','cafe'),S('s2','Шаурма у Керима','fastfood'),S('s3','Сантехник Довлет','santeh')]}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("d=>{localStorage.setItem('fake.db',JSON.stringify(d));localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))}",DB)
        pg.reload(); pg.wait_for_timeout(900); pg.click('#orbSphere',force=True); pg.wait_for_timeout(500); pg.click('.orb-pl[data-go=new]'); pg.wait_for_timeout(900); pg.click('#cmTabs button[data-tab=cat]'); pg.wait_for_timeout(200); return pg
    A=user()
    ok('22 группы плитками', A.locator('.cm-tile').count()==22 and A.is_visible('#cmFind') and A.is_hidden('#cmBack'))
    ok('в группе видно число страниц', '2 страницы' in A.inner_text('.cm-tile >> nth=0'), A.inner_text('.cm-tile >> nth=0'))
    ok('плитки в два столбца, вбок не ползёт', side(A)==0 and A.evaluate("Math.round(document.querySelector('.cm-tile').getBoundingClientRect().width)")>=150); A.screenshot(path='shots/c_groups.png')
    A.click('.cm-tile >> nth=0'); A.wait_for_timeout(300)
    ok('группа: сообщества со счётчиками', A.inner_text('#cmTitle')=='Еда и рестораны' and A.locator('.cm-mini').count()==4 and A.is_visible('#cmBack') and A.is_hidden('#cmFindBox')); A.screenshot(path='shots/c_group.png')
    A.click('.cm-mini >> nth=0'); A.wait_for_timeout(300)
    ok('сообщество: полки плитками и страницы', A.inner_text('#cmTitle')=='Кафе и рестораны' and A.locator('.cm-chip').count()==0 and A.locator('.cm-subs .cm-mini').count()==6 and A.locator('.cm-shop').count()==1 and 'Кафе «Айна»' in A.inner_text('.cm-shop')); A.screenshot(path='shots/c_comm.png')
    A.click('.cm-subs .cm-mini >> text="Банкетные залы и той"'); A.wait_for_timeout(300)
    ok('пустая полка зовёт стать первым', A.locator('.cm-shop').count()==0 and 'Станьте первым' in A.inner_text('.cm-empty') and A.inner_text('#cmTitle')=='Банкетные залы и той' and A.locator('.cm-subs').count()==0)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» с полки — к плиткам полок', A.locator('.cm-subs .cm-mini').count()==6 and A.inner_text('#cmTitle')=='Кафе и рестораны'); A.click('.cm-shop'); A.wait_for_timeout(400); ok('страница дела открывается', A.is_visible('#bizView') and A.is_hidden('#comm'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400); ok('«назад» возвращает на ту же полку', A.is_visible('#comm') and A.is_hidden('#bizView') and A.inner_text('#cmTitle')=='Кафе и рестораны')
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(250); ok('«назад»: к группе', A.inner_text('#cmTitle')=='Еда и рестораны' and A.is_visible('#comm'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(250); ok('«назад»: к плиткам', A.locator('.cm-tile').count()==22)
    A.fill('#cmFind','плитк'); A.wait_for_timeout(250); t=A.inner_text('#cmList'); ok('поиск находит по подсообществу', 'Ремонт и отделка' in t and 'Отделка' in t and A.locator('.cm-tile').count()==0, t[:80])
    A.fill('#cmFind','ыыы'); A.wait_for_timeout(200); ok('ничего не найдено: понятная строка', 'пока нет' in A.inner_text('#cmList'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(250); ok('«назад» очищает поиск', A.locator('.cm-tile').count()==22 and A.is_visible('#comm'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); ok('«назад» с плиток закрывает раздел', A.is_hidden('#comm'))
    A.click('#orbSphere',force=True); A.wait_for_timeout(500); A.click('.orb-pl[data-go=new]'); A.wait_for_timeout(400); A.click('#cmTabs button[data-tab=cat]'); A.wait_for_timeout(200)
    A.click('.cm-tile >> text="Недвижимость"'); A.click('.cm-mini >> nth=0'); A.wait_for_timeout(200); A.click('.cm-subs .cm-mini >> nth=0'); A.wait_for_timeout(300)
    ok('полка объявлений от людей: «Подать объявление», кнопки дела нет', 'Станьте первым' in A.inner_text('.cm-empty') and A.locator('.cm-acts button').all_inner_texts()==['Подать объявление'] and A.locator('.cm-btns').count()==0)
    A.evaluate("window.APP_COMM.open()"); A.wait_for_timeout(300); A.click('#cmTabs button[data-tab=cat]'); A.wait_for_timeout(200); A.click('.cm-tile >> text="Мастера для дома"'); A.click('.cm-mini >> nth=0'); A.wait_for_timeout(300)
    ok('мастер стоит на своей полке', 'Сантехник Довлет' in A.inner_text('#cmList'))
    ok('в сообществе с полками кнопок подачи нет и «Сказать СЭМу» нет', A.locator('.cm-acts').count()==0 and A.locator('.cm-subs .cm-mini').count()>0 and 'Сказать СЭМу' not in A.inner_text('#cmList'), A.inner_text('#cmList')[-200:])
    A.click('.cm-subs .cm-mini >> text="Электрики"'); A.wait_for_timeout(200); ok('и не стоит на чужой', A.locator('.cm-shop').count()==0)
    ok('в последнем подразделе две кнопки стоят первыми, над списком', A.locator('.cm-acts button').all_inner_texts()==['Подать объявление','Добавить своё дело'] and A.evaluate("document.getElementById('cmList').firstElementChild.className")=='cm-acts' and 'Сказать СЭМу' not in A.inner_text('#cmList'))
    A.screenshot(path='shots/comm_leaf.png')
    A.fill('#cmFind','') if False else None
    A.click('.cm-acts button >> text="Добавить своё дело"'); A.wait_for_timeout(400); ok('«Добавить своё дело» открывает мастер', A.is_visible('#biz')); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400); ok('отмена возвращает на полку', A.is_visible('#comm') and A.is_hidden('#biz'))
    sp=A.evaluate("Math.round(document.getElementById('orbSphere').getBoundingClientRect().top)"); bt=A.evaluate("(()=>{const b=document.getElementById('cmBody');b.scrollTop=1e6;return Math.round(document.getElementById('cmList').lastElementChild.getBoundingClientRect().bottom)})()")
    ok('кнопки не под сферой', bt<=sp, f'{bt} {sp}')
    T=user(800,1280); ok('планшет: плитки в несколько столбцов, вбок не ползёт', side(T)==0 and T.evaluate("new Set([...document.querySelectorAll('.cm-tile')].map(t=>Math.round(t.getBoundingClientRect().left))).size")>=3); T.screenshot(path='shots/c_tab.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
