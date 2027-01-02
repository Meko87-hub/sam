# Память приложения: картинки разделов заранее скачиваются на устройство
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8940'))
HAVE="()=>caches.open('sam-shell-v1').then(c=>c.keys()).then(k=>k.filter(x=>/\\/img\\/(tiles|hero|sub|cards)\\//.test(x.url)).length)"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    A=mk(b,1366,700); W=A.wait_for_timeout; W(1200)
    n=A.evaluate("window.APP_PRELIST.n"); ok('список картинок собран: больше тысячи, около 24 МБ',n>1000 and 20e6<A.evaluate("window.APP_PRELIST.bytes")<40e6,n)
    ok('на рабочем столе разработчика сама загрузка не стартует',A.evaluate(HAVE)==0 and not A.evaluate("APP_MEM.state().run"))
    A.click('#webGear'); W(700); A.click('.ws-i[data-s=common]'); W(700)
    ok('в настройках строка «Память приложения» с состоянием',A.locator('#stMem').count()==1 and 'ещё не скачаны' in A.inner_text('#stMem'),A.inner_text('#stMem'))
    A.click('#stMem'); W(600); t=A.inner_text('#memBox'); ok('окно: пояснение, кнопка «Скачать сейчас · … МБ», «Очистить» скрыта',A.is_visible('#memBox') and 'Скачать сейчас' in A.inner_text('#memGo') and 'МБ' in A.inner_text('#memGo') and A.is_hidden('#memClear') and 'только по Wi-Fi' in t,t[:200]); A.screenshot(path='wip/mem1.png')
    A.click('#memGo'); W(1500); mid=A.evaluate("APP_MEM.state().have"); ok('загрузка пошла: счёт растёт, кнопка «Остановить»',mid>0 and ('Остановить' in A.inner_text('#memGo') or mid>=n),mid)
    for _ in range(40):
        if not A.evaluate("APP_MEM.state().run"): break
        W(1000)
    s=A.evaluate("APP_MEM.state()"); ok('скачано всё, без сбоев',s['have']==n and s['fail']==0 and not s['run'],s); ok('в памяти устройства лежат все картинки',A.evaluate(HAVE)==n,A.evaluate(HAVE))
    t=A.inner_text('#memBox'); ok('окно: «Все картинки разделов на устройстве», кнопки скачивания нет, есть «Очистить память»','Все картинки разделов на устройстве' in t and A.is_hidden('#memGo') and A.is_visible('#memClear') and 'Готово' in t,t[:260]); A.screenshot(path='wip/mem2.png')
    ok('строка в настройках обновилась','на устройстве' in A.inner_text('#stMem'),A.inner_text('#stMem'))
    ok('картинка из памяти отдаётся с тем же содержимым',A.evaluate("()=>caches.open('sam-shell-v1').then(c=>c.match('img/hero/101.webp')).then(r=>r.blob()).then(b=>b.size>20000&&b.type==='image/webp')"))
    A.evaluate("()=>{window.__f=window.fetch;window.__n=0;window.fetch=function(){window.__n++;return window.__f.apply(this,arguments)}}"); A.evaluate("APP_MEM.start(true)"); W(1200); ok('повторный запуск ничего не качает заново',A.evaluate("window.__n")==0 and A.evaluate("APP_MEM.state().have")==n,A.evaluate("window.__n"))
    A.click('#memClear'); W(300); ok('очистка спрашивает подтверждение','Точно очистить' in A.inner_text('#memClear') and A.evaluate(HAVE)==n); A.click('#memClear'); W(900)
    ok('после подтверждения память пуста, приложение работает',A.evaluate(HAVE)==0 and 'ещё не скачаны' in A.inner_text('#memBox') and A.evaluate("localStorage.getItem('mem.off')")=='1',A.inner_text('#memBox')[:200])
    A.keyboard.press('Escape'); W(300); ok('Esc закрывает окно',A.is_hidden('#memBox')); ok('ноутбук: ошибок нет',not A.er,A.er)
    # экономия трафика: сама не качает
    C=mk(b,390,800,True); C.evaluate("()=>{Object.defineProperty(navigator,'connection',{value:{saveData:true,type:'cellular',effectiveType:'4g'},configurable:true})}")
    ok('мобильная сеть или экономия трафика: без спроса не качает',C.evaluate("APP_MEM.free()")==False and C.evaluate("APP_MEM.start(false).then(s=>s.have)")==0 and C.evaluate(HAVE)==0)
    C.evaluate("APP_MEM.open()"); C.wait_for_timeout(500); ok('в окне честно сказано про мобильную сеть, кнопка «Скачать сейчас» есть','мобильная сеть' in C.inner_text('#memNote') and C.is_visible('#memGo'),C.inner_text('#memNote')); C.screenshot(path='wip/mem_m.png')
    C.evaluate("()=>{Object.defineProperty(navigator,'connection',{value:{saveData:false,type:'wifi'},configurable:true})}"); ok('Wi-Fi: качать можно',C.evaluate("APP_MEM.free()")==True); ok('телефон: ошибок нет',not C.er,C.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
