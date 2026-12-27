from playwright.sync_api import sync_playwright
import subprocess, time
srv=subprocess.Popen(['python3','-m','http.server','8873','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read(); bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':390,'height':844})
    ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto('http://localhost:8873/index.html'); pg.wait_for_timeout(1200)
    r=pg.evaluate("""()=>{var C=window.APP_CARDS,out={};var box=document.createElement('div');box.id='capT';box.style.cssText='position:fixed;left:0;top:0;width:390px;z-index:99999;background:#0B1020;display:grid;gap:8px;padding:8px;box-sizing:border-box';document.body.appendChild(box);
      function add(o,i){var c=C.parse(C.pack(o,i,'Текст',false));var n=C.node(c);box.appendChild(n);var cp=n.querySelector('.cd-cap');return cp?cp.textContent:''}
      out.nw=add('nowruz',21);out.or=add('oraza',25);out.ea=add('easter',42);out.xm=add('xmas',40);out.pics=box.querySelectorAll('img.cd-photo').length;out.eaT=box.children[2].querySelector('.cd-title').textContent;out.eaTxt=C.text('easter','any',0,'Анна');out.bad=C.parse(C.pack('easter',47,'т',false))?1:0;out.kur=C.parse(C.pack('kurban',21,'т',false)).art.photo?1:0;
      out.mom=add('bday',21);out.any=add('bday',20);out.boss=add('ny',35);out.draw=add('bday',0);
      var cp=box.querySelector('.cd-cap'),art=cp.parentNode.getBoundingClientRect(),r=cp.querySelector('b').getBoundingClientRect();out.inside=r.left>=art.left&&r.right<=art.right&&r.bottom<=art.bottom&&r.top>art.top+art.height*0.6;out.fs=getComputedStyle(cp.querySelector('b')).fontSize;return out}""")
    ok('картинка для мамы: надпись «Любимой маме»', r['mom']=='Любимой маме', str(r))
    ok('«Просто поздравить» и рисованные открытки — без надписи', r['any']=='' and r['draw']=='')
    ok('руководителю — «С уважением и благодарностью»', r['boss']=='С уважением и благодарностью')
    ok('надпись внутри картинки, в нижней части', r['inside'], r['fs'])
    ok('Новруз маме и Ораза любимой: картинка с надписью', r['nw']=='Любимой маме' and r['or']=='Моей любимой', str(r))
    ok('Пасха и общая картинка Рождества: картинка без надписи, заголовок «Со Светлой Пасхой!»', r['ea']=='' and r['xm']=='' and r['pics']==4 and r['eaT']=='Со Светлой Пасхой!', str(r))
    ok('текст Пасхи с именем', 'Анна' in r['eaTxt'] and 'Пасх' in r['eaTxt'], r['eaTxt'])
    ok('Курбан-байрам без картинок — рисунок, как раньше', r['kur']==0)
    pg.locator('#capT').screenshot(path='wip/cardcap.png'); ok('ошибок нет', not errs, str(errs[:2]))
finally:
    srv.terminate()
print('плохих:',bad)
