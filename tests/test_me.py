from playwright.sync_api import sync_playwright
import re, json
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    for name,w,h in [('phone',390,844),('tablet',756,1210),('tabletL',1210,756)]:
        ctx=b.new_context(viewport={'width':w,'height':h}); ctx.route(re.compile(r'https://(telegram\.org|t\.me|www\.instagram\.com|www\.tiktok\.com)/.*'),lambda r:r.fulfill(body='<html><body style="background:#123;color:#fff">embed</body></html>',content_type='text/html'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(400)
        pg.screenshot(path=f'shots/me_{name}_home.png')
        pg.click('#meBtn'); pg.wait_for_timeout(400)
        ok(name+' своя страница пустая', pg.is_visible('#me') and pg.inner_text('#pfName')=='Ваше имя' and pg.inner_text('.pf-main')=='Заполнить страницу')
        pg.click('.pf-main'); pg.wait_for_timeout(300)
        ok(name+' открылась настройка', pg.is_visible('#meEdit') and pg.is_hidden('#me') and pg.inner_text('#meFill')=='Заполнено на 0%')
        pg.screenshot(path=f'shots/me_{name}_empty.png')
        pg.set_input_files('#meFile','/tmp/face.jpg'); pg.wait_for_timeout(500)
        pg.fill('#meName','Мерет'); pg.fill('#meAbout','Люблю футбол, дороги и хороший кофе'); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle','meret')
        for t in ['Футбол','Путешествия','Автомобили']: pg.click(f'#meTags button >> text={t}')
        # сети: ошибка, потом верное
        pg.click('.me-net-main >> nth=0'); pg.fill('#meNetInput','!!'); pg.click('#meNetSave'); ok(name+' неверное имя отклонено', 'Не похоже' in pg.inner_text('#meNetNote'))
        pg.fill('#meNetInput','https://t.me/Mmeko87'); pg.click('#meNetSave')
        pg.click('.me-net-main >> nth=1'); pg.fill('#meNetInput','@meret.travel'); pg.press('#meNetInput','Enter')
        pg.click('.me-net-main >> nth=2'); pg.fill('#meNetInput','https://www.tiktok.com/@meret_auto?lang=ru'); pg.click('#meNetSave')
        nets=pg.locator('.me-net-main span').all_inner_texts(); ok(name+' три сети', nets==['@Mmeko87','@meret.travel','@meret_auto'], str(nets))
        ok(name+' ссылки', pg.locator('.me-net .me-open').evaluate_all('e=>e.map(a=>a.href)')==['https://t.me/Mmeko87','https://www.instagram.com/meret.travel/','https://www.tiktok.com/@meret_auto'])
        # витрина
        pg.fill('#mePinInput','просто текст'); pg.click('#mePinSave'); ok(name+' не ссылка отклонена', 'Нужна ссылка' in pg.inner_text('#mePinNote'))
        for u in ['https://t.me/Mmeko87/154','https://www.instagram.com/reel/Cx9_abcDEF1/?igsh=xyz','https://www.tiktok.com/@meret_auto/video/7301234567890123456?is_from_webapp=1']:
            pg.fill('#mePinInput',u); pg.click('#mePinSave')
        pg.fill('#mePinInput','https://t.me/s/Mmeko87/154'); pg.click('#mePinSave'); ok(name+' повтор отклонён', 'уже в витрине' in pg.inner_text('#mePinNote') and pg.locator('.me-pin').count()==3)
        ok(name+' заполнено 100%', pg.inner_text('#meFill')=='Страница заполнена')
        ok(name+' до нажатия чужих сервисов нет', pg.locator('#meEdit iframe, #meEdit script').count()==0)
        pg.locator('.me-pin-show').nth(0).click(); pg.wait_for_timeout(300)
        src=pg.locator('#meEdit iframe').first.get_attribute('src'); ok(name+' TikTok по нажатию', src.startswith('https://www.tiktok.com/player/v1/7301234567890123456'), src)
        pg.locator('.me-pin-show').nth(0).click(); pg.wait_for_timeout(200); ok(name+' Instagram по нажатию', pg.locator('#meEdit iframe').nth(1).get_attribute('src')=='https://www.instagram.com/reel/Cx9_abcDEF1/embed/')
        pg.locator('.me-pin-show').nth(0).click(); pg.wait_for_timeout(200); ok(name+' Telegram по нажатию', pg.locator('#meEdit script[data-telegram-post="Mmeko87/154"]').count()==1)
        pg.click('[data-vis=nets]'); 
        d=json.loads(pg.evaluate("localStorage.getItem('me.profile')")); ok(name+' сохранено', d['name']=='Мерет' and d['vis']['nets'] is False and d['vis']['tags'] is True and len(d['pins'])==3 and len(d['photo'])<60000, str(len(d['photo'])))
        ov=pg.evaluate("(()=>{const b=document.querySelector('#meEdit .page-body');return [...document.querySelectorAll('#meEdit *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left<-1).length})()"); ok(name+' ничего не вылезает', ov==0, ov)
        pg.reload(); pg.wait_for_timeout(400); ok(name+' фото в шапке после перезагрузки', pg.locator('#meBtnPic img').count()==1)
        pg.click('#meBtn'); pg.wait_for_timeout(400); pg.screenshot(path=f'shots/me_{name}_view.png')
        ok(name+' страница показывает данные', pg.inner_text('#pfName')=='Мерет' and pg.inner_text('#pfSub')=='@meret · Ашхабад' and pg.locator('#pfTags .pf-chip').all_inner_texts()==['Футбол','Путешествия','Автомобили'] and pg.locator('#pfNets .pf-net').count()==3 and pg.locator('#pfPic img').count()==1 and pg.inner_text('.pf-main')=='Изменить страницу')
        pg.click('[data-tab=pins]'); pg.wait_for_timeout(200); ok(name+' витрина на странице без кнопок удаления', pg.locator('#pfPins .me-pin').count()==3 and pg.locator('#pfPins .me-pin-del').count()==0)
        pg.click('.pf-ghost'); pg.wait_for_timeout(300); ok(name+' пример страницы', pg.is_visible('#pfDemo') and pg.inner_text('.pf-main')=='Написать' and pg.locator('#pfGrid .pf-tile').count()==9)
        pg.click('.pf-main'); pg.wait_for_timeout(200); ok(name+' «Написать» на примере объясняет, что это пример', 'пример страницы' in pg.inner_text('#toast'))
        pg.click('#meClose'); pg.wait_for_timeout(200); ok(name+' из примера назад к своей', pg.is_visible('#me') and pg.inner_text('#pfName')=='Мерет')
        pg.click('#meClose'); pg.wait_for_timeout(200); ok(name+' закрылась', pg.is_hidden('#me'))
        pg.click('#dockPeople'); pg.wait_for_timeout(300); ok(name+' «Люди» открывают пример', pg.is_visible('#pfDemo')); pg.click('#meClose'); ok(name+' из «Людей» закрывается сразу', pg.is_hidden('#me'))
        pg.click('#openAssistant'); pg.fill('#q','моя страница'); pg.press('#q','Enter'); pg.wait_for_timeout(300); ok(name+' команда СЭМу', pg.is_visible('#me') and pg.is_hidden('#assistant'))
        ctx.close()
    b.close()
print('bad:',bad,'errors:',errs)
