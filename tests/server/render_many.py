import sys, asyncio
from playwright.async_api import async_playwright
from PIL import Image
proj, outdir, assets = sys.argv[1:4]
names = sys.argv[4:]
m = {'ea0416aa25775466ce1fbc02acd2fa56': 'earth-day.jpg', 'fdd610830b161aa098c853cd4027203c': 'earth-night-gold.jpg', '5e2b1f63fb7f6b3183d22cf2c86b1439': 'clouds.jpg', '754f3b7a4800c3695142313500952347': 'space3x.jpg'}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        for n in names:
            s = open(f'{proj}/{n}.dc.html', encoding='utf-8').read()
            body = s[s.index('<x-dc>') + 6:s.index('</x-dc>')]
            helmet = body[body.index('<helmet>') + 8:body.index('</helmet>')]
            body = body[body.index('</helmet>') + 9:].replace('{{accent}}', '#7DD3FC')
            html = '<!doctype html><html><head><meta charset="utf-8">' + helmet + '</head><body style="margin:0;background:#000">' + body + '</body></html>'
            for k, v in m.items():
                html = html.replace('/_blob/' + k, 'file://' + assets + '/' + v)
            hp = f'{outdir}/{n}.html'
            open(hp, 'w', encoding='utf-8').write(html)
            await pg.goto('file://' + hp)
            await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f'{outdir}/{n}.png')
        await b.close()
asyncio.run(main())
ims = [Image.open(f'{outdir}/{n}.png').resize((390, 844), Image.LANCZOS) for n in names]
sheet = Image.new('RGB', (390 * len(ims) + 10 * (len(ims) - 1), 844), (20, 20, 20))
for i, im in enumerate(ims):
    sheet.paste(im, (i * 400, 0))
sheet.save(f'{outdir}/sheet-' + '-'.join(names) + '.png')
