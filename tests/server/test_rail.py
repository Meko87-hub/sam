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
            A.evaluate("h=>localStorage.setItem('app.hand',h)",hand); A.reload(); A.wait_for_timeout(1200); openPage(A,'ayka')
            bx=lambda s: A.locator(s).bounding_box()
            wr=bx('.pf-go[data-act=write]'); cl=bx('.pf-go[data-act=call]'); sh=bx('#pfTop [data-act=share]'); sv=bx('#pfTop [data-act=save]'); fl=bx('#pfRare [data-act=flag]')
            ok(name+' '+hand+': «Поделиться» и «Закрепить» вверху слева, в один ряд', sh and sv and sh['y']<90 and abs(sh['y']-sv['y'])<3 and sv['x']+sv['width']<w*0.6, (sh,sv))
            if name=='tab':
                ok(name+' '+hand+': планшет — «Написать» и «Позвонить» сбоку под рабочей рукой', A.locator('#pfRail .pf-rb').count()==2 and A.is_hidden('#pfTalk') and ((wr['x']>w*0.8) if hand=='right' else (wr['x']<w*0.2)) and cl['y']>wr['y'], (wr,cl))
                ok(name+' '+hand+': жалоба с другой стороны', fl and ((fl['x']<w/2) if hand=='right' else (fl['x']>w/2)), fl)
                top=min(wr['y'],cl['y']); over=[]
                for s in ['#pfSocial','.pf-tabs','#pfTags','.pf-stats']:
                    r=A.locator(s).first.bounding_box()
                    if r and r['y']+r['height']>top+2 and not (r['x']>wr['x']+wr['width'] or r['x']+r['width']<wr['x']): over.append(s)
                ok(name+' '+hand+': боковые кнопки ничего не закрывают', not over, over)
            else:
                ac=bx('#pfSocial'); tg=bx('#pfTags') or bx('.pf-tabs')
                ok(name+' '+hand+': телефон — «Написать» и «Позвонить» рядом, сразу под «Подписаться», плавающих кнопок нет', A.locator('#pfRail .pf-rb').count()==0 and A.locator('#pfTalk .pf-tk').count()==2 and abs(wr['y']-cl['y'])<2 and wr['x']<cl['x'] and wr['y']>=ac['y']+ac['height'] and wr['y']+wr['height']<=tg['y']+1, (wr,cl,ac,tg))
                ok(name+' '+hand+': кнопки крупные, удобны пальцу', wr['height']>=50 and wr['width']>=150 and cl['width']>=150, (wr,cl))
            A.screenshot(path='/home/claude/wip/rail_%s_%s.png'%(name,hand))
            A.click('#pfTop [data-act=save]'); A.wait_for_timeout(200); ok(name+' '+hand+': «Закрепить» работает', A.inner_text('#pfTop [data-act=save] .pf-rl')=='Закреплено'); A.click('#pfTop [data-act=save]'); A.wait_for_timeout(200)
            A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200); A.evaluate("window.APP_NAV.back()"); A.wait_for_timeout(200)
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
