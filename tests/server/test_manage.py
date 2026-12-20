from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8863','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8863/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
SEED="""(()=>{var d=JSON.parse(localStorage.getItem('fake.db')||'null'); if(!d){return 'нет базы'} var F=window.APP_ROOMFIND.fold, t=new Date().toISOString();
function R(id,kind,title,topic,city,members,open,extra){return Object.assign({id:id,created_at:t,kind:kind,title:title,about:'',topic:topic,city:city,open:open,code:id.replace(/[^a-f0-9]/g,''),owner:'other',fold:F(title),members:members,posts:1,last_at:t,last_text:'',closed:false},extra||{})}
d.rooms=[R('aa000000-0000-4000-8000-000000000001','channel','Футбол Ашхабад','football','Ашхабад',120,true,{live:3,last_text:'Матч сегодня в 19:00'}),
 R('aa000000-0000-4000-8000-000000000002','channel','Spartak fans','football','Мары',500,true),
 R('aa000000-0000-4000-8000-000000000003','channel','Авторынок Туркменистана','auto','Ашхабад',900,true),
 R('aa000000-0000-4000-8000-000000000004','group','Соседи Парахат','home','Ашхабад',40,true),
 R('aa000000-0000-4000-8000-000000000005','group','Закрытый клуб','','Ашхабад',7,false),
 R('aa000000-0000-4000-8000-000000000006','channel','Тайный канал','','Ашхабад',9,false,{last_text:'секрет'})];
d.room_members=[]; d.room_posts=[{id:1,room:'aa000000-0000-4000-8000-000000000001',author:'other',name:'Админ',body:'Матч сегодня в 19:00',created_at:t},{id:2,room:'aa000000-0000-4000-8000-000000000004',author:'other',name:'Айна',body:'Добрый вечер, соседи',created_at:t}];
var day=86400000; d.people=(d.people||[]).filter(function(x){return x.id!=='other'}); d.people.push({id:'other',handle:'admin_tm',name:'Сердар Админов',city:'Ашхабад',about:'',photo:'',tags:[],seen_at:t,created_at:new Date(Date.now()-5*day).toISOString(),name_at:new Date(Date.now()-2*day).toISOString(),photo_at:null});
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
    ctx,pg=ctx_({'width':800,'height':1280})
    DB=lambda: json.loads(pg.evaluate("localStorage.getItem('fake.db')"))
    pg.evaluate("APP_FEED.go('comm')"); pg.wait_for_timeout(500); pg.click('#rmTabG'); pg.wait_for_timeout(300)
    pg.click('#rmMake'); pg.wait_for_timeout(400); pg.fill('#rmTitle','Моя группа'); pg.fill('#rmAbout','Тестируем управление'); pg.click('#rmCreate'); pg.wait_for_timeout(1200)
    ok('группа создана и открыта', pg.is_visible('#room') and pg.inner_text('#rrTitle')=='Моя группа')
    rid=[r for r in DB()['rooms'] if r['title']=='Моя группа'][0]['id']
    pg.evaluate("""(rid)=>{var d=JSON.parse(localStorage.getItem('fake.db')),t=new Date().toISOString();
      [['p2','Айна Мередова','aina'],['p3','Дженнет','jennet'],['p4','Батыр','batyr']].forEach(function(x){d.people.push({id:x[0],handle:x[2],name:x[1],city:'',about:'',photo:'',tags:[],seen_at:t,created_at:t});d.room_members.push({room:rid,person:x[0],role:'member',muted:false,seen_at:t})});
      d.rooms.filter(r=>r.id===rid)[0].members=4; var n=d.room_posts.reduce((a,x)=>Math.max(a,x.id),0);
      d.room_posts.push({id:n+1,room:rid,author:'p2',body:'Всем привет, это Айна',created_at:t});d.room_posts.push({id:n+2,room:rid,author:'p3',body:'Важное: сбор в субботу в 10:00',created_at:t});
      localStorage.setItem('fake.db',JSON.stringify(d))}""",rid)
    pg.fill('#rrText','Моё сообщение'); pg.click('#rrSend'); pg.wait_for_timeout(6000)
    ok('в ленте три сообщения', pg.locator('#rrFeed .rm-post').count()==3, pg.locator('#rrFeed .rm-post').count())
    # --- меню сообщения ---
    pg.click('#rrFeed .rm-post:not(.me) >> nth=1 >> p'); pg.wait_for_timeout(350)
    bx=pg.evaluate("(()=>{var r=document.getElementById('rmPopBox').getBoundingClientRect(),p=document.querySelectorAll('#rrFeed .rm-post:not(.me)')[1].getBoundingClientRect();return {w:r.width,h:r.height,l:r.left,t:r.top,r:r.right,b:r.bottom,pb:p.bottom,pl:p.left,pt:p.top}})()")
    txt=pg.inner_text('#rmPopBox')
    ok('меню сообщения небольшое (не шире 260) и целиком на экране', bx['w']<=260 and bx['l']>=0 and bx['r']<=800 and bx['b']<=1280 and bx['t']>=0, bx)
    ok('меню стоит вплотную к сообщению (под ним или над ним), у его края', (abs(bx['t']-bx['pb'])<=12 or abs(bx['b']-bx['pt'])<=12) and abs(bx['l']-bx['pl'])<=12, bx)
    ok('в меню: ответить, копировать, переслать, закрепить, пожаловаться; чужое — без «Удалить» для… владельца есть', all(x in txt for x in ['Ответить','Копировать','Переслать','Закрепить у себя','Пожаловаться','Удалить']), txt)
    ok('сверху строка оценок', pg.locator('#rmPopBox .rm-pop-re button').count()==6)
    pg.screenshot(path='shots/rooms_pop.png')
    pg.click('#rrPin'); pg.wait_for_timeout(900)
    ok('закреплено: полоска под шапкой с текстом', pg.is_visible('#rrPins') and 'сбор в субботу' in pg.inner_text('#rrPins') and 'Закреплено у вас' in pg.inner_text('#rrPins'), pg.inner_text('#rrPins') if pg.is_visible('#rrPins') else '')
    ok('у сообщения отметка закрепления', pg.locator('#rrFeed .rm-post time.pin').count()==1)
    ok('закрепление записано за мной одним', len(DB()['room_pins'])==1)
    pg.click('#rrFeed .rm-post:not(.me) >> nth=0 >> p'); pg.wait_for_timeout(300); pg.click('#rrPin'); pg.wait_for_timeout(900)
    ok('два закрепления: «1 из 2»', '1 из 2' in pg.inner_text('#rrPins'), pg.inner_text('#rrPins'))
    pg.click('#rrPins'); pg.wait_for_timeout(900); ok('касание полоски переходит к следующему', '2 из 2' in pg.inner_text('#rrPins'), pg.inner_text('#rrPins'))
    pg.click('#rrFeed .rm-post:not(.me) >> nth=0 >> p'); pg.wait_for_timeout(300); ok('у закреплённого в меню «Открепить»', 'Открепить' in pg.inner_text('#rmPopBox')); pg.click('#rrPin'); pg.wait_for_timeout(900)
    ok('после открепления осталось одно', len(DB()['room_pins'])==1 and 'из' not in pg.inner_text('#rrPins'))
    pg.click('#rrFeed .rm-post:not(.me) >> nth=0 >> p'); pg.wait_for_timeout(300); pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(250); ok('«Назад» закрывает меню сообщения', not pg.is_visible('#rmPop') and pg.is_visible('#room'))
    # --- пересылка ---
    pg.click('#rrFeed .rm-post:not(.me) >> nth=0 >> p'); pg.wait_for_timeout(300); pg.click('#rrFwd'); pg.wait_for_timeout(700)
    ok('окно «Переслать» показывает мою группу', 'Моя группа' in pg.inner_text('#rmSheetBox'), pg.inner_text('#rmSheetBox')[:200])
    pg.click('#rmSheetBox .rm-si'); pg.wait_for_timeout(1200)
    ok('пересланное в ленте с пометкой «Переслано из»', 'Переслано из «Моя группа»' in pg.inner_text('#rrFeed') and pg.locator('#rrFeed .rm-post').count()==4)
    pg.evaluate("localStorage.setItem('fake.nopins','1')"); pg.click('#rrFeed .rm-post:not(.me) >> nth=0 >> p'); pg.wait_for_timeout(300); pg.click('#rrPin'); pg.wait_for_timeout(500)
    ok('без файла 33: понятная подсказка', 'файл 33' in pg.inner_text('#toast'), pg.inner_text('#toast')); pg.evaluate("localStorage.removeItem('fake.nopins')")
    # --- страница группы ---
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(400); pg.click('#rmBody .rm-card, #rrSide .rm-si >> nth=0'); pg.wait_for_timeout(1200)
    pg.click('#rrInfo'); pg.wait_for_timeout(500); mt=pg.inner_text('#rmSheetBox')
    ok('страница группы: большое фото, название, быстрые действия', pg.is_visible('#rmSheetBox .rm-pf .rm-ava') and 'Моя группа' in mt and pg.is_visible('#rrSound') and pg.is_visible('#rrInvite') and pg.is_visible('#rrEdit'), mt[:200])
    ok('разделы: участники 4, администраторы 1, чёрный список 0', pg.inner_text('#rrPeople b')=='4' and pg.inner_text('#rrAdmins b')=='1' and pg.inner_text('#rrBans b')=='0')
    ok('настройки группы: три переключателя, все включены', all(pg.get_attribute(i,'aria-checked')=='true' for i in ['#rrSetReacts','#rrSetWrite','#rrSetMedia']) and pg.locator('#rrSetSign').count()==0)
    ok('владельцу: удалить есть, выйти нет', pg.is_visible('#rrDelete') and pg.locator('#rrLeave').count()==0)
    pg.screenshot(path='shots/rooms_profile.png')
    pg.click('#rrSetWrite'); pg.wait_for_timeout(500); room=[r for r in DB()['rooms'] if r['id']==rid][0]
    ok('переключатель «Участники пишут» сохранён', room.get('write_all') is False and pg.get_attribute('#rrSetWrite','aria-checked')=='false')
    pg.click('#rrSetReacts'); pg.wait_for_timeout(500)
    ok('оценки выключены: кнопки оценок из ленты убраны', pg.locator('#rrFeed .rm-re.add').count()==0 and [r for r in DB()['rooms'] if r['id']==rid][0].get('reacts') is False)
    pg.click('#rrSetReacts'); pg.wait_for_timeout(400)
    pg.click('#rrPeople'); pg.wait_for_timeout(700)
    rows=pg.evaluate("Array.from(document.querySelectorAll('#rmSheetBox .rm-man')).map(x=>x.innerText.replace(/\\n/g,' | '))")
    ok('участники: владелец первым с пометкой, всего 4', len(rows)==4 and 'Владелец' in rows[0] and '(вы)' in rows[0], rows)
    pg.screenshot(path='shots/rooms_people.png')
    pg.fill('#rmPeopleQ','айн'); pg.wait_for_timeout(700); ok('поиск по имени', pg.locator('#rmSheetBox .rm-man').count()==1 and 'Айна' in pg.inner_text('#rmSheetBox .rm-man'))
    pg.click('#rmSheetBox .rm-man'); pg.wait_for_timeout(400); ok('действия с участником', all(x in pg.inner_text('#rmSheetBox') for x in ['Открыть страницу','Назначить администратором','Удалить из группы','Удалить и закрыть доступ']))
    pg.click('#rmMakeAdmin'); pg.wait_for_timeout(900)
    rows=pg.evaluate("Array.from(document.querySelectorAll('#rmSheetBox .rm-man')).map(x=>x.innerText.replace(/\\n/g,' | '))")
    ok('Айна стала администратором и встала второй', len(rows)==4 and 'Айна' in rows[1] and 'Админ' in rows[1], rows)
    pg.click('#rmSheetBox .rm-man >> nth=3'); pg.wait_for_timeout(400); who=pg.inner_text('#rmSheetBox .rm-sh-head strong')
    pg.click('#rmBan'); pg.wait_for_timeout(200); ok('удаление просит второе касание', len([m for m in DB()['room_members'] if m['room']==rid])==4); pg.click('#rmBan'); pg.wait_for_timeout(900)
    d=DB(); ok('участник удалён и попал в чёрный список', len([m for m in d['room_members'] if m['room']==rid])==3 and len(d['room_bans'])==1, who)
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(300); pg.click('#rrInfo'); pg.wait_for_timeout(500)
    ok('счётчики обновились: 3 участника, 2 администратора, 1 в чёрном списке', pg.inner_text('#rrPeople b')=='3' and pg.inner_text('#rrAdmins b')=='2' and pg.inner_text('#rrBans b')=='1', pg.inner_text('#rmSheetBox')[:300])
    pg.click('#rrAdmins'); pg.wait_for_timeout(600); ok('список администраторов: владелец и Айна', pg.locator('#rmSheetBox .rm-man').count()==2)
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(300); pg.click('#rrInfo'); pg.wait_for_timeout(400); pg.click('#rrBans'); pg.wait_for_timeout(600)
    ok('чёрный список показывает удалённого и кнопку «Вернуть»', pg.locator('#rmSheetBox .rm-man').count()==1 and 'Вернуть' in pg.inner_text('#rmSheetBox'))
    pg.click('#rmSheetBox .rm-ask-yes'); pg.wait_for_timeout(600); ok('возвращён из чёрного списка', len(DB()['room_bans'])==0)
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(300)
    # --- без файла 34 всё работает как раньше ---
    pg.evaluate("localStorage.setItem('fake.nomanage','1')"); pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(400); pg.click('#rmBody .rm-card, #rrSide .rm-si >> nth=0'); pg.wait_for_timeout(1000)
    pg.click('#rrInfo'); pg.wait_for_timeout(500)
    ok('без файла 34: страница открывается, разделов управления нет, писать можно', pg.is_visible('#rrEdit') and pg.locator('#rrPeople').count()==0 and pg.locator('#rrSetWrite').count()==0 and pg.locator('#rrText').count()==1, pg.inner_text('#rmSheetBox')[:200])
    pg.evaluate("localStorage.removeItem('fake.nomanage')"); pg.evaluate("APP_NAV.back()")
    # --- глазами участника: запрет писать ---
    pg.evaluate("""(rid)=>{var d=JSON.parse(localStorage.getItem('fake.db'));var me=d.rooms.filter(r=>r.id===rid)[0].owner;d.room_members.forEach(function(m){if(m.room===rid&&m.person===me){m.role='member'}if(m.room===rid&&m.person==='p2'){m.role='owner'}});d.rooms.filter(r=>r.id===rid)[0].owner='p2';d.rooms.filter(r=>r.id===rid)[0].media_all=false;localStorage.setItem('fake.db',JSON.stringify(d))}""",rid)
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(400); pg.click('#rmBody .rm-card, #rrSide .rm-si >> nth=0'); pg.wait_for_timeout(1200)
    ok('участнику при запрете: поля нет, есть пояснение', pg.locator('#rrText').count()==0 and 'только администраторы' in pg.inner_text('#rrFoot'), pg.inner_text('#rrFoot'))
    pg.click('#rrInfo'); pg.wait_for_timeout(500); mt=pg.inner_text('#rmSheetBox')
    ok('страница участника: автор, выйти, участники; без настроек и чёрного списка', pg.is_visible('#rrAuthor') and pg.is_visible('#rrLeave') and pg.is_visible('#rrPeople') and pg.locator('#rrBans').count()==0 and pg.locator('#rrSetWrite').count()==0 and pg.locator('#rrEdit').count()==0, mt[:200])
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(300)
    pg.evaluate("""(rid)=>{var d=JSON.parse(localStorage.getItem('fake.db'));d.rooms.filter(r=>r.id===rid)[0].write_all=true;localStorage.setItem('fake.db',JSON.stringify(d))}""",rid)
    pg.evaluate("APP_NAV.back()"); pg.wait_for_timeout(400); pg.click('#rmBody .rm-card, #rrSide .rm-si >> nth=0'); pg.wait_for_timeout(1200)
    ok('писать разрешено, фото запрещены: поле есть, скрепки нет', pg.locator('#rrText').count()==1 and not pg.is_visible('#rrClip'))
    print('ошибки страницы:',errs); bad+=len(errs)
    b.close()
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'BAD %d'%bad)
