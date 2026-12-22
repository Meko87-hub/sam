"""Полная проверка экранов: проходит приложение как новый пользователь и снимает каждый экран.
Запуск: python3 scripts/audit.py phone|tablet. Снимки: shots/audit/<размер>/NN-имя.png, сводка — shots/audit/<размер>/report.json"""
from playwright.sync_api import sync_playwright
import subprocess, time, json, os, sys
SIZE = sys.argv[1] if len(sys.argv) > 1 else 'phone'
VP = {'phone': (390, 844), 'tablet': (800, 1280), 'small': (360, 700)}[SIZE]
PORT = {'phone': 8851, 'tablet': 8852, 'small': 8853}[SIZE]
OUT = f'shots/audit/{SIZE}'; os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
FAKE = open('sam/tests/server/fake_supabase.js', encoding='utf-8').read()
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '--directory', 'sam'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
U = f'http://localhost:{PORT}/index.html'
report = []; errs = []; n = [0]
CHECK = """(()=>{
  const W=innerWidth,H=innerHeight,out=[];
  const docX=document.documentElement.scrollWidth-document.documentElement.clientWidth;
  if(docX>1) out.push('страница шире экрана на '+docX+'px');
  const vis=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0.05&&e.getClientRects().length};
  const inScroller=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if((s.overflowX==='auto'||s.overflowX==='scroll'||s.overflowX==='hidden')&&p.scrollWidth>p.clientWidth+2)return true;if(s.position==='fixed')break;}return false};
  const nodes=[...document.querySelectorAll('button,a,input,textarea,h1,h2,h3,strong,p,label,span')].filter(vis);
  let off=0; const offs=[];
  for(const e of nodes){const r=e.getBoundingClientRect(); if(r.width<4||r.height<4)continue; if((r.right>W+2||r.left<-2)&&r.bottom>0&&r.top<H&&!inScroller(e)){off++; if(offs.length<4)offs.push((e.id||e.className||e.tagName)+':'+(e.textContent||'').trim().slice(0,24));}}
  if(off) out.push('за краем экрана: '+off+' '+JSON.stringify(offs));
  /* текст, обрезанный без многоточия */
  const cut=[];
  for(const e of nodes){ if(e.children.length) continue; const s=getComputedStyle(e); if(s.textOverflow==='ellipsis') continue; if(e.scrollWidth>e.clientWidth+3&&s.overflow!=='visible'&&e.clientWidth>0) cut.push((e.id||e.className)+':'+e.textContent.trim().slice(0,24)); }
  if(cut.length) out.push('обрезан текст: '+JSON.stringify(cut.slice(0,4)));
  /* мелкие кнопки */
  const small=[...document.querySelectorAll('button')].filter(vis).filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.top<H&&r.bottom>0&&(r.width<32||r.height<32)}).map(b=>(b.id||b.className||'')+':'+(b.getAttribute('aria-label')||b.textContent.trim()).slice(0,18));
  if(small.length) out.push('кнопки меньше 32px: '+JSON.stringify(small.slice(0,5)));
  return out;
})()"""


def shot(pg, name, note=''):
    n[0] += 1
    fn = f'{OUT}/{n[0]:02d}-{name}.png'
    try:
        pg.wait_for_timeout(350); pg.screenshot(path=fn)
        issues = pg.evaluate(CHECK)
    except Exception as e:
        issues = ['не снялось: ' + str(e)[:120]]
    report.append({'n': n[0], 'name': name, 'issues': issues, 'errs': list(errs), 'note': note}); errs.clear()
    print(f'{n[0]:02d} {name}: ' + ('; '.join(issues) if issues else 'ок'))


def step(name, fn):
    try:
        fn()
    except Exception as e:
        report.append({'n': None, 'name': name, 'issues': ['шаг упал: ' + str(e).split('\n')[0][:160]], 'errs': list(errs)}); errs.clear()
        print('!! ' + name + ': ' + str(e).split('\n')[0][:160])


