import json,html
c=json.load(open('/home/claude/wip/catalog.json')); G=c if isinstance(c,list) else c['groups']
g={x['id']:x for x in G}; e=html.escape
for x in G:
    for q in x['s']: q['n']=q['n'].replace('Праздники и той','Праздники')
# окна сверху вниз: (раздел, картинка, свет при входе)
W=[('realty','realty-2',1),('travel','travel-9',1),('fun','fun-4',1),('sport','sport-2',0),('tech','tech-2',1),('kids','kids-2',1),
('jobs','jobs-6',1),('clothes','clothes-1',1),('beauty','beauty-4',1),('home','home-3',0),('gifts','gifts-6',1),('pets','pets-1',1),
('auto','auto-1',1),('health','health-7',0),('build','build-3',1),('masters','masters-4',1),('biz','biz-1',0),('neighbors','neighbors-7',1),
('food','food-1',1),('grocery','grocery-3',1),('DOOR','',1),('malls','malls-9',1),('services','services-3',1)]
assert sorted(x[0] for x in W if x[0]!='DOOR')==sorted(g)
win=''
for i,(k,p,on) in enumerate(W):
    if k=='DOOR': win+='<a class="door" href="../?in=1" style="--i:%d"><span>Войти</span></a>\n'%i; continue
    win+='<button type="button" class="win%s" data-g="%s" style="--i:%d" aria-label="%s"><img src="../img/tiles/%s.webp" alt="" width="480" height="480"%s></button>\n'%(' lit' if on else '',k,i,e(g[k]['n']),p,'' if i<12 else ' loading="lazy"')
