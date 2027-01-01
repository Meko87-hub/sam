# Ревизия веб-версии: одна строка поиска, ничего не лежит друг на друге, быстрые переключения, кнопка «назад», нагрузка в покое
exec(open('scripts/test_websw.py',encoding='utf-8').read().split("try:\n")[0].replace('8873','8881'))
LAY="""()=>{var q='.page:not([hidden]), body > .ppl:not([hidden]), body > .cartp:not([hidden]), body > .dl:not([hidden]), body > .cdp:not([hidden]), body > .pt:not([hidden]), .ws:not([hidden]), .mn-sheet:not([hidden])';return [...document.querySelectorAll(q)].filter(n=>n.offsetWidth).map(n=>n.id||n.className)}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def page(w=1535,h=702,own=2):
        x=b.new_context(viewport={'width':w,'height':h}); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript'))
        if P: x.route('**/__pic/**',lambda r:r.fulfill(path=P[sum(map(ord,r.request.url))%len(P)],content_type='image/jpeg'))
        A=x.new_page(); A.er=[]; A.on('pageerror',lambda e:A.er.append(str(e)[:200])); A.goto('http://127.0.0.1:8881/'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate(S2,own)
        A.evaluate("localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Алматы',about:'',tags:[],nets:{},pins:[]}))"); A.reload(); A.wait_for_timeout(2200); return A
    A=page(); L=lambda:A.evaluate(LAY); W=lambda t=350:A.wait_for_timeout(t)
    PH={'feed':'Что ищете','new':'Что ищете','jobs':'профессия','chats':'Кого найти','comm':'канала','calls':'Кому позвонить'}
    for k,t in PH.items():
        A.click('.wb-i[data-k=%s]'%k); W(700); f=A.evaluate("[...document.querySelectorAll('input[type=search],input[type=text]')].filter(i=>i.offsetWidth).map(i=>i.id)"); ok('%s: строка поиска одна и знает, что ищет'%k,f==['webFind'] and t in A.get_attribute('#webFind','placeholder'),(f,A.get_attribute('#webFind','placeholder')))
    # поиск работает в каждом разделе
    A.click('.wb-i[data-k=chats]'); W(600); A.fill('#webFind','Иван'); W(900); r=A.inner_text('#peList'); ok('чаты: ищет людей','Иван' in r and 'Анна' not in r,r[:120]); A.fill('#webFind',''); W(600); ok('чаты: очистил — снова весь список','Анна' in A.inner_text('#peList'),A.inner_text('#peList')[:100])
    A.fill('#webFind','Иван'); W(500); A.click('.wb-i[data-k=jobs]'); W(700); ok('другой раздел — строка пустая',A.input_value('#webFind')==''); n0=A.locator('#cmList .cm-tile, #cmList [class*=cm-t]').count(); A.fill('#webFind','водит'); W(700); ok('работа: ищет по профессии',A.input_value('#cmJobQ')=='водит' and A.locator('#cmList .cm-subs').count()==0); A.click('#cmJobTabs [data-job=cv]'); W(500); ok('работа: вкладка «Резюме» сохраняет запрос',A.input_value('#webFind')=='водит' and A.input_value('#cmJobQ')=='водит' and 'резюме' in A.inner_text('#cmJobNew')); A.keyboard.press('Escape'); A.click('#webFind'); A.keyboard.press('Escape'); W(500); ok('работа: Esc очищает, разделы вернулись',A.input_value('#webFind')=='' and A.locator('#cmList .cm-subs').count()==1)
    A.click('.wb-i[data-k=comm]'); W(700); A.fill('#webFind','новости'); W(900); ok('каналы: ищет по названию',A.input_value('#rmQ')=='новости' and A.is_visible('#groups')); A.fill('#webFind',''); W(500); ok('каналы: очистил — поиск закрыт',A.is_hidden('#rmFind')); A.click('#rmSearch'); W(400); ok('каналы: «Темы» открывают список тем сразу',A.is_visible('#rmTopics') and A.is_hidden('#rmQ')); A.click('#rmSearch'); W(200)
    A.click('.wb-i[data-k=calls]'); W(600); c=A.locator('#dlCall').bounding_box(); ok('звонки: кнопка вызова видна и не закрыта',c['y']+c['height']<=702 and A.evaluate("([x,y])=>!!document.elementFromPoint(x,y).closest('#dlCall')",[c['x']+c['width']/2,c['y']+c['height']/2]),c); A.fill('#webFind','Анна'); W(900); ok('звонки: ищет в контактах',A.is_visible('#dlBook') and A.input_value('#dlQ')=='Анна')
    A.click('.wb-i[data-k=feed]'); W(400); A.fill('#webFind','торт'); A.keyboard.press('Enter'); W(900); ok('лента: Enter ищет объявления',A.is_visible('#comm') and A.input_value('#cmFind')=='торт' and A.input_value('#webFind')=='торт','')
    # пульт из «Моих заказов»: раньше ложился поверх окна
    A.click('#webMe'); W(700); A.click('.wb-act[data-k=set]'); W(500); A.click('.ws-i[data-s=orders]'); W(600); A.click('#ordersPage [data-tab=sell]'); W(900); s=A.locator('#ordersPage .dn-row[data-shop]').first; ok('в «Заказали у меня» есть свои страницы',s.count()==1); s.click(); W(1400)
    ok('пульт открылся у бизнеса, окно закрылось',A.is_hidden('#webSet') and A.is_visible('#dnShop') and A.get_attribute('#webBiz','aria-pressed')=='true' and A.inner_text('.wb-title strong')=='Пульт',(L(),A.inner_text('.wb-title')))
    A.locator('#dnNav button').filter(has_text='Клиенты').click(); W(700); ok('пульт → клиенты: строка сверху ищет клиентов',A.is_hidden('#dnClFind') and 'клиента' in A.get_attribute('#webFind','placeholder'),A.get_attribute('#webFind','placeholder'))
    A.click('#webMe'); W(700); ok('на личную одним щелчком, пульт закрыт',L()==['me'],L())
    # всё, что открывается из окна, не остаётся при переходе
    for k in ('me','orders','saved','wallet','calls','nums','invite','common'):
        A.click('.wb-act[data-k=set]'); A.click('.ws-i[data-s=%s]'%k); W(120)
        for j in ('wallet','me','common','orders'): A.click('.ws-i[data-s=%s]'%j); W(25)
        W(450); ok('быстро по строкам после «%s»: последняя на экране'%k,A.is_visible('#wsHost #ordersBody') and A.locator('#wsHost > *').count()==1 and A.is_visible('#webSet'),L()); A.keyboard.press('Escape'); W(60)
    W(500); ok('после всего этого страница та же',L()==['me'] and A.evaluate("document.querySelectorAll('.ws-in').length")==0,L())
    # быстрые переходы по меню: раньше лишний шаг «назад» закрывал открытое
    import random; random.seed(7); KS=['feed','new','jobs','chats','comm','calls']; EX={'feed':[],'new':['comm'],'jobs':['comm'],'chats':['people'],'comm':['groups'],'calls':['dialPage']}
    for i in range(6):
        for j in range(8): k=random.choice(KS); A.click('.wb-i[data-k=%s]'%k); W(random.choice((0,15,40,90)))
        W(700); g=[z for z in L() if z not in('webEmpty','feed')]; ok('быстрые переходы %d → %s'%(i+1,k),set(EX[k])<=set(g) and len([z for z in g if z!='chat'])<=max(1,len(EX[k])),(k,g)); ok('  и меню показывает то же',A.get_attribute('.wb-i[data-k=%s]'%k,'aria-current')=='page')
    for i in range(4): A.click('.wb-act[data-k=set]'); A.keyboard.press('Escape'); A.click('#webBiz'); A.click('#webMe'); W(30)
    W(900); ok('окно и бизнес туда-сюда: личная страница',L()==['me'],L())
    # кнопка «назад» браузера
    A.click('.wb-act[data-k=set]'); W(400); A.evaluate("history.back()"); W(500); ok('«Назад» закрывает окно',A.is_hidden('#webSet') and A.is_visible('#me'),L()); A.evaluate("history.back()"); W(500); ok('ещё «назад» — к ленте',A.is_hidden('#me') and A.is_visible('#feed'),L())
    # покой: страница ничего не переписывает и не крутит
    for k in ('feed','new','jobs','chats','comm'):
        A.click('.wb-i[data-k=%s]'%k); W(1200); m=A.evaluate("()=>new Promise(r=>{var n=0,w={};var o=new MutationObserver(l=>l.forEach(x=>{n++;var k=(x.target.id||x.target.className||x.target.nodeName)+':'+(x.attributeName||x.type);w[k]=(w[k]||0)+1}));o.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});setTimeout(()=>{o.disconnect();r([n,w,document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getTiming().iterations===Infinity).map(a=>a.animationName)])},4000)})"); ok('%s в покое: нет лишней работы'%k,m[0]<=4 and not m[2],m)
    ok('ошибок нет',not A.er,A.er)
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
