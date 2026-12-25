/* Витрина красивых номеров. Короткие номера без кода страны и города: их легко запомнить и напечатать на вывеске.
   Покупка — по заявке: «Хочу этот номер» бронирует номер на 24 часа, оплату продавец получает сам, вне приложения,
   и после неё номер появляется в «Моих номерах». Приложение денег не принимает и не хранит.
   Пока продажа не открыта, витрину можно смотреть, а кнопка заявки подписана «Скоро». */
(function () {
  'use strict';
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text != null) { n.textContent = text; } return n; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  /* короткий номер читается группами: 77 777, 500 500, 1234 5678, 111 222 333 */
  function fmt(n) { n = String(n); if (n.length === 5) { return n.slice(0, 2) + ' ' + n.slice(2); } if (n.length === 8) { return n.slice(0, 4) + ' ' + n.slice(4); } return n.replace(/(\d)(?=(\d{3})+$)/g, '$1 '); }
  function money(p, cur) { var v = Number(p); return (Math.round(v) === v ? String(v) : v.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (cur || 'TMT'); }
  function until(iso) { var d = new Date(iso), p = function (x) { return String(x).padStart(2, '0'); }; return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' в ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  var page = null, q = '', tier = '', data = null, items = [], busy = false, seekT = 0, askN = 0;

  function build() {
    page = el('section', 'ppl pv nsh'); page.id = 'numShop'; page.hidden = true;
    var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'nshBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', function () { page.hidden = true; });
    head.appendChild(back); head.appendChild(el('b', 'ppl-title', 'Красивые номера')); head.appendChild(el('span', 'ppl-gap')); page.appendChild(head);
    var top = el('div', 'nsh-top');
    var find = el('label', 'nsh-find'); find.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="M16 16l4.5 4.5"></path></svg>';
    var inp = el('input'); inp.id = 'nshQ'; inp.type = 'text'; inp.inputMode = 'numeric'; inp.maxLength = 11; inp.placeholder = 'Любимые цифры, например 777'; inp.setAttribute('aria-label', 'Поиск номера по цифрам'); inp.autocomplete = 'off'; find.appendChild(inp); top.appendChild(find);
    var chips = el('div', 'nsh-chips'); chips.id = 'nshChips'; chips.setAttribute('role', 'tablist'); top.appendChild(chips); page.appendChild(top);
    var body = el('div', 'ppl-body nsh-body'); body.id = 'nshBody'; page.appendChild(body);
    var ask = el('div', 'mn-ask'); ask.id = 'nshAsk'; ask.hidden = true; page.appendChild(ask);
    document.body.appendChild(page);
    inp.addEventListener('input', function () { inp.value = inp.value.replace(/[^\d ]/g, ''); q = inp.value.replace(/\D/g, ''); window.clearTimeout(seekT); seekT = window.setTimeout(function () { load(false); }, 320); });
    body.addEventListener('scroll', function () { if (!busy && data && items.length < data.total && body.scrollTop + body.clientHeight > body.scrollHeight - 300) { load(true); } }, { passive: true });
  }
  function load(more) {
    var body = $('nshBody'), my = (askN += 1); busy = true;
    if (!more) { items = []; }
    if (!ONLINE) { body.textContent = ''; body.appendChild(el('p', 'pv-lead', 'В режиме показа витрина недоступна.')); busy = false; return; }
    SRV.numShop(q, tier, more ? items.length : 0).then(function (r) {
      if (my !== askN) { return; } busy = false; data = r || {}; items = more ? items.concat(data.items || []) : (data.items || []); draw();
    }).catch(function (e) { if (my !== askN) { return; } busy = false; body.textContent = ''; body.appendChild(el('p', 'pv-lead', e && e.noFn ? 'Чтобы витрина заработала, выполните в базе файл «52 — витрина номеров».' : 'Витрина не загрузилась. Проверьте связь.')); });
  }
  function chips() {
    var box = $('nshChips'); box.textContent = '';
    [{ id: '', title: 'Все' }].concat(data.tiers || []).forEach(function (t) {
      var b = el('button', 'nsh-chip' + (t.id === tier ? ' on' : '')); b.type = 'button'; b.setAttribute('data-tier', t.id);
      b.appendChild(el('span', '', t.title)); if (t.id) { b.appendChild(el('small', '', 'от ' + money(t.price, t.cur))); }
      b.addEventListener('click', function () { if (tier === t.id) { return; } tier = t.id; $('nshBody').scrollTop = 0; load(false); });
      box.appendChild(b);
    });
  }
  function draw() {
    var body = $('nshBody'); body.textContent = ''; chips();
    /* моя бронь — наверху, пока не оплачена или не отменена */
    if (data.hold) {
      var h = el('div', 'nsh-hold'); h.id = 'nshHold';
      h.appendChild(el('span', 'nsh-hl', 'Забронирован за вами'));
      var pl = el('div', 'nsh-plate big'); pl.appendChild(el('span', '', fmt(data.hold.num))); h.appendChild(pl);
      h.appendChild(el('p', '', 'До ' + until(data.hold.until) + ' · ' + money(data.hold.price, data.hold.cur) + '. Договоритесь с продавцом об оплате — после неё номер появится в «Моих номерах».'));
      var row = el('div', 'nsh-hrow'), w = el('button', 'cl-no-main', 'Написать продавцу'); w.type = 'button'; w.id = 'nshWrite'; var c = el('button', 'cl-no-x', 'Отказаться'); c.type = 'button'; c.id = 'nshCancel';
      w.addEventListener('click', function () { if (!data.contact) { toast('Продавец пока не назначен. Загляните позже.'); return; } page.hidden = true; if (window.APP_NUM && window.APP_NUM.back) { window.APP_NUM.back(); } if (window.APP_CHAT) { window.APP_CHAT.openWith(data.contact); window.setTimeout(function () { var t = $('chText'); if (t && !t.value) { t.value = 'Здравствуйте! Хочу оплатить номер ' + fmt(data.hold.num) + '.'; t.dispatchEvent(new Event('input', { bubbles: true })); } }, 700); } });
      c.addEventListener('click', function () { if (!c.dataset.sure) { c.dataset.sure = '1'; c.textContent = 'Точно отказаться?'; return; } c.disabled = true; SRV.numShopCancel().then(function () { toast('Бронь снята. Номер вернулся в витрину.'); load(false); }, function () { c.disabled = false; toast('Не получилось. Проверьте связь.'); }); });
      row.appendChild(w); row.appendChild(c); h.appendChild(row); body.appendChild(h);
    }
    if (!data.sale) { var soon = el('p', 'nsh-soon'); soon.id = 'nshSoon'; soon.textContent = 'Продажа скоро откроется. Пока можно выбрать номер и запомнить его.'; body.appendChild(soon); }
    if (!items.length) { body.appendChild(el('p', 'nsh-none', q ? 'С цифрами «' + q + '» свободных номеров нет. Попробуйте другие цифры.' : 'В этой группе свободных номеров не осталось.')); return; }
    body.appendChild(el('p', 'nsh-count', 'Свободно: ' + data.total));
    var grid = el('div', 'nsh-grid'); grid.id = 'nshGrid';
    items.forEach(function (it) {
      var b = el('button', 'nsh-item t-' + it.tier); b.type = 'button'; b.setAttribute('data-num', it.num);
      var p = el('span', 'nsh-plate'); p.appendChild(el('span', '', fmt(it.num))); b.appendChild(p); b.appendChild(el('span', 'nsh-price', money(it.price, it.cur)));
      b.addEventListener('click', function () { ask(it); }); grid.appendChild(b);
    });
    body.appendChild(grid);
    if (items.length < data.total) { body.appendChild(el('p', 'nsh-more', 'Листайте вниз — покажу ещё.')); }
  }
  function ask(it) {
    var a = $('nshAsk'); a.textContent = ''; a.hidden = false; a.onclick = function (e) { if (e.target === a) { a.hidden = true; } };
    var card = el('div', 'mn-ask-card nsh-card'); a.appendChild(card);
    var pl = el('div', 'nsh-plate big'); pl.id = 'nshPick'; pl.appendChild(el('span', '', fmt(it.num))); card.appendChild(pl);
    card.appendChild(el('b', 'nsh-cp', money(it.price, it.cur)));
    var ul = el('ul', 'nsh-why'); ['Номер ваш бессрочно, пока работает сервис, и записан за вашей почтой.', 'Ставится на страницу дела — на одну или на несколько сразу.', 'Удалите страницу — номер останется и перейдёт на новую.', 'Оплата один раз, напрямую продавцу. Приложение денег не принимает.'].forEach(function (x) { ul.appendChild(el('li', '', x)); }); card.appendChild(ul);
    var y = el('button', 'cl-no-main'); y.type = 'button'; y.id = 'nshWant'; var n = el('button', 'cl-no-x', 'Закрыть'); n.type = 'button'; n.addEventListener('click', function () { a.hidden = true; });
    var note = el('p', 'nsh-note'); note.id = 'nshNote';
    if (!data.sale) { y.textContent = 'Скоро'; y.disabled = true; note.textContent = 'Продажа ещё не открыта. Номер никуда не денется: загляните позже.'; }
    else if (data.hold) { y.textContent = 'У вас уже есть бронь'; y.disabled = true; note.textContent = 'Сначала оплатите номер ' + fmt(data.hold.num) + ' или откажитесь от него.'; }
    else if (data.other) { y.textContent = 'У вас уже есть заявка'; y.disabled = true; note.textContent = 'Сначала завершите заявку на номер для страницы дела или откажитесь от неё.'; }
    else if (!data.mail) { y.textContent = 'Нужна почта'; y.disabled = true; note.textContent = 'Именной номер записывается за вашей почтой. Сначала укажите и подтвердите её в настройках.'; }
    else { y.textContent = 'Хочу этот номер'; note.textContent = 'Номер забронируется за вами на 24 часа. Если не оплатите — вернётся в витрину.'; }
    y.addEventListener('click', function () {
      if (y.disabled) { return; } y.disabled = true;
      SRV.numShopWant(it.num).then(function () { a.hidden = true; toast('Номер ' + fmt(it.num) + ' забронирован за вами на 24 часа.'); $('nshBody').scrollTop = 0; load(false); },
        function (e) { y.disabled = false; var m = String(e && e.message || ''); toast(/занят/.test(m) ? 'Этот номер только что забрали. Выберите другой.' : (/бронь/.test(m) ? 'У вас уже есть бронь.' : (/почту/.test(m) ? 'Сначала подтвердите почту в настройках.' : (/страницу/.test(m) ? 'Сначала заполните свою страницу.' : (/много заявок/.test(m) ? 'Слишком много заявок за сутки. Попробуйте завтра.' : 'Не получилось. Проверьте связь.'))))); if (/занят/.test(m)) { a.hidden = true; load(false); } });
    });
    card.appendChild(note); card.appendChild(y); card.appendChild(n);
  }
  /* ---------- номер города для второй и третьей страницы дела ---------- */
  var bz = null;
  function toSeller(contact, text) {
    if (!contact) { toast('Продавец пока не назначен. Загляните позже.'); return; }
    if (bz) { bz.hidden = true; } if (page) { page.hidden = true; } if (window.APP_NUM && window.APP_NUM.back) { window.APP_NUM.back(); } if (window.APP_BIZ && window.APP_BIZ.hide) { window.APP_BIZ.hide(); }
    if (window.APP_CHAT) { window.APP_CHAT.openWith(contact); window.setTimeout(function () { var t = $('chText'); if (t && !t.value) { t.value = text; t.dispatchEvent(new Event('input', { bubbles: true })); } }, 700); }
  }
  function forShop(shop, done) {
    if (!ONLINE) { toast('В режиме показа номера недоступны.'); return; }
    if (!bz) { bz = el('div', 'mn-ask'); bz.id = 'bznAsk'; bz.hidden = true; document.body.appendChild(bz); bz.addEventListener('click', function (e) { if (e.target === bz) { bz.hidden = true; } }); }
    bz.textContent = ''; bz.hidden = false; var card = el('div', 'mn-ask-card nsh-card'); bz.appendChild(card); card.appendChild(el('div', 'ppl-wait', 'Загружаю…'));
    var redraw = function () { forShop(shop, done); }, shut = function () { var n = el('button', 'cl-no-x', 'Закрыть'); n.type = 'button'; n.id = 'bznClose'; n.addEventListener('click', function () { bz.hidden = true; }); return n; };
    SRV.shopNumOffer(shop.id).then(function (d) {
      card.textContent = ''; d = d || {};
      card.appendChild(el('span', 'nsh-hl bzn-hl', 'Страница «' + (shop.name || 'без названия') + '»'));
      if (d.has) { card.appendChild(el('h3', 'bzn-h', 'Номер уже подключён')); card.appendChild(el('p', 'nsh-note', 'У этой страницы появился свой номер. Он виден под её названием.')); card.appendChild(shut()); if (done) { done(); } return; }
      var o = d.order;
      if (o && o.here) {
        card.appendChild(el('h3', 'bzn-h ok', 'Заявка принята')); var st = el('p', 'nsh-note'); st.id = 'bznState'; st.textContent = 'До ' + until(o.until) + ' · ' + money(o.price, o.cur) + '. Договоритесь с продавцом об оплате — после неё страница получит номер вашего города.'; card.appendChild(st);
        var w = el('button', 'cl-no-main', 'Написать продавцу'); w.type = 'button'; w.id = 'bznWrite'; w.addEventListener('click', function () { toSeller(d.contact, 'Здравствуйте! Хочу оплатить номер для страницы «' + (shop.name || '') + '».'); });
        var c = el('button', 'cl-no-x', 'Отказаться от заявки'); c.type = 'button'; c.id = 'bznCancel';
        c.addEventListener('click', function () { if (!c.dataset.sure) { c.dataset.sure = '1'; c.textContent = 'Точно отказаться?'; return; } c.disabled = true; SRV.numShopCancel().then(function () { toast('Заявка снята.'); redraw(); }, function () { c.disabled = false; toast('Не получилось. Проверьте связь.'); }); });
        card.appendChild(w); card.appendChild(c); return;
      }
      card.appendChild(el('h3', 'bzn-h', 'Номер для этой страницы')); card.appendChild(el('b', 'nsh-cp', money(d.price, d.cur)));
      var ul = el('ul', 'nsh-why'); ['Обычный номер вашего города — 12 цифр, как у страницы с бесплатным номером.', 'Платёж один раз. Номер остаётся у страницы, пока вы её не удалите.', 'Оплата напрямую продавцу. Приложение денег не принимает.'].forEach(function (x) { ul.appendChild(el('li', '', x)); }); card.appendChild(ul);
      var y = el('button', 'cl-no-main'); y.type = 'button'; y.id = 'bznWant'; var note = el('p', 'nsh-note'); note.id = 'bznNote';
      if (o) { y.textContent = 'У вас уже есть заявка'; y.disabled = true; note.textContent = o.kind === 'biz' ? 'Сначала завершите заявку для страницы «' + (o.shop_name || '') + '» или откажитесь от неё.' : 'Сначала оплатите красивый номер ' + fmt(o.num) + ' или откажитесь от него в витрине.'; }
      else if (!d.sale) { y.textContent = 'Скоро'; y.disabled = true; note.textContent = 'Продажа ещё не открыта. Звонить и писать вам по этой странице можно и без номера.'; }
      else { y.textContent = 'Подключить номер'; note.textContent = 'Заявка действует 24 часа. Не оплатите — она просто закроется.'; }
      y.addEventListener('click', function () { if (y.disabled) { return; } y.disabled = true; SRV.shopNumWant(shop.id).then(function () { toast('Заявка принята. Напишите продавцу про оплату.'); redraw(); }, function (e) { y.disabled = false; var m = String(e && e.message || ''); toast(/бронь/.test(m) ? 'У вас уже есть заявка.' : (/не открыта/.test(m) ? 'Продажа ещё не открыта.' : (/уже есть номер/.test(m) ? 'У страницы уже есть номер.' : (/много заявок/.test(m) ? 'Слишком много заявок за сутки. Попробуйте завтра.' : 'Не получилось. Проверьте связь.')))); if (/уже есть номер/.test(m)) { redraw(); } }); });
      var g = el('button', 'bzn-gold', 'Или выбрать красивый короткий номер'); g.type = 'button'; g.id = 'bznGold'; g.addEventListener('click', function () { bz.hidden = true; open(); });
      card.appendChild(note); card.appendChild(y); card.appendChild(g); card.appendChild(shut());
    }).catch(function (e) {
      card.textContent = ''; card.appendChild(el('h3', 'bzn-h', 'Номер для этой страницы'));
      card.appendChild(el('p', 'nsh-note', e && e.noFn ? 'Подключение номера скоро появится. Звонить и писать вам по этой странице можно и без номера.' : 'Не получилось загрузить. Проверьте связь.')); card.appendChild(shut());
    });
  }
  function open() { if (!page) { build(); } page.hidden = false; $('nshAsk').hidden = true; q = ''; tier = ''; $('nshQ').value = ''; $('nshBody').textContent = ''; $('nshBody').appendChild(el('div', 'ppl-wait', 'Загружаю…')); load(false); }
  window.APP_NUMSHOP = { open: open, fmt: fmt, forShop: forShop,
    back: function () { if (bz && !bz.hidden) { bz.hidden = true; return true; } if (!page || page.hidden) { return false; } var a = $('nshAsk'); if (a && !a.hidden) { a.hidden = true; return true; } page.hidden = true; if (window.APP_NUM && window.APP_NUM.reload) { window.APP_NUM.reload(); } return true; } };
}());
