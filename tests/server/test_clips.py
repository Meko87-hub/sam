from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8785','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8785/index.html'; bad=0; errs=[]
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
    A=user(); page(A,'Мерет','meret'); B=user(); sync(A,B); page(B,'Айка','ayka_g')
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300)
    ok('кнопка выбора: «фото или видео»', 'фото или видео' in A.inner_text('#poPhoto'), A.inner_text('#poPhoto'))
    pick(A,'/tmp/alb/long.mp4',3000); ok('ролик длиннее 60 секунд отклонён с объяснением', '60 секунд' in A.inner_text('#poInfo') and A.locator('#poMedia img').count()==0, A.inner_text('#poInfo'))
    pick(A,'/tmp/alb/clip.mp4',3000)
    ok('ролик выбран: показан кадр и пометка «Видео · 6 с»', A.locator('#poMedia img').count()==1 and 'Видео · 6 с' in A.inner_text('#poMedia'), A.inner_text('#poMedia'))
    A.fill('#poText','Первый ролик'); A.click('#poSend'); A.wait_for_timeout(2500)
    d=D(A); files=json.loads(A.evaluate("localStorage.getItem('fake.files')")); post=[x for x in d['posts'] if x.get('video')]
    ok('публикация с роликом сохранена: путь, длина, обложка', len(post)==1 and post[0]['vdur']==6 and post[0]['video'].endswith('.mp4') and post[0]['photo'].endswith('.jpg') and post[0]['photo'][:32]==post[0]['video'].split('/')[1][:32], post)
    ok('ролик и обложка лежат в хранилище, ролик загружен как есть', files.get('clips:'+post[0]['video'],[0])[0]==2027153 and ('posts:'+post[0]['photo']) in files, [k for k in files])
    A.wait_for_timeout(1500)
    st=A.evaluate("(()=>{var c=document.querySelector('.fd-clip'),v=c&&c.querySelector('video');return c?{run:c.classList.contains('run'),muted:v.muted,paused:v.paused,t:v.currentTime,loop:v.loop,src:!!v.getAttribute('src'),poster:!!v.poster}:null})()")
    ok('в ленте ролик сам играет без звука, по кругу, с обложкой', st and st['run'] and st['muted'] and not st['paused'] and st['t']>0 and st['loop'] and st['poster'], st)
    ok('под роликом подпись и колонка действий', 'Первый ролик' in A.inner_text('.fd-clip') and A.locator('.fd-clip .fd-like').count()==1 and A.is_visible('.fd-clip .fd-sound'))
    A.screenshot(path='shots/clip_feed.png')
    A.click('.fd-clip .fd-sound'); A.wait_for_timeout(300); ok('кнопка звука включает звук', A.evaluate("document.querySelector('.fd-clip video').muted")==False and 'Выключить' in A.get_attribute('.fd-clip .fd-sound','aria-label'))
    A.mouse.click(195,300); A.wait_for_timeout(400); ok('касание ролика ставит на паузу', A.evaluate("document.querySelector('.fd-clip video').paused")==True)
    A.mouse.click(195,300); A.wait_for_timeout(600); ok('второе касание продолжает', A.evaluate("document.querySelector('.fd-clip video').paused")==False)
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(900); ok('открыли другую страницу — ролик замолчал', A.evaluate("document.querySelector('.fd-clip video').paused")==True)
    A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(1200); ok('вернулись в ленту — ролик продолжил', A.evaluate("document.querySelector('.fd-clip video').paused")==False)
    # читатель
    sync(A,B); B.reload(); B.wait_for_timeout(2500)
    stb=B.evaluate("(()=>{var c=document.querySelector('.fd-clip'),v=c&&c.querySelector('video');return c?{run:c.classList.contains('run'),btn:c.querySelector('.fd-btns')?c.querySelector('.fd-btns').innerText:''}:null})()")
    ok('читатель видит ролик и кнопки «Написать» и «Страница» под ним', stb and stb['run'] and 'Написать' in stb['btn'] and 'Страница' in stb['btn'], stb)
    B.click('.fd-clip .fd-btns button >> text="Написать"'); B.wait_for_timeout(800); ok('«Написать» из-под ролика открывает чат с автором', B.is_visible('#chat') and 'Мерет' in B.inner_text('#chName')); B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(500)
    # удаление убирает и файл
    A.click('.fd-clip .fd-side button[aria-label="Удалить публикацию"]'); A.wait_for_timeout(300); A.click('.fd-clip .fd-side button[aria-label="Удалить публикацию"]'); A.wait_for_timeout(900)
    files=json.loads(A.evaluate("localStorage.getItem('fake.files')")); ok('удаление публикации стирает ролик и обложку', not any(k.startswith('clips:') for k in files) and len([x for x in D(A)['posts'] if x.get('video')])==0, list(files))
    # медиа дел в ленте
    A.evaluate("""(()=>{var d=JSON.parse(localStorage.getItem('fake.db')),me=d.people[0].id,t=new Date().toISOString();d.shops=d.shops||[];
      d.shops.push({id:'sh1',owner:me,created_at:t,name:'Автостёкла Мир',kind:'avtosteklo',items:[{t:'Замена стекла',p:'100'}],city:'Ашхабад',area:'Мир 2',mode:'visit',about:'Ставим стёкла за час',hours:'',photo:''});
      d.shop_media=[{id:1,shop:'sh1',owner:me,path:me+'/sh1/a.jpg',thumb:me+'/sh1/a.t.jpg',kind:'photo',w:1600,h:1200,created_at:t},{id:2,shop:'sh1',owner:me,path:me+'/sh1/b.mp4',thumb:me+'/sh1/b.t.jpg',kind:'video',w:720,h:1280,created_at:t}];
      localStorage.setItem('fake.db',JSON.stringify(d))})()""")
    sync(A,B); B.reload(); B.wait_for_timeout(2500)
    mc=B.evaluate("Array.from(document.querySelectorAll('.fd-media')).map(c=>({t:c.querySelector('.fd-who').innerText.replace(/\\n/g,' '),clip:c.classList.contains('fd-clip'),btn:c.querySelector('.fd-btns').innerText,lines:c.querySelectorAll('.fd-line').length}))")
    ok('фото и видео со страницы дела встали в ленту с кнопкой «Открыть страницу»', len(mc)==2 and all('Автостёкла Мир' in x['t'] and 'Открыть страницу' in x['btn'] and x['lines']==1 for x in mc) and sum(x['clip'] for x in mc)==1, mc)
    ok('отдельной карточки дела без медиа уже нет: дело показано через свои фото', B.evaluate("Array.from(document.querySelectorAll('.fd-card')).filter(c=>c.innerText.indexOf('Автостёкла Мир')>=0).length")==2)
    B.screenshot(path='shots/clip_media.png')
    B.click('.fd-media .fd-btns button'); B.wait_for_timeout(700); ok('кнопка открывает страницу дела', B.is_visible('#bizView') and B.inner_text('#bvName')=='Автостёкла Мир'); B.evaluate("window.APP_NAV.back()"); B.wait_for_timeout(400)
    # без файла 38
    A.evaluate("localStorage.setItem('fake.no38','1')"); A.reload(); A.wait_for_timeout(2000)
    ok('без файла 38 лента загружается как раньше', A.locator('.fd-card').count()>0 and 'Нет связи' not in A.inner_text('#fdList'))
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300); pick(A,'/tmp/alb/clip.mp4',3000); A.click('#poSend'); A.wait_for_timeout(2000)
    ok('без файла 38: понятная подсказка, ничего не потеряно и не оставлено в хранилище', 'файл 38' in A.inner_text('#poInfo') and A.is_visible('#post') and not any(k.startswith('posts:') for k in json.loads(A.evaluate("localStorage.getItem('fake.files')"))), A.inner_text('#poInfo'))
    T=user(); T.set_viewport_size({'width':800,'height':1280}); sync(A,T); T.evaluate("localStorage.removeItem('fake.no38')"); T.reload(); T.wait_for_timeout(2500); T.screenshot(path='shots/clip_tab.png')
    print('ошибки страницы:',errs); bad+=len(errs)
    b.close()
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'BAD %d'%bad)