info={k:[x['n'],[s['n'] for s in x['s']]] for k,x in g.items()}
order=['food','fun','beauty','masters','auto','realty','jobs','clothes','grocery','home','tech','build','gifts','services','health','kids','sport','travel','biz','pets','neighbors','malls']
PIC=dict(food='food-12',fun='fun-6',beauty='beauty-1',masters='masters-3',auto='auto-2',realty='realty-1',jobs='jobs-2',clothes='clothes-2',grocery='grocery-1',home='home-2',tech='tech-6',build='build-1',gifts='gifts-1',services='services-6',health='health-1',kids='kids-4',sport='sport-4',travel='travel-2',biz='biz-3',pets='pets-2',neighbors='neighbors-3',malls='malls-2')
direc=''.join('<div class="fl"><img src="../img/tiles/%s.webp" alt="" width="480" height="480" loading="lazy"><dt>%s</dt><dd>%s</dd></div>\n'%(PIC[k],e(g[k]['n']),e(', '.join(s['n'].lower() if s['n'].split()[0] not in('IT',) else s['n'] for s in g[k]['s']).replace('реклама, it','реклама, IT'))) for k in order)
T=[('prazdnik','Готовлю праздник','Заявка на свадьбу: заведение ответило, что готово принять 250 гостей и день свободен',['Напишите дату, сколько будет гостей и какой бюджет.','Зал или ресторан отвечает в течение суток: свободно ли и по какой цене.','Детали обсуждаете в чате. Платите напрямую заведению.'],'Здесь же ведущие, музыканты, торты и украшение зала.'),
('master','Записаться к мастеру','Запись в салон: выбор услуги, дня и свободного времени',['Выберите услугу и свободное время. Занятые часы не показываются.','Мастер подтверждает запись. Если передумали, отмените её прямо в приложении.','Можно попросить выезд на дом.'],'Парикмахеры, салоны, массаж и другие мастера, которые принимают по времени.'),
('prodat','Купить или продать','Новое объявление: выбор раздела по картинкам',['Выберите раздел по картинке.','Ответьте на вопросы касанием и добавьте фото. Писать длинный текст не нужно.','Покупатели напишут вам в чат. Номер телефона никто не увидит.'],'От дивана и коляски до машины и квартиры.'),
('rabota','Найти работу','Вакансии: бухгалтер подходит, совпало 8 из 8 условий',['Отметьте до 10 профессий, опыт, языки и зарплату. Имя в анкете не указывается.','ДайФу сравнит её с вакансиями и покажет, сколько условий совпало.','Подошло? Пишите работодателю в чат.'],'Работодатель так же видит, кто из соискателей ему подходит.'),
('chat','Общаться','Чат с открыткой ко дню рождения',['Пишите, отправляйте фото и голосовые.','Звоните голосом и с видео прямо из приложения.','К праздникам отправляйте открытки с вашим именем.'],'Есть каналы и группы по интересам.')]
tabs=''.join('<button type="button" role="tab" id="t-%s" aria-controls="p-%s" aria-selected="%s"%s>%s</button>'%(k,k,'true' if i==0 else 'false','' if i==0 else ' tabindex="-1"',e(n)) for i,(k,n,*_) in enumerate(T))
pan=''.join('<div class="pan" role="tabpanel" id="p-%s" aria-labelledby="t-%s"%s><div class="phone"><img src="img/%s.webp" width="780" height="1688" alt="%s"%s></div><div class="say"><ol>%s</ol><p>%s</p></div></div>\n'%(k,k,'' if i==0 else ' hidden',k,e(alt),' loading="lazy"',''.join('<li>%s</li>'%e(s) for s in st),e(x)) for i,(k,n,alt,st,x) in enumerate(T))
fp=open('/home/claude/sam/download/fingerprint.txt').read().strip()
FAQ=[('Почему Android предупреждает, когда я ставлю файл?','Так телефон встречает любое приложение не из Google Play. В Google Play нас пока нет, поэтому один раз нужно разрешить установку из браузера. После установки это разрешение можно снова выключить.'),
('Можно пользоваться без установки?','Да. Откройте daifu.one в браузере и войдите. Приложение удобнее тем, что у него свой значок и свои уведомления.'),
('Есть версия для iPhone?','Отдельного приложения пока нет. Откройте daifu.one в Safari.'),
('Сколько это стоит?','Искать, писать, звонить, подавать объявления и вести страницу заведения можно бесплатно. Платное только продвижение, по желанию, цена видна заранее.'),
('Почему нужна регистрация?','Чтобы за каждым объявлением и сообщением стоял человек, на которого можно пожаловаться. Поэтому без входа приложение не открывается. Хватит электронной почты и пароля.'),
('В моей стране работает?','Да, ДайФу открывается в любой стране. При регистрации вы называете свою страну и город. Мы только начинаем, поэтому объявлений рядом с вами пока может быть мало. Можете стать первым в своём городе.')]
faq=''.join('<details><summary>%s</summary><p>%s</p></details>\n'%(e(q),e(a)) for q,a in FAQ)
page='''<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DaiFu: напрямую к нужному человеку</title>
<meta name="description" content="ДайФу сводит тех, кто продаёт, с теми, кто ищет: вещи, мастера, залы, работа. Без посредников, в любой стране. Бесплатно для Android и в браузере.">
<meta name="theme-color" content="#070D1A">
<meta property="og:type" content="website"><meta property="og:title" content="DaiFu: напрямую к нужному человеку"><meta property="og:description" content="Вещи, мастера, залы и работа. Договариваетесь сами, без посредников."><meta property="og:image" content="https://daifu.one/welcome/img/og.jpg"><meta property="og:url" content="https://daifu.one/welcome/">
<link rel="icon" href="../assets/icon-192.png">
<link rel="preload" href="fonts/forum-cyrillic-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#main">К содержанию</a>
<header class="top">
  <a class="logo" href="#" aria-label="DaiFu, в начало"><img src="img/mark.webp" width="44" height="44" alt=""><img class="word" src="img/daifu.webp" width="94" height="26" alt="DaiFu"></a>
  <button type="button" class="burger" aria-expanded="false" aria-controls="menu">Меню</button>
  <nav id="menu"><a href="#rolik">Ролик</a><a href="#zachem">Зачем ДайФу</a><a href="#kak">Как это работает</a><a href="#razdely">Разделы</a><a href="#biznes">Для бизнеса</a><a href="#pravila">Безопасность</a><a href="#voprosy">Вопросы</a></nav>
  <a class="btn seal small" href="#skachat">Скачать</a>
</header>
<main id="main">
<section class="hero">
  <div class="lead">
    <h1>Напрямую к&nbsp;нужному человеку</h1>
    <p>ДайФу сводит тех, кто продаёт, с теми, кто ищет: вещи, мастера, залы, работу. Договариваетесь сами, без посредников.</p>
    <div class="acts"><a class="btn seal" href="../?join=1">Зарегистрироваться</a><a class="btn line" href="#skachat">Скачать для Android</a></div>
    <a class="watch" id="watch" href="#rolik">Смотреть ролик, полторы минуты</a>
    <p class="fine">Бесплатно, в любой стране. Хватит почты, номер телефона не нужен.</p>
  </div>
  <div class="block">
    <div class="house" id="house">
'''+win+'''    </div>
    <div class="plate" aria-live="polite"><strong id="plName"></strong><span id="plList"></span></div>
  </div>
</section>

<section class="film" id="rolik">
  <h2>Одна история за полторы минуты</h2>
  <div class="scr" id="scr"><video id="vid" poster="img/rolik.webp" width="1600" height="900" preload="none" playsinline aria-label="Ролик о ДайФу: Лея начинает печь торты дома и открывает свою кондитерскую"></video>
    <button type="button" class="play" id="play"><i aria-hidden="true"></i><span>Смотреть ролик</span></button>
    <div class="fin" id="fin" hidden><p>Эта дверь открыта и для вас</p><a class="btn seal big" href="../?join=1">Зарегистрироваться</a><button type="button" class="again" id="again">Посмотреть ещё раз</button></div></div>
  <p class="fine">1 минута 36 секунд, со звуком. Люди и истории вымышлены, экраны приложения настоящие.</p>
</section>

<section class="why" id="zachem">
  <div class="why-l"><h2>Зачем мы сделали ДайФу</h2>
  <p>Между продавцом и покупателем часто стоит третий. Он берёт свою долю, и цена растёт. В ДайФу вы пишете сразу тому, кто продаёт или делает.</p></div>
  <ul><li><b>Цена остаётся вашей</b>С продажи по объявлению мы не берём ничего.</li><li><b>Оценки настоящие</b>Заведение оценивает только тот, кто сам сделал заказ или пришёл по записи.</li><li><b>За хорошую работу выбирают</b>Чем лучше мастер работает, тем выше его оценка. Её видят все.</li></ul>
</section>

<section class="how" id="kak">
  <h2>С чем вы пришли?</h2>
  <div class="tabs" role="tablist" aria-label="Что вам нужно">'''+tabs+'''</div>
  '''+pan+'''
  <p class="fine">На экранах настоящее приложение, имена, заведения и вакансии вымышлены для примера.</p>
</section>

<section class="voice">
  <div class="orb" aria-hidden="true"></div>
  <div><h2>Можно не искать, а&nbsp;сказать</h2>
  <p class="phrases"><q>Продам Тойоту Камри 2015 года</q><q>Найди парикмахера рядом</q><q>Ищу работу водителем</q></p>
  <p>Скажите «Привет, ДайФу». Помощник поймёт обычную речь, найдёт нужный раздел и заполнит ответы за вас.</p></div>
</section>

<section class="dir" id="razdely">
  <h2>Указатель</h2>
  <p class="under">22 раздела. Всё, что обычно ищут по знакомым и по разным группам.</p>
  <dl>'''+direc+'''</dl>
</section>

<section class="biz" id="biznes">
  <div class="phone"><img src="img/pult.webp" width="780" height="1688" loading="lazy" alt="Пульт заведения: новая заявка на свадьбу, 250 гостей, кнопки «Принять» и «Отклонить»"></div>
  <div class="biz-t"><h2>У вас кафе, зал или&nbsp;салон?</h2>
  <p>Заведите страницу и поставьте ссылку на неё в Instagram. Гости сами выберут день и время, а вам придёт готовая заявка.</p>
  <ul><li><b>Один пульт</b> для броней, записей и заказов. Видно, на что ещё не ответили.</li><li><b>Календарь.</b> Занятый день закрывается, и на него больше не пишут.</li><li><b>Команда.</b> Администратору и мастерам даёте свой доступ, переписка общая.</li><li><b>QR-код</b> страницы для столов, витрины и визиток.</li></ul>
  <p>Страница бесплатная. Комиссия 3% берётся только с купонов, если вы сами запустили акцию.</p>
  <a class="btn line" href="../?in=1">Открыть свою страницу</a></div>
</section>

<section class="get" id="skachat">
  <div class="get-in">
    <div><h2>Скачивайте спокойно</h2>
    <p>Файл лежит на нашем сайте daifu.one. Он небольшой и просит у телефона одно разрешение: показывать уведомления. Камера, микрофон и место включаются, только когда вы сами их разрешите.</p>
    <a class="btn seal big" href="../download/sam.apk" download="daifu.apk">Скачать ДайФу для Android</a>
    <ol><li>Нажмите «Скачать» и откройте файл.</li><li>Телефон спросит, можно ли ставить приложения из браузера. Разрешите.</li><li>Нажмите «Установить». На экране появится значок DAIFU.</li></ol>
    <p>Не хотите ставить? <a href="../?in=1">Откройте в браузере</a>, там всё то же самое.</p></div>
    <div class="facts"><img class="qr" src="img/qr.svg" width="180" height="180" alt="QR-код со ссылкой на эту страницу"><p class="qr-t">Наведите камеру телефона, чтобы открыть эту страницу на нём.</p>
    <dl><div><dt>Размер</dt><dd id="fSize">5 МБ</dd></div><div><dt>Обновлено</dt><dd id="fDate">31 декабря 2026</dd></div><div><dt>Подходит</dt><dd>Android 7 и новее, нужен Chrome</dd></div><div><dt>Цена</dt><dd>бесплатно</dd></div></dl>
    <details><summary>Отпечаток подписи, для тех, кто проверяет</summary><code>'''+fp+'''</code></details></div>
  </div>
</section>

<section class="rules" id="pravila">
  <h2>Правила дома</h2>
  <div class="rl"><p><b>Номер остаётся у вас</b> В объявлениях телефон не публикуется, пишут и звонят внутри ДайФу.</p><p><b>Деньги из рук в руки</b> За товар и услугу платите напрямую, когда увидели и проверили. Мы этих денег не берём и ссылок «на оплату» не присылаем.</p><p><b>Есть кому пожаловаться</b> На любое объявление и человека есть кнопка жалобы. Обманщиков блокируем.</p><p><b>Только с 18 лет</b> Зарегистрироваться могут взрослые. Учётную запись младшего мы закрываем.</p></div>
  <p class="links"><a href="../terms.html#rules">Условия использования</a><a href="../terms.html#privacy">Политика конфиденциальности</a><a href="../terms.html#safe">Как не попасться мошенникам</a></p>
</section>

<section class="faq" id="voprosy"><h2>Вопросы</h2>
'''+faq+'''</section>

<section class="last"><h2>Начните с одного объявления или&nbsp;поиска</h2><a class="btn seal big" href="../?join=1">Зарегистрироваться</a></section>
</main>
<footer><img src="img/mark.webp" width="72" height="72" alt="" loading="lazy"><p>Имя ДайФу записывается иероглифами <span lang="zh">带福</span>: «приносить удачу».</p><p class="fine">© 2026 ДайФу</p></footer>
<script>window.DOM='''+json.dumps(info,ensure_ascii=False,separators=(',',':'))+''';</script>
<script src="site.js"></script>
</body>
</html>
'''
open('/home/claude/sam/welcome/index.html','w',encoding='utf8').write(page)
