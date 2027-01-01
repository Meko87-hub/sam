import sys
exec(open('scripts/shot_sf.py',encoding='utf-8').read().split("try:\n")[0].replace('8902','8904'))
EX="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db'));function hx(k){return ('0'.repeat(31)+k.toString(16)).slice(-32)}var p=d.posts.filter(x=>x.title==='Toyota Corolla, 2018')[0];p.pics=[hx(5)+'_1600x900.jpg',hx(9)+'_1600x900.jpg',hx(14)+'_1600x900.jpg'];p.body='Один хозяин, обслуживалась у дилера. Зимняя резина в подарок. Торг у машины.';p.facts=p.facts.concat([['Год','2018'],['Пробег','64 000 км'],['Цвет','Белый'],['Торг','Небольшой']]);localStorage.setItem('fake.db',JSON.stringify(d))})()"""
def mk(b,w=W,h=H,touch=False):
    x=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript')); x.route('**/__pic/**',lambda r:r.fulfill(path=P[sum(map(ord,r.request.url))%len(P)],content_type='image/jpeg'))
    A=x.new_page(); A.er=[]; A.on('pageerror',lambda e:A.er.append(str(e)[:300])); A.goto('http://127.0.0.1:8904/'); A.wait_for_timeout(900); A.evaluate(SEED); A.evaluate(S2,1); A.evaluate(SS); A.evaluate(EX); A.reload(); A.wait_for_timeout(1800); return A
def openad(A,t='Corolla'):
    A.evaluate("()=>{APP_FEED.go('new');APP_COMM.shelf('auto','Продажа автомобилей','Легковые')}"); A.wait_for_timeout(1000); A.locator('.cm-adc, .cm-ad',has_text=t).first.click(); A.wait_for_timeout(1200)
if __name__=='__main__':
  try:
    with sync_playwright() as p:
      b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); A=mk(b); openad(A); A.screenshot(path='wip/ad_one.png'); A.evaluate("document.getElementById('adBody').scrollTop=520"); A.wait_for_timeout(400); A.screenshot(path='wip/ad_low.png'); openad(A,'Hyundai'); A.screenshot(path='wip/ad_nopic.png'); print(A.er)
  finally: srv.terminate()
