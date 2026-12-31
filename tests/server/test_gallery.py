from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8787','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8787/index.html'; bad=0; errs=[]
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
    def pick(pg,files,wait=3000):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files(files); pg.wait_for_timeout(wait)
    PLAIN='#poA .po-more-b >> text="Просто фото из жизни города"'
    W=['/tmp/alb/p0.jpg','/tmp/alb/p1.jpg','/tmp/alb/p2.jpg','/tmp/alb/p3.jpg']; T=['/tmp/alb/t%d.jpg'%k for k in range(6)]
    A=user(); page(A,'Мерет','meret'); B=user(); sync(A,B); page(B,'Айка','ayka_g')
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300)
    ok('пустой блок: одна большая кнопка и подсказка «0 из 9»', A.is_visible('#poPhoto') and 'Фото: 0 из 9' in A.inner_text('.po-hint'), A.inner_text('.po-hint'))
    pick(A,W[:3]); ok('три фото выбраны разом, первое помечено «Обложка»', A.locator('#poMedia .po-mt').count()==3 and 'Обложка' in A.inner_text('#poMedia .po-mt >> nth=0') and 'Фото: 3 из 9' in A.inner_text('.po-hint'), A.inner_text('.po-hint'))
    pick(A,W[3:]+T,5000); ok('ещё семь: взято только до девяти, с объяснением', A.locator('#poMedia .po-mt').count()==9 and 'до 9 фото' in A.inner_text('#poInfo'), [A.locator('#poMedia .po-mt').count(),A.inner_text('#poInfo')])
    ok('при 9 фото кнопка «Ещё» остаётся для видео', A.is_visible('#poPhoto'))
    A.click('#poMedia .po-mt >> nth=8 >> .po-mx'); A.wait_for_timeout(200); ok('крестик убирает фото', A.locator('#poMedia .po-mt').count()==8)
    A.screenshot(path='shots/gal_pick.png')
    pick(A,'/tmp/alb/clip.mp4',3500); ok('добавлено видео: 8 фото и ролик, обложкой стал кадр ролика', A.locator('#poMedia .po-mt').count()==9 and 'Видео · 6 с' in A.inner_text('#poMedia .po-mt >> nth=0') and 'Обложка' not in A.inner_text('#poMedia') and 'видео: 1 из 1' in A.inner_text('.po-hint'), A.inner_text('#poMedia'))
    A.click('#poMedia .po-mt >> nth=0 >> .po-mx'); A.wait_for_timeout(200); ok('видео убрано, обложка вернулась первому фото', A.locator('#poMedia .po-mt').count()==8 and 'Обложка' in A.inner_text('#poMedia .po-mt >> nth=0'))
    A.fill('#poText','Много фото'); A.click('#poSend'); A.wait_for_timeout(3500)
    d=D(A); post=[x for x in d['posts'] if x.get('body')=='Много фото']; files=json.loads(A.evaluate("localStorage.getItem('fake.files')"))
    ok('публикация сохранена: обложка и 7 фото', len(post)==1 and len(post[0].get('pics',[]))==7 and post[0]['photo'].endswith('.jpg'), post)
    ok('все 8 файлов в хранилище, каждое фото до 1600 по длинной стороне и легче 1 МБ', sum(1 for k in files if k.startswith('posts:'))==8 and all(files[k][0]<1000000 for k in files) and '1600x1200' in post[0]['photo'], [post[0]['photo'],[files[k][0] for k in files]])
    A.wait_for_timeout(1200)
    g=A.evaluate("(()=>{var c=document.querySelector('.fd-many');if(!c)return null;var s=c.querySelector('.fd-strip');return {slides:s.children.length,cnt:c.querySelector('.fd-count').innerText,wide:s.querySelectorAll('.fd-slide.wide').length,bk:s.querySelectorAll('img.bk').length,w:s.clientWidth,sw:s.scrollWidth}})()")
    ok('в ленте: 8 слайдов, счётчик «1 / 8», широкие фото с размытой подложкой', g and g['slides']==8 and g['cnt']=='1 / 8' and g['wide']==4 and g['bk']==8 and g['sw']>=g['w']*8-4, g)
    r=A.evaluate("(()=>{var i=document.querySelector('.fd-many .fd-slide.wide img.fg').getBoundingClientRect();return [Math.round(i.left),Math.round(i.width),innerWidth]})()")
    ok('широкое фото занимает всю ширину экрана', r[0]==0 and r[1]==r[2], r)
    A.evaluate("(()=>{document.querySelectorAll('.fd-many .fd-slide').forEach(function(sl){sl.querySelectorAll('img').forEach(function(i){i.src=sl.classList.contains('wide')?'tests/server/w.jpg':'tests/server/t.jpg'})})})()"); A.wait_for_timeout(700)
    A.screenshot(path='shots/gal_feed1.png')
    A.evaluate("(()=>{var s=document.querySelector('.fd-many .fd-strip');s.scrollTo({left:s.clientWidth*4,behavior:'instant'})})()"); A.wait_for_timeout(500)
    ok('листание вбок меняет счётчик', A.inner_text('.fd-many .fd-count')=='5 / 8', A.inner_text('.fd-many .fd-count')); A.screenshot(path='shots/gal_feed5.png')
    ok('страница не ползёт вбок', A.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")==0)
    # фото + видео
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300); pick(A,T[:2]); pick(A,'/tmp/alb/clip.mp4',3500); A.fill('#poText','Ролик и фото'); A.click('#poSend'); A.wait_for_timeout(3500)
    pv=[x for x in D(A)['posts'] if x.get('body')=='Ролик и фото']
    ok('ролик и два фото: кадр-обложка, ролик и оба фото в списке', len(pv)==1 and pv[0].get('video') and len(pv[0]['pics'])==2, pv)
    A.wait_for_timeout(1500); gv=A.evaluate("(()=>{var c=Array.from(document.querySelectorAll('.fd-many')).filter(x=>x.innerText.indexOf('Ролик и фото')>=0)[0];return c?{clip:c.classList.contains('fd-clip'),slides:c.querySelector('.fd-strip').children.length,vid:!!c.querySelector('.fd-strip .fd-slide:first-child video'),cnt:c.querySelector('.fd-count').innerText}:null})()")
    ok('в ленте первым идёт ролик, за ним фото', gv and gv['clip'] and gv['slides']==3 and gv['vid'] and gv['cnt']=='1 / 3', gv)
    # удаление чистит все файлы
    before=sum(1 for k in json.loads(A.evaluate("localStorage.getItem('fake.files')")) if k.startswith('posts:'))
    A.evaluate("""(()=>{var c=Array.from(document.querySelectorAll('.fd-many')).filter(x=>x.innerText.indexOf('Много фото')>=0)[0];c.scrollIntoView();})()"""); A.wait_for_timeout(500)
    sel='.fd-many:has-text("Много фото") .fd-side button[aria-label="Удалить публикацию"]'; A.click(sel); A.wait_for_timeout(300); A.click(sel); A.wait_for_timeout(1000)
    after=sum(1 for k in json.loads(A.evaluate("localStorage.getItem('fake.files')")) if k.startswith('posts:'))
    ok('удаление публикации стирает все её 8 фото', before-after==8, [before,after])
    # без файла 39
    A.evaluate("localStorage.setItem('fake.no39','1')"); A.reload(); A.wait_for_timeout(2000); ok('без файла 39 лента загружается', A.locator('.fd-card').count()>0 and 'Нет связи' not in A.inner_text('#fdList'))
    A.click('#fdNew'); A.wait_for_timeout(400); A.click(PLAIN); A.wait_for_timeout(300); pick(A,W[:2]); A.click('#poSend'); A.wait_for_timeout(2500)
    n39=sum(1 for k in json.loads(A.evaluate("localStorage.getItem('fake.files')")) if k.startswith('posts:'))
    ok('без файла 39: подсказка, файлы не оставлены', 'файл 39' in A.inner_text('#poInfo') and n39==after, [A.inner_text('#poInfo'),n39,after])
    A.click('#poMedia .po-mt >> nth=1 >> .po-mx'); A.click('#poSend'); A.wait_for_timeout(2500); ok('без файла 39 одно фото публикуется как раньше', A.is_hidden('#post'))
    T2=user(); T2.set_viewport_size({'width':800,'height':1280}); A.evaluate("localStorage.removeItem('fake.no39')"); sync(A,T2); T2.evaluate("localStorage.removeItem('fake.no39')"); T2.reload(); T2.wait_for_timeout(2500); T2.screenshot(path='shots/gal_tab.png')
    print('ошибки страницы:',errs); bad+=len(errs)
    b.close()
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'BAD %d'%bad)
