/* Поиск каналов и групп понимает любой язык и раскладку: «футбол», «football», «futbol» и «aen,jk» — одно и то же.
   Приложение готовит варианты запроса латиницей, база ищет по ним (db/25-rooms.txt, функция room_fold — тот же перевод букв). */
(function () {
  'use strict';
  var MULTI = { 'ё': 'е', 'ж': 'zh', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ю': 'yu', 'я': 'ya' };
  var FROM = 'абвгдезийклмнопрстуфхцыэäöüçşňýž', TO = 'abvgdeziyklmnoprstufhcyeaoucsnyz';
  /* То же, что room_fold в базе: строчные, русские буквы латиницей, всё прочее — пробел. */
  function fold(t) {
    var s = String(t || '').toLowerCase(), out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i); if (c === 'ё') { c = 'е'; }
      if (MULTI[c] && c !== 'е') { out += MULTI[c]; continue; }
      if (c === 'ь' || c === 'ъ') { continue; }
      var k = FROM.indexOf(c); out += k >= 0 ? TO.charAt(k) : c;
    }
    return out.replace(/[^a-z0-9]+/g, ' ').trim();
  }
  /* Забыли переключить язык: «aen,jk» → «футбол», «ащщеифдд» → «football» */
  var EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`", RU = 'йцукенгшщзхъфывапролджэячсмитьбюё';
  function swap(t, a, b) { var s = String(t || '').toLowerCase(), o = ''; for (var i = 0; i < s.length; i++) { var k = a.indexOf(s.charAt(i)); o += k >= 0 ? b.charAt(k) : s.charAt(i); } return o; }

  /* Темы: по ним канал находится «по смыслу», даже если слова нет в названии. Первое слово — название на экране. */
  var TOPICS = [
    ['football', 'Футбол', 'футбол football soccer futbol фк матч лига'],
    ['sport', 'Спорт', 'спорт sport фитнес fitness тренировки бокс бег волейбол баскетбол теннис sport'],
    ['auto', 'Авто', 'авто auto машины cars car автомобили мото awtoulag'],
    ['work', 'Работа', 'работа job work вакансии vacancy подработка iş'],
    ['realty', 'Недвижимость', 'недвижимость квартиры дома аренда realty real estate apartments rent jaý'],
    ['trade', 'Купля и продажа', 'продажа купля куплю продам торговля рынок базар market trade sale shop söwda'],
    ['food', 'Еда', 'еда food рецепты recipes кухня cooking доставка рестораны кафе tagam'],
    ['kids', 'Дети и школа', 'дети kids родители parents школа school садик мамы çagalar'],
    ['study', 'Учёба', 'учёба учеба study курсы courses английский english языки университет education bilim'],
    ['health', 'Здоровье', 'здоровье health медицина врачи doctors аптека saglyk'],
    ['beauty', 'Красота', 'красота beauty маникюр салон косметика makeup'],
    ['tech', 'Техника', 'техника tech телефоны phones гаджеты gadgets компьютеры computers it программирование'],
    ['games', 'Игры', 'игры games game gaming pubg dota cs oýun'],
    ['music', 'Музыка', 'музыка music песни songs aýdym'],
    ['movies', 'Кино', 'кино movies фильмы films сериалы series kino'],
    ['travel', 'Путешествия', 'путешествия travel туризм туры tours отдых syýahat'],
    ['news', 'Новости', 'новости news события habarlar'],
    ['biz', 'Бизнес', 'бизнес business предприниматели деньги финансы finance biznes'],
    ['home', 'Дом и соседи', 'дом соседи двор район подъезд neighbors home goňşy'],
    ['pets', 'Животные', 'животные pets кошки собаки cats dogs haýwan'],
    ['fashion', 'Мода', 'мода fashion одежда стиль style clothes'],
    ['humor', 'Юмор', 'юмор humor приколы мемы memes шутки']
  ].map(function (x) { return { id: x[0], name: x[1], keys: x[2].split(' ').map(fold).filter(function (w, i, a) { return w && a.indexOf(w) === i; }) }; });
  function topicOf(f) {
    if (f.length < 2) { return null; }
    for (var i = 0; i < TOPICS.length; i++) {
      var t = TOPICS[i];
      for (var j = 0; j < t.keys.length; j++) { var k = t.keys[j]; if (k.indexOf(f) === 0 || (k.length >= 4 && f.indexOf(k) === 0)) { return t; } }
    }
    return null;
  }
  /* Что отправить в базу: варианты написания и тема, если запрос на неё похож. */
  function plan(q) {
    var raw = String(q || '').trim(), qs = [], topic = null;
    function add(v) { v = fold(v); if (v && qs.indexOf(v) < 0) { qs.push(v); } if (!topic && v) { topic = topicOf(v); } }
    add(raw);
    if (/[a-z\[\];',.`]/i.test(raw) && !/[а-яё]/i.test(raw)) { add(swap(raw, EN, RU)); }
    if (/[а-яё]/i.test(raw)) { add(swap(raw, RU, EN)); }
    qs.slice().forEach(function (v) { var d = v.replace(/(.)\1+/g, '$1'); if (d !== v) { add(d); } });   // «futboll» → «futbol»
    /* слова темы: только длинные и главные, иначе короткое «дом» найдёт «random» */
    if (topic) { topic.keys.filter(function (k) { return k.length >= 5; }).slice(0, 5).forEach(function (k) { if (qs.indexOf(k) < 0) { qs.push(k); } }); }
    return { qs: qs.slice(0, 12), topic: topic ? topic.id : '', topicName: topic ? topic.name : '' };
  }
  function name(id) { for (var i = 0; i < TOPICS.length; i++) { if (TOPICS[i].id === id) { return TOPICS[i].name; } } return ''; }
  window.APP_ROOMFIND = { fold: fold, plan: plan, topics: TOPICS, topicName: name };
}());
