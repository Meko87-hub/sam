import sys, re, asyncio
from playwright.async_api import async_playwright
src, out_html, out_png, assets = sys.argv[1:5]
s = open(src, encoding='utf-8').read()
body = s[s.index('<x-dc>') + 6:s.index('</x-dc>')]
helmet = body[body.index('<helmet>') + 8:body.index('</helmet>')]
body = body[body.index('</helmet>') + 9:]
m = {'ea0416aa25775466ce1fbc02acd2fa56': 'earth-day.jpg', 'fdd610830b161aa098c853cd4027203c': 'earth-night-gold.jpg', '1fafd03a6253dd95e621cbf7b50fc279': 'space.jpg', '5e2b1f63fb7f6b3183d22cf2c86b1439': 'clouds.jpg', '754f3b7a4800c3695142313500952347': 'space3x.jpg'}
html = '<!doctype html><html><head><meta charset="utf-8">' + helmet + '</head><body style="margin:0;background:#000">' + body + '</body></html>'
for k, v in m.items():
    html = html.replace('/_blob/' + k, 'file://' + assets + '/' + v)
open(out_html, 'w', encoding='utf-8').write(html)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=3)
        await pg.goto('file://' + out_html)
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=out_png)
        await b.close()
asyncio.run(main())
