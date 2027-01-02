from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8885','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8885/index.html'; bad=0; errs=[]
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
    def user(extra=''):
        ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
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
    A=user(); page(A,'Мерет','meret'); B=user(); sync(A,B); page(B,'Айка','ayka_g')
    # 1) самый старый: ролик
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300); pick(A,'/tmp/alb/clip.mp4',3000); A.fill('#poText','Ролик из мастерской'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(2500)
    # 2) фото
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300); photo(A); A.fill('#poText','Фото двора'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(2000)
    # 3) самое новое: объявление без фото и видео
    A.evaluate("window.APP_ADS.open({topic:'masters',comm:'Мастера по дому',sub:'Сантехники'})"); A.wait_for_timeout(400)
    for x in ['Предлагаю услугу','Устранить протечку']: tap(A,x)
    for _ in range(5): A.click('#poSkip'); A.wait_for_timeout(150)
    A.fill('#poIn','100'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(300); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1500)
    # 4) объявление с видео
    A.evaluate("window.APP_ADS.open({topic:'masters',comm:'Мастера по дому',sub:'Электрики'})"); A.wait_for_timeout(400)
    for x in ['Предлагаю услугу','Повесить люстру']: tap(A,x)
    for _ in range(5): A.click('#poSkip'); A.wait_for_timeout(150)
    A.fill('#poIn','80'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(300); pick(A,'/tmp/alb/clip.mp4',3000); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(2500)
    d=D(A); posts=d['posts']; bare=[x for x in posts if 'Сантехники' in (x.get('sub') or '')][0]; vad=[x for x in posts if 'Электрики' in (x.get('sub') or '')][0]
    ok('четыре публикации созданы: ролик, фото, объявление с картинкой раздела, объявление с видео', len(posts)==4 and bool(bare.get('photo')) and ['_illus','1'] in bare.get('facts',[]) and not bare.get('video') and vad.get('video'), [(x.get('sub'),bool(x.get('photo')),bool(x.get('video'))) for x in posts])
    sync(A,B); B.reload(); B.wait_for_timeout(1500)
    cards=B.evaluate("Array.prototype.map.call(document.querySelectorAll('#feed .fd-post'),function(c){return [!!c.querySelector('video'), c.innerText.slice(0,60).replace(/\\n/g,' ')]})")
    ok('лента: сначала всё с видео, даже если оно старше', len(cards)==3 and cards[0][0] and cards[1][0] and not cards[2][0], cards)
    ok('объявление без фото и видео в ленту не попало', not any('Устранить протечку' in c[1] for c in cards) and B.locator('#feed .fd-post').count()==3)
    B.evaluate("window.APP_COMM.shelf('masters','Мастера по дому','Сантехники')"); B.wait_for_timeout(600)
    ok('в каталоге оно на своей полке', 'Устранить протечку' in B.inner_text('#comm'), B.inner_text('#comm')[:120]); B.reload(); B.wait_for_timeout(1500)
    A.reload(); A.wait_for_timeout(1500)
    ok('автор своё объявление без фото в ленте видит', A.locator('#feed .fd-post').count()==4 and 'Устранить протечку' in A.inner_text('#feed'))
    # ---- «Поделиться» у видео отдаёт сам ролик и кладёт подпись со ссылкой в буфер ----
    SHARE="""()=>{window.__sh=[];window.__clip='';navigator.canShare=function(d){return !!(d&&d.files&&d.files.length)};navigator.share=function(d){window.__sh.push({files:(d.files||[]).map(function(f){return [f.name,f.type,f.size]}),text:d.text||'',url:d.url||''});return Promise.resolve()};
      Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__clip=t;return Promise.resolve()}},configurable:true});}"""
    B.evaluate(SHARE); vc=B.locator('#feed .fd-post:has(video)').first; vc.locator('[aria-label="Поделиться"]').click(); B.wait_for_timeout(600); B.click('#fdSendOut'); B.wait_for_timeout(1500)
    sh=B.evaluate("window.__sh"); clip=B.evaluate("window.__clip")
    ok('ролик уходит файлом', len(sh)==1 and len(sh[0]['files'])==1 and sh[0]['files'][0][0].startswith('sam-video.') and sh[0]['files'][0][2]>1000, sh)
    ok('подпись со ссылкой на публикацию скопирована в буфер', '?p=' in clip and 'в приложении DaiFu' in clip, clip)
    link=clip.split(': ')[-1].strip()
    B.evaluate("window.__sh=[]"); B.locator('#feed .fd-post:not(:has(video))').first.locator('[aria-label="Поделиться"]').click(); B.wait_for_timeout(600); B.click('#fdSendOut'); B.wait_for_timeout(500); sh=B.evaluate("window.__sh")
    ok('у фото уходит ссылка на эту публикацию, без файла', len(sh)==1 and sh[0]['files']==[] and '?p=' in sh[0]['url'], sh)
    # ---- своё объявление с видео: кнопка «Видео для TikTok» ----
    A.evaluate(SHARE); mine=A.locator('#feed .fd-ad:has(video)').first
    ok('у своего объявления с видео кнопка «Видео для TikTok»', 'Видео для TikTok' in mine.inner_text(), mine.inner_text()[:120])
    mine.locator('.fd-btn >> text="Видео для TikTok"').click(); A.wait_for_timeout(1500); sh=A.evaluate("window.__sh")
    ok('кнопка отдаёт ролик и подпись', len(sh)==1 and len(sh[0]['files'])==1 and vad['id'] in A.evaluate("window.__clip"), sh)
    ok('у чужого объявления такой кнопки нет', 'Видео для TikTok' not in B.inner_text('#feed'))
    # ---- человек пришёл по ссылке из описания ролика ----
    C=user(); sync(A,C); page(C,'Гость','guest_1'); C.goto(link); C.wait_for_timeout(2200)
    ok('ссылка открывает приложение сразу на этой публикации', C.is_visible('#adView') and C.locator('#adBody .fd-post').count()==1 and C.locator('#adBody video').count()==1, link)
    ok('адрес очищен: «назад» и обновление не открывают её снова', '?p=' not in C.url); C.screenshot(path='shots/videofeed_link.png')
    C.goto(link.split('?')[0]+'?p=p000000000'); C.wait_for_timeout(2200); ok('ссылка на снятую публикацию: лента без пустого окна', C.is_hidden('#adView') and C.locator('#feed .fd-post').count()>=3)
    B.screenshot(path='shots/videofeed.png')
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'ошибок: %d'%bad)
