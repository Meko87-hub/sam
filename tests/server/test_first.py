# Кто что видит первым на daifu.one: новый — сайт, свой / установленное / по ссылке — приложение
import subprocess,time,json
from playwright.sync_api import sync_playwright
F=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read(); srv=subprocess.Popen(['python3','-m','http.server','8878','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(.8); U='http://127.0.0.1:8878/'; bad=0
def ok(n,v,d=''):
    global bad
    print(('ok  ' if v else 'BAD ')+n,'' if v else d); bad+=0 if v else 1
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def go(path='',st=None,ref=None,js=''):
        x=b.new_context(viewport={'width':390,'height':844},has_touch=True); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript'))
        d={'site.test':'1','auth.test':'true'}; d.update(st or {}); x.add_init_script(js+";if(!sessionStorage.z){sessionStorage.z=1;var d=%s;for(var k in d)localStorage.setItem(k,d[k])}"%json.dumps(d,ensure_ascii=False))
        A=x.new_page(); A.er=[]; A.on('pageerror',lambda e:A.er.append(str(e))); A.goto(U+path,referer=ref); A.wait_for_timeout(1500); return A
    site=lambda A:'/welcome/' in A.url and A.locator('.win').count()==22
    A=go(); ok('новый человек видит сайт',site(A),A.url)
    A.click('.door'); A.wait_for_timeout(2500); ok('дверь «Войти» ведёт в приложение, назад не выбрасывает',not site(A) and A.url==U and A.is_visible('#auLogin'),A.url)
    A.reload(); A.wait_for_timeout(2000); ok('обновил страницу — остался в приложении',not site(A),A.url); A.context.close()
    A=go(); A.click('.acts .seal'); A.wait_for_timeout(2500); ok('«Зарегистрироваться» — сразу регистрация',A.is_visible('#auStart') and A.url==U,A.url); A.reload(); A.wait_for_timeout(1500); ok('и после обновления не выбрасывает',not site(A),A.url); A.context.close()
    ses=json.dumps({'user':{'id':'u1','email':'a@b.cc','is_anonymous':False}})
    for n,kw in (('зарегистрированный',dict(st={'sam.session':ses})),('вышел из записи, но почту помним',dict(st={'auth.mail':'"a@b.cc"'})),('ссылка на номер ?n=',dict(path='?n=1011234567')),('ссылка на объявление ?m=',dict(path='?m=x1')),('хвост #',dict(path='#x')),('APK',dict(js="Object.defineProperty(document,'referrer',{get:function(){return 'android-app://tm.sam.app/'}})")),('установленное приложение',dict(js="(function(){var m=window.matchMedia;window.matchMedia=function(q){return /standalone/.test(q)?{matches:true,addListener:function(){},addEventListener:function(){}}:m.call(window,q)}})()"))):
        A=go(**kw); ok(n+' — сразу приложение',not site(A) and A.locator('#app').count()==1,A.url)
        if n=='APK': A.goto('about:blank'); A.goto(U); A.wait_for_timeout(1200); ok('APK и во второй раз',not site(A),A.url)
        A.context.close()
    A=go(st={'sam.session':json.dumps({'user':{'id':'g','is_anonymous':True}})}); ok('гость без записи видит сайт',site(A),A.url); A.context.close()
    # фоновый помощник уже держит приложение в памяти
    A=go('?in=1'); A.wait_for_timeout(2500); B=A.context.new_page(); B.goto(U); B.wait_for_timeout(1500); ok('приложение в памяти: новая вкладка незарегистрированного — сайт',site(B),B.url); A.context.close()
    A=go('download/'); ok('старая страница скачивания ведёт на новую','/welcome/#skachat' in A.url and A.is_visible('#skachat'),A.url); A.context.close()
finally: srv.terminate()
print('ошибок:',bad)
