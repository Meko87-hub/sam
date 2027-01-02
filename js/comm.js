/* Объявления (раньше «Сообщества»): каталог города. Группа → сообщество → подсообщество.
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
    { id: 'food', n: 'Еда и рестораны', c: '#F6B26B', i: I('<path d="M7 3v8M4.5 3v4.5a2.5 2.5 0 005 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3zM17 10v11"/>'), s: [
      { n: 'Кафе и рестораны', k: 'cafe', u: ['Национальная кухня|cafe', 'Европейская кухня|cafe', 'Шашлык и мангал|shashlyk,cafe', 'Семейные кафе|cafe', 'Столовые и домашняя кухня|stolovaya', 'Банкетные залы и той|banket'] },
      { n: 'Быстрая еда и доставка', k: 'fastfood,dostavka_edy,kurier', u: ['Фастфуд и шаурма|fastfood', 'Пицца и бургеры|pizza,fastfood', 'Доставка еды|dostavka_edy', 'Домашняя еда на заказ|povar,stolovaya'] },
      { n: 'Кофейни и чайханы', k: 'kofe', u: ['Кофейни|kofe', 'Чайханы|kofe', 'Кондитерские|sladosti,konditer,vypechka'] },
      { n: 'Торты и выпечка на заказ', k: 'vypechka,konditer', u: ['Торты|konditer,vypechka', 'Выпечка и хлеб|vypechka,hleb', 'Сладости к празднику|konditer,sladosti'] } ] },
    { id: 'grocery', n: 'Продукты и базары', c: '#B8E0A8', i: I('<path d="M4 6h2l2 10h9l2-7H7.500"/><circle cx="9.500" cy="19" r="1.200"/><circle cx="16" cy="19" r="1.200"/>'), s: [
      { n: 'Маркеты и супермаркеты', k: 'supermarket,produkty', u: ['Супермаркеты|supermarket', 'Магазины у дома|produkty', 'Круглосуточные|supermarket,produkty'] },
      { n: 'Базары и рынки', k: 'bazar', u: ['Продуктовые базары|bazar', 'Вещевые базары|bazar', 'Оптовые базары|bazar'] },
      { n: 'Свежие продукты', k: 'myaso,moloko,hleb,ovoshi,ryba', u: ['Мясо и птица|myaso', 'Молочные продукты|moloko', 'Хлеб и лепёшки|hleb', 'Овощи и фрукты|ovoshi', 'Рыба|ryba', 'Полуфабрикаты|zamorozka'] },
      { n: 'Сладости, сухофрукты, чай', k: 'suhofrukty,sladosti,chay', u: ['Сухофрукты и орехи|suhofrukty', 'Сладости и конфеты|sladosti', 'Восточные сладости|sladosti', 'Чай, кофе, специи|chay', 'Мёд и варенье|suhofrukty,sladosti'] },
      { n: 'Вода и напитки', k: 'voda', u: ['Доставка воды|voda', 'Соки и напитки|voda'] } ] },
    { id: 'malls', n: 'Торговые центры', c: '#E8C08A', i: I('<path d="M4 20V9l8-5 8 5v11M4 20h16M9 20v-6h6v6M8 11h.01M12 11h.01M16 11h.01"/>'), s: [
      { n: 'Торговые центры города', k: 'tc', u: ['Торговые центры|tc', 'Что внутри: магазины по этажам|tc', 'Акции и скидки|tc'] },
      { n: 'Базары', k: 'bazar', u: ['Все базары|bazar'] } ] },
    { id: 'clothes', n: 'Одежда и обувь', c: '#F7A8A8', i: I('<path d="M9 4l3 2 3-2 5 3-2 3.500-2-1V20H8V9.500l-2 1L4 7z"/>'), s: [
      { n: 'Женская одежда', k: 'zhenskaya,odezhda', u: ['Платья|zhenskaya', 'Национальная одежда|nacodezhda', 'Повседневная|zhenskaya', 'Верхняя одежда|zhenskaya', 'Бельё и домашняя одежда|belye', 'Свадебные салоны|svadebnyy'] },
      { n: 'Мужская одежда', k: 'muzhskaya,odezhda', u: ['Костюмы и рубашки|muzhskaya', 'Повседневная|muzhskaya', 'Верхняя одежда|muzhskaya', 'Национальная одежда|nacodezhda'] },
      { n: 'Детская одежда', k: 'detskaya,odezhda', u: ['Малышам|detskaya,detskoe', 'Девочкам|detskaya', 'Мальчикам|detskaya', 'Школьная форма|shkolnaya'] },
      { n: 'Обувь и сумки', k: 'obuv_shop,sumki', u: ['Женская обувь|obuv_shop', 'Мужская обувь|obuv_shop', 'Детская обувь|obuv_shop', 'Сумки и аксессуары|sumki'] },
      { n: 'Спортивная одежда', k: 'sportodezhda', u: ['Одежда|sportodezhda', 'Кроссовки|sportodezhda'] },
      { n: 'Ткани, пошив и ремонт', k: 'tkani,shveya,obuv', u: ['Ткани и фурнитура|tkani', 'Ателье|shveya', 'Ремонт обуви|obuv', 'Химчистка одежды|himchistka_od'] } ] },
    { id: 'beauty', n: 'Красота', c: '#F2A6C8', i: I('<circle cx="7" cy="7" r="2.500"/><circle cx="7" cy="17" r="2.500"/><path d="M9 8.500L20 17M9 15.500L20 7"/>'), s: [
      { n: 'Салоны и мастера', k: 'salon,barber,parik,manik,kosmet,vizazh,brovi,massazh,epil,tatu', u: ['Салоны красоты|salon', 'Парикмахеры|parik,salon', 'Барбершопы и мужские стрижки|barber,parik', 'Маникюр и педикюр|manik', 'Косметология|kosmet', 'Брови и ресницы|brovi', 'Визаж|vizazh', 'Эпиляция|epil', 'Невестам: причёска и макияж|vizazh,parik,salon'] },
      { n: 'Спа, бани, массаж', k: 'spa,massazh', u: ['Бани и сауны|spa', 'Спа|spa', 'Массаж|massazh'] },
      { n: 'Парфюмерия', k: 'parfum', u: ['Женская парфюмерия|parfum', 'Мужская парфюмерия|parfum', 'Арабские духи и масла|parfum', 'Подарочные наборы|parfum'] },
      { n: 'Косметика', k: 'kosmetika', u: ['Уход за лицом и телом|kosmetika', 'Декоративная косметика|kosmetika', 'Уход за волосами|kosmetika', 'Корейская косметика|kosmetika'] } ] },
    { id: 'health', n: 'Здоровье', c: '#7FD6A8', i: I('<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.600-7 10-7 10z"/><path d="M9.500 11h5M12 8.500v5"/>'), s: [
      { n: 'Врачи и клиники', k: 'klinika,laboratoriya,vrach,stomat,pediatr,medsestra,sidelka,psiholog,logoped', u: ['Клиники и медцентры|klinika', 'Врачи|vrach,klinika', 'Стоматология|stomat', 'Детские врачи|pediatr', 'Анализы и диагностика|laboratoriya', 'Медсестра и сиделка на дом|medsestra,sidelka', 'Психологи и логопеды|psiholog,logoped'] },
      { n: 'Аптеки и оптика', k: 'apteka,optika,medtehnika', u: ['Аптеки рядом|apteka', 'Круглосуточные аптеки|apteka', 'Детское и мамам|apteka', 'Оптика|optika', 'Медтехника и ортопедия|medtehnika'] } ] },
    { id: 'home', n: 'Товары для дома', c: '#9FD9C0', i: I('<path d="M5 9h14l-1.500 11h-11zM9 9V7a3 3 0 016 0v2"/>'), s: [
      { n: 'Посуда и кухня', k: 'posuda', u: ['Посуда|posuda', 'Казаны и национальная посуда|posuda', 'Сервизы и подарочная посуда|posuda', 'Кухонные мелочи|posuda'] },
      { n: 'Бытовая химия и хозтовары', k: 'himiya,hoz', u: ['Стирка и уборка|himiya', 'Гигиена|himiya', 'Хозтовары|hoz', 'Газовые баллоны|gaz_ballon'] },
      { n: 'Мебель', k: 'mebel_shop', u: ['Мягкая мебель|mebel_shop', 'Спальни и шкафы|mebel_shop', 'Кухни|mebel_shop', 'Детская мебель|mebel_shop', 'Мебель на заказ|mebel_shop,plotnik'] },
      { n: 'Текстиль, ковры, шторы', k: 'tekstil,kovry,shtory', u: ['Постельное бельё и одеяла|tekstil', 'Ковры|kovry', 'Шторы и карнизы|shtory', 'Свет и люстры|svet'] },
      { n: 'Сад и растения', k: 'sad,cvety', u: ['Семена и саженцы|sad', 'Комнатные растения|sad,cvety', 'Садовый инвентарь|sad'] } ] },
    { id: 'tech', n: 'Техника и гаджеты', c: '#A8C7FF', i: I('<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M10.500 18h3"/>'), s: [
      { n: 'Смартфоны и гаджеты', k: 'mobilnye,aksessuary,elektronika,phone', u: ['Смартфоны|mobilnye', 'Планшеты|mobilnye', 'Наушники и умные часы|mobilnye,aksessuary', 'Чехлы и зарядки|aksessuary', 'Ремонт телефонов|phone'] },
      { n: 'Бытовая техника', k: 'bytteh,elektronika', u: ['Холодильники и плиты|bytteh', 'Стиральные машины|bytteh', 'Мелкая техника для кухни|bytteh', 'Пылесосы и утюги|bytteh', 'Кондиционеры и обогреватели|klimat'] },
      { n: 'Телевизоры и аудио', k: 'tvaudio,elektronika', u: ['Телевизоры|tvaudio', 'Колонки и аудио|tvaudio', 'Фото- и видеотехника|foto_shop'] },
      { n: 'Компьютеры', k: 'kompyutery,elektronika,comp', u: ['Ноутбуки и компьютеры|kompyutery', 'Комплектующие|kompyutery', 'Принтеры и расходники|kompyutery', 'Настройка и ремонт|comp'] } ] },
    { id: 'build', n: 'Стройматериалы', c: '#D8C09A', i: I('<path d="M3.500 8h17v4h-17zM3.500 12h8v4h-8zM11.500 12h9v4h-9zM7.500 16h9v4h-9zM9 4h9v4H9z"/>'), s: [
      { n: 'Строительные магазины', k: 'stroymat', u: ['Всё для стройки|stroymat', 'Цемент и сухие смеси|smesi', 'Кирпич, блоки, камень|kirpich', 'Дерево и пиломатериалы|pilomat', 'Металл и арматура|metall', 'Кровля и утепление|krovlya_shop', 'Крепёж и метизы|krepezh'] },
      { n: 'Отделка', k: 'stroymat', u: ['Краски и лаки|kraski', 'Плитка и керамогранит|plitka_shop', 'Обои и декор|oboi', 'Ламинат, линолеум, паркет|poly_shop', 'Двери и окна|dveri_shop', 'Свет и люстры|svet'] },
      { n: 'Сантехника, отопление, электрика', k: 'stroymat', u: ['Сантехника и трубы|santeh_shop', 'Отопление и котлы|otoplenie', 'Кабель, розетки, автоматы|elektro_shop'] },
      { n: 'Инструмент', u: ['Электроинструмент|instrument', 'Ручной инструмент|instrument', 'Аренда инструмента|prokat'] } ] },
    { id: 'masters', n: 'Мастера для дома', c: '#FFB58A', i: I('<path d="M14.500 5.500a4 4 0 00-5 5L4 16l4 4 5.500-5.500a4 4 0 005-5L16 12l-3-1-1-3z"/>'), s: [
      { n: 'Мастера по дому', k: 'santeh,elektrik,muzh,mebel,dveri,okna,kondic,gaz,boiler,kamery,pech,skvazh,sadovnik', u: ['Сантехники|santeh', 'Электрики|elektrik', 'Мастер на час|muzh', 'Сборка мебели|mebel', 'Двери и замки|dveri,kluch', 'Окна|okna', 'Кондиционеры|kondic', 'Котлы и водонагреватели|gaz,boiler', 'Камеры и домофоны|kamery', 'Сад и двор|sadovnik,skvazh,pech'] },
      { n: 'Ремонт и отделка', k: 'plitka,malyar,stroitel,krovlya,svarka,potolki,poly,gipso,plotnik,steklo,interyer,arhitekt', u: ['Бригады под ключ|stroitel', 'Плитка|plitka', 'Малярка и штукатурка|malyar', 'Полы|poly', 'Потолки|potolki', 'Гипсокартон|gipso', 'Кровля|krovlya', 'Сварка|svarka', 'Столяры|plotnik', 'Дизайн и проект|interyer,arhitekt'] },
      { n: 'Ремонт техники', k: 'stiral,holod,tv,plita,phone,comp,melkaya', u: ['Стиральные машины|stiral', 'Холодильники|holod', 'Телевизоры|tv', 'Плиты и духовки|plita', 'Телефоны и планшеты|phone', 'Компьютеры|comp', 'Мелкая техника|melkaya'] },
      { n: 'Уборка и быт', k: 'klining,himchistka,dezinsek,prach,shveya,obuv,chasy,yuvelir', u: ['Уборка|klining', 'Химчистка мебели и ковров|himchistka', 'Стирка и глажка|prach', 'От насекомых|dezinsek', 'Ателье|shveya', 'Ремонт обуви|obuv', 'Часы и украшения|chasy,yuvelir'] } ] },
    { id: 'auto', n: 'Авто и транспорт', c: '#9FD3E8', i: I('<path d="M4 15l1.500-5a2 2 0 012-1.500h9a2 2 0 012 1.500L20 15v3h-2.500v-1.500h-11V18H4z"/><circle cx="7.500" cy="14" r="1"/><circle cx="16.500" cy="14" r="1"/>'), s: [
      { n: 'Такси', k: 'taxi,voditel', u: ['По городу|taxi', 'Межгород|taxi', 'В аэропорт и на вокзал|taxi', 'Водитель на день|voditel'] },
      { n: 'Попутчики', p: 1, u: ['Между городами', 'Регулярные поездки', 'В аэропорт и на вокзал', 'К морю и на отдых'] },
      { n: 'Грузоперевозки', k: 'gruz,spectech,kurier,logist,evak', u: ['По городу|gruz', 'Межгород|gruz,logist', 'Грузчики и переезды|gruz', 'Спецтехника|spectech', 'Курьеры|kurier', 'Эвакуатор|evak'] },
      { n: 'Автосервис', k: 'avtomeh,avtoel,shiny,kuzov,moyka,avtosteklo,podbor', u: ['Ремонт|avtomeh', 'Автоэлектрика|avtoel', 'Шиномонтаж|shiny', 'Кузов и покраска|kuzov', 'Мойка и химчистка|moyka', 'Стёкла и тонировка|avtosteklo', 'Проверка перед покупкой|podbor'] },
      { n: 'Запчасти и шины', k: 'avtozap,shiny_shop,masla', u: ['Запчасти|avtozap', 'Шины и диски|shiny_shop', 'Масла и автохимия|masla', 'Аксессуары|avtozap'] },
      { n: 'Автосалоны, аренда, заправки', k: 'avtosalon,arenda_avto,azs', u: ['Автосалоны|avtosalon', 'Аренда автомобилей|arenda_avto', 'Заправки и газ|azs'] },
      { n: 'Продажа автомобилей', p: 1, u: ['Легковые', 'Внедорожники', 'Грузовые и автобусы', 'Мото и вело'] },
      { n: 'Автошколы', k: 'avtoshkola,instruktor', u: ['Автошколы|avtoshkola', 'Инструкторы|instruktor'] } ] },
    { id: 'realty', n: 'Недвижимость', c: '#FFD98A', i: I('<path d="M4 11l8-6.500 8 6.500M6 9.500V19h12V9.500M10 19v-5h4v5"/>'), s: [
      { n: 'Продажа от хозяев', p: 1, u: ['Квартиры', 'Дома и коттеджи', 'Участки', 'Коммерческая недвижимость'] },
      { n: 'Аренда от хозяев', p: 1, k: 'arenda', u: ['Квартиры надолго|arenda', 'Посуточно|arenda', 'Дома|arenda', 'Комнаты', 'Офисы и магазины'] },
      { n: 'Ищу жильё', p: 1, u: ['Куплю', 'Сниму'] },
      { n: 'Документы и оценка', k: 'ocenka,notarius,yurist', u: ['Оценка|ocenka', 'Нотариусы|notarius', 'Юристы по недвижимости|yurist'] } ] },
    { id: 'gifts', n: 'Подарки и украшения', c: '#F0C674', i: I('<rect x="4" y="9" width="16" height="11" rx="1.500"/><path d="M3 9h18M12 9v11M12 9c-2.500 0-4-1-4-2.500S9.500 4 12 9zM12 9c2.500 0 4-1 4-2.500S14.500 4 12 9z"/>'), s: [
      { n: 'Цветы и подарки', k: 'cvety,podarki,florist', u: ['Цветы и букеты|cvety,florist', 'Подарки и сувениры|podarki', 'Национальные сувениры|podarki', 'Подарочные наборы|podarki,parfum,sladosti'] },
      { n: 'Украшения и часы', k: 'yuvelirka,chasy_shop,yuvelir,chasy', u: ['Золото и серебро|yuvelirka', 'Национальные украшения|yuvelirka', 'Часы|chasy_shop', 'Ремонт украшений и часов|yuvelir,chasy'] },
      { n: 'Детям и школе', k: 'igrushki,kanc,knigi,detskoe', u: ['Игрушки|igrushki', 'Канцтовары и школа|kanc', 'Книги|knigi', 'Коляски и детские товары|detskoe'] } ] },
    { id: 'services', n: 'Услуги рядом', c: '#B5C4E8', i: I('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>'), s: [
      { n: 'Бытовые услуги', k: 'himchistka_od,fotostudio,pechat,prokat,kluch', u: ['Химчистка и прачечная|himchistka_od,prach', 'Фото на документы и фотостудии|fotostudio', 'Печать и копии|pechat', 'Изготовление ключей|kluch', 'Прокат и аренда вещей|prokat'] },
      { n: 'Связь и интернет', k: 'svyaz', u: ['Связь и интернет|svyaz', 'Настройка телефона и интернета|svyaz,comp'] },
      { n: 'Ритуальные услуги', k: 'ritual', u: ['Ритуальные услуги|ritual'] } ] },
    { id: 'sport', n: 'Спорт', c: '#8EC5FF', i: I('<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17M3.500 12h17M6 6c2 2 2 10 0 12M18 6c-2 2-2 10 0 12"/>'), s: [
      { n: 'Залы и секции', k: 'sportzal,trener,sport_deti', u: ['Тренажёрные залы|sportzal', 'Личные тренеры|trener', 'Детские секции|sport_deti', 'Единоборства|sportzal', 'Плавание и бассейны|bassejn,sportzal', 'Теннис|sportzal', 'Йога и фитнес|sportzal,trener'] },
      { n: 'Игры и команды', p: 1, u: ['Футбол', 'Волейбол и баскетбол', 'Бег и велосипед', 'Ищу команду или партнёра'] },
      { n: 'Спортивные товары', k: 'sporttovary,sportodezhda', u: ['Одежда и обувь|sportodezhda', 'Тренажёры и инвентарь|sporttovary', 'Велосипеды и самокаты|sporttovary,velo'] } ] },
    { id: 'fun', n: 'Развлечения', c: '#C9A6FF', i: I('<path d="M4 8a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2.500"/>'), s: [
      { n: 'Куда пойти', k: 'kino,razvlek,detcentr,bouling,karaoke,park,bassejn', u: ['Кино и театр|kino', 'Развлекательные центры|razvlek', 'Детские центры и игровые|detcentr,animator', 'Боулинг и бильярд|bouling', 'Караоке и клубы|karaoke', 'Парки и аттракционы|park', 'Бассейны и аквапарки|bassejn'] },
      { n: 'Праздники и той', k: 'foto,video,tamada,muz,animator,florist,banket,povar', u: ['Залы для той|banket', 'Фотографы|foto', 'Видеосъёмка|video', 'Ведущие|tamada', 'Музыканты|muz', 'Оформление и цветы|florist,cvety', 'Аниматоры|animator'] },
      { n: 'Афиша города', p: 1, u: ['Концерты', 'Выставки', 'Встречи по интересам'] } ] },
    { id: 'kids', n: 'Учёба и дети', c: '#A6E3E0', i: I('<path d="M3 9l9-4 9 4-9 4zM7 11v4.500c1.500 1.500 3 2 5 2s3.500-.500 5-2V11M21 9v5"/>'), s: [
      { n: 'Репетиторы и курсы', k: 'rep,rep_math,rep_eng,rep_rus,rep_lang,rep_school,rep_sci,music', u: ['Английский|rep_eng', 'Другие языки|rep_lang', 'Математика|rep_math', 'Русский язык|rep_rus', 'Физика, химия, биология|rep_sci', 'Подготовка к школе|rep_school', 'Музыка|music', 'Учебные центры и курсы|kursy', 'Компьютерные курсы|kursy,program'] },
      { n: 'Детям', k: 'nyanya,sport_deti,animator,detskoe,logoped', u: ['Детские сады и развивающие центры|detsad', 'Няни|nyanya', 'Кружки и секции|sport_deti', 'Логопеды|logoped', 'Детские товары и игрушки|detskoe,igrushki', 'Праздники|animator'] } ] },
    { id: 'jobs', n: 'Работа', c: '#FFE08A', i: I('<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V6.500A1.500 1.500 0 0110.500 5h3A1.500 1.500 0 0115 6.500V8M4 13h16"/>'), s: [
      { n: 'Ищу работу', p: 1, u: ['Торговля и продажи', 'Стройка и ремонт', 'Водители', 'Кафе и рестораны', 'Офис и бухгалтерия', 'IT и дизайн', 'Красота', 'Без опыта и подработка'] },
      { n: 'Ищу сотрудников', p: 1, k: 'hr', u: ['Торговля и продажи', 'Стройка и ремонт', 'Водители', 'Кафе и рестораны', 'Офис и бухгалтерия', 'IT и дизайн', 'Красота', 'Разовая работа'] } ] },
    { id: 'travel', n: 'Путешествия', c: '#8ED1C6', i: I('<path d="M3 13.500l18-7-5 13-3.500-5.500zM12.500 14L21 6.500"/>'), s: [
      { n: 'Турагентства и туры', k: 'turizm,tur,gid,visa', u: ['Туры за границу|turizm,tur', 'Отдых в Авазе|turizm,tur', 'Экскурсии по стране|gid', 'Визы и документы|visa'] },
      { n: 'Гостиницы', k: 'gostinica', u: ['Гостиницы|gostinica', 'Гостевые дома|gostinica'] } ] },
    { id: 'biz', n: 'Услуги для дела', c: '#B9B6F2', i: I('<path d="M5 20V8l7-4 7 4v12M9 20v-5h6v5M9 10.500h.01M12 10.500h.01M15 10.500h.01"/>'), s: [
      { n: 'Право и финансы', k: 'yurist,advokat,notarius,buh,strah,bizkons', u: ['Юристы и адвокаты|yurist,advokat', 'Нотариусы|notarius', 'Бухгалтеры|buh', 'Страхование|strah', 'Консультации|bizkons'] },
      { n: 'Реклама, IT и переводы', k: 'market,kopir,program,dizain,montazh,nabor,perevod', u: ['Реклама и соцсети|market,kopir', 'Сайты и программы|program', 'Дизайн|dizain', 'Видео|montazh', 'Переводы|perevod', 'Набор и оформление|nabor'] } ] },
    { id: 'pets', n: 'Животные', c: '#E6C3A0', i: I('<circle cx="7" cy="9" r="1.800"/><circle cx="12" cy="6.500" r="1.800"/><circle cx="17" cy="9" r="1.800"/><path d="M8 17c0-2.500 2-4.500 4-4.500s4 2 4 4.500c0 2-2 2.500-4 2.500s-4-.500-4-2.500z"/>'), s: [
      { n: 'Забота о питомцах', k: 'veter,grumer,kinolog,zoo', u: ['Ветеринары|veter', 'Зоотовары и корма|zoo', 'Груминг|grumer', 'Дрессировка и передержка|kinolog', 'Отдам и возьму в добрые руки'] } ] },
    { id: 'neighbors', n: 'Соседи и свои', c: '#9FB4D9', i: I('<circle cx="12" cy="8.500" r="3"/><path d="M6.500 19c.600-3 2.800-4.800 5.500-4.800s4.900 1.800 5.500 4.800"/><circle cx="5.500" cy="11" r="2"/><circle cx="18.500" cy="11" r="2"/>'), s: [
      { n: 'Свои сообщества', p: 1, u: ['Мой дом и двор', 'Родители класса', 'Клуб по интересам', 'Коллеги'] },
      { n: 'Отдам даром и помощь', p: 1, u: ['Отдам даром', 'Нужна помощь', 'Потеряно и найдено'] } ] }
  ];
  /* Новые подразделы и сообщества из js/shelves.js встают в конец списков: картинки привязаны к порядковым номерам. */
  (function () {
    var X = window.APP_SHELVES; if (!X) { return; }
    G.forEach(function (g) {
      g.s.forEach(function (c) { (X.add[c.n] || []).forEach(function (u) { if (c.u.indexOf(u) < 0) { c.u.push(u); } }); });
      (X.fresh[g.id] || []).forEach(function (c) { g.s.push({ n: c.n, k: c.k, p: c.p, u: c.u.slice() }); });
    });
  }());
  G.forEach(function (g) { g.s.forEach(function (c) { c.kinds = c.k ? c.k.split(',') : []; c.u = c.u.map(function (x) { var a = x.split('|'); return { n: a[0], kinds: a[1] ? a[1].split(',') : [] }; }); c.u.forEach(function (u) { u.kinds.forEach(function (k) { if (c.kinds.indexOf(k) < 0) { c.kinds.push(k); } }); }); c.g = g; }); });

  var shops = [], at = 0, lvl = 0, grp = null, com = null, sb = null, away = false;
  var fromTiles = false, tab = '', picked = false, tg = '', via = false, all = { at: 0, list: [], data: {} }, WEEK = 7 * 86400000, HOT = 3;
  /* Где страница дела стоит в каталоге. Хозяин выбрал места сам (до трёх) — она только там: «раздел:Сообщество › Подраздел».
     Мест нет (старая страница) — на полках по виду деятельности, как раньше. */
  function placeKey(c, u) { return c.g.id + ':' + c.n + (u ? ' › ' + u.n : ''); }
  function onShelf(s, g, c, u) {
    var pl = s.places || [];
    if (pl.length) { var k = u ? placeKey(c, u) : (c ? placeKey(c) : g.id + ':'); return pl.some(function (x) { return u ? x === k : (c ? (x === k || String(x).indexOf(k + ' › ') === 0) : String(x).indexOf(k) === 0); }); }
    var kinds = u ? u.kinds : (c ? c.kinds : gKinds(g)); return kinds.indexOf(s.kind) >= 0;
  }
  function count(g, c, u) { return shops.filter(function (s) { return onShelf(s, g, c, u); }).length; }
  function gKinds(g) { var k = []; g.s.forEach(function (c) { c.kinds.forEach(function (x) { if (k.indexOf(x) < 0) { k.push(x); } }); }); return k; }
  function pages(n) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? 'страниц' : (k === 1 ? 'страница' : (k > 1 && k < 5 ? 'страницы' : 'страниц'))); }
  /* Два входа в один каталог. «Объявления» — здесь подают и добавляют своё дело. «Поиск» — только ищут и смотрят: кнопок подачи нет нигде. */
  var seek = false;
  function head(title, sub, back) { $('cmPost').hidden = lvl !== 0 || seek; $('cmTop').classList.toggle('plus', !seek); $('cmTitle').textContent = title; $('cmSub').textContent = sub || ''; $('cmSub').hidden = !sub; $('cmBack').hidden = !back; $('cmTop').hidden = lvl !== 0; $('cmFinder').hidden = lvl !== 0 || !finding; var job = lvl === 1 && !!grp && grp.id === 'jobs'; document.querySelector('#comm .cm-head').hidden = lvl === 0 || (job && !jobSph); $('cmJobTop').hidden = !job || !!jobSph; $('cmJobQBox').hidden = !job || !jobFind; $('cmJobNew').hidden = seek; $('cmJobTop').classList.toggle('plus', !seek);   /* в «Поиске» заголовка нет: сверху сразу кнопки */
    $('cmBody').scrollTop = 0; }
  /* Картинки разделов: у раздела несколько вариантов, примерно раз в две секунды одна из видимых плиток плавно меняет свою. */
  var PICS = { food: 13, grocery: 17, malls: 10, clothes: 15, beauty: 9, health: 8, home: 7, tech: 8, build: 8, masters: 8, auto: 8, realty: 8, gifts: 8, services: 8, sport: 8, fun: 8, kids: 8, jobs: 8, travel: 9, biz: 8, pets: 8, neighbors: 8 }, picAt = {}, live = [], turn = 0;
  function picUrl(g, k) { return 'img/tiles/' + g.id + '-' + (k + 1) + '.webp'; }
  /* светлые кадры раздела (шапки его сообществ) и сферы «Работы»: ими плитки чередуют свои картинки */
  function lightOf(g, c, job) { var H = window.APP_HERO; if (!H) { return []; } var v = job ? (H.job[job] || []) : (c ? [H.com[g.id + '-' + (g.s.indexOf(c) + 1)]] : g.s.map(function (x, k) { return H.com[g.id + '-' + (k + 1)]; })); return v.filter(function (n, k, a) { return n && H.have.indexOf(n) >= 0 && a.indexOf(n) === k; }).map(function (n) { return 'img/hero/' + n + '.webp'; }); }
  /* тёмные и светлые картинки через одну: плитка каждый раз выглядит по-новому */
  function mix(a, b) { var o = [], n = Math.max(a.length, b.length); for (var k = 0; k < n; k += 1) { if (k < a.length) { o.push(a[k]); } if (k < b.length) { o.push(b[k]); } } return o; }
  function spin() {
    if (document.hidden || $('comm').hidden) { return; }
    live = live.filter(function (x) { return x.b.isConnected; }); var pool = live.filter(function (x) { return x.urls.length > 1; }); if (!pool.length) { return; }
    /* меняем только плитки, которые сейчас видны на экране, и не ту же, что в прошлый раз: так движение заметно сразу */
    var H = window.innerHeight || 800, seen = pool.filter(function (x) { var r = x.b.getBoundingClientRect(); return r.width > 0 && r.bottom > 60 && r.top < H - 40; }); if (!seen.length) { return; } pool = seen;
    if (pool.length > 1) { pool = pool.filter(function (x) { return x.b !== spin.last; }); }
    var t = pool[(turn + Math.floor(Math.random() * 3)) % pool.length]; turn += 1; spin.last = t.b;
    var k = (t.at + 1) % t.urls.length, im = el('img', 'new'); im.alt = ''; im.decoding = 'async';
    im.onload = function () {
      if (!t.b.isConnected) { return; } t.at = k; if (t.key) { picAt[t.key] = k; } t.ph.appendChild(im); im.getBoundingClientRect(); im.classList.remove('new');
      window.setTimeout(function () { while (t.ph.children.length > 1) { t.ph.removeChild(t.ph.firstChild); } }, 1100);
    };
    im.onerror = function () { t.urls.splice(k, 1); };
    im.src = t.urls[k];
  }
  if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { window.setInterval(spin, 1700); }
  function tile(g, i) {
    var b = el('button', 'cm-tile'); b.type = 'button'; b.style.setProperty('--c', g.c); b.style.animationDelay = Math.min(i * 0.03, 0.4) + 's';
    var ic = el('span', 'cm-ic'); ic.innerHTML = g.i; b.appendChild(ic); b.appendChild(el('strong', '', g.n));
    if (PICS[g.id]) {
      var dark = [], k0; for (k0 = 0; k0 < PICS[g.id]; k0 += 1) { dark.push(picUrl(g, k0)); } var urls = mix(dark, lightOf(g));
      if (picAt[g.id] === undefined || picAt[g.id] >= urls.length) { picAt[g.id] = 2 * Math.floor(Math.random() * Math.min(PICS[g.id], 4)); if (picAt[g.id] >= urls.length) { picAt[g.id] = 0; } }
      var ph = el('span', 'cm-ph'), im = el('img'); im.alt = ''; im.decoding = 'async'; im.src = urls[picAt[g.id]];
      /* картинка не пришла — плитка остаётся прежней, с иконкой */
      im.onerror = function () { b.classList.remove('pic'); if (ph.parentNode) { ph.parentNode.removeChild(ph); } live = live.filter(function (x) { return x.b !== b; }); };
      ph.appendChild(im); b.insertBefore(ph, b.firstChild); b.classList.add('pic'); live.push({ b: b, ph: ph, urls: urls, at: picAt[g.id], key: g.id });
    }
    var n = count(g); b.appendChild(el('span', 'cm-n', n ? pages(n) : g.s.length + ' ' + (g.s.length === 1 ? 'сообщество' : (g.s.length < 5 ? 'сообщества' : 'сообществ'))));
    b.addEventListener('click', function () { grp = g; lvl = 1; draw(); });
    return b;
  }
  /* Плитка сообщества или вида: своя картинка, если она уже есть, иначе иконка и цвет раздела. */
  function subPics(c) { var ci = c.g.s.indexOf(c) + 1, have = (window.APP_SUBPICS || {})[c.g.id + '-' + ci] || []; return { ci: ci, have: have }; }
  function subSrc(c, k) { var p = subPics(c); return p.have.indexOf(k) >= 0 ? 'img/sub/' + c.g.id + '-' + p.ci + '-' + k + '.webp' : ''; }
  /* Шапка: живой кадр над сообществом или сферой «Работы», чтобы с первого взгляда было понятно, о чём раздел. Кадра нет — шапки нет. */
  function heroNum(g, c, job) { var H = window.APP_HERO; if (!H) { return 0; } var v = job ? (H.job[job] || []) : [H.com[g.id + '-' + (g.s.indexOf(c) + 1)]]; return v.filter(function (n) { return H.have.indexOf(n) >= 0; })[0] || 0; }
  /* адрес картинки для стилей: в переменной он считался бы от папки css, поэтому даём полный */
  function cssPic(u) { var a = ''; try { a = new URL(u, document.baseURI).href; } catch (e) { a = ''; } return a && !/["\\\n)]/.test(a) ? 'url("' + a + '")' : ''; }
  function heroBox(g, c, job, title, sub) {
    var n = heroNum(g, c, job); if (!n) { return null; }
    var b = el('div', 'cm-hero'); b.style.setProperty('--c', g.c); b.style.setProperty('--pic', cssPic('img/hero/' + n + '.webp')); var im = el('img'); im.alt = ''; im.decoding = 'async'; im.src = 'img/hero/' + n + '.webp'; im.onerror = function () { if (b.parentNode) { b.parentNode.removeChild(b); } };
    b.appendChild(im); var t = el('span', 'cm-hero-t'); t.appendChild(el('strong', '', title)); if (sub) { t.appendChild(el('small', '', sub)); } b.appendChild(t); return b;
  }
  function miniTile(name, note, g, src, i, onTap, more) {
    var b = el('button', 'cm-tile cm-mini'); b.type = 'button'; b.style.setProperty('--c', g.c); b.style.animationDelay = Math.min(i * 0.03, 0.4) + 's';
    var ic = el('span', 'cm-ic'); ic.innerHTML = g.i; b.appendChild(ic); b.appendChild(el('strong', '', name)); if (note) { b.appendChild(el('span', 'cm-n', note)); }
    if (src) {
      var ph = el('span', 'cm-ph'), im = el('img'); im.alt = ''; im.decoding = 'async'; im.src = src;
      im.onerror = function () { b.classList.remove('pic'); if (ph.parentNode) { ph.parentNode.removeChild(ph); } };
      ph.appendChild(im); b.insertBefore(ph, b.firstChild); b.classList.add('pic');
      if (more && more.length) { live.push({ b: b, ph: ph, urls: [src].concat(more), at: 0 }); }
    }
    b.addEventListener('click', onTap); return b;
  }
  /* пустой раздел: вместо «пусто» — три шага и одна кнопка. Человеку, который здесь впервые, понятно, что делать */
  function firstSteps(name, onPost) {
    var e = el('div', 'cm-empty cm-first'); e.appendChild(el('strong', '', 'Станьте первым в разделе «' + name + '»')); e.appendChild(el('p', '', 'Здесь пока пусто. Первое объявление видят все, кто сюда заходит. Это бесплатно и занимает пару минут.'));
    var ol = el('ol', 'cm-steps'); [['Нажмите «Подать объявление»', 'Раздел уже выбран — этот.'], ['Добавьте фото и цену', 'С фото откликаются чаще. Цену можно не указывать.'], ['Ждите сообщений', 'Покупатели напишут вам в чат или позвонят в приложении.']].forEach(function (x, i) { var li = el('li'); li.appendChild(el('i', '', String(i + 1))); var t = el('span'); t.appendChild(el('b', '', x[0])); t.appendChild(el('small', '', x[1])); li.appendChild(t); ol.appendChild(li); }); e.appendChild(ol);
    if (onPost) { var b = el('button', 'pf-main cm-first-go', 'Подать объявление'); b.type = 'button'; b.addEventListener('click', onPost); e.appendChild(b); }
    return e;
  }
  function adsOn(c, u) { var pre = c.n + ' › '; return ((ads[c.g.id] || { list: [] }).list || []).filter(function (p) { return u ? p.sub === pre + u.n : String(p.sub).indexOf(pre) === 0; }).length; }
  function note(nShops, nAds, fallback) {
    var bits = []; if (nAds) { bits.push(many(nAds, 'объявление', 'объявления', 'объявлений')); } if (nShops) { bits.push(pages(nShops)); }
    return bits.length ? bits.join(' · ') : fallback;
  }
  function comRow(c, withGroup) {
    var b = el('button', 'cm-row'); b.type = 'button'; b.style.setProperty('--c', c.g.c);
    var top = el('span', 'cm-row-t'); top.appendChild(el('strong', '', c.n)); var n = count(c.g, c); if (n) { top.appendChild(el('i', '', String(n))); } b.appendChild(top);
    b.appendChild(el('span', 'cm-row-s', (withGroup ? c.g.n + ' · ' : '') + c.u.slice(0, 4).map(function (x) { return x.n; }).join(', ') + (c.u.length > 4 ? ' и ещё ' + (c.u.length - 4) : '')));
    b.addEventListener('click', function () { grp = c.g; com = c; sb = null; lvl = 2; via = false; draw(); });
    return b;
  }
  /* ---------- «В тренде»: живые сообщества по числу новых объявлений за неделю ---------- */
  function many(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function allAds() { return (all.list || []).filter(function (p) { return !!p.sub; }); }
  function active() {
    var now = Date.now(), list = allAds(), out = [];
    G.forEach(function (g) { g.s.forEach(function (c) {
      var pre = c.n + ' › ', mine = list.filter(function (p) { return p.topic === g.id && String(p.sub).indexOf(pre) === 0; });
      var week = mine.filter(function (p) { return now - new Date(p.created_at).getTime() < WEEK; }).length, sh = count(g, c);
      if (mine.length || sh) { out.push({ c: c, ads: mine.length, week: week, shops: sh, last: mine.length ? new Date(mine[0].created_at).getTime() : 0 }); }
    }); });
    return out.sort(function (a, b) { return (b.week - a.week) || (b.last - a.last) || (b.ads - a.ads) || (b.shops - a.shops); });
  }
  function hotRow(a) {
    var c = a.c, b = el('button', 'cm-row cm-hot'); b.type = 'button'; b.style.setProperty('--c', c.g.c);
    var top = el('span', 'cm-row-t'); top.appendChild(el('strong', '', c.n)); if (a.week >= HOT) { top.appendChild(el('em', 'cm-trend', 'В тренде')); } b.appendChild(top);
    var bits = [c.g.n]; if (a.week >= HOT) { bits.push(many(a.week, 'новое', 'новых', 'новых') + ' за неделю'); } else if (a.ads) { bits.push(many(a.ads, 'объявление', 'объявления', 'объявлений')); }
    if (a.shops) { bits.push(pages(a.shops)); } b.appendChild(el('span', 'cm-row-s', bits.join(' · ')));
    b.addEventListener('click', function () { grp = c.g; com = c; sb = null; lvl = 2; via = true; draw(); });
    return b;
  }
  function trend(list, chips) {
    var act = active(), fresh = allAds(), topics = [];
    act.forEach(function (a) { if (topics.indexOf(a.c.g) < 0) { topics.push(a.c.g); } });
    if (!act.length && !fresh.length) {
      var e = el('div', 'cm-empty'); e.appendChild(el('strong', '', 'Пока тихо')); e.appendChild(el('p', '', 'Здесь появятся сообщества, где есть объявления и дела. Станьте первым или загляните в каталог.'));
      var bs = el('div', 'cm-btns'); if (ONLINE && !seek) { bs.appendChild(btn('Подать объявление', function () { window.APP_ADS.open(); }, true)); } bs.appendChild(btn('Открыть каталог', function () { tab = 'cat'; picked = true; draw(); }, false)); e.appendChild(bs); list.className = 'cm-rows'; list.appendChild(e); return;
    }
    /* «В тренде» — только сами объявления: большие карточки одного размера, во всю ширину экрана. */
    if (!fresh.length) { list.className = 'cm-rows'; var e2 = el('div', 'cm-empty'); e2.appendChild(el('strong', '', 'Свежих объявлений пока нет')); e2.appendChild(el('p', '', 'Загляните в каталог: там дела и мастера по разделам.')); list.appendChild(e2); return; }
    list.className = 'cm-adgrid';
    fresh.slice(0, 30).forEach(function (p, i) { var r = adCard(p, i); if (r) { list.appendChild(r); } });
  }
  /* Карточка объявления: фото сверху, под ним название, цена, главное и место. Все карточки одной высоты. */
  function adCard(p, i, src) {
    var gr = G.filter(function (g) { return g.id === p.topic; })[0]; if (!gr) { return null; }
    var b = el('button', 'cm-adc'); b.type = 'button'; b.style.setProperty('--c', gr.c); b.style.animationDelay = Math.min(i * 0.040, 0.400) + 's';
    var pic = el('span', 'cm-adc-pic');
    if (p.url) { var im = el('img'); im.src = p.url; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; pic.appendChild(im); var cp = document.documentElement.classList.contains('web') && p.url.length < 600 ? cssPic(p.url) : ''; if (cp) { pic.style.setProperty('--pic', cp); pic.classList.add('full'); } } else { var ic = el('span', 'cm-adc-ic'); ic.innerHTML = gr.i; pic.appendChild(ic); }
    var n = (p.photo ? 1 : 0) + ((p.pics || []).length), marks = el('span', 'cm-adc-marks');
    if (!p.video && (p.facts || []).some(function (x) { return x && x[0] === '_illus'; })) { marks.appendChild(el('i', 'ill', 'иллюстрация')); }
    if (p.video) { marks.appendChild(el('i', 'vid', '▶ видео')); } if (n > 1) { marks.appendChild(el('i', '', n + ' фото')); } if (marks.firstChild) { pic.appendChild(marks); }
    pic.appendChild(el('span', 'cm-adc-tag', String(p.sub).split(' › ').pop()));
    b.appendChild(pic);
    var t = el('span', 'cm-adc-t'); t.appendChild(el('strong', '', p.title || 'Объявление'));
    var pr = window.APP_FEED.price(p); t.appendChild(el('span', 'cm-adc-price' + (pr ? '' : ' none'), pr || 'Цена по договорённости'));
    var f = (p.facts || []).filter(function (x) { return x && x[0] && x[0].charAt(0) !== '_' && x[1]; }).slice(0, 4).map(function (x) { return x[1]; }).join(' · ');
    t.appendChild(el('span', 'cm-adc-f', f || p.body || ''));
    t.appendChild(el('span', 'cm-adc-w', [window.APP_FEED.place(p), window.APP_FEED.ago(p.created_at)].filter(Boolean).join(' · ')));
    b.appendChild(t);
    b.addEventListener('click', function () { var d = (src || all).data || {}; window.APP_FEED.view(p, { people: d.people, mine: d.mine, shops: shops, list: d.list }); });
    return b;
  }
  function loadAll(force) {
    if (!ONLINE || (!force && Date.now() - all.at < 45000)) { return; }
    all.at = Date.now();
    SRV.posts().then(function (d) { if (!d) { return; } all = { at: Date.now(), list: d.list, data: d }; if (!$('comm').hidden && lvl === 0) { draw(); } }).catch(function () { all.at = 0; });
  }
  /* Новые страницы (моложе 60 дней и меньше 1000 подписчиков) приложение бесплатно ставит первыми на их полках. Список даёт сервер, файл 92. */
  var fresh = {}, freshAt = 0;
  function loadFresh() { if (!SRV || !SRV.shopsNew || Date.now() - freshAt < 600000) { return; } freshAt = Date.now(); SRV.shopsNew().then(function (l) { var f = {}; (l || []).forEach(function (id) { f[id] = 1; }); var ch = Object.keys(f).join() !== Object.keys(fresh).join(); fresh = f; if (ch && !$('comm').hidden && lvl === 2) { draw(); } }, function () { freshAt = 0; }); }
  /* доставка: кто из страниц доставит в город человека (файл 97). Спрашиваем раз в 5 минут и при смене места */
  var dlvMap = null, dlvAt = 0, dlvFor = '', dlvOn = false;
  function loadDlv() {
    var h = homePlace(), G = window.APP_GEO, pt = G && G.here ? G.here() : null, k = (h.city || '') + '|' + (h.country || '') + '|' + (pt ? pt.lat.toFixed(3) + ',' + pt.lng.toFixed(3) : '');
    if (!SRV || !SRV.deliveryTo || !ONLINE || (!h.city && !pt)) { return; } if (k === dlvFor && Date.now() - dlvAt < 300000) { return; } dlvFor = k; dlvAt = Date.now();
    var a = { city: h.city || '', country: h.country || '' }; if (pt) { a.lat = pt.lat; a.lng = pt.lng; }
    SRV.deliveryTo(a).then(function (m) { if (k !== dlvFor) { return; } var was = JSON.stringify(dlvMap); dlvMap = m; if (JSON.stringify(m) !== was && !$('comm').hidden && lvl === 2) { draw(); } }, function () { dlvAt = 0; });
  }
  function dlvOf(id) { return dlvMap && id ? dlvMap[id] : null; }
  function dlvText(d) { var DL = window.APP_DELIVERY; return 'Доставят: ' + (DL ? DL.money(d.price, d.cur) : d.price) + (Number(d.min) > 0 && DL ? ' · заказ от ' + DL.sum(d.min, d.cur) : ''); }
  function newFirst(l) { return l.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return ((fresh[b[0].id] ? 1 : 0) - (fresh[a[0].id] ? 1 : 0)) || (a[1] - b[1]); }).map(function (x) { return x[0]; }); }
  function shopRow(p) {
    var b = el('button', 'cm-shop'); b.type = 'button'; if (fresh[p.id]) { b.classList.add('fresh'); b.appendChild(el('em', 'cm-new', 'Новое место')); }
    var pic = el('span', 'cm-pic'); if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; pic.appendChild(im); } else { pic.textContent = (p.name || 'Д').charAt(0).toUpperCase(); } b.appendChild(pic);
    var t = el('span', 'cm-shop-t'); t.appendChild(el('strong', '', p.name));
    t.appendChild(el('span', '', [window.APP_BIZ ? window.APP_BIZ.kindName(p.kind) : '', p.city, p.area].filter(Boolean).join(' · ')));
    var far = window.APP_GEO ? window.APP_GEO.far(p) : ''; if (far) { t.appendChild(el('span', 'cm-far', far)); }
    var dv = dlvOf(p.id); if (dv) { t.appendChild(el('span', 'cm-dlv', dlvText(dv))); }
    var it = (p.items || []).slice(0, 2).map(function (x) { return x.t + (x.p ? ' ' + (window.APP_BIZ && window.APP_BIZ.price ? window.APP_BIZ.price(x) : 'от ' + x.p) : ''); }).join(' · '); if (it) { t.appendChild(el('span', 'cm-shop-i', it)); }
    b.appendChild(t);
    b.addEventListener('click', function () { away = true; $('comm').hidden = true; window.APP_BIZ.view(p); });
    return b;
  }
  function btn(text, fn, main) { var b = el('button', main ? 'pf-main' : 'pf-ghost', text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  /* «Подать объявление» — тот же мастер, что и раньше открывался из меню */
  $('cmPost').addEventListener('click', function () { if (window.APP_FEED) { window.APP_FEED.go('post'); } });
  /* ---------- поиск по лупе: строка и темы-«матрёшка» ----------
     Раздел → подраздел → полка. У каждого уровня место для галочки и число вложенных, чтобы было видно, что внутри ещё есть.
     Галочка на разделе отмечает всё внутри; отмечена часть — чёрточка и «выбрано 3 из 12». */
  var finding = false, treeOpen = false, picks = {}, openG = {}, openC = {};
  function leafKey(g, c, u) { return g.id + '|' + c.n + '|' + u.n; }
  function leaves(g, c) { var out = []; (c ? [c] : g.s).forEach(function (cc) { cc.u.forEach(function (u) { out.push(leafKey(g, cc, u)); }); }); return out; }
  function state(keys) { var n = keys.filter(function (k) { return picks[k]; }).length; return { n: n, all: keys.length, v: n === 0 ? 'off' : (n === keys.length ? 'on' : 'part') }; }
  function setKeys(keys, on) { keys.forEach(function (k) { if (on) { picks[k] = 1; } else { delete picks[k]; } }); }
  function pickCount() { return Object.keys(picks).length; }
  function polok(n) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'полка' : (a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'полки' : 'полок')); }
  function treeRow(cls, label, st, cnt, opened, onCheck, onOpen) {
    var r = el('div', 'cm-tr ' + cls + (st.v !== 'off' ? ' ' + st.v : ''));
    var ck = el('button', 'cm-ck ' + st.v); ck.type = 'button'; ck.setAttribute('role', 'checkbox'); ck.setAttribute('aria-checked', st.v === 'on' ? 'true' : (st.v === 'part' ? 'mixed' : 'false')); ck.setAttribute('aria-label', label); ck.addEventListener('click', onCheck); r.appendChild(ck);
    var nm = el('button', 'cm-tr-n'); nm.type = 'button'; nm.appendChild(el('span', '', label));
    if (st.v === 'part') { nm.appendChild(el('em', '', 'выбрано ' + st.n + ' из ' + st.all)); }
    nm.addEventListener('click', onOpen || onCheck); r.appendChild(nm);
    if (onOpen) { var ar = el('button', 'cm-tr-go' + (opened ? ' open' : '')); ar.type = 'button'; ar.setAttribute('aria-expanded', opened ? 'true' : 'false'); ar.setAttribute('aria-label', (opened ? 'Свернуть: ' : 'Раскрыть: ') + label); ar.appendChild(el('i', '', String(cnt))); ar.appendChild(el('b', '', '›')); ar.addEventListener('click', onOpen); r.appendChild(ar); }
    return r;
  }
  function treeDraw() {
    var host = $('cmTree'), n = pickCount(); host.textContent = ''; host.hidden = !treeOpen; $('cmTopicsBtn').classList.toggle('open', treeOpen); $('cmTopicsBtn').setAttribute('aria-expanded', treeOpen ? 'true' : 'false');
    $('cmTopicsT').textContent = n ? 'Темы: выбрано ' + polok(n) : 'Выберите по теме';
    /* выбранное — метками с крестиком: целый раздел, целый подраздел или отдельные полки */
    var pk = $('cmPicked'); pk.textContent = ''; pk.hidden = !n;
    if (n) {
      var chips = [];
      G.forEach(function (g) { var sg = state(leaves(g)); if (sg.v === 'on') { chips.push([g.n, leaves(g)]); return; } if (sg.v === 'off') { return; }
        g.s.forEach(function (c) { var sc = state(leaves(g, c)); if (sc.v === 'on') { chips.push([c.n, leaves(g, c)]); } else if (sc.v === 'part') { c.u.forEach(function (u) { if (picks[leafKey(g, c, u)]) { chips.push([u.n, [leafKey(g, c, u)]]); } }); } }); });
      chips.slice(0, 8).forEach(function (x) { var b = el('button', 'cm-pick', x[0]); b.type = 'button'; b.appendChild(el('i', '', '×')); b.setAttribute('aria-label', 'Убрать: ' + x[0]); b.addEventListener('click', function () { setKeys(x[1], false); treeDraw(); draw(); }); pk.appendChild(b); });
      if (chips.length > 8) { pk.appendChild(el('span', 'cm-pick-more', 'и ещё ' + (chips.length - 8))); }
      var cl = el('button', 'cm-pick clear', 'Снять все'); cl.type = 'button'; cl.id = 'cmPickClear'; cl.addEventListener('click', function () { picks = {}; treeDraw(); draw(); }); pk.appendChild(cl);
    }
    if (!treeOpen) { return; }
    var again = function () { treeDraw(); draw(); };
    G.forEach(function (g) {
      var kg = leaves(g), sg = state(kg), og = !!openG[g.id];
      var rg = treeRow('g', g.n, sg, g.s.length, og, function () { setKeys(kg, sg.v !== 'on'); again(); }, function () { openG[g.id] = !og; treeDraw(); }); rg.setAttribute('data-g', g.id); host.appendChild(rg);
      if (!og) { return; }
      g.s.forEach(function (c) {
        var kc = leaves(g, c), sc = state(kc), ck = g.id + '|' + c.n, oc = !!openC[ck];
        var rc = treeRow('c', c.n, sc, c.u.length, oc, function () { setKeys(kc, sc.v !== 'on'); again(); }, function () { openC[ck] = !oc; treeDraw(); }); rc.setAttribute('data-c', c.n); host.appendChild(rc);
        if (!oc) { return; }
        c.u.forEach(function (u) { var k = leafKey(g, c, u), su = state([k]); var ru = treeRow('u', u.n, su, 0, false, function () { setKeys([k], !picks[k]); again(); }, null); ru.setAttribute('data-u', u.n); host.appendChild(ru); });
      });
    });
  }
  function adPicked(p) { var i = String(p.sub).indexOf(' › '); return i > 0 && !!picks[p.topic + '|' + String(p.sub).slice(0, i) + '|' + String(p.sub).slice(i + 3)]; }
  function findDraw(list, q) {
    var n = pickCount(), has = q.length > 1;
    if (!has && !n) { list.className = 'cm-rows'; list.appendChild(el('p', 'cm-none cm-find-tip', 'Напишите, что ищете, или отметьте темы — объявления появятся здесь.')); return; }
    var rows = el('div', 'cm-rows'), grid = el('div', 'cm-adgrid');
    if (has) {
      var hit = []; G.forEach(function (g) { g.s.forEach(function (c) { if ((g.n + ' ' + c.n + ' ' + c.u.map(function (x) { return x.n; }).join(' ')).toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0) { hit.push(c); } }); });
      /* «кеды», «кастрюля», «шаурма»: такого слова нет в названиях, но DaiFu знает, где это лежит */
      if (window.APP_FIND) { window.APP_FIND.list(q, 4).reverse().forEach(function (p) { if (hit.indexOf(p.c) < 0) { hit.unshift(p.c); } }); }
      if (n) { hit = hit.filter(function (c) { return state(leaves(c.g, c)).v !== 'off'; }); }
      hit.forEach(function (c) { rows.appendChild(comRow(c, true)); });
    }
    /* сами объявления: в отмеченных темах и со словом из строки поиска */
    var ads = allAds().filter(function (p) { return (!n || adPicked(p)) && (!has || ((p.title || '') + ' ' + (p.body || '') + ' ' + p.sub + ' ' + (p.facts || []).map(function (x) { return x && x[1]; }).join(' ')).toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0); });
    if (n || ads.length) { ads.slice(0, 40).forEach(function (p, i) { var r = adCard(p, i); if (r) { grid.appendChild(r); } }); }
    if (!rows.firstChild && !grid.firstChild) { list.className = 'cm-rows'; list.appendChild(el('p', 'cm-none', n && !has ? 'В отмеченных темах объявлений пока нет. Отметьте другие темы или загляните в каталог.' : 'Ничего не нашлось. Попробуйте другое слово или скажите DaiFu, что вам нужно.')); return; }
    list.className = 'cm-found'; if (rows.firstChild) { list.appendChild(rows); } if (grid.firstChild) { list.appendChild(grid); }
  }
  function setFind(on) {
    finding = !!on; $('cmSearch').classList.toggle('on', finding); $('cmSearch').setAttribute('aria-expanded', finding ? 'true' : 'false'); $('cmSearch').setAttribute('aria-label', finding ? 'Закрыть поиск' : 'Поиск');
    if (!finding) { $('cmFind').value = ''; picks = {}; treeOpen = false; openG = {}; openC = {}; }
    treeDraw(); draw(); if (finding) { window.setTimeout(function () { try { $('cmFind').focus(); } catch (e) { /* поле ещё не на экране */ } }, 60); }
  }
  var jobTab = 'vac', jobFind = false, jobSph = '', jobScope = 'city', jobFit = false, jobSch = '', jobPay = false;
  try { jobScope = window.localStorage.getItem('jobs.scope') || 'city'; } catch (e0) { jobScope = 'city'; }
  /* Охват поиска работы. Место человека — то, что он указал в своём объявлении, иначе город его страницы. По сети (IP) место не определяется. */
  var SCOPES = [['city', 'Мой город'], ['region', 'Междугородный'], ['country', 'Межрегиональный'], ['world', 'Международный']];
  function jsonOf(k) { try { return JSON.parse(window.localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function homePlace() {
    var a = jsonOf('ads.place'); if (a && a.city) { return a; }
    var city = (jsonOf('me.profile') || {}).city || '', f = window.APP_PLACE && city ? window.APP_PLACE.find(city) : null;
    return f || { country: city && window.APP_REGION ? window.APP_REGION.name() : '', region: '', city: city };
  }
  function adPlace(p) {
    var hid = function (k) { return ((p.facts || []).filter(function (x) { return x && x[0] === k; })[0] || [])[1] || ''; }, f = window.APP_PLACE && p.city ? window.APP_PLACE.find(p.city) : null;
    return { country: hid('_country') || (f ? f.country : (window.APP_REGION ? window.APP_REGION.name() : '')), region: hid('_region') || (f ? f.region : ''), city: p.city || '' };
  }
  function same(a, b) { return !!a && !!b && String(a).toLowerCase().replace(/ё/g, 'е').trim() === String(b).toLowerCase().replace(/ё/g, 'е').trim(); }
  function inScope(p, h) {
    if (jobScope === 'world' || !h.city) { return true; } var w = adPlace(p);
    if (jobScope === 'country') { return same(w.country, h.country); }
    if (jobScope === 'region') { return same(w.country, h.country) && (h.region ? same(w.region, h.region) : same(w.city, h.city)); }
    return same(w.city, h.city) && (!w.country || !h.country || same(w.country, h.country));
  }
  function scopeBar(list, h, n) {
    var box = el('div', 'cm-scope'), r = el('div', 'cm-scope-r'); box.id = 'cmScope'; r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'Где искать');
    SCOPES.forEach(function (x) { var b = el('button', 'cm-scope-b' + (jobScope === x[0] ? ' on' : ''), x[1]); b.type = 'button'; b.setAttribute('data-scope', x[0]); b.setAttribute('aria-pressed', jobScope === x[0] ? 'true' : 'false'); b.addEventListener('click', function () { jobScope = x[0]; try { window.localStorage.setItem('jobs.scope', jobScope); } catch (e) { /* память занята */ } draw(); }); r.appendChild(b); });
    box.appendChild(r);
    var note = el('p', 'cm-scope-n'), put = function (t, bold) { note.appendChild(document.createTextNode(t)); if (bold) { note.appendChild(el('b', '', bold)); } };
    if (!h.city) { put('Укажите город на своей странице — и поиск начнётся с него. Пока показаны все страны.'); }
    else if (jobScope === 'city') { put('Только ваш город: ', h.city); }
    else if (jobScope === 'region') { put('Все города вашего региона: ', h.region || h.city); }
    else if (jobScope === 'country') { put('Все регионы вашей страны: ', h.country); }
    else { put('Все страны'); }
    put(' · найдено: ' + n); box.appendChild(note); list.appendChild(box);
  }
  function jobCard(p, m) {
    var fact = function (k) { var f = (p.facts || []).filter(function (x) { return x && x[0] === k && x[1]; })[0]; return f ? String(f[1]) : ''; };
    var cv = String(p.sub).indexOf('Ищу работу') === 0, profs = (fact('Профессии') || fact('Должность')).split(', ').filter(Boolean);
    var b = el('button', 'cm-job'); b.type = 'button';
    var h = el('span', 'cm-job-h'); h.appendChild(el('strong', '', profs.length ? profs[0] : (p.title || 'Объявление'))); var pr = window.APP_FEED.price(p); h.appendChild(el('em', pr ? '' : 'none', pr || 'Зарплата по договорённости')); b.appendChild(h);
    /* подбор по своей анкете: честный счёт и то, что не совпало */
    if (m && m.of > 0) { var mb = el('span', 'cm-job-m' + (m.fit ? ' fit' : (m.prof ? '' : ' off'))); mb.appendChild(el('b', '', (m.fit ? 'Подходит · ' : '') + 'совпало ' + m.n + ' из ' + m.of)); if (m.no.length) { mb.appendChild(el('i', '', 'Не совпало: ' + m.no.join(', '))); } b.appendChild(mb); }
    if (profs.length > 1) { var more = el('span', 'cm-job-p'); profs.slice(1, 4).forEach(function (n) { more.appendChild(el('i', '', n)); }); if (profs.length > 4) { more.appendChild(el('i', 'n', '+' + (profs.length - 4))); } b.appendChild(more); }
    var bits = [cv ? fact('Возраст') : '', fact('Опыт'), fact('Образование'), fact('График')].filter(Boolean).join(' · '); if (bits) { b.appendChild(el('span', 'cm-job-f', bits)); }
    var lg = fact('Языки'); if (lg) { b.appendChild(el('span', 'cm-job-f', lg.split(', ').map(function (x) { return x.split(': ')[0]; }).join(', '))); }
    var mv = fact('Переезд'); if (mv) { b.appendChild(el('span', 'cm-job-f mv', (cv ? 'Готов работать: ' : 'Примут: ') + mv.toLowerCase())); }
    var wp = adPlace(p); b.appendChild(el('span', 'cm-job-w', [[wp.country, wp.region, wp.city].filter(Boolean).join(' › '), window.APP_FEED.ago(p.created_at)].filter(Boolean).join(' · ')));
    b.addEventListener('click', function () { var d = (ads.jobs && ads.jobs.data) || {}; window.APP_FEED.view(p, { people: d.people, mine: d.mine, shops: shops, list: d.list }); });
    return b;
  }
  /* «Работа»: сверху «Вакансии» и «Резюме», под ними плитки сфер — по ним проще и подать, и найти; ниже все объявления вкладки.
     Плитка открывает одну сферу: её объявления и плюс, который сразу предлагает профессии этой сферы. */
  function jobsDraw(list) {
    var jc = grp.s.filter(function (c) { return c.n === (jobTab === 'cv' ? 'Ищу работу' : 'Ищу сотрудников'); })[0], ju = jobSph ? jc.u.filter(function (u) { return u.n === jobSph; })[0] : null;
    if (jobSph && !ju) { jobSph = ''; }
    if (webOn()) { jobFind = true; }   /* на ноутбуке фильтры видны всегда, ищет строка сверху */
    head(jobSph, jobSph ? (jobTab === 'cv' ? 'Резюме' : 'Вакансии') : '', !!jobSph); loadAds('jobs');
    Array.prototype.forEach.call($('cmJobTabs').children, function (b) { var on = b.getAttribute('data-job') === jobTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('cmJobFind').classList.toggle('on', jobFind); $('cmJobFind').setAttribute('aria-expanded', jobFind ? 'true' : 'false');
    var pre = jc.n + ' › ', home = homePlace(), every = ((ads.jobs || {}).list || []).filter(function (p) { return jobSph ? p.sub === pre + jobSph : String(p.sub).indexOf(pre) === 0; }), all = every.filter(function (p) { return inScope(p, home); });
    var q = jobFind && !jobSph ? $('cmJobQ').value.trim().toLowerCase().replace(/ё/g, 'е') : '', J = window.APP_JOBS, names = q.length > 1 && J ? J.find(q, 12).map(function (n) { return n.toLowerCase().replace(/ё/g, 'е'); }) : [];
    var rows = q.length > 1 ? all.filter(function (p) { var t = ((p.title || '') + ' ' + (p.facts || []).map(function (x) { return x && x[1]; }).join(' ')).toLowerCase().replace(/ё/g, 'е'); return t.indexOf(q) >= 0 || names.some(function (n) { return t.indexOf(n) >= 0; }); }) : all;
    list.className = 'cm-rows';
    if (jobSph) { var jh = heroBox(grp, null, jobSph, jobSph, jobTab === 'cv' ? 'Резюме: люди ищут работу' : 'Вакансии: работодатели ищут людей'); if (jh) { list.appendChild(jh); } }
    if (jobSph && ONLINE && !seek) { var top = el('div', 'cm-acts'); top.appendChild(btn(jobTab === 'cv' ? 'Подать резюме' : 'Подать вакансию', function () { window.APP_ADS.open({ topic: 'jobs', comm: jc.n, sub: jobSph }); }, true)); list.appendChild(top); }
    /* основа подбора: своя последняя анкета с другой стороны — резюме для вакансий, вакансия для резюме */
    var J2 = window.APP_JOBS, mineIds = ((ads.jobs || {}).data || {}).mine || [], other = jobTab === 'cv' ? 'Ищу сотрудников › ' : 'Ищу работу › ';
    var base = J2 && J2.match ? ((ads.jobs || {}).list || []).filter(function (p) { return mineIds.indexOf(p.id) >= 0 && String(p.sub).indexOf(other) === 0; })[0] : null, score = {};
    if (base) { rows.forEach(function (p) { score[p.id] = jobTab === 'cv' ? J2.match(p, base, adPlace(p), adPlace(base)) : J2.match(base, p, adPlace(base), adPlace(p)); }); }
    var factOf = function (p, k) { var f = (p.facts || []).filter(function (x) { return x && x[0] === k && x[1]; })[0]; return f ? String(f[1]) : ''; };
    if (!base) { jobFit = false; }
    rows = rows.filter(function (p) { return (!jobFit || (score[p.id] && score[p.id].fit)) && (!jobSch || factOf(p, 'График').split(', ').indexOf(jobSch) >= 0) && (!jobPay || typeof p.price === 'number'); });
    if (base) { rows = rows.map(function (p, i) { return [p, i]; }).sort(function (a, b) { var x = score[a[0].id], y = score[b[0].id]; return ((y.fit ? 1 : 0) - (x.fit ? 1 : 0)) || ((y.prof ? 1 : 0) - (x.prof ? 1 : 0)) || (y.n - x.n) || (a[1] - b[1]); }).map(function (x) { return x[0]; }); }
    scopeBar(list, home, rows.length);
    if (jobFind) {
      var fb = el('div', 'cm-brands'), tog = function (label, on, fn, id) { var c = el('button', 'cm-brand' + (on ? ' on' : ''), label); c.type = 'button'; if (id) { c.id = id; } c.setAttribute('aria-pressed', on ? 'true' : 'false'); c.addEventListener('click', fn); fb.appendChild(c); }; fb.id = 'cmJobF';
      if (base) { tog('Только подходящие', jobFit, function () { jobFit = !jobFit; draw(); }, 'cmJobFit'); }
      tog('Зарплата указана', jobPay, function () { jobPay = !jobPay; draw(); }, 'cmJobPay');
      ['Полный день', 'Неполный день', 'Сменный', 'Вахта', 'Разовая работа'].forEach(function (g) { tog(g, jobSch === g, function () { jobSch = jobSch === g ? '' : g; draw(); }); });
      list.appendChild(fb);
    }
    var tip = el('p', 'cm-job-tip'); tip.id = 'cmJobTip';
    if (base) { var bn = factOf(base, 'Профессии') || factOf(base, 'Должность'); tip.textContent = (jobTab === 'cv' ? 'Подбор по вашей вакансии: ' : 'Подбор по вашему резюме: ') + bn.split(', ').slice(0, 2).join(', ') + '. Подходящие — сверху.'; list.appendChild(tip); }
    else if (ONLINE && !seek && all.length) { tip.textContent = jobTab === 'cv' ? 'Подайте вакансию — и приложение покажет, какие резюме вам подходят.' : 'Заполните резюме — и приложение покажет, какие вакансии вам подходят.'; list.appendChild(tip); }
    var filt = jobFit || jobSch || jobPay;
    if (!jobSph && q.length < 2 && !filt) {
      /* подходящие — над плитками, чтобы за ними не листать вниз */
      var best = base ? rows.filter(function (p) { return score[p.id] && score[p.id].fit; }).slice(0, 3) : [];
      if (best.length) { var bh = el('h3', 'cm-sec', 'Подходят вам'); bh.id = 'cmJobBest'; list.appendChild(bh); var bb = el('div', 'cm-jobs best'); best.forEach(function (p) { bb.appendChild(jobCard(p, score[p.id])); }); list.appendChild(bb); }
      var grid = el('div', 'cm-grid cm-subs'), inSph = function (u) { return all.filter(function (p) { return p.sub === pre + u.n; }).length; };
      jc.u.forEach(function (u, i) { grid.appendChild(miniTile(u.n, note(0, inSph(u), ''), grp, subSrc(jc, i + 1), i, function () { jobSph = u.n; draw(); $('cmBody').scrollTop = 0; }, lightOf(grp, null, u.n))); });
      list.appendChild(grid);
      if (rows.length) { list.appendChild(el('h3', 'cm-sec', jobTab === 'cv' ? 'Все резюме' : 'Все вакансии')); }
    }
    var box = el('div', 'cm-jobs'); rows.forEach(function (p) { box.appendChild(jobCard(p, score[p.id])); }); if (rows.length) { list.appendChild(box); }
    if (!rows.length && (jobSph || q.length > 1 || filt || !all.length)) {
      var e = el('div', 'cm-empty');
      if (q.length > 1) { e.appendChild(el('strong', '', 'Ничего не нашлось')); e.appendChild(el('p', '', 'Попробуйте другую профессию или первые буквы покороче.')); }
      else if (filt && all.length) { e.appendChild(el('strong', '', 'По этим условиям ничего нет')); e.appendChild(el('p', '', 'Снимите одно из условий или расширьте охват поиска.')); }
      else if (every.length && jobScope !== 'world') { e.appendChild(el('strong', '', 'В этом охвате пусто')); e.appendChild(el('p', '', 'Расширьте поиск: «Междугородный», «Межрегиональный» или «Международный». В других местах объявлений: ' + every.length + '.')); }
      else if (jobSph) { e.appendChild(el('strong', '', 'Здесь пока пусто')); e.appendChild(el('p', '', seek ? 'В сфере «' + jobSph + '» пока нет объявлений. Загляните позже или посмотрите соседние сферы.' : 'Станьте первым в сфере «' + jobSph + '»: первое объявление видят все, кто сюда заходит.')); }
      else { e.appendChild(el('strong', '', jobTab === 'cv' ? 'Резюме пока нет' : 'Вакансий пока нет')); e.appendChild(el('p', '', seek ? 'Загляните позже: новые объявления появляются каждый день.' : (jobTab === 'cv' ? 'Ищете работу? Нажмите плюс и заполните анкету: это две минуты, отвечать касанием.' : 'Ищете сотрудника? Нажмите плюс и опишите, кто вам нужен.'))); }
      list.appendChild(e);
    }
  }
  function draw() {
    var list = $('cmList'), chips = $('cmChips'); list.textContent = ''; list.className = ''; chips.hidden = true; chips.textContent = '';
    if (lvl === 0) {
      var q = $('cmFind').value.trim().toLowerCase().replace(/ё/g, 'е');
      head(seek ? 'Поиск' : 'Объявления', seek ? 'Товары и услуги города. Напишите, что ищете, или выберите раздел.' : 'Всё, что есть в городе, по полкам. Выберите, куда подать объявление.', false);
      if (finding) { Array.prototype.forEach.call($('cmTabs').children, function (b) { b.classList.remove('on'); b.setAttribute('aria-selected', 'false'); }); findDraw(list, q); return; }
      /* Пока человек сам не выбрал вкладку: «В тренде», если есть живое, иначе каталог — пустоту первым экраном не показываем. */
      /* первым всегда открывается «Каталог» (решение MMEKO 02.01): новичку понятнее разделы с картинками, чем поток объявлений */
      if (!picked) { tab = 'cat'; }
      Array.prototype.forEach.call($('cmTabs').children, function (b) { var on = !finding && b.getAttribute('data-tab') === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      if (tab === 'trend') { trend(list, chips); return; }
      list.className = 'cm-grid'; live = []; G.forEach(function (g, i) { list.appendChild(tile(g, i)); });
      return;
    }
    $('comm').classList.remove('shelfweb');
    /* «Работа» — один экран: «Вакансии» и «Резюме»; полки по сферам человек не листает */
    if (grp && grp.id === 'jobs' && lvl > 0) { if (lvl === 2 && com) { jobTab = com.n === 'Ищу работу' ? 'cv' : 'vac'; jobSph = sb ? sb.n : ''; } lvl = 1; com = sb = null; via = false; jobsDraw(list); return; }
    if (webOn()) { webShelf(list); return; }
    if (lvl === 1) {
      head(grp.n, 'Выберите сообщество', true); list.className = 'cm-grid';
      /* еда: подбор заведения по числу гостей, событию и удобствам */
      if (grp.id === 'food' && window.APP_VENUE && window.APP_VENUE.find) { var vb = el('button', 'cm-venue'); vb.type = 'button'; vb.id = 'cmVenue'; var vt = el('span', ''); vt.appendChild(el('b', '', 'Подобрать заведение')); vt.appendChild(el('span', '', 'Свадьба, юбилей, поминки, выездной банкет — по числу гостей и удобствам')); vb.appendChild(el('i', '', '🎉')); vb.appendChild(vt); vb.appendChild(el('em', '', '›')); vb.addEventListener('click', function () { window.APP_VENUE.find(); }); list.appendChild(vb); }
      grp.s.forEach(function (c, i) {
        var p = subPics(c), cover = p.have.indexOf(0) >= 0, k = cover ? 0 : (p.have.length ? p.have[Math.floor(Math.random() * p.have.length)] : 0);   /* у сообщества своя общая картинка (номер 0), иначе случайная из его полок */
        list.appendChild(miniTile(c.n, note(count(grp, c), adsOn(c), c.u.length + ' ' + (c.u.length === 1 ? 'полка' : (c.u.length < 5 ? 'полки' : 'полок'))), grp, (k || cover) ? subSrc(c, k) : '', i, function () { com = c; sb = null; lvl = 2; via = false; draw(); }, (k || cover) ? lightOf(grp, c) : []));
      });
      loadAds(grp.id);
      return;
    }
    head(sb ? sb.n : com.n, sb ? grp.n + ' › ' + com.n : grp.n, true);
    loadAds(grp.id);
    /* Внутри сообщества сначала его полки плитками; полка открывается касанием, «назад» возвращает к плиткам. */
    if (!sb && com.u.length) {
      var hb = heroBox(grp, com, '', com.n, com.u.length + ' ' + (com.u.length === 1 ? 'полка' : (com.u.length < 5 ? 'полки' : 'полок')) + ' · выберите нужную'); if (hb) { list.appendChild(hb); }
      var grid = el('div', 'cm-grid cm-subs');
      com.u.forEach(function (u, i) { grid.appendChild(miniTile(u.n, note(count(grp, com, u), adsOn(com, u), ''), grp, subSrc(com, i + 1), i, function () { sb = u; fromTiles = true; draw(); $('cmBody').scrollTop = 0; })); });
      list.appendChild(grid);
      list.appendChild(el('h3', 'cm-sec', 'Всё в сообществе «' + com.n + '»'));
    }
    loadFresh(); var kinds = sb ? sb.kinds : com.kinds, found = newFirst(shops.filter(function (s) { return onShelf(s, grp, com, sb); }));
    list.className = 'cm-rows';
    /* Подать объявление и добавить своё дело можно только в последнем подразделе: так каждое объявление встаёт на свою полку.
       Кнопки стоят сверху, над списком. В сообществе с полками кнопок нет — сначала выбирают полку. */
    var leaf = !!sb || !com.u.length;
    if (leaf && ONLINE && !seek) {
      var top = el('div', 'cm-acts');
      top.appendChild(btn('Подать объявление', function () { window.APP_ADS.open({ topic: grp.id, comm: com.n, sub: sb ? sb.n : '' }); }, true));
      if (kinds.length) { top.appendChild(btn('Добавить своё дело', function () { away = true; $('comm').hidden = true; window.APP_BIZ.start(); }, false)); }
      list.appendChild(top);
    }
    var G0 = window.APP_GEO, pts = found.filter(function (p) { return typeof p.lat === 'number'; }).length;
    if (found.length > 1 && pts && G0) {
      var nb = el('button', 'cm-near' + (G0.here() ? ' on' : ''), G0.here() ? 'Сначала ближние к вам' : 'Показать, кто ближе ко мне'); nb.type = 'button';
      nb.addEventListener('click', function () { if (G0.here()) { return; } nb.textContent = 'Определяю место…'; G0.ask().then(draw, function (e) { nb.textContent = e && e.code === 1 ? 'Вы не разрешили определять место' : 'Не получилось определить место'; }); });
      list.appendChild(nb);
    }
    if (G0 && G0.here()) { found = found.slice().sort(function (a, b) { var x = G0.km(a), y = G0.km(b); return (x === null ? 1e9 : x) - (y === null ? 1e9 : y); }); }
    /* объявления людей на этой полке */
    var shelf = com.n + ' › ', mineAds = (ads[grp.id] || { list: [] }).list.filter(function (p) { return sb ? p.sub === shelf + sb.n : String(p.sub).indexOf(shelf) === 0; });
    /* «Доставят ко мне»: кнопка есть, только когда на полке кто-то доставляет в город человека */
    loadDlv(); var nDlv = found.filter(function (p) { return dlvOf(p.id); }).length + mineAds.filter(function (p) { return dlvOf(p.shop); }).length; if (!nDlv) { dlvOn = false; }
    if (nDlv) { var db0 = el('button', 'cm-near cm-dlvb' + (dlvOn ? ' on' : ''), dlvOn ? 'Только с доставкой ко мне · ' + nDlv : 'Доставят ко мне · ' + nDlv); db0.type = 'button'; db0.id = 'cmDlv'; db0.setAttribute('aria-pressed', dlvOn ? 'true' : 'false'); db0.addEventListener('click', function () { dlvOn = !dlvOn; draw(); }); list.appendChild(db0); }
    if (dlvOn) { found = found.filter(function (p) { return dlvOf(p.id); }); mineAds = mineAds.filter(function (p) { return dlvOf(p.shop); }); }
    found.forEach(function (p) { list.appendChild(shopRow(p)); });
    var LGS = window.APP_LOGIST;
    var lgMode = LGS ? LGS.mode(com.n) : '';
    if (lgMode && !(sb && /Экспедиторы/.test(sb.n))) {
      /* логистика: отбор по стороне, маршруту и «только собственники»; список под ним обновляется без перерисовки страницы */
      var lgBox = el('div', 'lg-list'), lgAll = mineAds, lgFill = function () { lgBox.textContent = ''; var l = LGS.filter(lgAll, lgMode); l.forEach(function (p) { lgBox.appendChild(adRow(p)); }); if (!l.length && lgAll.length) { lgBox.appendChild(el('p', 'lg-none', 'По этим условиям ничего нет. Уберите одно из условий.')); } };
      if (lgAll.length || LGS.active(lgMode)) { list.appendChild(LGS.bar(lgFill, lgMode)); } list.appendChild(lgBox); lgFill();
    } else {
      /* Отбор на полке одним касанием: марка, затем её модели; у транспорта ещё «Обмен» и «Рассрочка или кредит».
         Марку берём из ответа «Марка», а у старых объявлений — из названия. */
      var SW = window.APP_SHELFWORDS, fact = function (p, k) { var f = (p.facts || []).filter(function (x) { return x && x[0] === k && x[1]; })[0]; return f ? String(f[1]) : ''; };
      /* запчасть ищут по машине: на таких полках отбор идёт по «Для марки» и «Для модели» */
      var forCar = mineAds.some(function (p) { return fact(p, 'Для марки') || fact(p, 'Для автомобиля') || (serv && fact(p, 'Автомобиль')); }), BK = forCar ? 'Для марки' : 'Марка', MKY = forCar ? 'Для модели' : 'Модель';
      var bOf = function (p) { var v = fact(p, BK); if (!v && forCar && SW) { v = SW.brandName(fact(p, 'Для автомобиля') || fact(p, 'Автомобиль')); }   /* прежние объявления: «Для автомобиля: Toyota Camry 2015» */
        return SW ? (SW.brandExact(v) || v || (forCar && fact(p, 'Марка') ? '' : SW.brandName(p.title || ''))) : v; };
      /* у автотоваров ещё два ряда: вид товара и главный размер (радиус, вязкость, ёмкость) */
      var serv = grp.id === 'auto' && com.n === 'Автосервис', KK = serv ? 'Услуга' : 'Вид';
      var goods = grp.id === 'auto' && com.n === 'Запчасти и шины', XK = serv ? ['Марки', 'Машина'].filter(function (k) { return mineAds.some(function (p) { return fact(p, k); }); })[0] || '' : goods ? ['Радиус', 'Вязкость', 'Ёмкость'].filter(function (k) { return mineAds.some(function (p) { return fact(p, k); }); })[0] || '' : '';
      var swapOf = function (p) { var v = fact(p, 'Обмен'); return (!!v && v !== 'Без обмена') || fact(p, 'Торг') === 'Обмен возможен'; }, loanOf = function (p) { var v = fact(p, 'Кредит'); return !!v && v !== 'Только полная оплата'; };
      var tally = function (rows, of) { var c = {}, n = []; rows.forEach(function (p) { var b = of(p); if (b) { if (!c[b]) { c[b] = 0; n.push(b); } c[b] += 1; } }); n.sort(function (x, y) { return c[y] - c[x] || (x < y ? -1 : 1); }); return { c: c, n: n }; };
      var bkey = grp.id + '|' + com.n + '|' + (sb ? sb.n : ''); if (bkey !== brandKey) { brandKey = bkey; brandOn = ''; modelOn = ''; swapOn = false; loanOn = false; kindOn = ''; sizeOn = ''; roleOn = ''; }
      var B = tally(mineAds, bOf), nSwap = mineAds.filter(swapOf).length, nLoan = mineAds.filter(loanOf).length;
      if (brandOn && !B.c[brandOn]) { brandOn = ''; modelOn = ''; } if (!nSwap) { swapOn = false; } if (!nLoan) { loanOn = false; }
      var adBox = el('div', 'cm-adlist'), fbox = el('div', 'cm-filters'); fbox.id = 'cmFilters';
      var pass = function (p) { return (!brandOn || bOf(p) === brandOn) && (!modelOn || fact(p, MKY) === modelOn) && (!kindOn || fact(p, KK) === kindOn) && (!roleOn || fact(p, 'Я') === roleOn) && (!sizeOn || fact(p, XK) === sizeOn) && (!swapOn || swapOf(p)) && (!loanOn || loanOf(p)); };
      var chip = function (host, label, on, n, fn, cls) { var c = el('button', 'cm-brand' + (on ? ' on' : '') + (cls ? ' ' + cls : '')); c.type = 'button'; c.setAttribute('aria-pressed', on ? 'true' : 'false'); c.appendChild(document.createTextNode(label)); if (n) { c.appendChild(el('i', '', String(n))); } c.addEventListener('click', fn); host.appendChild(c); };
      var fill = function () {
        fbox.textContent = ''; adBox.textContent = '';
        if (nSwap || nLoan) { var tg = el('div', 'cm-brands'); tg.id = 'cmDeal'; if (nSwap) { chip(tg, 'Обмен', swapOn, nSwap, function () { swapOn = !swapOn; fill(); }, 'deal'); } if (nLoan) { chip(tg, 'Рассрочка или кредит', loanOn, nLoan, function () { loanOn = !loanOn; fill(); }, 'deal'); } fbox.appendChild(tg); }
        var row = function (id, key, cur, all, set) { var T = tally(mineAds, function (p) { return fact(p, key); }); if (cur && !T.c[cur]) { set(''); cur = ''; } if (T.n.length < 2) { if (cur) { set(''); } return; } var r = el('div', 'cm-brands'); r.id = id; r.setAttribute('aria-label', key); chip(r, all, !cur, 0, function () { set(''); fill(); }); T.n.slice(0, 14).forEach(function (n) { chip(r, n, cur === n, T.c[n], function () { set(n); fill(); }); }); fbox.appendChild(r); };
        if (serv) { row('cmRoles', 'Я', roleOn, 'Мастера и заявки', function (v) { roleOn = v; }); }
        if (goods || serv) { row('cmKinds', KK, kindOn, serv ? 'Все услуги' : 'Все виды', function (v) { kindOn = v; }); if (XK) { row('cmSizes', XK, sizeOn, XK === 'Радиус' ? 'Любой радиус' : (XK === 'Вязкость' ? 'Любая вязкость' : (XK === 'Марки' || XK === 'Машина' ? 'Любые машины' : 'Любая ёмкость')), function (v) { sizeOn = v; }); } }
        if (B.n.length >= 2) { var bar = el('div', 'cm-brands'); bar.id = 'cmBrands'; bar.setAttribute('aria-label', 'Марка'); chip(bar, serv ? 'Машина: любая' : (forCar ? 'Для всех марок' : 'Все марки'), !brandOn, 0, function () { brandOn = ''; modelOn = ''; fill(); }); B.n.slice(0, 14).forEach(function (n) { chip(bar, n, brandOn === n, B.c[n], function () { brandOn = n; modelOn = ''; fill(); }); }); fbox.appendChild(bar); } else { brandOn = ''; modelOn = ''; }
        if (brandOn) { var M = tally(mineAds.filter(function (p) { return bOf(p) === brandOn; }), function (p) { return fact(p, MKY); }); if (modelOn && !M.c[modelOn]) { modelOn = ''; }
          if (M.n.length >= 2) { var mb = el('div', 'cm-brands'); mb.id = 'cmModels'; mb.setAttribute('aria-label', 'Модель'); chip(mb, 'Все модели', !modelOn, 0, function () { modelOn = ''; fill(); }); M.n.slice(0, 14).forEach(function (n) { chip(mb, n, modelOn === n, M.c[n], function () { modelOn = n; fill(); }); }); fbox.appendChild(mb); } else { modelOn = ''; } }
        var rows = mineAds.filter(pass); rows.forEach(function (p) { adBox.appendChild(adRow(p)); });
        if (!rows.length && mineAds.length) { adBox.appendChild(el('p', 'lg-none', 'По этим условиям ничего нет. Уберите одно из условий.')); }
      };
      list.appendChild(fbox); list.appendChild(adBox); fill();
    }
    loadAds(grp.id);
    if (!found.length && !mineAds.length) {
      var box = el('div', 'cm-empty');
      if (seek) { box.appendChild(el('strong', '', 'Здесь пока пусто')); box.appendChild(el('p', '', leaf ? 'В разделе «' + (sb ? sb.n : com.n) + '» пока нет ни объявлений, ни дел. Загляните позже или поищите в соседнем разделе.' : 'Откройте подраздел выше: объявления лежат по полкам.')); }
      else if (leaf) { box = firstSteps(sb ? sb.n : com.n, ONLINE ? function () { window.APP_ADS.open({ topic: grp.id, comm: com.n, sub: sb ? sb.n : '' }); } : null); }
      else { box.appendChild(el('strong', '', 'Здесь пока пусто')); box.appendChild(el('p', '', 'Чтобы подать объявление или добавить своё дело, откройте нужный подраздел выше.')); }
      list.appendChild(box);
    }
  }
  /* ================= ноутбук: слева разделы и фильтры, справа объявления. До нужного — один экран ================= */
  var wf = { g: '', k: '', min: '', max: '', cur: '', city: false, photo: false, sort: 'new', f: {}, more: 0 }, wfT = 0;
  function factOf(p, k) { var f = (p.facts || []).filter(function (x) { return x && x[0] === k && x[1]; })[0], v = f ? String(f[1]) : ''; if (!v && k === 'Марка' && window.APP_SHELFWORDS) { v = window.APP_SHELFWORDS.brandName(p.title || '') || ''; } return v; }
  function webShelf(list) {
    var kids = {}; Array.prototype.forEach.call(list.parentNode.querySelectorAll('[data-sc]'), function (n) { kids[n.getAttribute('data-sc')] = n.scrollTop; });
    head(grp.n, '', true); $('comm').classList.add('shelfweb'); list.className = 'cm-web'; loadAds(grp.id);
    var key = grp.id + '|' + (com ? com.n : '') + '|' + (sb ? sb.n : ''), moved = key !== wf.k;
    if (wf.g !== grp.id) { wf = { g: grp.id, k: key, min: '', max: '', cur: '', city: false, photo: false, sort: 'new', f: {}, more: 0 }; } else if (moved) { wf.k = key; wf.f = {}; wf.more = 0; }
    var src = ads[grp.id] || { list: [], data: {} }, loading = !ads[grp.id] || (!src.list.length && Date.now() - src.at < 4000 && !src.data.list), pre = com ? com.n + ' › ' : '';
    var pool = src.list.filter(function (p) { return !!p.sub; }), set = pool.filter(function (p) { return sb ? p.sub === pre + sb.n : (com ? String(p.sub).indexOf(pre) === 0 : true); });
    var nOf = function (c, u) { var q = c.n + ' › '; return pool.filter(function (p) { return u ? p.sub === q + u.n : String(p.sub).indexOf(q) === 0; }).length; };
    /* ---------- слева ---------- */
    var side = el('aside', 'wsf'); side.setAttribute('data-sc', 'side'); side.setAttribute('aria-label', 'Разделы и фильтры');
    var all0 = el('button', 'wsf-back', '‹ Все разделы'); all0.type = 'button'; all0.id = 'wsfAll'; all0.addEventListener('click', function () { lvl = 0; grp = com = sb = null; draw(); }); side.appendChild(all0);
    var nav = el('nav', 'wsf-nav'); nav.setAttribute('aria-label', grp.n);
    var item = function (cls, text, n, on, fn) { var b = el('button', cls + (on ? ' on' : '')); b.type = 'button'; if (on) { b.setAttribute('aria-current', 'true'); } b.appendChild(el('span', '', text)); if (n) { b.appendChild(el('i', '', String(n))); } b.addEventListener('click', fn); nav.appendChild(b); return b; };
    item('wsf-g', grp.n, pool.length, !com, function () { com = sb = null; lvl = 1; draw(); });
    /* выбрали сообщество или полку — остальные сворачиваются, чтобы фильтры были сразу под рукой */
    if (moved) { wf.open = ''; } var allC = !com || wf.open === 'c', allU = !sb || wf.open === 'u' || (com && com.u.length <= 5);
    var fold = function (text, k) { var b = el('button', 'wsf-fold', text); b.type = 'button'; b.setAttribute('data-fold', k); b.addEventListener('click', function () { wf.open = k; draw(); }); nav.appendChild(b); };
    grp.s.forEach(function (c) {
      if (!allC && com !== c) { return; }
      item('wsf-c', c.n, nOf(c), com === c && !sb, function () { com = c; sb = null; lvl = 2; via = false; draw(); });
      if (com === c) { c.u.forEach(function (u) { if (allU || sb === u) { item('wsf-u', u.n, nOf(c, u), sb === u, function () { sb = u; draw(); }); } }); if (!allU) { fold('Другие полки · ' + (c.u.length - 1), 'u'); } }
    });
    if (!allC) { fold('Другие сообщества · ' + (grp.s.length - 1), 'c'); }
    side.appendChild(nav);
    var LGS = window.APP_LOGIST, lg = com && LGS ? LGS.mode(com.n) : '', lgOn = !!lg && !(sb && /Экспедиторы/.test(sb.n));
    var fl = el('div', 'wsf-f'); fl.id = 'wsfF'; side.appendChild(fl);
    var host = fl, sec = function (t) { var h = el('h4', '', t); host.appendChild(h); var row = el('div', 'wsf-row'); host.appendChild(row); return row; };
    var chip = function (host, text, on, fn, n) { var b = el('button', 'wsf-chip' + (on ? ' on' : ''), text); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (n) { b.appendChild(el('i', '', String(n))); } b.addEventListener('click', fn); host.appendChild(b); return b; };
    /* цена: если на полке несколько валют, границы считаются в выбранной */
    var curs = {}; set.forEach(function (p) { if (typeof p.price === 'number' && p.price > 0) { var c = p.cur || 'TMT'; curs[c] = (curs[c] || 0) + 1; } });
    var cl = Object.keys(curs).sort(function (a, b) { return curs[b] - curs[a]; }); if (cl.indexOf(wf.cur) < 0) { wf.cur = cl[0] || ''; }
    if (cl.length) {
      var pr = sec('Цена' + (cl.length === 1 ? ', ' + window.APP_REGION.sign(cl[0]) : '')); pr.className = 'wsf-price';
      [['min', 'от'], ['max', 'до']].forEach(function (x) { var i = el('input'); i.type = 'text'; i.inputMode = 'numeric'; i.id = x[0] === 'min' ? 'wsfMin' : 'wsfMax'; i.placeholder = x[1]; i.maxLength = 12; i.setAttribute('aria-label', 'Цена ' + x[1]); i.value = wf[x[0]]; i.addEventListener('input', function () { var v = i.value.replace(/\D/g, ''); if (v !== i.value) { i.value = v; } wf[x[0]] = v; wf.more = 0; window.clearTimeout(wfT); wfT = window.setTimeout(fill, 250); }); pr.appendChild(i); });
      if (cl.length > 1) { var cr = el('div', 'wsf-row'); cl.forEach(function (c) { chip(cr, window.APP_REGION.sign(c), wf.cur === c, function () { wf.cur = c; draw(); }); }); fl.appendChild(cr); }
    }
    var home = homePlace();
    if (home.city && set.some(function (p) { return !!p.city; })) { var wr = sec('Где'); chip(wr, 'Везде', !wf.city, function () { wf.city = false; wf.more = 0; draw(); }); chip(wr, home.city, wf.city, function () { wf.city = true; wf.more = 0; draw(); }); } else { wf.city = false; }
    loadDlv(); var shelfShops = shops.filter(function (s) { return onShelf(s, grp, com, sb); }), nDl = set.filter(function (p) { return dlvOf(p.shop); }).length + shelfShops.filter(function (s) { return dlvOf(s.id); }).length;
    if (nDl) { var dr = sec('Доставка'); var dc = chip(dr, 'Доставят ко мне', !!wf.dlv, function () { wf.dlv = !wf.dlv; wf.more = 0; draw(); }, nDl); dc.id = 'wsfDlv'; } else { wf.dlv = false; }
    /* свои фильтры полки: берём из ответов в объявлениях. Показываем то, по чему действительно можно выбрать */
    var keys = [], vals = {}; set.forEach(function (p) { (p.facts || []).forEach(function (x) { if (!x || !x[0] || x[0].charAt(0) === '_' || !x[1]) { return; } var k = x[0], v = String(x[1]); if (v.length > 26) { return; } if (!vals[k]) { vals[k] = {}; keys.push(k); } vals[k][v] = (vals[k][v] || 0) + 1; }); });
    if (keys.indexOf('Марка') < 0 && set.some(function (p) { return factOf(p, 'Марка'); })) { keys.unshift('Марка'); vals['Марка'] = {}; } if (vals['Марка']) { vals['Марка'] = {}; set.forEach(function (p) { var v = factOf(p, 'Марка'); if (v) { vals['Марка'][v] = (vals['Марка'][v] || 0) + 1; } }); }
    Object.keys(wf.f).forEach(function (k) { if (!vals[k] || !vals[k][wf.f[k]]) { delete wf.f[k]; } });
    /* главное (цена, где, доставка) всегда на виду; остальное свёрнуто под «Ещё фильтры», чтобы колонка не пугала длиной */
    var extra = el('div', 'wsf-extra'); extra.id = 'wsfExtra'; host = extra;
    var shownF = 0; keys.forEach(function (k) {
      var vs = Object.keys(vals[k]).sort(function (a, b) { return vals[k][b] - vals[k][a] || (a < b ? -1 : 1); }); if (vs.length < 2 || vs.length > 14 || shownF >= 6 || (lgOn && /^(Откуда|Куда)$/.test(k))) { return; } shownF += 1;
      var row = sec(k); row.setAttribute('data-f', k); vs.slice(0, 10).forEach(function (v) { chip(row, v, wf.f[k] === v, function () { if (wf.f[k] === v) { delete wf.f[k]; } else { wf.f[k] = v; } wf.more = 0; draw(); }, vals[k][v]); });
    });
    if (set.some(function (p) { return !!p.url; }) && set.some(function (p) { return !p.url; })) { var ph = sec('Фото'); chip(ph, 'Только с фото', wf.photo, function () { wf.photo = !wf.photo; wf.more = 0; draw(); }); } else { wf.photo = false; }
    host = fl;
    if (extra.firstChild) {
      var nx = Object.keys(wf.f).length + (wf.photo ? 1 : 0), open = !!wf.open, xb = el('button', 'wsf-more' + (open ? ' on' : '')); xb.type = 'button'; xb.id = 'wsfFx'; xb.setAttribute('aria-expanded', open ? 'true' : 'false'); xb.setAttribute('aria-controls', 'wsfExtra');
      xb.appendChild(el('span', '', open ? 'Свернуть фильтры' : 'Ещё фильтры')); if (nx) { xb.appendChild(el('i', '', String(nx))); } xb.appendChild(el('b', '', '')); xb.addEventListener('click', function () { wf.open = !open; draw(); });
      fl.appendChild(xb); extra.hidden = !open; fl.appendChild(extra);
    }
    var dirty = function () { return !!(wf.min || wf.max || wf.city || wf.photo || wf.dlv || Object.keys(wf.f).length || (lgOn && LGS.active(lg))); };
    var rs = el('button', 'wsf-reset', 'Сбросить фильтры'); rs.type = 'button'; rs.id = 'wsfReset'; rs.addEventListener('click', function () { wf.min = wf.max = ''; wf.city = wf.photo = wf.dlv = false; wf.f = {}; wf.more = 0; if (lgOn && LGS.active(lg)) { var bar = $('lgBar'); if (bar) { Array.prototype.forEach.call(bar.querySelectorAll('input'), function (i) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); }); var a0 = bar.querySelector('[data-side=""]'); if (a0) { a0.click(); } var ow = bar.querySelector('.lg-own.on'); if (ow) { ow.click(); } } } draw(); }); fl.appendChild(rs);
    /* ---------- справа ---------- */
    var main = el('div', 'wsf-main'); main.setAttribute('data-sc', 'main'); main.id = 'wsfMain';
    var hn = com ? heroNum(grp, com) : 0; if (hn) { var hi = el('div', 'wsf-hero'); hi.style.setProperty('--pic', cssPic('img/hero/' + hn + '.webp')); var him = el('img'); him.alt = ''; him.decoding = 'async'; him.src = 'img/hero/' + hn + '.webp'; him.onerror = function () { hi.remove(); main.classList.remove('hashero'); }; hi.appendChild(him); main.classList.add('hashero'); }
    var top = el('div', 'wsf-top'), tt = el('div', 'wsf-tt'); tt.appendChild(el('h2', '', sb ? sb.n : (com ? com.n : grp.n))); var cnt = el('p', ''); cnt.id = 'wsfCount'; tt.appendChild(cnt); top.appendChild(tt);
    var so = el('select', 'wsf-sort'); so.id = 'wsfSort'; so.setAttribute('aria-label', 'Порядок'); [['new', 'Сначала новые'], ['cheap', 'Сначала дешёвые'], ['dear', 'Сначала дорогие']].forEach(function (x) { var o = el('option', '', x[1]); o.value = x[0]; so.appendChild(o); }); so.value = wf.sort; so.addEventListener('change', function () { wf.sort = so.value; wf.more = 0; fill(); }); top.appendChild(so);
    var kinds = sb ? sb.kinds : (com ? com.kinds : []);
    if (ONLINE && !seek) {
      if (kinds.length) { var bz = btn('Добавить бизнес', function () { away = true; $('comm').hidden = true; window.APP_BIZ.start(); }, false); bz.id = 'wsfBiz'; top.appendChild(bz); }
      var po = btn('Подать объявление', function () { window.APP_ADS.open({ topic: grp.id, comm: com ? com.n : '', sub: sb ? sb.n : '' }); }, true); po.id = 'wsfPost'; top.appendChild(po);
    }
    if (hn && hi) { top.insertBefore(hi, top.firstChild); }
    main.appendChild(top);
    if (grp.id === 'food' && !com && window.APP_VENUE && window.APP_VENUE.find) { var vb = el('button', 'cm-venue'); vb.type = 'button'; vb.id = 'cmVenue'; var vt = el('span', ''); vt.appendChild(el('b', '', 'Подобрать заведение')); vt.appendChild(el('span', '', 'Свадьба, юбилей, поминки, выездной банкет — по числу гостей и удобствам')); vb.appendChild(el('i', '', '🎉')); vb.appendChild(vt); vb.appendChild(el('em', '', '›')); vb.addEventListener('click', function () { window.APP_VENUE.find(); }); main.appendChild(vb); }
    if (lgOn && (set.length || LGS.active(lg))) { main.appendChild(LGS.bar(function () { wf.more = 0; fill(); }, lg)); }
    var found = shops.filter(function (s) { return onShelf(s, grp, com, sb); }), G0 = window.APP_GEO; if (G0 && G0.here()) { found = found.slice().sort(function (a, b) { var x = G0.km(a), y = G0.km(b); return (x === null ? 1e9 : x) - (y === null ? 1e9 : y); }); }
    loadFresh(); found = newFirst(found); if (wf.dlv) { found = found.filter(function (s) { return dlvOf(s.id); }); }
    if (found.length) {
      var sh = el('section', 'wsf-shops'); sh.id = 'wsfShops'; sh.appendChild(el('h3', '', 'Бизнес-страницы · ' + found.length)); var sg = el('div', 'wsf-sg'), openAll = wf.shops === key;
      (openAll ? found : found.slice(0, 3)).forEach(function (p) { sg.appendChild(shopRow(p)); }); sh.appendChild(sg);
      if (found.length > 3 && !openAll) { var mo = el('button', 'wsf-more', 'Показать все ' + found.length); mo.type = 'button'; mo.addEventListener('click', function () { wf.shops = key; draw(); }); sh.appendChild(mo); }
      main.appendChild(sh);
    }
    var grid = el('div', 'cm-adgrid'); grid.id = 'wsfGrid'; main.appendChild(grid); var foot = el('div', 'wsf-foot'); main.appendChild(foot);
    function fill() {
      var mn = wf.min ? +wf.min : null, mx = wf.max ? +wf.max : null, rows = (lgOn ? LGS.filter(set, lg) : set).filter(function (p) {
        if (mn !== null || mx !== null) { if (typeof p.price !== 'number' || !(p.price > 0) || (cl.length > 1 && (p.cur || 'TMT') !== wf.cur) || (mn !== null && p.price < mn) || (mx !== null && p.price > mx)) { return false; } }
        if (wf.city) { var w = adPlace(p); if (!same(w.city, home.city)) { return false; } } if (wf.photo && !p.url) { return false; } if (wf.dlv && !dlvOf(p.shop)) { return false; }
        return Object.keys(wf.f).every(function (k) { return factOf(p, k) === wf.f[k]; });
      });
      if (wf.sort !== 'new') { var d = wf.sort === 'cheap' ? 1 : -1; rows = rows.slice().sort(function (a, b) { var x = typeof a.price === 'number' && a.price > 0 ? a.price : null, y = typeof b.price === 'number' && b.price > 0 ? b.price : null; return x === null ? (y === null ? 0 : 1) : (y === null ? -1 : (x - y) * d); }); }
      var lim = 36 + wf.more; grid.textContent = ''; foot.textContent = ''; rows.slice(0, lim).forEach(function (p, i) { var c = adCard(p, i < 12 ? i : 0, src); if (c) { grid.appendChild(c); } });
      cnt.textContent = loading && !set.length ? 'Загружаю…' : (dirty() ? 'Найдено: ' + rows.length + ' из ' + set.length : (set.length ? many(set.length, 'объявление', 'объявления', 'объявлений') : 'Объявлений пока нет')) + (found.length && !set.length ? ' · ' + pages(found.length) : '');
      rs.hidden = !dirty(); fl.classList.toggle('none', !fl.querySelector('h4'));
      if (rows.length > lim) { var m2 = el('button', 'wsf-more', 'Показать ещё ' + Math.min(36, rows.length - lim)); m2.type = 'button'; m2.id = 'wsfMore'; m2.addEventListener('click', function () { wf.more += 36; fill(); }); foot.appendChild(m2); }
      if (!rows.length && set.length) { var e1 = el('div', 'cm-empty'); e1.appendChild(el('strong', '', 'По этим условиям ничего нет')); e1.appendChild(el('p', '', 'Уберите одно из условий слева или сбросьте фильтры.')); var rb = btn('Сбросить фильтры', function () { rs.click(); }, false); e1.appendChild(rb); foot.appendChild(e1); }
      else if (!set.length && !loading && !found.length) { var e2; if (seek) { e2 = el('div', 'cm-empty'); e2.appendChild(el('strong', '', 'Здесь пока пусто')); e2.appendChild(el('p', '', 'В разделе «' + (sb ? sb.n : (com ? com.n : grp.n)) + '» пока нет объявлений. Загляните в соседний раздел слева.')); } else { e2 = firstSteps(sb ? sb.n : (com ? com.n : grp.n), ONLINE ? function () { window.APP_ADS.open({ topic: grp.id, comm: com ? com.n : '', sub: sb ? sb.n : '' }); } : null); } foot.appendChild(e2); }
    }
    list.appendChild(side); list.appendChild(main); fill();
    side.scrollTop = kids.side || 0; main.scrollTop = moved ? 0 : (kids.main || 0); if (moved) { var cur = nav.querySelector('.on'); if (cur && cur.scrollIntoView) { cur.scrollIntoView({ block: 'nearest' }); } }
  }
  var ads = {}, brandOn = '', brandKey = '', modelOn = '', swapOn = false, loanOn = false, kindOn = '', sizeOn = '', roleOn = '';
  function loadAds(topic, force) {
    var a = ads[topic]; if (!ONLINE || (a && !force && Date.now() - a.at < 45000)) { return; }
    ads[topic] = { at: Date.now(), list: a ? a.list : [], data: a ? a.data : {} };
    SRV.posts(topic).then(function (d) { if (!d) { return; } ads[topic] = { at: Date.now(), list: d.list, data: d }; if (!$('comm').hidden && (lvl === 2 || (lvl === 1 && (topic === 'jobs' || webOn()))) && grp && grp.id === topic) { var fa = document.activeElement, fid = fa && /^wsf(Min|Max)$/.test(fa.id) ? fa.id : ''; draw(); if (fid && $(fid)) { $(fid).focus(); } } }).catch(function () { delete ads[topic]; });
  }
  function adRow(p, wide) {
    var gr = wide ? G.filter(function (g) { return g.id === p.topic; })[0] : grp; if (!gr) { return null; }
    var b = el('button', 'cm-shop cm-ad'); b.type = 'button';
    var pic = el('span', 'cm-pic'); if (p.url) { var im = el('img'); im.src = p.url; im.alt = ''; im.loading = 'lazy'; pic.appendChild(im); } else { pic.innerHTML = gr.i; pic.classList.add('ic'); pic.style.setProperty('--c', gr.c); } b.appendChild(pic);
    var t = el('span', 'cm-shop-t'); t.appendChild(el('strong', '', p.title || 'Объявление'));
    var pr = window.APP_FEED.price(p); if (pr) { t.appendChild(el('span', 'cm-price', pr)); }
    var LGA = window.APP_LOGIST, isLg = LGA && (LGA.isLog(p) || LGA.isRide(p));
    if (isLg) { var bg = el('span', 'lg-badges'); LGA.badges(p).forEach(function (x) { bg.appendChild(el('i', 'lg-b ' + x[1], x[0])); }); if (bg.firstChild) { t.appendChild(bg); } }
    var f = isLg ? LGA.line(p) : (p.facts || []).filter(function (x) { return x && x[0] && x[0].charAt(0) !== '_' && x[1]; }).slice(0, 3).map(function (x) { return x[1]; }).join(' · '); if (f) { t.appendChild(el('span', '', f)); }
    t.appendChild(el('span', wide ? 'cm-where' : '', [wide ? gr.n + ' › ' + String(p.sub).split(' › ').pop() : String(p.sub).split(' › ').pop(), window.APP_FEED.place(p), window.APP_FEED.ago(p.created_at)].filter(Boolean).join(' · ')));
    b.appendChild(t);
    b.addEventListener('click', function () { var d = (wide ? all.data : ads[gr.id].data) || {}; window.APP_FEED.view(p, { people: d.people, mine: d.mine, shops: shops, list: d.list }); });
    return b;
  }
  function refresh() {
    if (!ONLINE || Date.now() - at < 60000) { return; }
    at = Date.now(); SRV.shops().then(function (l) { shops = l; if (!$('comm').hidden) { draw(); } }).catch(function () { at = 0; });
  }
  function webOn() { return !!(window.APP_WEB && window.APP_WEB.on()); }
  function back() { if (lvl === 2 && sb) { sb = null; fromTiles = false; draw(); return true; } if (lvl === 2) { fromTiles = false; lvl = via ? 0 : 1; via = false; sb = null; draw(); return true; } if (lvl === 1 && grp && grp.id === 'jobs' && jobSph) { jobSph = ''; draw(); return true; } if (lvl === 1 && grp && grp.id === 'jobs' && jobFind && !webOn()) { jobFind = false; jobFit = false; jobSch = ''; jobPay = false; $('cmJobQ').value = ''; draw(); return true; } if (lvl === 1) { lvl = 0; jobSph = ''; jobFind = false; draw(); return true; } if (finding) { setFind(false); return true; } return false; }
  $('cmBack').addEventListener('click', back);
  $('cmFind').addEventListener('input', draw);
  Array.prototype.forEach.call($('cmTabs').children, function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); picked = true; if (finding) { setFind(false); } else { draw(); } }); });
  $('cmSearch').addEventListener('click', function () { setFind(!finding); });
  Array.prototype.forEach.call($('cmJobTabs').children, function (b) { b.addEventListener('click', function () { jobTab = b.getAttribute('data-job'); draw(); $('cmBody').scrollTop = 0; }); });
  $('cmJobFind').addEventListener('click', function () { jobFind = !jobFind; if (!jobFind) { $('cmJobQ').value = ''; jobFit = false; jobSch = ''; jobPay = false; } draw(); if (jobFind) { window.setTimeout(function () { try { $('cmJobQ').focus(); } catch (e) { /* поле ещё не на экране */ } }, 60); } });
  $('cmJobQ').addEventListener('input', function () { var l = $('cmList'); l.textContent = ''; jobsDraw(l); });
  $('cmJobNew').addEventListener('click', function () { window.APP_ADS.open({ topic: 'jobs', comm: jobTab === 'cv' ? 'Ищу работу' : 'Ищу сотрудников' }); });
  $('cmTopicsBtn').addEventListener('click', function () { treeOpen = !treeOpen; treeDraw(); });
  window.APP_COMM = {
    open: function (o) { seek = !!(o && o.find); lvl = 0; grp = com = sb = null; via = false; $('cmFind').value = ''; away = false; jobSph = ''; jobFind = false; finding = false; picks = {}; treeOpen = false; $('cmSearch').classList.remove('on'); treeDraw(); draw(); $('comm').hidden = false; refresh(); loadAll(); },
    jobQuery: function (v) { if (v && jobSph) { jobSph = ''; } $('cmJobQ').value = v; draw(); },
    back: back, find: function (on) { if (!!on !== finding) { setFind(on); } },
    /* страница дела, открытая с полки, при закрытии возвращает на ту же полку */
    claim: function () { if (!away) { return false; } away = false; at = 0; $('comm').hidden = false; refresh(); draw(); return true; },
    groups: function () { return G; }, placeKey: placeKey,
    /* картинки плиток — те же, что в каталоге объявлений: раздел, сообщество (обложка или любая из его полок), подраздел */
    pic: {
      group: function (g) { if (!PICS[g.id]) { return ''; } if (picAt[g.id] === undefined) { picAt[g.id] = Math.floor(Math.random() * PICS[g.id]); } return picUrl(g, picAt[g.id]); },
      com: function (c) { var h = subPics(c).have; return h.length ? subSrc(c, h.indexOf(0) >= 0 ? 0 : h[0]) : ''; },
      sub: function (c, u) { return subSrc(c, c.u.indexOf(u) + 1); }
    },
    /* страницу сохранили — каталог читает список дел заново, чтобы она сразу встала на выбранные полки */
    fresh: function () { at = 0; },
    /* режим каталога: true — «Поиск» (только смотреть), false — «Объявления» */
    mode: function (find) { seek = !!find; },
    seeking: function () { return seek; },
    /* после нового объявления полка обновляется и открывается */
    shelf: function (topic, commName, subName) { all.at = 0; via = false; var g = G.filter(function (x) { return x.id === topic; })[0]; if (!g) { return false; } if (!commName) { grp = g; com = sb = null; lvl = 1; away = false; draw(); $('comm').hidden = false; return true; } var c = g.s.filter(function (x) { return x.n === commName; })[0]; if (!c) { return false; } grp = g; com = c; sb = c.u.filter(function (x) { return x.n === subName; })[0] || null; lvl = 2; away = false; loadAds(topic, true); draw(); $('comm').hidden = false; return true; },
    /* темы публикаций — те же группы, что и полки сообществ */
    topics: function () { return G.map(function (g) { return { id: g.id, name: g.n, color: g.c }; }).concat([{ id: 'life', name: 'Жизнь города', color: '#CBD5E1' }]); }
  };
}());
