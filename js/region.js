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
  var current = 'tm';
  try { var saved = window.localStorage.getItem('app.region'); if (saved && REGIONS[saved]) { current = saved; } } catch (e) { /* хранилище недоступно */ }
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
    name: function () { return region().name; },
    set: function (id) { if (REGIONS[id]) { current = id; try { window.localStorage.setItem('app.region', id); } catch (e) { /* не сохранилось */ } } },
    list: function () { return Object.keys(REGIONS).map(function (id) { return { id: id, name: REGIONS[id].name }; }); },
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