try:
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])

        def ctx_page(extra=''):
            ctx = b.new_context(viewport={'width': VP[0], 'height': VP[1]}, has_touch=True, device_scale_factor=1)
            ctx.route('**/js/vendor/supabase.js*', lambda r: r.fulfill(body=FAKE, content_type='application/javascript'))
            ctx.add_init_script("""Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:function(c){return Promise.resolve({getTracks:function(){return [{stop:function(){}}];},getAudioTracks:function(){return [{stop:function(){},enabled:true}]},getVideoTracks:function(){return c.video?[{stop:function(){},enabled:true}]:[]}});},enumerateDevices:function(){return Promise.resolve([])}},configurable:true});""")
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            pg.goto(U); pg.wait_for_timeout(300)
            pg.evaluate("localStorage.setItem('orb.told','true');localStorage.setItem('nav.told','true');" + extra)
            pg.reload(); pg.wait_for_timeout(1400); return pg

        def back(pg, k=1):
            for _ in range(k): pg.evaluate('window.APP_NAV.back()'); pg.wait_for_timeout(250)

        # ---------- второй человек: собеседник с публикацией ----------
        B = ctx_page()
        B.evaluate("document.getElementById('meBtn').click()"); B.wait_for_timeout(300); B.click('#pfEdit'); B.wait_for_timeout(200)
        B.fill('#meName', 'Айлар'); B.fill('#meCity', 'Ашхабад'); B.fill('#meHandle', 'aylar'); B.wait_for_timeout(2300); B.click('#meEditClose'); back(B)
        dbB = B.evaluate("localStorage.getItem('fake.db')")

        # ---------- новый пользователь ----------
        A = ctx_page("localStorage.setItem('auth.test','true');localStorage.setItem('fake.db'," + json.dumps(dbB) + ");")
        shot(A, 'вход-номер')
        (A.is_visible('#auNew') and A.click('#auNew')); (A.is_visible('#auPhone') or A.click('#auTabs [data-m=phone]')); A.fill('#auPhone', '65123456'); A.check('#auTerms'); shot(A, 'вход-номер-заполнен')
        step('условия', lambda: (A.click('#auTermsOpen'), A.wait_for_timeout(700), shot(A, 'условия'), back(A)))
        A.click('#auGo'); A.wait_for_timeout(700); shot(A, 'вход-код')
        A.fill('#auOtp', '123456'); A.wait_for_timeout(900); shot(A, 'вход-место')
        step('место', lambda: (A.click('#auRegion .au-chip >> text=Марыйский велаят'), A.wait_for_timeout(150), A.click('#auCity .au-chip >> text=Мары'), A.wait_for_timeout(150), A.click('#auDone'), A.wait_for_timeout(1000)))
        shot(A, 'разрешения')
        step('разрешения', lambda: (A.click('#auPermSkip') if A.is_visible('#auPermSkip') else None, A.wait_for_timeout(1200)))
        shot(A, 'главный-после-входа')
        step('страница', lambda: (A.is_visible('#meEdit') or (A.evaluate("document.getElementById('meBtn').click()"), A.wait_for_timeout(300), A.click('#pfEdit')), A.wait_for_timeout(300), shot(A, 'изменить-страницу'),
                                  A.fill('#meName', 'Мерет'), A.fill('#meHandle', 'meret'), A.fill('#meCity', 'Мары'), A.wait_for_timeout(2300), A.click('#meEditClose'), A.wait_for_timeout(400)))
        step('я', lambda: (A.evaluate("window.APP_FEED.go('me')"), A.wait_for_timeout(600), shot(A, 'я')))
        step('я-низ', lambda: (A.evaluate("document.getElementById('pfBody').scrollTop=9999"), A.wait_for_timeout(300), shot(A, 'я-низ'), A.evaluate("document.getElementById('pfBody').scrollTop=0")))
        step('настройки', lambda: (A.click('#pfSettings'), A.wait_for_timeout(500), shot(A, 'настройки'), A.evaluate("document.getElementById('stBody').scrollTop=9999"), shot(A, 'настройки-низ'), back(A)))
        step('голос', lambda: (A.click('#pfSettings'), A.wait_for_timeout(400), A.click('#stVoice'), A.wait_for_timeout(500), shot(A, 'голос-сэма'), back(A)))
        step('кошелёк', lambda: (A.evaluate("window.APP_FEED.go('me')"), A.wait_for_timeout(400), A.click('#pfActions [data-act=wallet]'), A.wait_for_timeout(700), shot(A, 'кошелёк'), A.click('#wlAdd'), A.wait_for_timeout(300), shot(A, 'пополнить'), back(A)))
        step('купоны', lambda: (A.evaluate("window.APP_FEED.go('me')"), A.wait_for_timeout(400), A.click('#pfActions [data-act=coupons]'), A.wait_for_timeout(600), shot(A, 'мои-купоны'), back(A)))
        step('запросы', lambda: (A.click('#pfActions [data-act=deals]'), A.wait_for_timeout(600), shot(A, 'мои-запросы'), back(A)))
        step('пригласить', lambda: (A.evaluate("window.APP_FEED.go('me')"), A.wait_for_timeout(400), A.click('#pfInvite'), A.wait_for_timeout(900), shot(A, 'пригласить'), back(A)))
        step('сканер', lambda: (A.evaluate("window.APP_AUTH.scan()"), A.wait_for_timeout(900), shot(A, 'сканер'), back(A)))
        step('дело', lambda: (A.evaluate("window.APP_BIZ.start()"), A.wait_for_timeout(700), shot(A, 'страница-дела-создать'), back(A, 2)))
        step('выход', lambda: (A.evaluate("window.APP_AUTH.logout()"), A.wait_for_timeout(400), shot(A, 'выйти-окно'), back(A)))
        step('удалить', lambda: (A.evaluate("window.APP_AUTH.del()"), A.wait_for_timeout(300), shot(A, 'удалить-окно'), back(A)))
        back(A, 3)
        step('лента', lambda: (A.evaluate("window.APP_FEED.go('feed')"), A.wait_for_timeout(900), shot(A, 'лента')))
        step('объявления', lambda: (A.evaluate("window.APP_FEED.go('new')"), A.wait_for_timeout(800), shot(A, 'объявления')))
        step('раздел', lambda: (A.click('.cm-tile >> nth=0'), A.wait_for_timeout(700), shot(A, 'объявления-раздел'), A.click('.cm-tile >> nth=0'), A.wait_for_timeout(700), shot(A, 'объявления-полка'), back(A, 2)))
        step('поиск', lambda: (A.evaluate("window.APP_FEED.go('find')"), A.wait_for_timeout(500), A.fill('#cmFind', 'телефон'), A.wait_for_timeout(600), shot(A, 'поиск')))
        step('сообщества', lambda: (A.evaluate("window.APP_FEED.go('comm')"), A.wait_for_timeout(600), shot(A, 'сообщества')))
        step('подать', lambda: (A.evaluate("window.APP_FEED.go('post')"), A.wait_for_timeout(700), shot(A, 'подать-объявление'), A.click('#poTell'), A.wait_for_timeout(400), shot(A, 'расскажи-сэму'),
                                A.fill('#poTellText', 'Продаю Тойоту Камри 2015 года белая 150 тысяч манат'), A.click('#poSend'), A.wait_for_timeout(600), shot(A, 'расскажи-сэму-итог'), back(A, 6)))
        step('люди', lambda: (A.evaluate("window.APP_FEED.go('feed')"), A.wait_for_timeout(300), A.evaluate("document.getElementById('dockPeople').click()"), A.wait_for_timeout(700), shot(A, 'чаты-список'),
                              A.fill('#peQ', 'aylar'), A.wait_for_timeout(800), shot(A, 'чаты-поиск')))
        step('чужая', lambda: (A.click('.pe-row >> nth=0'), A.wait_for_timeout(700), shot(A, 'страница-собеседника')))
        step('чат', lambda: (A.click('#pfRail [data-act=write]'), A.wait_for_timeout(700), A.fill('#chText', 'Привет! Как дела?'), A.click('#chSend'), A.wait_for_timeout(500), shot(A, 'чат')))
        step('чат-скрепка', lambda: (A.click('#chPic'), A.wait_for_timeout(400), shot(A, 'чат-скрепка'), A.click('#chPic'), A.wait_for_timeout(200)))
        step('чат-смайлы', lambda: (A.click('#chEbtn'), A.wait_for_timeout(400), shot(A, 'чат-смайлики'), A.click('#chEbtn'), A.wait_for_timeout(200)))
        
        step('чат-три-точки', lambda: (A.click('#chMenu'), A.wait_for_timeout(300), shot(A, 'чат-три-точки'), back(A)))
        step('звонок', lambda: (A.click('#chCall'), A.wait_for_timeout(1200), shot(A, 'звонок'), A.evaluate("window.APP_CALL.back && window.APP_CALL.back()"), A.wait_for_timeout(600)))
        step('сэм', lambda: (back(A, 4), A.evaluate("window.APP_FEED.go('feed')"), A.wait_for_timeout(300), A.click('#orbBtn') if A.locator('#orbBtn').count() else A.evaluate("document.querySelector('.orb').click()"), A.wait_for_timeout(900), shot(A, 'сэм-слушает')))
        print('ошибки страницы:', sum(len(r['errs']) for r in report))
finally:
    srv.terminate()
json.dump(report, open(f'{OUT}/report.json', 'w'), ensure_ascii=False, indent=1)
