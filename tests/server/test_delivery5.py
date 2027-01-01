# Доставка, шаг 4: фильтр «Доставят ко мне» на полках (ноутбук и телефон)
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8935'))
import json
PREP="""(z)=>{var d=JSON.parse(localStorage.getItem('fake.db'));var s=d.shops.filter(x=>/Автосалон/.test(x.name))[0];var ads=d.posts.filter(p=>p.sub==='Продажа автомобилей › Легковые');
ads.slice(0,2).forEach(p=>{p.shop=s.id});d.shop_delivery=z?Object.fromEntries([[s.id,z]]):{};localStorage.setItem('fake.db',JSON.stringify(d));return {shop:s.id,city:s.city,country:s.country,ads:ads.slice(0,2).map(p=>p.title),all:ads.length}}"""
T=lambda A: A.evaluate("[].map.call(document.querySelectorAll('#wsfGrid .cm-adc strong'),x=>x.textContent)")
def shelf(A): A.evaluate("()=>{APP_FEED.go('new');APP_COMM.shelf('auto','Продажа автомобилей','Легковые')}"); A.wait_for_timeout(1500)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    A=mk(b,1535,800); i=A.evaluate(PREP,None); A.reload(); A.wait_for_timeout(1800); shelf(A)
    ok('никто не доставляет: раздела «Доставка» в фильтрах нет',A.locator('#wsfDlv').count()==0 and len(T(A))==i['all'],i)
    i=A.evaluate(PREP,{'zones':{'city':{'on':True,'price':1500}},'cur':'KZT','min':3000}); A.reload(); A.wait_for_timeout(1800); shelf(A); A.wait_for_timeout(800)
    ok('страница доставляет в мой город: появился фильтр «Доставят ко мне» с числом',A.locator('#wsfDlv').count()==1 and A.inner_text('#wsfDlv i')=='3',A.inner_text('#wsfF')[-200:] if i['city']=='Алматы' else i)
    ok('на карточке страницы: «Доставят: 1 500 … · заказ от 3 000 …»',A.locator('#wsfShops .cm-dlv').count()==1 and '1 500' in A.inner_text('#wsfShops .cm-dlv') and 'заказ от 3 000' in A.inner_text('#wsfShops .cm-dlv'),A.inner_text('#wsfShops')[:200])
    A.click('#wsfDlv'); A.wait_for_timeout(500); ok('включил: остались только объявления этой страницы',sorted(T(A))==sorted(i['ads']) and 'Найдено: 2 из' in A.inner_text('#wsfCount'),(T(A),A.inner_text('#wsfCount'))); A.screenshot(path='wip/dl5_web.png')
    ok('«Сбросить фильтры» виден и снимает фильтр',A.is_visible('#wsfReset')); A.click('#wsfReset'); A.wait_for_timeout(500); ok('после сброса все объявления на месте',len(T(A))==i['all'] and A.get_attribute('#wsfDlv','aria-pressed')=='false')
    ok('ноутбук: ошибок нет',not A.er,A.er)
    # человек из другого города: сюда не доставят
    C=mk(b,1535,800); C.evaluate(PREP,{'zones':{'city':{'on':True,'price':1500}},'cur':'KZT'}); C.evaluate("()=>{var m=JSON.parse(localStorage.getItem('me.profile'));m.city='Астана';localStorage.setItem('me.profile',JSON.stringify(m));localStorage.removeItem('ads.place')}"); C.reload(); C.wait_for_timeout(1800); shelf(C); C.wait_for_timeout(800)
    ok('живу в другом городе, зона только «по городу»: фильтра нет, пометки «Доставят» нет',C.locator('#wsfDlv').count()==0 and C.locator('.cm-dlv').count()==0,C.evaluate("localStorage.getItem('me.profile')")[:120])
    C.evaluate(PREP,{'zones':{'city':{'on':True,'price':1500},'country':{'on':True,'price':4000}},'cur':'KZT'}); C.reload(); C.wait_for_timeout(1800); shelf(C); C.wait_for_timeout(800)
    ok('продавец включил «по стране»: фильтр появился, цена 4 000',C.locator('#wsfDlv').count()==1 and '4 000' in C.inner_text('#wsfShops .cm-dlv'),C.inner_text('#wsfShops')[:200])
    # без файла 97
    N=mk(b,1535,800); N.evaluate(PREP,{'zones':{'city':{'on':True,'price':1500}},'cur':'KZT'}); N.evaluate("localStorage.setItem('fake.no97','1')"); N.reload(); N.wait_for_timeout(1800); shelf(N); N.wait_for_timeout(800)
    ok('без файла 97: фильтра нет, полка работает',N.locator('#wsfDlv').count()==0 and len(T(N))==i['all'] and not N.er,N.er)
    # телефон
    M=mk(b,390,800,True); M.evaluate(PREP,{'zones':{'city':{'on':True,'price':0}},'cur':'KZT'}); M.reload(); M.wait_for_timeout(1800); shelf(M); M.wait_for_timeout(900)
    ok('телефон: кнопка «Доставят ко мне · 3»',M.is_visible('#cmDlv') and 'Доставят ко мне · 3' in M.inner_text('#cmDlv'),M.inner_text('#cmDlv') if M.locator('#cmDlv').count() else M.inner_text('#comm')[:300])
    ok('телефон: у страницы «Доставят: бесплатно»',M.locator('.cm-shop .cm-dlv').count()==1 and 'бесплатно' in M.inner_text('.cm-shop .cm-dlv'))
    n0=M.locator('#cmList .cm-ad, #cmList .cm-adrow, .cm-adlist > *').count(); M.click('#cmDlv'); M.wait_for_timeout(600); n1=M.locator('#cmList .cm-ad, #cmList .cm-adrow, .cm-adlist > *').count()
    ok('телефон: включил — остались 2 объявления страницы',n1==2 and n0==i['all'] and 'Только с доставкой ко мне' in M.inner_text('#cmDlv'),(n0,n1)); M.screenshot(path='wip/dl5_phone.png')
    M.click('#cmDlv'); M.wait_for_timeout(600); ok('телефон: выключил — всё вернулось',M.locator('.cm-adlist > *').count()==i['all']); ok('телефон: ошибок нет',not M.er,M.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
