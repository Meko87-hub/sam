# Шаг 7: пустые экраны с кнопкой, меню помещается на невысоком экране, «С чего начать» в настройках телефона
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8939'))
CLR="()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.dine_orders=[];d.orders=[];d.messages=[];d.chats=[];localStorage.setItem('fake.db',JSON.stringify(d))}"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    A=mk(b,1366,625); W=A.wait_for_timeout; A.evaluate(CLR); A.reload(); W(1800)
    r=A.evaluate("(()=>{var m=document.getElementById('webMid').getBoundingClientRect(),v=document.getElementById('webVoice').getBoundingClientRect(),it=[].map.call(document.querySelectorAll('#webSide .wb-i'),x=>x.getBoundingClientRect());return {n:it.length,all:it.every(q=>q.top>=m.top-1&&q.bottom<=v.top+1),scroll:document.getElementById('webMid').scrollHeight-document.getElementById('webMid').clientHeight,vh:v.height}})()")
    ok('экран 1366×625: все пункты меню видны целиком, сфера их не закрывает и прокрутка не нужна',r['n']>=6 and r['all'] and r['scroll']<=1,r); ok('сфера на невысоком экране — строка, а не большой шар',r['vh']<70 and 'Сказать DaiFu' in A.inner_text('#webVoice'),r)
    A.click('[data-k=orders]'); W(1100); ok('«Мои заказы» пусто: текст и кнопка «Открыть каталог»','Заказов пока нет' in A.inner_text('#ordersPage') and A.is_visible('#orEmptyGo') and A.inner_text('#orEmptyGo')=='Открыть каталог')
    A.click('#ordersPage [data-tab=sell]'); W(600); t=A.inner_text('#ordersPage'); ok('«Заказали у меня»: у владельца бизнеса ссылка на пульт, заголовок «Ваши бизнес-страницы»','Пульт заказов' in t and 'бизнес-страницы' in t.lower(),t[-200:]); A.click('#ordersPage [data-tab=buy]'); W(500)
    A.click('#orEmptyGo'); W(1100); ok('кнопка ведёт в каталог объявлений',A.evaluate("!document.getElementById('comm').hidden") and A.evaluate("document.getElementById('ordersPage').hidden"))
    A.click('[data-k=chats]'); W(1100); t=A.inner_text('#webEmpty'); ok('«Чаты» пусто: «Чатов пока нет» и две кнопки, а не «выберите чат слева»','Чатов пока нет' in t and 'Выберите чат слева' not in t and A.locator('#webEmpty .wb-empty-b button').count()==2 and A.is_visible('#webEmpty .wb-empty-b'),t)
    A.locator('#webEmpty .wb-empty-b button').first.click(); W(300); ok('«Найти человека» ставит курсор в поиск',A.evaluate("document.activeElement.id")=='webFind'); ok('ноутбук: ошибок нет',not A.er,A.er)
    C=mk(b,1366,625); C.click('[data-k=chats]'); C.wait_for_timeout(1100); ok('когда чаты есть — прежнее «Выберите чат слева» без кнопок','Выберите чат слева' in C.inner_text('#webEmpty') and not C.is_visible('#webEmpty .wb-empty-b'),C.inner_text('#webEmpty'))
    T=mk(b,1910,880); r=T.evaluate("document.getElementById('webVoice').getBoundingClientRect().height"); ok('высокий экран: сфера осталась большой',r>110,r)
    M=mk(b,390,800,True); M.evaluate("()=>{document.getElementById('meBtn').click()}"); M.wait_for_timeout(700); M.evaluate("()=>{document.getElementById('pfSettings').click()}"); M.wait_for_timeout(800)
    ok('телефон: в настройках есть строка «С чего начать»',M.locator('#stHello').count()==1); M.evaluate("document.getElementById('stHello').scrollIntoView({block:'center'})"); M.click('#stHello'); M.wait_for_timeout(700)
    ok('она открывает подсказку с тремя карточками',M.is_visible('#hello') and M.locator('#hello .hlo-card').count()==3); ok('телефон: ошибок нет',not M.er,M.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
