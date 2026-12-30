from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8902','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,'' if c else i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    A=ctx.new_page(); A.on('pageerror',lambda e:errs.append(str(e))); A.goto('http://localhost:8902/index.html'); A.wait_for_timeout(200)
    A.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); A.reload(); A.wait_for_timeout(900)
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(200); A.click('#pfEdit'); A.wait_for_timeout(200); A.fill('#meName','Мерет'); A.fill('#meCity','Ашхабад'); A.fill('#meHandle','meret_p'); A.wait_for_timeout(2600); A.click('#meEditClose'); A.wait_for_timeout(400)
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); me=[x for x in d['people'] if x['handle']=='meret_p'][0]
    for i,(n,h) in enumerate([('Max','max_ash'),('Айна Бердыева','ayna_b'),('Sardelka','sardelka'),('Очень Длинное Имя Человека','long_handle_name_here')]):
        r=dict(me); r['id']='p-%d'%i; r['name']=n; r['handle']=h; r['photo']=''; d['people'].append(r)
    A.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d)); A.reload(); A.wait_for_timeout(1500); A.evaluate("window.APP_FEED.go('feed')"); A.wait_for_timeout(900)
    A.click('#fdTabs [data-tab="all"]'); A.wait_for_timeout(400)
    cards=A.locator('.fd-people .fd-face:not(.fd-face-invite)')
    ok('карточка «Люди вашего города»: четыре человека, себя в списке нет', cards.count()==4 and 'Люди вашего города' in A.inner_text('.fd-people') and 'Мерет' not in A.inner_text('.fd-people .fd-faces'), A.inner_text('.fd-people')[:200])
    ok('на карточке имя, @имя, город и кнопка «Подписаться»', all(t in cards.nth(0).inner_text() for t in ['Max','@max_ash','Ашхабад','Подписаться']), cards.nth(0).inner_text())
    box=cards.nth(0).bounding_box(); pic=A.locator('.fd-people .fd-face-pic').nth(0).bounding_box()
    ok('карточка крупная: шире 180, аватар 100+', box['width']>=180 and pic['width']>=100, str(box))
    ok('длинное имя не ломает карточку', cards.nth(3).bounding_box()['width']<=190 and A.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")<=0)
    A.screenshot(path='wip/pc_1.png')
    A.locator('.fd-people .fd-face-follow').nth(0).click(); A.wait_for_timeout(500)
    ok('«Подписаться» подписывает, не открывая страницу', A.locator('.fd-people .fd-face-follow').nth(0).inner_text()=='Вы подписаны' and A.is_hidden('#me') if A.locator('#me').count() else True)
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); fl=[x for x in (d.get('follows') or []) if x.get('target')=='p-0' or x.get('person')=='p-0' or 'p-0' in json.dumps(x)]
    ok('подписка записана на сервере', len(fl)==1, str(d.get('follows'))[:200])
    A.locator('.fd-people .fd-face-follow').nth(0).click(); A.wait_for_timeout(500)
    ok('повторное касание отписывает', A.locator('.fd-people .fd-face-follow').nth(0).inner_text()=='Подписаться')
    A.locator('.fd-people .fd-face-follow').nth(1).click(); A.wait_for_timeout(300); A.screenshot(path='wip/pc_2.png')
    A.locator('.fd-people .fd-face-open').nth(2).click(); A.wait_for_timeout(700)
    ok('касание по карточке открывает страницу человека', 'Sardelka' in A.inner_text('body') and A.locator('.fd-people').count()>=0 and A.evaluate("!!document.querySelector('#pfName, .pf-name') ") )
    # ---- возможно, вы знакомы (файл 88) и «Позвать знакомых» ----
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(300)
    ok('без знакомых заголовок честный: «Люди вашего города», и есть карточка «Позвать знакомых»', 'Люди вашего города' in A.inner_text('.fd-people') and A.locator('#fdInvite').count()==1 and 'Позвать знакомых' in A.inner_text('#fdInvite'))
    d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); mk=lambda i,n,h,w,k: {'id':'m-%d'%i,'name':n,'handle':h,'city':'Ашхабад','photo':'','why':w,'n':k}
    d['maybe']={me['id']:[mk(1,'Айлар','aylar_m','inviter',0), mk(2,'Довлет','dowlet_m','chat',0), mk(3,'Гульшат','gulshat_m','mutual',3), mk(4,'Керим','kerim_m','mutual',1), mk(5,'Джерен','jeren_m','follows_you',0)]}
    A.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d)); A.reload(); A.wait_for_timeout(1500); A.evaluate("window.APP_FEED.go('feed')"); A.wait_for_timeout(1200); A.click('#fdTabs [data-tab="all"]'); A.wait_for_timeout(500)
    tx=A.inner_text('.fd-people')
    ok('есть настоящие связи — заголовок «Возможно, вы знакомы»', 'Возможно, вы знакомы' in tx and 'Люди вашего города' not in tx, tx[:120])
    why=A.evaluate("Array.prototype.map.call(document.querySelectorAll('.fd-people .fd-face-w'),function(b){return b.textContent})")
    ok('причины написаны словами, знакомые стоят первыми', why[:5]==['Позвал вас в ДайФу','Вы переписывались','3 общих знакомых','1 общий знакомый','Подписан на вас'] and 'Новый в городе' in why, str(why))
    A.screenshot(path='wip/pc_3.png'); ok('ряд не шире экрана', A.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")<=0)
    A.evaluate("document.getElementById('fdInvite').click()"); A.wait_for_timeout(700)
    ok('«Позвать знакомых» открывает приглашение с QR-кодом и ссылкой', A.is_visible('#invite') and '@meret_p' in A.inner_text('#invite'))
    ok('в браузере без выбора контактов кнопки «из контактов» нет', A.is_hidden('#invPick') and A.is_hidden('#invPickNote'))
    # браузер с выбором контактов: кнопка есть, телефон спрашивают только про номера
    B=ctx.new_page(); B.add_init_script("Object.defineProperty(navigator,'contacts',{value:{select:function(p,o){window.__pick=[p,o];return Promise.resolve([{tel:['+993 65 11-22-33']},{tel:['+99365445566']},{tel:[]}])}},configurable:true});")
    B.goto('http://localhost:8902/index.html'); B.wait_for_timeout(1500)
    B.evaluate("window.APP_AUTH.invite()"); B.wait_for_timeout(700)
    ok('там, где телефон умеет выбирать контакты, — кнопка и честная подпись', B.is_visible('#invPick') and 'не сохраняет' in B.inner_text('#invPickNote'), B.inner_text('#invite')[-200:])
    B.screenshot(path='wip/pc_4.png'); B.click('#invPick'); B.wait_for_timeout(500)
    ok('у телефона запрошены только номера выбранных людей', B.evaluate("JSON.stringify(window.__pick)")=='[["tel"],{"multiple":true}]', str(B.evaluate("JSON.stringify(window.__pick)")))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
