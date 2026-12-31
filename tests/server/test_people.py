from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8887','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8887/index.html'; bad=0; errs=[]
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
        pg.evaluate("localStorage.setItem('orb.told','true')"); 
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def photo(pg):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files('shots/src.jpg'); pg.wait_for_timeout(1200)
    def pick(pg,f,wait=2500):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files(f); pg.wait_for_timeout(wait)
    PLAIN='#poA .po-more-b >> text="Просто фото из жизни города"'
    def me(pg): pg.evaluate("window.APP_NAV.back();window.APP_NAV.back()"); pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(900)
    def rpc(pg,expr): return pg.evaluate("(async()=>{return await "+expr+"})()")
    rows=lambda pg: pg.evaluate("Array.prototype.map.call(document.querySelectorAll('#pplList .ppl-row'),function(r){var b=r.querySelector('.ppl-btn');return [r.querySelector('.ppl-txt b').textContent, r.querySelector('.ppl-sub').textContent, b.hidden?'':b.textContent]})")
    A=user(); page(A,'Мерет','meret'); B=user(); sync(A,B); page(B,'Айка','ayka_g'); C=user(); sync(B,C); page(C,'Берды','berdy_k')
    sync(C,A); sync(C,B); ids={x['handle']:x['id'] for x in D(C)['people']}; a,bb,c=ids['meret'],ids['ayka_g'],ids['berdy_k']
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300); photo(A); A.fill('#poText','Моё фото'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(2000)
    sync(A,B); rpc(B,"window.APP_SERVER.follow('person','%s',true)"%a); rpc(B,"window.APP_SERVER.friendAsk('%s')"%a); sync(B,C)
    rpc(C,"window.APP_SERVER.follow('person','%s',true)"%a); rpc(C,"window.APP_SERVER.friendAsk('%s')"%a); sync(C,A)
    rpc(A,"window.APP_SERVER.follow('person','%s',true)"%bb); rpc(A,"window.APP_SERVER.friendAsk('%s')"%bb)
    # ---- своя страница: четыре счётчика открывают страницу списков ----
    A.reload(); A.wait_for_timeout(1200); me(A)
    ok('все четыре счётчика стали кнопками', A.locator('#pfStats button.pf-stat').count()==4 and '1' in A.inner_text('#pfStat-posts') and '2' in A.inner_text('#pfStat-followers'), A.inner_text('#pfStats'))
    ok('у «Друзей» пометка о новой заявке', A.locator('#pfStat-friends .pf-ask').count()==1 and A.inner_text('#pfStat-friends .pf-ask')=='1')
    A.click('#pfStat-followers'); A.wait_for_timeout(700)
    r=A.evaluate("(()=>{var b=document.getElementById('pplPage').getBoundingClientRect();return [b.left,b.top,b.width,b.height].map(Math.round)})()")
    ok('открылась страница на весь экран, а не маленький список', r==[0,0,390,844] and A.inner_text('#pplTitle')=='Моя страница', r)
    ok('сверху четыре вкладки с числами, выбрана «Подписчики»', A.locator('.ppl-tab').count()==4 and 'Подписчики' in A.inner_text('.ppl-tab.on') and '2' in A.inner_text('.ppl-tab.on'), A.inner_text('#pplTabs'))
    R=rows(A); ok('подписчики: у того, на кого подписан я, «Отписаться», у другого «Подписаться»', sorted(R)==sorted([['Айка','@ayka_g · Ашхабад · друг','Отписаться'],['Берды','@berdy_k · Ашхабад','Подписаться']]), R); A.screenshot(path='shots/people_followers.png')
    A.click('.ppl-row:has-text("Берды") .ppl-btn'); A.wait_for_timeout(500)
    ok('подписался в ответ: кнопка стала «Отписаться», число подписок выросло', A.inner_text('.ppl-row:has-text("Берды") .ppl-btn')=='Отписаться' and '2' in A.inner_text('#pplTab-following') and any(f['who']==a and f.get('person')==c for f in D(A)['follows']), A.inner_text('#pplTab-following'))
    # ---- подписки: можно отписаться ----
    A.click('#pplTab-following'); A.wait_for_timeout(600); R=rows(A)
    ok('подписки: оба человека с кнопкой «Отписаться»', len(R)==2 and all(x[2]=='Отписаться' for x in R), R)
    A.click('.ppl-row:has-text("Айка") .ppl-btn'); A.wait_for_timeout(500)
    ok('отписался: кнопка «Подписаться», число подписок уменьшилось', A.inner_text('.ppl-row:has-text("Айка") .ppl-btn')=='Подписаться' and '1' in A.inner_text('#pplTab-following') and not any(f['who']==a and f.get('person')==bb for f in D(A)['follows']))
    # ---- поиск ----
    A.click('#pplTab-followers'); A.wait_for_timeout(500); A.fill('#pplFind','@berdy'); A.wait_for_timeout(900); R=rows(A)
    ok('поиск по @имени оставляет одного', len(R)==1 and R[0][0]=='Берды', R); A.fill('#pplFind','никто'); A.wait_for_timeout(900)
    ok('ничего не нашлось: понятная надпись', A.locator('.ppl-row').count()==0 and 'Никого не нашлось' in A.inner_text('#pplList'))
    # ---- друзья: заявка первой, её можно принять ----
    A.click('#pplTab-friends'); A.wait_for_timeout(600); R=rows(A)
    ok('друзья: входящая заявка первой с кнопкой «Принять»', len(R)==2 and R[0][0]=='Берды' and R[0][2]=='Принять' and 'зовёт в друзья' in R[0][1], R)
    ok('рядом с «Принять» есть «отклонить»', A.locator('.ppl-row:has-text("Берды") .ppl-no').count()==1)
    A.click('.ppl-row:has-text("Берды") .ppl-btn'); A.wait_for_timeout(600)
    ok('принял: друзей стало двое, пометка заявки ушла', '2' in A.inner_text('#pplTab-friends') and A.locator('#pplTab-friends .ppl-ask').count()==0 and A.inner_text('.ppl-row:has-text("Берды") .ppl-btn')=='Отписаться', A.inner_text('#pplTab-friends'))
    # ---- публикации ----
    A.click('#pplTab-posts'); A.wait_for_timeout(1200)
    ok('публикации: сетка с моим фото, поиска нет', A.locator('.ppl-post').count()==1 and A.locator('.ppl-post img').count()==1 and A.is_hidden('#pplFind')); A.screenshot(path='shots/people_posts.png')
    A.click('.ppl-post'); A.wait_for_timeout(700); ok('нажатие открывает публикацию', A.is_visible('#adView') and A.is_hidden('#pplPage') and 'Моё фото' in A.inner_text('#adBody'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    # ---- нажатие на фото или имя открывает страницу человека ----
    A.click('#pfStat-followers'); A.wait_for_timeout(700); A.click('.ppl-row:has-text("Айка") .ppl-who'); A.wait_for_timeout(900)
    ok('нажатие на имя открывает страницу этого человека', A.is_hidden('#pplPage') and A.inner_text('#pfName')=='Айка', A.inner_text('#pfName'))
    ok('на чужой странице счётчики тоже открывают списки', A.locator('#pfStats button.pf-stat').count()==4)
    A.click('#pfStat-following'); A.wait_for_timeout(700); R=rows(A)
    ok('чужие подписки: заголовок с именем, у моей строки кнопки нет', A.inner_text('#pplTitle')=='Айка' and R==[['Мерет','@meret · Ашхабад','']], R)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); ok('«назад» закрывает списки, страница человека на месте', A.is_hidden('#pplPage') and A.inner_text('#pfName')=='Айка')
    # ---- кто видит мою страницу ----
    me(A); A.click('#pfSettings'); A.wait_for_timeout(500)
    ok('в настройках строка «Кто видит мою страницу»', A.locator('#stPrivacy').count()==1); A.click('#stPrivacy'); A.wait_for_timeout(700)
    ok('четыре переключателя, все включены', A.locator('.pv-row').count()==4 and A.locator('.pv-row.on').count()==4); 
    A.click('#pv-followers'); A.wait_for_timeout(500); A.click('#pv-posts'); A.wait_for_timeout(500); A.screenshot(path='shots/people_privacy.png')
    ok('выключил подписчиков и публикации: сохранено на сервере', sorted(D(A)['hide'][a])==['followers','posts'] and A.locator('.pv-row.on').count()==2 and A.get_attribute('#pv-followers','aria-checked')=='false', D(A).get('hide'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); ok('«назад» возвращает в настройки', A.is_hidden('#pplPrivacy') and A.is_visible('#stPrivacy'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); me(A); A.click('#pfStat-followers'); A.wait_for_timeout(700)
    ok('сам владелец свой скрытый список видит, с пометкой', A.locator('.ppl-row').count()==2 and 'видите только вы' in A.inner_text('#pplNote'), A.inner_text('#pplNote'))
    # ---- другой человек смотрит страницу с закрытыми разделами ----
    sync(A,B); B.reload(); B.wait_for_timeout(1200); B.evaluate("window.APP_ME.show(%s)"%json.dumps({'id':a,'name':'Мерет','handle':'meret','city':'Ашхабад','photo':'','about':'','tags':[]})); B.wait_for_timeout(1000)
    ok('у чужого на скрытых счётчиках замок, числа видны', '🔒' in B.inner_text('#pfStat-followers') and '2' in B.inner_text('#pfStat-followers') and '🔒' in B.inner_text('#pfStat-posts') and '🔒' not in B.inner_text('#pfStat-friends'), B.inner_text('#pfStats'))
    B.click('#pfStat-followers'); B.wait_for_timeout(700)
    ok('скрытый список чужому закрыт', B.locator('.ppl-row').count()==0 and 'не показывает своих подписчиков' in B.inner_text('#pplList') and B.is_hidden('#pplFind'), B.inner_text('#pplList')); B.screenshot(path='shots/people_locked.png')
    B.click('#pplTab-posts'); B.wait_for_timeout(500); ok('и публикации закрыты', B.locator('.ppl-post').count()==0 and 'не показывает список своих публикаций' in B.inner_text('#pplList'))
    B.click('#pplTab-friends'); B.wait_for_timeout(600); R=rows(B); ok('открытый список друзей чужой видит', sorted(x[0] for x in R)==['Айка','Берды'], R)
    # ---- база ещё не обновлена ----
    A.evaluate("localStorage.setItem('fake.no40','1')"); A.evaluate("window.APP_NAV.back()"); A.click('#pfStat-following'); A.wait_for_timeout(700)
    ok('без файла базы: понятная подсказка', 'файл «40' in A.inner_text('#pplList'), A.inner_text('#pplList')); A.evaluate("localStorage.removeItem('fake.no40')")
    # ---- планшет ----
    T=user(w=800,h=1280); T.evaluate("([d])=>{localStorage.setItem('fake.db',d)}",[A.evaluate("localStorage.getItem('fake.db')")]); page(T,'Планшет','tablet'); rpc(T,"window.APP_SERVER.follow('person','%s',true)"%a); rpc(T,"window.APP_SERVER.follow('person','%s',true)"%bb)
    me(T); T.click('#pfStat-following'); T.wait_for_timeout(800)
    r=T.evaluate("(()=>{var b=document.getElementById('pplPage').getBoundingClientRect();return [b.left,b.top,b.width,b.height].map(Math.round)})()")
    ok('планшет: страница на весь экран, два человека в подписках', r==[0,0,800,1280] and T.locator('.ppl-row').count()==2, r); T.screenshot(path='shots/people_tab.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'ошибок: %d'%bad)
