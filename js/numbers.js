/* Номер внутри приложения: 12 цифр, например 101 11 482 7355 — страна (3), регион и город (2), личный номер (7).
   По нему человека находят и звонят ему, а настоящий телефон остаётся скрытым. Жителю своего города хватает 7 личных цифр.
   Номер выдаёт сервер (файл базы 47): первые 1000 человек в каждой стране — номера основателей.
   Особые номера (будущая витрина) — короткие, 5, 6, 8 или 9 цифр, без кода страны и города.
   У страницы дела свой номер (файл базы 49): первая страница человека получает его бесплатно, табличка у неё зелёная.
   Здесь — табличка с номером для страницы человека или дела. Номера запрашиваются пачкой: один запрос на все таблички экрана. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, cache = {}, wait = [], timer = 0, off = false, myId = null;
  var scache = {}, swait = [], stimer = 0, soff = false;   // то же для страниц дел
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined && text !== null) { n.textContent = text; } return n; }
  function live() { return !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search); }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function fmt(n) {
    n = String(n || '').replace(/\D/g, '');
    if (n.length === 12) { return n.slice(0, 3) + ' ' + n.slice(3, 5) + ' ' + n.slice(5, 8) + ' ' + n.slice(8); }
    if (n.length === 7) { return n.slice(0, 3) + ' ' + n.slice(3); }
    if (n.length === 5) { return n.slice(0, 2) + ' ' + n.slice(2); }
    return n.replace(/(\d)(?=(\d{3})+$)/g, '$1 ');   // короткие особые номера: тройками
  }
  /* свой значок номера: орбита с точкой — не «+» и не телефонная трубка */
  var ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.200" fill="currentColor" stroke="none"></circle><ellipse cx="12" cy="12" rx="10" ry="4.600" transform="rotate(-28 12 12)"></ellipse><circle cx="19.600" cy="6.200" r="1.700" fill="currentColor" stroke="none"></circle></svg>';
  function fill(b, v) {
    if (!v || !v[0]) { b.hidden = true; return; }
    var shop = b.classList.contains('biz');
    b.textContent = ''; b.innerHTML = ICON; var f = fmt(v[0]), cut = v[0].length === 12 ? 6 : 0; if (cut) { b.appendChild(el('small', '', f.slice(0, cut))); } b.appendChild(el('span', '', f.slice(cut ? cut + 1 : 0)));
    b.classList.toggle('founder', v[1] === 'founder'); b.classList.toggle('gold', v[1] === 'gold'); b.hidden = false;
    b.setAttribute('data-num', v[0]); b.setAttribute('aria-label', (shop ? 'Рабочий номер страницы ' : (v[1] === 'founder' ? 'Номер основателя ' : 'Номер в приложении ')) + fmt(v[0]) + '. Нажмите, чтобы скопировать');
    if (v[1] === 'founder') { b.title = 'Номер основателя — один из первой тысячи'; }
  }
  function flush() {
    timer = 0; var list = wait; wait = []; var ids = [];
    list.forEach(function (w) { if (ids.indexOf(w.id) < 0) { ids.push(w.id); } });
    SRV.numbersOf(ids).then(function (r) { ids.forEach(function (id) { if ((r || {})[id]) { cache[id] = r[id]; } }); list.forEach(function (w) { fill(w.b, cache[w.id]); }); })   // пустой ответ не запоминаем: страницу могли создать минуту назад
      .catch(function (e) { if (e && e.noFn) { off = true; } });
  }
  function sflush() {
    stimer = 0; var list = swait; swait = []; var ids = [];
    list.forEach(function (w) { if (ids.indexOf(w.id) < 0) { ids.push(w.id); } });
    SRV.shopNumbersOf(ids).then(function (r) { ids.forEach(function (id) { if ((r || {})[id]) { scache[id] = r[id]; } }); list.forEach(function (w) { fill(w.b, scache[w.id]); if (w.done) { w.done(!!scache[w.id]); } }); })
      .catch(function (e) { if (e && e.noFn) { soff = true; } list.forEach(function (w) { if (w.done) { w.done(null); } }); });
  }
  function plate(id, kind, done) {
    var b = el('button', 'nm' + (kind === 'shop' ? ' biz' : '')); b.type = 'button'; b.hidden = true;
    b.addEventListener('click', function (e) {
      e.stopPropagation(); var n = b.getAttribute('data-num'); if (!n) { return; }
      /* нажатие открывает меню номера: позвонить, написать, поделиться. Нет меню — просто копируем, как раньше. */
      if (b._who && window.APP_DIAL && window.APP_DIAL.menu) { window.APP_DIAL.menu({ num: n, kind: b.classList.contains('gold') ? 'gold' : (b.classList.contains('founder') ? 'founder' : 'plain'), person: b._who.person || null, shop: b._who.shop || null, own: !!b._who.own }); return; }
      var done = function () { toast(n.length === 12 ? 'Номер ' + fmt(n) + ' скопирован. В своём городе хватит последних 7 цифр.' : 'Номер ' + fmt(n) + ' скопирован'); };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(fmt(n)).then(done, done); } else { done(); }
    });
    if (kind === 'shop') {
      if (!id || soff || !live() || !SRV.shopNumbersOf) { if (done) { done(null); } return b; }
      if (scache[id]) { fill(b, scache[id]); if (done) { done(true); } return b; }
      swait.push({ id: id, b: b, done: done }); if (!stimer) { stimer = window.setTimeout(sflush, 60); }
      return b;
    }
    if (!id || off || !live()) { return b; }
    if (cache[id]) { fill(b, cache[id]); return b; }
    wait.push({ id: id, b: b }); if (!timer) { timer = window.setTimeout(flush, 60); }
    return b;
  }
  /* поставить табличку в host после элемента after; id — человек, пусто = я сам */
  function place(host, id, after, who) {
    if (!host) { return; } var old = host.querySelector('.nm'); if (old) { old.remove(); }
    if (id === false) { return; }
    var put = function (pid) { if (!pid) { return; } var o2 = host.querySelector('.nm'); if (o2) { o2.remove(); } var b = plate(pid); b._who = who || null; if (after && after.parentNode === host) { host.insertBefore(b, after.nextSibling); } else { host.appendChild(b); } };
    if (id) { put(id); return; }
    if (!live()) { return; }
    if (myId) { put(myId); return; }
    SRV.myId().then(function (x) { myId = x; put(x); }).catch(function () {});
  }
  /* табличка страницы дела: done(true) — номер есть, done(false) — номера нет, done(null) — узнать не удалось */
  /* номер человека или страницы дела по запросу: [номер, вид] или null */
  function get(kind, id) {
    if (!id || !live()) { return Promise.resolve(null); }
    if (kind === 'shop') { if (scache[id]) { return Promise.resolve(scache[id]); } if (soff || !SRV.shopNumbersOf) { return Promise.resolve(null); } return SRV.shopNumbersOf([id]).then(function (r) { if (r && r[id]) { scache[id] = r[id]; } return scache[id] || null; }, function () { return null; }); }
    if (cache[id]) { return Promise.resolve(cache[id]); } if (off) { return Promise.resolve(null); }
    return SRV.numbersOf([id]).then(function (r) { if (r && r[id]) { cache[id] = r[id]; } return cache[id] || null; }, function () { return null; });
  }
  function placeShop(host, id, after, done, who) {
    if (!host) { return; } var old = host.querySelector('.nm'); if (old) { old.remove(); }
    if (!id) { return; }
    var b = plate(id, 'shop', done); b._who = who || null; if (after && after.parentNode === host) { host.insertBefore(b, after.nextSibling); } else { host.appendChild(b); }
  }
  /* ---------- «Мои номера»: личный, номера страниц дел и именные; перенос именного — по коду с почты ---------- */
  var mn = null, busy = false, part = '';   /* part — окно настроек бизнеса: номер только этой страницы */
  function show(v, shop) { var b = el('span', 'nm' + (shop ? ' biz' : '')); fill(b, v); return b; }
  function mine(only) {
    part = typeof only === 'string' ? only : '';
    if (!mn) {
      mn = el('section', 'ppl pv mn'); mn.id = 'myNums'; mn.hidden = true;
      var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'mnBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', function () { mn.hidden = true; });
      head.appendChild(back); head.appendChild(el('b', 'ppl-title', 'Мои номера')); head.appendChild(el('span', 'ppl-gap')); mn.appendChild(head);
      var body = el('div', 'ppl-body'); body.id = 'mnBody'; mn.appendChild(body);
      var ask = el('div', 'mn-ask'); ask.id = 'mnAsk'; ask.hidden = true; mn.appendChild(ask);
      document.body.appendChild(mn);
    }
    mn.hidden = false; document.getElementById('mnAsk').hidden = true; load();
  }
  function load() {
    var b = document.getElementById('mnBody'); b.textContent = '';
    if (!live()) { b.appendChild(el('p', 'pv-lead', 'В режиме показа номера недоступны.')); return; }
    var wait = el('div', 'ppl-wait', 'Загружаю…'); b.appendChild(wait);
    SRV.myNumbers().then(function (d) {
      wait.remove(); d = d || {}; var all = d.shops || [], shops = part ? all.filter(function (x) { return x.id === part; }) : all, owned = d.owned || [], nameOf = function (id) { var s = all.filter(function (x) { return x.id === id; })[0]; return s ? s.name : ''; };
      b.appendChild(el('p', 'pv-lead', 'По номеру вас находят и вам звонят внутри приложения. Настоящий телефон никто не видит.'));
      var pb = part ? el('div') : b; pb.appendChild(el('h4', 'cr-h', 'Личный номер'));
      var pc = el('div', 'pv-card mn-card'), pr = el('div', 'mn-row'); pr.id = 'mnPersonal';
      if (d.personal) { pr.appendChild(show(d.personal)); pr.appendChild(el('span', 'mn-sub', d.personal[1] === 'founder' ? 'Номер основателя' : 'Ваша личная страница')); } else { pr.appendChild(el('span', 'mn-sub', 'Появится, когда вы заполните свою страницу.')); }
      pc.appendChild(pr); pb.appendChild(pc);
      if (shops.length) {
        b.appendChild(el('h4', 'cr-h', part ? 'Номер этой страницы' : shops.length > 1 ? 'Страницы дел' : 'Страница дела'));
        var sc = el('div', 'pv-card mn-card');
        shops.forEach(function (s) {
          var r = el('div', 'mn-row'); r.setAttribute('data-shop', s.id); var t = el('span', 'mn-txt'); t.appendChild(el('b', '', s.name));
          t.appendChild(el('span', 'mn-sub', s.num ? (s.kind === 'gold' ? 'Именной номер' : 'Рабочий номер страницы') : 'Без номера: звонить и писать вам можно и так'));
          r.appendChild(t); if (s.num) { r.appendChild(show([s.num, s.kind], true)); }
          else if (window.APP_NUMSHOP && window.APP_NUMSHOP.forShop) { var gb = el('button', 'mn-get', 'Подключить'); gb.type = 'button'; gb.setAttribute('aria-label', 'Подключить номер странице ' + s.name); gb.addEventListener('click', function () { window.APP_NUMSHOP.forShop({ id: s.id, name: s.name }, load); }); r.appendChild(gb); }
          sc.appendChild(r);
        });
        b.appendChild(sc);
      }
      b.appendChild(el('h4', 'cr-h', 'Именные номера'));
      var shopBtn = function () { var sb = el('button', 'mn-shop'); sb.type = 'button'; sb.id = 'mnShop'; sb.appendChild(el('b', '', 'Витрина красивых номеров')); sb.appendChild(el('span', '', 'Короткие номера: 77 777, 12 321, 500 500…')); sb.appendChild(el('i', '', '›')); sb.addEventListener('click', function () { if (window.APP_NUMSHOP) { window.APP_NUMSHOP.open(); } }); return sb; };
      if (!owned.length) { var em = el('p', 'mn-empty', 'Именных номеров у вас пока нет. Выберите красивый короткий номер в витрине.'); em.id = 'mnEmpty'; b.appendChild(em); b.appendChild(shopBtn()); return; }
      b.appendChild(el('p', 'cr-note mn-note', 'Именной номер записан за вашей почтой' + (d.mail ? ' ' + d.mail : '') + '. Его можно поставить на личную страницу или на страницы дел и переносить на новые. Каждое действие подтверждается кодом из письма.'));
      var canMe = !part && Object.prototype.hasOwnProperty.call(d, 'personal_free');
      owned.forEach(function (o) {
        var card = el('div', 'pv-card mn-own'); card.setAttribute('data-num', o.num);
        var top = el('div', 'mn-top'); top.appendChild(show([o.num, 'gold']));
        top.appendChild(el('span', 'mn-sub', o.waiting ? 'Ждёт вас' : o.me ? 'Стоит на вашей личной странице' : (o.shops.length ? (o.shops.length > 1 ? 'Общий для ' + o.shops.length + ' страниц' : 'Стоит на странице «' + nameOf(o.shops[0]) + '»') : 'Свободен: не стоит ни на одной странице')));
        card.appendChild(top);
        if (o.waiting) {
          var cb = el('button', 'mn-btn main', 'Вернуть номер'); cb.type = 'button'; cb.addEventListener('click', function () {
            confirmAsk(d, 'Вернуть номер ' + fmt(o.num) + '?', 'Номер записан за вашей почтой. После кода из письма он снова станет вашим.', 'Вернуть', function () { return SRV.numberClaim(o.num); }, 'Номер ' + fmt(o.num) + ' снова ваш.');
          });
          card.appendChild(cb);
        } else {
          /* личная страница: именной номер стоит либо на ней, либо на страницах дел */
          if (canMe) {
            var busy = !o.me && o.shops.length > 0, mr = el('button', 'pv-row mn-me' + (o.me ? ' on' : '')); mr.type = 'button'; mr.setAttribute('role', 'switch'); mr.setAttribute('aria-checked', o.me ? 'true' : 'false'); mr.setAttribute('data-me', '1');
            var mt = el('span', 'pv-txt'); mt.appendChild(el('b', '', 'Моя личная страница')); mt.appendChild(el('span', '', o.me ? 'Номер стоит на вашей странице' : (busy ? 'Сначала снимите номер со страниц дел' : 'Сделать этот номер своим личным'))); mr.appendChild(mt); mr.appendChild(el('i', 'pv-sw'));
            mr.disabled = busy;
            mr.addEventListener('click', function () {
              if (o.me) { confirmAsk(d, 'Снять номер ' + fmt(o.num) + ' с личной страницы?', 'Номер останется вашим и вернётся в «Мои номера».' + (d.personal_free ? ' На страницу вернётся ваш обычный номер ' + fmt(d.personal_free) + '.' : ' На страницу вернётся обычный номер.'), 'Снять', function () { return SRV.numberOffMe(); }, 'Номер снят с личной страницы.'); return; }
              var cur = d.personal ? d.personal[0] : '', curGold = d.personal && d.personal[1] === 'gold' && owned.some(function (x) { return x.num === cur; });
              confirmAsk(d, 'Сделать ' + fmt(o.num) + ' личным номером?', 'Друзья будут звонить вам по этому номеру.' + (cur ? (curGold ? ' Номер ' + fmt(cur) + ' вернётся в «Мои номера».' : ' По прежнему номеру ' + fmt(cur) + ' вас будут находить ещё 90 дней, а после снятия именного он вернётся.') : ''), 'Согласен', function () { return SRV.numberToMe(o.num); }, 'Теперь ваш личный номер — ' + fmt(o.num) + '.');
            });
            card.appendChild(mr);
          }
          if (!shops.length) { card.appendChild(el('p', 'mn-sub pad', canMe ? 'Создадите страницу дела — номер можно будет поставить и на неё.' : 'Создайте страницу дела — и поставьте на неё этот номер.')); }
          shops.forEach(function (s) {
            var on = o.shops.indexOf(s.id) >= 0, other = (s.kind === 'gold' && !on) || !!o.me;
            var r = el('button', 'pv-row' + (on ? ' on' : '')); r.type = 'button'; r.setAttribute('role', 'switch'); r.setAttribute('aria-checked', on ? 'true' : 'false'); r.setAttribute('data-shop', s.id);
            var t = el('span', 'pv-txt'); t.appendChild(el('b', '', s.name)); t.appendChild(el('span', '', on ? 'Номер стоит на этой странице' : (o.me ? 'Сначала снимите номер с личной страницы' : other ? 'Здесь уже стоит другой именной номер' : 'Поставить номер на эту страницу'))); r.appendChild(t); r.appendChild(el('i', 'pv-sw'));
            r.disabled = other;
            r.addEventListener('click', function () {
              if (on) {
                confirmAsk(d, 'Снять номер ' + fmt(o.num) + ' со страницы «' + s.name + '»?', 'Номер останется вашим и вернётся в «Мои номера». Бесплатный номер этой страницы, если он был, вернётся на место.', 'Снять', function () { return SRV.numberDetach(s.id); }, 'Номер снят со страницы «' + s.name + '».');
                return;
              }
              var others = o.shops.map(nameOf).filter(Boolean), text = [];
              if (others.length) { text.push('Номер станет общим для страниц ' + others.concat([s.name]).map(function (x) { return '«' + x + '»'; }).join(' и ') + '. Клиент, набравший номер, сам выберет страницу.'); }
              else { text.push('Номер встанет на страницу «' + s.name + '».'); }
              if (s.num) { text.push('Номер ' + fmt(s.num) + ' этой страницы уступит место: по нему вас будут находить ещё 90 дней, а после снятия именного он вернётся.'); }
              confirmAsk(d, (others.length ? 'Один номер на несколько страниц?' : 'Поставить номер ' + fmt(o.num) + '?'), text.join(' '), 'Согласен', function () { return SRV.numberAttach(o.num, s.id); }, 'Номер ' + fmt(o.num) + ' стоит на странице «' + s.name + '».');
            });
            card.appendChild(r);
          });
        }
        b.appendChild(card);
      });
      b.appendChild(shopBtn());
    }).catch(function (e) { wait.remove(); b.appendChild(el('p', 'pv-lead', e && e.noFn ? 'Чтобы этот раздел заработал, выполните в базе файл «50 — мои номера».' : 'Не получилось загрузить. Проверьте связь.')); });
  }
  /* подтверждение, затем — если нужно — код с почты, затем действие */
  function confirmAsk(d, title, text, yes, act, doneText) {
    var a = document.getElementById('mnAsk'); a.textContent = ''; a.hidden = false;
    var card = el('div', 'mn-ask-card'); a.appendChild(card);
    var close = function () { a.hidden = true; busy = false; };
    a.onclick = function (e) { if (e.target === a && !busy) { close(); } };
    function fail(e) { busy = false; var m = String(e && e.message || ''); toast(/код с почты/.test(m) ? 'Сервер не принял подтверждение. Запросите код ещё раз.' : (/сначала снимите/.test(m) ? 'Сначала снимите с этой страницы прежний именной номер.' : 'Не получилось. Проверьте связь и попробуйте ещё раз.')); }
    function run() { busy = true; act().then(function () { close(); scache = {}; toast(doneText); load(); if (window.APP_BIZ && window.APP_BIZ.refresh) { try { window.APP_BIZ.refresh(); } catch (e) { /* страницы обновятся при следующем открытии */ } } }, function (e) { fail(e); if (/код с почты/.test(String(e && e.message))) { stepCode(); } }); }
    function stepAsk() {
      card.textContent = ''; card.appendChild(el('h3', '', title)); card.appendChild(el('p', '', text));
      var y = el('button', 'cl-no-main', yes); y.type = 'button'; y.id = 'mnYes'; var n = el('button', 'cl-no-x', 'Отмена'); n.type = 'button'; n.id = 'mnNo';
      y.addEventListener('click', function () { if (busy) { return; } if (d.fresh) { run(); } else { stepCode(); } }); n.addEventListener('click', close);
      card.appendChild(y); card.appendChild(n);
    }
    function stepCode() {
      card.textContent = '';
      if (!d.mail) { card.appendChild(el('h3', '', 'Нужна почта')); card.appendChild(el('p', '', 'Именной номер подтверждается кодом из письма. Сначала укажите и подтвердите почту в настройках.')); var k = el('button', 'cl-no-main', 'Понятно'); k.type = 'button'; k.addEventListener('click', close); card.appendChild(k); return; }
      card.appendChild(el('h3', '', 'Код из письма')); var p = el('p', '', 'Отправляю код на ' + d.mail + '…'); card.appendChild(p);
      var inp = el('input', 'mn-code'); inp.id = 'mnCode'; inp.type = 'text'; inp.inputMode = 'numeric'; inp.autocomplete = 'one-time-code'; inp.maxLength = 8; inp.placeholder = '• • • • • •'; inp.setAttribute('aria-label', 'Код из письма'); card.appendChild(inp);
      var y = el('button', 'cl-no-main', 'Подтвердить'); y.type = 'button'; y.id = 'mnCodeOk'; y.disabled = true; var n = el('button', 'cl-no-x', 'Отмена'); n.type = 'button'; n.addEventListener('click', close);
      card.appendChild(y); card.appendChild(n);
      SRV.passCode(d.mail).then(function () { p.textContent = 'Мы отправили код на ' + d.mail + '. Введите его — так мы убедимся, что номером распоряжаетесь вы.'; inp.focus(); },
        function (e) { p.textContent = e && e.wait ? 'Код уже отправлен недавно. Подождите минуту и проверьте почту, папку «Спам» тоже.' : 'Письмо не отправилось. Проверьте связь и попробуйте позже.'; });
      inp.addEventListener('input', function () { inp.value = inp.value.replace(/\D/g, ''); y.disabled = inp.value.length < 6; });
      y.addEventListener('click', function () {
        if (busy) { return; } busy = true; y.disabled = true;
        SRV.authVerify('email', d.mail, inp.value, 'login').then(function () { d.fresh = true; busy = false; run(); }, function () { busy = false; y.disabled = false; inp.value = ''; inp.focus(); toast('Код не подошёл. Проверьте письмо и введите ещё раз.'); });
      });
    }
    stepAsk();
  }
  window.APP_NUM = { fmt: fmt, plate: plate, place: place, placeShop: placeShop, get: get, mine: mine, reload: function () { if (mn && !mn.hidden) { load(); } }, forget: function () { cache = {}; scache = {}; },
    back: function () { if (!mn || mn.hidden) { return false; } var a = document.getElementById('mnAsk'); if (a && !a.hidden) { if (!busy) { a.hidden = true; } return true; } mn.hidden = true; return true; } };
}());
