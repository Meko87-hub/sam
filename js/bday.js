/* День рождения: поле на своей странице. Хранится на сервере отдельно от страницы; год никто, кроме хозяина, не видит. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, $ = function (id) { return document.getElementById(id); };
  if (!$('meBdayBox')) { return; }
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var HINT = $('meBdayNote').textContent, timer = 0, loaded = false, last = '';
  var D = $('meBdayD'), M = $('meBdayM'), Y = $('meBdayY'), SW = $('meBdayShow');
  for (var i = 1; i <= 31; i += 1) { var o = document.createElement('option'); o.value = String(i); o.textContent = String(i); D.appendChild(o); }
  MONTHS.forEach(function (name, k) { var o = document.createElement('option'); o.value = String(k + 1); o.textContent = name; M.appendChild(o); });

  function note(t, kind) { var n = $('meBdayNote'); n.textContent = t || HINT; n.className = kind || ''; }
  function shown() { return SW.getAttribute('aria-checked') === 'true'; }
  function key() { return [D.value, M.value, Y.value, shown()].join('|'); }
  function days(m, y) { return new Date(y || 2000, m, 0).getDate(); }   // без года считаем год високосным: 29 февраля можно

  function save() {
    window.clearTimeout(timer);
    var d = +D.value, m = +M.value, ys = Y.value.trim(), y = ys ? +ys : null;
    if (!d && !m && !ys) {
      if (!last || last.indexOf('||') === 0) { note(''); return; }
      timer = window.setTimeout(function () { SRV.birthdayClear().then(function () { last = key(); note('День рождения убран.', 'ok'); }).catch(fail); }, 500); return;
    }
    if (!d || !m) { note('Выберите день и месяц.'); return; }
    if (d > days(m, y)) { note('В этом месяце нет такого дня.', 'warn'); return; }
    if (ys && (!/^\d{4}$/.test(ys) || y < 1900 || y > new Date().getFullYear())) { note(ys.length < 4 ? 'Год — четыре цифры. Можно оставить пустым.' : 'Проверьте год.', ys.length < 4 ? '' : 'warn'); return; }
    if (key() === last) { return; }
    var k = key();
    timer = window.setTimeout(function () {
      note('Сохраняем…');
      SRV.birthdaySet(d, m, y, shown()).then(function () {
        last = k;
        note(shown() ? 'Сохранено: ' + d + ' ' + MONTHS[m - 1] + '. В этот день друзья и подписчики увидят ваш праздник.' : 'Сохранено: ' + d + ' ' + MONTHS[m - 1] + '. День скрыт, его не увидит никто.', 'ok');
      }).catch(fail);
    }, 600);
  }
  function fail(e) {
    if (e && e.noFn) { note('День рождения заработает после обновления базы.', 'warn'); return; }
    var t = String((e && e.message) || '');
    note(/18/.test(t) ? 'DaiFu — для тех, кому есть 18 лет. Проверьте год.' : (/зарегистр/i.test(t) ? 'Сначала зарегистрируйтесь, потом укажите день рождения.' : (/календар/.test(t) ? 'В этом месяце нет такого дня.' : 'Не сохранилось. Проверьте связь и попробуйте ещё раз.')), 'warn');
  }
  function load() {
    if (!ONLINE) { $('meBdayBox').hidden = true; return; }
    if (loaded || !SRV.birthdayMine) { return; }
    loaded = true;
    SRV.birthdayMine().then(function (b) {
      if (!b) { last = key(); return; }
      D.value = String(b.d); M.value = String(b.m); Y.value = b.y ? String(b.y) : ''; SW.setAttribute('aria-checked', b.show ? 'true' : 'false'); last = key();
    }).catch(function (e) { loaded = false; if (e && e.noFn) { note('День рождения заработает после обновления базы.', 'warn'); } });
  }
  D.addEventListener('change', save); M.addEventListener('change', save);
  Y.addEventListener('input', function () { var v = this.value.replace(/\D/g, '').slice(0, 4); if (v !== this.value) { this.value = v; } save(); });
  SW.addEventListener('click', function () { SW.setAttribute('aria-checked', shown() ? 'false' : 'true'); save(); });

  /* ---------- у кого сегодня праздник ---------- */
  var list = [], ids = {}, at = 0, day = '', card = null, cardTimer = 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function todayKey() { var t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); }
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsPut(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* нет места */ } }
  function busy() {   // не лезем поверх входа, замка и открытых окон
    if (document.documentElement.classList.contains('locked') || document.documentElement.classList.contains('au-open')) { return true; }
    var a = $('auth'); return !!(a && !a.hidden);
  }
  function hideCard() { window.clearTimeout(cardTimer); if (card) { card.classList.remove('on'); var c = card; card = null; window.setTimeout(function () { if (c.parentNode) { c.parentNode.removeChild(c); } }, 300); } }
  function showCard(fresh) {
    if (!fresh.length || card) { return; }
    if (busy()) { window.setTimeout(function () { if (day === todayKey()) { showCard(fresh); } }, 4000); return; }
    var p = fresh[0], more = fresh.length - 1;
    card = el('div', 'bd-card'); card.id = 'bdCard'; card.setAttribute('role', 'status');
    var a = el('button', 'bd-ava'); a.type = 'button'; a.setAttribute('aria-label', 'Открыть чат и поздравить');
    if (p.photo) { a.style.backgroundImage = 'url("' + String(p.photo).replace(/"/g, '') + '")'; } else { a.textContent = (p.name || '?').slice(0, 1).toUpperCase(); }
    var mid = el('div', 'bd-mid');
    mid.appendChild(el('strong', '', (p.name || '@' + p.handle) + (more ? ' и ещё ' + more : '') + (more ? ' сегодня отмечают день рождения' : ' сегодня отмечает день рождения')));
    mid.appendChild(el('span', '', more ? 'Поздравьте их лично — это приятно.' : (p.friend ? 'Ваш друг. Поздравьте лично — это приятно.' : 'Вы подписаны. Поздравьте лично — это приятно.')));
    var go = el('button', 'bd-go', 'Поздравить'); go.type = 'button'; go.id = 'bdGo';
    var x = el('button', 'bd-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть');
    /* «Поздравить»: открываем чат и сразу выбор открытки ко дню рождения */
    var open = function () {
      hideCard(); if (!window.APP_CHAT) { return; } if (more) { window.APP_CHAT.open(); return; }
      window.APP_CHAT.openWith(p); var tries = 0, t = window.setInterval(function () { tries += 1; if (window.APP_CHAT.chatOpen()) { window.clearInterval(t); window.APP_CHAT.card(); } else if (tries > 25) { window.clearInterval(t); } }, 200);
    };
    a.addEventListener('click', open); go.addEventListener('click', open); x.addEventListener('click', hideCard);
    card.appendChild(a); card.appendChild(mid); card.appendChild(go); card.appendChild(x);
    document.body.appendChild(card); window.setTimeout(function () { if (card) { card.classList.add('on'); } }, 30);
    cardTimer = window.setTimeout(hideCard, 12000);
    lsPut('bday.told', todayKey() + ':' + list.map(function (q) { return q.id; }).join(','));
  }
  /* Спрашиваем сервер не чаще раза в 10 минут; новый день — список заново. */
  function refresh(force) {
    if (!ONLINE || !SRV.birthdaysToday) { return Promise.resolve(list); }
    var k = todayKey(); if (k !== day) { day = k; list = []; ids = {}; at = 0; }
    if (!force && at && Date.now() - at < 600000) { return Promise.resolve(list); }
    at = Date.now();
    return SRV.birthdaysToday().then(function (rows) {
      var was = Object.keys(ids).join(',');
      list = rows || []; ids = {}; list.forEach(function (p) { ids[p.id] = true; });
      if (Object.keys(ids).join(',') !== was && window.APP_CHAT && window.APP_CHAT.redraw) { window.APP_CHAT.redraw(); }
      /* карточку показываем один раз за день; появился новый именинник — покажем ещё раз только про него */
      var told = lsGet('bday.told') || '', seen = told.indexOf(k + ':') === 0 ? told.slice(k.length + 1).split(',') : [];
      showCard(list.filter(function (p) { return seen.indexOf(p.id) < 0; }));
      return list;
    }).catch(function () { return list; });
  }
  window.APP_BDAY = { load: load, months: MONTHS, today: function () { return day === todayKey() ? list : []; }, is: function (id) { return day === todayKey() && !!ids[id]; }, refresh: refresh, _hide: hideCard };
  /* при запуске: чуть позже, чтобы не мешать открытию; и когда вернулись в приложение */
  window.setTimeout(function () { refresh(); }, 2500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { refresh(); } });

}());
