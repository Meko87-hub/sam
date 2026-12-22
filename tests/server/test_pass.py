from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8812','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8812/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def sync(src,dst):
    for k in ('fake.db','fake.seq'):
        v=src.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: dst.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(w=412,h=915):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(600); pg.evaluate("localStorage.setItem('orb.told','true')"); return pg
    # ---- регистрация: почта → код → пароль → место
    A=user(); A.evaluate("APP_AUTH.open()"); A.wait_for_timeout(300)
    ok('на первом экране есть «У меня уже есть страница»', A.is_visible('#auHave'))
    A.click('#auTabs [data-m=email]'); A.fill('#auEmail','mekan@test.tm'); A.check('#auTerms'); A.click('#auGo'); A.wait_for_timeout(400)
    A.fill('#auOtp','123456'); A.wait_for_timeout(600)
    ok('после кода — экран пароля', A.is_visible('#auPass') and A.inner_text('#auPTitle')=='Придумайте пароль')
    A.fill('#auPNew','abc12'); A.wait_for_timeout(80)
    ok('короткий пароль: кнопка выключена, подсказка', A.is_disabled('#auPGo') and 'Ещё 3' in A.inner_text('#auPNote'), A.inner_text('#auPNote'))
    A.fill('#auPNew','abcdefgh'); A.wait_for_timeout(80)
    ok('без цифры: просит цифру', A.is_disabled('#auPGo') and 'цифру' in A.inner_text('#auPNote'))
    A.fill('#auPNew','12345678'); A.wait_for_timeout(80)
    ok('без буквы: просит букву', A.is_disabled('#auPGo') and 'букву' in A.inner_text('#auPNote'))
    A.fill('#auPNew','Mekan2026'); A.wait_for_timeout(80)
    ok('хороший пароль: кнопка включена', A.is_enabled('#auPGo') and A.inner_text('#auPNote')=='')
    ok('пароль скрыт точками', A.get_attribute('#auPNew','type')=='password')
    A.click('.au-eye[data-for=auPNew]'); ok('глаз показывает пароль', A.get_attribute('#auPNew','type')=='text')
    ok('назад с экрана пароля не пускает', A.evaluate("APP_AUTH.back()") is True and A.is_visible('#auPass'))
    A.click('#auPGo'); A.wait_for_timeout(500)
    ok('пароль сохранён, дальше — место', A.is_visible('#auPlace') and 'Почта подтверждена' in A.inner_text('#auOk'))
    row=[x for x in json.loads(A.evaluate("localStorage.getItem('fake.db')"))['auth'] if x.get('email')=='mekan@test.tm'][0]
    ok('на сервере у записи есть пароль', row.get('pw')=='Mekan2026')
    lg=A.evaluate("APP_SERVER.myLogin()"); ok('приложение знает: почта и пароль есть', lg=={'email':'mekan@test.tm','pw':True}, str(lg))
    aid=A.evaluate("APP_SERVER.myId()")
    # ---- другое устройство: вход по паролю
    B=user(); sync(A,B); B.evaluate("APP_AUTH.open()"); B.wait_for_timeout(300); B.click('#auHave'); B.wait_for_timeout(200)
    ok('экран входа открыт, кнопка выключена', B.is_visible('#auLogin') and B.is_disabled('#auLGo'))
    B.fill('#auLEmail','Mekan@Test.tm'); B.fill('#auLPass','wrongpass1'); B.wait_for_timeout(80); B.click('#auLGo'); B.wait_for_timeout(500)
    ok('неверный пароль: понятная ошибка', 'не подошли' in B.inner_text('#auLNote') and B.is_visible('#auLogin'), B.inner_text('#auLNote'))
    B.fill('#auLPass','Mekan2026'); B.wait_for_timeout(80)
    with B.expect_navigation(): B.click('#auLGo')
    B.wait_for_timeout(900)
    ok('вход по паролю: та же страница', B.evaluate("APP_SERVER.myId()")==aid and B.evaluate("APP_SERVER.registered()") is True)
    # ---- забыли пароль
    C=user(); sync(A,C); C.evaluate("APP_AUTH.open()"); C.wait_for_timeout(300); C.click('#auHave'); C.wait_for_timeout(200)
    C.click('#auForgot'); C.wait_for_timeout(200)
    ok('забыли пароль без почты: просит почту', 'введите почту' in C.inner_text('#auLNote'))
    C.fill('#auLEmail','nobody@test.tm'); C.click('#auForgot'); C.wait_for_timeout(400)
    ok('забыли пароль, почты нет: понятная ошибка', 'такой почтой нет' in C.inner_text('#auLNote'), C.inner_text('#auLNote'))
    C.fill('#auLEmail','mekan@test.tm'); C.click('#auForgot'); C.wait_for_timeout(500)
    ok('код отправлен, сказано про новый пароль', C.is_visible('#auCode') and 'новый пароль' in C.inner_text('#auSent'))
    C.fill('#auOtp','123456'); C.wait_for_timeout(600)
    ok('после кода — «Новый пароль»', C.is_visible('#auPass') and C.inner_text('#auPTitle')=='Новый пароль')
    C.fill('#auPNew','Drugoy2027'); C.wait_for_timeout(80)
    with C.expect_navigation(): C.click('#auPGo')
    C.wait_for_timeout(900)
    ok('новый пароль: вошли в ту же страницу', C.evaluate("APP_SERVER.myId()")==aid)
    D=user(); sync(C,D); D.evaluate("APP_AUTH.open()"); D.wait_for_timeout(300); D.click('#auHave'); D.fill('#auLEmail','mekan@test.tm'); D.fill('#auLPass','Mekan2026'); D.wait_for_timeout(80); D.click('#auLGo'); D.wait_for_timeout(500)
    ok('старый пароль больше не подходит', 'не подошли' in D.inner_text('#auLNote'))
    D.fill('#auLPass','Drugoy2027'); D.wait_for_timeout(80)
    with D.expect_navigation(): D.click('#auLGo')
    D.wait_for_timeout(900); ok('новый пароль подходит', D.evaluate("APP_SERVER.myId()")==aid)
    # ---- из настроек: сменить пароль
    D.evaluate("APP_AUTH.password()"); D.wait_for_timeout(700)
    ok('настройки: сразу экран кода на свою почту', D.is_visible('#auCode') and 'mekan@test.tm' in D.inner_text('#auSent'))
    D.fill('#auOtp','123456'); D.wait_for_timeout(600); D.fill('#auPNew','Tretiy2028'); D.wait_for_timeout(80)
    with D.expect_navigation(): D.click('#auPGo')
    D.wait_for_timeout(900)
    ok('настройки: пароль сменён', [x for x in json.loads(D.evaluate("localStorage.getItem('fake.db')"))['auth'] if x.get('email')=='mekan@test.tm'][0]['pw']=='Tretiy2028')
    # ---- «Создать страницу» возвращает к регистрации
    F=user(); F.evaluate("APP_AUTH.open()"); F.wait_for_timeout(300); F.click('#auHave'); F.fill('#auLEmail','new@test.tm'); F.click('#auNew'); F.wait_for_timeout(200)
    ok('«Создать страницу»: регистрация по почте, адрес перенесён', F.is_visible('#auStart') and F.is_visible('#auEmail') and F.input_value('#auEmail')=='new@test.tm')
    # ---- планшет: окна целиком на экране
    T=user(800,1280); T.evaluate("APP_AUTH.open()"); T.wait_for_timeout(300); T.click('#auHave'); T.wait_for_timeout(200)
    bx=T.locator('#auLGo').bounding_box(); eb=T.locator('.au-eye[data-for=auLPass]').bounding_box(); ib=T.locator('#auLPass').bounding_box()
    ok('планшет: кнопка «Войти» на экране', bx and bx['x']>=0 and bx['x']+bx['width']<=800 and bx['y']+bx['height']<=1280, str(bx))
    ok('планшет: глаз внутри поля пароля', eb and ib and eb['x']>=ib['x'] and eb['x']+eb['width']<=ib['x']+ib['width']+1 and eb['y']>=ib['y']-1, f'{eb} {ib}')
    A.screenshot(path='/home/claude/wip/pass_place.png'); T.screenshot(path='/home/claude/wip/pass_login_tablet.png')
    G=user(); G.evaluate("APP_AUTH.open()"); G.wait_for_timeout(300); G.screenshot(path='/home/claude/wip/pass_start.png'); G.click('#auHave'); G.fill('#auLEmail','mekan@test.tm'); G.fill('#auLPass','Mekan2026'); G.wait_for_timeout(150); G.screenshot(path='/home/claude/wip/pass_login.png')
    ok('ошибок на странице нет', not errs, str(errs[:2]))
finally:
    srv.terminate()
print('всё ok' if not bad else f'ошибок: {bad}')
