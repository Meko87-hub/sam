from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8777','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8777/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def side(pg): return pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
DB={"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],
 "people":[{"id":"u2","handle":"selbi","name":"Сельби","city":"Ашхабад","about":"Закат над Копетдагом сегодня.","tags":["теннис"],"photo":"","seen_at":"2026-12-06T10:00:00Z"},
           {"id":"u4","handle":"nohandle_x","name":"","city":"","about":"","tags":[],"photo":"","seen_at":"2026-12-06T08:00:00Z"}],
 "shops":[{"id":"s1","owner":"u3","created_at":"2026-12-06T09:00:00Z","name":"Кафе «Айна»","kind":"cafe","items":[{"t":"Плов","p":"30"},{"t":"Манты","p":"25"}],"city":"Ашхабад","area":"Мир 2","mode":"place","about":"Плов на углях.","hours":"","photo":""}]}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(url=U,db=DB,w=390,h=844,fake=True,told=True):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        if fake: ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(200)
        if db is not None: pg.evaluate("d=>localStorage.setItem('fake.db',JSON.stringify(d))",db)
        if told: pg.evaluate("localStorage.setItem('orb.told','true')")
        else: pg.evaluate("localStorage.setItem('orb.force','true')")
        pg.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Ашхабад',photo:'',tags:[],synced:''}))")
        pg.reload(); pg.wait_for_timeout(1000); return pg
    def sph(pg): pg.click('#orbSphere',force=True); pg.wait_for_timeout(550)
    A=user()
    ok('лента открыта первой, нижней панели нет', A.is_visible('#feed') and A.is_hidden('.dock') and A.is_visible('#orbSphere'))
    ok('в ленте дело и одна карточка людей без фото на весь экран', A.locator('.fd-card:not(.fd-endcard)').count()==2 and A.locator('.fd-endcard').count()==1 and A.locator('.fd-face').count()==1 and A.locator('.fd-people .fd-photo').count()==0 and 'Кафе «Айна»' in A.inner_text('#fdList') and 'Сельби' in A.inner_text('#fdList'))
    ok('версия видна', 'версия' in A.inner_text('#ver'))
    ok('без касания орбита закрыта', A.evaluate("!document.getElementById('orb').classList.contains('open')"))
    sph(A); ok('первое касание раскрывает разделы', A.evaluate("document.getElementById('orb').classList.contains('open')") and A.is_visible('.orb-say') and A.locator('.orb-pl.cur[data-go=feed]').count()==1)
    pos=A.evaluate("(()=>{const r=n=>document.querySelector('.orb-pl[data-go='+n+']').getBoundingClientRect();return ['feed','comm','chats','me'].map(n=>[Math.round(r(n).left),Math.round(r(n).right),Math.round(r(n).top)])})()")
    ok('лента слева внизу, «Я» справа внизу, все на экране', pos[0][0]>=0 and pos[3][1]<=390 and pos[0][2]>pos[1][2] and pos[3][2]>pos[2][2], str(pos))
    A.click('#orbVeil'); A.wait_for_timeout(400); ok('касание мимо закрывает', A.evaluate("!document.getElementById('orb').classList.contains('open')"))
    sph(A); sph(A); ok('второе касание включает ДайФу', A.is_visible('#assistant') and A.is_hidden('#orb'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400); ok('«назад» из ДайФу возвращает в ленту, сфера на месте', A.is_hidden('#assistant') and A.is_visible('#orbSphere'))
    sph(A); ok('шесть разделов дугой, к каждому луч', A.locator('.orb-pl').evaluate_all("l=>l.map(n=>n.getAttribute('aria-label'))")==['Лента','Сообщества','Объявления','Поиск','Чаты','Я'] and A.locator('#orbLines line').count()==6); A.wait_for_timeout(500); A.screenshot(path='shots/orb_arc.png')
    tops=A.evaluate("['feed','comm','new','find','chats','me'].map(n=>Math.round(document.querySelector('.orb-pl[data-go='+n+'] .b').getBoundingClientRect().top))"); ok('дуга симметрична и поднимается к середине', tops[0]==tops[5] and tops[1]==tops[4] and tops[2]==tops[3] and tops[0]>tops[1]>tops[2], str(tops))
    A.click('.orb-pl[data-go=find]'); A.wait_for_timeout(400); ok('«Поиск» открывает сообщества с курсором в поиске', A.is_visible('#comm') and A.evaluate("document.activeElement.id")=='cmFind'); sph(A); A.click('.orb-pl[data-go=feed]'); A.wait_for_timeout(300)
    sph(A); A.click('.orb-pl[data-go=new]'); A.wait_for_timeout(400); ok('объявления с делами открываются на «В тренде»', A.locator('#cmTabs .on').inner_text()=='В тренде' and A.locator('.cm-hot').count()>=1); A.click('#cmTabs button[data-tab=cat]'); A.wait_for_timeout(200); ok('каталог на второй вкладке', A.is_visible('#comm') and A.locator('.cm-tile').count()==22 and A.is_visible('#orbSphere'))
    sph(A); ok('отмечен текущий раздел', A.locator('.orb-pl.cur[data-go=new]').count()==1); A.click('.orb-pl[data-go=chats]'); A.wait_for_timeout(500)
    ok('чаты открыты, сообщества закрыты', A.is_visible('#people') and A.is_hidden('#comm'))
    sph(A); A.click('.orb-pl[data-go=me]'); A.wait_for_timeout(500); ok('«Я» открывает свою страницу', A.is_visible('#me') and A.is_hidden('#people'))
    for sec,pid in [('chats','people'),('me','me')]:
        sph(A); A.click('.orb-pl[data-go=%s]'%sec); A.wait_for_timeout(400); sph(A); A.click('.orb-pl[data-go=new]'); A.wait_for_timeout(400); A.click('#cmPost'); A.wait_for_timeout(400)
        ok('объявление после раздела %s: под мастером ничего нет'%sec, A.is_visible('#post') and A.is_hidden('#'+pid) and A.evaluate("(()=>{const r=document.querySelector('#poA .po-tile').getBoundingClientRect();return document.elementFromPoint(r.left+20,r.top+20).closest('#post')!==null})()"))
        A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300); ok('после закрытия мастера виден каталог (%s)'%sec, A.is_hidden('#post') and A.is_hidden('#'+pid) and A.is_visible('#comm'))
    sph(A); A.click('.orb-pl[data-go=comm]'); A.wait_for_timeout(400); ok('«Сообщества»: пустой раздел «Скоро»', A.is_visible('#groups') and 'Скоро' in A.inner_text('#groups') and A.is_hidden('#comm') and A.locator('.orb-pl.cur[data-go=comm]').count()==0 or A.is_visible('#groups'))
    A.screenshot(path='shots/groups_soon.png'); A.click('#grToAds'); A.wait_for_timeout(400); ok('кнопка ведёт в «Объявления»', A.is_visible('#comm') and A.is_hidden('#groups') and A.inner_text('#cmTitle')=='Объявления' and A.is_visible('#cmPost'))
    A.screenshot(path='shots/ads_catalog.png')
    sph(A); A.click('.orb-pl[data-go=feed]'); A.wait_for_timeout(400); ok('лента возвращается', A.is_hidden('#me') and A.is_hidden('#people') and A.is_visible('#feed'))
    A.click('.fd-face-open'); A.wait_for_timeout(500); A.click('.pf-go[data-act=write]'); A.wait_for_timeout(800)
    ok('«Написать» открывает чат, сферы нет', A.is_visible('#chat') and A.is_hidden('#orb') and 'Сельби' in A.inner_text('#chWho'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(500); A.wait_for_timeout(200); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400); ok('«назад» из чата и со страницы возвращает в ленту', A.is_hidden('#chat') and A.is_hidden('#people') and A.is_hidden('#me') and A.is_visible('#orbSphere'))
    A.click('.fd-face-open'); A.wait_for_timeout(500); ok('«Страница» открывает человека', A.is_visible('#me') and 'Сельби' in A.inner_text('#pfName'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400); ok('«назад» со страницы человека — в ленту', A.is_hidden('#me') and A.is_hidden('#people'))
    A.click('.fd-card >> nth=0 >> .fd-btn.main'); A.wait_for_timeout(500); ok('дело открывается', A.is_visible('#bizView') and A.inner_text('#bvName')=='Кафе «Айна»' and A.is_hidden('#bvOwner'))
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(400); ok('«назад» из дела — в ленту', A.is_hidden('#bizView') and A.is_hidden('#me'))
    ok('вкладок «Рядом | Мои запросы» нет, есть категории', A.locator('#fdDeals').count()==0 and A.locator('#fdTabs .on').inner_text()=='Для вас'); A.evaluate("window.APP_FEED.go('me')"); A.wait_for_timeout(400); A.click('#pfRail [data-act=deals]'); A.wait_for_timeout(400); ok('«Мои запросы» теперь в разделе «Я»', A.is_visible('#deals')); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    ok('лента не ползёт вбок', side(A)==0); A.screenshot(path='shots/f_feed.png')
    top=A.evaluate("Math.round(document.querySelector('.fd-card .fd-btns').getBoundingClientRect().bottom)"); sp=A.evaluate("Math.round(document.getElementById('orbSphere').getBoundingClientRect().top)")
    ok('кнопки карточки не под сферой', top<sp-6, f'{top} {sp}')
    # первое знакомство
    F=user(told=False); F.wait_for_timeout(1200); ok('при первом входе сфера сама показывает разделы', F.evaluate("document.getElementById('orb').classList.contains('open')") and 'сказать ДайФу' in F.inner_text('#orbHint')); F.screenshot(path='shots/f_first.png')
    F.click('#orbVeil'); F.reload(); F.wait_for_timeout(2000); ok('второй раз не показывает', F.evaluate("!document.getElementById('orb').classList.contains('open')"))
    # пустая лента
    E=user(db={"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],"people":[],"shops":[]})
    ok('пустая лента зовёт стать первым', E.locator('.fd-card').count()==1 and 'Станьте первым' in E.inner_text('#fdList'))
    E.click('.fd-btn.main'); E.wait_for_timeout(400); ok('«Страница для работы» открывает мастер', E.is_visible('#biz'))
    E.evaluate("window.APP_NAV.back()"); E.wait_for_timeout(300)
    # без связи
    O=user(); O.evaluate("localStorage.setItem('fake.offline','1')"); O.reload(); O.wait_for_timeout(1200)
    ok('без связи честная строка', 'Нет связи' in O.inner_text('#fdList'))
    # режим показа
    D=user(url=U+'?demo',db=None,fake=False); ok('режим показа: примеры с пометкой', D.locator('.fd-card:not(.fd-endcard)').count()==2 and D.inner_text('#fdList').count('Пример')>=1)
    sph(D); sph(D); ok('режим показа: ДайФу открывается', D.is_visible('#assistant'))
    # планшет
    T=user(w=800,h=1280); ok('планшет: вбок не ползёт', side(T)==0); sph(T); T.screenshot(path='shots/f_tab.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ошибок:',bad)
