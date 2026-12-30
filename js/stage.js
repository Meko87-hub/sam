/* «Сцена»: артисты города в ленте — певцы, музыканты, ведущие, шоу, аниматоры.
   Зритель смотрит и приглашает на праздник в четыре касания; артист отмечает занятые дни.
   Приглашение проверяет база (файл 87) и оно уходит артисту обычным сообщением в чат: там же он отвечает.
   Все id и классы здесь с приставкой sg: приставка st уже занята окном сотрудников. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function load(k, d) { try { var v = JSON.parse(window.localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* без хранилища карточка покажется ещё раз */ } }

  var COMM = 'Праздники и той', SHELVES = ['Музыканты', 'Ведущие', 'Шоу-программы и артисты', 'Аниматоры'];
  /* ряд кнопок над лентой: одна кнопка — один вид артистов */
  var KINDS = [['', 'Все'], ['sing', 'Певцы'], ['music', 'Музыканты'], ['host', 'Ведущие'], ['show', 'Танцы и шоу'], ['kids', 'Детям']];
  /* «Выйти на Сцену»: кто вы → полка, где встанет объявление */
  var JOIN = [['Певец или певица', 'Музыканты'], ['Музыкант или группа', 'Музыканты'], ['Ведущий или тамада', 'Ведущие'], ['Танцы и шоу', 'Шоу-программы и артисты'], ['Аниматор для детей', 'Аниматоры']];
  var EVENTS = ['Той', 'День рождения', 'Корпоратив', 'Детский праздник', 'Другое'], GUESTS = ['До 50', '50–100', '100–200', '200–400', 'Больше 400'], PLACES = ['Зал или ресторан', 'Дома', 'В другом городе'];
  var MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], MONN = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

  function leaf(p) { return String((p && p.sub) || '').split(' › ').pop(); }
  function is(p) { return !!p && p.topic === 'fun' && String(p.sub || '').indexOf(COMM + ' › ') === 0 && SHELVES.indexOf(leaf(p)) >= 0; }
  function fact(p, k) { var f = (p.facts || []).filter(function (x) { return x && x[0] === k && x[1]; })[0]; return f ? String(f[1]) : ''; }
  function kind(p) {
    if (!is(p)) { return ''; } var l = leaf(p), u = (fact(p, 'Услуга') + ' ' + (p.title || '')).toLowerCase();
    if (l === 'Аниматоры' || /детск/.test(u)) { return 'kids'; }
    if (l === 'Ведущие') { return 'host'; }
    if (l === 'Шоу-программы и артисты') { return 'show'; }
    return /певе?ц|певиц|вокал/.test(u) ? 'sing' : 'music';
  }
  var filter = '';

  /* ---------- окно снизу ---------- */
  function sheet(title) {
    var o = $('sgSheet');
    if (!o) {
      o = el('div', 'fd-sheet sg-sheet'); o.id = 'sgSheet'; o.setAttribute('role', 'dialog');
      var v = el('button', 'fd-sheet-veil'); v.type = 'button'; v.setAttribute('aria-label', 'Закрыть'); v.addEventListener('click', shut); o.appendChild(v);
      var bx = el('div', 'fd-sheet-box'), h = el('div', 'fd-sheet-head'); h.appendChild(el('strong', '', ''));
      var x = el('button', 'fd-tool', '×'); x.type = 'button'; x.id = 'sgClose'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', shut); h.appendChild(x); bx.appendChild(h);
      var b = el('div', 'fd-sheet-list sg-body'); b.id = 'sgBody'; bx.appendChild(b); o.appendChild(bx); document.body.appendChild(o);
    }
    o.querySelector('.fd-sheet-head strong').textContent = title; $('sgBody').textContent = ''; o.hidden = false; return $('sgBody');
  }
  function shut() { var o = $('sgSheet'); if (o) { o.hidden = true; } }
  function open() { var o = $('sgSheet'); return !!o && !o.hidden; }

  /* ---------- календарь: по месяцу, занятые дни закрыты ---------- */
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function human(s) { var p = String(s).split('-'); return (+p[2]) + ' ' + MON[+p[1] - 1] + (+p[0] !== new Date().getFullYear() ? ' ' + p[0] : ''); }
  /* o: { busy: [дни], pick: день, own: правит ли хозяин, shift: сдвиг месяца, tap: function (день, занят) } */
  function calendar(host, o) {
    var now = new Date(), first = new Date(now.getFullYear(), now.getMonth(), 1), shift = o.shift || 0, box = el('div', 'sg-cal');
    var draw = function () {
      box.textContent = ''; var base = new Date(first.getFullYear(), first.getMonth() + shift, 1), nav = el('div', 'sg-cal-nav');
      var prev = el('button', 'sg-cal-arrow', '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Раньше'); prev.disabled = shift <= 0; prev.addEventListener('click', function () { shift -= 1; o.shift = shift; draw(); });
      var next = el('button', 'sg-cal-arrow', '›'); next.type = 'button'; next.setAttribute('aria-label', 'Позже'); next.disabled = shift >= 16; next.addEventListener('click', function () { shift += 1; o.shift = shift; draw(); });
      nav.appendChild(prev); nav.appendChild(el('strong', '', MONN[base.getMonth()] + ' ' + base.getFullYear())); nav.appendChild(next); box.appendChild(nav);
      var g = el('div', 'sg-cal-grid'); ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].forEach(function (w) { g.appendChild(el('i', '', w)); });
      var lead = (base.getDay() + 6) % 7, days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate(), today = iso(now);
      for (var i = 0; i < lead; i += 1) { g.appendChild(el('span', '')); }
      for (var d = 1; d <= days; d += 1) {
        (function (d) {
          var key = iso(new Date(base.getFullYear(), base.getMonth(), d)), busy = o.busy.indexOf(key) >= 0, past = o.own ? key < today : key <= today;
          var b = el('button', 'sg-day' + (busy ? ' busy' : '') + (o.pick === key ? ' on' : ''), String(d)); b.type = 'button'; b.setAttribute('data-day', key);
          b.setAttribute('aria-label', human(key) + (busy ? ', занято' : '')); b.disabled = past || (busy && !o.own);
          b.addEventListener('click', function () { o.shift = shift; o.tap(key, busy); }); g.appendChild(b);
        }(d));
      }
      box.appendChild(g);
    };
    draw(); host.appendChild(box);
  }

  /* ---------- пригласить ---------- */
  function chips(host, label, list, cur, fn) {
    host.appendChild(el('p', 'sg-lab', label)); var r = el('div', 'sg-chips');
    list.forEach(function (t) { var b = el('button', 'sg-chip' + (cur === t ? ' on' : ''), t); b.type = 'button'; b.addEventListener('click', function () { fn(t); }); r.appendChild(b); });
    host.appendChild(r);
  }
  /* p — объявление артиста; who — { man } или { shop } */
  function invite(p, who) {
    var st = { day: '', event: '', guests: '', place: '', busy: [], shift: 0 }, sending = false;
    var b = sheet('Пригласить: ' + (p.title || (who.shop ? who.shop.name : who.man.name)));
    var draw = function () {
      var keep = b.scrollTop; b.textContent = '';
      b.appendChild(el('p', 'sg-lab', '1. Когда праздник?')); calendar(b, { busy: st.busy, pick: st.day, shift: st.shift, tap: function (k) { st.day = k; st.shift = this.shift; draw(); } });
      b.appendChild(el('p', 'sg-note', st.day ? 'Выбрано: ' + human(st.day) + '.' : 'Зачёркнутые дни артист уже занят.'));
      chips(b, '2. Какой праздник?', EVENTS, st.event, function (t) { st.event = t; draw(); });
      chips(b, '3. Сколько гостей?', GUESTS, st.guests, function (t) { st.guests = t; draw(); });
      chips(b, '4. Где?', PLACES, st.place, function (t) { st.place = t; draw(); });
      var ready = st.day && st.event && st.guests && st.place, go = el('button', 'fd-btn main sg-go', sending ? 'Отправляю…' : 'Отправить приглашение'); go.type = 'button'; go.id = 'sgSend'; if (!ready || sending) { go.classList.add('off'); }
      go.addEventListener('click', function () {
        if (sending) { return; } if (!ready) { toast('Ответьте на четыре вопроса: дата, праздник, гости и место.'); return; }
        sending = true; draw(); send(p, st).then(function () { shut(); }, function (e) { sending = false; draw(); toast(e && e.noFn ? 'Приглашения включатся после обновления базы (файл 87).' : ((e && e.message) || 'Приглашение не отправилось: нет связи.')); });
      });
      b.appendChild(go); b.appendChild(el('p', 'sg-note', 'Приглашение придёт артисту сообщением. Цену и условия вы обсуждаете с ним напрямую.'));
      b.scrollTop = keep;
    };
    draw();
    if (SRV.stageDays) { SRV.stageDays(p.id).then(function (l) { st.busy = l || []; if (st.busy.indexOf(st.day) >= 0) { st.day = ''; } if (open()) { draw(); } }, function () { /* без файла 87 занятых дней нет */ }); }
  }
  function send(p, st) {
    return SRV.stageInvite(p.id, st).then(function (r) {
      var text = 'Приглашение со Сцены\n' + (r.title ? '«' + r.title + '»\n' : '') + 'Дата: ' + human(r.day) + '\nПраздник: ' + r.event + '\nГостей: ' + r.guests + '\nГде: ' + r.place + '\nСвободны ли вы в этот день и какая цена?';
      var leave = function () { if (window.APP_FEED && window.APP_FEED.leave) { window.APP_FEED.leave(); } };
      if (r.shop) { return SRV.shopChat(r.shop).then(function (c) { return SRV.sendMessage(c.chat, text).then(function () { leave(); window.APP_CHAT.openPage(c.chat, c.page); toast('Приглашение отправлено. Ответ придёт в этот чат.'); }); }); }
      return SRV.openChat(r.person).then(function (cid) { return SRV.sendMessage(cid, text); }).then(function () { leave(); window.APP_CHAT.openWith(p.person === r.person && window.APP_STAGE._man ? window.APP_STAGE._man : { id: r.person }); toast('Приглашение отправлено. Ответ придёт в этот чат.'); });
    });
  }

  /* ---------- свободные даты: зритель смотрит, артист правит ---------- */
  function dates(p, own, name) {
    var b = sheet(own ? 'Мои занятые даты' : 'Свободные даты'), st = { busy: [], shift: 0 }, busyNow = false;
    var draw = function () {
      b.textContent = ''; b.appendChild(el('p', 'sg-note', own ? 'Коснитесь дня, когда вы заняты. На такие дни приглашения не приходят. Коснитесь ещё раз — день снова свободен.' : (name ? name + ': ' : '') + 'зачёркнутые дни заняты, остальные свободны.'));
      calendar(b, { busy: st.busy, own: own, shift: st.shift, pick: '', tap: function (k, busy) {
        st.shift = this.shift; if (!own || busyNow) { return; } busyNow = true;
        SRV.stageBusySet(k, !busy).then(function (l) { st.busy = l || []; busyNow = false; draw(); }, function (e) { busyNow = false; toast(e && e.noFn ? 'Занятые даты включатся после обновления базы (файл 87).' : ((e && e.message) || 'Не сохранилось: нет связи.')); });
      } });
      if (own) { b.appendChild(el('p', 'sg-note sg-count', 'Занятых дней: ' + st.busy.length + '.')); }
    };
    draw();
    if (SRV.stageDays) { SRV.stageDays(p.id).then(function (l) { st.busy = l || []; if (open()) { draw(); } }, function (e) { if (e && e.noFn) { b.appendChild(el('p', 'sg-note', 'Календарь включится после обновления базы (файл 87).')); } }); }
  }

  /* ---------- выйти на Сцену ---------- */
  function join() {
    var b = sheet('Выйти на Сцену'); b.appendChild(el('p', 'sg-note', 'Кто вы? Одно касание — и дальше короткие вопросы, видео до 40 секунд и цена.'));
    var r = el('div', 'sg-join');
    JOIN.forEach(function (j) { var x = el('button', 'sg-join-b', j[0]); x.type = 'button'; x.addEventListener('click', function () { shut(); if (window.APP_FEED && window.APP_FEED.leave) { window.APP_FEED.leave(); } window.APP_ADS.open({ topic: 'fun', comm: COMM, sub: j[1] }); }); r.appendChild(x); });
    b.appendChild(r); b.appendChild(el('p', 'sg-note', 'Выкладывайте только своё выступление. За чужое видео отвечает тот, кто его выложил; по жалобе оно удаляется.'));
  }

  /* ---------- первая встреча: одна карточка, один раз ---------- */
  function intro() {
    if (load('stage.seen', false)) { return; } save('stage.seen', true);
    var b = sheet('Сцена'), pic = el('div', 'sg-intro-pic'); pic.id = 'sgIntroPic';
    pic.innerHTML = '<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"></path></svg>';
    /* картинки-инструкции пока нет: стоит значок микрофона; появится файл assets/stage-intro.jpg — встанет сама */
    var im = new Image(); im.alt = ''; im.onload = function () { pic.textContent = ''; pic.appendChild(im); }; im.src = 'assets/stage-intro.jpg';
    b.appendChild(pic); b.appendChild(el('strong', 'sg-intro-t', 'Артисты вашего города'));
    b.appendChild(el('p', 'sg-intro-p', 'Смотрите выступления певцов, музыкантов и ведущих. Понравился — нажмите «Пригласить» и позовите на свой праздник.'));
    var ok = el('button', 'fd-btn main sg-go', 'Понятно'); ok.type = 'button'; ok.id = 'sgIntroOk'; ok.addEventListener('click', shut); b.appendChild(ok);
  }

  /* ---------- ряд кнопок над лентой ---------- */
  function bar(host, on, changed) {
    host.hidden = !on; if (!on) { return; } host.textContent = '';
    KINDS.forEach(function (k) { var b = el('button', 'sg-kind' + (filter === k[0] ? ' on' : ''), k[1]); b.type = 'button'; b.setAttribute('data-kind', k[0]); b.addEventListener('click', function () { filter = k[0]; changed(); }); host.appendChild(b); });
    var j = el('button', 'sg-kind join', '+ Выйти на Сцену'); j.type = 'button'; j.id = 'sgJoin'; j.addEventListener('click', join); host.appendChild(j);
  }

  window.APP_STAGE = { is: is, kind: kind, filter: function () { return filter; }, invite: invite, dates: dates, join: join, intro: intro, bar: bar, shelves: function () { return SHELVES.slice(); }, comm: COMM, _man: null };
}());
