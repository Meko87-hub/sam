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
    note(/18/.test(t) ? 'СЭМ — для тех, кому есть 18 лет. Проверьте год.' : (/зарегистр/i.test(t) ? 'Сначала зарегистрируйтесь, потом укажите день рождения.' : (/календар/.test(t) ? 'В этом месяце нет такого дня.' : 'Не сохранилось. Проверьте связь и попробуйте ещё раз.')), 'warn');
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
  window.APP_BDAY = { load: load, months: MONTHS };
}());
