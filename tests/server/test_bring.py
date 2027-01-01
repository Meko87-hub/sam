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
    # база без файла 89
    N=mk(b,390,800,True); N.evaluate("localStorage.setItem('fake.no89','1')"); N.reload(); N.wait_for_timeout(1800); N.evaluate(VIEW,'shM0'); N.wait_for_timeout(1200)
    ok('без файла 89 страница работает, акции просто нет',not N.is_visible('#bvBring') and N.is_visible('#bvFollow, #bvShare') and not N.er,N.er)
    # ноутбук: пункт в настройках бизнеса
    W2=mk(b); W2.evaluate("document.getElementById('webBiz').click()"); W2.wait_for_timeout(1200); W2.evaluate("APP_WEB.go('set')"); W2.wait_for_timeout(1200)
    it=W2.locator('.ws-list button, .ws-i',has_text='Приведи друга').first; ok('ноутбук: в настройках бизнеса есть «Приведи друга»',it.count()==1)
    if it.count(): it.click(); W2.wait_for_timeout(1200); ok('ноутбук: настройка акции открывается в окне',W2.is_visible('#brgGift') and W2.is_visible('#brgSave')); W2.screenshot(path='wip/br_web.png')
    ok('ноутбук: ошибок нет',not W2.er,W2.er); b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
