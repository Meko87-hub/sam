from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8871','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8871/index.html'; bad=0; errs=[]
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
        async with websockets.serve(relay,'localhost',8872): await asyncio.Future()
    asyncio.run(main())
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.5)
ARGS=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS)
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,permissions=['microphone','camera']); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script("localStorage.setItem('fake.ws','ws://localhost:8872'); window.addEventListener('DOMContentLoaded',()=>{ if(window.APP_CONFIG) APP_CONFIG.ice=[]; });")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    D=lambda pg: json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
    def openPage(pg,handle):
        pg.evaluate("document.getElementById('dockPeople').click()"); pg.wait_for_timeout(300); pg.fill('#peQ',handle); pg.wait_for_timeout(800); pg.click('.pe-row'); pg.wait_for_timeout(700)
    for name,(w,h) in [('ph',(390,844)),('tab',(800,1280))]:
        ctxs=[]
        def user2():
            c=b.new_context(viewport={'width':w,'height':h},has_touch=True); c.grant_permissions(['microphone','camera'])
            c.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
            pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(300); pg.evaluate("localStorage.setItem('orb.told','true')"); pg.reload(); pg.wait_for_timeout(700); return pg
        A=user2(); B=user2(); page(A,'Мерет','meret'+name); sync(A,B); page(B,'Айка','ayka'+name); B.wait_for_timeout(300)
        d=D(B); me=[x for x in d['people'] if x['handle']=='ayka'+name][0]; me['tags']=['Футбол','Бокс','Спорт','Автомобили','Музыка','Технологии','Бизнес','Семья и дети']; B.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d)); sync(B,A)
        for hand in ['right','left']:
            A.evaluate("h=>localStorage.setItem('app.hand',h)",hand); A.reload(); A.wait_for_timeout(1200); openPage(A,'ayka'); A.wait_for_timeout(900)
            bx=lambda s: A.locator(s).bounding_box()
            vd=bx('.pf-go[data-act=video]'); cl=bx('.pf-go[data-act=call]'); wr=bx('.pf-go[data-act=write]'); sh=bx('#pfTop [data-act=share]'); sv=bx('#pfTop [data-act=save]'); fl=bx('#pfRare [data-act=flag]')
            nm=bx('#pfName'); pl=bx('#pfSub ~ .nm'); st=bx('#pfStats'); gl=bx('.pf-planet') if A.locator('.pf-planet').count() else None
            ok(name+' '+hand+': три кнопки-иконки: видеозвонок, звонок, написать — сверху вниз, без подписей', A.locator('#pfRail .pf-go').count()==3 and vd and cl and wr and vd['y']<cl['y']<wr['y'] and A.locator('#pfRail .pf-rl:visible').count()==0, (vd,cl,wr))
            ok(name+' '+hand+': стоят сбоку под рабочей рукой, у края', ((vd['x']>w-90) if hand=='right' else (vd['x']+vd['width']<90)), vd)
            ok(name+' '+hand+': на уровне имени и номера, выше блока с цифрами', vd['y']>=nm['y']-12 and vd['y']<nm['y']+40 and (wr['y']+wr['height']<=st['y']+1 or st['x']+st['width']<=vd['x'] or st['x']>=vd['x']+vd['width']), (nm,vd,wr,st))
            ok(name+' '+hand+': не закрывают имя и номер', (vd['x']>=max(nm['x']+nm['width'],pl['x']+pl['width'])) if hand=='right' else (vd['x']+vd['width']<=min(nm['x'],pl['x'])), (nm,pl,vd))
            ok(name+' '+hand+': удобны пальцу', min(vd['width'],vd['height'],cl['height'],wr['height'])>=48 and cl['y']-(vd['y']+vd['height'])>=6, (vd,cl))
            ok(name+' '+hand+': «Поделиться» и «Закрепить» вверху слева, жалоба внизу с другой стороны', sh and sv and sh['y']<90 and fl and ((fl['x']<w/2) if hand=='right' else (fl['x']>w/2)), (sh,fl))
            y0=vd['y']; A.evaluate("(function(){var b=document.getElementById('pfBody');var sp=document.createElement('div');sp.style.height='400px';sp.id='tsp';b.appendChild(sp);b.scrollTop=160;})()"); A.wait_for_timeout(120)
            ok(name+' '+hand+': страница движется — кнопки на месте и стеклянные', abs(bx('.pf-go[data-act=video]')['y']-y0)<1 and 'dim' in A.get_attribute('#pfRail','class') and bx('#pfName')['y']<nm['y']-100)
            if hand=='right': A.screenshot(path='/home/claude/wip/rail_%s_dim.png'%name)
            A.wait_for_timeout(1000); ok(name+' '+hand+': остановилась — снова яркие', 'dim' not in A.get_attribute('#pfRail','class'))
            A.evaluate("document.getElementById('pfBody').scrollTop=0;var x=document.getElementById('tsp');if(x){x.remove();}"); A.wait_for_timeout(1000)
            A.screenshot(path='/home/claude/wip/rail_%s_%s.png'%(name,hand))
            A.click('#pfTop [data-act=save]'); A.wait_for_timeout(200); ok(name+' '+hand+': «Закрепить» работает', A.inner_text('#pfTop [data-act=save] .pf-rl')=='Закреплено'); A.click('#pfTop [data-act=save]'); A.wait_for_timeout(200)
            A.click('.pf-go[data-act=video]'); A.wait_for_timeout(900); ok(name+' '+hand+': видеозвонок чужому — по правилу, отказ с объяснением', A.is_visible('#callNoBox')); A.click('#callNoOk') if A.is_visible('#callNoOk') else A.evaluate("document.getElementById('callNoBox').hidden=true")
            A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200)
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
