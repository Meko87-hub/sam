/* Подсказка первого входа: три понятных дела вместо пустого «а что здесь делать?».
   Показывается один раз после регистрации (когда имя уже заполнено), по ссылке ?hello=1 и кнопкой «Помощь» на ноутбуке. */
(function () {
  'use strict';
  var box = null, last = null;
  function $(id) { return document.getElementById(id); }
  function el(t, c, x) { var n = document.createElement(t); if (c) { n.className = c; } if (x !== undefined) { n.textContent = x; } return n; }
  function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null) { window.localStorage.removeItem(k); } else { window.localStorage.setItem(k, v); } } catch (e) { /* закрыто */ } }
  function hasBiz() { var B = window.APP_BIZ; return B && B.pages ? (B.pages() || []) : []; }
  function close() { if (!box || box.hidden) { return; } box.hidden = true; set('hello.seen', '1'); set('hello.due', null); document.removeEventListener('keydown', key, true); if (last && last.focus) { try { last.focus(); } catch (e) { /* узла уже нет */ } } }
  function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }
  function card(pic, title, text, go, onTap) {
    var b = el('button', 'hlo-card'); b.type = 'button'; var ph = el('span', 'hlo-pic'), im = el('img'); im.alt = ''; im.decoding = 'async'; im.src = pic; im.onerror = function () { ph.classList.add('none'); im.remove(); }; ph.appendChild(im); b.appendChild(ph);
    var t = el('span', 'hlo-t'); t.appendChild(el('strong', '', title)); t.appendChild(el('span', '', text)); t.appendChild(el('em', '', go)); b.appendChild(t);
    b.addEventListener('click', function () { close(); window.setTimeout(onTap, 30); }); return b;
  }
  function show() {
    if (!box) { box = el('div', 'hlo'); box.id = 'hello'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'helloH'); box.addEventListener('click', function (e) { if (e.target === box) { close(); } }); document.body.appendChild(box); }
    box.textContent = ''; var w = el('div', 'hlo-box');
    var x = el('button', 'hlo-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть подсказку'); x.addEventListener('click', close); w.appendChild(x);
    var h = el('h2', '', 'Добро пожаловать в DaiFu'); h.id = 'helloH'; w.appendChild(h); w.appendChild(el('p', 'hlo-sub', 'Что вы хотите сделать? Нажмите на картинку — сразу откроется нужное место.'));
    var g = el('div', 'hlo-grid'), F = window.APP_FEED, pages = hasBiz(), web = document.documentElement.classList.contains('web');
    g.appendChild(card('img/hero/101.webp', 'Найти', 'Товары, еда, мастера, жильё и работа. Всё разложено по разделам с картинками.', 'Открыть каталог', function () { if (F) { F.go('new'); } }));
    g.appendChild(card('img/hero/147.webp', 'Продать или предложить услугу', 'Объявление за пару минут: фото, цена, пара слов. Бесплатно.', 'Подать объявление', function () { if (window.APP_ADS) { window.APP_ADS.open(); } }));
    g.appendChild(pages.length
      ? card('img/hero/113.webp', 'Моя бизнес-страница', 'Меню и цены, приём заказов, запись клиентов и доставка — в одном месте.', 'Открыть «' + (pages[0].name || 'страницу') + '»', function () { if (F) { F.go('me'); } window.APP_BIZ.view(pages[0]); })
      : card('img/hero/113.webp', 'Открыть бизнес-страницу', 'Для кафе, магазина, мастера или салона: меню и цены, заказы, запись и доставка.', 'Создать страницу · бесплатно', function () { if (F) { F.go('me'); } if (window.APP_BIZ && window.APP_BIZ.start) { window.APP_BIZ.start(); } }));
    w.appendChild(g);
    var f = el('div', 'hlo-foot'), skip = el('button', 'pf-ghost hlo-skip', 'Просто посмотреть'); skip.type = 'button'; skip.addEventListener('click', close); f.appendChild(skip);
    f.appendChild(el('small', '', web ? 'Подсказку можно открыть снова: кнопка «Помощь» вверху справа.' : 'Главные кнопки всегда внизу экрана: лента, объявления, чаты и ваша страница.')); w.appendChild(f);
    box.appendChild(w); last = document.activeElement; box.hidden = false; document.addEventListener('keydown', key, true); window.setTimeout(function () { var c = box.querySelector('.hlo-card'); if (c) { c.focus(); } }, 60);
  }
  /* показываем, когда человек уже вошёл, заполнил имя и ничего другого не открыто */
  function busy() { var ids = ['auth', 'meEdit', 'post', 'biz', 'perm'], i, n; for (i = 0; i < ids.length; i += 1) { n = $(ids[i]); if (n && !n.hidden) { return true; } } return !!document.querySelector('.sheet:not([hidden]), .pf-sheet:not([hidden])'); }
  function tick() { if (get('hello.due') !== '1') { return; } if (get('hello.seen') === '1') { set('hello.due', null); return; } var M = window.APP_ME; if (!M || !M.ready || !M.ready() || busy()) { window.setTimeout(tick, 1500); return; } show(); }
  window.addEventListener('sam:auth', function () { if (get('hello.seen') !== '1') { set('hello.due', '1'); window.setTimeout(tick, 1200); } });
  window.addEventListener('load', function () { if (/[?&]hello=1(&|$)/.test(window.location.search)) { window.setTimeout(show, 900); return; } window.setTimeout(tick, 1800); });
  window.APP_HELLO = { show: show, close: close };
}());
