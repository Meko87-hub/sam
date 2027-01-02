/* Акция «Приведи друга»: хозяин страницы объявляет подарок гостю и награду пригласившему; у каждого участника своя ссылка и QR-код.
   Один уровень: считается только тот, кого человек привёл сам. Приложение само никому не пишет и контакты не читает. Нужен файл базы 89. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, cache = {}, ref = null, qrLib = null, setP = null, shP = null;
  function el(t, c, x) { var n = document.createElement(t); if (c) { n.className = c; } if (x !== undefined && x !== null) { n.textContent = x; } return n; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function live() { return !!(SRV && SRV.available && SRV.available() && SRV.bringOf); }
  var GOAL = { any: ['любой заказ, бронь или запись', 'Любой заказ'], order: ['заказ', 'Заказ'], book: ['бронь столика или банкета', 'Бронь'], appt: ['запись на услугу', 'Запись'] };
  function dateRu(iso) { var d = new Date(iso + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); }
  function plus(days) { var d = new Date(Date.now() + days * 864e5); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function daysLeft(iso) { return Math.max(0, Math.round((new Date(iso + 'T23:59:59').getTime() - Date.now()) / 864e5)); }

  /* ссылка участника: ?m=<страница>&r=<имя участника>. Запоминаем до входа и до открытия страницы */
  (function () {
    var q = window.location.search, m = /[?&]m=([A-Za-z0-9-]{6,40})(?:&|$)/.exec(q), r = /[?&]r=([A-Za-z0-9_.]{2,40})(?:&|$)/.exec(q);
    try {
      if (m && r) { ref = { shop: m[1], ref: r[1] }; window.sessionStorage.setItem('bring.ref', JSON.stringify(ref)); var u = new URL(window.location.href); u.searchParams.delete('r'); window.history.replaceState(window.history.state, '', u.pathname + (u.search || '') + u.hash); }
      else { ref = JSON.parse(window.sessionStorage.getItem('bring.ref') || 'null'); }
    } catch (e) { /* хранилище закрыто — ссылка сработает только в этой вкладке */ }
  })();

  function load(shop, force) { if (!live()) { return Promise.resolve(null); } if (cache[shop] && !force) { return Promise.resolve(cache[shop]); } return SRV.bringOf(shop).then(function (b) { cache[shop] = b; return b; }, function () { return null; }); }
  function sheet(id, title, sub) {
    var p = el('section', 'cartp brg'); p.id = id; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', title);
    var h = el('div', 'cartp-head'), b = el('button', 'icon-btn'); b.type = 'button'; b.setAttribute('aria-label', 'Закрыть'); b.className = 'icon-btn brg-x';
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.500"></path></svg>';
    b.addEventListener('click', function () { p.hidden = true; }); h.appendChild(b); var t = el('div', 'cartp-ttl'); t.appendChild(el('strong', '', title)); t.appendChild(el('span', '', sub)); h.appendChild(t); p.appendChild(h);
    var body = el('div', 'cartp-body brg-body'); p.appendChild(body); document.body.appendChild(p); p._body = body; return p;
  }
  function field(box, label, hint, id, val, ideas) {
    var w = el('label', 'brg-f'); w.appendChild(el('b', '', label)); if (hint) { w.appendChild(el('small', '', hint)); }
    var i = el('input'); i.type = 'text'; i.id = id; i.maxLength = 120; i.value = val || ''; i.autocomplete = 'off'; w.appendChild(i); box.appendChild(w);
    var row = el('div', 'brg-ideas'); ideas.forEach(function (t) { var c = el('button', 'brg-idea', t); c.type = 'button'; c.addEventListener('click', function () { i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); }); row.appendChild(c); }); box.appendChild(row); return i;
  }
  function chips(box, label, list, cur, onPick) {
    box.appendChild(el('b', 'brg-l', label)); var row = el('div', 'brg-chips');
    list.forEach(function (x) { var c = el('button', 'brg-chip' + (x[0] === cur ? ' on' : ''), x[1]); c.type = 'button'; c.setAttribute('data-v', x[0]); c.setAttribute('aria-pressed', x[0] === cur ? 'true' : 'false'); c.addEventListener('click', function () { Array.prototype.forEach.call(row.children, function (k) { k.classList.toggle('on', k === c); k.setAttribute('aria-pressed', k === c ? 'true' : 'false'); }); onPick(x[0]); }); row.appendChild(c); });
    box.appendChild(row); return row;
  }
  /* как приглашение увидит гость: честно, с пометкой, что пригласивший получит бонус */
  function invite(box, shopName, who, gift, goal) {
    box.textContent = ''; box.appendChild(el('b', '', who ? who + ' приглашает вас в «' + shopName + '»' : 'Вас пригласили в «' + shopName + '»'));
    box.appendChild(el('p', 'brg-gift', 'Ваш подарок: ' + (gift || '…')));
    box.appendChild(el('small', '', 'Это приглашение. ' + (who || 'Пригласивший') + ' получит бонус, когда вы сделаете у этой страницы ' + GOAL[goal || 'any'][0] + '.'));
  }

  /* ступени 3, 10, 30: близкая цель держит интерес лучше далёкой. Считаем только выполненные заказы — настоящих гостей */
  var STEPS = [3, 10, 30];
  function stepOf(n) { var got = 0, next = 0; STEPS.forEach(function (s) { if (n >= s) { got = s; } else if (!next) { next = s; } }); return { got: got, next: next }; }
  function pl(n, a, b, c) { var d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : (d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c); }
  function three(c) {
    var w = el('div', 'brg-three'); [['Открыли ссылку', c.opened], ['Подписались', c.followed], ['Сделали заказ', c.ordered]].forEach(function (x, i) { var t = el('div', 'brg-num' + (i === 2 ? ' main' : '')); t.appendChild(el('b', '', String(x[1] || 0))); t.appendChild(el('small', '', x[0])); w.appendChild(t); }); return w;
  }
  /* счёт участника: три числа, полоска до ближайшей ступени и честное пояснение */
  function score(c, goal) {
    var w = el('div', 'brg-score'); w.id = 'brgScore'; w.appendChild(el('b', 'brg-l', 'Мой счёт')); w.appendChild(three(c));
    var st = stepOf(c.ordered || 0), bar = el('div', 'brg-bar'), fill = el('i'); var from = st.got, to = st.next || st.got || STEPS[0]; fill.style.width = (st.next ? Math.round(((c.ordered - from) / (to - from)) * 100) : 100) + '%'; bar.appendChild(fill); w.appendChild(bar);
    var left = st.next ? st.next - (c.ordered || 0) : 0;
    w.appendChild(el('p', 'brg-cond', !c.opened ? 'Пока никто не открыл вашу ссылку. Отправьте её тем, кому это место правда понравится.' : (st.next ? 'До ступени «' + st.next + ' ' + pl(st.next, 'гость', 'гостя', 'гостей') + '» ' + pl(left, 'остался', 'осталось', 'осталось') + ' ' + left + '.' + (st.got ? ' Ступень «' + st.got + '» уже ваша.' : '') : 'Все три ступени ваши. Хозяин это видит.')));
    w.appendChild(el('small', 'brg-rule', 'Гость засчитывается, когда его ' + GOAL[goal || 'any'][0] + ' выполнены. Имён гостей не видит никто, только числа.')); return w;
  }

  /* ---------- хозяин: кто сколько привёл ---------- */
  var tbP = null;
  function table(shop) {
    if (!shop || !shop.id) { return; } if (!tbP) { tbP = sheet('brgTable', 'Кто привёл гостей', 'Только настоящие переходы и заказы'); }
    var body = tbP._body; body.textContent = ''; body.appendChild(el('p', 'cartp-note', 'Загружаем…')); tbP.hidden = false;
    SRV.bringTable(shop.id).then(function (l) {
      body.textContent = '';
      if (l === null) { var n = el('div', 'cartp-empty'); n.appendChild(el('strong', '', 'Счёт включится после обновления базы')); n.appendChild(el('p', '', 'Нужен файл базы 90. Акция и ссылки уже работают, переходы записываются.')); body.appendChild(n); return; }
      var sum = { opened: 0, followed: 0, ordered: 0 }; l.forEach(function (x) { sum.opened += x.opened; sum.followed += x.followed; sum.ordered += x.ordered; });
      body.appendChild(three(sum));
      /* лестница: сколько приведённых в этом месяце приложение считает бесплатно */
      var qb = el('div'); body.appendChild(qb); if (SRV.bringFree) { SRV.bringFree(shop.id).then(function (q) { if (!q || tbP.hidden) { return; } var w = el('div', 'brg-free'); w.id = 'brgFree'; var left = Math.max(0, q.free - q.used);
        w.appendChild(el('b', '', 'Бесплатно в этом месяце: ' + q.free + ' ' + pl(q.free, 'гость', 'гостя', 'гостей'))); var bar = el('div', 'brg-bar'), fi = el('i'); fi.style.width = Math.min(100, Math.round(q.used / Math.max(1, q.free) * 100)) + '%'; bar.appendChild(fi); w.appendChild(bar);
        w.appendChild(el('span', '', 'Засчитано ' + q.used + ', осталось ' + left + '. ' + q.month + '-й месяц акции' + (q.till ? ', новый отсчёт с ' + new Date(q.till).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : '') + '.'));
        if (q.held) { w.classList.add('over'); w.appendChild(el('p', 'brg-warn', 'Сверх бесплатного пришли ещё ' + q.held + ' ' + pl(q.held, 'гость', 'гостя', 'гостей') + '. Они сохранены, но пока не засчитаны участникам. Платные пакеты появятся позже: мы сообщим, и эти гости засчитаются.')); }
        w.appendChild(el('small', 'brg-rule', 'Считаются новые люди, которые подписались на вашу страницу по ссылке участника. По месяцам: 500, 400, 300, 200, 100, 50, дальше 20.')); qb.appendChild(w); }, function () { /* без лестницы */ }); }
      var has91 = l.some(function (x) { return Array.isArray(x.given); });
      if (has91 && l.some(function (x) { return x.given.length > x.used.length; })) {
        var uf = el('form', 'brg-use'); uf.id = 'brgUse'; uf.appendChild(el('b', 'brg-l', 'Участник пришёл за наградой')); var ur = el('div', 'brg-userow'), ui = el('input'); ui.type = 'text'; ui.id = 'brgCode'; ui.maxLength = 6; ui.placeholder = 'Код из 6 знаков'; ui.autocomplete = 'off'; ui.setAttribute('aria-label', 'Код награды'); ur.appendChild(ui);
        var ub = el('button', 'pf-main', 'Отметить'); ub.type = 'submit'; ur.appendChild(ub); uf.appendChild(ur); var un = el('p', 'brg-note'); un.id = 'brgUseNote'; un.setAttribute('role', 'status'); uf.appendChild(un);
        uf.addEventListener('submit', function (ev) { ev.preventDefault(); var c = ui.value.trim(); if (c.length < 6) { un.textContent = 'Введите код из 6 знаков: он у участника в окне «Моя ссылка».'; return; } ub.disabled = true; SRV.bringRewardUse(shop.id, c).then(function (t) { toast('Награда отмечена как полученная: ' + t + '.'); table(shop); }, function (e) { ub.disabled = false; un.textContent = (e && e.message) || 'Не получилось: нет связи.'; }); });
        body.appendChild(uf);
      }
      if (!l.length) { var e = el('div', 'cartp-empty brg-none'); e.appendChild(el('strong', '', 'Пока никто не привёл гостей')); e.appendChild(el('p', '', 'Расскажите об акции сотрудникам, близким и постоянным клиентам: они берут свою ссылку на вашей странице кнопкой «Моя ссылка».')); body.appendChild(e); return; }
      body.appendChild(el('p', 'brg-cond', l.length + ' ' + pl(l.length, 'человек зовёт', 'человека зовут', 'человек зовут') + ' к вам гостей. Выше тот, чьи гости дошли до заказа.'));
      var box = el('div', 'brg-rows'); box.id = 'brgRows';
      l.forEach(function (x) {
        var r0 = el('div', 'brg-row'); r0.setAttribute('data-id', x.id); var av = el('span', 'cartp-ava'); if (/^(https?:|data:)/.test(x.photo || '')) { var im = el('img'); im.src = x.photo; im.alt = ''; av.appendChild(im); } else { av.textContent = String(x.name || '?').charAt(0).toUpperCase(); } r0.appendChild(av);
        var mid = el('span', 'brg-mid'); var nm = el('strong', '', x.name || 'Человек'); mid.appendChild(nm); var st = stepOf(x.ordered); if (st.got) { nm.appendChild(el('em', 'brg-badge', 'ступень ' + st.got)); }
        mid.appendChild(el('span', '', 'открыли ' + x.opened + ' · подписались ' + x.followed + ' · заказали ' + x.ordered));
        if (has91) {
          if (x.off) { mid.appendChild(el('span', 'brg-offn', 'Ссылка выключена: на неё пожаловались ' + x.spam + ' ' + pl(x.spam, 'человек', 'человека', 'человек') + '.')); } else if (x.spam) { mid.appendChild(el('span', 'brg-spamn', 'Жалоб на приглашения: ' + x.spam + '. После трёх ссылка выключится.')); }
          x.given.forEach(function (g) { mid.appendChild(el('span', 'brg-given', 'Награда за ' + g + ' ' + pl(g, 'гостя', 'гостей', 'гостей') + (x.used.indexOf(g) >= 0 ? ' получена' : ' выдана, ждёт получения'))); });
          var due = STEPS.filter(function (g) { return x.ordered >= g && x.given.indexOf(g) < 0; })[0];
          if (due) { var gv = el('button', 'pf-main brg-give', 'Наградить за ' + due); gv.type = 'button'; gv.setAttribute('data-step', due); gv.addEventListener('click', function () { gv.disabled = true; SRV.bringReward(shop.id, x.id, due).then(function () { toast('Награда выдана. ' + (x.name || 'Участник') + ' увидит код в окне «Моя ссылка».'); table(shop); }, function (e) { gv.disabled = false; toast((e && e.message) || 'Не получилось: нет связи.'); }); }); r0.appendChild(gv); }
        }
        r0.appendChild(mid);
        var w = el('button', 'pf-ghost', 'Написать'); w.type = 'button'; w.addEventListener('click', function () { tbP.hidden = true; if (window.APP_WEBSET && window.APP_WEBSET.shown && window.APP_WEBSET.shown() && window.APP_WEBSET.close) { window.APP_WEBSET.close(); } if (window.APP_FEED && window.APP_FEED.leave) { window.APP_FEED.leave(); } if (window.APP_CHAT) { window.APP_CHAT.openWith({ id: x.id, name: x.name, handle: x.handle, photo: x.photo }); } }); r0.appendChild(w); box.appendChild(r0);
      });
      body.appendChild(box); body.appendChild(el('p', 'brg-rule', 'Награду вы выдаёте сами, как обещали в акции. Напишите человеку и поблагодарите: это лучший повод привести ещё.'));
    }, function () { body.textContent = ''; body.appendChild(el('p', 'cartp-note', 'Не получилось загрузить. Проверьте связь.')); });
  }

  /* ---------- хозяин: включить акцию в три касания ---------- */
  function setup(shop) {
    if (!shop || !shop.id) { return; } if (!setP) { setP = sheet('brgSet', 'Приведи друга', 'Клиент зовёт друга — оба получают подарок'); }
    var body = setP._body; body.textContent = ''; body.appendChild(el('p', 'cartp-note', 'Загружаем…')); setP.hidden = false;
    load(shop.id, true).then(function (b) {
      body.textContent = '';
      if (b === null) { var n = el('div', 'cartp-empty'); n.appendChild(el('strong', '', 'Акция включится после обновления базы')); n.appendChild(el('p', '', 'Нужен файл базы 89. После него здесь появится настройка акции.')); body.appendChild(n); return; }
      var st = { gift: b.gift || '', reward: b.reward || '', goal: b.goal || 'any', days: 30, on: !!b.active };
      var how = el('div', 'brg-how'); [['1', 'Вы пишете подарок гостю и награду тому, кто его привёл.'], ['2', 'Клиент берёт на вашей странице свою ссылку и отправляет знакомым.'], ['3', 'Вы видите, кто кого привёл, и благодарите сами: купоном или скидкой.']].forEach(function (x) { var r = el('div', 'brg-step'); r.appendChild(el('i', '', x[0])); r.appendChild(el('span', '', x[1])); how.appendChild(r); }); body.appendChild(how);
      if (b.is_on && !b.active && b.until) { body.appendChild(el('p', 'brg-warn', 'Срок акции закончился ' + dateRu(b.until) + '. Выберите новый срок и включите её снова.')); }
      var g = field(body, 'Что получит новый гость', 'Подарок за первый визит. Его видит каждый, кто откроет приглашение.', 'brgGift', st.gift, ['Скидка 10% на первый заказ', 'Десерт в подарок', 'Бесплатная консультация']);
      var r2 = field(body, 'Что получит тот, кто привёл', 'Награда выдаётся вами после того, как гость пришёл.', 'brgReward', st.reward, ['Купон на скидку 15%', 'Обед в подарок', 'Скидочная карта']);
      chips(body, 'За что засчитывается гость', [['any', 'Любой заказ'], ['order', 'Заказ'], ['book', 'Бронь'], ['appt', 'Запись']], st.goal, function (v) { st.goal = v; prev(); }).id = 'brgGoal';
      chips(body, 'Сколько идёт акция', [[7, '7 дней'], [14, '14 дней'], [30, '30 дней'], [60, '60 дней']], st.days, function (v) { st.days = v; prev(); }).id = 'brgDays';
      body.appendChild(el('b', 'brg-l', 'Так приглашение увидит гость')); var pv = el('div', 'brg-inv'); pv.id = 'brgPrev'; body.appendChild(pv);
      function prev() { st.gift = g.value.trim(); st.reward = r2.value.trim(); invite(pv, shop.name, 'Ваш клиент', st.gift, st.goal); var till = el('small', 'brg-till', 'Акция до ' + dateRu(plus(st.days)) + ' включительно.'); pv.appendChild(till); }
      g.addEventListener('input', prev); r2.addEventListener('input', prev); prev();
      body.appendChild(el('p', 'brg-rule', 'Награда только за тех, кого человек привёл сам. За лайки и репосты награды нет. Деньги приложение не принимает: подарок и награду вы выдаёте сами.'));
      var note = el('p', 'brg-note'); note.id = 'brgNote'; note.setAttribute('role', 'status'); body.appendChild(note);
      var acts = el('div', 'brg-acts'), ok = el('button', 'pf-main', st.on ? 'Сохранить' : 'Включить акцию'); ok.type = 'button'; ok.id = 'brgSave'; acts.appendChild(ok);
      var off = el('button', 'pf-ghost', 'Выключить'); off.type = 'button'; off.id = 'brgOff'; off.hidden = !st.on; acts.appendChild(off); body.appendChild(acts);
      function send(on) {
        prev(); if (on && st.gift.length < 3) { note.textContent = 'Напишите, что получит новый гость.'; g.focus(); return; } if (on && st.reward.length < 3) { note.textContent = 'Напишите, что получит тот, кто привёл.'; r2.focus(); return; }
        ok.disabled = off.disabled = true; note.textContent = 'Сохраняем…';
        SRV.bringSet(shop.id, { gift: st.gift, reward: st.reward, goal: st.goal, until: on ? plus(st.days) : (b.until || null), on: on }).then(function () { delete cache[shop.id]; toast(on ? 'Акция идёт. Клиенты увидят её на вашей странице.' : 'Акция выключена.'); setP.hidden = true; refresh(shop); if (window.APP_WEBSET && window.APP_WEBSET.shown && window.APP_WEBSET.shown()) { setup(shop); } },
          function (e) { ok.disabled = off.disabled = false; note.textContent = e && e.noFn ? 'Акция включится после обновления базы.' : ((e && e.message) || 'Не получилось сохранить: нет связи.'); });
      }
      ok.addEventListener('click', function () { send(true); }); off.addEventListener('click', function () { send(false); });
    });
  }

  /* ---------- участник: своя ссылка и QR-код ---------- */
  function needQr() { return window.qrcode ? Promise.resolve() : (qrLib || (qrLib = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = 'js/vendor/qrcode.js'; s.onload = ok; s.onerror = function () { qrLib = null; bad(); }; document.head.appendChild(s); }))); }
  function linkOf(shop, handle) { return window.location.origin + window.location.pathname + '?m=' + shop.id + '&r=' + encodeURIComponent(handle); }
  function share(shop) {
    var me = window.APP_ME && window.APP_ME.card ? window.APP_ME.card() : {}, b = cache[shop.id];
    if (!me.handle) { toast('Сначала заполните свою страницу: имя и короткое имя через @.'); if (window.APP_ME && window.APP_ME.edit) { window.APP_ME.edit(); } return; }
    if (!b || !b.active) { toast('Акция уже закончилась.'); return; }
    if (!shP) { shP = sheet('brgShare', 'Моя ссылка', 'Отправьте её тем, кого знаете'); } var body = shP._body; body.textContent = ''; shP.hidden = false;
    var url = linkOf(shop, me.handle), text = 'Приглашаю в «' + shop.name + '» в приложении DaiFu. Тебе подарок: ' + b.gift + '.';
    var two = el('div', 'brg-two'); [['Другу', b.gift], ['Вам', b.reward]].forEach(function (x) { var c = el('div', 'brg-win'); c.appendChild(el('small', '', x[0])); c.appendChild(el('b', '', x[1])); two.appendChild(c); }); body.appendChild(two);
    body.appendChild(el('p', 'brg-cond', 'Награда ваша, когда друг сделает ' + GOAL[b.goal][0] + '. Акция до ' + dateRu(b.until) + (daysLeft(b.until) <= 3 ? ' — осталось ' + (daysLeft(b.until) || 'меньше') + ' дн.' : '') + '.'));
    var sc = el('div'); body.appendChild(sc); if (SRV.bringMine) { SRV.bringMine(shop.id).then(function (c) { if (c && !shP.hidden) { sc.appendChild(score(c, b.goal)); } }, function () { /* счёт появится позже */ }); }
    var rwb = el('div'); body.appendChild(rwb); if (SRV.bringRewardsMine) { SRV.bringRewardsMine(shop.id).then(function (l) { if (!l || !l.length || shP.hidden) { return; } var w = el('div', 'brg-rw'); w.id = 'brgRewards'; w.appendChild(el('b', 'brg-l', 'Мои награды')); l.forEach(function (x) { var c = el('div', 'brg-rwc' + (x.used_at ? ' used' : '')); c.appendChild(el('small', '', 'За ' + x.step + ' ' + pl(x.step, 'гостя', 'гостей', 'гостей'))); c.appendChild(el('b', '', x.reward)); if (x.used_at) { c.appendChild(el('span', '', 'Получена')); } else { c.appendChild(el('code', '', x.code)); c.appendChild(el('span', '', 'Покажите этот код в заведении.')); } w.appendChild(c); }); rwb.appendChild(w); }, function () { /* без наград */ }); }
    var qb = el('div', 'brg-qr'), cv = el('canvas'); cv.id = 'brgQr'; cv.width = cv.height = 440; qb.appendChild(cv); body.appendChild(qb);
    needQr().then(function () { var q = window.qrcode(0, 'M'); q.addData(url); q.make(); var n = q.getModuleCount(), pad = 20, cell = (440 - pad * 2) / n, x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 440, 440); x.fillStyle = '#0B1330'; for (var r = 0; r < n; r += 1) { for (var c = 0; c < n; c += 1) { if (q.isDark(r, c)) { x.fillRect(pad + c * cell, pad + r * cell, Math.ceil(cell), Math.ceil(cell)); } } } cv.setAttribute('data-ok', '1'); }, function () { qb.hidden = true; });
    var lk = el('div', 'brg-link'); lk.id = 'brgLink'; lk.textContent = url; body.appendChild(lk);
    var acts = el('div', 'brg-acts'), cp = el('button', 'pf-main', 'Скопировать ссылку'); cp.type = 'button'; cp.id = 'brgCopy';
    cp.addEventListener('click', function () { var done = function () { toast('Ссылка скопирована. Отправьте её знакомым.'); cp.textContent = 'Скопировано'; window.setTimeout(function () { cp.textContent = 'Скопировать ссылку'; }, 2200); }; if (navigator.clipboard) { navigator.clipboard.writeText(text + ' ' + url).then(done, function () { toast('Не получилось скопировать. Выделите ссылку выше.'); }); } else { toast('Выделите ссылку выше и скопируйте.'); } });
    acts.appendChild(cp);
    if (navigator.share) { var sh = el('button', 'pf-ghost', 'Отправить'); sh.type = 'button'; sh.id = 'brgSend'; sh.addEventListener('click', function () { navigator.share({ title: shop.name, text: text, url: url }).catch(function () { /* закрыли окно */ }); }); acts.appendChild(sh); }
    body.appendChild(acts);
    body.appendChild(el('p', 'brg-rule', 'Отправляйте тем, кого знаете: незнакомые жалуются, и ссылка выключается. Друг увидит, что это приглашение и что вы получите бонус. Считается только тот, кого привели вы сами.'));
  }

  /* ---------- на странице бизнеса ---------- */
  function box() { var a = document.getElementById('bvAbout'); if (!a) { return null; } var b = document.getElementById('bvBring'); if (!b) { b = el('div', 'brg-card'); b.id = 'bvBring'; b.hidden = true; a.parentNode.insertBefore(b, a.nextSibling); } return b; }
  function paint(shop, own) {
    var bx = box(); if (!bx) { return; } bx.hidden = true; bx.textContent = ''; bx.removeAttribute('data-shop'); if (!shop || !shop.id || !live()) { return; }
    load(shop.id).then(function (b) {
      var v = window.APP_BIZ && window.APP_BIZ.viewing ? window.APP_BIZ.viewing() : shop; if (!v || v.id !== shop.id || b === null) { return; }
      own = own || !!b.mine || !!(window.APP_BIZ && window.APP_BIZ.pages && window.APP_BIZ.pages().some(function (x) { return x.id === shop.id; }));
      bx.textContent = ''; bx.setAttribute('data-shop', shop.id); bx.className = 'brg-card' + (own ? ' own' : '');
      if (own) {
        var t = el('div', 'brg-ct'); t.appendChild(el('b', '', 'Приведи друга')); t.appendChild(el('span', '', b.active ? 'Акция идёт до ' + dateRu(b.until) + '. Гостю: ' + b.gift : (b.none ? 'Клиенты зовут друзей, вы получаете новых гостей. Бесплатно.' : 'Акция выключена.'))); bx.appendChild(t);
        var s = el('button', 'pf-ghost', b.active ? 'Изменить' : 'Включить'); s.type = 'button'; s.id = 'bvBringSet'; s.addEventListener('click', function () { setup(shop); }); bx.appendChild(s); if (!b.none) { var tb = el('button', 'pf-main', 'Кто привёл'); tb.type = 'button'; tb.id = 'bvBringTable'; tb.addEventListener('click', function () { table(shop); }); bx.insertBefore(tb, s); } bx.hidden = false; return;
      }
      if (ref && ref.shop === shop.id) { hello(shop, b, bx); }
      if (!b.active) { return; }
      var t2 = el('div', 'brg-ct'); t2.appendChild(el('b', '', 'Приведите друга — подарок обоим')); t2.appendChild(el('span', '', 'Другу: ' + b.gift + '. Вам: ' + b.reward + '. До ' + dateRu(b.until) + '.')); bx.appendChild(t2);
      var g = el('button', 'pf-main', 'Моя ссылка'); g.type = 'button'; g.id = 'bvBringGo'; g.addEventListener('click', function () { share(shop); }); bx.appendChild(g); bx.hidden = false;
      if (SRV.bringMine) { SRV.bringMine(shop.id).then(function (c) { if (c && c.opened && bx.getAttribute('data-shop') === shop.id) { var m = el('span', 'brg-my', 'Вы привели: ' + c.opened + ' ' + pl(c.opened, 'открыл', 'открыли', 'открыли') + ', ' + c.ordered + ' ' + pl(c.ordered, 'заказал', 'заказали', 'заказали')); m.id = 'bvBringMy'; t2.appendChild(m); } }, function () { /* без счёта */ }); }
    });
  }
  /* гость пришёл по ссылке участника: честная плашка с подарком */
  function hello(shop, b, bx) {
    var r = ref; ref = null; try { window.sessionStorage.removeItem('bring.ref'); } catch (e) { /* закрыто */ }
    if (!b.active) { return; }
    SRV.bringOpen(shop.id, r.ref).then(function (name) {
      if (!name || bx.getAttribute('data-shop') !== shop.id) { return; }
      var h = el('div', 'brg-inv hello'); h.id = 'bvBringHello'; invite(h, shop.name, name, b.gift, b.goal);
      if (SRV.bringSpam) { var sp = el('button', 'brg-spam', 'Не знаю этого человека — это спам'); sp.type = 'button'; sp.id = 'bvBringSpam'; sp.addEventListener('click', function () { if (!sp.getAttribute('data-sure')) { sp.setAttribute('data-sure', '1'); sp.textContent = 'Нажмите ещё раз, чтобы пожаловаться'; window.setTimeout(function () { sp.removeAttribute('data-sure'); sp.textContent = 'Не знаю этого человека — это спам'; }, 4000); return; } sp.disabled = true; SRV.bringSpam(shop.id).then(function () { h.remove(); toast('Спасибо. Это приглашение не засчитано.'); }, function (e) { sp.disabled = false; toast(e && e.noFn ? 'Жалобы включатся после обновления базы.' : 'Не получилось: нет связи.'); }); }); h.appendChild(sp); }
      bx.parentNode.insertBefore(h, bx); bx.hidden = false;
      var old = document.querySelectorAll('#bvBringHello'); if (old.length > 1) { old[0].remove(); }
      window.setTimeout(function () { if (h.scrollIntoView) { h.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 500);   /* приглашение — первое, что видит гость */
    });
  }
  function refresh(shop) { var v = window.APP_BIZ && window.APP_BIZ.viewing ? window.APP_BIZ.viewing() : null; if (v && v.id === shop.id) { paint(v, true); } }
  window.APP_BRING = { table: table, paint: function (shop, own) { var h = document.getElementById('bvBringHello'); if (h) { h.remove(); } paint(shop, own); }, setup: setup, share: share, on: live };
})();
