# Экран звонка на ноутбуке: исходящий, входящий, разговор, видео
import sys; sys.path.insert(0,'scripts')
from webcall_lib import *
exec(open('scripts/test_websw.py',encoding='utf-8').read().split("try:\n")[0].replace('8873','8900')); relay_start(8883)
W,H=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (1535,702); CS=open('scripts/call_seed.js',encoding='utf-8').read()
def two(b,w=W,h=H):
    def user():
        x=b.new_context(viewport={'width':w,'height':h},permissions=['microphone','camera']); x.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=F,content_type='application/javascript')); x.add_init_script("localStorage.setItem('fake.ws','ws://localhost:8883');window.addEventListener('DOMContentLoaded',()=>{if(window.APP_CONFIG)APP_CONFIG.ice=[]})")
        A=x.new_page(); A.er=[]; A.on('pageerror',lambda e:A.er.append(str(e)[:300])); A.goto('http://127.0.0.1:8900/'); A.wait_for_timeout(1200); return A
    A=user(); B=user(); A.evaluate(SEED); A.evaluate(S2,1); A.evaluate(CS); bid=B.evaluate("JSON.parse(localStorage.getItem('sam.session')).id")
    A.evaluate("""(b)=>{var d=JSON.parse(localStorage.getItem('fake.db')),me=JSON.parse(localStorage.getItem('sam.session')).id,t=new Date().toISOString();d.people.push({id:b,handle:'leila_d',name:'Лейла Дан',city:'Алматы',about:'',photo:'',tags:[],seen_at:t,created_at:t,num:'100004155501',numk:'plain'});d.friends.push({who:me,whom:b,ok:true,created_at:t});d.chats.push({id:'cz',a:me,b:b,last_at:t,last_text:'Привет',last_sender:me});d.messages.push({id:9500,chat_id:'cz',sender:me,text:'Привет',created_at:t});d.call_rules={};d.people.forEach(p=>d.call_rules[p.id]='all');localStorage.setItem('fake.db',JSON.stringify(d))}""",bid)
    sync(A,B); B.evaluate("()=>{localStorage.setItem('orb.told','true');localStorage.setItem('me.profile',JSON.stringify({handle:'leila_d',name:'Лейла Дан',city:'Алматы'}));localStorage.setItem('me.place',JSON.stringify({country:'Казахстан',region:'',city:'Алматы'}))}"); A.reload(); B.reload(); A.wait_for_timeout(2500); return A,B
if __name__=='__main__':
  try:
    with sync_playwright() as p:
      b=p.chromium.launch(channel='chrome',args=ARGS); A,B=two(b); s=lambda P,n: P.screenshot(path='wip/call_%s.png'%n)
      A.click('.wb-i[data-k=calls]'); A.wait_for_timeout(900); A.click('#dlTabBook'); A.wait_for_timeout(700); A.locator('.dl-crow',has_text='Лейла').locator('.dl-rmain').click(); A.wait_for_timeout(500); A.click('#doCall'); A.wait_for_timeout(1800); s(A,'out'); s(B,'in'); print(B.is_visible('#callIn'))
      B.click('#callYes'); A.wait_for_timeout(2500); s(A,'talk'); A.click('#callMini'); A.wait_for_timeout(400); A.click('.wb-i[data-k=chats]'); A.wait_for_timeout(900); s(A,'mini'); A.click('#callWho'); A.click('#callEnd'); A.wait_for_timeout(2500); s(A,'after'); A.click('.wb-i[data-k=calls]'); A.wait_for_timeout(900); A.click('#dlTabBook'); A.wait_for_timeout(600); A.locator('.dl-crow',has_text='Лейла').locator('.dl-rmain').click(); A.wait_for_timeout(400); A.click('#doVideo'); A.wait_for_timeout(1800); B.click('#callYes'); A.wait_for_timeout(3000); s(A,'video'); A.click('#callMini'); A.wait_for_timeout(500); s(A,'vmini'); A.click('#callEnd'); print(A.er,B.er)
  finally: srv.terminate()
