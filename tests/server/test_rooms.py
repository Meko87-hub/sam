from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8861','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8861/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
SEED="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db')||'null'); if(!d){return 'нет базы'} var F=window.APP_ROOMFIND.fold, t=new Date().toISOString();
function R(id,kind,title,topic,city,members,open,extra){return Object.assign({id:id,created_at:t,kind:kind,title:title,about:'',topic:topic,city:city,open:open,code:id.replace(/[^a-f0-9]/g,''),owner:'other',fold:F(title),members:members,posts:1,last_at:t,last_text:'',closed:false},extra||{})}
d.rooms=[R('aa000000-0000-4000-8000-000000000001','channel','Футбол Ашхабад','football','Ашхабад',120,true,{live:3,last_text:'Матч сегодня в 19:00'}),
 R('aa000000-0000-4000-8000-000000000002','channel','Spartak fans','football','Мары',500,true),
 R('aa000000-0000-4000-8000-000000000003','channel','Авторынок Туркменистана','auto','Ашхабад',900,true),
 R('aa000000-0000-4000-8000-000000000004','group','Соседи Парахат','home','Ашхабад',40,true),
 R('aa000000-0000-4000-8000-000000000005','group','Закрытый клуб','','Ашхабад',7,false),
 R('aa000000-0000-4000-8000-000000000006','channel','Тайный канал','football','Ашхабад',9,false)];
