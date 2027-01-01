# Телефон: быстрые открытия и закрытия не закрывают лишнего, «назад» работает по шагам
exec(open('scripts/test_websw.py',encoding='utf-8').read().split("try:\n")[0].replace('8873','8884'))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); x=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript'))
    A=x.new_page(); er=[]; A.on('pageerror',lambda e:er.append(str(e)[:200])); A.goto('http://127.0.0.1:8884/'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate(S2,1); A.reload(); A.wait_for_timeout(2000)
    V=lambda:A.evaluate("[...document.querySelectorAll('.page:not([hidden])')].filter(n=>n.offsetWidth).map(n=>n.id)")
    for i in range(6):
        for j in range(3): A.evaluate("()=>APP_FEED.go('me')"); A.wait_for_timeout(8*j); A.evaluate("()=>APP_ME.close()"); A.wait_for_timeout(5*i)
        A.evaluate("()=>APP_FEED.go('new')"); A.wait_for_timeout(700); ok('быстро туда-сюда %d: объявления открыты'%(i+1),V()==['comm'],V()); A.evaluate("()=>APP_FEED.go('feed')"); A.wait_for_timeout(60)
    A.evaluate("()=>APP_FEED.go('me')"); A.wait_for_timeout(500); A.evaluate("()=>APP_ME.edit()"); A.wait_for_timeout(400); ok('анкета',V()==['meEdit'],V()); A.evaluate("history.back()"); A.wait_for_timeout(400); ok('назад: страница',V()==['me'],V()); A.evaluate("history.back()"); A.wait_for_timeout(400); ok('назад: лента',V()==[] and A.is_visible('#feed'),V()); ok('ошибок нет',not er,er)
    # закрыл и в ту же долю секунды открыл другое, много раз: с сайта не уводит, «назад» по-прежнему закрывает по одному экрану
    A.evaluate("()=>{window.__here=1;APP_FEED.go('feed')}"); A.wait_for_timeout(1300)
    gone=''
    try:
        for i in range(60): A.evaluate("([a,b])=>new Promise(r=>{APP_FEED.go('me');setTimeout(()=>{APP_ME.close();setTimeout(()=>{APP_FEED.go('new');setTimeout(()=>{APP_FEED.go('feed');setTimeout(r,a*3)},b)},a)},a+b)})",[i%7,(i*5)%11])
        A.wait_for_timeout(1500)
    except Exception as e: gone=str(e)[:120]
    ok('60 быстрых переходов: с сайта не увело',not gone and A.evaluate("window.__here")==1,gone)
    A.evaluate("()=>APP_FEED.go('me')"); A.wait_for_timeout(300); A.evaluate("()=>APP_ME.edit()"); A.wait_for_timeout(300); A.evaluate("history.back()"); A.wait_for_timeout(300); v1=V(); A.evaluate("history.back()"); A.wait_for_timeout(300); ok('после них «назад» по шагам',v1==['me'] and V()==[] and A.evaluate("window.__here")==1,(v1,V())); A.wait_for_timeout(1200); ok('на главной лишних шагов в истории нет',A.evaluate("!(history.state&&history.state.sam)"))
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
