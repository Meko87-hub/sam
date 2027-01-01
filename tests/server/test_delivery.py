# Доставка, шаг 1: продавец включает зоны и ставит цены; на странице видно, куда и за сколько
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8924'))
import json
VIEW="id=>{var d=JSON.parse(localStorage.getItem('fake.db'));(window.APP_BIZ.view||window.APP_BIZ.show)(d.shops.filter(x=>x.id===id)[0])}"
def db(A): return json.loads(A.evaluate("localStorage.getItem('fake.db')"))
Z="[].map.call(document.querySelectorAll('#dlvSet .dlv-zone[data-z]'),z=>z.getAttribute('data-z')).join()"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    M=mk(b,390,800,True); M.evaluate(VIEW,'shM0'); M.wait_for_timeout(1300)
    ok('хозяин: строка «Доставка. Не настроена» и кнопка «Настроить»',M.is_visible('#bvDelivery') and 'Не настроена' in M.inner_text('#bvDelivery') and M.inner_text('#bvDeliverySet')=='Настроить',M.evaluate("(document.getElementById('bvDelivery')||{}).outerHTML"))
    M.click('#bvDeliverySet'); M.wait_for_timeout(900); ok('кафе: только две зоны — по городу и за город',M.evaluate(Z)=='city,out',M.evaluate(Z))
    ok('поля цены скрыты, пока зона выключена',not M.is_visible('#dlvSet .dlv-price'))
    M.click('#dlvSet .dlv-zone[data-z=city] .dlv-sw'); M.wait_for_timeout(200); M.click('#dlvSave'); M.wait_for_timeout(300); ok('включил зону без цены: просит цену',('Укажите цену' in M.inner_text('#dlvNote')) and not db(M).get('shop_delivery',{}).get('shM0'),M.inner_text('#dlvNote'))
    M.fill('#dlvSet .dlv-zone[data-z=city] .dlv-price','20'); M.click('#dlvSet .dlv-zone[data-z=out] .dlv-sw'); M.fill('#dlvSet .dlv-zone[data-z=out] .dlv-price','150'); M.fill('#dlvSet .dlv-km','300'); M.click('#dlvSave'); M.wait_for_timeout(400)
    ok('за город дальше 100 км не сохранить','от 1 до 100' in M.inner_text('#dlvNote'),M.inner_text('#dlvNote')); M.fill('#dlvSet .dlv-km','100'); M.screenshot(path='wip/dl_set.png'); M.click('#dlvSave'); M.wait_for_timeout(1000)
    r=db(M)['shop_delivery']['shM0']; ok('сохранено: город 20, за город 150 до 100 км, валюта страны',r['zones']=={'city':{'on':True,'price':20},'out':{'on':True,'price':150,'km':100}} and r['cur']=='KZT',r)
    t=M.inner_text('#bvDelivery'); ok('на странице: «по городу — 20 … · за город до 100 км — 150 …» и «Изменить»','по городу — 20' in t and 'за город до 100 км — 150' in t and M.inner_text('#bvDeliverySet')=='Изменить',t); M.screenshot(path='wip/dl_page.png')
    M.click('#bvDeliverySet'); M.wait_for_timeout(900); ok('при повторном открытии значения на месте',M.input_value('#dlvSet .dlv-zone[data-z=city] .dlv-price')=='20' and M.input_value('#dlvSet .dlv-km')=='100' and M.is_checked('#dlvSet .dlv-zone[data-z=out] .dlv-sw'))
    M.click('#dlvSet .dlv-zone[data-z=city] .dlv-sw'); M.click('#dlvSet .dlv-zone[data-z=out] .dlv-sw'); M.click('#dlvSave'); M.wait_for_timeout(900); ok('выключил всё: зон нет',db(M)['shop_delivery']['shM0']['zones']=={}); ok('кафе: ошибок нет',not M.er,M.er)
    # магазин одежды: четыре зоны; покупатель видит только включённые
    M.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));var s=d.shops.filter(x=>x.id==='shM0')[0];s.places=['clothes:Женская одежда › Платья'];s.kind='shop';d.shop_delivery={shA:{zones:{city:{on:true,price:0},out:{on:true,price:1500,km:50}},cur:'KZT'}};localStorage.setItem('fake.db',JSON.stringify(d))}")
    M.reload(); M.wait_for_timeout(1800); M.evaluate("document.getElementById('meBtn').click()"); M.wait_for_timeout(800); M.evaluate("()=>{var p=APP_BIZ.pages()[0];APP_BIZ.view(p)}"); M.wait_for_timeout(1300); M.click('#bvDeliverySet'); M.wait_for_timeout(900)
    ok('магазин: четыре зоны — город, регион, страна, другие страны',M.evaluate(Z)=='city,region,country,world',M.evaluate(Z)); M.evaluate("document.querySelector('#dlvSet .brg-x').click()")
    M.evaluate(VIEW,'shA'); M.wait_for_timeout(1300); t=M.inner_text('#bvDelivery'); ok('покупатель видит: «по городу — бесплатно · за город до 50 км — 1 500 …», без кнопки настройки','по городу — бесплатно' in t and 'за город до 50 км — 1 500' in t and not M.evaluate("!!document.querySelector('#bvDelivery #bvDeliverySet')"),t)
    M.evaluate("()=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.shop_delivery={};localStorage.setItem('fake.db',JSON.stringify(d))}"); M.reload(); M.wait_for_timeout(1800); M.evaluate(VIEW,'shA'); M.wait_for_timeout(1200); ok('доставки нет — покупателю строка не показывается',not M.is_visible('#bvDelivery'))
    N=mk(b,390,800,True); N.evaluate("localStorage.setItem('fake.no93','1')"); N.reload(); N.wait_for_timeout(1800); N.evaluate(VIEW,'shM0'); N.wait_for_timeout(1200); ok('без файла 93 страница работает, доставки просто нет',not N.is_visible('#bvDelivery') and not N.er,N.er)
    W2=mk(b,1910,1000); W2.evaluate("document.getElementById('webBiz').click()"); W2.wait_for_timeout(1500); W2.evaluate("document.getElementById('webMine').classList.contains('open')||document.getElementById('webMineH').click()"); W2.wait_for_timeout(400)
    ok('ноутбук: в разделе «Мой бизнес» есть «Доставка»',W2.locator('#webMineL [data-m=delivery]').count()==1); W2.click('#webMineL [data-m=delivery]'); W2.wait_for_timeout(1300); ok('ноутбук: открывает настройку зон',W2.is_visible('#dlvSet .dlv-zone')); W2.screenshot(path='wip/dl_web.png'); ok('ноутбук: ошибок нет',not W2.er,W2.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
