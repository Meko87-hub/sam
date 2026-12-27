/* Открытие при запуске: каждый раз новая карточка об одном из разделов приложения.
   Правила: появляется сразу, не задерживает запуск; сама уходит через несколько секунд; касание мимо или «Пропустить» закрывает;
   не показывается, если человек пришёл по ссылке или уведомлению, ещё не вошёл или выключил её в настройках. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  function get(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* хранилище закрыто */ } }
  var PICS = { food: 13, grocery: 17, malls: 10, clothes: 15, beauty: 9, health: 8, home: 7, tech: 8, build: 8, masters: 8, auto: 8, realty: 8, gifts: 8, services: 8, sport: 8, fun: 8, kids: 8, jobs: 8, travel: 9, biz: 8, pets: 8, neighbors: 8 };
  function pic(id) { return PICS[id] ? 'img/tiles/' + id + '-' + (1 + Math.floor(Math.random() * PICS[id])) + '.webp' : ''; }
  /* Возможности приложения: о них человек сам не догадается. Идут вперемешку с разделами каталога. */
  var FEATURES = [
    { tag: 'Голосовой помощник', title: 'Скажите ДайФу, что нужно', text: 'Нажмите на светящуюся сферу и скажите: «найди пиццу» или «нужен сантехник». ДайФу сам откроет нужную полку.', orb: true, go: function () { var s = $('orbSphere'); if (s) { s.click(); } }, btn: 'Попробовать' },
    { tag: 'Общение', title: 'Каналы и группы', text: 'Читайте каналы города и общайтесь в группах по интересам. Создать свой канал может каждый.', pic: 'neighbors', go: function () { if (window.APP_ROOMS) { window.APP_ROOMS.open(); } } },
    { tag: 'Для вашей работы', title: 'Моё дело', text: 'Одна анкета — и у вас страница с услугами, ценами, фото и видео. Вас найдут те, кто рядом.', pic: 'biz', go: function () { if (window.APP_BIZ) { window.APP_BIZ.start(); } }, btn: 'Создать страницу' },
    { tag: 'Ваша страница', title: 'Альбомы', text: 'Собирайте фото и видео по темам: семья, путешествия, работа. Для каждого альбома вы решаете, кто его видит.', pic: 'travel', go: function () { if (window.APP_ME) { window.APP_ME.open(); } } },
    { tag: 'Объявления', title: 'Продать, купить, найти', text: 'Подайте объявление за минуту: откройте нужный подраздел и ответьте на пару вопросов.', pic: 'malls', go: function () { if (window.APP_COMM) { window.APP_COMM.open(); } }, btn: 'Открыть разделы' }
  ];
  function cards() {
    var list = [], groups = window.APP_COMM && window.APP_COMM.groups ? window.APP_COMM.groups() : [], f = 0;
    groups.forEach(function (g, i) {
      if (i % 3 === 0 && f < FEATURES.length) { list.push(FEATURES[f]); f += 1; }
      var names = (g.s || []).slice(0, 3).map(function (c) { return c.n; }).join(', ');
      list.push({ tag: 'Раздел', title: g.n, text: (g.s && g.s.length ? 'Внутри: ' + names + (g.s.length > 3 ? ' и ещё ' + (g.s.length - 3) : '') + '.' : 'Загляните в этот раздел.'), pic: g.id, color: g.c, go: function () { if (window.APP_COMM) { window.APP_COMM.mode(true); window.APP_COMM.shelf(g.id); } } });
    });
    while (f < FEATURES.length) { list.push(FEATURES[f]); f += 1; }
    return list;
  }
  var box = null, timer = 0, LIFE = 6000;
  function close() { window.clearTimeout(timer); if (!box) { return; } var b = box; box = null; b.classList.add('out'); window.setTimeout(function () { if (b.parentNode) { b.parentNode.removeChild(b); } }, 320); }
  function show(force) {
    var list = cards(); if (!list.length || box) { return false; }
    var at = (parseInt(get('intro.at', '0'), 10) || 0) % list.length, c = list[at]; set('intro.at', String(at + 1));
    box = el('div', 'in-wrap'); box.id = 'intro'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Новое в приложении: ' + c.title);
    var card = el('div', 'in-card'); if (c.color) { card.style.setProperty('--c', c.color); }
    var art = el('div', 'in-art');
    if (c.orb) { art.classList.add('in-sam'); art.appendChild(el('i', 'in-orb')); }
    else { var src = pic(c.pic); if (src) { var im = el('img'); im.alt = ''; im.decoding = 'async'; im.onerror = function () { art.classList.add('in-sam'); art.textContent = ''; art.appendChild(el('i', 'in-orb')); }; im.src = src; art.appendChild(im); } }
    art.appendChild(el('span', 'in-tag', c.tag)); card.appendChild(art);
    var t = el('div', 'in-text'); t.appendChild(el('strong', '', c.title)); t.appendChild(el('p', '', c.text)); card.appendChild(t);
    var bs = el('div', 'in-btns');
    var skip = el('button', 'in-skip', 'Пропустить'); skip.type = 'button'; skip.id = 'inSkip'; skip.addEventListener('click', close); bs.appendChild(skip);
    var go = el('button', 'in-go', c.btn || 'Открыть'); go.type = 'button'; go.id = 'inGo'; go.addEventListener('click', function () { close(); try { c.go(); } catch (e) { /* раздел не открылся — просто закрываем */ } }); bs.appendChild(go);
    card.appendChild(bs);
    var off = el('button', 'in-off', 'Не показывать при запуске'); off.type = 'button'; off.id = 'inOff';
    off.addEventListener('click', function () { set('intro.off', '1'); close(); if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast('Хорошо. Вернуть можно в настройках: «Открытия при запуске».'); } });
    card.appendChild(off);
    var bar = el('i', 'in-bar'); bar.style.animationDuration = LIFE + 'ms'; card.appendChild(bar);
    box.appendChild(card);
    box.addEventListener('click', function (e) { if (e.target === box) { close(); } });
    /* человек коснулся карточки — читает: само закрытие отменяется */
    card.addEventListener('pointerdown', function () { window.clearTimeout(timer); bar.style.animationPlayState = 'paused'; });
    ($('app') || document.body).appendChild(box);
    if (!force) { timer = window.setTimeout(close, LIFE); } else { bar.style.display = 'none'; }
    return true;
  }
  function allowed() {
    if (get('intro.off', '') === '1') { return false; }
    if (navigator.webdriver && get('intro.test', '') !== '1') { return false; }
    if (/[?&](r|room|ad|chat|p|shop|call)=/.test(window.location.search)) { return false; }   /* пришёл по ссылке или уведомлению — сразу к делу */
    var me = {}; try { me = JSON.parse(get('me.profile', '{}')) || {}; } catch (e) { me = {}; }
    if (!me.handle) { return false; }                                                        /* новичок сначала заполняет страницу */
    var a = $('auth'); if (a && !a.hidden) { return false; }
    if (document.querySelector('.page:not([hidden])')) { return false; }                     /* уже что-то открыто */
    try { if (window.sessionStorage.getItem('intro.done') === '1') { return false; } window.sessionStorage.setItem('intro.done', '1'); } catch (e) { /* без хранилища показываем */ }
    return true;
  }
  function start() { window.setTimeout(function () { if (allowed()) { show(false); } }, 700); }
  if (document.readyState === 'complete') { start(); } else { window.addEventListener('load', start); }
  window.APP_INTRO = { show: function () { return show(true); }, close: close, back: function () { if (box) { close(); return true; } return false; }, cards: cards };
})();
