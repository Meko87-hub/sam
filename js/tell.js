/* «Расскажи ДайФу»: человек одним сообщением (голосом или текстом) говорит, что хочет опубликовать,
   а ДайФу сам находит полку и заполняет ответы опросника. Всё на устройстве, без интернета.
   Что не понял — оставляет пустым: мастер спросит это обычным вопросом. Ничего не выдумывает. */
(function (root) {
  'use strict';
  function norm(t) { return String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"“”]/g, ' '); }
  var STOP = { для: 1, при: 1, все: 1, всё: 1, что: 1, как: 1, где: 1, это: 1, или: 1, так: 1, над: 1, под: 1, мой: 1, моя: 1, наш: 1, они: 1, его: 1, она: 1, есть: 1, очень: 1, хочу: 1, нужно: 1, другие: 1, другое: 1, разные: 1, свои: 1, рядом: 1, года: 1, год: 1, лет: 1 };
  function words(t) { return norm(t).split(/[^a-zа-я0-9]+/).filter(function (w) { return w.length >= 3 && !STOP[w]; }); }
  function stem(w) { return w.length <= 4 ? w : w.slice(0, Math.min(6, Math.max(4, w.length - 2))); }
  function same(a, b) { var x = stem(a), y = stem(b); return x.length >= 3 && y.length >= 3 && (x.indexOf(y) === 0 || y.indexOf(x) === 0) && Math.min(a.length, b.length) >= 3; }
  function has(tw, w) { return tw.some(function (x) { return same(x, w); }); }

  /* ---------- латиница и кириллица: «камри» = Camry ---------- */
  var TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia' };
  function lat(t) {
    var s = norm(t).replace(/[а-я]/g, function (c) { return TR[c]; });
    return s.replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k').replace(/w/g, 'v').replace(/x/g, 'ks').replace(/ph/g, 'f')
      .replace(/y/g, 'i').replace(/z/g, 's').replace(/j/g, 'dzh').replace(/[^a-z0-9 ]+/g, ' ').replace(/(.)\1+/g, '$1').replace(/\s+/g, ' ').trim();
  }
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 2) { return 9; }
    var p = [], i, j; for (j = 0; j <= b.length; j += 1) { p[j] = j; }
    for (i = 1; i <= a.length; i += 1) { var q = [i]; for (j = 1; j <= b.length; j += 1) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); } p = q; }
    return p[b.length];
  }
  /* название (одно или несколько слов) встречается в тексте — с поправкой на произношение */
  function found(text, name) {
    var L = ' ' + lat(text) + ' ', n = lat(name); if (!n) { return false; }
    if (L.indexOf(' ' + n + ' ') >= 0) { return true; }
    if (/\d/.test(n) || n.length < 4) { return false; }
    var tw = L.trim().split(' '), nw = n.split(' ');
    for (var i = 0; i + nw.length <= tw.length; i += 1) {
      var ok = true;
      for (var k = 0; k < nw.length && ok; k += 1) { var a = tw[i + k], b = nw[k]; ok = a === b || (b.length >= 4 && (a.indexOf(b) === 0 || dist(a.slice(0, b.length + 1), b) <= (b.length >= 7 ? 2 : 1))); }
      if (ok) { return true; }
    }
    return false;
  }
  var BRAND = { Hyundai: 'хендай|хундай|хюндай|хёндай|хьюндай', 'Mercedes-Benz': 'мерседес|мерс|mercedes', BMW: 'бмв|бэмвэ|bmw', Volkswagen: 'фольксваген|фольц|volkswagen|vw',
    Chevrolet: 'шевроле|шевролет|chevrolet', Lada: 'лада|ваз|жигули|приора|lada', Toyota: 'тойота|тоета|toyota', Lexus: 'лексус|lexus', Kia: 'киа|kia', Nissan: 'ниссан|нисан|nissan',
    Mitsubishi: 'мицубиси|митсубиси|митсубиши|mitsubishi', Daewoo: 'дэу|деу|daewoo', Infiniti: 'инфинити|infiniti', Porsche: 'порше|porsche', Peugeot: 'пежо', 'Land Rover': 'ленд ровер|лэнд ровер|рендж ровер|рэндж ровер|land rover|range rover', Jeep: 'джип чероки|jeep', Apple: 'айфон|iphone|эпл|apple|айпад', Samsung: 'самсунг|галакси|samsung', Xiaomi: 'сяоми|ксиоми|редми|xiaomi|redmi|поко', Huawei: 'хуавей|хуавэй|huawei', Honor: 'хонор|honor' };
  var MODEL = { 'Land Cruiser': 'крузер|крузак|ленд крузер|лэнд крузер', 'Land Cruiser Prado': 'прадо', 'C-Класс': 'це класс|си класс|c класс', 'E-Класс': 'е класс|e класс|ешка', 'S-Класс': 'эс класс|s класс', 'G-Класс': 'гелик|гелендваген|g класс', RAV4: 'рав 4|рав4|рафик', 'X-Trail': 'икс трейл|х трейл', 'CR-V': 'срв|цр в' };
  function alias(text, map, list) {
    var t = ' ' + norm(text).replace(/[^a-zа-я0-9]+/g, ' ') + ' ', out = null;
    list.forEach(function (n) { if (out || !map[n]) { return; } if (map[n].split('|').some(function (a) { return t.indexOf(' ' + a + ' ') >= 0 || (a.length >= 5 && t.indexOf(' ' + a) >= 0); })) { out = n; } });
    return out;
  }
  function option(text, list) {
    var tw = words(text), best = null, bl = 0;
    list.forEach(function (o) {
      var ow = words(o); if (!ow.length) { return; }
      var hit = ow.every(function (w) { return has(tw, w); }) || (/[a-z]/i.test(o) && found(text, o));
      var len = o.length; if (hit && len > bl) { best = o; bl = len; }
    });
    return best;
  }

  /* ---------- числа: «150 000», «150 тысяч», «1,5 миллиона» ---------- */
  function nums(text) {
    var out = [], re = /(\d{1,3}(?:[ \u00a0]\d{3})+|\d+(?:[.,]\d+)?)\s*(тысяч\w*|тыс\.?|миллион\w*|млн\.?|к(?![а-яa-z0-9]))?/gi, m, t = norm(text);
    while ((m = re.exec(t))) {
      var v = parseFloat(m[1].replace(/[ \u00a0]/g, '').replace(',', '.')), mul = m[2] ? (/^(тыс|к)/.test(m[2]) ? 1000 : 1000000) : 1;
      out.push({ v: Math.round(v * mul), raw: m[1], at: m.index, end: m.index + m[0].length, after: t.slice(m.index + m[0].length, m.index + m[0].length + 14), before: t.slice(Math.max(0, m.index - 16), m.index) });
    }
    return out;
  }
  var CURW = [['TMT', /^\s*(манат|ман(?![а-яa-z0-9])|тмт|tmt|m(?![а-яa-z0-9]))/], ['USD', /^\s*(долл|бакс|\$|usd|у\.?\s?е)/], ['EUR', /^\s*(евро|eur|€)/], ['RUB', /^\s*(руб|rub|₽)/], ['TRY', /^\s*(лир)/], ['CNY', /^\s*(юан)/], ['AED', /^\s*(дирхам)/], ['KZT', /^\s*(тенге)/], ['UZS', /^\s*(сум(?![а-яa-z0-9])|сумов)/]];
  function price(text) {
    var t = norm(text); if (/договорн|по договор/.test(t)) { return { deal: true }; }
    var list = nums(text), i, j;
    for (i = 0; i < list.length; i += 1) { for (j = 0; j < CURW.length; j += 1) { if (CURW[j][1].test(list[i].after)) { return { price: list[i].v, cur: window.APP_REGION ? window.APP_REGION.heard(CURW[j][0]) : CURW[j][0], at: list[i] }; } } }
    if (/^\s*\$/.test('')) { return null; }
    for (i = 0; i < list.length; i += 1) { if (/(цена|стоит|стоимость|прошу|отдам за|продам за|продаю за|за)\s*$/.test(list[i].before) && !/^\s*(год|км|кило|м2|м²|кв|сот|этаж|комн|мест|гб|гиг)/.test(list[i].after)) { return { price: list[i].v, cur: '', at: list[i] }; } }
    return null;
  }
  function year(text) {
    var now = new Date().getFullYear(), m = /(?:^|[^\d])(19[89]\d|20\d\d)(?:\s*(?:г(?![а-яa-z0-9])|г\.|года|год|гв))?/.exec(norm(text));
    if (!m) { return null; } var y = +m[1]; return y <= now && y >= 1980 ? String(y) : null;
  }
  function spaced(v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  var UNIT = { 'км': /^\s*(км|кило|тыс\w*\s*км)/, 'миль': /^\s*(мил)/, 'м²': /^\s*(м2|м²|кв|квадрат|метр)/, 'соток': /^\s*(сот)/, 'га': /^\s*(га(?![а-яa-z0-9])|гектар)/ };
  function numFor(q, text) {
    var list = nums(text), key = norm(q.k).slice(0, 5);
    for (var u = 0; u < q.units.length; u += 1) {
      var re = UNIT[q.units[u]]; if (!re) { continue; }
      for (var i = 0; i < list.length; i += 1) { if (re.test(list[i].after)) { return spaced(list[i].v) + ' ' + q.units[u]; } }
    }
    for (var k = 0; k < list.length; k += 1) { if (list[k].before.indexOf(key) >= 0 && !/^\s*(год|манат|долл|руб|евро)/.test(list[k].after)) { return spaced(list[k].v) + ' ' + q.units[0]; } }
    return null;
  }
  var ORD = { одно: 1, одна: 1, двух: 2, двуx: 2, трех: 3, трёх: 3, четырех: 4, пяти: 5, шести: 6 };
  function countFor(q, text, re) {
    var t = norm(text), m = re.exec(t), n = null;
    if (m) { n = +m[1]; } else if (q.k === 'Комнат') { var o = /(одно|двух|трех|четырех|пяти|шести)\s*-?\s*комн/.exec(t); if (o) { n = ORD[o[1]]; } }
    if (n === null || isNaN(n)) { return null; }
    var exact = q.o.filter(function (x) { return x === String(n); })[0]; if (exact) { return exact; }
    var top = q.o.filter(function (x) { return /и больше|выше/i.test(x); })[0], max = Math.max.apply(null, q.o.map(function (x) { return parseInt(x, 10) || 0; }));
    return top && n >= max ? top : null;
  }
  var COLOR_ROOT = { 'Белый': 'бел', 'Чёрный': 'черн', 'Серебристый': 'серебр', 'Серый': 'сер', 'Синий': 'син', 'Голубой': 'голуб', 'Красный': 'красн', 'Бордовый': 'бордов', 'Зелёный': 'зелен', 'Бежевый': 'беж', 'Коричневый': 'коричн', 'Жёлтый': 'желт', 'Оранжевый': 'оранж', 'Фиолетовый': 'фиолет', 'Золотистый': 'золот', 'Розовый': 'розов' };
  function color(text, colors) {
    var tw = norm(text).split(/[^а-я]+/), names = colors.map(function (c) { return c[0]; }).sort(function (a, b) { return (COLOR_ROOT[b] || '').length - (COLOR_ROOT[a] || '').length; });
    for (var i = 0; i < names.length; i += 1) { var r = COLOR_ROOT[names[i]] || norm(names[i]).slice(0, 4); if (tw.some(function (w) { return w.indexOf(r) === 0 && !(r === 'сер' && w.indexOf('серебр') === 0) && !(r === 'бел' && w.length > 7); })) { return names[i]; } }
    return null;
  }
  /* текст без названий цветов: чтобы «черный» не стал маркой Chery */
  function plain(text) { return norm(text).replace(/(?:^|[^а-яa-z0-9])(бел|черн|серебр|сер|син|голуб|красн|бордов|зелен|беж|коричн|желт|оранж|фиолет|золот|розов)[а-я]*/g, ' '); }
  /* марку узнаём по модели: «прадо» → Toyota */
  function byModel(text, F) {
    var cars = null; F.forms.car.q.forEach(function (q) { if (q.dep) { cars = q.map; } }); if (!cars) { return null; }
    var out = null; Object.keys(cars).forEach(function (b) { if (!out && (alias(text, MODEL, cars[b]) || cars[b].some(function (m) { return m.length >= 4 && /[a-z]/i.test(m) && found(plain(text), m); }))) { out = b; } });
    return out;
  }
  /* «Что» — короткая фраза после глагола: «продаю детскую коляску, почти новая» → «Детскую коляску» */
  function what(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim(), m = /(?:продаю|продам|продается|продаётся|отдам|отдаю|куплю|ищу|нужен|нужна|нужно|нужны|требуется|требуются|предлагаю|делаю|сдаю|сдам)\s+([^,.;!?\d]{3,60})/i.exec(t);
    var s = (m ? m[1] : t.split(/[,.;!?]/)[0]).trim().split(' ').slice(0, 6).join(' ').replace(/\s+(за|в|на|по|и|от|до|с)$/i, '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  /* ---------- полка: раздел › сообщество › полка ---------- */
  var CARRE = /(машин|автомобил|авто(?![а-яa-z0-9])|тачк|легков|седан|внедорож|кроссовер|джип|toyota|тойот|лексус|хендай|хундай|киа(?![а-яa-z0-9])|ниссан|мерседес|бмв|фольксваген|шевроле|митсубиси|мицубиси|хонда|мазда|ауди|форд|опель|лада|жигул|приора|дэу|нексия|кобальт|ласетти|камри|королл|крузер|крузак|прадо|рав\s?4|элантр|соната|акцент|туксон|спортейдж|сорент|патрол|паджеро|лансер)/;
  function boosts(t) {
    var B = [], sell = /прода|продам/.test(t), rent = /сда(ю|м|ется|ем|ём)(?![а-яa-z0-9])|сдаю|аренд|посуточ/.test(t), want = /(сниму|снять|ищу\s+(квартир|дом|комнат|жиль))/.test(t), buy = /куплю|купим/.test(t);
    function add(c, u, w) { B.push([c, u || '', w]); }
    if (CARRE.test(t) && !/запчаст|шин[аы]?(?![а-яa-z0-9])|диск|ремонт|сервис|мойк|такси|аренд|прокат|автошкол|инструктор/.test(t)) { add('Продажа автомобилей', /внедорож|джип|кроссовер|крузер|крузак|прадо|патрол|паджеро|рав\s?4|туксон|спортейдж|сорент|хайлендер/.test(t) ? 'Внедорожники' : (/грузов|автобус|камаз|газел/.test(t) ? 'Грузовые и автобусы' : (/мото|велосипед|скутер/.test(t) ? 'Мото и вело' : 'Легковые')), 8); }
    if (/запчаст|шин[аы]?(?![а-яa-z0-9])|диск[аи]?(?![а-яa-z0-9])|резин/.test(t)) { add('Запчасти и шины', /шин|диск|резин/.test(t) ? 'Шины и диски' : 'Запчасти', 7); }
    var home = /квартир|комнат|(?:^|[^а-яa-z0-9])дом(?![а-яa-z0-9])|(?:^|[^а-яa-z0-9])дома(?![а-яa-z0-9])|(?:^|[^а-яa-z0-9])дом[ау](?![а-яa-z0-9])|коттедж|особняк|участ|сот(ки|ок)(?![а-яa-z0-9])|офис|помещен|склад/.test(t);
    if (home) {
      var isHouse = /коттедж|особняк|(?:^|[^а-яa-z0-9])дом(?![а-яa-z0-9])|(?:^|[^а-яa-z0-9])дома(?![а-яa-z0-9])|(?:^|[^а-яa-z0-9])дом[ау](?![а-яa-z0-9])/.test(t) && !/квартир/.test(t), kind = /участ|сот(ки|ок)(?![а-яa-z0-9])/.test(t) && !isHouse ? 'land' : (/офис|помещен|склад|магазин/.test(t) ? 'com' : (/коттедж|особняк|(?:^|[^а-яa-z0-9])дом(?![а-яa-z0-9])|(?:^|[^а-яa-z0-9])дома(?![а-яa-z0-9])|(?:^|[^а-яa-z0-9])дом[ау](?![а-яa-z0-9])/.test(t) && !/квартир/.test(t) ? 'house' : (/комнат[уа](?![а-яa-z0-9])/.test(t) && !/квартир/.test(t) ? 'room' : 'flat')));
      if (want || buy) { add('Ищу жильё', buy ? 'Куплю' : 'Сниму', 8); }
      else if (rent) { add('Аренда от хозяев', kind === 'com' ? 'Офисы и магазины' : (kind === 'house' ? 'Дома' : (kind === 'room' ? 'Комнаты' : (/посуточ/.test(t) ? 'Посуточно' : 'Квартиры надолго'))), 8); }
      else if (sell || !/ремонт|уборк|мебел/.test(t)) { add('Продажа от хозяев', { land: 'Участки', com: 'Коммерческая недвижимость', house: 'Дома и коттеджи', flat: 'Квартиры', room: 'Квартиры' }[kind], sell ? 8 : 4); }
    }
    if (/телефон|айфон|iphone|смартфон|самсунг|samsung|сяоми|xiaomi|редми|redmi|хонор|honor|хуавей|huawei|галакси/.test(t) && !/ремонт/.test(t)) { add('Смартфоны и гаджеты', 'Смартфоны', 7); }
    if (/ищу\s+работ|резюме|ищу\s+подработ/.test(t)) { add('Ищу работу', '', 9); }
    if (/(требует|требуют|ищем|ищу|нужен|нужна|нужны|вакансия|на работу)\s*(\S+\s+){0,2}(сотрудник|продав|водител|повар|официант|кассир|бухгалтер|менеджер|охранник|уборщи|рабочи|мастер|администратор|няня|курьер|грузчик|программист|дизайнер|парикмахер)/.test(t) && !/ищу\s+работ/.test(t)) { add('Ищу сотрудников', '', 9); }
    if (/попутчик|попутк|еду\s+(в|из|до)|поеду|едем\s+(в|из)|ищу\s+машину\s+до|возьму\s+пассажир/.test(t)) { add('Попутчики', '', 9); }
    var pet = /котен|котят|кошк|(?:^|[^а-яa-z0-9])кот(?![а-яa-z0-9])|собак|щен|(?:^|[^а-яa-z0-9])пес(?![а-яa-z0-9])|(?:^|[^а-яa-z0-9])пса(?![а-яa-z0-9])|попуга|хомяк|кролик|черепах/.test(t);
    if (pet && /отдам|отдаю|возьм|в\s+добрые|пристро|потерял|нашл|найден|пропал/.test(t)) { add('Забота о питомцах', 'Отдам и возьму в добрые руки', 9); }
    else if (/отдам|отдаю|даром|бесплатно\s+отда/.test(t)) { add('Отдам даром и помощь', 'Отдам даром', 7); }
    if (!pet && /потерял|потеряла|нашел|нашла|найден[аоы]?(?![а-яa-z0-9])|пропал/.test(t)) { add('Отдам даром и помощь', 'Потеряно и найдено', 8); }
    return B;
  }
  function shelf(text, groups) {
    var t = norm(text), tw = words(text), best = null, B = boosts(t);
    groups.forEach(function (g) {
      (g.s || []).forEach(function (c) {
        var cs = 0; words(c.n).forEach(function (w) { if (has(tw, w)) { cs += 2; } }); words(g.n).forEach(function (w) { if (has(tw, w)) { cs += 1; } });
        B.forEach(function (b) { if (b[0] === c.n) { cs += b[2]; } });
        (c.u || []).forEach(function (u) {
          var us = 0; words(u.n).forEach(function (w) { if (has(tw, w)) { us += 3; } }); B.forEach(function (b) { if (b[0] === c.n && b[1] === u.n) { us += 4; } });
          var s = cs + us; if (!best || s > best.s) { best = { g: g, c: c, u: us > 0 || c.u.length === 1 ? u : null, s: s }; }
        });
      });
    });
    return best && best.s >= 3 ? best : null;
  }

  /* ---------- ответы опросника ---------- */
  function fill(text, form, F) {
    var ans = {}, guess = {}, out = { ans: ans, guess: guess, n: 0 }; if (!form) { return out; }
    var p = price(text);
    form.q.forEach(function (q) {
      var v = null;
      if (q.t === 'price') { if (p) { if (p.deal) { out.deal = true; } else { out.price = p.price; if (p.cur) { out.cur = p.cur; } } out.n += 1; } return; }
      if (q.t === 'year') { v = year(text); }
      else if (q.t === 'color') { v = color(text, F.colors); }
      else if (q.t === 'num') { v = numFor(q, text); }
      else if (q.t === 'pick') {
        if (q.k === 'Марка') { v = alias(text, BRAND, q.o) || (q.o.indexOf('Toyota') >= 0 ? byModel(text, F) : null) || option(plain(text), q.o); }
        else if (q.dep) { var l = q.map[ans[q.dep]]; if (l) { v = alias(text, MODEL, l.slice().sort(function (a, b) { return b.length - a.length; })) || option(plain(text), l); } }
        else if (q.k === 'Кто' && q.o.indexOf('Кошка') >= 0) { var tp = norm(text); v = /кот|кош/.test(tp) ? 'Кошка' : (/собак|щен|(?:^|[^а-яa-z0-9])пес|(?:^|[^а-яa-z0-9])пса(?![а-яa-z0-9])/.test(tp) ? 'Собака' : (/попуга|птиц|канарей/.test(tp) ? 'Птица' : (/рыбк/.test(tp) ? 'Рыбки' : (/хомяк|крыс|мыш|кролик|морск/.test(tp) ? 'Грызун' : null)))); }
        else if (q.k === 'Состояние' && /как\s+нов/.test(norm(text)) && q.o.some(function (o) { return /^Как нов/.test(o); })) { v = q.o.filter(function (o) { return /^Как нов/.test(o); })[0]; }
        else if (q.k === 'Состояние' && /(?:^|[^а-яa-z0-9])нов(ый|ая|ое|ые)(?![а-яa-z0-9])/.test(norm(text)) && q.o.some(function (o) { return /^Нов/.test(o); })) { v = q.o.filter(function (o) { return /^Нов/.test(o); })[0]; }
        else if (q.k === 'Комнат') { v = countFor(q, text, /(\d)\s*-?\s*(?:х\s*)?(?:комн|комнат)/); }
        else if (q.k === 'Этаж') { v = countFor(q, text, /(\d{1,2})\s*-?\s*(?:й|ом|м)?\s*этаж|этаж\w*\s*(\d{1,2})/) || (function () { var m = /этаж\w*\s*(\d{1,2})/.exec(norm(text)); return m ? countFor(q, 'x ' + m[1] + ' этаж', /(\d{1,2}) этаж/) : null; }()); }
        else if (q.k === 'Мест') { v = countFor(q, text, /(\d)\s*(?:свободн\w*\s*)?мест/); }
        else if (q.k === 'Память') { var mm = /(\d{2,4})\s*(гб|гиг|gb|г(?![а-яa-z0-9]))|(\d)\s*(тб|терабайт)/.exec(norm(text)); if (mm) { var s = mm[1] ? mm[1] + ' ГБ' : mm[3] + ' ТБ'; v = q.o.indexOf(s) >= 0 ? s : null; } }
        else if (q.k === 'Откуда' || q.k === 'Куда') { var re = q.k === 'Откуда' ? /(?:^|[^а-яa-z0-9])из\s+([а-я]+)/ : /(?:(?:^|[^а-яa-z0-9])в|(?:^|[^а-яa-z0-9])до|(?:^|[^а-яa-z0-9])на)\s+([а-я]{4,})/, mc = re.exec(norm(text)); if (mc) { v = option(mc[1], q.o); } }
        else { v = option(text, q.o); }
      }
      else if (q.t === 'text') { var w = q.k === 'Марка' || q.k === 'Модель' ? '' : what(text); if (w) { guess[q.k] = w; } return; }
      if (v) { ans[q.k] = v; out.n += 1; }
    });
    return out;
  }
  var api = { shelf: shelf, fill: fill, price: price, year: year, nums: nums, what: what, lat: lat, found: found };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.APP_TELL = api; }
}(typeof window !== 'undefined' ? window : this));
