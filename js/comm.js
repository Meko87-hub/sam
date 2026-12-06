/* Сообщества: каталог города. Группа → сообщество → подсообщество.
   У каждого объявления и каждой страницы для работы своя полка, поэтому ничего не лежит в куче.
   Сейчас на полках стоят страницы для работы; объявления от людей (жильё, попутчики, работа) откроются следующим шагом. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  function I(d) { return '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  /* Подсообщество: 'Название' или 'Название|виды деятельности через запятую'. p: 1 — объявления от людей, а не от дел. */
  var G = [
    { n: 'Еда и рестораны', c: '#F6B26B', i: I('<path d="M7 3v8M4.5 3v4.5a2.5 2.5 0 005 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3zM17 10v11"/>'), s: [
      { n: 'Кафе и рестораны', k: 'cafe', u: ['Национальная кухня|cafe', 'Европейская кухня|cafe', 'Шашлык и мангал|cafe', 'Семейные кафе|cafe', 'Банкетные залы и той|banket'] },
      { n: 'Быстрая еда и доставка', k: 'fastfood,dostavka_edy,kurier', u: ['Фастфуд и шаурма|fastfood', 'Пицца и бургеры|fastfood', 'Доставка еды|dostavka_edy', 'Домашняя еда на заказ|povar'] },
      { n: 'Кофейни и чайханы', k: 'kofe', u: ['Кофейни|kofe', 'Чайханы|kofe', 'Кондитерские|konditer,vypechka'] },
      { n: 'Торты и выпечка на заказ', k: 'vypechka,konditer', u: ['Торты|konditer,vypechka', 'Выпечка и хлеб|vypechka', 'Сладости к празднику|konditer'] } ] },
    { n: 'Здоровье', c: '#7FD6A8', i: I('<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.600-7 10-7 10z"/><path d="M9.500 11h5M12 8.500v5"/>'), s: [
      { n: 'Врачи и клиники', k: 'vrach,stomat,pediatr,medsestra,sidelka,psiholog,logoped', u: ['Врачи|vrach', 'Стоматология|stomat', 'Детские врачи|pediatr', 'Медсестра и сиделка на дом|medsestra,sidelka', 'Психологи и логопеды|psiholog,logoped', 'Анализы и диагностика'] },
      { n: 'Аптеки', k: 'apteka', u: ['Аптеки рядом|apteka', 'Детское и мамам|apteka', 'Оптика', 'Медтехника'] } ] },
    { n: 'Красота', c: '#F2A6C8', i: I('<circle cx="7" cy="7" r="2.500"/><circle cx="7" cy="17" r="2.500"/><path d="M9 8.500L20 17M9 15.500L20 7"/>'), s: [
      { n: 'Салоны и мастера', k: 'parik,manik,kosmet,vizazh,brovi,massazh,epil,tatu', u: ['Парикмахерские|parik', 'Мужские стрижки|parik', 'Маникюр и педикюр|manik', 'Косметология|kosmet', 'Брови и ресницы|brovi', 'Визаж|vizazh', 'Массаж и спа|massazh', 'Эпиляция|epil'] },
      { n: 'Косметика и парфюмерия', k: 'kosmetika', u: ['Уход|kosmetika', 'Парфюмерия|kosmetika', 'Декоративная косметика|kosmetika'] } ] },
    { n: 'Спорт', c: '#8EC5FF', i: I('<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17M3.500 12h17M6 6c2 2 2 10 0 12M18 6c-2 2-2 10 0 12"/>'), s: [
      { n: 'Залы и секции', k: 'sportzal,trener,sport_deti', u: ['Тренажёрные залы|sportzal', 'Личные тренеры|trener', 'Детские секции|sport_deti', 'Единоборства|sportzal', 'Плавание|sportzal', 'Теннис|sportzal', 'Йога и фитнес|sportzal,trener'] },
      { n: 'Игры и команды', p: 1, u: ['Футбол', 'Волейбол и баскетбол', 'Бег и велосипед', 'Ищу команду или партнёра'] },
      { n: 'Спортивные товары', u: ['Одежда и обувь', 'Тренажёры и инвентарь', 'Велосипеды и самокаты|velo'] } ] },
    { n: 'Развлечения', c: '#C9A6FF', i: I('<path d="M4 8a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2.500"/>'), s: [
      { n: 'Куда пойти', u: ['Кино и театр', 'Боулинг и бильярд', 'Караоке и клубы', 'Парки и аттракционы', 'Детские развлечения|animator'] },
      { n: 'Праздники и той', k: 'foto,video,tamada,muz,animator,florist,banket,povar', u: ['Залы для той|banket', 'Фотографы|foto', 'Видеосъёмка|video', 'Ведущие|tamada', 'Музыканты|muz', 'Оформление и цветы|florist,cvety', 'Аниматоры|animator'] },
      { n: 'Афиша города', p: 1, u: ['Концерты', 'Выставки', 'Встречи по интересам'] } ] },
    { n: 'Недвижимость', c: '#FFD98A', i: I('<path d="M4 11l8-6.500 8 6.500M6 9.500V19h12V9.500M10 19v-5h4v5"/>'), s: [
      { n: 'Продажа от хозяев', p: 1, u: ['Квартиры', 'Дома и коттеджи', 'Участки', 'Коммерческая недвижимость'] },
      { n: 'Аренда от хозяев', p: 1, k: 'arenda', u: ['Квартиры надолго|arenda', 'Посуточно|arenda', 'Дома|arenda', 'Комнаты', 'Офисы и магазины'] },
      { n: 'Ищу жильё', p: 1, u: ['Куплю', 'Сниму'] },
      { n: 'Документы и оценка', k: 'ocenka,notarius,yurist', u: ['Оценка|ocenka', 'Нотариусы|notarius', 'Юристы по недвижимости|yurist'] } ] },
    { n: 'Авто и транспорт', c: '#9FD3E8', i: I('<path d="M4 15l1.500-5a2 2 0 012-1.500h9a2 2 0 012 1.500L20 15v3h-2.500v-1.500h-11V18H4z"/><circle cx="7.500" cy="14" r="1"/><circle cx="16.500" cy="14" r="1"/>'), s: [
      { n: 'Такси', k: 'taxi,voditel', u: ['По городу|taxi', 'Межгород|taxi', 'В аэропорт и на вокзал|taxi', 'Водитель на день|voditel'] },
      { n: 'Попутчики', p: 1, u: ['Ашхабад ⇄ Мары', 'Ашхабад ⇄ Туркменабат', 'Ашхабад ⇄ Дашогуз', 'Ашхабад ⇄ Балканабат и Туркменбаши', 'Ашхабад ⇄ Аваза', 'Другие направления'] },
      { n: 'Грузоперевозки', k: 'gruz,spectech,kurier,logist,evak', u: ['По городу|gruz', 'Межгород|gruz,logist', 'Грузчики и переезды|gruz', 'Спецтехника|spectech', 'Курьеры|kurier', 'Эвакуатор|evak'] },
      { n: 'Автосервис', k: 'avtomeh,avtoel,shiny,kuzov,moyka,avtosteklo,podbor', u: ['Ремонт|avtomeh', 'Автоэлектрика|avtoel', 'Шиномонтаж|shiny', 'Кузов и покраска|kuzov', 'Мойка и химчистка|moyka', 'Стёкла и тонировка|avtosteklo', 'Проверка перед покупкой|podbor'] },
      { n: 'Запчасти', k: 'avtozap', u: ['Запчасти|avtozap', 'Шины и диски|avtozap', 'Масла и химия|avtozap', 'Аксессуары|avtozap'] },
      { n: 'Продажа автомобилей', p: 1, u: ['Легковые', 'Внедорожники', 'Грузовые и автобусы', 'Мото и вело'] },
      { n: 'Автошколы', k: 'instruktor', u: ['Инструкторы|instruktor'] } ] },
    { n: 'Мастера для дома', c: '#FFB58A', i: I('<path d="M14.500 5.500a4 4 0 00-5 5L4 16l4 4 5.500-5.500a4 4 0 005-5L16 12l-3-1-1-3z"/>'), s: [
      { n: 'Мастера по дому', k: 'santeh,elektrik,muzh,mebel,dveri,okna,kondic,gaz,boiler,kamery,pech,skvazh,sadovnik', u: ['Сантехники|santeh', 'Электрики|elektrik', 'Мастер на час|muzh', 'Сборка мебели|mebel', 'Двери и замки|dveri,kluch', 'Окна|okna', 'Кондиционеры|kondic', 'Котлы и водонагреватели|gaz,boiler', 'Камеры и домофоны|kamery', 'Сад и двор|sadovnik,skvazh,pech'] },
      { n: 'Ремонт и отделка', k: 'plitka,malyar,stroitel,krovlya,svarka,potolki,poly,gipso,plotnik,steklo,interyer,arhitekt', u: ['Бригады под ключ|stroitel', 'Плитка|plitka', 'Малярка и штукатурка|malyar', 'Полы|poly', 'Потолки|potolki', 'Гипсокартон|gipso', 'Кровля|krovlya', 'Сварка|svarka', 'Столяры|plotnik', 'Дизайн и проект|interyer,arhitekt'] },
      { n: 'Ремонт техники', k: 'stiral,holod,tv,plita,phone,comp,melkaya', u: ['Стиральные машины|stiral', 'Холодильники|holod', 'Телевизоры|tv', 'Плиты и духовки|plita', 'Телефоны и планшеты|phone', 'Компьютеры|comp', 'Мелкая техника|melkaya'] },
      { n: 'Уборка и быт', k: 'klining,himchistka,dezinsek,prach,shveya,obuv,chasy,yuvelir', u: ['Уборка|klining', 'Химчистка мебели и ковров|himchistka', 'Стирка и глажка|prach', 'От насекомых|dezinsek', 'Ателье|shveya', 'Ремонт обуви|obuv', 'Часы и украшения|chasy,yuvelir'] } ] },
    { n: 'Стройматериалы', c: '#D8C09A', i: I('<path d="M3.500 8h17v4h-17zM3.500 12h8v4h-8zM11.500 12h9v4h-9zM7.500 16h9v4h-9zM9 4h9v4H9z"/>'), s: [
      { n: 'Строительные магазины', k: 'stroymat', u: ['Цемент и сухие смеси|stroymat', 'Кирпич, блоки, камень|stroymat', 'Дерево и фанера|stroymat', 'Металл и арматура|stroymat', 'Кровля и утепление|stroymat', 'Гипсокартон и профиль|stroymat'] },
      { n: 'Отделка', k: 'stroymat', u: ['Краски и лаки|stroymat', 'Плитка и керамогранит|stroymat', 'Обои и декор|stroymat', 'Полы: ламинат, линолеум|stroymat', 'Двери и окна|stroymat'] },
      { n: 'Сантехника и электрика', k: 'stroymat', u: ['Сантехника и трубы|stroymat', 'Отопление и котлы|stroymat', 'Кабель, розетки, свет|stroymat'] },
      { n: 'Инструмент', k: 'stroymat', u: ['Электроинструмент|stroymat', 'Ручной инструмент|stroymat', 'Аренда инструмента'] } ] },
    { n: 'Одежда и обувь', c: '#F7A8A8', i: I('<path d="M9 4l3 2 3-2 5 3-2 3.500-2-1V20H8V9.500l-2 1L4 7z"/>'), s: [
      { n: 'Женская одежда', k: 'odezhda', u: ['Платья и национальная одежда|odezhda', 'Повседневная|odezhda', 'Верхняя одежда|odezhda', 'Обувь и сумки|odezhda', 'Украшения|yuvelir'] },
      { n: 'Мужская одежда', k: 'odezhda', u: ['Костюмы и рубашки|odezhda', 'Повседневная|odezhda', 'Верхняя одежда|odezhda', 'Обувь|odezhda'] },
      { n: 'Детская одежда', k: 'odezhda,detskoe', u: ['Малышам|detskoe,odezhda', 'Школьная форма|odezhda', 'Обувь|odezhda', 'Игрушки и коляски|detskoe'] },
      { n: 'Пошив и ремонт', k: 'shveya,obuv', u: ['Ателье|shveya', 'Ремонт обуви|obuv'] } ] },
    { n: 'Техника и гаджеты', c: '#A8C7FF', i: I('<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M10.500 18h3"/>'), s: [
      { n: 'Смартфоны и гаджеты', k: 'elektronika,phone', u: ['Смартфоны|elektronika', 'Планшеты и ноутбуки|elektronika', 'Наушники и часы|elektronika', 'Чехлы и зарядки|elektronika', 'Ремонт телефонов|phone'] },
      { n: 'Бытовая техника', k: 'elektronika', u: ['Холодильники и плиты|elektronika', 'Стиральные машины|elektronika', 'Кондиционеры|elektronika', 'Телевизоры|elektronika', 'Мелкая техника для кухни|elektronika'] },
      { n: 'Компьютеры', k: 'elektronika,comp', u: ['Компьютеры и комплектующие|elektronika', 'Принтеры и расходники|elektronika', 'Настройка и ремонт|comp'] } ] },
    { n: 'Товары для дома', c: '#B8E0A8', i: I('<path d="M5 9h14l-1.500 11h-11zM9 9V7a3 3 0 016 0v2"/>'), s: [
      { n: 'Продукты', k: 'produkty', u: ['Магазины у дома|produkty', 'Мясо и молоко|produkty', 'Овощи и фрукты|produkty', 'Сладости и чай|produkty'] },
      { n: 'Бытовая химия и хозтовары', k: 'hoz', u: ['Стирка и уборка|hoz', 'Гигиена|hoz', 'Посуда и кухня|hoz', 'Хозтовары|hoz'] },
      { n: 'Мебель и уют', k: 'mebel_shop', u: ['Мебель|mebel_shop', 'Мебель на заказ|mebel_shop,plotnik', 'Ковры и текстиль|mebel_shop', 'Свет и декор|mebel_shop'] },
      { n: 'Цветы и подарки', k: 'cvety,podarki,florist', u: ['Цветы|cvety,florist', 'Подарки и сувениры|podarki'] } ] },
    { n: 'Работа', c: '#FFE08A', i: I('<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V6.500A1.500 1.500 0 0110.500 5h3A1.500 1.500 0 0115 6.500V8M4 13h16"/>'), s: [
      { n: 'Ищу работу', p: 1, u: ['Торговля и продажи', 'Стройка и ремонт', 'Водители', 'Кафе и рестораны', 'Офис и бухгалтерия', 'IT и дизайн', 'Красота', 'Без опыта и подработка'] },
      { n: 'Ищу сотрудников', p: 1, k: 'hr', u: ['Торговля и продажи', 'Стройка и ремонт', 'Водители', 'Кафе и рестораны', 'Офис и бухгалтерия', 'IT и дизайн', 'Красота', 'Разовая работа'] } ] },
    { n: 'Учёба и дети', c: '#A6E3E0', i: I('<path d="M3 9l9-4 9 4-9 4zM7 11v4.500c1.500 1.500 3 2 5 2s3.500-.500 5-2V11M21 9v5"/>'), s: [
      { n: 'Репетиторы и курсы', k: 'rep,rep_math,rep_eng,rep_rus,rep_lang,rep_school,rep_sci,music', u: ['Английский|rep_eng', 'Другие языки|rep_lang', 'Математика|rep_math', 'Русский язык|rep_rus', 'Физика, химия, биология|rep_sci', 'Подготовка к школе|rep_school', 'Музыка|music', 'Компьютерные курсы|program'] },
      { n: 'Детям', k: 'nyanya,sport_deti,animator,detskoe,logoped', u: ['Няни|nyanya', 'Кружки и секции|sport_deti', 'Логопеды|logoped', 'Детские товары|detskoe', 'Праздники|animator'] } ] },
    { n: 'Путешествия', c: '#8ED1C6', i: I('<path d="M3 13.500l18-7-5 13-3.500-5.500zM12.500 14L21 6.500"/>'), s: [
      { n: 'Турагентства и туры', k: 'turizm,tur,gid,visa', u: ['Туры за границу|turizm,tur', 'Отдых в Авазе|turizm,tur', 'Экскурсии по стране|gid', 'Визы и документы|visa'] },
      { n: 'Гостиницы', k: 'gostinica', u: ['Гостиницы|gostinica', 'Гостевые дома|gostinica'] } ] },
    { n: 'Услуги для дела', c: '#B9B6F2', i: I('<path d="M5 20V8l7-4 7 4v12M9 20v-5h6v5M9 10.500h.01M12 10.500h.01M15 10.500h.01"/>'), s: [
      { n: 'Право и финансы', k: 'yurist,advokat,notarius,buh,strah,bizkons', u: ['Юристы и адвокаты|yurist,advokat', 'Нотариусы|notarius', 'Бухгалтеры|buh', 'Страхование|strah', 'Консультации|bizkons'] },
      { n: 'Реклама, IT и переводы', k: 'market,kopir,program,dizain,montazh,nabor,perevod', u: ['Реклама и соцсети|market,kopir', 'Сайты и программы|program', 'Дизайн|dizain', 'Видео|montazh', 'Переводы|perevod', 'Набор и оформление|nabor'] } ] },
    { n: 'Животные', c: '#E6C3A0', i: I('<circle cx="7" cy="9" r="1.800"/><circle cx="12" cy="6.500" r="1.800"/><circle cx="17" cy="9" r="1.800"/><path d="M8 17c0-2.500 2-4.500 4-4.500s4 2 4 4.500c0 2-2 2.500-4 2.500s-4-.500-4-2.500z"/>'), s: [
      { n: 'Забота о питомцах', k: 'veter,grumer,kinolog', u: ['Ветеринары|veter', 'Груминг|grumer', 'Дрессировка и передержка|kinolog', 'Отдам и возьму в добрые руки'] } ] },
    { n: 'Соседи и свои', c: '#9FB4D9', i: I('<circle cx="12" cy="8.500" r="3"/><path d="M6.500 19c.600-3 2.800-4.800 5.500-4.800s4.900 1.800 5.500 4.800"/><circle cx="5.500" cy="11" r="2"/><circle cx="18.500" cy="11" r="2"/>'), s: [
      { n: 'Свои сообщества', p: 1, u: ['Мой дом и двор', 'Родители класса', 'Клуб по интересам', 'Коллеги'] },
      { n: 'Отдам даром и помощь', p: 1, u: ['Отдам даром', 'Нужна помощь', 'Потеряно и найдено'] } ] }
  ];
  G.forEach(function (g) { g.s.forEach(function (c) { c.kinds = c.k ? c.k.split(',') : []; c.u = c.u.map(function (x) { var a = x.split('|'); return { n: a[0], kinds: a[1] ? a[1].split(',') : [] }; }); c.u.forEach(function (u) { u.kinds.forEach(function (k) { if (c.kinds.indexOf(k) < 0) { c.kinds.push(k); } }); }); c.g = g; }); });

  var shops = [], at = 0, lvl = 0, grp = null, com = null, sb = null, away = false;
  function count(kinds) { return kinds.length ? shops.filter(function (s) { return kinds.indexOf(s.kind) >= 0; }).length : 0; }
  function gKinds(g) { var k = []; g.s.forEach(function (c) { c.kinds.forEach(function (x) { if (k.indexOf(x) < 0) { k.push(x); } }); }); return k; }
  function pages(n) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? 'страниц' : (k === 1 ? 'страница' : (k > 1 && k < 5 ? 'страницы' : 'страниц'))); }
  function head(title, sub, back) { $('cmTitle').textContent = title; $('cmSub').textContent = sub || ''; $('cmSub').hidden = !sub; $('cmBack').hidden = !back; $('cmFindBox').hidden = lvl !== 0; $('cmBody').scrollTop = 0; }
  function tile(g, i) {
    var b = el('button', 'cm-tile'); b.type = 'button'; b.style.setProperty('--c', g.c); b.style.animationDelay = Math.min(i * 0.03, 0.4) + 's';
    var ic = el('span', 'cm-ic'); ic.innerHTML = g.i; b.appendChild(ic); b.appendChild(el('strong', '', g.n));
    var n = count(gKinds(g)); b.appendChild(el('span', 'cm-n', n ? pages(n) : g.s.length + ' ' + (g.s.length === 1 ? 'сообщество' : (g.s.length < 5 ? 'сообщества' : 'сообществ'))));
    b.addEventListener('click', function () { grp = g; lvl = 1; draw(); });
    return b;
  }
  function comRow(c, withGroup) {
    var b = el('button', 'cm-row'); b.type = 'button'; b.style.setProperty('--c', c.g.c);
    var top = el('span', 'cm-row-t'); top.appendChild(el('strong', '', c.n)); var n = count(c.kinds); if (n) { top.appendChild(el('i', '', String(n))); } b.appendChild(top);
    b.appendChild(el('span', 'cm-row-s', (withGroup ? c.g.n + ' · ' : '') + c.u.slice(0, 4).map(function (x) { return x.n; }).join(', ') + (c.u.length > 4 ? ' и ещё ' + (c.u.length - 4) : '')));
    b.addEventListener('click', function () { grp = c.g; com = c; sb = null; lvl = 2; draw(); });
    return b;
  }
  function shopRow(p) {
    var b = el('button', 'cm-shop'); b.type = 'button';
    var pic = el('span', 'cm-pic'); if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; pic.appendChild(im); } else { pic.textContent = (p.name || 'Д').charAt(0).toUpperCase(); } b.appendChild(pic);
    var t = el('span', 'cm-shop-t'); t.appendChild(el('strong', '', p.name));
    t.appendChild(el('span', '', [window.APP_BIZ ? window.APP_BIZ.kindName(p.kind) : '', p.city, p.area].filter(Boolean).join(' · ')));
    var far = window.APP_GEO ? window.APP_GEO.far(p) : ''; if (far) { t.appendChild(el('span', 'cm-far', far)); }
    var it = (p.items || []).slice(0, 2).map(function (x) { return x.t + (x.p ? ' от ' + x.p : ''); }).join(' · '); if (it) { t.appendChild(el('span', 'cm-shop-i', it)); }
    b.appendChild(t);
    b.addEventListener('click', function () { away = true; $('comm').hidden = true; window.APP_BIZ.view(p); });
    return b;
  }
  function btn(text, fn, main) { var b = el('button', main ? 'pf-main' : 'pf-ghost', text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function draw() {
    var list = $('cmList'), chips = $('cmChips'); list.textContent = ''; list.className = ''; chips.hidden = true; chips.textContent = '';
    if (lvl === 0) {
      var q = $('cmFind').value.trim().toLowerCase().replace(/ё/g, 'е');
      head('Сообщества', 'Всё, что есть в городе, по полкам. Выберите, что вам нужно.', false);
      if (q.length > 1) {
        var hit = []; G.forEach(function (g) { g.s.forEach(function (c) { if ((g.n + ' ' + c.n + ' ' + c.u.map(function (x) { return x.n; }).join(' ')).toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0) { hit.push(c); } }); });
        list.className = 'cm-rows';
        if (!hit.length) { list.appendChild(el('p', 'cm-none', 'Такого сообщества пока нет. Попробуйте другое слово или скажите СЭМу, что вам нужно.')); }
        hit.forEach(function (c) { list.appendChild(comRow(c, true)); });
        return;
      }
      list.className = 'cm-grid'; G.forEach(function (g, i) { list.appendChild(tile(g, i)); });
      return;
    }
    if (lvl === 1) {
      head(grp.n, 'Выберите сообщество', true); list.className = 'cm-rows';
      grp.s.forEach(function (c) { list.appendChild(comRow(c, false)); });
      return;
    }
    head(com.n, grp.n, true);
    chips.hidden = false;
    [{ n: 'Все', all: true }].concat(com.u).forEach(function (u) {
      var on = u.all ? !sb : sb === u, c = el('button', 'cm-chip' + (on ? ' on' : ''), u.n); c.type = 'button'; c.style.setProperty('--c', grp.c);
      c.addEventListener('click', function () { sb = u.all ? null : u; draw(); }); chips.appendChild(c);
    });
    var on = chips.querySelector('.on'); if (on && on.scrollIntoView) { on.scrollIntoView({ inline: 'center', block: 'nearest' }); }
    var kinds = sb ? sb.kinds : com.kinds, found = kinds.length ? shops.filter(function (s) { return kinds.indexOf(s.kind) >= 0; }) : [];
    list.className = 'cm-rows';
    var G0 = window.APP_GEO, pts = found.filter(function (p) { return typeof p.lat === 'number'; }).length;
    if (found.length > 1 && pts && G0) {
      var nb = el('button', 'cm-near' + (G0.here() ? ' on' : ''), G0.here() ? 'Сначала ближние к вам' : 'Показать, кто ближе ко мне'); nb.type = 'button';
      nb.addEventListener('click', function () { if (G0.here()) { return; } nb.textContent = 'Определяю место…'; G0.ask().then(draw, function (e) { nb.textContent = e && e.code === 1 ? 'Вы не разрешили определять место' : 'Не получилось определить место'; }); });
      list.appendChild(nb);
    }
    if (G0 && G0.here()) { found = found.slice().sort(function (a, b) { var x = G0.km(a), y = G0.km(b); return (x === null ? 1e9 : x) - (y === null ? 1e9 : y); }); }
    found.forEach(function (p) { list.appendChild(shopRow(p)); });
    var box = el('div', 'cm-empty');
    if (!found.length) {
      box.appendChild(el('strong', '', 'Здесь пока никого нет'));
      box.appendChild(el('p', '', com.p && !kinds.length ? 'Объявления от людей в этом сообществе откроются на следующем шаге. Место для них уже готово.' : 'Станьте первым в разделе «' + (sb ? sb.n : com.n) + '»: первую страницу видят все, кто сюда заходит.'));
    } else { box.appendChild(el('p', '', 'Ваше дело тоже отсюда? Добавьте страницу, и она встанет на эту полку.')); }
    var bs = el('div', 'cm-btns');
    if (ONLINE && kinds.length) { bs.appendChild(btn('Добавить своё дело', function () { away = true; $('comm').hidden = true; window.APP_BIZ.start(); }, !found.length)); }
    bs.appendChild(btn('Сказать СЭМу, что нужно', function () { $('dockMic').click(); }, false));
    box.appendChild(bs); list.appendChild(box);
  }
  function refresh() {
    if (!ONLINE || Date.now() - at < 60000) { return; }
    at = Date.now(); SRV.shops().then(function (l) { shops = l; if (!$('comm').hidden) { draw(); } }).catch(function () { at = 0; });
  }
  function back() { if (lvl === 2) { lvl = 1; sb = null; draw(); return true; } if (lvl === 1) { lvl = 0; draw(); return true; } if ($('cmFind').value) { $('cmFind').value = ''; draw(); return true; } return false; }
  $('cmBack').addEventListener('click', back);
  $('cmFind').addEventListener('input', draw);
  window.APP_COMM = {
    open: function () { lvl = 0; grp = com = sb = null; $('cmFind').value = ''; away = false; draw(); $('comm').hidden = false; refresh(); },
    back: back,
    /* страница дела, открытая с полки, при закрытии возвращает на ту же полку */
    claim: function () { if (!away) { return false; } away = false; at = 0; $('comm').hidden = false; refresh(); draw(); return true; },
    groups: function () { return G; }
  };
}());
