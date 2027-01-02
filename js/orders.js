/* Заказы: состояние заказа на карточке в чате, ответы продавца нажатием и раздел «Мои заказы».
   Каждая смена состояния записывается на сервере (order_set, файл базы 45) и уходит в чат коротким сообщением
   с меткой ‹oreply:номер.состояние› — так обе стороны видят историю, а старые карточки обновляются.
   Денег приложение не принимает: «подтверждён» значит «продавец готов продать», оплата — напрямую продавцу. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, cache = {}, meId = null, sheet = null, page = null, tab = 'buy';
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined && text !== null) { n.textContent = text; } return n; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function live() { return !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search); }
  function mine() { if (meId) { return Promise.resolve(meId); } return SRV.myId().then(function (id) { meId = id; return id; }); }
  var STATE = {
    new: ['Ждём ответа продавца', 'Новый заказ — ответьте покупателю'], offer: ['Продавец ответил — решение за вами', 'Ждём решения покупателя'],
    ok: ['Подтверждён', 'Подтверждён'], no: ['Нет в наличии', 'Нет в наличии'], done: ['Выполнен', 'Выполнен'], cancel: ['Отменён', 'Отменён покупателем']
  };
  var SAY = { ok: '✅ Заказ подтверждён', agree: '✅ Согласен с условиями, заказ подтверждён', no: '❌ Нет в наличии', cancel: '↩️ Заказ отменён', done: '🎉 Заказ выполнен' };

  /* ---------- состояние на карточке заказа ---------- */
  function get(id, force) {
    var c = cache[id]; if (c && !force && Date.now() - c.at < 20000) { return c.p; }
    var p = Promise.all([mine(), SRV.orders([id])]).then(function (x) { return x[1][0] || null; });
    cache[id] = { at: Date.now(), p: p }; p.catch(function () { delete cache[id]; });
    return p;
  }
  /* box — карточка заказа (.od), id — номер заказа */
  function hydrate(box, id) {
    if (!id || !live()) { return; }
    get(id).then(function (o) { paint(box, o); }).catch(function () {});
  }
  function refresh(id) {
    if (!id || !live()) { return; }
    get(id, true).then(function (o) { Array.prototype.slice.call(document.querySelectorAll('.od[data-order="' + id + '"]')).forEach(function (b) { paint(b, o); }); if (page && !page.hidden) { drawList(); } }).catch(function () {});
  }
  function paint(box, o) {
    Array.prototype.slice.call(box.querySelectorAll('.od-state, .od-acts, .od-reply, .od-rate')).forEach(function (n) { n.remove(); });
    if (!o) { return; }
    /* продавец — человек-продавец, а у заказа страницы — её хозяин и сотрудники с правом «заказы» */
    var seller = o.buyer !== meId && (o.seller === meId || (!!o.shop && !!(window.APP_BIZ && window.APP_BIZ.has && window.APP_BIZ.has({ id: o.shop }, 'orders')))), st = el('div', 'od-state s-' + o.status, (STATE[o.status] || ['', ''])[seller ? 1 : 0]); st.setAttribute('data-status', o.status);
    var note = box.querySelector('.od-note'); box.insertBefore(st, note);
    var rl = replyLines(o.reply); if (rl.length && o.status !== 'new') { var rb = el('div', 'od-reply'); rb.appendChild(el('b', '', 'Ответ продавца')); rl.forEach(function (l) { rb.appendChild(el('span', '', l)); }); box.insertBefore(rb, note); }
    var acts = el('div', 'od-acts'), add = function (text, cls, fn) { var b = el('button', 'od-act' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); fn(b); }); acts.appendChild(b); };
    if (seller) {
      if (o.status === 'new' || o.status === 'offer') {
        if (o.status === 'new') { add('Подтвердить', 'main', function (b) { act(o, 'ok', null, SAY.ok, b); }); }
        add(o.status === 'new' ? 'Ответить на вопросы' : 'Изменить ответ', o.status === 'new' ? '' : 'main', function () { openSheet(o); });
        add('Нет в наличии', 'quiet', function (b) { twice(b, function () { act(o, 'no', null, SAY.no, b); }); });
      } else if (o.status === 'ok') { add('Заказ выполнен', 'main', function (b) { act(o, 'done', null, SAY.done, b); }); }
    } else {
      if (o.status === 'offer') { add('Согласен', 'main', function (b) { act(o, 'ok', null, SAY.agree, b); }); }
      if (o.status === 'ok') { add('Получил заказ', 'main', function (b) { act(o, 'done', null, SAY.done, b); }); }
      if (o.status === 'new' || o.status === 'offer' || o.status === 'ok') { add('Отменить', 'quiet', function (b) { twice(b, function () { act(o, 'cancel', null, SAY.cancel, b); }); }); }
    }
    if (acts.firstChild) { box.insertBefore(acts, note); }
    if (o.status === 'done') { var rb2 = rateBox(o, seller); if (rb2) { box.insertBefore(rb2, note); } }
  }
  /* ---------- оценка продавца ---------- */
  function stars(n) { var s = el('span', 'rt-stars'); s.setAttribute('aria-label', n + ' из 5'); for (var i = 1; i <= 5; i += 1) { s.appendChild(el('i', i <= n ? 'on' : '', '★')); } return s; }
  function rateBox(o, seller) {
    var box = el('div', 'od-rate');
    if (o.stars) { box.appendChild(el('b', '', seller ? 'Оценка покупателя' : 'Ваша оценка')); box.appendChild(stars(o.stars)); if (o.rate_note) { box.appendChild(el('span', 'od-rate-note', o.rate_note)); } return box; }
    if (seller) { return null; }
    box.classList.add('ask'); box.appendChild(el('b', '', 'Оцените продавца')); box.appendChild(el('span', 'od-rate-sub', 'Ваша оценка помогает честным продавцам подняться выше.'));
    var row = el('div', 'od-rate-row'), pick = 0, more = el('div', 'od-rate-more'); more.hidden = true; row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', 'Оценка от 1 до 5');
    var WORD = ['', 'Плохо', 'Так себе', 'Нормально', 'Хорошо', 'Отлично'], word = el('span', 'od-rate-word', '');
    for (var i = 1; i <= 5; i += 1) { (function (n) { var b = el('button', 'od-star', '★'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n + ' из 5'); b.setAttribute('aria-checked', 'false');
      b.addEventListener('click', function (e) { e.stopPropagation(); pick = n; Array.prototype.slice.call(row.children).forEach(function (c, k) { c.classList.toggle('on', k < n); c.setAttribute('aria-checked', k === n - 1 ? 'true' : 'false'); }); word.textContent = WORD[n]; more.hidden = false; });
      row.appendChild(b); }(i)); }
    box.appendChild(row); box.appendChild(word);
    var inp = el('input', 'ors-in'); inp.type = 'text'; inp.maxLength = 200; inp.placeholder = 'Пара слов о заказе (не обязательно)'; inp.addEventListener('click', function (e) { e.stopPropagation(); }); more.appendChild(inp);
    var go = el('button', 'od-act main', 'Отправить оценку'); go.type = 'button';
    go.addEventListener('click', function (e) {
      e.stopPropagation(); if (!pick) { return; } go.disabled = true; var note = inp.value.trim();
      SRV.orderRate(o.id, pick, note).then(function () {
        var msg = '⭐ Оценка заказа: ' + pick + ' из 5' + (note ? '\n' + note : '') + '\n‹oreply:' + o.id + '.rate›';
        var inChat = window.APP_CHAT && window.APP_CHAT.say && window.APP_CHAT.say(msg, o.chat_id); if (window.APP_RATING) { window.APP_RATING.forget(); }
        return inChat ? null : SRV.sendMessage(o.chat_id, msg);
      }).then(function () { refresh(o.id); }).catch(function (er) { go.disabled = false; toast(er && er.noFn ? 'Оценки включатся после обновления базы.' : 'Не получилось отправить оценку. Проверьте связь.'); });
    });
    more.appendChild(go); box.appendChild(more);
    return box;
  }
  function twice(b, fn) { if (b.classList.contains('sure')) { fn(); return; } var t = b.textContent; b.classList.add('sure'); b.textContent = 'Нажмите ещё раз'; window.setTimeout(function () { if (b.isConnected && b.classList.contains('sure')) { b.classList.remove('sure'); b.textContent = t; } }, 3000); }
  function replyLines(r) {
    r = r || {}; var out = [];
    if (r.sale) { out.push('Скидка: ' + r.sale); } if (r.ship) { out.push('Доставка: ' + r.ship); } if (r.fit) { out.push('Примерка: ' + r.fit); } if (r.stock) { out.push('Наличие: ' + r.stock); } if (r.note) { out.push(r.note); }
    return out;
  }
  /* смена состояния: сервер, затем короткое сообщение в чат */
  function act(o, status, reply, text, btn) {
    if (btn) { btn.disabled = true; }
    return SRV.orderSet(o.id, status, reply).then(function () {
      var msg = text + '\n‹oreply:' + o.id + '.' + status + '›';
      var inChat = window.APP_CHAT && window.APP_CHAT.say && window.APP_CHAT.say(msg, o.chat_id);
      /* у сотрудника с правом «заказы», но без «переписки», сообщение в чат не уйдёт — заказ при этом уже изменён */
      return inChat ? null : SRV.sendMessage(o.chat_id, msg).catch(function () { return null; });
    }).then(function () { refresh(o.id); })
      .catch(function (e) { if (btn) { btn.disabled = false; } toast(e && e.noFn ? 'Заказы включатся после обновления базы.' : (/нельзя/.test(String(e && e.message)) ? 'Заказ уже изменился. Обновляем.' : 'Не получилось: нет связи с сервером.')); refresh(o.id); });
  }

  /* ---------- ответ продавца нажатием ---------- */
  var FIELDS = [
    { k: 'sale', h: 'Скидка', o: ['Скидки нет', '5%', '10%', '15%'], own: 'Своя скидка, например 50 TMT' },
    { k: 'ship', h: 'Доставка', o: ['Самовывоз', 'Доставка бесплатно'], own: 'Доставка платная: сколько стоит' },
    { k: 'fit', h: 'Примерка', o: ['Примерить можно', 'Без примерки'] },
    { k: 'stock', h: 'Наличие', o: ['Всё в наличии', 'Не всё в наличии'] }
  ];
  function openSheet(o) {
    if (!sheet) {
      sheet = el('section', 'ors'); sheet.id = 'orSheet'; sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'Ответ покупателю');
      sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheet.hidden = true; } }); document.body.appendChild(sheet);
    }
    sheet.textContent = ''; var box = el('div', 'ors-box'), ans = Object.assign({}, o.reply || {}), asks = (o.asks || []).length ? o.asks : ['sale', 'ship'];
    box.appendChild(el('strong', 'ors-h', 'Ответ покупателю')); box.appendChild(el('p', 'ors-sub', 'Отвечайте нажатием. Покупатель увидит ответ в чате и решит, согласен ли он.'));
    FIELDS.filter(function (f) { return asks.indexOf(f.k) >= 0; }).forEach(function (f) {
      box.appendChild(el('h3', 'ors-f', f.h)); var row = el('div', 'ors-chips'), inp = null; row.setAttribute('data-f', f.k);
      var mark = function () { Array.prototype.slice.call(row.children).forEach(function (c) { var on = c.textContent === ans[f.k]; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); }); };
      f.o.forEach(function (v) { var c = el('button', 'ors-chip', v); c.type = 'button'; c.addEventListener('click', function () { ans[f.k] = ans[f.k] === v ? '' : v; if (inp) { inp.value = ''; } mark(); }); row.appendChild(c); });
      box.appendChild(row);
      if (f.own) { inp = el('input', 'ors-in'); inp.type = 'text'; inp.maxLength = 40; inp.placeholder = f.own.replace('TMT', window.APP_REGION.cur()); inp.setAttribute('data-own', f.k); if (ans[f.k] && f.o.indexOf(ans[f.k]) < 0) { inp.value = ans[f.k].replace(/^Платная: /, ''); }
        inp.addEventListener('input', function () { var v = inp.value.trim(); ans[f.k] = v ? (f.k === 'ship' ? 'Платная: ' + v : v) : ''; mark(); }); box.appendChild(inp); }
      mark();
    });
    box.appendChild(el('h3', 'ors-f', 'Добавить от себя')); var note = el('input', 'ors-in'); note.type = 'text'; note.maxLength = 120; note.id = 'orNote'; note.placeholder = 'Например: привезу завтра после 18:00'; note.value = ans.note || ''; box.appendChild(note);
    var go = el('button', 'big-btn', 'Отправить ответ'); go.type = 'button'; go.id = 'orSend';
    go.addEventListener('click', function () {
      var r = {}; FIELDS.forEach(function (f) { if (ans[f.k]) { r[f.k] = String(ans[f.k]).slice(0, 60); } }); if (note.value.trim()) { r.note = note.value.trim().slice(0, 120); }
      if (!Object.keys(r).length) { toast('Выберите хотя бы один ответ.'); return; }
      go.disabled = true; var lines = replyLines(r);
      act(o, 'offer', r, '💬 Ответ по заказу\n\n' + lines.join('\n'), null).then(function () { sheet.hidden = true; });
    });
    box.appendChild(go); var x = el('button', 'ors-x', 'Отмена'); x.type = 'button'; x.addEventListener('click', function () { sheet.hidden = true; }); box.appendChild(x);
    sheet.appendChild(box); sheet.hidden = false;
  }

  /* ---------- сообщение о смене состояния в чате ---------- */
  var RT = /\n‹oreply:([0-9a-zA-Z-]{1,40})\.(ok|offer|no|done|cancel|rate)›\s*$/;
  function parseReply(text) { var m = RT.exec(String(text || '')); if (!m) { return null; } var L = String(text).slice(0, m.index).split('\n').filter(function (l) { return l.trim(); }); return { id: m[1], status: m[2], head: L.shift() || '', lines: L }; }
  function replyNode(r) {
    var box = el('div', 'odr s-' + r.status); box.appendChild(el('strong', '', r.head)); r.lines.forEach(function (l) { box.appendChild(el('span', '', l)); });
    if (r.status === 'ok') { box.appendChild(el('small', '', 'Оплата — напрямую продавцу: при встрече или курьеру.')); }
    if (r.status === 'rate') { var m5 = /: (\d) из 5/.exec(r.head); if (m5) { box.textContent = ''; box.appendChild(el('strong', '', 'Оценка заказа')); box.appendChild(stars(+m5[1])); r.lines.forEach(function (l) { box.appendChild(el('span', '', l)); }); } }
    window.setTimeout(function () { refresh(r.id); }, 60);
    return box;
  }

  /* ---------- «Мои заказы» ---------- */
  function build() {
    if (page) { return; }
    page = el('section', 'cartp orp'); page.id = 'ordersPage'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Мои заказы');
    var head = el('div', 'cartp-head'), back = el('button', 'icon-btn'); back.type = 'button'; back.id = 'ordersBack'; back.setAttribute('aria-label', 'Закрыть');
    back.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.500"></path></svg>';
    back.addEventListener('click', close); head.appendChild(back); var ttl = el('div', 'cartp-ttl'); ttl.appendChild(el('strong', '', 'Мои заказы')); head.appendChild(ttl); page.appendChild(head);
    var tabs = el('div', 'orp-tabs'); tabs.setAttribute('role', 'tablist');
    [['buy', 'Я заказал'], ['sell', 'Заказали у меня']].forEach(function (t) { var b = el('button', '', t[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('data-tab', t[0]); b.addEventListener('click', function () { tab = t[0]; drawList(); }); tabs.appendChild(b); });
    page.appendChild(tabs); var fl = el('div', 'orp-filter'); fl.id = 'ordersFilter'; fl.hidden = true; page.appendChild(fl); var body = el('div', 'cartp-body'); body.id = 'ordersBody'; page.appendChild(body); document.body.appendChild(page);
  }
  function money(n, cur) { return String(Math.round(n * 100) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (cur || ''); }
  function sumOf(items) { var by = {}, n = 0; (items || []).forEach(function (x) { n += x.q || 1; if (typeof x.price === 'number') { by[x.cur] = (by[x.cur] || 0) + x.price * (x.q || 1); } }); var s = Object.keys(by).map(function (c) { return money(by[c], c); }).join(' + '); return { n: n, text: s || 'по договорённости' }; }
  function plural(n, a, b, c) { var d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : (d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c); }
  var listed = null, filt = 'all', drawSeq = 0;
  var KINDS = [['all', 'Все'], ['goods', 'Товары'], ['food', 'Еда'], ['book', 'Брони и записи']];
  function goodsRow(o) {
    var other = listed.people[tab === 'buy' ? o.seller : o.buyer] || { id: tab === 'buy' ? o.seller : o.buyer, name: 'Человек' }, s = sumOf(o.items), r = el('button', 'orp-row'); r.type = 'button'; r.setAttribute('data-order', o.id);
    var av = el('span', 'cartp-ava'); if (other.photo) { var im = el('img'); im.src = other.photo; im.alt = ''; av.appendChild(im); } else { av.textContent = String(other.name || '?').trim().charAt(0).toUpperCase(); } r.appendChild(av);
    var mid = el('span', 'orp-mid'); mid.appendChild(el('strong', '', other.name || 'Человек')); mid.appendChild(el('span', '', s.n + ' ' + plural(s.n, 'товар', 'товара', 'товаров') + ' · ' + s.text));
    var em2 = el('em', 's-' + o.status, (STATE[o.status] || ['', ''])[tab === 'buy' ? 0 : 1]); mid.appendChild(em2);
    if (o.status === 'done') { if (o.stars) { em2.textContent = 'Выполнен · '; em2.appendChild(stars(o.stars)); } else if (tab === 'buy') { em2.textContent = 'Выполнен · оцените продавца'; em2.className = 's-offer'; } }
    r.appendChild(mid);
    var d = new Date(o.created_at); r.appendChild(el('small', '', ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2)));
    r.addEventListener('click', function () { close(); if (window.APP_CART) { window.APP_CART.back(); } if (window.APP_FEED && window.APP_FEED.leave) { window.APP_FEED.leave(); } if (window.APP_CHAT) { window.APP_CHAT.openWith(other); } });
    return r;
  }
  /* один общий список: товары из корзины, еда, брони, заявки и записи. Сверху — то, что ещё в работе, дальше по дате */
  function drawList() {
    var body = document.getElementById('ordersBody'), fl = document.getElementById('ordersFilter'), my = (drawSeq += 1);
    Array.prototype.slice.call(page.querySelectorAll('.orp-tabs button')).forEach(function (b) { var on = b.getAttribute('data-tab') === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    if (!live()) { fl.hidden = true; body.textContent = ''; body.appendChild(el('p', 'cartp-note', 'В режиме показа заказов нет.')); return; }
    if (!listed) { fl.hidden = true; body.textContent = ''; body.appendChild(el('p', 'cartp-note', 'Загружаем…')); }
    var D = window.APP_DINE, failed = false;
    Promise.all([mine(), SRV.ordersMine().catch(function () { failed = true; return { orders: [], people: {} }; }), tab === 'buy' ? (D && D.rows ? D.rows() : []) : (D && D.shops ? D.shops() : [])]).then(function (x) {
      if (my !== drawSeq || page.hidden) { return; }
      listed = x[1]; body.textContent = ''; var extra = x[2] || [];
      var rows = listed.orders.filter(function (o) { return tab === 'buy' ? o.buyer === meId : o.seller === meId; }).map(function (o) { return { at: o.created_at, live: ['new', 'offer', 'ok'].indexOf(o.status) >= 0, kind: 'goods', node: goodsRow(o) }; });
      if (tab === 'sell') {
        fl.hidden = true;
        if (extra.length) { body.appendChild(el('h3', 'orp-h', 'Ваши бизнес-страницы')); extra.forEach(function (s) { body.appendChild(s.node); }); if (rows.length) { body.appendChild(el('h3', 'orp-h', 'Товары по объявлениям')); } }
        rows.sort(function (a, b) { return (b.live - a.live) || String(b.at).localeCompare(String(a.at)); }).forEach(function (r) { body.appendChild(r.node); });
        if (!rows.length && !extra.length) { var em = el('div', 'cartp-empty'); em.appendChild(el('strong', '', 'У вас пока ничего не заказали')); em.appendChild(el('p', '', failed ? 'Не получилось загрузить заказы. Проверьте связь.' : 'Когда покупатель оформит заказ по вашему объявлению или странице дела, он появится здесь.')); body.appendChild(em); }
        return;
      }
      rows = rows.concat(extra);
      var has = {}; rows.forEach(function (r) { has[r.kind] = true; }); var kinds = Object.keys(has).length;
      if (!has[filt]) { filt = 'all'; }
      fl.textContent = ''; fl.hidden = kinds < 2;
      if (kinds >= 2) { KINDS.forEach(function (k) { if (k[0] !== 'all' && !has[k[0]]) { return; } var c = el('button', 'orp-chip' + (filt === k[0] ? ' on' : ''), k[1]); c.type = 'button'; c.setAttribute('data-k', k[0]); c.setAttribute('aria-pressed', filt === k[0] ? 'true' : 'false'); c.addEventListener('click', function () { filt = k[0]; drawList(); }); fl.appendChild(c); }); }
      var list = rows.filter(function (r) { return filt === 'all' || r.kind === filt; }).sort(function (a, b) { return (b.live - a.live) || String(b.at).localeCompare(String(a.at)); });
      if (!list.length) { var e2 = el('div', 'cartp-empty'); e2.appendChild(el('strong', '', 'Заказов пока нет')); e2.appendChild(el('p', '', failed ? 'Не получилось загрузить заказы. Проверьте связь.' : (tab === 'sell' ? 'Здесь появятся заказы на ваши объявления. Подайте объявление — и покупатели смогут заказать у вас.' : 'Здесь будет всё, что вы заказали: товары из корзины, еда из кафе, брони столиков и записи к мастерам.')));
        /* пустой экран не тупик: одна кнопка ведёт туда, где заказ можно сделать или получить */
        if (!failed) { var eb = el('button', 'pf-main cartp-empty-go', tab === 'sell' ? 'Подать объявление' : 'Открыть каталог'); eb.type = 'button'; eb.id = 'orEmptyGo'; eb.addEventListener('click', function () { var sell = tab === 'sell'; close(); if (window.APP_WEBSET && window.APP_WEBSET.shown && window.APP_WEBSET.shown()) { window.APP_WEBSET.close(); } if (sell) { if (window.APP_ADS) { window.APP_ADS.open(); } } else if (window.APP_FEED) { window.APP_FEED.go('new'); } }); e2.appendChild(eb); }
        body.appendChild(e2); return; }
      var liveN = list.filter(function (r) { return r.live; }).length;
      if (liveN && liveN < list.length) { body.appendChild(el('h3', 'orp-h', 'Сейчас в работе')); }
      list.forEach(function (r, i) { if (liveN && liveN < list.length && i === liveN) { body.appendChild(el('h3', 'orp-h', 'История')); } body.appendChild(r.node); });
    }).catch(function () { if (my !== drawSeq) { return; } body.textContent = ''; body.appendChild(el('p', 'cartp-note', 'Не получилось загрузить заказы. Проверьте связь.')); });
  }
  function open(which) { build(); if (which) { tab = which; } listed = null; page.hidden = false; drawList(); }
  function close() { if (page) { page.hidden = true; } }
  /* ---------- рейтинг продавца: значок «★ 4,8 (12)» ----------
     Значки собираются пачкой: сколько бы их ни появилось на экране за раз, к серверу уходит один запрос. */
  var rc = { p: {}, s: {} }, wait = [], timer = 0, off = false;
  function fill(n, v) { if (!v || !v[1]) { n.hidden = true; return; } n.textContent = ''; n.appendChild(el('i', '', '★')); n.appendChild(el('b', '', String(Number(v[0]).toFixed(1)).replace('.', ','))); n.appendChild(el('span', '', '(' + v[1] + ')')); n.hidden = false; n.setAttribute('aria-label', 'Рейтинг продавца ' + v[0] + ' из 5, оценок: ' + v[1]); }
  function flush() {
    timer = 0; var list = wait; wait = []; var pp = [], ss = [];
    list.forEach(function (w) { var a = w.kind === 'shop' ? ss : pp; if (a.indexOf(w.id) < 0) { a.push(w.id); } });
    SRV.ratingsFor(pp, ss).then(function (r) {
      pp.forEach(function (id) { rc.p[id] = (r.people || {})[id] || [0, 0]; }); ss.forEach(function (id) { rc.s[id] = (r.shops || {})[id] || [0, 0]; });
      list.forEach(function (w) { fill(w.n, (w.kind === 'shop' ? rc.s : rc.p)[w.id]); });
    }).catch(function (e) { if (e && e.noFn) { off = true; } });
  }
  /* kind: 'shop' | 'man'. Возвращает значок; он пуст и скрыт, пока у продавца нет оценок. */
  function badge(kind, id) {
    var n = el('span', 'rt'); n.hidden = true; if (!id || off || !live()) { return n; }
    var c = (kind === 'shop' ? rc.s : rc.p)[id]; if (c) { fill(n, c); return n; }
    wait.push({ kind: kind, id: id, n: n }); if (!timer) { timer = window.setTimeout(flush, 60); }
    return n;
  }
  /* поставить значок рядом с элементом (один на место: старый убирается) */
  function place(host, key, kind, id, after) { if (!host) { return; } var old = host.querySelector('.rt[data-k="' + key + '"]'); if (old) { old.remove(); } if (!id) { return; } var b = badge(kind, id); b.setAttribute('data-k', key); if (after && after.parentNode === host) { host.insertBefore(b, after.nextSibling); } else { host.appendChild(b); } }
  window.APP_RATING = { badge: badge, place: place, forget: function () { rc = { p: {}, s: {} }; } };
  window.APP_ORDERS = { hydrate: hydrate, refresh: refresh, parseReply: parseReply, replyNode: replyNode, open: open, redraw: function () { if (page && !page.hidden) { drawList(); } }, shown: function () { return !!(page && !page.hidden); },
    back: function () { if (sheet && !sheet.hidden) { sheet.hidden = true; return true; } if (page && !page.hidden) { close(); return true; } return false; } };
}());