d.room_members=[]; d.room_posts=[{id:1,room:'aa000000-0000-4000-8000-000000000001',author:'other',name:'Админ',body:'Матч сегодня в 19:00',created_at:t},{id:2,room:'aa000000-0000-4000-8000-000000000004',author:'other',name:'Айна',body:'Добрый вечер, соседи',created_at:t}];
localStorage.setItem('fake.db',JSON.stringify(d)); return 'ok'})()"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def ctx_(vp):
        ctx=b.new_context(viewport=vp,has_touch=True,device_scale_factor=2)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')"); pg.reload(); pg.wait_for_timeout(1000)
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(300); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName','Мерет'); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle','meret'); pg.wait_for_timeout(2300); pg.click('#meEditClose'); pg.evaluate('window.APP_NAV.back()'); pg.wait_for_timeout(300)
        print('seed', pg.evaluate(SEED)); return ctx,pg
    ctx,pg=ctx_({'width':390,'height':844})
    S=lambda: json.loads(pg.evaluate("JSON.stringify(APP_ROOMS._state())"))
    titles=lambda: pg.evaluate("Array.from(document.querySelectorAll('#rmBody .rm-card strong')).map(x=>x.textContent)")
    ok('кнопка в сфере называется «Каналы/Группы»', 'Каналы/Группы' in pg.inner_text('.orb-pl[data-go="comm"]') if pg.locator('.orb-pl[data-go="comm"]').count() else False)
    pg.evaluate("APP_FEED.go('comm')"); pg.wait_for_timeout(500)
    ok('открыт экран с двумя вкладками', pg.is_visible('#groups') and pg.inner_text('#rmTabC')=='Каналы' and pg.inner_text('#rmTabG')=='Группы')
    ok('общего списка нет: только темы и «создать»', titles()==[] and pg.locator('#rmBody .rm-chip').count()>=20 and pg.is_visible('#rmMake'), titles())
    pg.screenshot(path='shots/rooms_start.png')
    def find(q): pg.fill('#rmQ',q); pg.wait_for_timeout(700); return titles()
    r=find('фут'); ok('с первых букв «фут»: свой город первым', r[:2]==['Футбол Ашхабад','Spartak fans'], r)
    ok('подсветка набранных букв', pg.inner_text('#rmBody .rm-card mark')=='Фут')
    ok('«сейчас 3» и «ваш город» на карточке', 'сейчас 3' in pg.inner_text('#rmBody .rm-card') and 'ваш город' in pg.inner_text('#rmBody .rm-card'))
    ok('подсказка: ищу по смыслу «Футбол»', 'Футбол' in pg.inner_text('.rm-hint'))
    ok('закрытый канал в поиске не виден', 'Тайный канал' not in r)
    hs=pg.evaluate("Array.from(document.querySelectorAll('#rmBody .rm-card')).map(c=>Math.round(c.getBoundingClientRect().height))"); ok('все карточки одного размера', len(set(hs))==1 and hs[0]==150, hs)
    g=pg.evaluate("(()=>{var c=document.querySelector('#rmBody .rm-card'),r=c.getBoundingClientRect(),p=c.querySelector('.rm-pic').getBoundingClientRect(),b=c.querySelector('.rm-go').getBoundingClientRect();return {third:Math.round(p.width/r.width*100),full:Math.abs(p.height-r.height)<=3,right:Math.round(r.right-b.right),bottom:Math.round(r.bottom-b.bottom)}})()")
    ok('фото занимает треть карточки на всю высоту', 32<=g['third']<=34 and g['full'], g)
    ok('кнопка «Вступить» в правом нижнем углу', g['right']<=16 and g['bottom']<=16, g)
    ct=pg.inner_text('#rmBody .rm-card .rm-cnt'); ok('«120 подписчиков» одной строкой', ct.replace('\xa0',' ')=='120 подписчиков' and pg.evaluate("document.querySelector('#rmBody .rm-card .rm-cnt').getBoundingClientRect().height")<24, ct)
    pg.screenshot(path='shots/rooms_search.png')
    r=find('Football'); ok('«Football» находит те же', set(r)=={'Футбол Ашхабад','Spartak fans'}, r)
    r=find('aen,jk'); ok('забытая раскладка «aen,jk»', set(r)=={'Футбол Ашхабад','Spartak fans'}, r)
    r=find('futbol'); ok('латиницей «futbol»', 'Футбол Ашхабад' in r, r)
    r=find('авто'); ok('«авто» находит авторынок', r==['Авторынок Туркменистана'], r)
    r=find('ццццц'); ok('ничего нет: предлагает создать', r==[] and 'Создать канал «ццццц»' in pg.inner_text('.rm-none'))
    n0=pg.evaluate("window.__roomSearches"); pg.fill('#rmQ',''); pg.type('#rmQ','футбол',delay=30); pg.wait_for_timeout(700)
    ok('быстрый набор не шлёт запрос на каждую букву', pg.evaluate("window.__roomSearches")-n0<=2, pg.evaluate("window.__roomSearches")-n0)
    pg.click('#rmTabG'); pg.wait_for_timeout(700); ok('вкладка «Группы»: свой поиск', titles()==[] or 'Футбол Ашхабад' not in titles(), titles())
    r=find('соседи'); ok('группы: «соседи»', r==['Соседи Парахат'], r)
    r=find('sosedi'); ok('группы латиницей', r==['Соседи Парахат'], r)
    ok('в группе — «участников»', 'участник' in pg.inner_text('#rmBody .rm-card .rm-cnt'), pg.inner_text('#rmBody .rm-card .rm-cnt'))
    pg.click('#rmBody .rm-card'); pg.wait_for_timeout(700)
    ok('группа открылась, видно сообщение и автора', pg.is_visible('#room') and 'Добрый вечер' in pg.inner_text('#rrFeed') and 'Айна' in pg.inner_text('#rrFeed'))
    ok('не участник: кнопка «Вступить»', pg.is_visible('#rrJoin')); pg.click('#rrJoin'); pg.wait_for_timeout(800)
    ok('после вступления можно писать', pg.is_visible('#rrText'))
    pg.fill('#rrText','Всем привет'); pg.click('#rrSend'); pg.wait_for_timeout(800)
    ok('моё сообщение справа', pg.locator('#rrFeed .rm-post.me').count()==1 and 'Всем привет' in pg.inner_text('#rrFeed .rm-post.me'))
    pg.screenshot(path='shots/rooms_group.png')
    ok('сфера СЭМа спрятана, чтобы не мешать писать', pg.evaluate("document.getElementById('orb').hidden"))
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(600); ok('назад → список', not pg.is_visible('#room') and pg.is_visible('#groups'))
    pg.click('#rmClear'); pg.wait_for_timeout(600); ok('«Мои группы» показывает вступленную', titles()==['Соседи Парахат'], titles())
    # канал: читатель
    pg.click('#rmTabC'); pg.wait_for_timeout(500); find('фут'); pg.click('#rmBody .rm-card'); pg.wait_for_timeout(700); pg.click('#rrJoin'); pg.wait_for_timeout(800)
    ok('в канале читатель не пишет: «Выключить звук»', not pg.locator('#rrText').count() and pg.inner_text('#rrMute')=='Выключить звук')
    pg.click('#rrMute'); pg.wait_for_timeout(500); ok('звук выключен', pg.inner_text('#rrMute')=='Включить звук')
    pg.click('#rrMenu'); pg.wait_for_timeout(300); mt=pg.inner_text('#rmSheetBox'); ok('меню читателя: пригласить, пожаловаться, выйти; без «Изменить»', all(x in mt for x in ['Пригласить','Пожаловаться','Выйти']) and 'Изменить' not in mt and 'Удалить' not in mt, mt.replace('\n',' | '))
    pg.click('#rrLeave'); pg.wait_for_timeout(200); ok('выход просит второе касание', pg.is_visible('#room')); pg.click('#rrLeave'); pg.wait_for_timeout(700)
    ok('вышел → список', not pg.is_visible('#room'))
    # создать канал
    pg.click('#rmClear'); pg.wait_for_timeout(300); pg.click('#rmNew'); pg.wait_for_timeout(300)
    ok('шторка «Новый канал»', 'Новый канал' in pg.inner_text('#rmSheetBox')); pg.screenshot(path='shots/rooms_create.png')
    pg.click('#rmCreate'); pg.wait_for_timeout(200); ok('без названия не создаёт', 'не короче' in pg.inner_text('.rm-msg'))
    import base64, io
    from PIL import Image
    buf=io.BytesIO(); Image.new('RGB',(900,600),(220,60,40)).save(buf,'JPEG'); 
    pg.set_input_files('#rmPhotoFile',{'name':'shop.jpg','mimeType':'image/jpeg','buffer':buf.getvalue()}); pg.wait_for_timeout(600)
    ok('фото выбрано и показано', 'url(' in pg.evaluate("document.querySelector('.rm-photo .rm-pic').style.background"))
    ok('город подставлен из страницы человека', pg.input_value('#rmCity')=='Ашхабад')
    pg.click('#rmWorld'); pg.wait_for_timeout(150); ok('«Международный» прячет поле города', not pg.is_visible('#rmCity'))
    pg.fill('#rmTitle','Мой магазин'); pg.fill('#rmAbout','Новинки каждый день'); pg.click('.rm-chips.pick .rm-chip:has-text("Купля и продажа")'); pg.click('#rmCreate'); pg.wait_for_timeout(900)
    ok('канал создан и открыт, владелец пишет', pg.is_visible('#room') and pg.inner_text('#rrTitle')=='Мой магазин' and pg.is_visible('#rrText'), S())
    pg.fill('#rrText','Скидка 20% сегодня'); pg.press('#rrText','Enter'); pg.fill('#rrText','Скидка 20% сегодня'); pg.click('#rrSend'); pg.wait_for_timeout(800)
    rm=pg.evaluate("JSON.parse(localStorage.getItem('fake.db')).rooms.filter(r=>r.title==='Мой магазин')[0]")
    ok('канал сохранён международным, с фото до 30 КБ', rm['city']=='' and rm['photo'].startswith('data:image/jpeg') and len(rm['photo'])<30000, (rm['city'],len(rm['photo'])))
    ok('фото в шапке канала', 'url(' in pg.evaluate("document.getElementById('rrAva').style.background"))
    ok('запись в канале', 'Скидка 20%' in pg.inner_text('#rrFeed')); pg.screenshot(path='shots/rooms_channel.png')
    pg.click('#rrFeed .rm-post'); pg.wait_for_timeout(300); ok('меню записи: удалить', 'Удалить' in pg.inner_text('#rmSheetBox')); pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(300)
    ok('назад закрыл шторку, канал остался', pg.is_visible('#room') and not pg.is_visible('#rmSheet'))
    pg.click('#rrMenu'); pg.wait_for_timeout(300); mt=pg.inner_text('#rmSheetBox'); ok('меню владельца: изменить, новая ссылка, удалить; без «Выйти»', all(x in mt for x in ['Пригласить','Изменить','Новая ссылка','Удалить канал']) and 'Выйти' not in mt and 'Пожаловаться' not in mt, mt.replace('\n',' | '))
    pg.click('#rrEdit'); pg.wait_for_timeout(300); pg.fill('#rmTitle','Мой магазин 24'); pg.click('#rmShut'); pg.click('#rmCreate'); pg.wait_for_timeout(900)
    ok('изменение сохранено', pg.inner_text('#rrTitle')=='Мой магазин 24' and 'закрытый' in pg.inner_text('#rrSub'), pg.inner_text('#rrSub'))
    code=pg.evaluate("JSON.parse(localStorage.getItem('fake.db')).rooms.filter(r=>r.title==='Закрытый клуб')[0].code")
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(500); ok('в «Моих каналах» новый канал', 'Мой магазин 24' in titles(), titles())
    mc=pg.inner_text('#rmBody .rm-card'); ok('моя карточка: «Международный», фото, тот же размер', 'Международный' in mc and 'url(' in pg.evaluate("document.querySelector('#rmBody .rm-card .rm-pic').style.background") and pg.evaluate("Math.round(document.querySelector('#rmBody .rm-card').getBoundingClientRect().height)")==150, mc.replace('\n',' | '))
    pg.screenshot(path='shots/rooms_mine.png')
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(500); ok('назад из списка → лента', not pg.is_visible('#groups'))
    # приглашение по ссылке
    pg.goto(U+'?room='+code); pg.wait_for_timeout(3200)
    ok('ссылка-приглашение: вступил в закрытую группу', pg.is_visible('#room') and pg.inner_text('#rrTitle')=='Закрытый клуб' and S()['role']=='member', S())
    ok('адрес очищен от кода', 'room=' not in pg.url)
    # голосом через СЭМа
    def say(q):
        pg.evaluate("APP_FEED.go('feed'); document.getElementById('openAssistant').click()"); pg.wait_for_timeout(300); pg.fill('#q',q); pg.press('#q','Enter'); pg.wait_for_timeout(1500)
    say('Сэм, найди канал про футбол')
    ok('СЭМ: «найди канал про футбол» → результаты', pg.is_visible('#groups') and pg.is_hidden('#assistant') and titles()[:1]==['Футбол Ашхабад'] and S()['tab']=='channel', (titles(),S()))
    say('подпиши')
    ok('СЭМ: «подпиши» → вступил в первый', pg.is_visible('#room') and pg.inner_text('#rrTitle')=='Футбол Ашхабад' and S()['role']=='member', S())
    say('найди группу соседи'); ok('СЭМ: «найди группу соседи»', S()['tab']=='group' and titles()==['Соседи Парахат'], (titles(),S()))
    say('открой каналы'); ok('СЭМ: «открой каналы»', pg.is_visible('#groups') and S()['tab']=='channel' and S()['q']=='', S())
    say('нужен сантехник'); ok('мастер по-прежнему запрос, не канал', pg.is_visible('#assistant') and 'Сантехник' in pg.inner_text('#log'))
    say('отмена'); pg.evaluate("document.getElementById('closeAssistant') && document.getElementById('closeAssistant').click()")
    # база ещё не обновлена
    pg.evaluate("localStorage.setItem('fake.norooms','1')"); pg.goto(U); pg.wait_for_timeout(1200); pg.evaluate("APP_FEED.go('comm')"); pg.wait_for_timeout(600); pg.fill('#rmQ','фут'); pg.wait_for_timeout(700)
    ok('без файла 25: понятная подсказка', 'файл 25' in pg.inner_text('#rmBody'), pg.inner_text('#rmBody')[:80])
    pg.evaluate("localStorage.removeItem('fake.norooms')")
    ctx.close()
    ctx,pg=ctx_({'width':800,'height':1280}); pg.evaluate("APP_FEED.go('comm')"); pg.wait_for_timeout(500); pg.fill('#rmQ','Football'); pg.wait_for_timeout(800); pg.screenshot(path='shots/rooms_tablet.png')
    ok('планшет: результаты видны', len(pg.evaluate("Array.from(document.querySelectorAll('#rmBody .rm-card')).map(x=>1)"))==2)
    b.close()
finally: srv.terminate()
print('ошибки страницы:',errs); print('ИТОГ:', 'BAD '+str(bad) if bad else 'всё ok')
