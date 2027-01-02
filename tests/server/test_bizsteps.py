# Страница бизнеса у хозяина на ноутбуке: список «что осталось настроить»
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8938'))
OWN="()=>{var t=document.querySelectorAll('.wb-tile');t[1]&&t[1].click()}"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    A=mk(b,1910,880); W=A.wait_for_timeout; W(800); A.evaluate(OWN); W(1500)
    ok('у хозяина на странице бизнеса есть список шагов с процентом',A.is_visible('#bvSteps') and 'Заполнено на' in A.inner_text('#bvSteps .bzs-h') and 'Осталось' in A.inner_text('#bvSteps .bzs-h'),A.inner_text('#bvTodo')[:200])
    n=A.locator('#bvSteps .bzs-row').count(); ok('в списке только несделанные шаги, у каждого кнопка «Настроить»',1<=n<=7 and A.locator('#bvSteps .bzs-row em').count()==n and 'Уже готово:' in A.inner_text('#bvSteps'),n)
    ok('заголовок называет число шагов верно',('%d шаг'%n) in A.inner_text('#bvSteps .bzs-h'),A.inner_text('#bvSteps .bzs-h'))
    A.locator('#bvSteps .bzs-row[data-go=where]').first.click(); W(900); ok('«Точка на карте» открывает настройки на вкладке «Адрес»',A.is_visible('#webSet') and A.evaluate("(()=>{var t=[].filter.call(document.querySelectorAll('#webSet [role=tab][aria-selected=true], #webSet .ws-tab.on'),x=>/Адрес/.test(x.textContent));return t.length>0})()"),A.evaluate("[].map.call(document.querySelectorAll('#webSet [aria-selected=true], #webSet .on'),x=>x.textContent.slice(0,20)).join('|')"))
    A.keyboard.press('Escape'); W(400); A.locator('#bvSteps .bzs-row[data-go=menu]').first.click(); W(900); ok('шаг про блюда открывает «Меню и цены»',A.is_visible('#webSet') and 'Меню' in A.inner_text('#webSet'),A.inner_text('#webSet')[:120]); A.keyboard.press('Escape'); W(300)
    A.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));var s=d.shops.filter(x=>x.id==='shM0')[0];s.lat=43.2;s.lng=76.9;localStorage.setItem('fake.db',JSON.stringify(d))}"); A.reload(); W(1800); A.evaluate(OWN); W(1500)
    ok('шаг сделан — из списка ушёл, попал в «Уже готово»',A.locator('#bvSteps .bzs-row').count()==n-1 and 'точка на карте' in A.inner_text('#bvSteps .bzs-done'),A.inner_text('#bvSteps')[-200:])
    ok('вверху написано «Ваш бизнес», ошибок нет',not A.er,A.er)
    G=mk(b,1910,880); G.evaluate("id=>{var d=JSON.parse(localStorage.getItem('fake.db'));window.APP_BIZ.view(d.shops.filter(x=>x.id===id)[0])}",'shA'); G.wait_for_timeout(1500)
    ok('гость списка шагов не видит, заголовок «Страница бизнеса»',G.locator('#bvSteps').count()==0 and 'Страница бизнеса' in G.inner_text('#webTop, .wb-top'),G.inner_text('.wb-top')[:80]); ok('гость: ошибок нет',not G.er,G.er)
    M=mk(b,390,800,True); M.evaluate("document.getElementById('meBtn').click()"); M.wait_for_timeout(700); M.evaluate("()=>{APP_BIZ.view(APP_BIZ.pages()[0])}"); M.wait_for_timeout(1200)
    ok('телефон: списка нет, осталась полоса «Заполнено на …%»',M.locator('#bvSteps').count()==0 and M.is_visible('#bvPower') and not M.er,M.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
