/* ДайФу · часы работы: выбор кнопками вместо текста и крупный показ на странице.
   Хранится обычной строкой (поле hours, до 80 знаков), чтобы не менять базу:
   «Каждый день · 09:00–23:00», «Пн–Сб · 09:00–19:00», «Пн, Ср, Пт · 10:00–18:00», «Каждый день · круглосуточно». */
(function () {
  'use strict';
  var D = [[1, 'Пн'], [2, 'Вт'], [3, 'Ср'], [4, 'Чт'], [5, 'Пт'], [6, 'Сб'], [0, 'Вс']], ORDER = [1, 2, 3, 4, 5, 6, 0];
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x !== undefined) { e.textContent = x; } return e; }
  function pad(n) { return ('0' + n).slice(-2); }
  function name(d) { return D.filter(function (x) { return x[0] === d; })[0][1]; }
  function sortDays(a) { return ORDER.filter(function (d) { return a.indexOf(d) >= 0; }); }
  function daysText(a) {
    a = sortDays(a); if (a.length === 7) { return 'Каждый день'; } if (!a.length) { return ''; }
    var idx = a.map(function (d) { return ORDER.indexOf(d); }), run = idx.every(function (v, i) { return i === 0 || v === idx[i - 1] + 1; });
    return run && a.length > 2 ? name(a[0]) + '–' + name(a[a.length - 1]) : a.map(name).join(', ');
  }
  function format(v) { if (!v || !v.days || !v.days.length) { return ''; } return daysText(v.days) + ' · ' + (v.all ? 'круглосуточно' : v.from + '–' + v.to); }
  function tm(h, m) { h = +h; m = +(m || 0); if (!(h >= 0 && h <= 24) || !(m >= 0 && m < 60)) { return ''; } if (h === 24) { h = 0; } return pad(h) + ':' + pad(m); }
  /* разбор строки; старый свободный текст («каждый день 9–21», «9:00_23») понимаем как можем */
  function parse(s) {
    s = String(s || '').trim(); if (!s) { return null; } var low = s.toLowerCase(), days = [], m, i, a, b;
    var short = { 'пн': 1, 'вт': 2, 'ср': 3, 'чт': 4, 'пт': 5, 'сб': 6, 'вс': 0 };
    m = /(пн|вт|ср|чт|пт|сб|вс)\s*[–—-]\s*(пн|вт|ср|чт|пт|сб|вс)/.exec(low);
    if (m) { a = ORDER.indexOf(short[m[1]]); b = ORDER.indexOf(short[m[2]]); for (i = a; i <= b; i += 1) { days.push(ORDER[i]); } }
    else { Object.keys(short).forEach(function (k) { if (new RegExp('(^|[^а-яё])' + k + '([^а-яё]|$)').test(low)) { days.push(short[k]); } }); }
    if (/будн/.test(low) && !days.length) { days = [1, 2, 3, 4, 5]; }
    if (!days.length) { days = [1, 2, 3, 4, 5, 6, 0]; }
    if (/круглосуточ|24\s*час|24\/7/.test(low)) { return { days: sortDays(days), all: true, from: '00:00', to: '00:00' }; }
    m = /(\d{1,2})(?:[:.](\d{2}))?\s*(?:[–—_-]|до)\s*(\d{1,2})(?:[:.](\d{2}))?/.exec(low.replace(/^.*?·/, '').replace(/с\s+(?=\d)/, ''));
    if (!m) { return null; } var f = tm(m[1], m[2]), t = tm(m[3], m[4]); if (!f || !t) { return null; }
    return { days: sortDays(days), all: false, from: f, to: t };
  }
  function mins(t) { return +t.slice(0, 2) * 60 + +t.slice(3); }
  /* открыто ли сейчас — по часам устройства; следующее открытие для подписи */
  function state(v, now) {
    now = now || new Date(); var d = now.getDay(), m = now.getHours() * 60 + now.getMinutes(), y = (d + 6) % 7;
    if (v.all) { if (v.days.indexOf(d) >= 0) { return { open: true, text: 'Открыто' }; } }
    else {
      var f = mins(v.from), t = mins(v.to), night = t <= f;
      if (v.days.indexOf(d) >= 0 && (night ? m >= f : (m >= f && m < t))) { return { open: true, text: 'Открыто до ' + v.to }; }
      if (night && v.days.indexOf(y) >= 0 && m < t) { return { open: true, text: 'Открыто до ' + v.to }; }
      if (v.days.indexOf(d) >= 0 && m < f) { return { open: false, text: 'Закрыто · откроется в ' + v.from }; }
    }
    var i, nd; for (i = 1; i <= 7; i += 1) { nd = (d + i) % 7; if (v.days.indexOf(nd) >= 0) { return { open: false, text: 'Закрыто · откроется ' + (i === 1 ? 'завтра' : 'в ' + name(nd).toLowerCase()) + (v.all ? '' : ' в ' + v.from) }; } }
    return { open: false, text: 'Закрыто' };
  }
  var CLOCK = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M24 13v11l7 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="2" fill="currentColor"/></svg>';
  /* крупный показ на странице: значок часов, время, дни, «Открыто / Закрыто» */
  function view(text) {
    var v = parse(text), box = el('div', 'hr-view'); if (!String(text || '').trim()) { return null; }
    var ic = el('span', 'hr-ic'); ic.innerHTML = CLOCK; box.appendChild(ic);
    var mid = el('span', 'hr-mid');
    if (!v) { mid.appendChild(el('b', 'hr-raw', text)); box.appendChild(mid); box.setAttribute('aria-label', 'Часы работы: ' + text); return box; }
    mid.appendChild(el('b', '', v.all ? 'Круглосуточно' : v.from + ' – ' + v.to)); mid.appendChild(el('span', '', daysText(v.days))); box.appendChild(mid);
    var s = state(v), pill = el('em', 'hr-pill' + (s.open ? ' open' : ''), s.text); box.appendChild(pill);
    box.classList.toggle('open', s.open); box.setAttribute('aria-label', 'Часы работы: ' + format(v) + '. ' + s.text);
    return box;
  }
  /* компактная строка под названием страницы: значок часов, «Открыто до 23:00», время и дни мелко */
  function chip(text) {
    if (!String(text || '').trim()) { return null; } var v = parse(text), box = el('div', 'hr-chipline'), ic = el('span', 'hr-ci'); ic.innerHTML = CLOCK; box.appendChild(ic);
    if (!v) { box.appendChild(el('span', 'hr-ct', text)); box.setAttribute('aria-label', 'Часы работы: ' + text); return box; }
    var s = state(v); box.classList.toggle('open', s.open); box.appendChild(el('b', '', s.text)); box.appendChild(el('span', 'hr-ct', (v.all ? 'круглосуточно' : v.from + '–' + v.to) + ' · ' + daysText(v.days).toLowerCase()));
    box.setAttribute('aria-label', 'Часы работы: ' + format(v) + '. ' + s.text); return box;
  }
  /* выбор кнопками. value — строка; onChange(строка) зовётся при каждом изменении */
  function picker(value, onChange, opt) {
    opt = opt || {}; var v = parse(value) || { days: [1, 2, 3, 4, 5, 6, 0], all: false, from: '09:00', to: '18:00' }, custom = [7, 5, 6].indexOf(v.days.length) < 0 || (v.days.length === 5 && daysText(v.days) !== 'Пн–Пт') || (v.days.length === 6 && daysText(v.days) !== 'Пн–Сб');
    var box = el('div', 'hr-pick');
    function emit() { if (onChange) { onChange(format(v)); } }
    function draw() {
      box.textContent = '';
      box.appendChild(el('span', 'hr-l', 'Дни'));
      var pr = el('div', 'hr-chips'); [['Каждый день', [1, 2, 3, 4, 5, 6, 0]], ['Пн–Пт', [1, 2, 3, 4, 5]], ['Пн–Сб', [1, 2, 3, 4, 5, 6]]].forEach(function (x) {
        var on = !custom && daysText(v.days) === x[0], b = el('button', 'hr-chip' + (on ? ' on' : ''), x[0]); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.addEventListener('click', function () { custom = false; v.days = x[1].slice(); draw(); emit(); }); pr.appendChild(b); });
      var cb = el('button', 'hr-chip' + (custom ? ' on' : ''), 'Свои дни'); cb.type = 'button'; cb.setAttribute('data-own', '1'); cb.setAttribute('aria-pressed', custom ? 'true' : 'false'); cb.addEventListener('click', function () { custom = true; draw(); }); pr.appendChild(cb); box.appendChild(pr);
      if (custom) { var dr = el('div', 'hr-chips hr-days'); D.forEach(function (x) { var on = v.days.indexOf(x[0]) >= 0, b = el('button', 'hr-chip day' + (on ? ' on' : ''), x[1]); b.type = 'button'; b.setAttribute('data-d', x[0]); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.addEventListener('click', function () { var i = v.days.indexOf(x[0]); if (i >= 0) { if (v.days.length === 1) { return; } v.days.splice(i, 1); } else { v.days.push(x[0]); } v.days = sortDays(v.days); draw(); emit(); }); dr.appendChild(b); }); box.appendChild(dr); }
      box.appendChild(el('span', 'hr-l', 'Время'));
      var tr = el('div', 'hr-time'), mk = function (val, lab, set) { var s = el('select'); s.setAttribute('aria-label', lab); var h, m, o, t; for (h = 0; h < 24; h += 1) { for (m = 0; m < 60; m += 30) { t = pad(h) + ':' + pad(m); o = document.createElement('option'); o.value = t; o.textContent = t; s.appendChild(o); } } if (!s.querySelector('option[value="' + val + '"]')) { o = document.createElement('option'); o.value = val; o.textContent = val; s.appendChild(o); } s.value = val; s.disabled = v.all; s.addEventListener('change', function () { set(s.value); emit(); sum.textContent = format(v); }); return s; };
      var sf = mk(v.from, 'Открытие', function (x) { v.from = x; }), st = mk(v.to, 'Закрытие', function (x) { v.to = x; }); sf.className = 'hr-from'; st.className = 'hr-to';
      tr.appendChild(el('i', '', 'с')); tr.appendChild(sf); tr.appendChild(el('i', '', 'до')); tr.appendChild(st); box.appendChild(tr);
      var ab = el('button', 'hr-chip all' + (v.all ? ' on' : ''), 'Круглосуточно'); ab.type = 'button'; ab.setAttribute('aria-pressed', v.all ? 'true' : 'false'); ab.addEventListener('click', function () { v.all = !v.all; draw(); emit(); }); box.appendChild(ab);
      var sum = el('p', 'hr-sum', format(v)); box.appendChild(sum);
    }
    draw(); if (opt.emitNow) { emit(); }
    return box;
  }
  window.APP_HOURS = { parse: parse, format: format, view: view, chip: chip, picker: picker, state: state, daysText: daysText };
}());
