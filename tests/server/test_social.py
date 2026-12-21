from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8796','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8796/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def page(pg,name,handle):
    pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(200)
def write(pg,handle,text):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(700); pg.click('.pe-row'); pg.wait_for_timeout(300)
    pg.click('#pfRail [data-act=write]'); pg.wait_for_timeout(500); pg.fill('#chText',text); pg.click('#chSend'); pg.wait_for_timeout(400); pg.click('#chBack'); pg.wait_for_timeout(300)
def people(pg):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(700)
def names(pg): return pg.locator('.pe-item .pe-mid strong').all_inner_texts()
def hold(pg,sel):
    r=pg.locator(sel).bounding_box(); pg.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2); pg.mouse.down(); pg.wait_for_timeout(600); pg.mouse.up(); pg.wait_for_timeout(250)
def texts(pg): return pg.locator('#chLog .ch-msg .ch-text').all_inner_texts()
def db(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(400); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
        return pg
    def mypage(pg): pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(900)
    def find(pg,handle): pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(700); pg.click('.pe-row'); pg.wait_for_timeout(900)
    def syncf(src,dst):
        sync(src,dst); v=src.evaluate("localStorage.getItem('fake.files')"); dst.evaluate("(v)=>localStorage.setItem('fake.files',v||'{}')",v)
    A=user(); B=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    mypage(A)
    pos=A.evaluate("(()=>{var a=document.getElementById('pfAlbumBtn').getBoundingClientRect(),s=document.getElementById('pfStats').getBoundingClientRect();return [a.bottom,s.top,a.width]})()")
    ok('кнопка «Альбомы» стоит над панелью счётчиков, отдельно', A.is_visible('#pfAlbumBtn') and pos[0]<=pos[1]-6, pos)
    st=A.locator('#pfStats .pf-stat span').all_inner_texts(); ok('четыре счётчика, последний — «Друзья»', st==['Публикации','Подписчики','Подписки','Друзья'], st)
    ok('на своей странице нет «Подписаться»', not A.is_visible('#pfSocial'))
    A.click('#pfAlbumBtn'); A.wait_for_timeout(700)
    ok('экран альбомов: карточка «Новый альбом» и подсказка', A.is_visible('#albums') and A.is_visible('#alNew') and 'по темам' in A.inner_text('#alBody'))
    A.click('#alNew'); A.wait_for_timeout(300); A.click('.al-chip:has-text("Семья")'); ok('тема подставляет название', A.input_value('#alName')=='Семья')
    ok('три уровня доступа, по умолчанию «Все»', A.locator('.al-acc').count()==3 and A.get_attribute('.al-acc[data-acc=all]','aria-checked')=='true')
    A.click('.al-acc[data-acc=friends]'); A.click('#alSave'); A.wait_for_timeout(800)
    ok('альбом создан и открыт', A.inner_text('#alTitle')=='Семья' and 'друзья' in A.inner_text('#alSub') and A.is_visible('#alAdd'), A.inner_text('#alSub'))
    A.set_input_files('#alFile',['/tmp/alb/p0.jpg','/tmp/alb/p1.jpg','/tmp/alb/p2.jpg']); A.wait_for_timeout(3500)
    ok('три фото загружены и показаны плитками', A.locator('.al-tile:not(.add)').count()==3 and '3 файла' in A.inner_text('#alSub'), A.inner_text('#alSub'))
    d=db(A); files=json.loads(A.evaluate("localStorage.getItem('fake.files')"))
    it=d['album_items'][0]; sz=files.get('albums:'+it['path'],[0])[0]; tz=files.get('albums:'+it['thumb'],[0])[0]; orig=__import__('os').path.getsize('/tmp/alb/p0.jpg')
    ok('фото сжато до 1600 и есть маленькая копия', it['w']==1600 and it['h']==1200 and 0<tz<sz, [it['w'],it['h'],sz,tz,orig])
    A.click('.al-tile:not(.add) >> nth=0'); A.wait_for_timeout(600)
    ok('просмотр на весь экран: «1 из 3», кнопка удаления у владельца', A.is_visible('#alView') and A.inner_text('#alCount')=='1 из 3' and A.is_visible('#alDel') and not A.is_visible('#alPrev') and A.is_visible('#alNext'))
    A.click('#alNext'); A.wait_for_timeout(300); ok('следующее фото', A.inner_text('#alCount')=='2 из 3')
    A.click('#alDel'); A.wait_for_timeout(150); ok('удаление просит второе касание', len(db(A)['album_items'])==3); A.click('#alDel'); A.wait_for_timeout(700)
    ok('фото удалено из альбома и из хранилища', len(db(A)['album_items'])==2 and A.inner_text('#alCount')=='2 из 2' and sum(1 for k in json.loads(A.evaluate("localStorage.getItem('fake.files')")) if k.startswith('albums:'))==4)
    A.evaluate("APP_NAV.back()"); A.wait_for_timeout(250); ok('«Назад» закрывает просмотр', not A.is_visible('#alView') and A.is_visible('#albums'))
    A.evaluate("APP_NAV.back()"); A.wait_for_timeout(800)
    card=A.inner_text('.al-card:not(.add)'); ok('в списке карточка с названием, числом и пометкой «Друзья»', 'Семья' in card and '2 файла' in card and 'Друзья' in card and 'url(' in A.evaluate("document.querySelector('.al-card:not(.add)').style.backgroundImage"), card)
    A.click('#alNew'); A.wait_for_timeout(300); A.fill('#alName','Путешествия'); A.click('#alSave'); A.wait_for_timeout(700); A.set_input_files('#alFile',['/tmp/alb/p3.jpg']); A.wait_for_timeout(2000)
    A.click('#alMore'); A.wait_for_timeout(300); ok('меню альбома: изменить и удалить', A.is_visible('#alEdit') and A.is_visible('#alDelete')); A.evaluate("APP_NAV.back()"); A.wait_for_timeout(200)
    A.evaluate("APP_NAV.back()"); A.wait_for_timeout(700); ok('два альбома в списке', A.locator('.al-card:not(.add)').count()==2)
    # --- чужая страница ---
    syncf(A,B); find(B,'meret')
    ok('на чужой странице кнопки «Подписаться» и «В друзья»', B.is_visible('#pfFollow') and B.inner_text('#pfFollow')=='Подписаться' and B.inner_text('#pfFriend')=='В друзья', B.inner_text('#pfSocial') if B.is_visible('#pfSocial') else 'нет')
    B.click('#pfAlbumBtn'); B.wait_for_timeout(800)
    ok('посторонний видит только открытый альбом, без «Новый альбом»', B.locator('.al-card').count()==1 and 'Путешествия' in B.inner_text('.al-card') and B.locator('#alNew').count()==0, B.inner_text('#alBody'))
    B.click('.al-card'); B.wait_for_timeout(700); ok('внутри чужого альбома нет «+» и меню', B.locator('.al-tile').count()==1 and B.locator('#alAdd').count()==0 and not B.is_visible('#alMore'))
    B.click('.al-tile'); B.wait_for_timeout(500); ok('чужое фото открывается без кнопки удаления', B.is_visible('#alView') and not B.is_visible('#alDel'))
    B.evaluate("APP_NAV.back()"); B.evaluate("APP_NAV.back()"); B.evaluate("APP_NAV.back()"); B.wait_for_timeout(400); ok('вернулись на страницу человека', not B.is_visible('#albums') and B.is_visible('#pfFollow'))
    B.click('#pfFollow'); B.wait_for_timeout(700)
    ok('подписка: кнопка «Вы подписаны», подписчиков 1', B.inner_text('#pfFollow')=='Вы подписаны' and B.locator('#pfStats .pf-stat strong').all_inner_texts()[1]=='1', B.locator('#pfStats .pf-stat strong').all_inner_texts())
    B.click('#pfFriend'); B.wait_for_timeout(900); ok('заявка в друзья отправлена', B.inner_text('#pfFriend')=='Заявка отправлена', B.inner_text('#pfFriend'))
    # --- владелец принимает ---
    syncf(B,A); A.evaluate("APP_NAV.back()"); A.wait_for_timeout(300); mypage(A)
    ok('у владельца на «Друзья» значок новой заявки', A.locator('#pfStat-friends .pf-ask').count()==1 and A.inner_text('#pfStat-friends .pf-ask')=='1')
    A.click('#pfStat-friends'); A.wait_for_timeout(900); ok('на странице друзей заявка Айки: принять и отклонить', 'зовёт в друзья' in A.inner_text('#pplList') and 'Айка' in A.inner_text('#pplList') and A.inner_text('.ppl-row .ppl-btn')=='Принять' and A.locator('.ppl-row .ppl-no').count()==1, A.inner_text('#pplList'))
    A.click('.ppl-row .ppl-btn'); A.wait_for_timeout(900)
    ok('после принятия: друзья, кнопки «отклонить» нет', db(A)['friends'][0]['ok'] is True and A.locator('.ppl-row .ppl-no').count()==0 and '1' in A.inner_text('#pplTab-friends'))
    A.evaluate("APP_NAV.back()"); A.wait_for_timeout(500); ok('счётчик друзей 1', A.locator('#pfStats .pf-stat strong').all_inner_texts()[3]=='1' and A.locator('#pfStat-friends .pf-ask').count()==0, A.locator('#pfStats .pf-stat strong').all_inner_texts())
    syncf(A,B); B.evaluate("APP_NAV.back()"); B.wait_for_timeout(300); find(B,'meret')
    ok('у друга кнопка «Друзья ✓»', B.inner_text('#pfFriend')=='Друзья ✓')
    B.click('#pfAlbumBtn'); B.wait_for_timeout(800); ok('друг видит и альбом для друзей', B.locator('.al-card').count()==2)
    B.evaluate("APP_NAV.back()"); B.wait_for_timeout(300)
    # --- без файла 36 ---
    A.evaluate("localStorage.setItem('fake.no36','1')"); A.evaluate("APP_NAV.back()"); mypage(A)
    ok('без файла 36 страница открывается, счётчики нули', A.is_visible('#pfAlbumBtn') and A.locator('#pfStats .pf-stat').count()==4)
    A.click('#pfAlbumBtn'); A.wait_for_timeout(600); ok('без файла 36 альбомы пишут про файл', 'файл 36' in A.inner_text('#alBody'), A.inner_text('#alBody')); A.evaluate("localStorage.removeItem('fake.no36')")
    # --- снимки на планшете ---
    A.evaluate("APP_NAV.back()"); A.set_viewport_size({'width':800,'height':1280}); mypage(A); A.screenshot(path='shots/soc_me.png')
    A.click('#pfAlbumBtn'); A.wait_for_timeout(900); A.screenshot(path='shots/soc_albums.png')
    A.click('#alNew'); A.wait_for_timeout(400); A.click('.al-chip:has-text("Отдых")'); A.screenshot(path='shots/soc_new.png'); A.evaluate("APP_NAV.back()")
    A.wait_for_timeout(300); A.click('.al-card:not(.add) >> nth=1'); A.wait_for_timeout(900); A.click('.al-tile:not(.add) >> nth=0'); A.wait_for_timeout(700)
    r=A.evaluate("(()=>{var v=document.getElementById('alView').getBoundingClientRect(),s=document.getElementById('alStage').getBoundingClientRect();return [Math.round(v.left),Math.round(v.top),Math.round(v.width),Math.round(v.height),Math.round(s.height)]})()")
    ok('на планшете просмотр занимает весь экран, а не полоску', r[0]==0 and r[1]==0 and r[2]==800 and r[3]==1280 and r[4]>1100, r); A.screenshot(path='shots/soc_view_tab.png'); A.evaluate("APP_NAV.back()")
    B.set_viewport_size({'width':800,'height':1280}); B.wait_for_timeout(300); B.screenshot(path='shots/soc_other.png')
    print('ошибки страницы:',errs); bad+=len(errs)
    b.close()
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'BAD %d'%bad)
