from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8889','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8889/index.html'; bad=0; errs=[]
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
    def tap(pg,text): pg.click(f':is(#poA .po-opt, #poA .po-tr.u) >> text="{text}"'); pg.wait_for_timeout(180)
    A=user(); page(A,'Мерет','meret'); B=user(); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    A.evaluate("window.APP_ADS.open({topic:'masters',comm:'Мастера по дому',sub:'Электрики'})"); A.wait_for_timeout(400)
    for x in ['Предлагаю услугу','Повесить люстру','Сегодня','Материалы мастера','Даю гарантию','Выезд к клиенту','3–5 лет']: tap(A,x)
    A.fill('#poIn','80'); A.click('#poSend'); A.wait_for_timeout(300)
    # ---- правила текста: без видео подсказка, с видео счётчик до 80 ----
    ok('под описанием сразу правило: без номера и ссылок', 'Без номера телефона и ссылок' in A.inner_text('#poCount'), A.inner_text('#poCount'))
    A.fill('#poText','Звоните +993 65 12 34 56'); A.wait_for_timeout(150); ok('номер телефона: предупреждение сразу при вводе', 'Номер телефона' in A.inner_text('#poCount') and 'warn' in A.get_attribute('#poCount','class'))
    A.click('#poSend'); A.wait_for_timeout(400); ok('с номером объявление не публикуется', len(D(A).get('posts',[]))==0 and 'Номер телефона' in A.inner_text('#poInfo'), A.inner_text('#poInfo'))
    for bt in ['мой сайт master.tm','пишите t.me/master','инстаграм @master_tm','https://example.com']:
        A.fill('#poText',bt); A.wait_for_timeout(120); A.click('#poSend'); A.wait_for_timeout(300)
        ok('ссылка не проходит: '+bt, len(D(A).get('posts',[]))==0 and 'Ссылки' in A.inner_text('#poInfo'), A.inner_text('#poInfo'))
    A.fill('#poText','Работаю с 9.00 до 18.00. Пробег 120 000 км, цена 25 000.'); A.wait_for_timeout(150); ok('обычные числа и точки не считаются номером и ссылкой', 'warn' not in (A.get_attribute('#poCount','class') or ''), A.inner_text('#poCount'))
    pick(A,'/tmp/alb/clip.mp4',3000)
    ok('с видео описание стало короткой строкой со счётчиком', '80 знаков' in A.get_attribute('#poText','placeholder') and 'из 80' in A.inner_text('#poCount'), A.inner_text('#poCount'))
    A.fill('#poText','я'*81); A.wait_for_timeout(150); ok('81 знак: счётчик красный', '81 из 80' in A.inner_text('#poCount') and 'warn' in A.get_attribute('#poCount','class'))
    A.click('#poSend'); A.wait_for_timeout(400); ok('длинная подпись с видео не публикуется', len(D(A).get('posts',[]))==0 and 'до 80 знаков' in A.inner_text('#poInfo'), A.inner_text('#poInfo'))
    A.fill('#poText','Торг уместен, выезд в день заявки'); A.wait_for_timeout(150); A.click('#poSend'); A.wait_for_timeout(2500)
    ad=D(A)['posts'][0]; ok('объявление с видео опубликовано', ad.get('video') and ad['body']=='Торг уместен, выезд в день заявки', str(ad)[:160])
    # ---- подпись поверх видео в ленте ----
    sync(A,B); B.reload(); B.wait_for_timeout(1500)
    cap=B.locator('#feed .fd-ad .fd-cap').first
    lines=[cap.locator(q).inner_text() for q in ['.fd-cap-t','.fd-cap-p','.fd-cap-k','.fd-cap-n']]
    ok('подпись: название, цена, главное одной строкой, строка от себя', lines[0]=='Повесить люстру' and lines[1]=='от 80 TMT' and 'Ашхабад' in lines[2] and 'Сегодня' in lines[2] and lines[3]=='Торг уместен, выезд в день заявки', lines)
    g=B.evaluate("""(()=>{var c=document.querySelector('#feed .fd-ad'),r=c.querySelector('.fd-cap').getBoundingClientRect(),k=c.getBoundingClientRect(),s=c.querySelector('.fd-side').getBoundingClientRect(),bg=getComputedStyle(c.querySelector('.fd-cap')).backgroundColor;
      var vis=function(q){var e=c.querySelector(q);return !!e&&e.getBoundingClientRect().height>0};
      return {left:Math.round(r.left-k.left),bottomGap:Math.round(k.bottom-r.bottom),top:Math.round(r.top-k.top),h:Math.round(r.height),cardH:Math.round(k.height),right:Math.round(r.right),side:Math.round(s.left),bg:bg,facts:vis('.fd-facts'),who:vis('.fd-who'),body:vis('.fd-body'),btns:Array.prototype.filter.call(c.querySelectorAll('.fd-btns .fd-btn'),function(b){return b.getBoundingClientRect().height>0}).map(function(b){return b.textContent})}})()""")
    ok('подпись в левом нижнем углу', g['left']<=24 and g['top']>g['cardH']*0.55, g)
    ok('подпись не выше четверти экрана и не заходит под кнопки справа', g['h']<=g['cardH']*0.25 and g['right']<=g['side'], (g['h'],g['cardH'],g['right'],g['side']))
    ok('подложка полупрозрачная: видео просвечивает', 'rgba' in g['bg'] and float(g['bg'].split(',')[-1].strip(' )'))<0.6, g['bg'])
    ok('в ленте остались только подпись и одна кнопка «Написать»', not g['facts'] and not g['who'] and not g['body'] and g['btns']==['Написать'], g); B.screenshot(path='shots/adcap_feed.png')
    side=B.locator('#feed .fd-ad .fd-side').first
    ok('справа, как в TikTok: автор, лайк, комментарии, избранное, поделиться', all(side.locator('[aria-label="%s"]'%n).count()==1 for n in ['Нравится','Комментарии','В избранное','Поделиться']) and side.locator('.fd-author, .fd-follow').count()>=1)
    cap.click(); B.wait_for_timeout(600)
    ok('нажатие на подпись открывает полное объявление со всеми сведениями', B.is_visible('#adView') and B.locator('#adBody .fd-facts .fd-fact').count()>=5 and B.is_hidden('#adBody .fd-cap') and 'Страница' in B.inner_text('#adBody .fd-btns'), B.locator('#adBody .fd-facts .fd-fact').count()); B.screenshot(path='shots/adcap_page.png')
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    # ---- переслать другу ----
    C=user(); sync(B,C); page(C,'Берды','berdy_k'); sync(C,B); B.reload(); B.wait_for_timeout(1300)
    B.locator('#feed .fd-ad [aria-label="Поделиться"]').first.click(); B.wait_for_timeout(700)
    ok('«Поделиться» открывает «Переслать другу»; чатов ещё нет', B.is_visible('#fdSend') and 'Чатов пока нет' in B.inner_text('#fdSendList') and 'TikTok' in B.inner_text('#fdSendOut'), B.inner_text('#fdSend')[:120])
    B.evaluate("window.__sh=[];navigator.canShare=function(d){return !!(d&&d.files&&d.files.length)};navigator.share=function(d){window.__sh.push((d.files||[]).length);return Promise.resolve()};Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__clip=t;return Promise.resolve()}},configurable:true})")
    B.click('#fdSendOut'); B.wait_for_timeout(1500); ok('«В другое приложение» отдаёт ролик файлом', B.is_hidden('#fdSend') and B.evaluate("window.__sh")==[1])
    cid=[x['id'] for x in D(B)['people'] if x['handle']=='berdy_k'][0]
    B.evaluate("window.APP_CHAT.openWith(%s)"%json.dumps({'id':cid,'name':'Берды','handle':'berdy_k'})); B.wait_for_timeout(700); B.fill('#chText','Привет'); B.click('#chSend'); B.wait_for_timeout(700); B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(300)
    B.evaluate("window.APP_FEED.go('feed')"); B.wait_for_timeout(500); B.locator('#feed .fd-ad [aria-label="Поделиться"]').first.click(); B.wait_for_timeout(800)
    ok('в списке появился собеседник', B.locator('.fd-send-row').count()==1 and 'Берды' in B.inner_text('.fd-send-row')); B.screenshot(path='shots/adcap_send.png')
    B.click('.fd-send-row'); B.wait_for_timeout(800)
    msg=[m for m in D(B)['messages'] if '?p=' in (m.get('text') or '')]
    ok('одно касание: объявление ушло другу в чат', len(msg)==1 and ad['id'] in msg[0]['text'] and 'Повесить люстру' in msg[0]['text'] and 'Отправлено' in B.inner_text('.fd-send-row'), str(msg)[:160])
    B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(200); ok('«назад» закрывает окно пересылки', B.is_hidden('#fdSend'))
    sync(B,C); C.reload(); C.wait_for_timeout(1300); bid=[x['id'] for x in D(C)['people'] if x['handle']=='ayka_g'][0]
    C.evaluate("window.APP_CHAT.openWith(%s)"%json.dumps({'id':bid,'name':'Айка','handle':'ayka_g'})); C.wait_for_timeout(900)
    ok('у друга в чате не голая ссылка, а название и «Открыть объявление»', C.locator('.ch-adlink').count()==1 and 'Повесить люстру' in C.inner_text('.ch-adlink') and '?p=' not in C.inner_text('#chLog'), C.inner_text('#chLog')[-120:]); C.screenshot(path='shots/adcap_chat.png')
    C.click('.ch-adlink'); C.wait_for_timeout(1200)
    top=C.evaluate("(()=>{var e=document.elementFromPoint(innerWidth/2,innerHeight/3);return e&&e.closest('section')?e.closest('section').id:''})()")
    ok('касание открывает объявление поверх чата', C.is_visible('#adView') and C.is_hidden('#chat') and 'Повесить люстру' in C.inner_text('#adBody') and C.locator('#adBody video').count()==1, top)
    C.evaluate("window.APP_NAV.back()"); C.wait_for_timeout(400); ok('«назад» возвращает в чат', C.is_hidden('#adView') and C.is_visible('#chat'))
    # ---- планшет ----
    T=user(w=800,h=1280); T.evaluate("([d])=>{localStorage.setItem('fake.db',d)}",[A.evaluate("localStorage.getItem('fake.db')")]); page(T,'Планшет','tablet'); T.reload(); T.wait_for_timeout(1500)
    gt=T.evaluate("(()=>{var c=document.querySelector('#feed .fd-ad'),r=c.querySelector('.fd-cap').getBoundingClientRect(),k=c.getBoundingClientRect(),s=c.querySelector('.fd-side').getBoundingClientRect();return {left:Math.round(r.left-k.left),top:Math.round(r.top-k.top),h:Math.round(r.height),cardH:Math.round(k.height),right:Math.round(r.right),side:Math.round(s.left),over:document.documentElement.scrollWidth-innerWidth}})()")
    ok('планшет: подпись в левом нижнем углу, вбок не ползёт', gt['left']<=40 and gt['top']>gt['cardH']*0.55 and gt['right']<=gt['side'] and gt['over']==0, gt); T.screenshot(path='shots/adcap_tab.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'ошибок: %d'%bad)
