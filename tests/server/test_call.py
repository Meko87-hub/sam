from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8797','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8797/index.html'; bad=0; errs=[]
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
    pg.click('#pfRail [data-act=write]'); pg.wait_for_timeout(500); pg.fill('#chText',text); pg.click('#chSend'); pg.wait_for_timeout(400); pg.click('#chBack'); pg.wait_for_timeout(300)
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
        async with websockets.serve(relay,'localhost',8798): await asyncio.Future()
    asyncio.run(main())
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.5)
ARGS=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS)
    def user():
        ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,permissions=['microphone','camera']); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        ctx.add_init_script("localStorage.setItem('fake.ws','ws://localhost:8798'); window.addEventListener('DOMContentLoaded',()=>{ if(window.APP_CONFIG) APP_CONFIG.ice=[]; });")
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(500); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    A=user(); B=user()
    page(A,'Мерет','meret'); sync(A,B); page(B,'Айка','ayka_g'); sync(B,A)
    _d=json.loads(A.evaluate("localStorage.getItem('fake.db')")); _d['call_rules']={x['id']:'all' for x in _d['people']}; A.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(_d))
    write(A,'ayka','Привет'); sync(A,B); people(B); B.wait_for_timeout(2500)
    people(A); A.click('.pe-item .pe-row'); A.wait_for_timeout(600)
    ok('в шапке чата кнопки звонка и видео', A.is_visible('#chCall') and A.is_visible('#chVideo'))
    A.click('#chCall'); A.wait_for_timeout(1500)
    ok('исходящий: экран звонка', A.is_visible('#call') and A.inner_text('#callName')=='Айка' and 'Звоним' in A.inner_text('#callStatus'), A.inner_text('#callStatus'))
    A.screenshot(path='shots/call_out.png')
    B.wait_for_timeout(3500)
    ok('у Айки входящий звонок', B.is_visible('#call') and B.is_visible('#callIn') and B.inner_text('#callName')=='Мерет' and 'Входящий' in B.inner_text('#callStatus'))
    B.screenshot(path='shots/call_in.png')
    B.click('#callYes'); A.wait_for_timeout(5000)
    ok('соединились: у обоих идёт время', 'live' in A.get_attribute('#call','class') and 'live' in B.get_attribute('#call','class') and ':' in A.inner_text('#callStatus'), (A.get_attribute('#call','class'), A.inner_text('#callStatus'), B.inner_text('#callStatus')))
    ok('звук собеседника приходит', A.evaluate("(()=>{const s=document.getElementById('callAudio').srcObject;return !!s && s.getAudioTracks().length>0})()") and B.evaluate("(()=>{const s=document.getElementById('callAudio').srcObject;return !!s && s.getAudioTracks().length>0})()"))
    A.screenshot(path='shots/call_live.png')
    A.click('#callMic'); A.wait_for_timeout(200); ok('микрофон выключается', 'off' in A.get_attribute('#callMic','class') and A.evaluate("APP_CALL.active()"))
    A.click('#callEnd'); A.wait_for_timeout(2500)
    ok('завершили: у обоих экран закрыт', A.is_hidden('#call') and B.is_hidden('#call'))
    sync(A,B); A.wait_for_timeout(1200)
    ok('в переписке запись о звонке с длительностью', A.locator('.ch-msg.att-call').count()==1 and 'звонок' in A.inner_text('.att-call').lower(), A.inner_text('#chLog')[-120:])
    # видеозвонок
    A.click('#chVideo'); A.wait_for_timeout(1500); B.wait_for_timeout(3500)
    ok('входящий видеозвонок', B.is_visible('#callIn') and 'видео' in B.inner_text('#callYesT'))
    B.click('#callYes'); A.wait_for_timeout(6000)
    vw=A.evaluate("document.getElementById('callRemote').videoWidth"); vwb=B.evaluate("document.getElementById('callRemote').videoWidth")
    ok('видео у обоих', 'video' in A.get_attribute('#call','class') and vw>0 and vwb>0, (vw,vwb))
    ok('своё окошко видео видно', A.is_visible('#callSelf'))
    A.screenshot(path='shots/call_video.png'); B.screenshot(path='shots/call_video_b.png')
    B.click('#callEnd'); A.wait_for_timeout(2500); ok('Айка положила трубку — у Мерета экран закрылся', A.is_hidden('#call') and B.is_hidden('#call'))
    # отклонённый
    A.click('#chCall'); A.wait_for_timeout(1500); B.wait_for_timeout(3500); B.click('#callNo'); A.wait_for_timeout(2500)
    ok('отклонили: экран закрыт', A.is_hidden('#call') and B.is_hidden('#call'))
    sync(A,B); A.wait_for_timeout(1500); ok('запись «пропущенный звонок»', A.locator('.ch-msg.att-call .ch-callb.missed').count()==1)
    A.screenshot(path='shots/call_log.png')
    ok('ошибок нет', not errs, errs)
finally:
  srv.terminate(); print('ошибок:',bad)
