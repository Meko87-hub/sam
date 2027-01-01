/* Номер в деле: набор номера, журнал звонков, меню номера, визитка с QR-кодом и номера-кнопки в переписке.
   Номер действует внутри ДайФу: по нему находят и звонят здесь же. С обычного телефона по нему не дозвониться —
   об этом честно сказано на экране набора. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text != null) { n.textContent = text; } return n; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function NUM() { return window.APP_NUM; }
  function fmt(n) { return NUM() ? NUM().fmt(n) : n; }
  function svg(path, fill) { return '<svg width="24" height="24" viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="' + (fill ? 'none' : 'currentColor') + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; }
  var IC = {
    call: '<path d="M6.6 3.5h3l1.5 4.2-2.2 1.5a11 11 0 005.9 5.9l1.5-2.2 4.2 1.5v3a2 2 0 01-2.2 2A17 17 0 014.6 5.7a2 2 0 012-2.2z"/>',
    video: '<rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M15.5 10.5l5-3v9l-5-3z"/>',
    write: '<path d="M4 5.5h16v10.5H9.5L5 20v-4H4z"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5a2 2 0 00-2-2h-7a2 2 0 00-2 2v7a2 2 0 002 2h2"/>',
    share: '<path d="M12 15V4M8 7.5L12 4l4 3.5"/><path d="M5 12v6a2 2 0 002 2h10a2 2 0 002-2v-6"/>',
    qr: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><path d="M13.5 13.5h3v3h-3zM20 13.5v.01M20 20v.01M16.5 20h.01M20 16.7v.01"/>',
    pad: '<circle cx="6" cy="5" r="1.2"/><circle cx="12" cy="5" r="1.2"/><circle cx="18" cy="5" r="1.2"/><circle cx="6" cy="11" r="1.2"/><circle cx="12" cy="11" r="1.2"/><circle cx="18" cy="11" r="1.2"/><circle cx="6" cy="17" r="1.2"/><circle cx="12" cy="17" r="1.2"/><circle cx="18" cy="17" r="1.2"/>',
    list: '<path d="M5 7h14M5 12h14M5 17h9"/>',
    last: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    man: '<circle cx="12" cy="8.2" r="3.8"/><path d="M4.5 20.5c.6-4.2 3.6-6.3 7.5-6.3s6.9 2.1 7.5 6.3z"/>',
    star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    page: '<rect x="5" y="3.5" width="14" height="17" rx="3"/><circle cx="12" cy="10" r="2.6"/><path d="M8 17c.7-2 2.2-2.9 4-2.9s3.3.9 4 2.9"/>',
    back: '<path d="M21 6H9.5L4 12l5.5 6H21zM17 9.5l-5 5M12 9.5l5 5"/>',
    paste: '<rect x="6" y="5" width="12" height="15" rx="2.5"/><path d="M9.5 5V4h5v1M9.5 11h5M9.5 15h3"/>',
    out: '<path d="M7 17L17 7M9.5 7H17v7.5"/>', inn: '<path d="M17 7L7 17M14.5 17H7V9.5"/>', miss: '<path d="M4 8l8 7 8-7M4 8h4M20 8h-4"/>'
  };
  function avatar(box, p) {
    box.textContent = ''; var ph = p && p.photo && /^https?:|^data:/.test(p.photo) ? p.photo : '';
    if (ph) { var im = document.createElement('img'); im.alt = ''; im.src = ph; box.appendChild(im); } else { box.textContent = ((p && (p.name || p.handle)) || '?').charAt(0).toUpperCase(); }
  }
  function copy(text, done) { var ok = function () { toast(done); }; if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok, ok); } else { ok(); } }
  function linkOf(num) { return window.location.origin + window.location.pathname + '?n=' + num; }

  /* ================= набор номера ================= */
  var page = null, digits = '', myPre = '', found = [], pick = 0, seekT = 0, seekN = 0, tab = 'pad', lastTab = 'pad', audio = null;
  var book = null, bookT = 0, bookAt = 0, bookN = 0;
  function beep(k) {
    try { if (navigator.vibrate) { navigator.vibrate(8); } } catch (e) { /* без отклика */ }
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { return; } audio = audio || new AC(); if (audio.state === 'suspended') { audio.resume(); }
      var ROW = [697, 770, 852, 941], COL = [1209, 1336, 1477], i = '123456789*0#'.indexOf(k); if (i < 0) { return; }
      var g = audio.createGain(), t = audio.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11); g.connect(audio.destination);
      [ROW[Math.floor(i / 3)], COL[i % 3]].forEach(function (f) { var o = audio.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.12); });
    } catch (e2) { /* звук недоступен */ }
  }
  function build() {
    page = el('section', 'dl'); page.id = 'dialPage'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Звонки');
    var head = el('header', 'dl-head'), back = el('button', 'dl-back'); back.type = 'button'; back.id = 'dlBack'; back.setAttribute('aria-label', 'Назад'); back.innerHTML = svg('<path d="M15 5l-7 7 7 7"/>');
    var ttl = el('div', 'dl-ttl'); ttl.appendChild(el('b', '', 'Мои звонки')); var tsub = el('span', ''); tsub.id = 'dlSub'; ttl.appendChild(tsub);
    head.appendChild(back); head.appendChild(ttl); head.appendChild(el('span', 'dl-gap')); page.appendChild(head);
    /* вкладки — внизу, под большим пальцем, как в телефоне */
    var tabs = el('nav', 'dl-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Разделы звонков');
    var t1 = el('button', 'dl-tab on'); t1.type = 'button'; t1.id = 'dlTabPad'; t1.innerHTML = svg(IC.pad, true) + '<span>Набор</span>';
    var t2 = el('button', 'dl-tab'); t2.type = 'button'; t2.id = 'dlTabLog'; t2.innerHTML = svg(IC.last) + '<span>Последние</span><i class="dl-dot" id="dlDot" hidden></i>';
    var t3 = el('button', 'dl-tab'); t3.type = 'button'; t3.id = 'dlTabBook'; t3.innerHTML = svg(IC.man, true) + '<span>Контакты</span>';
    tabs.appendChild(t1); tabs.appendChild(t2); tabs.appendChild(t3);
    /* набор */
    var pad = el('div', 'dl-pad'); pad.id = 'dlPad';
    var screen = el('div', 'dl-screen'), num = el('div', 'dl-num'); num.id = 'dlNum'; num.setAttribute('aria-live', 'polite'); var match = el('div', 'dl-match'); match.id = 'dlMatch';
    screen.appendChild(num); screen.appendChild(match); pad.appendChild(screen);
    var keys = el('div', 'dl-keys');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'paste', '0', 'back'].forEach(function (k) {
      var b = el('button', 'dl-key' + (k.length > 1 ? ' soft' : '')); b.type = 'button'; b.setAttribute('data-k', k);
      if (k === 'paste') { b.innerHTML = svg(IC.paste); b.setAttribute('aria-label', 'Вставить номер'); } else if (k === 'back') { b.innerHTML = svg(IC.back); b.setAttribute('aria-label', 'Стереть цифру'); } else { b.textContent = k; }
      keys.appendChild(b);
    });
    pad.appendChild(keys);
    var acts = el('div', 'dl-acts');
    var bv = el('button', 'dl-act video'); bv.type = 'button'; bv.id = 'dlVideo'; bv.setAttribute('aria-label', 'Видеозвонок'); bv.innerHTML = svg(IC.video);
    var bc = el('button', 'dl-call'); bc.type = 'button'; bc.id = 'dlCall'; bc.setAttribute('aria-label', 'Позвонить'); bc.innerHTML = svg(IC.call);
    var bw = el('button', 'dl-act write'); bw.type = 'button'; bw.id = 'dlWrite'; bw.setAttribute('aria-label', 'Написать'); bw.innerHTML = svg(IC.write);
    acts.appendChild(bv); acts.appendChild(bc); acts.appendChild(bw); pad.appendChild(acts);
    pad.appendChild(el('p', 'dl-note', 'Номер действует внутри ДайФу. С обычного телефона по нему не дозвониться.'));
    page.appendChild(pad);
    /* журнал */
    var log = el('div', 'dl-log'); log.id = 'dlLog'; log.hidden = true; page.appendChild(log);
    /* контакты: друзья и те, на кого я подписан; незнакомые — только через поиск */
    var book = el('div', 'dl-book'); book.id = 'dlBook'; book.hidden = true;
    var bf = el('label', 'dl-find'); bf.innerHTML = svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>');
    var bq = el('input'); bq.id = 'dlQ'; bq.type = 'text'; bq.maxLength = 30; bq.placeholder = 'Имя, @имя или номер'; bq.setAttribute('aria-label', 'Поиск по контактам и людям'); bq.autocomplete = 'off'; bq.setAttribute('autocapitalize', 'off'); bq.spellcheck = false; bf.appendChild(bq);
    book.appendChild(bf); var bl = el('div', 'dl-blist'); bl.id = 'dlBList'; book.appendChild(bl); page.appendChild(book);
    page.appendChild(tabs);
    document.body.appendChild(page);
    t3.addEventListener('click', function () { chosen = true; setTab('book'); });
    bq.addEventListener('input', function () { window.clearTimeout(bookT); bookT = window.setTimeout(drawBook, 250); });

    back.addEventListener('click', close);
    t1.addEventListener('click', function () { setTab('pad'); }); t2.addEventListener('click', function () { chosen = true; setTab('log'); });
    var holdT = 0;
    keys.addEventListener('click', function (e) { var b = e.target.closest('.dl-key'); if (b) { press(b.getAttribute('data-k')); } });
    keys.addEventListener('pointerdown', function (e) { var b = e.target.closest('.dl-key'); if (b && b.getAttribute('data-k') === 'back') { holdT = window.setTimeout(function () { digits = ''; draw(); seek(); }, 550); } });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { keys.addEventListener(ev, function () { window.clearTimeout(holdT); }); });
    bc.addEventListener('click', function () { act('call'); }); bv.addEventListener('click', function () { act('video'); }); bw.addEventListener('click', function () { act('write'); });
    document.addEventListener('keydown', function (e) {
      var w = web(), tg = e.target, ty = tg && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable), cl = $('call');
      if (!page || page.hidden || ty || e.ctrlKey || e.metaKey || e.altKey || (!w && tab !== 'pad') || (sheet && !sheet.hidden) || (cardBox && !cardBox.hidden) || (cl && !cl.hidden && !cl.classList.contains('mini'))) { return; }
      if (w) {
        if (document.documentElement.classList.contains('ws-open')) { return; }
        if (e.key === 'Escape') { if (one) { setTab('pad'); } else if (digits) { digits = ''; draw(); seek(); } return; }
        if (one && /^[0-9]$/.test(e.key)) { setTab('pad'); } if (e.key === 'Enter' && (one || !digits || (tg && tg.tagName === 'BUTTON' && !tg.classList.contains('dl-key')))) { return; }
      }
      if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); } else if (e.key === 'Backspace') { press('back'); e.preventDefault(); } else if (e.key === 'Enter') { act('call'); } else if (e.key === 'Escape') { close(); }
    });
    page.addEventListener('paste', function (e) { var t = (e.clipboardData && e.clipboardData.getData('text')) || ''; take(t); e.preventDefault(); });
  }
  function take(t) { var d = String(t || '').replace(/\D/g, '').slice(0, 12); if (!d) { toast('В буфере нет номера.'); return; } digits = d; draw(); seek(); }
  function press(k) {
    if (k === 'paste') {
      if (navigator.clipboard && navigator.clipboard.readText) { navigator.clipboard.readText().then(take, function () { toast('Не получилось прочитать буфер. Введите номер цифрами.'); }); } else { toast('Введите номер цифрами.'); }
      return;
    }
    if (k === 'back') { if (!digits) { return; } digits = digits.slice(0, -1); beep(''); }
    else { if (digits.length >= 12) { return; } digits += k; beep(k); }
    draw(); seek();
  }
  function valid(n) { return [5, 6, 7, 8, 9, 12].indexOf(n) >= 0; }
  /* цифры на экране: при наборе до 7 цифр перед ними бледно стоит код моего города — номер виден целиком */
  function draw() {
    var box = $('dlNum'); box.textContent = ''; box.classList.toggle('empty', !digits);
    if (!digits) { box.appendChild(el('span', 'dl-ph', 'Введите номер')); return; }
    var d = digits, pre = '';
    if (d.length <= 7 && myPre) { pre = myPre.slice(0, 3) + ' ' + myPre.slice(3) + ' '; }
    var body;
    if (d.length <= 7) { body = d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d; }
    else { body = d.slice(0, 3) + ' ' + d.slice(3, 5) + (d.length > 5 ? ' ' + d.slice(5, 8) : '') + (d.length > 8 ? ' ' + d.slice(8) : ''); }
    if (pre) { box.appendChild(el('small', '', pre)); }
    box.appendChild(el('b', '', body)); box.classList.toggle('long', (pre + body).length > 13);
  }
  function target() { return found[pick] || null; }
  function paint() {
    var m = $('dlMatch'); m.textContent = ''; var t = target(), ready = !!t, can = ready && window.APP_CALL && window.APP_CALL.able && window.APP_CALL.able();
    $('dlCall').disabled = !can; $('dlVideo').disabled = !can; $('dlWrite').disabled = !ready; $('dlCall').classList.toggle('go', !!can);
    if (!digits) { m.appendChild(el('p', 'dl-hint', 'В своём городе хватит 7 цифр. Для другого города — все 12.')); return; }
    if (m._wait) { m.appendChild(el('p', 'dl-hint', 'Ищу…')); return; }
    if (!valid(digits.length)) { m.appendChild(el('p', 'dl-hint', digits.length < 7 ? 'Ещё ' + (7 - digits.length) + ' — и найду человека в вашем городе.' : 'Для другого города нужны все 12 цифр. Осталось: ' + (12 - digits.length) + '.')); return; }
    if (!found.length) { m.appendChild(el('p', 'dl-hint bad', digits.length === 7 ? 'В вашем городе такого номера нет. Для другого города введите все 12 цифр.' : 'Такого номера нет. Проверьте цифры.')); return; }
    found.forEach(function (x, i) {
      var c = el('button', 'dl-who' + (i === pick ? ' on' : '')); c.type = 'button'; c.setAttribute('data-i', i);
      var av = el('span', 'dl-ava' + (x.shop ? ' biz' : '')); avatar(av, x.shop || x.person); c.appendChild(av);
      var tx = el('span', 'dl-wt'); tx.appendChild(el('b', '', x.shop ? x.shop.name : (x.person.name || '@' + x.person.handle)));
      tx.appendChild(el('span', '', x.shop ? 'Страница дела' + (x.shop.city ? ' · ' + x.shop.city : '') : '@' + x.person.handle + (x.person.city ? ' · ' + x.person.city : '')));
      c.appendChild(tx); c.appendChild(el('i', 'dl-go', '›'));
      c.addEventListener('click', function () { if (found.length > 1 && i !== pick) { pick = i; paint(); return; } openPage(x); });
      m.appendChild(c);
    });
    if (found.length > 1) { m.appendChild(el('p', 'dl-hint', 'Один номер у нескольких страниц. Выберите нужную.')); }
  }
  function seek() {
    window.clearTimeout(seekT); found = []; pick = 0; var m = $('dlMatch'), d = digits, my = (seekN += 1);
    m._wait = ONLINE && valid(d.length); paint(); if (!m._wait) { return; }
    seekT = window.setTimeout(function () {
      Promise.all([SRV.numberFind(d).catch(function () { return null; }), SRV.shopNumberFind ? SRV.shopNumberFind(d).catch(function () { return []; }) : []]).then(function (r) {
        if (my !== seekN) { return; } var list = [];
        if (r[0] && r[0].id) { list.push({ person: r[0], num: r[0].num || d }); }
        (r[1] || []).forEach(function (s) { list.push({ shop: { id: s.id, name: s.name, city: s.city || '', photo: '' }, num: s.num || d }); });
        found = list; m._wait = false; paint();
      });
    }, 320);
  }
  function openPage(x) {
    if (x.person) { close(); if (window.APP_ME) { window.APP_ME.show(x.person); } return; }
    SRV.shopById(x.shop.id).then(function (full) { if (full && window.APP_BIZ) { close(); window.APP_BIZ.view(full); } }, function () { toast('Страница не открылась: нет связи с сервером.'); });
  }
  function act(kind) {
    var t = target(), CL = window.APP_CALL; if (!t) { toast(digits ? 'Сначала введите номер целиком.' : 'Введите номер.'); return; }
    if (kind === 'write') { close(); if (CL) { CL.write(t.person || null, t.shop || null); } return; }
    if (!CL || !CL.able || !CL.able()) { toast('Этот браузер не умеет звонить.'); return; }
    CL.to(t.shop ? { shop: t.shop } : { person: t.person }, kind === 'video');
  }
  function setTab(t) {
    if (web()) { webTab(t); return; } if (webOn) { webOn = false; webHide(); }
    tab = t; $('dlTabPad').classList.toggle('on', t === 'pad'); $('dlTabLog').classList.toggle('on', t === 'log'); $('dlTabBook').classList.toggle('on', t === 'book');
    $('dlPad').hidden = t !== 'pad'; $('dlLog').hidden = t !== 'log'; $('dlBook').hidden = t !== 'book';
    $('dlSub').textContent = t === 'pad' ? 'Набор номера' : (t === 'log' ? 'Последние звонки' : (book ? bookCount() : 'Контакты'));
    if (t === 'log') { loadLog(); } else if (t === 'book') { loadBook(); }
  }
  function open(prefill, which) {
    if (!page) { build(); }
    page.hidden = false; one = null; digits = String(prefill || '').replace(/\D/g, '').slice(0, 12); found = []; pick = 0;
    setTab(which === 'log' || which === 'book' ? which : (which === 'last' ? lastTab : 'pad')); draw(); seek(); peekMissed();
    if (!myPre && ONLINE && NUM() && NUM().get) { SRV.myId().then(function (id) { return NUM().get('man', id); }).then(function (v) { if (v && v[0] && v[0].length === 12) { myPre = v[0].slice(0, 5); draw(); } }).catch(function () {}); }
  }
  function close() { if (page) { page.hidden = true; lastTab = tab; } }

  /* ================= журнал звонков ================= */
  function when(iso) {
    var d = new Date(iso), n = new Date(), p = function (x) { return String(x).padStart(2, '0'); }, hm = p(d.getHours()) + ':' + p(d.getMinutes());
    var day = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); }, diff = Math.round((day(n) - day(d)) / 86400000);
    if (diff === 0) { return hm; } if (diff === 1) { return 'вчера, ' + hm; } return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ', ' + hm;
  }
  function long(s) { s = Math.max(0, Math.round(s)); if (s < 60) { return s + ' с'; } var m = Math.floor(s / 60); return m + ' мин' + (s % 60 ? ' ' + (s % 60) + ' с' : ''); }
  function loadLog() {
    var box = $('dlLog'), w = web(); if (!w || !logs) { box.textContent = ''; }
    if (!ONLINE) { box.appendChild(el('p', 'dl-empty', 'В режиме показа журнала нет.')); return; }
    if (!w || !logs) { box.appendChild(el('p', 'dl-empty', 'Загружаю…')); }
    SRV.callLog().then(function (list) {
      logs = list; if (!page.hidden && (!w || tab === 'log')) { seenMissed(list); } box.textContent = ''; if (w && one) { paintOne(); }
      /* на ноутбуке у каждого одна строка с последним звонком: вся история открывается справа */
      if (w) { if (!list.length && !chosen && tab === 'log') { setTab('book'); return; } var key = {}; list = list.filter(function (c) { var k = c.shop || c.other.id; if (key[k]) { key[k].n += 1; return false; } c.n = 1; key[k] = c; return true; }); }
      if (!list.length) { var e = el('div', 'dl-empty big'); e.innerHTML = svg(IC.call); e.appendChild(el('b', '', 'Звонков пока нет')); e.appendChild(el('span', '', 'Наберите номер или позвоните со страницы человека — звонок появится здесь.')); box.appendChild(e); return; }
      list.forEach(function (c) {
        var kind = c.missed ? (c.out ? 'none' : 'miss') : (c.out ? 'out' : 'inn');
        var r = el('div', 'dl-row ' + kind); r.setAttribute('data-id', c.id); r.setAttribute('data-who', c.shop || c.other.id);
        var main = el('button', 'dl-rmain'); main.type = 'button';
        var av = el('span', 'dl-ava' + (c.shop ? ' biz' : '')); avatar(av, c.shop ? { name: c.shopName } : c.other); main.appendChild(av);
        var tx = el('span', 'dl-wt'); tx.appendChild(el('b', '', c.shop ? (c.shopName || 'Страница дела') : (c.other.name || '@' + c.other.handle)));
        var sub = el('span', 'dl-rs'); sub.innerHTML = svg(kind === 'out' ? IC.out : (kind === 'inn' ? IC.inn : IC.miss));
        sub.appendChild(el('em', '', (kind === 'miss' ? 'Пропущенный' : (kind === 'none' ? 'Не дозвонились' : (c.out ? 'Исходящий' : 'Входящий'))) + (c.video ? ' · видео' : '') + (c.n > 1 ? ' · всего ' + c.n : (c.dur ? ' · ' + long(c.dur) : ''))));
        tx.appendChild(sub); var nl = el('span', 'dl-rn'); tx.appendChild(nl); main.appendChild(tx);
        main.appendChild(el('time', 'dl-rt', w ? when(c.at).split(',')[0] : when(c.at)));
        var who = c.shop ? { shop: { id: c.shop, name: c.shopName, photo: '' } } : { person: c.other }, numOf = '', numKind = '';
        if (NUM() && NUM().get) { NUM().get(c.shop ? 'shop' : 'man', c.shop || c.other.id).then(function (v) { if (v) { numOf = v[0]; numKind = v[1]; nl.textContent = fmt(v[0]); } }); }
        main.addEventListener('click', function () { menu({ num: numOf, kind: numKind, person: who.person || null, shop: who.shop || null }); });
        var call = el('button', 'dl-rcall'); call.type = 'button'; call.setAttribute('aria-label', 'Перезвонить'); call.innerHTML = svg(IC.call);
        call.addEventListener('click', function () { if (window.APP_CALL) { window.APP_CALL.to(who, false); } });
        r.appendChild(main); r.appendChild(call); box.appendChild(r);
      });
      if (w) { mark(); }
    }).catch(function () { if (w && logs) { return; } box.textContent = ''; box.appendChild(el('p', 'dl-empty', 'Журнал не загрузился. Проверьте связь.')); });
  }

  /* пропущенные: точка на вкладке «Последние», пока журнал не открыт */
  function seenAt() { try { return window.localStorage.getItem('dial.seen') || ''; } catch (e) { return ''; } }
  function seenMissed(list) { var top = list.length ? list[0].at : ''; if (top) { try { window.localStorage.setItem('dial.seen', top); } catch (e) { /* закрыто */ } } missN = 0; var d = $('dlDot'); if (d) { d.hidden = true; } }
  var missN = 0;
  function peekMissed() {
    if (!ONLINE || (tab === 'log' && (!web() || (page && !page.hidden)))) { return; }
    SRV.callLog().then(function (list) { var s = seenAt(), n = list.filter(function (c) { return c.missed && !c.out && c.at > s; }).length, d = $('dlDot'); missN = n; if (web() && window.APP_WEB && window.APP_WEB.paint) { window.APP_WEB.paint(); } if (d) { d.hidden = !n; d.textContent = n > 9 ? '9+' : String(n || ''); } }).catch(function () {});
  }

  /* ================= контакты ================= */
  function favs() { try { return JSON.parse(window.localStorage.getItem('dial.fav') || '[]'); } catch (e) { return []; } }
  function isFav(id) { return favs().indexOf(id) >= 0; }
  function setFav(id, on) { var f = favs().filter(function (x) { return x !== id; }); if (on) { f.push(id); } try { window.localStorage.setItem('dial.fav', JSON.stringify(f.slice(-60))); } catch (e) { /* закрыто */ } }
  function bookCount() { var n = book ? book.length : 0, m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? 'контактов' : (k === 1 ? 'контакт' : (k > 1 && k < 5 ? 'контакта' : 'контактов'))); }
  function pageAll(id, kind) {
    var out = [], step = function (off) { return SRV.peopleList(id, kind, '', off).then(function (rows) { out = out.concat(rows || []); return rows && rows.length >= 30 && off < 570 ? step(off + 30) : out; }); };
    return step(0);
  }
  function loadBook() {
    var box = $('dlBList');
    if (!ONLINE) { box.textContent = ''; box.appendChild(el('p', 'dl-empty', 'В режиме показа контактов нет.')); return; }
    if (book && Date.now() - bookAt < 60000) { drawBook(); return; }
    if (!book) { box.textContent = ''; box.appendChild(el('p', 'dl-empty', 'Загружаю…')); }
    var my = (bookN += 1);
    SRV.myId().then(function (id) { /* страницы дел после файла базы 82 приходят отдельным списком */
      return Promise.all([pageAll(id, 'friends'), pageAll(id, 'following'), id, pageAll(id, 'biz').catch(function () { return []; })]); }).then(function (r) {
      if (my !== bookN) { return; } r[1] = r[1].concat(r[3]); var by = {};
      r[0].forEach(function (x) { if (x.friend === 'ok') { by[x.id] = { id: x.id, shop: false, name: x.name, handle: x.handle, city: x.city, photo: x.photo, friend: true }; } });
      r[1].forEach(function (x) { if (!by[x.id]) { by[x.id] = { id: x.id, shop: x.what === 'shop', name: x.name, handle: x.handle, city: x.city, photo: x.photo, friend: false }; } });
      book = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ru', { sensitivity: 'base' }); });
      bookAt = Date.now(); if (tab === 'book') { $('dlSub').textContent = bookCount(); } drawBook();
      /* номера — двумя запросами на всех сразу */
      var men = book.filter(function (c) { return !c.shop; }).map(function (c) { return c.id; }), shops = book.filter(function (c) { return c.shop; }).map(function (c) { return c.id; });
      var put = function (res) { var ch = false; book.forEach(function (c) { if (res && res[c.id]) { c.num = res[c.id][0]; c.numk = res[c.id][1]; ch = true; } }); if (ch && my === bookN) { drawBook(); } };
      if (men.length) { SRV.numbersOf(men.slice(0, 200)).then(put, function () {}); }
      if (shops.length && SRV.shopNumbersOf) { SRV.shopNumbersOf(shops.slice(0, 200)).then(put, function () {}); }
    }).catch(function () { if (my !== bookN) { return; } box.textContent = ''; box.appendChild(el('p', 'dl-empty', 'Контакты не загрузились. Проверьте связь.')); });
  }
  function who(c) { return c.shop ? { shop: { id: c.id, name: c.name, city: c.city, photo: c.photo || '' } } : { person: { id: c.id, name: c.name, handle: c.handle, city: c.city, photo: c.photo } }; }
  function bookRow(c, stranger) {
    var r = el('div', 'dl-row dl-crow'); r.setAttribute('data-id', c.id); r.setAttribute('data-who', c.id);
    var main = el('button', 'dl-rmain'); main.type = 'button';
    var av = el('span', 'dl-ava' + (c.shop ? ' biz' : '')); avatar(av, c); main.appendChild(av);
    var tx = el('span', 'dl-wt'); var nm = el('b', '', c.name || '@' + c.handle); if (!stranger && isFav(c.id)) { var st = el('i', 'dl-star'); st.innerHTML = svg(IC.star, true); nm.appendChild(st); } tx.appendChild(nm);
    tx.appendChild(el('span', 'dl-rs', c.num ? fmt(c.num) : (c.shop ? 'Страница дела' : (c.handle ? '@' + c.handle : '')) + (stranger && c.city ? ' · ' + c.city : '')));
    main.appendChild(tx);
    var w = who(c);
    main.addEventListener('click', function () { menu({ num: c.num || '', kind: c.numk || '', person: w.person || null, shop: w.shop || null, contact: !stranger, id: c.id }); });
    var call = el('button', 'dl-rcall'); call.type = 'button'; call.setAttribute('aria-label', 'Позвонить: ' + (c.name || '')); call.innerHTML = svg(IC.call);
    call.addEventListener('click', function () { if (window.APP_CALL) { window.APP_CALL.to(w, false); } });
    r.appendChild(main); r.appendChild(call); return r;
  }
  function drawBook() { paintBook(); if (web()) { mark(); } }
  function paintBook() {
    var box = $('dlBList'); if (!box || !book) { return; } box.textContent = '';
    var q = ($('dlQ').value || '').trim(), s = q.toLowerCase().replace(/^@/, ''), dq = /^[\d\s]+$/.test(q) ? q.replace(/\D/g, '') : '';
    var list = !s ? book : book.filter(function (c) { return String(c.name || '').toLowerCase().indexOf(s) >= 0 || String(c.handle || '').toLowerCase().indexOf(s) >= 0 || (dq && c.num && c.num.indexOf(dq) >= 0); });
    if (!s) {
      /* моя карточка */
      var me = window.APP_ME && window.APP_ME.card ? window.APP_ME.card() : {}, mc = el('button', 'dl-me'); mc.type = 'button'; mc.id = 'dlMe';
      var ma = el('span', 'dl-ava big'); avatar(ma, me); mc.appendChild(ma); var mt = el('span', 'dl-wt'); mt.appendChild(el('b', '', me.name || 'Моя страница')); var mnum = el('span', 'dl-rs', 'Мой номер'); mt.appendChild(mnum); mc.appendChild(mt); mc.appendChild(el('i', 'dl-go', '›'));
      var myNum = null; SRV.myId().then(function (id) { return NUM().get('man', id); }).then(function (v) { if (v) { myNum = v; mnum.textContent = 'Мой номер · ' + fmt(v[0]); } }).catch(function () {});
      mc.addEventListener('click', function () { menu({ num: myNum ? myNum[0] : '', kind: myNum ? myNum[1] : '', person: me, own: true }); });
      box.appendChild(mc);
      if (!book.length) { var e = el('div', 'dl-empty big'); e.innerHTML = svg(IC.man, true); e.appendChild(el('b', '', 'Контактов пока нет')); e.appendChild(el('span', '', 'Здесь появятся ваши друзья и те, на кого вы подпишетесь. Найдите человека по имени или номеру в строке сверху.')); box.appendChild(e); return; }
      var fv = book.filter(function (c) { return isFav(c.id); });
      if (fv.length) { var fh = el('h4', 'dl-h fav'); fh.innerHTML = svg(IC.star, true); fh.appendChild(el('span', '', 'Избранное')); box.appendChild(fh); var fc = el('div', 'dl-card'); fc.id = 'dlFav'; fv.forEach(function (c) { fc.appendChild(bookRow(c)); }); box.appendChild(fc); }
    }
    /* по алфавиту, с буквами */
    var letter = '', card = null;
    list.forEach(function (c) {
      var L = (String(c.name || c.handle || '#').trim().charAt(0) || '#').toUpperCase(); if (!/[A-ZА-ЯЁ]/.test(L)) { L = '#'; }
      if (L !== letter) { letter = L; box.appendChild(el('h4', 'dl-h', L)); card = el('div', 'dl-card'); box.appendChild(card); }
      card.appendChild(bookRow(c));
    });
    if (s && !list.length) { box.appendChild(el('p', 'dl-empty small', 'Среди ваших контактов такого нет.')); }
    /* незнакомые — только когда ищут */
    if (s.length >= 2) {
      var mark = el('div', 'dl-others'); mark.id = 'dlOthers'; box.appendChild(mark); var asked = q;
      SRV.findPeople(q).then(function (found) {
        if (($('dlQ').value || '').trim() !== asked) { return; }
        var known = {}; book.forEach(function (c) { known[c.id] = 1; });
        var rest = (found || []).filter(function (p) { return !known[p.id]; }); if (!rest.length) { return; }
        mark.appendChild(el('h4', 'dl-h', 'Другие люди в ДайФу')); var oc = el('div', 'dl-card');
        rest.forEach(function (p) { oc.appendChild(bookRow({ id: p.id, shop: false, name: p.name, handle: p.handle, city: p.city, photo: p.photo, num: p.num || '' }, true)); });
        mark.appendChild(oc); mark.appendChild(el('p', 'dl-hint', 'Подпишитесь или добавьте в друзья — и человек появится в контактах.'));
      }).catch(function () {});
    }
  }

  /* ================= ноутбук: слева последние и контакты, справа набор и мой номер или карточка человека ================= */
  var one = null, logs = null, chosen = false, webOn = false, mineKey = '';
  function web() { return document.documentElement.classList.contains('web'); }
  function btn(cls, icon, text, fn, id) { var b = el('button', cls); b.type = 'button'; if (id) { b.id = id; } if (icon) { b.innerHTML = svg(icon); } b.appendChild(el('span', '', text)); b.addEventListener('click', fn); return b; }
  function webBuild() {
    webOn = true; if ($('dlGo')) { $('dlGo').hidden = false; return; }
    var g = btn('dl-goto', IC.pad, 'Набрать номер', function () { setTab('pad'); }, 'dlGo'); page.appendChild(g);
    var m = el('section', 'dl-mine'); m.id = 'dlMine'; page.appendChild(m); var o = el('section', 'dl-one'); o.id = 'dlOne'; o.hidden = true; page.appendChild(o);
    document.addEventListener('paste', function (e) { var t = e.target; if (!web() || !page || page.hidden || (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) || page.contains(t)) { return; } var d = (e.clipboardData && e.clipboardData.getData('text')) || ''; if (/\d{3}/.test(d)) { if (one) { setTab('pad'); } take(d); e.preventDefault(); } });
    var call = $('call'); if (call && window.MutationObserver) { new MutationObserver(function () { if (call.hidden && page && !page.hidden && web()) { window.setTimeout(loadLog, 1500); } }).observe(call, { attributes: true, attributeFilter: ['hidden'] }); }
  }
  function webHide() { ['dlGo', 'dlMine', 'dlOne'].forEach(function (id) { if ($(id)) { $(id).hidden = true; } }); }
  function webTab(t) {
    var first = !webOn; webBuild(); if (t === 'pad') { one = null; } var was = tab; tab = t === 'pad' ? (was === 'book' ? 'book' : 'log') : t;
    $('dlTabPad').classList.remove('on'); $('dlTabLog').classList.toggle('on', tab === 'log'); $('dlTabBook').classList.toggle('on', tab === 'book'); $('dlLog').hidden = tab !== 'log'; $('dlBook').hidden = tab !== 'book';
    right(); if (t !== 'pad' || first || was === 'pad' || !logs) { if (tab === 'log') { loadLog(); if (!book) { loadBook(); } } else { loadBook(); loadLog(); } }
  }
  function right() { $('dlPad').hidden = !!one; $('dlMine').hidden = !!one; $('dlOne').hidden = !one; $('dlGo').classList.toggle('on', !one); mark(); if (one) { paintOne(); } else { paintMine(); } }
  function mark() { Array.prototype.forEach.call(page.querySelectorAll('.dl-row'), function (r) { r.classList.toggle('on', !!one && r.getAttribute('data-who') === one.id); }); }
  function showOne(o) {
    var x = o.shop || o.person || {}, id = x.id; one = { id: id, num: o.num || '', kind: o.kind || '', person: o.person || null, shop: o.shop || null }; right(); $('dlOne').scrollTop = 0;
    if (!one.num && NUM() && NUM().get) { NUM().get(o.shop ? 'shop' : 'man', id).then(function (v) { if (v && one && one.id === id) { one.num = v[0]; one.kind = v[1]; paintOne(); } }); }
  }
  function kindOf(c) { return c.missed ? (c.out ? 'none' : 'miss') : (c.out ? 'out' : 'inn'); }
  function plateOf(o) { var pl = el('div', 'ns-num' + (o.kind === 'gold' || o.kind === 'founder' ? ' gold' : (o.shop ? ' biz' : ''))), f = fmt(o.num); if (o.num.length === 12) { pl.appendChild(el('small', '', f.slice(0, 6))); pl.appendChild(el('span', '', f.slice(7))); } else { pl.appendChild(el('span', '', f)); } return pl; }
  function paintOne() {
    var b = $('dlOne'), o = one, x = o.shop || o.person || {}, CL = window.APP_CALL, can = CL && CL.able && CL.able(), tgt = o.shop ? { shop: o.shop } : { person: o.person }, y = b.scrollTop; b.textContent = '';
    var top = el('div', 'dl-otop'), av = el('span', 'dl-ava huge' + (o.shop ? ' biz' : '')); avatar(av, x); top.appendChild(av); top.appendChild(el('h2', '', x.name || (x.handle ? '@' + x.handle : 'Страница')));
    top.appendChild(el('p', '', [o.shop ? 'Бизнес-страница' : (x.handle ? '@' + x.handle : ''), x.city || ''].filter(Boolean).join(' · '))); if (o.num) { top.appendChild(plateOf(o)); } b.appendChild(top);
    var big = el('div', 'dl-big'); if (can) { big.appendChild(btn('c-call', IC.call, 'Позвонить', function () { CL.to(tgt, false); }, 'doCall')); big.appendChild(btn('c-video', IC.video, 'Видеозвонок', function () { CL.to(tgt, true); }, 'doVideo')); }
    big.appendChild(btn('c-write', IC.write, 'Написать', function () { close(); if (CL) { CL.write(o.person || null, o.shop || null); } }, 'doWrite')); b.appendChild(big); if (!can) { b.appendChild(el('p', 'dl-hint', 'Этот браузер не умеет звонить. Откройте DaiFu в Chrome или Edge.')); }
    var sm = el('div', 'dl-small'); sm.appendChild(btn('', IC.page, 'Открыть страницу', function () { openPage(o.person ? { person: o.person } : { shop: o.shop }); }, 'doPage'));
    if (o.num) { sm.appendChild(btn('', IC.copy, 'Скопировать номер', function () { copy(fmt(o.num), 'Номер ' + fmt(o.num) + ' скопирован'); }, 'doCopy')); }
    if (book && book.some(function (c) { return c.id === o.id; })) { var f = isFav(o.id); sm.appendChild(btn(f ? 'gold' : '', IC.star, f ? 'В избранном' : 'В избранное', function () { setFav(o.id, !f); toast(f ? 'Убрано из избранного.' : 'Добавлено в избранное.'); drawBook(); mark(); paintOne(); }, 'doFav')); } b.appendChild(sm);
    var h = (logs || []).filter(function (c) { return (c.shop || c.other.id) === o.id; }), box = el('div', 'dl-hist'); box.id = 'dlHist'; box.appendChild(el('h3', '', 'История звонков'));
    if (!h.length) { box.appendChild(el('p', 'dl-hint', 'Вы ещё не созванивались.')); }
    h.forEach(function (c) { var k = kindOf(c), r = el('div', 'dl-hrow ' + k); r.innerHTML = svg(k === 'out' ? IC.out : (k === 'inn' ? IC.inn : IC.miss)); r.appendChild(el('b', '', (k === 'miss' ? 'Пропущенный' : k === 'none' ? 'Не дозвонились' : c.out ? 'Исходящий' : 'Входящий') + (c.video ? ', видео' : ''))); r.appendChild(el('span', '', c.dur ? long(c.dur) : '')); r.appendChild(el('time', '', when(c.at))); box.appendChild(r); });
    b.appendChild(box); b.appendChild(el('p', 'dl-hint', 'Звонок идёт внутри DaiFu: настоящий телефон никто не видит.')); b.scrollTop = y;
  }
  /* моя визитка справа от набора: номер, QR-код и ссылка всегда под рукой. В режиме бизнеса — рабочий номер, если он есть */
  function paintMine() {
    var b = $('dlMine'); if (!ONLINE || !NUM() || !NUM().get) { b.textContent = ''; return; } var as = window.APP_WEB && window.APP_WEB.as ? window.APP_WEB.as() : '', shop = as && window.APP_BIZ ? window.APP_BIZ.pages().filter(function (p) { return p.id === as; })[0] : null, me = window.APP_ME && window.APP_ME.card ? window.APP_ME.card() : {};
    (shop ? NUM().get('shop', shop.id) : Promise.resolve(null)).then(function (v) { if (v) { return { num: v[0], kind: v[1], shop: shop }; } return SRV.myId().then(function (id) { return NUM().get('man', id); }).then(function (z) { return z ? { num: z[0], kind: z[1], person: me } : null; }); }).then(function (o) {
      if (one) { mineKey = ''; } var name = o ? (o.shop ? o.shop.name : me.name || '') : '', photo = o ? (o.shop ? o.shop.photo : me.photo) || '' : '', k = o ? [o.num, name, photo.length].join('|') : 'нет'; if (k === mineKey && b.firstChild) { return; } mineKey = k; b.textContent = '';
      if (!o) { b.appendChild(el('h3', '', 'Ваш номер в DaiFu')); b.appendChild(el('p', 'dl-hint', 'Номер появится, когда вы заполните свою страницу.')); return; }
      b.appendChild(el('h3', '', o.shop ? 'Рабочий номер' : 'Ваш номер в DaiFu')); b.appendChild(el('p', '', 'Отправьте визитку — и вам позвонят, не зная настоящего телефона.'));
      var cv = el('canvas', 'dl-vis'); cv.width = 1080; cv.height = 1350; cv.id = 'dlVis'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Визитка: ' + name + ', номер ' + fmt(o.num)); b.appendChild(cv);
      var row = el('div', 'dl-mbtn'); row.appendChild(btn('', IC.copy, 'Номер', function () { copy(fmt(o.num), 'Номер ' + fmt(o.num) + ' скопирован'); }, 'mnCopy')); row.appendChild(btn('', IC.share, 'Ссылка', function () { copy(linkOf(o.num), 'Ссылка скопирована. По ней сразу открывается набор вашего номера.'); }, 'mnLink'));
      row.appendChild(btn('main', IC.qr, 'Сохранить', function () { cv.toBlob(function (bl) { if (!bl) { toast('Картинка не собралась.'); return; } var a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'Визитка DaiFu.png'; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); toast('Визитка сохранена в загрузки.'); }, 'image/png'); }, 'mnSave')); b.appendChild(row);
      Promise.all([needQr(), loadImg(photo)]).then(function (z) { paintCard(cv, o, name, o.shop ? 'Бизнес-страница' : (me.handle ? '@' + me.handle : ''), z[1]); try { cv.toDataURL('image/png').length; } catch (e) { paintCard(cv, o, name, '', null); } }).catch(function () { cv.remove(); });
    }).catch(function () { /* без связи — без визитки */ });
  }
  window.setInterval(function () { if (ONLINE && web() && !document.hidden && window.APP_ME && window.APP_ME.ready && window.APP_ME.ready()) { peekMissed(); } }, 90000);
  window.setTimeout(function () { if (ONLINE && web() && window.APP_ME && window.APP_ME.ready && window.APP_ME.ready()) { peekMissed(); } }, 7000);
  window.addEventListener('resize', function () { window.setTimeout(function () { if (!page || page.hidden || web() === webOn) { return; } one = null; if (web()) { webTab('pad'); } else { webOn = false; webHide(); setTab(tab); } }, 60); });

  /* ================= меню номера ================= */
  var sheet = null;
  function menu(o) {
    if (web() && page && !page.hidden && !o.own && (o.person || o.shop)) { showOne(o); return; }
    if (!sheet) {
      sheet = el('section', 'ns'); sheet.id = 'numSheet'; sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
      sheet.appendChild(el('div', 'ns-card')); document.body.appendChild(sheet);
      sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheet.hidden = true; } });
    }
    var card = sheet.firstChild; card.textContent = ''; card.appendChild(el('i', 'ns-grab'));
    var who = o.shop || o.person || {}, name = o.shop ? o.shop.name : (who.name || (who.handle ? '@' + who.handle : ''));
    var top = el('div', 'ns-top'), av = el('span', 'dl-ava big' + (o.shop ? ' biz' : '')); avatar(av, who); top.appendChild(av);
    var tt = el('div', 'ns-tt'); tt.appendChild(el('b', '', o.own && !o.shop ? 'Мой номер' : name));
    tt.appendChild(el('span', '', o.shop ? (o.own ? 'Рабочий номер моей страницы' : 'Страница дела') : (o.own ? name : (who.handle ? '@' + who.handle : ''))));
    top.appendChild(tt); card.appendChild(top);
    if (o.num) { var pl = el('div', 'ns-num' + (o.kind === 'gold' || o.kind === 'founder' ? ' gold' : (o.shop ? ' biz' : ''))); pl.id = 'nsNum'; var f = fmt(o.num); if (o.num.length === 12) { pl.appendChild(el('small', '', f.slice(0, 6))); pl.appendChild(el('span', '', f.slice(7))); } else { pl.appendChild(el('span', '', f)); } card.appendChild(pl); }
    var grid = el('div', 'ns-grid'), CL = window.APP_CALL, can = CL && CL.able && CL.able();
    var tile = function (id, cls, icon, label, fn) { var b = el('button', 'ns-tile ' + cls); b.type = 'button'; b.id = id; b.innerHTML = '<i>' + svg(icon) + '</i>'; b.appendChild(el('span', '', label)); b.addEventListener('click', function () { sheet.hidden = true; fn(); }); grid.appendChild(b); };
    var tgt = o.shop ? { shop: o.shop } : { person: o.person };
    if (!o.own) {
      if (can) { tile('nsCall', 't-call', IC.call, 'Позвонить', function () { CL.to(tgt, false); }); tile('nsVideo', 't-video', IC.video, 'Видеозвонок', function () { CL.to(tgt, true); }); }
      tile('nsWrite', 't-write', IC.write, 'Написать', function () { close(); if (CL) { CL.write(o.person || null, o.shop || null); } });
    }
    if (o.num) {
      tile('nsCopy', '', IC.copy, 'Скопировать', function () { copy(fmt(o.num), o.num.length === 12 ? 'Номер ' + fmt(o.num) + ' скопирован. В своём городе хватит последних 7 цифр.' : 'Номер ' + fmt(o.num) + ' скопирован'); });
      if (o.own) { tile('nsCard', 't-gold', IC.qr, 'Визитка с QR', function () { card2(o); }); }
      tile('nsShare', '', IC.share, 'Поделиться', function () { shareNum(o, name); });
    }
    if (!o.own && (o.person || o.shop)) {
      tile('nsPage', '', IC.page, 'Страница', function () { if (o.person) { close(); if (window.APP_ME) { window.APP_ME.show(o.person); } } else { SRV.shopById(o.shop.id).then(function (full) { if (full && window.APP_BIZ) { close(); window.APP_BIZ.view(full); } }, function () { toast('Страница не открылась: нет связи с сервером.'); }); } });
      if (o.contact && o.id) { var fon = isFav(o.id); tile('nsFav', fon ? 't-gold' : '', IC.star, fon ? 'В избранном' : 'В избранное', function () { setFav(o.id, !fon); toast(fon ? 'Убрано из избранного.' : 'Добавлено в избранное.'); drawBook(); }); }
    }
    if (o.own) { tile('nsDial', '', IC.pad, 'Набрать номер', function () { open(); }); if (NUM() && NUM().mine) { tile('nsMine', '', IC.list, 'Мои номера', function () { NUM().mine(); }); } }
    card.appendChild(grid);
    if (o.num && !o.own) { card.appendChild(el('p', 'ns-note', 'Звонок идёт внутри ДайФу: настоящий телефон никто не видит.')); }
    var x = el('button', 'ns-x', 'Закрыть'); x.type = 'button'; x.addEventListener('click', function () { sheet.hidden = true; }); card.appendChild(x);
    sheet.hidden = false;
  }
  function shareNum(o, name) {
    var url = linkOf(o.num), text = (o.own ? 'Мой номер в ДайФу: ' : 'Номер в ДайФу: ') + fmt(o.num) + (name && !(o.own && !o.shop) ? ' — ' + name : '') + '. Откройте ссылку, чтобы позвонить:';
    if (navigator.share) { navigator.share({ text: text, url: url }).catch(function () { /* передумал */ }); } else { copy(text + ' ' + url, 'Номер и ссылка скопированы.'); }
  }

  /* ================= визитка с QR-кодом ================= */
  var cardBox = null, qrLib = null, cardBlob = null;
  function needQr() { return window.qrcode ? Promise.resolve() : (qrLib || (qrLib = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = 'js/vendor/qrcode.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }))); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function loadImg(src) { return new Promise(function (ok) { if (!src || !/^https?:|^data:/.test(src)) { ok(null); return; } var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = src; }); }
  function paintCard(cv, o, name, sub, photo) {
    var g = cv.getContext('2d'), W = cv.width, H = cv.height, gold = o.kind === 'gold' || o.kind === 'founder';
    var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#050A22'); bg.addColorStop(0.5, '#0B1540'); bg.addColorStop(1, '#1B0F4A'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var glow = g.createRadialGradient(W * 0.5, H * 0.2, 10, W * 0.5, H * 0.2, W * 0.75); glow.addColorStop(0, 'rgba(56,189,248,0.34)'); glow.addColorStop(1, 'rgba(56,189,248,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    var seed = 7; var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (var i = 0; i < 150; i += 1) { g.fillStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.65) + ')'; g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.8 + rnd() * 2.2, 0, 6.3); g.fill(); }
    g.textAlign = 'center'; g.fillStyle = '#7DD3FC'; g.font = '600 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; g.fillText(o.shop ? 'РАБОЧИЙ НОМЕР В DaiFu' : 'МОЙ НОМЕР В DaiFu', W / 2, 108);
    /* фото или буква */
    var cx = W / 2, cy = 268, R = 104; g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.closePath(); g.clip();
    if (photo) { var s = Math.max(2 * R / photo.width, 2 * R / photo.height); g.drawImage(photo, cx - photo.width * s / 2, cy - photo.height * s / 2, photo.width * s, photo.height * s); }
    else { var ag = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); ag.addColorStop(0, '#1E3A8A'); ag.addColorStop(1, '#4C1D95'); g.fillStyle = ag; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); g.fillStyle = '#fff'; g.font = '700 96px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText((name || '?').charAt(0).toUpperCase(), cx, cy + 6); g.textBaseline = 'alphabetic'; }
    g.restore(); g.lineWidth = 5; g.strokeStyle = gold ? '#FBBF24' : 'rgba(125,211,252,0.8)'; g.beginPath(); g.arc(cx, cy, R + 7, 0, 6.3); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 58px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; var nm = name || ''; while (nm.length > 3 && g.measureText(nm).width > W - 140) { nm = nm.slice(0, -2); } g.fillText(nm === name ? nm : nm + '…', W / 2, 462);
    if (sub) { g.fillStyle = '#94A3B8'; g.font = '400 32px system-ui, sans-serif'; g.fillText(sub, W / 2, 510); }
    /* номер */
    var f = fmt(o.num), pw = 780, ph = 132, px = (W - pw) / 2, py = 556;
    var pg = g.createLinearGradient(px, py, px + pw, py + ph); if (gold) { pg.addColorStop(0, '#FDE68A'); pg.addColorStop(0.5, '#FBBF24'); pg.addColorStop(1, '#D97706'); } else if (o.shop) { pg.addColorStop(0, '#34D399'); pg.addColorStop(1, '#047857'); } else { pg.addColorStop(0, '#38BDF8'); pg.addColorStop(1, '#4F46E5'); }
    g.save(); g.shadowColor = gold ? 'rgba(251,191,36,0.55)' : 'rgba(56,189,248,0.5)'; g.shadowBlur = 50; g.fillStyle = pg; rr(g, px, py, pw, ph, 66); g.fill(); g.restore();
    g.fillStyle = gold ? '#1C1300' : '#fff'; g.font = '800 ' + (f.length > 12 ? 70 : 84) + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; g.fillText(f, W / 2, py + ph / 2 + (f.length > 12 ? 25 : 30));
    /* QR */
    var Q = 420, qx = (W - Q) / 2, qy = 748; g.fillStyle = '#F8FBFF'; rr(g, qx, qy, Q, Q, 44); g.fill();
    var q = window.qrcode(0, 'M'); q.addData(linkOf(o.num)); q.make(); var n = q.getModuleCount(), cell = (Q - 56) / n, ox = qx + 28, oy = qy + 28;
    g.fillStyle = '#0A1640'; for (var r = 0; r < n; r += 1) { for (var c = 0; c < n; c += 1) { if (q.isDark(r, c)) { rr(g, ox + c * cell + cell * 0.05, oy + r * cell + cell * 0.05, cell * 0.92, cell * 0.92, cell * 0.28); g.fill(); } } }
    g.fillStyle = '#E2E8F0'; g.font = '500 34px system-ui, sans-serif'; g.fillText('Наведите камеру — и позвоните мне в ДайФу', W / 2, qy + Q + 66);
    g.fillStyle = '#64748B'; g.font = '400 26px system-ui, sans-serif'; g.fillText('Звонок идёт внутри приложения. Настоящий телефон скрыт.', W / 2, qy + Q + 112);
  }
  function card2(o) {
    if (!cardBox) {
      cardBox = el('section', 'nc'); cardBox.id = 'numCard'; cardBox.hidden = true; cardBox.setAttribute('role', 'dialog'); cardBox.setAttribute('aria-modal', 'true'); cardBox.setAttribute('aria-label', 'Визитка с номером');
      var inner = el('div', 'nc-in'), x = el('button', 'nc-x'); x.type = 'button'; x.id = 'ncClose'; x.setAttribute('aria-label', 'Закрыть'); x.innerHTML = svg('<path d="M6 6l12 12M18 6L6 18"/>');
      var cv = el('canvas', 'nc-cv'); cv.id = 'ncCanvas'; cv.width = 1080; cv.height = 1350;
      var row = el('div', 'nc-btns'), b1 = el('button', 'nc-main', 'Поделиться'), b2 = el('button', 'nc-ghost', 'Сохранить'), b3 = el('button', 'nc-ghost', 'Ссылка'); b1.type = 'button'; b2.type = 'button'; b3.type = 'button'; b1.id = 'ncShare'; b2.id = 'ncSave'; b3.id = 'ncLink';
      row.appendChild(b1); row.appendChild(b2); row.appendChild(b3); inner.appendChild(x); inner.appendChild(cv); inner.appendChild(row); cardBox.appendChild(inner); document.body.appendChild(cardBox);
      x.addEventListener('click', function () { cardBox.hidden = true; }); cardBox.addEventListener('click', function (e) { if (e.target === cardBox) { cardBox.hidden = true; } });
    }
    var me = window.APP_ME && window.APP_ME.card ? window.APP_ME.card() : {}, name = o.shop ? o.shop.name : (me.name || (o.person && o.person.name) || ''), sub = o.shop ? 'Страница дела' : (me.handle ? '@' + me.handle : ''), photoUrl = o.shop ? o.shop.photo : (me.photo || (o.person && o.person.photo) || '');
    var cv2 = $('ncCanvas'); cardBlob = null; cardBox.hidden = false; cardBox.classList.add('wait');
    Promise.all([needQr(), loadImg(photoUrl)]).then(function (r) {
      paintCard(cv2, o, name, sub, r[1]);
      try { cv2.toBlob(function (b) { cardBlob = b; }, 'image/png'); } catch (e) { paintCard(cv2, o, name, sub, null); try { cv2.toBlob(function (b) { cardBlob = b; }, 'image/png'); } catch (e2) { cardBlob = null; } }
      cardBox.classList.remove('wait');
    }).catch(function () { cardBox.hidden = true; toast('Визитка не собралась: не загрузился QR-код. Проверьте связь.'); });
    var file = function () { return cardBlob ? new File([cardBlob], 'Мой номер в ДайФу.png', { type: 'image/png' }) : null; };
    $('ncShare').onclick = function () {
      var f = file(), text = 'Мой номер в ДайФу: ' + fmt(o.num), url = linkOf(o.num);
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], text: text + '. ' + url }).catch(function () { /* передумал */ }); }
      else if (navigator.share) { navigator.share({ text: text, url: url }).catch(function () { /* передумал */ }); }
      else { copy(text + ' ' + url, 'Номер и ссылка скопированы.'); }
    };
    $('ncSave').onclick = function () { if (!cardBlob) { toast('Картинка ещё готовится.'); return; } var a = document.createElement('a'); a.href = URL.createObjectURL(cardBlob); a.download = 'Мой номер в ДайФу.png'; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); toast('Визитка сохранена в загрузки.'); };
    $('ncLink').onclick = function () { copy(linkOf(o.num), 'Ссылка скопирована. По ней сразу открывается набор вашего номера.'); };
  }

  /* ================= номера в переписке — кнопки ================= */
  var RE = /(?<![\d+][ \-]?)(?:1\d{2}[ \u00A0]?\d{2}[ \u00A0]?\d{3}[ \u00A0\-]?\d{4}|\d{3}[ \u00A0\-]\d{4})(?![ \-]?\d)/g;
  function rich(text) {
    var box = el('span', 'ch-text'), s = String(text == null ? '' : text), last = 0, m; RE.lastIndex = 0;
    if (s.length > 4000) { box.textContent = s; return box; }
    while ((m = RE.exec(s))) {
      if (m.index > last) { box.appendChild(document.createTextNode(s.slice(last, m.index))); }
      var b = el('button', 'ch-num', m[0]); b.type = 'button'; b.setAttribute('data-n', m[0].replace(/\D/g, '')); b.setAttribute('aria-label', 'Набрать номер ' + m[0]); box.appendChild(b); last = m.index + m[0].length;
    }
    if (!last) { box.textContent = s; return box; }
    if (last < s.length) { box.appendChild(document.createTextNode(s.slice(last))); }
    return box;
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.ch-num'); if (b) { e.stopPropagation(); e.preventDefault(); open(b.getAttribute('data-n')); } }, true);

  /* ================= ссылка ?n=НОМЕР: сразу открываем набор ================= */
  (function () {
    var m = /[?&]n=(\d{5,12})(?:&|$)/.exec(window.location.search), n = m ? m[1] : '';
    try { if (n) { window.sessionStorage.setItem('dial.n', n); var u = new URL(window.location.href); u.searchParams.delete('n'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } else { n = window.sessionStorage.getItem('dial.n') || ''; } } catch (e) { /* адрес не трогаем */ }
    if (!n || !ONLINE) { return; }
    var tries = 0, go = function () {
      tries += 1;
      SRV.myId().then(function () { try { window.sessionStorage.removeItem('dial.n'); } catch (e) { /* закрыто */ } open(n); }, function () { if (tries < 40) { window.setTimeout(go, 1500); } });
    };
    window.setTimeout(go, 1200);
  }());

  var pd = $('peDial'); if (pd) { pd.addEventListener('click', function () { open(($('peQ') && /^[\d\s]+$/.test($('peQ').value)) ? $('peQ').value : ''); }); }

  window.APP_DIAL = {
    missed: function () { return missN; },
    query: function (v) { if (tab !== 'book') { setTab('book'); } var q = $('dlQ'); q.value = v; q.dispatchEvent(new Event('input', { bubbles: true })); },
    open: open, close: close, menu: menu, card: card2, rich: rich, log: function () { open('', 'log'); }, book: function () { open('', 'book'); },
    back: function () {
      if (cardBox && !cardBox.hidden) { cardBox.hidden = true; return true; }
      if (sheet && !sheet.hidden) { sheet.hidden = true; return true; }
      if (page && !page.hidden) { close(); return true; }
      return false;
    }
  };
}());
