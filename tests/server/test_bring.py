# Акция «Приведи друга», шаги 1 и 2: хозяин включает, участник берёт ссылку и QR, гость видит честное приглашение
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8916'))
VIEW="id=>{var d=JSON.parse(localStorage.getItem('fake.db'));(window.APP_BIZ.view||window.APP_BIZ.show)(d.shops.filter(x=>x.id===id)[0])}"
def db(A): 
    import json; return json.loads(A.evaluate("localStorage.getItem('fake.db')"))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    M=mk(b,390,800,True); M.context.grant_permissions(['clipboard-read','clipboard-write'])
    M.evaluate(VIEW,'shM0'); M.wait_for_timeout(1300)
    ok('хозяин: на своей странице строка «Приведи друга» с кнопкой «Включить»',M.is_visible('#bvBring') and M.inner_text('#bvBringSet')=='Включить',M.evaluate("(document.getElementById('bvBring')||{}).outerHTML"))
    M.click('#bvBringSet'); M.wait_for_timeout(900); ok('настройка открылась: три шага, два поля, пример приглашения',M.is_visible('#brgSet') and M.locator('#brgSet .brg-step').count()==3 and M.is_visible('#brgGift') and M.is_visible('#brgPrev'))
    M.click('#brgSave'); M.wait_for_timeout(300); ok('пустую акцию не включить',M.inner_text('#brgNote')!='' and M.is_visible('#brgSet') and not db(M).get('bring',{}).get('shM0'))
    M.fill('#brgGift','Звоните +7 701 123 45 67'); M.fill('#brgReward','Купон на скидку 15%'); M.click('#brgSave'); M.wait_for_timeout(600); ok('номер телефона в подарке не проходит','номера телефонов' in M.inner_text('#brgNote'),M.inner_text('#brgNote'))
    M.locator('#brgSet .brg-idea',has_text='Десерт в подарок').click(); M.wait_for_timeout(200); ok('подсказка вписывает подарок, пример обновился',M.input_value('#brgGift')=='Десерт в подарок' and 'Десерт в подарок' in M.inner_text('#brgPrev') and 'получит бонус' in M.inner_text('#brgPrev'))
    M.click('#brgGoal [data-v=order]'); M.click('#brgDays [data-v="14"]'); M.wait_for_timeout(200); M.screenshot(path='wip/br_set.png'); M.click('#brgSave'); M.wait_for_timeout(900)
    r=db(M)['bring']['shM0']; import datetime
    ok('акция сохранена: подарок, награда, цель, срок 14 дней',r['is_on'] and r['gift']=='Десерт в подарок' and r['goal']=='order' and 13<=(datetime.date.fromisoformat(r['until'])-datetime.date.today()).days<=14,r)
    ok('окно закрылось, строка на странице: «Акция идёт до…» и «Изменить»',not M.is_visible('#brgSet') and 'Акция идёт до' in M.inner_text('#bvBring') and M.inner_text('#bvBringSet')=='Изменить',M.inner_text('#bvBring'))
    ok('хозяин: ошибок нет',not M.er,M.er)
    # участник: другой человек открывает страницу
    M.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.bring=d.bring||{};var t=new Date(Date.now()+20*864e5).toISOString().slice(0,10);d.bring.shA={gift:'Скидка 10% на первый заказ',reward:'Обед в подарок',goal:'any',until:t,is_on:true,first_on:new Date().toISOString()};localStorage.setItem('fake.db',JSON.stringify(d))}")
    M.reload(); M.wait_for_timeout(1800); M.evaluate(VIEW,'shA'); M.wait_for_timeout(1300)
    ok('участник: карточка «подарок обоим» с подарком и наградой',M.is_visible('#bvBringGo') and 'Скидка 10%' in M.inner_text('#bvBring') and 'Обед в подарок' in M.inner_text('#bvBring'),M.evaluate("(document.getElementById('bvBring')||{}).outerHTML"))
    M.screenshot(path='wip/br_page.png'); M.click('#bvBringGo'); M.wait_for_timeout(1500)
    link=M.inner_text('#brgLink'); ok('моя ссылка: страница и моё имя',('?m=shA&r=meko_dad' in link),link)
    ok('QR-код нарисован',M.evaluate("(()=>{var c=document.getElementById('brgQr');if(!c||!c.getAttribute('data-ok'))return false;var d=c.getContext('2d').getImageData(0,0,440,440).data,k=0;for(var i=0;i<d.length;i+=4){if(d[i]<60)k++}return k>5000})()"))
    ok('правило против спама на виду','кого знаете' in M.inner_text('#brgShare') and 'приглашение' in M.inner_text('#brgShare')); M.screenshot(path='wip/br_share.png')
    M.click('#brgCopy'); M.wait_for_timeout(400); ok('ссылка копируется вместе с текстом про подарок',link in M.evaluate("navigator.clipboard.readText()") and 'подарок' in M.evaluate("navigator.clipboard.readText()"))
    ok('участник: ошибок нет',not M.er,M.er)
    # гость пришёл по ссылке участника (в этой же базе гость — тот же человек, поэтому сменим имя в ссылке на другого участника)
    G=mk(b,390,800,True); G.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));var c=JSON.parse(JSON.stringify(d.shops.filter(x=>x.id==='shA')[0]));c.id='shopAina01';d.shops.push(c);d.bring={shopAina01:{gift:'Скидка 10% на первый заказ',reward:'Обед в подарок',goal:'any',until:new Date(Date.now()+20*864e5).toISOString().slice(0,10),is_on:true}};localStorage.setItem('fake.db',JSON.stringify(d))}")
    G.goto('http://127.0.0.1:8916/?m=shopAina01&r=kerim'); G.wait_for_timeout(3200)
    t=G.evaluate("(document.getElementById('bvBringHello')||{}).innerText||''")
    ok('гость: страница открылась, плашка «Керим приглашает вас»','Керим приглашает вас' in t and 'Скидка 10%' in t,t); ok('гость: честная пометка, что Керим получит бонус','Это приглашение' in t and 'получит бонус' in t,t)
    ok('имя участника убрано из адреса','r=' not in G.url,G.url); rf=db(G).get('bring_refs',[]); ok('переход записан один раз',len(rf)==1 and rf[0]['shop']=='shopAina01',rf)
    G.screenshot(path='wip/br_guest.png'); G.evaluate(VIEW,'shopAina01'); G.wait_for_timeout(1200); ok('повторное открытие не записывает второй раз и не дублирует плашку',len(db(G).get('bring_refs',[]))==1 and G.locator('#bvBringHello').count()<=1)
    G.goto('http://127.0.0.1:8916/?m=shopAina01&r=meko_dad'); G.wait_for_timeout(3000); ok('своя же ссылка себе не засчитывается',len(db(G).get('bring_refs',[]))==1 and not G.evaluate("!!document.getElementById('bvBringHello')")); ok('гость: ошибок нет',not G.er,G.er)
    # шаг 3: счёт участника и таблица хозяина
    SEED3="""()=>{var d=JSON.parse(localStorage.getItem('fake.db')),u=(JSON.parse(localStorage.getItem('sam.session')||'null')||{}).id,t=new Date(Date.now()+20*864e5).toISOString().slice(0,10),at=m=>new Date(Date.now()+m*60000).toISOString();
      ['q1','q2','q3','q4','q5','q6','q7'].forEach((g,i)=>{if(!d.people.some(p=>p.id===g))d.people.push({id:g,name:'Гость '+(i+1),handle:'guest'+i,city:'',about:'',photo:'',tags:[],seen_at:at(0),created_at:at(-9000)})});
      var k=d.people.filter(p=>p.handle==='kerim')[0].id,l=d.people.filter(p=>p.id!==u&&p.id!==k&&p.id[0]!=='q')[0].id;
      d.bring={shA:{gift:'Скидка 10% на первый заказ',reward:'Обед в подарок',goal:'any',until:t,is_on:true},shM0:{gift:'Десерт в подарок',reward:'Купон на скидку 15%',goal:'any',until:t,is_on:true}};
      d.bring_refs=[];d.follows=d.follows||[];d.dine_orders=d.dine_orders||[];var n=900;
      function R(shop,inv,g,f,o){d.bring_refs.push({shop:shop,guest:g,inviter:inv,opened_at:at(-600)});if(f)d.follows.push({who:g,shop:shop,person:null});if(o){n++;d.dine_orders.push({id:n,num:n,shop:shop,shop_name:'x',buyer:g,kind:'pickup',status:'done',lines:[],created_at:at(-300),status_at:at(-200),expires_at:at(-290),guests:0,note:'',why:'',zone:'',want_at:null,stars:0})}}
      R('shA',u,'q1',1,1);R('shA',u,'q2',1,0);R('shA',u,'q3',0,0);R('shA',u,'q4',0,0);
      R('shM0',k,'q1',1,1);R('shM0',k,'q2',1,1);R('shM0',k,'q3',1,1);R('shM0',k,'q4',1,0);R('shM0',l,'q5',1,0);R('shM0',l,'q6',0,0);
      localStorage.setItem('fake.db',JSON.stringify(d))}"""
    T=mk(b,390,800,True); T.evaluate(SEED3); T.reload(); T.wait_for_timeout(1800); T.evaluate(VIEW,'shA'); T.wait_for_timeout(1400)
    ok('участник: на карточке «Вы привели: 4 открыли, 1 заказал»','Вы привели: 4 открыли, 1 заказал' in T.inner_text('#bvBring'),T.inner_text('#bvBring'))
    T.click('#bvBringGo'); T.wait_for_timeout(1500); sc=T.inner_text('#brgScore')
    ok('мой счёт: 4 открыли, 2 подписались, 1 заказ',[x.inner_text() for x in T.locator('#brgScore .brg-num b').all()]==['4','2','1'],sc); ok('до ступени «3 гостя» осталось 2','До ступени «3 гостя» осталось 2' in sc,sc)
    ok('пояснение: имён гостей никто не видит','Имён гостей не видит никто' in sc); w=T.evaluate("parseFloat(document.querySelector('#brgScore .brg-bar i').style.width)"); ok('полоска заполнена на треть',32<=w<=34,w); T.screenshot(path='wip/br_score.png')
    T.evaluate("document.querySelector('#brgShare .brg-x').click()"); T.evaluate(VIEW,'shM0'); T.wait_for_timeout(1400)
    ok('хозяин: кнопка «Кто привёл» рядом с «Изменить»',T.is_visible('#bvBringTable') and T.is_visible('#bvBringSet')); T.click('#bvBringTable'); T.wait_for_timeout(1200)
    ok('итог по странице: 6 открыли, 5 подписались, 3 заказали',[x.inner_text() for x in T.locator('#brgTable .brg-three b').all()]==['6','5','3'])
    rows=[x.inner_text() for x in T.locator('#brgRows .brg-row .brg-mid').all()]
    ok('первым идёт Керим со ступенью 3',len(rows)==2 and rows[0].startswith('Керим') and 'ступень 3' in rows[0] and 'открыли 4 · подписались 4 · заказали 3' in rows[0],rows); ok('у второго ступени нет','ступень' not in rows[1] and 'открыли 2 · подписались 1 · заказали 0' in rows[1],rows)
    ok('имён гостей в таблице нет','Гость' not in T.inner_text('#brgTable')); T.screenshot(path='wip/br_table.png')
    T.locator('#brgRows .brg-row button.pf-ghost').first.click(); T.wait_for_timeout(1100); ok('«Написать» открывает переписку с участником',T.is_visible('#chat') and 'Керим' in T.inner_text('#chName'))
    ok('шаг 3: ошибок нет',not T.er,T.er)
    # шаг 4: награда, код, жалобы, защита в чате
    T.reload(); T.wait_for_timeout(1800)
    T.evaluate(VIEW,'shM0'); T.wait_for_timeout(1300); T.click('#bvBringTable'); T.wait_for_timeout(1200)
    gv=T.locator('#brgRows .brg-row').first.locator('.brg-give'); ok('у Керима кнопка «Наградить за 3», у второго её нет',gv.count()==1 and gv.inner_text()=='Наградить за 3' and T.locator('#brgRows .brg-give').count()==1)
    ok('пока наград нет, поля для кода нет',not T.evaluate("!!document.getElementById('brgUse')")); gv.click(); T.wait_for_timeout(1300)
    rw=db(T).get('bring_rewards',[]); ok('награда записана: ступень 3, код из 6 знаков',len(rw)==1 and rw[0]['step']==3 and len(rw[0]['code'])==6 and rw[0]['reward']=='Купон на скидку 15%',rw)
    t1=T.locator('#brgRows .brg-row').first.inner_text(); ok('в строке «выдана, ждёт получения», кнопки больше нет','Награда за 3 гостей выдана, ждёт получения' in t1 and T.locator('#brgRows .brg-give').count()==0,t1)
    T.fill('#brgCode','ZZZZZZ'); T.click('#brgUse button'); T.wait_for_timeout(700); ok('чужой код: понятный отказ','Такого кода' in T.inner_text('#brgUseNote'),T.inner_text('#brgUseNote'))
    T.fill('#brgCode',rw[0]['code'].lower()); T.click('#brgUse button'); T.wait_for_timeout(1300); ok('верный код: награда получена','Награда за 3 гостей получена' in T.locator('#brgRows .brg-row').first.inner_text() and db(T)['bring_rewards'][0]['used_at'])
    T.screenshot(path='wip/br_reward.png'); T.evaluate("document.querySelector('#brgTable .brg-x').click()")
    T.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db')),u=(JSON.parse(localStorage.getItem('sam.session'))||{}).id;d.bring_rewards.push({shop:'shA',inviter:u,step:3,reward:'Обед в подарок',code:'A1B2C3',created_at:new Date().toISOString(),used_at:null});localStorage.setItem('fake.db',JSON.stringify(d))}")
    T.evaluate(VIEW,'shA'); T.wait_for_timeout(1300); T.click('#bvBringGo'); T.wait_for_timeout(1500); mr=T.evaluate("(document.getElementById('brgRewards')||{}).innerText||''")
    ok('участник видит награду и код «A1B2C3»','Обед в подарок' in mr and 'A1B2C3' in mr and 'Покажите этот код' in mr,mr); T.screenshot(path='wip/br_myreward.png'); T.evaluate("document.querySelector('#brgShare .brg-x').click()")
    # чат: приглашение незнакомому не отправить
    LINK='http://127.0.0.1:8916/?m=shopAina0123&r=meko_dad'
    T.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));APP_CHAT.openWith(d.people.filter(p=>p.id==='q6')[0])}"); T.wait_for_timeout(1200); n0=len(db(T).get('messages',[]))
    T.fill('#chText','Привет! '+LINK); T.evaluate("document.getElementById('chForm').requestSubmit()"); T.wait_for_timeout(900)
    ok('незнакомому приглашение не уходит, текст остаётся в строке',len(db(T).get('messages',[]))==n0 and LINK in T.input_value('#chText'),T.input_value('#chText')); ok('и сказано почему',T.evaluate("[...document.querySelectorAll('.toast')].some(e=>/уже писал/.test(e.textContent))"))
    T.fill('#chText','Привет! Как дела?'); T.evaluate("document.getElementById('chForm').requestSubmit()"); T.wait_for_timeout(900); ok('обычное сообщение незнакомому уходит',len(db(T).get('messages',[]))==n0+1)
    T.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db')),m=d.messages[d.messages.length-1],c=Object.assign({},m,{id:'in'+Date.now(),sender:'q6',text:'Привет!',created_at:new Date().toISOString()});d.messages.push(c);localStorage.setItem('fake.db',JSON.stringify(d))}")
    T.evaluate("document.getElementById('chBack')&&document.getElementById('chBack').click()"); T.wait_for_timeout(400); T.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));APP_CHAT.openWith(d.people.filter(p=>p.id==='q6')[0])}"); T.wait_for_timeout(1500); n1=len(db(T)['messages'])
    T.fill('#chText',LINK); T.evaluate("document.getElementById('chForm').requestSubmit()"); T.wait_for_timeout(900); ok('тому, кто уже писал, приглашение уходит',len(db(T)['messages'])==n1+1,[n1,len(db(T)['messages'])])
    ok('шаг 4: ошибок нет',not T.er,T.er)
    # шаг 5: лестница бесплатных и новые страницы
    T.evaluate("document.getElementById('chat').hidden=true"); T.reload(); T.wait_for_timeout(1800); T.evaluate(VIEW,'shM0'); T.wait_for_timeout(1300); T.click('#bvBringTable'); T.wait_for_timeout(1300); fr=T.evaluate("(document.getElementById('brgFree')||{}).innerText||''")
    ok('хозяин видит: бесплатно в этом месяце 500 гостей, засчитано 5','Бесплатно в этом месяце: 500 гостей' in fr and 'Засчитано 5, осталось 495' in fr and '1-й месяц' in fr,fr)
    ok('лестница объяснена одной строкой','500, 400, 300, 200, 100, 50, дальше 20' in fr and 'Сверх бесплатного' not in fr); T.screenshot(path='wip/br_free.png')
    T.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.bring.shM0.first_on=new Date(Date.now()-200*864e5).toISOString();d.bring_refs.push({shop:'shM0',guest:'q7',inviter:d.bring_refs[0].inviter,opened_at:new Date().toISOString(),held:true});localStorage.setItem('fake.db',JSON.stringify(d))}")
    T.evaluate("document.querySelector('#brgTable .brg-x').click()"); T.click('#bvBringTable'); T.wait_for_timeout(1300); fr=T.evaluate("(document.getElementById('brgFree')||{}).innerText||''")
    ok('седьмой месяц: 20 бесплатных, отложенный гость показан честно','Бесплатно в этом месяце: 20 гостей' in fr and 'Сверх бесплатного пришли ещё 1 гость' in fr and 'пока не засчитаны' in fr,fr)
    T.evaluate("document.querySelector('#brgTable .brg-x').click()"); T.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.shops.forEach(s=>{s.created_at=s.id==='shA'?new Date(Date.now()-5*864e5).toISOString():new Date(Date.now()-300*864e5).toISOString()});var c=JSON.parse(JSON.stringify(d.shops.filter(x=>x.id==='shA')[0]));c.id='shOld';c.name='Кафе «Старое»';c.created_at=new Date(Date.now()-400*864e5).toISOString();d.shops.unshift(c);localStorage.setItem('fake.db',JSON.stringify(d))}")
    T.reload(); T.wait_for_timeout(1800); T.evaluate("APP_FEED.go('new')"); T.wait_for_timeout(1200); T.evaluate("APP_COMM.shelf('food','Кафе и рестораны','Национальная кухня')"); T.wait_for_timeout(1800)
    sh=[x.inner_text().replace('\n',' ') for x in T.locator('#comm .cm-shop').all()]
    ok('на полке новая страница стоит первой и отмечена «Новое место»',len(sh)>=2 and 'Айна' in sh[0] and 'Новое место' in sh[0] and all('Новое место' not in x for x in sh[1:]),sh); T.screenshot(path='wip/br_new.png')
    T.evaluate("localStorage.setItem('fake.no92','1')"); T.reload(); T.wait_for_timeout(1800); T.evaluate("APP_FEED.go('new')"); T.wait_for_timeout(1200); T.evaluate("APP_COMM.shelf('food','Кафе и рестораны','Национальная кухня')"); T.wait_for_timeout(1500)
    ok('без файла 92 полка как раньше, отметок нет',T.locator('#comm .cm-shop').count()>=2 and T.locator('#comm .cm-new').count()==0 and not T.er,T.er); T.evaluate("localStorage.removeItem('fake.no92')")
    # гость жалуется
    G.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.bring_refs=[];localStorage.setItem('fake.db',JSON.stringify(d))}"); G.goto('http://127.0.0.1:8916/?m=shopAina01&r=kerim'); G.wait_for_timeout(3200)
    ok('на приглашении есть «это спам»',G.is_visible('#bvBringSpam')); G.click('#bvBringSpam'); G.wait_for_timeout(300); ok('первое нажатие только спрашивает',len(db(G).get('bring_spam',[]))==0 and 'ещё раз' in G.inner_text('#bvBringSpam'))
    G.click('#bvBringSpam'); G.wait_for_timeout(900); ok('жалоба записана, переход снят, плашка убрана',len(db(G).get('bring_spam',[]))==1 and len(db(G).get('bring_refs',[]))==0 and not G.evaluate("!!document.getElementById('bvBringHello')"))
    G.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db')),k=d.people.filter(p=>p.handle==='kerim')[0].id;d.bring_spam=[1,2,3].map(i=>({shop:'shopAina01',inviter:k,who:'w'+i}));localStorage.setItem('fake.db',JSON.stringify(d))}")
    G.goto('http://127.0.0.1:8916/?m=shopAina01&r=kerim'); G.wait_for_timeout(3000); ok('после трёх жалоб ссылка участника не работает',len(db(G).get('bring_refs',[]))==0 and not G.evaluate("!!document.getElementById('bvBringHello')") and not G.er,G.er)
    T.evaluate("localStorage.setItem('fake.no90','1')"); T.reload(); T.wait_for_timeout(1800); T.evaluate(VIEW,'shA'); T.wait_for_timeout(1300); T.click('#bvBringGo'); T.wait_for_timeout(1300)
    ok('без файла 90 ссылка и QR работают, счёта просто нет',T.is_visible('#brgLink') and not T.evaluate("!!document.getElementById('brgScore')")); T.evaluate("document.querySelector('#brgShare .brg-x').click()")
    T.evaluate(VIEW,'shM0'); T.wait_for_timeout(1300); T.click('#bvBringTable'); T.wait_for_timeout(900); ok('без файла 90 хозяину сказано, что нужен файл 90','файл базы 90' in T.inner_text('#brgTable') and not T.er,T.er)
    # база без файла 89
    N=mk(b,390,800,True); N.evaluate("localStorage.setItem('fake.no89','1')"); N.reload(); N.wait_for_timeout(1800); N.evaluate(VIEW,'shM0'); N.wait_for_timeout(1200)
    ok('без файла 89 страница работает, акции просто нет',not N.is_visible('#bvBring') and N.is_visible('#bvFollow, #bvShare') and not N.er,N.er)
    # ноутбук: пункт в настройках бизнеса
    W2=mk(b); W2.evaluate("document.getElementById('webBiz').click()"); W2.wait_for_timeout(1200); W2.evaluate("APP_WEB.go('set')"); W2.wait_for_timeout(1200)
    it=W2.locator('.ws-list button, .ws-i',has_text='Приведи друга').first; ok('ноутбук: в настройках бизнеса есть «Приведи друга»',it.count()==1)
    if it.count(): it.click(); W2.wait_for_timeout(1200); ok('ноутбук: настройка акции открывается в окне',W2.is_visible('#brgGift') and W2.is_visible('#brgSave')); W2.screenshot(path='wip/br_web.png')
    tb=W2.locator('.ws-tabs button, .ws-tab',has_text='Кто привёл').first; ok('ноутбук: вкладка «Кто привёл»',tb.count()==1)
    if tb.count(): tb.click(); W2.wait_for_timeout(1200); ok('ноутбук: таблица открывается в окне',W2.is_visible('#brgTable .brg-three')); W2.screenshot(path='wip/br_webtab.png')
    ok('ноутбук: ошибок нет',not W2.er,W2.er); b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
