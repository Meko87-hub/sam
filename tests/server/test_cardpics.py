from playwright.sync_api import sync_playwright
import subprocess, time, json, datetime
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8874','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8874/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def put(pg,d): pg.evaluate("v=>localStorage.setItem('fake.db',v)",json.dumps(d))
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('intro.off','1')"); pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2600); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    A=user(); page(A,'Мерет','meret_c'); B=user(); sync(A,B); page(B,'Айна Оразова','ayna_c'); sync(B,A)
    ids={x['handle']:x['id'] for x in D(B)['people']}; a,bb=ids['meret_c'],ids['ayna_c']
    person=A.evaluate("APP_SERVER.person('%s')"%bb); A.evaluate("p=>APP_CHAT.openWith(p)",person); A.wait_for_timeout(900)
    ok('чат открыт', A.is_visible('#chat'))
    A.click('#chPic'); A.wait_for_timeout(250)
    ok('в меню вложений есть «Открытка»', A.is_visible('#chAtt [data-a=card]') and 'Открытка' in A.inner_text('#chAtt [data-a=card]'))
    A.click('#chAtt [data-a=card]'); A.wait_for_timeout(400)
    ok('открылся выбор открытки на весь экран', A.is_visible('#cdPick') and 'для Айна Оразова' in A.inner_text('#cdFor'))
    A.click('#cdOcc >> text=Пасха'); A.wait_for_timeout(400)
    ok('Пасха: пять общих картинок, первая выбрана, адресат один', A.locator('#cdArts .cdp-art.photo').count()==5 and A.locator('#cdArts .cdp-art.photo.on').count()==1 and A.locator('#cdRole .cdp-chip').count()==1, str(A.locator('#cdArts .cdp-art').count()))
    ok('Пасха: текст с именем, предпросмотр с картинкой', 'Пасх' in A.input_value('#cdText') and A.locator('#cdPrev img.cd-photo').count()==1 and A.is_enabled('#cdSend'), A.input_value('#cdText'))
    A.locator('#cdArts .cdp-art.photo').nth(2).click(); A.wait_for_timeout(300); A.screenshot(path='wip/card_easter.png')
    A.click('#cdOcc >> text=Рождество'); A.wait_for_timeout(400)
    ok('Рождество: 5 общих картинок + рисунки', A.locator('#cdArts .cdp-art.photo').count()>=5, str(A.locator('#cdArts .cdp-art.photo').count()))
    A.click('#cdOcc >> text=Новруз'); A.wait_for_timeout(300); A.click('#cdRole >> text=Мама'); A.wait_for_timeout(400)
    A.screenshot(path='wip/card_pick.png')
    ok('Новруз, мама: картинка с надписью в предпросмотре', A.locator('#cdPrev .cd-cap').count()==1 and A.inner_text('#cdPrev .cd-cap')=='Любимой маме')
    A.screenshot(path='wip/card_nowruz.png')
    ok('свёрнуто: картинка мамы + кнопка «Все картинки праздника · ещё 16»', A.locator('#cdArts .cdp-art.photo').count()==1 and 'ещё 16' in A.inner_text('#cdAllPics'), A.inner_text('#cdArts')[:80])
    A.click('#cdAllPics'); A.wait_for_timeout(300)
    ok('развёрнуто: 17 картинок Новруза на выбор', A.locator('#cdArts .cdp-art.photo').count()==17 and A.locator('#cdAllPics').count()==0)
    A.locator('#cdArts .cdp-art.photo').nth(3).click(); A.wait_for_timeout(300)
    ok('чужая картинка, а надпись всё равно «Любимой маме»', A.locator('#cdArts .cdp-art.photo.on').count()==1 and A.locator('#cdArts .cdp-art.photo').nth(3).get_attribute('class').find(' on')>0 and A.inner_text('#cdPrev .cd-cap')=='Любимой маме')
    A.screenshot(path='wip/card_nowruz.png', full_page=False)
    A.evaluate("document.getElementById('cdText').scrollIntoView({block:'end'})"); A.wait_for_timeout(300); A.screenshot(path='wip/card_words.png')
    t0=A.input_value('#cdText'); c0=A.inner_text('#cdCnt'); A.click('#cdOther'); A.wait_for_timeout(200); t1=A.input_value('#cdText'); A.click('#cdOther'); A.wait_for_timeout(200); A.click('#cdWordsBack'); A.wait_for_timeout(200)
    ok('слова: «Дальше» меняет, «Назад» возвращает предыдущие', t1!=t0 and A.input_value('#cdText')==t1 and A.inner_text('#cdCnt').startswith('2 из'), c0+' → '+A.inner_text('#cdCnt'))
    A.click('#cdWordsBack'); A.wait_for_timeout(150); A.click('#cdWordsBack'); A.wait_for_timeout(200)
    ok('«Назад» с первого — на последний (по кругу)', A.inner_text('#cdCnt').split(' из ')[0]==A.inner_text('#cdCnt').split(' из ')[1], A.inner_text('#cdCnt'))
    A.click('#cdSend'); A.wait_for_timeout(1200)
    msg=[m['text'] for m in D(A)['messages']][-1]
    ok('в сообщении метка адресата .r1; в чате надпись «Любимой маме»', msg.strip().endswith('.r1›') and A.locator('#chat .cd .cd-cap').last.inner_text()=='Любимой маме', msg[-30:])
    A.click('#chPic'); A.wait_for_timeout(250); A.click('#chAtt [data-a=card]'); A.wait_for_timeout(400)
    A.click('#cdOcc >> text=Пасха'); A.wait_for_timeout(300); A.click('#cdSend'); A.wait_for_timeout(1200)
    ok('открытка Пасхи отправлена и показана в чате картинкой', A.locator('#chat .cd img.cd-photo').count()>=1 and 'Со Светлой Пасхой!' in A.inner_text('#chat'))
    ok('ошибок нет', not errs, str(errs[:2]))
finally:
    srv.terminate()
print('плохих:',bad)
