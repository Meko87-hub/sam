/* Защита от мошенников: карточка «кто это» с датами. Показывается у владельца канала и когда незнакомый человек пишет первым.
   Данные: db/30-trust.txt (функция person_trust). Даты ставит база, подделать их нельзя. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function days(iso) { return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null; }
  function ago(iso) {
    var d = days(iso); if (d === null) { return ''; }
    if (d < 1) { return 'сегодня'; } if (d < 2) { return 'вчера'; } if (d < 31) { return d + ' дн. назад'; }
    var m = Math.floor(d / 30.4); if (m < 12) { return m + ' мес. назад'; }
    var y = Math.floor(d / 365); return y + ' ' + (y === 1 ? 'год' : (y < 5 ? 'года' : 'лет')) + ' назад';
  }
  function date(iso) { var d = new Date(iso), M = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']; return d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear(); }
  /* Строки с фактами и, если есть повод, жёлтое предупреждение. */
  function facts(t) {
    var out = { rows: [], warn: '' }; if (!t || !t.since) { return out; }
    var age = days(t.since), n = days(t.name_at), f = days(t.photo_at);
    out.rows.push(['В приложении', 'с ' + date(t.since) + (age < 31 ? ' (' + ago(t.since) + ')' : '')]);
    out.rows.push(['Имя', t.name_at ? 'менял(а) ' + ago(t.name_at) : 'не менялось']);
    out.rows.push(['Фото', t.photo_at ? 'менял(а) ' + ago(t.photo_at) : 'не менялось']);
    var why = [];
    if (age < 14) { why.push('профиль создан недавно'); }
    if (n !== null && n < 14) { why.push('имя изменено недавно'); }
    if (f !== null && f < 14) { why.push('фото изменено недавно'); }
    if (why.length) { out.warn = 'Осторожно: ' + why.join(', ') + '. Не переводите деньги и не сообщайте коды незнакомым.'; }
    return out;
  }
  /* Карточка человека: имя, факты, кнопка «Открыть страницу». title — подпись сверху («Владелец»). */
  function card(personId, title, noPage) {
    var box = el('div', 'tr-box'); box.setAttribute('data-person', personId);
    var head = el('div', 'tr-head'); head.appendChild(el('span', 'tr-cap', title || 'Кто это')); var name = el('strong', '', '…'); head.appendChild(name); box.appendChild(head);
    var list = el('div', 'tr-rows'); box.appendChild(list);
    var warn = el('p', 'tr-warn'); warn.hidden = true; box.appendChild(warn);
    var person = null, open = el('button', 'tr-open', 'Открыть страницу'); open.type = 'button'; open.hidden = true;
    open.addEventListener('click', function (e) { e.stopPropagation(); if (person && window.APP_ME && window.APP_ME.show) { box.dispatchEvent(new CustomEvent('trust:open', { bubbles: true })); window.APP_ME.show(person); } });
    box.appendChild(open);
    if (!SRV || !SRV.person) { return box; }
    SRV.person(personId).then(function (p) { if (!p) { name.textContent = 'Страница не найдена'; return; } person = p; name.textContent = p.name + (p.handle ? '  @' + p.handle : ''); open.hidden = !!noPage; }).catch(function () { name.textContent = 'Нет связи'; });
    SRV.personTrust(personId).then(function (t) {
      var f = facts(t); f.rows.forEach(function (r) { var row = el('div', 'tr-row'); row.appendChild(el('span', '', r[0])); row.appendChild(el('b', '', r[1])); list.appendChild(row); });
      if (f.warn) { warn.textContent = f.warn; warn.hidden = false; box.classList.add('warn'); }
    }).catch(function () { /* до файла 30 показываем только имя и страницу */ });
    return box;
  }
  window.APP_TRUST = { card: card, facts: facts, ago: ago };
}());
