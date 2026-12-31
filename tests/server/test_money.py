# Валюта по стране человека: списки, подписи, подбор заведения, кошелёк, речь, вход на новом устройстве
import subprocess,time,json
from playwright.sync_api import sync_playwright
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8879','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8); U='http://127.0.0.1:8879/'; bad=0
def ok(n,v,d=''):
    global bad
    print(('ok  ' if v else 'BAD ')+n,'' if v else d); bad+=0 if v else 1
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def page(country,city='',extra=None):
        x=b.new_context(viewport={'width':390,'height':844},has_touch=True); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        d=dict(extra or {}); 
        if country: d['me.place']=json.dumps({'country':country,'region':'','city':city},ensure_ascii=False)
        x.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;var d=%s;Object.keys(d).forEach(function(k){localStorage.setItem(k,d[k])})}"%json.dumps(d,ensure_ascii=False))
        A=x.new_page(); er=[]; A.on('pageerror',lambda e:er.append(str(e))); A.goto(U); A.wait_for_timeout(1500); A.er=er; return A
    for c,cur,sign,steps in (('Туркменистан','TMT','ман.','до 150 ман.'),('Турция','TRY','TMT','до 1 000 TRY'),('Германия','EUR','TMT','до 20 EUR'),('Перу','PEN','TMT','до 20 USD'),('Ямайка','USD','TMT','до 20 USD'),('','TMT','ман.','до 150 ман.')):
        A=page(c); n=c or 'страна неизвестна'
        ok(n+': своя валюта '+cur,A.evaluate("APP_REGION.cur()")==cur,A.evaluate("APP_REGION.cur()"))
        L=A.evaluate("APP_FORMS.currencies"); ok(n+': в списке первая, без повторов',L[0]==cur and len(set(L))==len(L) and {'USD','EUR','TMT'}<=set(L),str(L))
        ok(n+': манаты подписаны «%s»'%sign,A.evaluate("APP_REGION.sign('TMT')")==sign and A.evaluate("APP_BIZ.price({t:'x',p:50})").endswith('50 '+sign))
        A.evaluate("APP_VENUE.find?APP_VENUE.find():APP_VENUE.openFind()"); A.wait_for_timeout(500); t=A.locator('#vfPrice button').all_inner_texts(); ok(n+': цена банкета в своих деньгах',t[1]==steps,str(t)); 
        if c=='Турция': A.locator('#vfPrice').scroll_into_view_if_needed(); A.screenshot(path='wip/money_tr.png')
        ok(n+': без ошибок',not A.er,str(A.er[:3])); A.context.close()
    for c,say,want in (('Азербайджан','продам диван за 200 манат','AZN'),('Туркменистан','продам диван за 200 манат','TMT'),('Беларусь','продам стол 50 рублей','BYN'),('Россия','продам стол 50 рублей','RUB'),('Азербайджан','продам стол 50 долларов','USD')):
        A=page(c); r=A.evaluate("s=>{var T=window.APP_TELL,f=T.price||T._price;return f?f(s):null}",say); 
        ok('%s: «%s» → %s'%(c,say,want),bool(r) and r.get('cur')==want,str(r)); A.context.close()
    A=page('Турция',extra={'ads.cur':'"USD"','biz.cur':'USD'}); ok('выбранная вручную валюта главнее',A.evaluate("JSON.parse(localStorage.getItem('ads.cur'))")=='USD'); A.context.close()
    # вход на новом устройстве
    A=page(''); A.evaluate("""()=>{}""")
    A.evaluate("(async()=>{await APP_SERVER.accountSave({country:'Казахстан',region:'',city:'Алматы',email:'a@b.cc'})})()"); A.wait_for_timeout(300)
    r=A.evaluate("(async()=>{try{return await Promise.race([APP_SERVER.accountPlace(),new Promise(r=>setTimeout(()=>r("долго"),4000))])}catch(e){return String(e.message)}})()"); ok('место читается из учётной записи',isinstance(r,dict) and r.get('country')=='Казахстан',str(r)); A.context.close()
finally: srv.terminate()
print('ошибок:',bad)
