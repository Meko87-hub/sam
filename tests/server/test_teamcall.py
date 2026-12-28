from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8787','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8787/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
def page(pg,name,handle):
    pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
    pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(200)
def write(pg,handle,text):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(700); pg.click('.pe-row'); pg.wait_for_timeout(300)
    pg.click('.pf-go[data-act=write]'); pg.wait_for_timeout(500); pg.fill('#chText',text); pg.click('#chSend'); pg.wait_for_timeout(400); pg.click('#chBack'); pg.wait_for_timeout(300)
def people(pg):
    pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(700)
def names(pg): return pg.locator('.pe-item .pe-mid strong').all_inner_texts()
import asyncio, threading, websockets
rooms={}
async def relay(ws):
    joined=set()
    try:
        async for raw in ws:
            m=json.loads(raw)
            if 'join' in m: rooms.setdefault(m['join'],set()).add(ws); joined.add(m['join']); continue
            for peer in list(rooms.get(m['room'],())):
                if peer is not ws:
                    try: await peer.send(json.dumps({'event':m['event'],'payload':m['payload']}))
                    except Exception: pass
    finally:
        for r in joined: rooms.get(r,set()).discard(ws)
def serve():
    async def main():
        async with websockets.serve(relay,'localhost',8788): await asyncio.Future()
    asyncio.run(main())
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.5)
ARGS=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS)
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,permissions=['microphone','camera']); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script("localStorage.setItem('fake.ws','ws://localhost:8788'); window.addEventListener('DOMContentLoaded',()=>{ if(window.APP_CONFIG) APP_CONFIG.ice=[]; });")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
    def setall(d):
        for pg in (O,W,X,C): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
    O=user(); W=user(); X=user(); C=user()
    page(O,'Айна','ayna_v'); sync(O,W); page(W,'Мерет','meret_v'); sync(W,X); page(X,'Довлет','dovlet_s'); sync(X,C); page(C,'Сердар','serdar_k')
    d=D(C); ids={x['handle']:x['id'] for x in d['people']}; oid,wid,xid,cid=ids['ayna_v'],ids['meret_v'],ids['dovlet_s'],ids['serdar_k']
    d['shops']=[{'id':'shop-v','owner':oid,'created_at':'2026-12-01T01:00:00.000Z','name':'Ресторан «Айна»','kind':'restaurant','items':[{'t':'Плов','p':'30'}],'country':'Туркменистан','city':'Ашхабад','area':'Мир 2','mode':'place','about':'','hours':'','photo':'','places':[],'calls':'all'}]
    d['shop_staff']={'shop-v':[wid,xid]}; d['shop_staff_lvl']={'shop-v':{wid:2,xid:1}}; d['shop_staff_rt']={'shop-v':{wid:['orders','chat','posts','menu','setup','coupons'],xid:['orders','coupons']}}
    d['call_rules']={x['id']:'all' for x in d['people']}
    setall(d)
    for pg in (O,W,X,C): pg.reload()
    C.wait_for_timeout(2500)
    # клиент звонит странице
    C.evaluate("window.APP_SERVER.shopById('shop-v').then(function(p){window.APP_BIZ.view(p)})"); C.wait_for_timeout(1500)
    ok('у клиента на странице кнопка «Позвонить»', C.is_visible('#bvCall')); C.click('#bvCall'); C.wait_for_timeout(2500)
    ok('исходящий звонок странице', C.is_visible('#call') and 'Ресторан' in C.inner_text('#callName') and 'Звоним' in C.inner_text('#callStatus'), C.inner_text('#callStatus') if C.is_visible('#call') else '')
    O.wait_for_timeout(4500)
    ok('звонит у хозяина и у сотрудника с правом «переписка»', O.is_visible('#callIn') and W.is_visible('#callIn') and O.inner_text('#callName')=='Сердар' and W.inner_text('#callName')=='Сердар', (O.is_visible('#callIn'),W.is_visible('#callIn')))
    ok('в подписи — по какой странице звонок', 'Ресторан «Айна»' in W.inner_text('#callStatus'), W.inner_text('#callStatus'))
    ok('у сотрудника «заказы» не звонит', X.is_hidden('#call'))
    W.screenshot(path='wip/tc_in.png')
    # сотрудник отвечает первым
    O.evaluate("window.__t=[]; (function(){var o=window.APP_SAM.toast; window.APP_SAM.toast=function(x){window.__t.push(String(x)); return o.apply(this,arguments)}})()")
    W.click('#callYes'); C.wait_for_timeout(6000)
    ok('сотрудник ответил: разговор идёт у клиента и сотрудника', 'live' in (C.get_attribute('#call','class') or '') and 'live' in (W.get_attribute('#call','class') or ''), (C.inner_text('#callStatus'), W.inner_text('#callStatus')))
    ok('у хозяина звонок погас', O.is_hidden('#call'))
    ok('хозяину сказано, кто ответил: «Этому клиенту ответил @meret_v»', any('Этому клиенту ответил @meret_v' in x for x in O.evaluate('window.__t')), str(O.evaluate('window.__t')))
    C.click('#callEnd'); C.wait_for_timeout(2500)
    ok('клиент положил трубку — экран закрыт у обоих', C.is_hidden('#call') and W.is_hidden('#call'))
    dd=D(C); pc=[c for c in dd['chats'] if c.get('shop')=='shop-v']
    ok('звонок записан в переписку со страницей', len(pc)==1 and any(m['chat_id']==pc[0]['id'] and m.get('kind')=='call' for m in dd['messages']))
    # отказ одного не обрывает звонок у другого
    C.wait_for_timeout(800); C.click('#bvCall'); C.wait_for_timeout(2500); O.wait_for_timeout(4500)
    ok('второй звонок: снова звонит у обоих', O.is_visible('#callIn') and W.is_visible('#callIn'))
    W.click('#callNo'); W.wait_for_timeout(1500)
    ok('сотрудник отклонил — у хозяина продолжает звонить, клиент ждёт', W.is_hidden('#call') and O.is_visible('#callIn') and C.is_visible('#call') and 'Звоним' in C.inner_text('#callStatus'), C.inner_text('#callStatus') if C.is_visible('#call') else 'закрыт')
    O.click('#callNo'); C.wait_for_timeout(2500)
    ok('отклонили все — клиенту честно: никто не может ответить', C.is_hidden('#call') and O.is_hidden('#call'))
    # команда звонит клиенту от имени страницы
    for pg in (O,W,X): sync(C,pg)
    W.reload(); W.wait_for_timeout(2500)
    chat_id=[c for c in D(C)['chats'] if c.get('shop')=='shop-v'][0]['id']
    W.evaluate("([c,p])=>window.APP_CHAT.openTeam(c,p,{id:'shop-v',name:'Ресторан «Айна»'})",[chat_id,{'id':cid,'name':'Сердар','handle':'serdar_k','photo':''}]); W.wait_for_timeout(1500)
    ok('в чате команды с клиентом есть кнопка звонка', W.is_visible('#chCall')); W.click('#chCall'); W.wait_for_timeout(2500); C.wait_for_timeout(4500)
    ok('клиенту звонит страница: название и имя сотрудника', C.is_visible('#callIn') and 'Ресторан «Айна»' in C.inner_text('#callName') and 'Мерет' in C.inner_text('#callName'), C.inner_text('#callName') if C.is_visible('#call') else 'нет звонка')
    C.screenshot(path='wip/tc_page_in.png')
    C.click('#callYes'); W.wait_for_timeout(6000)
    ok('соединились', 'live' in (C.get_attribute('#call','class') or '') and 'live' in (W.get_attribute('#call','class') or ''))
    W.click('#callEnd'); W.wait_for_timeout(2500); ok('завершили', C.is_hidden('#call') and W.is_hidden('#call'))
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
