# Два человека и настоящий звонок между ними: общий помощник для проверок звонков на ноутбуке
import asyncio,threading,json,time
def relay_start(port):
    import websockets; rooms={}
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
            async with websockets.serve(relay,'localhost',port): await asyncio.Future()
        asyncio.run(main())
    threading.Thread(target=serve,daemon=True).start(); time.sleep(.5)
ARGS=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate("k=>localStorage.getItem(k)",k)
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
