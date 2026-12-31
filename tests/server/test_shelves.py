from playwright.sync_api import sync_playwright
import subprocess, time, json
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8798','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8798/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
def D(pg): return json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}')
def sync(a,b):
    for k in ('fake.db','fake.files'):
        v=a.evaluate(f"localStorage.getItem('{k}')")
        if v is not None: b.evaluate("([k,v])=>localStorage.setItem(k,v)",[k,v])
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    def user(extra='',w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True)
        ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
        pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.setItem('orb.told','true')")
        if extra: pg.evaluate(extra)
        pg.reload(); pg.wait_for_timeout(900); return pg
    def page(pg,name,handle):
        pg.evaluate("document.getElementById('meBtn').click()"); pg.wait_for_timeout(200); pg.click('#pfEdit'); pg.wait_for_timeout(200)
        pg.fill('#meName',name); pg.fill('#meCity','Ашхабад'); pg.fill('#meHandle',handle); pg.wait_for_timeout(2300); pg.click('#meEditClose'); (pg.click('#meClose') if pg.is_visible('#meClose') else pg.evaluate('window.APP_NAV.back()')); pg.wait_for_timeout(300)
    def photo(pg):
        with pg.expect_file_chooser() as fc: pg.click('#poPhoto')
        fc.value.set_files('shots/src.jpg'); pg.wait_for_timeout(1200)
    def tap(pg,text): pg.click(f':is(#poA .po-opt, #poA .po-tr.u) >> text="{text}"'); pg.wait_for_timeout(180)
    Q=lambda pg: pg.inner_text('#poQ')
    A=user(); page(A,'Мерет','meret')
    # ---- каталог: новые подразделы стоят в конце, старые на своих местах ----
    tree=A.evaluate("(()=>{var o={n:0,c:0};window.APP_COMM.groups().forEach(function(g){g.s.forEach(function(c){o.c++;o.n+=c.u.length;o[c.n]=c.u.map(function(u){return u.n})})});return o})()")
    ok('в каталоге 86 сообществ и 649 подразделов', tree['c']==86 and tree['n']==649, (tree['c'],tree['n']))
    ok('старые подразделы не сдвинулись: картинки остаются на местах', tree['Кафе и рестораны'][:6]==['Национальная кухня','Европейская кухня','Шашлык и мангал','Семейные кафе','Столовые и домашняя кухня','Банкетные залы и той'] and tree['Врачи и клиники'][6]=='Психологи и логопеды' and tree['Продажа автомобилей'][:4]==['Легковые','Внедорожники','Грузовые и автобусы','Мото и вело'])
    ok('добавлены: музыка, логопеды, плавание', 'Вокал' in tree['Музыка и творчество'] and 'Дутар и национальные инструменты' in tree['Музыка и творчество'] and 'Логопеды' in tree['Детям'] and 'Инструкторы по плаванию' in tree['Залы и секции'] and 'Инструкторы по плаванию' in tree['Детям'] and 'Алабаи' in tree['Продажа животных'])
    miss=A.evaluate("(()=>{var m=[];window.APP_COMM.groups().forEach(function(g){g.s.forEach(function(c){c.u.forEach(function(u){var f=window.APP_FORMS.pick(g.id,c.n,u.n);if(!window.APP_SHELVES.forms[c.n+' › '+u.n]||!f||!f.q.length){m.push(c.n+' › '+u.n)}})})});return m})()")
    ok('у каждого подраздела свой опросник', miss==[], miss[:5])
    # ---- ищу преподавателя вокала: про опыт не спрашиваем ----
    A.evaluate("window.APP_ADS.open({topic:'kids',comm:'Музыка и творчество',sub:'Вокал'})"); A.wait_for_timeout(400)
    ok('вокал: первым вопрос «преподаёте или ищете»', Q(A)=='Вы преподаёте или ищете преподавателя?' and A.locator('#poA .po-opt').all_inner_texts()==['Преподаю','Ищу преподавателя']); A.screenshot(path='shots/shelf_vocal_1.png')
    tap(A,'Ищу преподавателя'); ok('дальше: кто ученик', Q(A)=='Кто ученик?'); tap(A,'Взрослый')
    ok('цель занятий по теме', Q(A)=='Для чего занятия?' and 'Постановка голоса' in A.locator('#poA .po-opt').all_inner_texts()); tap(A,'Постановка голоса')
    ok('стиль вокала', Q(A)=='Какой стиль?' and 'Народный' in A.locator('#poA .po-opt').all_inner_texts()); tap(A,'Эстрадный'); tap(A,'С нуля'); tap(A,'У преподавателя')
    ok('ищущему вопрос об опыте не задаётся: сразу цена за занятие', 'Сколько стоит занятие' in Q(A), Q(A)); A.fill('#poIn','100'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(250)
    rv=A.inner_text('.po-review'); ok('итог: «Ищу: вокал»', 'Ищу: вокал' in rv and 'Эстрадный' in rv, rv[:160]); A.screenshot(path='shots/shelf_vocal_final.png')
    A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1500); v=[q for q in D(A)['posts'] if 'Вокал' in (q.get('sub') or '')]
    ok('объявление на своей полке, сведения сохранены', len(v)==1 and v[0]['sub']=='Музыка и творчество › Вокал' and v[0]['title']=='Ищу: вокал' and ['Стиль','Эстрадный'] in v[0]['facts'] and ['_unit','за занятие'] in v[0]['facts'] and not any(f[0]=='Опыт' for f in v[0]['facts']), str(v[:1])[:260])
    # ---- инструктор по плаванию: мастеру вопрос об опыте задаётся ----
    A.evaluate("window.APP_ADS.open({topic:'sport',comm:'Залы и секции',sub:'Инструкторы по плаванию'})"); A.wait_for_timeout(400)
    ok('плавание: тренер или ищу тренера', Q(A)=='Вы тренер или ищете тренера?'); tap(A,'Преподаю')
    ok('виды занятий по теме', 'Грудничковое плавание' in A.locator('#poA .po-opt').all_inner_texts() and 'Преодоление страха воды' in A.locator('#poA .po-opt').all_inner_texts()); A.screenshot(path='shots/shelf_swim.png')
    for x in ['Плавание для детей','Дети','7–10 лет','Бассейн инструктора','С нуля','Индивидуально']: tap(A,x)
    ok('тренеру задаётся вопрос об опыте', Q(A)=='Какой у вас опыт?', Q(A)); tap(A,'3–5 лет'); A.fill('#poIn','80'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(250); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(1500)
    sw=[q for q in D(A)['posts'] if 'плаванию' in (q.get('sub') or '')]; ok('плавание опубликовано', len(sw)==1 and sw[0]['title']=='Плавание для детей' and ['Опыт','3–5 лет'] in sw[0]['facts'], str(sw[:1])[:220])
    # ---- товар: марка из списка, гарантия ----
    A.evaluate("window.APP_ADS.open({topic:'tech',comm:'Бытовая техника',sub:'Стиральные машины'})"); A.wait_for_timeout(400)
    for x in ['Продаю','Автомат','Samsung']: tap(A,x)
    ok('модель пишется руками', Q(A)=='Какая модель?' and A.is_visible('#poIn')); A.fill('#poIn','WW70'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(200)
    for x in ['6–7 кг','Есть гарантия','Как новое','Есть доставка']: tap(A,x)
    A.fill('#poIn','3500'); A.evaluate("(function(){var b=document.getElementById('poIllus'); if(b&&document.getElementById('poSend').disabled){b.click();}})()"); A.wait_for_timeout(450); A.click('#poSend'); A.wait_for_timeout(250); ok('заголовок товара: вид, марка, модель', 'Автомат Samsung WW70' in A.inner_text('.po-review'), A.inner_text('.po-review')[:120])
    A.evaluate("for(var i=0;i<14;i++)window.APP_NAV.back()"); A.wait_for_timeout(300)
    # ---- работа: должности своей полки ----
    A.evaluate("window.APP_ADS.open({topic:'jobs',comm:'Ищу сотрудников',sub:'Кафе и рестораны'})"); A.wait_for_timeout(400)
    ok('ищу сотрудников в кафе: должности кафе', Q(A)=='Кого ищете?' and 'Шашлычник' in A.locator('#poA .po-opt').all_inner_texts() and 'Бармен и бариста' in A.locator('#poA .po-opt').all_inner_texts()); A.screenshot(path='shots/shelf_job.png')
    A.evaluate("for(var i=0;i<6;i++)window.APP_NAV.back()"); A.wait_for_timeout(300)
    # ---- каталог глазами человека: плитки новых подразделов ----
    A.evaluate("window.APP_COMM.shelf('kids','Музыка и творчество')"); A.wait_for_timeout(500)
    ok('в сообществе «Музыка и творчество» 9 полок, на «Вокале» одно объявление', A.locator('.cm-subs .cm-mini').count()==9 and '1 объявление' in A.inner_text('.cm-subs .cm-mini >> nth=0'), A.inner_text('.cm-subs .cm-mini >> nth=0')); A.screenshot(path='shots/shelf_music.png')
    # ---- чужой смотрит объявление: флажка нет, тихая строка жалобы есть ----
    B=user(); sync(A,B); page(B,'Айлар','aylar'); B.reload(); B.wait_for_timeout(1300)
    B.evaluate("window.APP_COMM.shelf('kids','Музыка и творчество','Вокал')"); B.wait_for_timeout(600); B.click('.cm-ad, .cm-adc'); B.wait_for_timeout(700)
    ok('объявление открыто, флажка жалобы на панели нет', B.is_visible('#adView') and B.locator('#adBody [aria-label="Пожаловаться"]').count()==0 and B.locator('#adBody .fd-side button').count()>=3, B.locator('#adBody .fd-side button').count()); B.screenshot(path='shots/shelf_adview.png')
    rp=B.locator('#adBody .fd-report'); ok('внизу тихая строка «Пожаловаться на объявление»', rp.count()==1 and rp.is_visible() and rp.inner_text()=='Пожаловаться на объявление')
    rp.scroll_into_view_if_needed(); rp.click(); B.wait_for_timeout(300); ok('одно касание жалобу не отправляет', len(D(B).get('post_reports',[]))==0); rp.click(); B.wait_for_timeout(800)
    ok('второе касание отправляет жалобу и закрывает объявление', len(D(B)['post_reports'])==1 and B.is_hidden('#adView'))
    ok('в ленте у объявлений флажка нет и строки не видно', B.evaluate("(()=>{window.APP_FEED.go('feed');return true})()") and B.locator('.fd-ad [aria-label=\"Пожаловаться\"]').count()==0 and B.locator('#feed .fd-report:visible').count()==0)
    # ---- планшет ----
    T=user(w=800,h=1280); page(T,'Планшет','tablet')
    T.evaluate("window.APP_COMM.shelf('health','Врачи и клиники')"); T.wait_for_timeout(600); ok('планшет: 18 полок врачей, вбок не ползёт', T.locator('.cm-subs .cm-mini').count()==18 and T.evaluate("document.documentElement.scrollWidth-innerWidth")==0); T.screenshot(path='shots/shelf_tab_doctors.png',full_page=False)
    T.evaluate("window.APP_ADS.open({topic:'auto',comm:'Автосервис',sub:'Шиномонтаж'})"); T.wait_for_timeout(600); T.click('#poA .po-opt >> text="Предлагаю услугу"'); T.wait_for_timeout(250); T.screenshot(path='shots/shelf_tab_q.png')
    ok('планшет: вопросы шиномонтажа', 'Балансировка' in T.locator('#poA .po-opt').all_inner_texts())
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('ИТОГ:', 'всё ok' if not bad else 'ошибок: %d'%bad)
