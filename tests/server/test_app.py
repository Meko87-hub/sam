import sys, asyncio
from playwright.async_api import async_playwright
app, out = sys.argv[1:3]
async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto('file://' + app + '/index.html')
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=out + '/app1.png')
        chips = await pg.locator('.chip').count()
        await pg.locator('.chip').nth(0).click()
        await pg.wait_for_timeout(600)
        await pg.fill('#q', 'мне одиноко')
        await pg.press('#q', 'Enter')
        await pg.wait_for_timeout(600)
        await pg.fill('#q', 'какая завтра погода')
        await pg.press('#q', 'Enter')
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=out + '/app2.png')
        bots = await pg.locator('.msg.bot').all_inner_texts()
        await pg.click('#closeAssistant')
        hidden = await pg.locator('#assistant').is_hidden()
        await pg.locator('.dock [data-soon]').nth(0).click()
        toast = await pg.locator('#toast').inner_text()
        # short phone
        await pg.set_viewport_size({'width': 360, 'height': 640})
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=out + '/app3.png')
        dock = await pg.locator('.dock').bounding_box()
        await b.close()
    print('chips', chips, '| bot messages', len(bots), '| closed', hidden, '| toast:', toast)
    for t in bots: print(' -', t[:70].replace('\n', ' '))
    print('dock bottom on 360x640:', round(dock['y'] + dock['height']), 'of 640')
    print('console errors:', errors)
asyncio.run(main())
