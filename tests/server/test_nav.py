from playwright.sync_api import sync_playwright
import re, subprocess, time, json
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
FAKE=open('scripts/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8774','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8774/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
SWIPE="""([sel,x0,y0,dx,dy])=>{const el=document.querySelector(sel)||document.elementFromPoint(x0,y0);const mk=(x,y)=>new Touch({identifier:1,target:el,clientX:x,clientY:y});
 const fire=(t,x,y,end)=>el.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:end?[]:[mk(x,y)],changedTouches:[mk(x,y)]}));
 fire('touchstart',x0,y0); for(let i=1;i<=6;i++) fire('touchmove',x0+dx*i/6,y0+dy*i/6); const mid=document.querySelector('.swipe-hint').className; fire('touchend',x0+dx,y0+dy,true); return mid}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':740},has_touch=True,is_mobile=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    A=ctx.new_page(); A.on('pageerror',lambda e:errs.append(str(e))); A.add_init_script(MOCK); A.add_init_script(REC)
    A.goto('about:blank'); A.goto(U); A.wait_for_timeout(400)
    vis=lambda i: A.is_visible('#'+i)
    home=lambda: not any(vis(i) for i in ['assistant','deals','request','flow','me','meEdit','people','chat'])
    def back(): A.go_back(); A.wait_for_timeout(350)
    # кнопка телефона
    A.evaluate("document.getElementById('openAssistant').click()"); A.wait_for_timeout(300); back(); ok('назад из помощника: главный экран, приложение открыто', home() and A.url.startswith(U), A.url)
    A.evaluate("document.getElementById('dockDeals').click()"); A.wait_for_timeout(300); back(); ok('назад из «Дел»', home() and A.url.startswith(U))
    A.evaluate("document.getElementById('meBtn').click()"); A.wait_for_timeout(300); A.tap('.pf-main'); A.wait_for_timeout(300); ok('настройка открыта', vis('meEdit'))
    back(); ok('назад из настройки: страница', vis('me') and not vis('meEdit')); back(); ok('ещё назад: главный экран', home() and A.url.startswith(U))
    # чат
    A.evaluate("""()=>{const d={requests:[],offers:[],profiles:[],professions:[],people:[{id:'u2',handle:'sam_ai',name:'DaiFu',about:'',city:'',photo:'',tags:[],seen_at:new Date().toISOString()}]};localStorage.setItem('fake.db',JSON.stringify(d))}""")
    A.evaluate("APP_ME.edit()"); A.fill('#meName','Меко'); A.fill('#meHandle','meko'); A.wait_for_timeout(2200); back(); back(); ok('после настройки на главном', home())
    A.evaluate("document.getElementById('dockPeople').click()"); A.wait_for_timeout(300); A.fill('#peQ','sam'); A.wait_for_timeout(700); A.tap('.pe-row'); A.wait_for_timeout(300); A.tap('.pf-go[data-act=write]'); A.wait_for_timeout(700)
    ok('чат открыт', vis('chat')); A.wait_for_timeout(1000); ok('подсказка про жесты один раз', 'Проведите пальцем вправо' in A.inner_text('#toast'))
    A.tap('#chEbtn'); A.wait_for_timeout(250); back(); ok('назад при смайликах: закрылась только панель', vis('chat') and not vis('chEmoji') and A.evaluate("document.activeElement.id")!='chText')
    back(); ok('назад из чата: список чатов', vis('people') and not vis('chat')); back(); ok('назад из списка: главный экран', home() and A.url.startswith(U))
    # жесты
    A.evaluate("document.getElementById('dockPeople').click()"); A.wait_for_timeout(400); A.tap('.pe-row'); A.wait_for_timeout(700); ok('чат снова открыт', vis('chat'))
    mid=A.evaluate(SWIPE,['#chLog',300,300,-150,10]); A.wait_for_timeout(400); ok('влево в чате: страница собеседника', vis('me') and A.inner_text('#pfName')=='DaiFu' and 'fwd' in mid and 'go' in mid, mid)
    mid=A.evaluate(SWIPE,['#pfBody',60,400,160,-8]); A.wait_for_timeout(600); ok('вправо со страницы: обратно в тот же чат', vis('chat') and A.inner_text('#chName')=='DaiFu' and 'go' in mid and 'fwd' not in mid, mid)
    A.evaluate(SWIPE,['#chLog',200,300,10,200]); A.wait_for_timeout(300); ok('движение вниз не считается жестом', vis('chat'))
    A.evaluate(SWIPE,['#chLog',200,300,40,4]); A.wait_for_timeout(300); ok('короткое движение не считается', vis('chat'))
    A.evaluate(SWIPE,['#chText',60,700,200,0]); A.wait_for_timeout(300); ok('в поле ввода жест не работает', vis('chat'))
    A.evaluate(SWIPE,['#chLog',40,300,170,12]); A.wait_for_timeout(400); ok('вправо из чата: список', vis('people') and not vis('chat'))
    A.evaluate(SWIPE,['#people .page-body',40,400,170,0]); A.wait_for_timeout(400); ok('вправо из списка: главный экран', home())
    A.evaluate(SWIPE,['.hero',40,400,170,0]); A.wait_for_timeout(300); ok('на главном жест ничего не делает', home() and A.url.startswith(U))
    A.evaluate("APP_ME.demo(true)"); A.wait_for_timeout(300); A.evaluate(SWIPE,['#pfAlbums',60,0,170,0]); A.wait_for_timeout(300); ok('ряд альбомов листается сам, жест не мешает', vis('me'))
    A.evaluate(SWIPE,['#pfBody',40,300,170,0]); A.wait_for_timeout(300); ok('вправо со страницы-примера', home())
    back(); A.wait_for_timeout(300); ok('с главного экрана «назад» уходит из приложения, как положено', A.url=='about:blank', A.url)
    b.close()
finally: srv.terminate()
print('bad:',bad,'errors:',errs)
