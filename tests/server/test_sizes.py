import sys, asyncio
from playwright.async_api import async_playwright
app, out = sys.argv[1:3]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        await pg.goto('file://' + app + '/index.html')
        for w, h in [(320, 568), (360, 640), (375, 667), (390, 844), (430, 932), (820, 1180)]:
            await pg.set_viewport_size({'width': w, 'height': h})
            await pg.wait_for_timeout(300)
            q = await pg.locator('.quick').bounding_box(); d = await pg.locator('.dock').bounding_box(); g = await pg.locator('.globe').bounding_box()
            ok = q['y'] + q['height'] <= d['y'] + 1 and d['y'] + d['height'] <= h
            print(f'{w}x{h}: кнопки до {round(q["y"]+q["height"])}, панель с {round(d["y"])} до {round(d["y"]+d["height"])}, Земля {round(g["width"])} - ', 'помещается' if ok else 'НЕ ПОМЕЩАЕТСЯ')
        await pg.set_viewport_size({'width': 360, 'height': 640}); await pg.wait_for_timeout(300)
        await pg.screenshot(path=out + '/app3.png')
        await pg.evaluate("document.getElementById('openAssistant').click()"); await pg.wait_for_timeout(400)
        on = await pg.locator('#soundOn').is_visible(); off = await pg.locator('#soundOff').is_visible()
        print('значок звука: включён виден', on, '| выключен виден', off)
        await b.close()
asyncio.run(main())
