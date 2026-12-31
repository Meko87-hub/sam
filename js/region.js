/* Региональный слой. Всё, что зависит от страны: валюта, примерные цены, местные слова.
   Ядро приложения отсюда только читает; чтобы добавить страну, достаточно добавить запись сюда. */
(function () {
  'use strict';
  var BASE_PRICE = { 'Дом и ремонт': [90, 120, 150], 'Стройка и отделка': [200, 260, 320], 'Техника и электроника': [50, 60, 70], 'Авто': [60, 80, 100], 'Перевозки': [80, 110, 140],
    'Красота': [60, 90, 120], 'Здоровье': [100, 150, 200], 'Обучение': [50, 70, 100], 'Право и документы': [150, 200, 300], 'Финансы и бизнес': [150, 200, 300],
    'IT и дизайн': [200, 300, 400], 'События и досуг': [300, 400, 600], 'Семья и животные': [80, 100, 140], '': [100, 130, 170] };
  /* k — во сколько раз примерные цены отличаются от базовых; round — до какого числа округлять. */
  var REGIONS = {
    tm: { name: 'Туркменистан', money: ['манат', 'маната', 'манатов'], short: 'ман.', k: 1, round: 10 },
    ru: { name: 'Россия', money: ['рубль', 'рубля', 'рублей'], short: '₽', k: 25, round: 100 },
    kz: { name: 'Казахстан', money: ['тенге', 'тенге', 'тенге'], short: '₸', k: 140, round: 500 },
    uz: { name: 'Узбекистан', money: ['сум', 'сума', 'сумов'], short: 'сум', k: 3500, round: 5000 },
    kg: { name: 'Кыргызстан', money: ['сом', 'сома', 'сомов'], short: 'сом', k: 25, round: 100 },
    by: { name: 'Беларусь', money: ['рубль', 'рубля', 'рублей'], short: 'Br', k: 1, round: 5 },
    az: { name: 'Азербайджан', money: ['манат', 'маната', 'манатов'], short: '₼', k: 0.5, round: 5 },
    am: { name: 'Армения', money: ['драм', 'драма', 'драмов'], short: '֏', k: 110, round: 500 },
    tj: { name: 'Таджикистан', money: ['сомони', 'сомони', 'сомони'], short: 'сом.', k: 3, round: 10 }
  };
  /* Страна → валюта. Остальные страны мира — доллар: его понимают везде, а человек может выбрать другую валюту сам. */
  var MONEY = { TMT: 'Туркменистан', RUB: 'Россия', KZT: 'Казахстан', UZS: 'Узбекистан', AZN: 'Азербайджан', TRY: 'Турция', KGS: 'Кыргызстан', TJS: 'Таджикистан', BYN: 'Беларусь', AMD: 'Армения', GEL: 'Грузия', AED: 'ОАЭ', CNY: 'Китай', UAH: 'Украина', MDL: 'Молдова', GBP: 'Великобритания', INR: 'Индия', IRR: 'Иран', AFN: 'Афганистан', PKR: 'Пакистан', SAR: 'Саудовская Аравия', QAR: 'Катар', KWD: 'Кувейт', BHD: 'Бахрейн', OMR: 'Оман', JOD: 'Иордания', IQD: 'Ирак', ILS: 'Израиль|Палестина', EGP: 'Египет', MAD: 'Марокко', TND: 'Тунис', DZD: 'Алжир', JPY: 'Япония', KRW: 'Южная Корея', MNT: 'Монголия', THB: 'Таиланд', VND: 'Вьетнам', IDR: 'Индонезия', MYR: 'Малайзия', SGD: 'Сингапур', PHP: 'Филиппины', LKR: 'Шри-Ланка', NPR: 'Непал', BDT: 'Бангладеш', PLN: 'Польша', CZK: 'Чехия', HUF: 'Венгрия', RON: 'Румыния', RSD: 'Сербия', MKD: 'Северная Македония', ALL: 'Албания', BAM: 'Босния и Герцеговина', CHF: 'Швейцария|Лихтенштейн', SEK: 'Швеция', NOK: 'Норвегия', DKK: 'Дания', ISK: 'Исландия', CAD: 'Канада', AUD: 'Австралия|Кирибати|Науру|Тувалу', NZD: 'Новая Зеландия', MXN: 'Мексика', BRL: 'Бразилия', ARS: 'Аргентина', CLP: 'Чили', COP: 'Колумбия', PEN: 'Перу', ZAR: 'ЮАР', NGN: 'Нигерия', KES: 'Кения', ETB: 'Эфиопия', GHS: 'Гана', TZS: 'Танзания', UGX: 'Уганда', MVR: 'Мальдивы', EUR: 'Австрия|Андорра|Бельгия|Болгария|Ватикан|Германия|Греция|Ирландия|Испания|Италия|Кипр|Косово|Латвия|Литва|Люксембург|Мальта|Монако|Нидерланды|Португалия|Сан-Марино|Словакия|Словения|Финляндия|Франция|Хорватия|Черногория|Эстония' }, BYLAND = {};
  Object.keys(MONEY).forEach(function (c) { MONEY[c].split('|').forEach(function (n) { BYLAND[n] = c; }); });
  /* порядок в списках: своя валюта первой, за ней ходовые */
  var COMMON = ['USD', 'EUR', 'TMT', 'RUB', 'KZT', 'UZS', 'AZN', 'TRY', 'CNY', 'AED', 'KGS', 'TJS', 'BYN', 'AMD', 'GEL'];
  /* страна из учётной записи; пока её не знаем — страна из прежних настроек */
  function land() {
    var p = null; try { p = JSON.parse(window.localStorage.getItem('me.place') || 'null'); } catch (e) { p = null; }
    var n = (p && p.country) || ''; return n && window.APP_WORLD ? (window.APP_WORLD.country(n) || n) : n;
  }
  function curOf(country) { return BYLAND[country] || 'USD'; }
  function cur() { var n = land(); return n ? curOf(n) : (current === 'xx' ? 'USD' : curOf(REGIONS[current].name)); }
  var current = 'tm';
  try { var saved = window.localStorage.getItem('app.region'); if (saved && (REGIONS[saved] || saved === 'xx')) { current = saved; } } catch (e) { /* хранилище недоступно */ }
  REGIONS.xx = { name: '', money: ['доллар', 'доллара', 'долларов'], short: '$', k: 0.3, round: 5 };      // страны, которых нет в списке выше
  function idOf(country) { var hit = 'xx'; Object.keys(REGIONS).forEach(function (id) { if (REGIONS[id].name && REGIONS[id].name === country) { hit = id; } }); return hit; }
  (function () { var n = land(); if (n) { current = idOf(n); } }());
  function region() { return REGIONS[current]; }
  function plural(n, forms) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) { return forms[2]; }
    if (b === 1) { return forms[0]; }
    if (b >= 2 && b <= 4) { return forms[1]; }
    return forms[2];
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  window.APP_REGION = {
    id: function () { return current; },
    name: function () { return land() || region().name; },
    /* валюта человека, валюта страны, список для выбора, подпись у цены */
    cur: cur, curOf: curOf,
    curs: function (also) { var out = [cur()]; [also].concat(COMMON).forEach(function (c) { if (c && out.indexOf(c) < 0) { out.push(c); } }); return out; },
    sign: function (c) { c = c || 'TMT'; return c === 'TMT' && cur() === 'TMT' ? 'ман.' : c; },
    /* «манат» в Баку и «рубль» в Минске — другие деньги, чем в Ашхабаде и Москве */
    heard: function (c) { var my = cur(); return (c === 'TMT' && my === 'AZN') || (c === 'RUB' && my === 'BYN') ? my : c; },
    land: function (country) { if (country) { current = idOf(country); try { window.localStorage.setItem('app.region', current); } catch (e) { /* не сохранилось */ } } },
    set: function (id) { if (REGIONS[id]) { current = id; try { window.localStorage.setItem('app.region', id); } catch (e) { /* не сохранилось */ } } },
    list: function () { return Object.keys(REGIONS).filter(function (id) { return id !== 'xx'; }).map(function (id) { return { id: id, name: REGIONS[id].name }; }); },
    /* «120 манатов», «1 манат», «2 500 рублей» */
    money: function (n) { return fmt(n) + ' ' + plural(n, region().money); },
    short: function (n) { return fmt(n) + ' ' + region().short; },
    /* Примерные цены для пробного режима: три уровня по группе профессий. */
    prices: function (group) {
      var r = region(), base = BASE_PRICE[group] || BASE_PRICE[''];
      return base.map(function (p) { return Math.max(r.round, Math.round(p * r.k / r.round) * r.round); });
    }
  };
})();
