/* Мастер объявления: вопросы по одному, ответы касанием. Объявление встаёт на свою полку в сообществах.
   Путь: тема → сообщество → подраздел → короткие вопросы опросника → фото и описание → публикация. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER, F = window.APP_FORMS;
  var IC = { mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0013 0M12 17.500V21M8.500 21h7"/>', car: '<path d="M4 15l1.500-5a2 2 0 012-1.500h9a2 2 0 012 1.500L20 15v3h-2.500v-1.500h-11V18H4z"/>', tag: '<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8" cy="8" r="1.300"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    drop: '<path d="M12 3s6 6.500 6 11a6 6 0 01-12 0c0-4.500 6-11 6-11z"/>', gauge: '<path d="M4 16a8 8 0 0116 0M12 16l4-5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2 2M16.400 16.400l2 2M18.400 5.600l-2 2M7.600 16.400l-2 2"/>',
    fuel: '<path d="M6 20V6a2 2 0 012-2h5a2 2 0 012 2v14M5 20h11M15 10h2.500l1.500 2v5a1.500 1.500 0 01-3 0"/>', check: '<circle cx="12" cy="12" r="8.500"/><path d="M8 12.500l3 3 5-6"/>', coin: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v10M14.500 9.500c-.500-1-1.500-1.300-2.500-1.300-1.500 0-2.500.800-2.500 1.900 0 2.600 5 1.200 5 3.900 0 1.100-1 1.900-2.500 1.900-1.200 0-2.200-.500-2.700-1.500"/>',
    pin: '<path d="M12 21s-6.500-5.600-6.500-10.500a6.500 6.500 0 0113 0C18.500 15.400 12 21 12 21z"/><circle cx="12" cy="10.500" r="2.300"/>', home: '<path d="M4 11l8-6.500 8 6.500M6 9.500V19h12V9.500"/>', user: '<circle cx="12" cy="8.500" r="3.500"/><path d="M5 20c.800-3.500 3.700-5.500 7-5.500s6.200 2 7 5.500"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', ruler: '<path d="M4 16L16 4l4 4L8 20zM8 12l1.500 1.500M11 9l1.500 1.500M14 6l1.500 1.500"/>', stairs: '<path d="M4 19h4v-4h4v-4h4V7h4"/>', brush: '<path d="M14 4l6 6-8 8H6v-6z"/>', sofa: '<path d="M5 12V9a2 2 0 012-2h10a2 2 0 012 2v3M4 12h16v5H4zM6 17v2M18 17v2"/>',
    bag: '<path d="M6 8h12l1 12H5zM9 8V6.500a3 3 0 016 0V8"/>', cap: '<path d="M3 9l9-4 9 4-9 4zM7 11v4.500c1.500 1.500 3 2 5 2s3.500-.500 5-2V11"/>', chip: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
    paw: '<circle cx="7" cy="9" r="1.800"/><circle cx="12" cy="6.500" r="1.800"/><circle cx="17" cy="9" r="1.800"/><path d="M8 17c0-2.500 2-4.500 4-4.500s4 2 4 4.500c0 2-2 2.500-4 2.500s-4-.500-4-2.500z"/>', pic: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.500" cy="10" r="1.600"/><path d="M4 17l5-4.500 3.500 3 3-2.500L21 17"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>' };
  function icon(k) { return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || IC.check) + '</svg>'; }
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function load(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* память занята */ } }
  var st = null, sending = false;
  /* Правила текста объявления. Номера телефона и ссылок в объявлении нет: с автором связываются через «Написать» и его страницу.
     У объявления с видео подпись от себя короткая: она стоит поверх ролика. Те же правила проверяет сервер (файл базы 41). */
  var PHONE = /\+?\d(?:[\s\-().]*\d){7,}/, LINK = /(https?:\/\/|www\.|\b(?:t|wa)\.me\b|\b[a-z0-9][a-z0-9-]*\.(?:com|ru|tm|net|org|me|io|app|biz|info|xyz|site|online|shop|store|link|by|kz|uz|tr)\b|@[a-z0-9_.]{3,})/i, SHORT = 80;
  function banned(t) { t = String(t || ''); return PHONE.test(t) ? 'Номер телефона в объявлении не пишут: с вами свяжутся через «Написать».' : (LINK.test(t) ? 'Ссылки и адреса других сайтов в объявлении не пишут: с вами свяжутся через «Написать».' : ''); }
  function ruleFail() {
    var bad = banned(st.text), k;
    for (k in st.ans) { if (!bad && Object.prototype.hasOwnProperty.call(st.ans, k)) { bad = LINK.test(st.ans[k]) ? banned(st.ans[k]) : ''; } }
    if (!bad && st.form) { bad = banned(title()); }
    if (!bad && st.video && (st.text || '').length > SHORT) { bad = 'У объявления с видео подпись короткая: до ' + SHORT + ' знаков. Сейчас ' + st.text.length + '.'; }
    return bad;
  }
  function info(t, warn) { var n = $('poInfo'); n.textContent = t || ''; n.hidden = !t; n.classList.toggle('warn', !!warn); }
  function groups() { return window.APP_COMM.groups(); }
  /* Вопрос с меткой on задаётся только тому, кто так ответил на вопрос «Я»: опыт спрашиваем у мастера, а не у заказчика. */
  function asked(q) { var me = st.ans && st.ans['Я']; return !q.on || !me || me.indexOf(q.on) === 0; }
  function qs() { return st.form ? st.form.q.filter(asked) : []; }
  function total() { return 3 + qs().length + 1; }
  function pos() { return st.ph === 'topic' || st.ph === 'tell' ? 0 : (st.ph === 'comm' ? 1 : (st.ph === 'sub' ? 2 : (st.ph === 'q' ? 3 + st.qi : total() - 1))); }
  function opt(text, on, fn, extra) { var b = el('button', 'po-opt' + (on ? ' on' : '') + (extra ? ' ' + extra : ''), text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function go(ph, qi) { st.ph = ph; st.qi = qi || 0; info(''); draw(); $('poBody').scrollTop = 0; }
  function answered(q) { return q.t === 'price' ? (st.deal || typeof st.price === 'number') : (q.parts ? q.parts.some(function (x) { return !!st.ans[x.k]; }) : !!st.ans[q.k]); }
  /* после «Расскажи ДайФу» уже понятые ответы не переспрашиваем: они видны вверху и правятся касанием */
  function nextQ() { var i = st.qi + 1; if (st.voice) { while (i < qs().length && answered(qs()[i])) { i += 1; } } if (i < qs().length) { go('q', i); } else { go('final'); } }
  function answer(k, v) { if (v === '' || v === null || v === undefined) { delete st.ans[k]; } else { st.ans[k] = String(v); } }
  function head(ic, q, hint) { $('poIc').innerHTML = icon(ic); $('poQ').textContent = q; $('poHint').textContent = hint || ''; $('poHint').hidden = !hint; }
  function foot(skip, send, label, off) { $('poSkip').hidden = !skip; $('poSend').hidden = !send; $('poFoot').hidden = !skip && !send; $('poSend').textContent = label || 'Дальше'; $('poSend').disabled = !!off; }
  function input(ph, val, mode, max) { var i = el('input', 'bz-in'); i.type = 'text'; i.placeholder = ph || ''; i.value = val || ''; i.maxLength = max || 60; if (mode) { i.inputMode = mode; } i.id = 'poIn'; i.setAttribute('aria-label', $('poQ').textContent); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('poSend').click(); } }); return i; }

  function sum() {
    var box = $('poSum'); box.textContent = '';
    if (st.topic && st.ph !== 'topic') { box.appendChild(opt([st.topic.n || st.topic.name, st.comm ? st.comm.n : '', st.sub && !(st.topic.id === 'jobs' && st.ph === 'q' && qs()[st.qi] && qs()[st.qi].t === 'profs') ? st.sub.n : ''].filter(Boolean).join(' › '), false, function () { go('topic'); }, 'sum shelf')); }
    /* анкета о работе длинная: прежние ответы над вопросом не копим, иначе вопрос уезжает вниз; все ответы видны на последнем шаге */
    if (st.ph === 'q' && st.topic && st.topic.id === 'jobs' && st.form && st.form.q.some(function (x) { return x.t === 'profs'; })) { return; }
    qs().forEach(function (q, i) { if (st.ph === 'q' && st.qi === i) { return; } (q.parts || [q]).forEach(function (x) { var v = q.t === 'price' ? priceText() : st.ans[x.k]; if (v) { box.appendChild(opt(x.k + ': ' + v, false, function () { go('q', i); }, 'sum')); } }); });
    box.hidden = !box.children.length || st.ph === 'final' || st.ph === 'place';
  }
  function priceText() { var sp = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }; return st.deal ? 'Договорная' : (typeof st.price === 'number' ? (st.rng === 'both' ? sp(st.price) + '–' + sp(st.priceTo) : (st.rng === 'from' ? 'от ' + sp(st.price) : (st.rng === 'to' ? 'до ' + sp(st.price) : sp(st.price)))) + ' ' + st.cur : ''); }

  /* ---------- порядок на полках ---------- */
  /* страница дела публикует только на своих полках; простую публикацию — в своём разделе или в «Жизни города» */
  function shopOf(id) { return (window.APP_BIZ && window.APP_BIZ.work ? window.APP_BIZ.work() : []).filter(function (x) { return x.id === id; })[0] || null; }
  function shelfKey() { return st.topic && st.comm && st.sub ? st.topic.id + ':' + st.comm.n + ' › ' + st.sub.n : ''; }
  function fits(shopId) {
    var p = shopOf(shopId), pl = (p && p.places) || []; if (!shopId || st.promo || !pl.length) { return true; }
    if (st.plain) { return !st.topic || st.topic.id === 'life' || pl.some(function (k) { return String(k).split(':')[0] === st.topic.id; }); }
    var k = shelfKey(); return !k || pl.some(function (x) { return x === k || k.indexOf(x + ' › ') === 0; });
  }
  /* полка по ключу страницы: «auto:Автосалоны › Аренда авто» → раздел, сообщество, подраздел */
  function byKey(key) {
    var out = null; groups().forEach(function (g) { if (out || String(key).indexOf(g.id + ':') !== 0) { return; } var rest = String(key).slice(g.id.length + 1); g.s.forEach(function (c) { if (out) { return; } if (rest === c.n) { out = { g: g, c: c, u: null }; return; } c.u.forEach(function (u) { if (rest === c.n + ' › ' + u.n) { out = { g: g, c: c, u: u }; } }); }); });
    return out;
  }
  function jump(x, who) { st.topic = x.g; st.comm = x.c; st.plain = false; st.promo = false; st.ans = {}; if (who !== undefined) { st.who = who; } if (x.u) { st.sub = x.u; st.form = F.pick(x.g.id, x.c.n, x.u.n); go('q', 0); } else { st.sub = null; go('sub'); } }
  /* подсказка полки по словам: человек пишет, что продаёт, — приложение само предлагает место */
  /* Подсказка — это умолчание, по нему пойдёт большинство. Поэтому она строгая: лучше честно «не узнал», чем отправить человека не на ту полку.
     Сначала ищем слова объявления в названиях полок; общие слова («продам», «куплю», «новый») не считаются. Если не нашли —
     берём правила разговора со ДайФу, но только уверенные (машины, жильё, телефоны, работа). */
  var GSTOP = /^(прода[а-я]*|купл[а-я]*|купи[а-я]*|ищу|ищем|ищет|сда[а-я]*|сниму|нуж[а-я]*|нов[а-я]{2,3}|хорош[а-я]*|отличн[а-я]*|срочн[а-я]*|недорог[а-я]*|дешев[а-я]*|дорог[а-я]*|цена|цены|состояни[а-я]*|доставк[а-я]*|услуг[а-я]*|товар[а-я]*|разн[а-я]*|друг[а-я]*|больш[а-я]*|маленьк[а-я]*|очень|есть|будет|можно|город[а-я]*|ашхабад[а-я]*|ашгабат[а-я]*)$/;
  function gStem(w) { return w.length > 7 ? w.slice(0, w.length - 2) : (w.length > 4 ? w.slice(0, w.length - 1) : w); }
  function gWords(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter(function (w) { return w.length >= 4 && !GSTOP.test(w); }).map(gStem); }
  function gSame(a, b) { return a === b || (a.length >= 5 && b.indexOf(a) === 0) || (b.length >= 5 && a.indexOf(b) === 0); }
  /* полка каталога по записи словаря */
  function wShelf(x) { var o = null; groups().forEach(function (g) { if (o || g.id !== x.g) { return; } (g.s || []).forEach(function (c) { if (o || c.n !== x.c) { return; } (c.u || []).forEach(function (u) { if (u.n === x.u) { o = { g: g, c: c, u: u, s: x.s }; } }); }); }); return o; }
  /* несколько подходящих полок: чем больше слов написал человек, тем короче и точнее список */
  function guessList(text, max) {
    var W = window.APP_SHELFWORDS, r = W ? W.find(text, max || 4) : { list: [] }, list = (r.list || []).map(wShelf).filter(Boolean);
    if (list.length) { list.sure = !!r.sure; return list; }
    var one = guessShelf0(text); list = one ? [one] : []; list.sure = !!one; return list;
  }
  /* одна уверенная полка — для предупреждения перед публикацией */
  function guessShelf(text) { var l = guessList(text, 4); return l.length && l.sure ? l[0] : null; }
  function guessShelf0(text) {
    var t = String(text || '').trim(); if (t.length < 4) { return null; }
    var tw = gWords(t), best = null, tie = false; if (!tw.length) { return null; }
    groups().forEach(function (g) { (g.s || []).forEach(function (c) {
      var cw = gWords(c.n), cs = cw.filter(function (w) { return tw.some(function (x) { return gSame(x, w); }); }).length * 2;
      var leafs = c.u && c.u.length ? c.u : [null];
      leafs.forEach(function (u) {
        var us = u ? gWords(u.n).filter(function (w) { return tw.some(function (x) { return gSame(x, w); }); }).length * 3 : 0, s = cs + us; if (s < 2) { return; }
        var cand = { g: g, c: c, u: us > 0 ? u : null, s: s };
        if (!best || s > best.s) { best = cand; tie = false; } else if (s === best.s && (best.c !== c)) { tie = true; } else if (s === best.s && best.c === c && best.u !== cand.u) { best = { g: g, c: c, u: null, s: s }; }
      });
    }); });
    if (best && !tie) { return best; }
    var T = window.APP_TELL, r = null; try { r = T && T.shelf ? T.shelf(t, groups()) : null; } catch (e) { r = null; }
    /* из правил разговора берём только то, в чём они не ошибаются: машины по марке, жильё, телефоны */
    if (!r || r.s < 7) { return null; }
    var low = t.toLowerCase().replace(/ё/g, 'е');
    if (r.c.n === 'Продажа автомобилей') { return /стиральн|швейн|посудомо|кофемашин|вязальн|кофе|игрушк|детск/.test(low) ? null : r; }
    if (r.c.n === 'Аренда от хозяев' || r.c.n === 'Продажа от хозяев' || r.c.n === 'Ищу жильё') { return r; }
    if (r.c.n === 'Смартфоны и гаджеты') { return /айфон|iphone|смартфон|телефон/.test(low) ? r : null; }
    return null;
  }
  function draw() {
    var A = $('poA'); A.textContent = ''; A.className = '';
    $('poBar').style.width = Math.round((pos() + 1) / total() * 100) + '%';
    $('poStep').textContent = st.ph === 'final' ? 'Последний шаг' : 'Отвечайте касанием';
    $('poTitle').textContent = st.plain ? 'Новая публикация' : 'Новое объявление';
    sum();
    if (st.ph === 'place') { place(A); return; }
    if (st.ph === 'tell') { tell(A); return; }
    if (st.ph === 'topic') {
      head('grid', 'О чём объявление?', 'Выберите раздел. Объявление встанет на свою полку, и его легко найдут.'); foot(false, false); A.className = 'po-tiles';
      if (st.from.some(function (f) { return f.id; })) {
        var pt = el('button', 'po-tile po-promo'); pt.type = 'button'; pt.style.setProperty('--c', '#FDE68A'); var pic = el('span', 'cm-ic'); pic.innerHTML = icon('tag'); pt.appendChild(pic); pt.appendChild(el('strong', '', 'Акция или скидка')); pt.appendChild(el('span', 'po-tile-n', 'Купоны для покупателей'));
        pt.addEventListener('click', function () { st.promo = true; st.plain = false; st.topic = { id: 'promo', n: 'Акция' }; st.comm = { n: 'Акция', u: [] }; st.sub = { n: 'Акция' }; st.form = PROMO; st.ans = {}; st.from = st.from.filter(function (f) { return f.id; }); st.who = st.from[0].id; go('q', 0); });
        A.appendChild(pt);
      }
      /* напишите, что продаёте, — предложим полку одним касанием */
      var gw = el('div', 'po-guess'); gw.id = 'poGuess'; var gi = el('input', 'bz-in'); gi.type = 'text'; gi.id = 'poGuessIn'; gi.maxLength = 80; gi.placeholder = 'Что продаёте или ищете? Например: сумка'; gi.setAttribute('aria-label', 'Что продаёте или ищете'); gi.setAttribute('autocomplete', 'off'); gi.value = st.hint || ''; gw.appendChild(gi);
      var ga = el('div', 'po-ac'); ga.id = 'poAc'; gw.appendChild(ga);
      var gr = el('div', 'po-guess-r'); gr.id = 'poGuessR'; gw.appendChild(gr);
      var gh = el('p', 'po-guess-h'); gh.id = 'poGuessH'; gh.textContent = 'На своей полке объявление найдут те, кто ищет именно это. Объявление не на своей полке оператор перенесёт на подходящую.'; gw.appendChild(gh);
      var showGuess = function () {
        gr.textContent = ''; ga.textContent = ''; st.hint = gi.value; var v = gi.value.trim(), W = window.APP_SHELFWORDS;
        /* готовые названия: одно касание вместо набора — и без ошибок в словах */
        (W && v.length >= 2 ? W.complete(gi.value, 5) : []).forEach(function (t) { var c = el('button', 'po-ac-b', t); c.type = 'button'; c.addEventListener('click', function () { gi.value = t + ' '; showGuess(); gi.focus(); }); ga.appendChild(c); });
        var list = v.length >= 3 ? guessList(gi.value, 4) : [];
        if (!list.length) { if (v.length >= 4) { gr.appendChild(el('span', 'po-guess-no', 'Не узнал полку по этим словам. Добавьте слово или выберите раздел ниже.')); } return; }
        gr.appendChild(el('span', 'po-guess-t', list.length === 1 ? 'Подходит полка' : 'Куда поставить? Выберите полку'));
        list.forEach(function (g, i) {
          var b = el('button', 'po-guess-go'); b.type = 'button'; if (i === 0) { b.id = 'poGuessGo'; } b.setAttribute('data-key', g.g.id + ':' + g.c.n + ' › ' + g.u.n);
          b.appendChild(el('strong', '', g.u ? g.u.n : g.c.n)); b.appendChild(el('small', '', g.g.n + ' › ' + g.c.n)); b.appendChild(el('i', '', '→'));
          b.addEventListener('click', function () { if (!st.text) { st.text = v.charAt(0).toUpperCase() + v.slice(1); } jump(g); }); gr.appendChild(b);
        });
        if (list.length > 1) { gr.appendChild(el('span', 'po-guess-more', 'Добавьте слово — список станет точнее: «сумка» → «сумка для тенниса».')); }
      };
      gi.addEventListener('input', showGuess); A.appendChild(gw); if (gi.value) { showGuess(); }
      /* у страницы дела свои полки: одно касание — и объявление встаёт туда, где стоит страница */
      st.from.filter(function (f) { return f.id; }).forEach(function (f) {
        var p = shopOf(f.id), pl = ((p && p.places) || []).map(byKey).filter(Boolean); if (!pl.length) { return; }
        var box = el('div', 'po-mine'); box.setAttribute('data-shop', f.id); box.appendChild(el('b', '', 'Полки страницы «' + f.name + '»'));
        var row = el('div', 'po-mine-r'); pl.forEach(function (x) { var b = el('button', 'po-mine-b', x.u ? x.u.n : x.c.n); b.type = 'button'; b.addEventListener('click', function () { jump(x, f.id); }); row.appendChild(b); }); box.appendChild(row); A.appendChild(box);
      });
      if (!st.promo) {
        var tt = el('button', 'po-tile po-tell'); tt.type = 'button'; tt.id = 'poTell'; var tic = el('span', 'cm-ic'); tic.innerHTML = icon('mic'); tt.appendChild(tic);
        var ttx = el('span', 'po-tell-t'); ttx.appendChild(el('strong', '', 'Расскажи ДайФу')); ttx.appendChild(el('span', '', 'Скажите одной фразой — ДайФу сам найдёт полку и заполнит ответы')); tt.appendChild(ttx);
        tt.addEventListener('click', function () { go('tell'); }); A.appendChild(tt);
      }
      groups().forEach(function (g) { var b = el('button', 'po-tile'); b.type = 'button'; b.style.setProperty('--c', g.c); var ic = el('span', 'cm-ic'); ic.innerHTML = g.i; b.appendChild(ic); b.appendChild(el('strong', '', g.n)); b.addEventListener('click', function () { st.topic = g; st.comm = st.sub = st.form = null; st.plain = false; st.ans = {}; go('comm'); }); A.appendChild(b); });
      var l = el('button', 'po-tile'); l.type = 'button'; l.style.setProperty('--c', '#CBD5E1'); var li = el('span', 'cm-ic'); li.innerHTML = icon('pic'); l.appendChild(li); l.appendChild(el('strong', '', 'Просто фото из жизни города'));
      l.addEventListener('click', function () { st.topic = { id: 'life', n: 'Жизнь города' }; st.comm = st.sub = st.form = null; st.plain = true; go('final'); }); A.appendChild(l);
      return;
    }
    if (st.ph === 'comm') {
      head('grid', st.topic.n + ': что именно?', ''); foot(false, false); A.className = 'po-list';
      st.topic.s.forEach(function (c) { var b = el('button', 'cm-row'); b.type = 'button'; b.style.setProperty('--c', st.topic.c); b.appendChild(el('strong', '', c.n)); b.appendChild(el('span', 'cm-row-s', c.u.slice(0, 4).map(function (x) { return x.n; }).join(', '))); b.addEventListener('click', function () { st.comm = c; st.sub = null; st.plain = false; st.ans = {}; go('sub'); }); A.appendChild(b); });
      var p = el('button', 'cm-row plain'); p.type = 'button'; p.appendChild(el('strong', '', 'Просто публикация с фото')); p.appendChild(el('span', 'cm-row-s', 'Новость или фото по этой теме, без вопросов')); p.addEventListener('click', function () { st.comm = st.sub = st.form = null; st.plain = true; go('final'); }); A.appendChild(p);
      return;
    }
    if (st.ph === 'sub') {
      /* работа: полку человек не выбирает — её задаёт первая профессия */
      if (st.topic.id === 'jobs' && window.APP_JOBS && F.pick('jobs', st.comm.n, st.comm.u[0].n).q.some(function (x) { return x.t === 'profs'; })) { st.sub = st.sub || st.comm.u[0]; st.form = F.pick('jobs', st.comm.n, st.sub.n); if (st.voice) { useVoice(); } else { go('q', 0); } return; }
      head('grid', st.comm.n + ': какая полка?', 'Чем точнее полка, тем быстрее объявление найдут.'); foot(false, false); A.className = 'po-opts';
      st.comm.u.forEach(function (u) { A.appendChild(opt(u.n, st.sub === u, function () { st.sub = u; st.form = F.pick(st.topic.id, st.comm.n, u.n); if (st.voice) { useVoice(); } else { go('q', 0); } })); });
      return;
    }
    if (st.ph === 'final') { final(A); return; }
    var q = qs()[st.qi], cur = st.ans[q.k] || (q.t === 'text' && st.guess && st.guess[q.k]) || '';
    head(q.i, q.q, q.hint || '');
    function done(v) { answer(q.k, v); nextQ(); }
    function typed(ph, mode) { var i = input(ph || q.ph, cur, mode); A.appendChild(i); foot(true, true, 'Дальше'); st.read = function () { var v = i.value.trim(), W = window.APP_SHELFWORDS; if (q.k === 'Марка' && W && W.brandExact(v)) { v = W.brandExact(v); } answer(q.k, v); return true; }; window.setTimeout(function () { i.focus(); }, 60); return i; }
    st.read = null;
    /* марка: ходовые марки этой полки — касанием; другую дописываем по первым буквам, всегда в правильном написании */
    var W = window.APP_SHELFWORDS;
    if ((q.k === 'Марка' || q.brand) && (q.t === 'text' || q.t === 'pick') && W && !/модел/i.test(q.q) && st.topic && st.comm && st.sub) {
      /* сначала марки, которые уже были в вопросе этой полки, затем остальные из словаря */
      var known = (q.t === 'pick' && q.o ? q.o.slice() : []), low = function (x) { return String(x).toLowerCase(); }; if (!q.brand) { W.brandsOn(st.topic.id, st.comm.n, st.sub.n).forEach(function (n) { if (known.indexOf(n) < 0) { known.push(n); } }); }   /* q.brand — вопрос о марке машины: свой список */
      var canon = function (v) { var ex = W.brandExact(v), hit = known.filter(function (n) { return low(n) === low(v) || n === ex; })[0]; return hit || ex || v; };
      var pre = cur || W.brandName(st.hint || '') || '';
      if (pre && !st.ans[q.k] && known.indexOf(pre) < 0 && !cur) { pre = ''; }   /* марка из подсказки годится, только если она бывает на этой полке */
      var bx = el('div', 'po-opts tight'); bx.id = 'poBrands';
      known.slice(0, 12).forEach(function (n) { bx.appendChild(opt(n, pre === n, function () { done(n); })); });
      if (known.length) { A.appendChild(bx); A.appendChild(el('p', 'po-lab', 'Другая марка')); }
      var bi = input(known.length ? 'Начните писать: приложение допишет' : (q.ph || 'Например: Samsung'), pre && known.slice(0, 12).indexOf(pre) < 0 ? pre : ''); A.appendChild(bi);
      var bs = el('div', 'po-ac'); bs.id = 'poBrandAc'; A.appendChild(bs);
      bi.addEventListener('input', function () { bs.textContent = ''; var tv = low(bi.value.trim()), like = W.brandLike(bi.value, 10), sg = tv.length < 2 ? [] : known.filter(function (n) { return low(n).indexOf(tv) === 0 || like.indexOf(n) >= 0; }); like.forEach(function (n) { if (sg.indexOf(n) < 0) { sg.push(n); } }); sg.slice(0, 6).forEach(function (n) { var c = el('button', 'po-ac-b', n); c.type = 'button'; c.addEventListener('click', function () { done(n); }); bs.appendChild(c); }); });
      foot(true, true, 'Дальше');
      st.read = function () { var v = bi.value.trim(); if (!v && pre && known.slice(0, 12).indexOf(pre) >= 0) { v = pre; } answer(q.k, v ? canon(v) : v); return true; };
      if (!known.length) { window.setTimeout(function () { bi.focus(); }, 60); }
      return;
    }
    /* место одним экраном, три отдельные строки: страна, регион, город. Все три обязательны — по ним объявление находят. */
    if (q.t === 'where') {
      var PW = window.APP_PLACE, w0 = where(), pd = st.wd || (st.wd = { country: w0.country || '', region: w0.region || '', city: w0.city || '', oc: false, ot: false });
      var clean = function (v) { return String(v || '').replace(/[^A-Za-zА-Яа-яЁёÄäÖöÜüÇçŞşŇňÝýŽž .\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); };
      A.className = 'po-place'; foot(false, true, 'Дальше');
      var paintW = function () {
        A.textContent = ''; var known = PW.countries(), regs = pd.country ? PW.regions(pd.country) : [], cits = pd.country ? PW.cities(pd.country, pd.region) : [];
        var sect = function (id, label, val) { var sx = el('div', 'po-place-s' + (val ? ' ok' : '')); sx.id = id; var h = el('p', 'po-lab'); h.appendChild(document.createTextNode(label)); if (val) { h.appendChild(el('b', '', val)); } sx.appendChild(h); A.appendChild(sx); return sx; };
        var chips = function (host, list, cur, pick, other, otherOn) { var r = el('div', 'po-opts tight'); list.forEach(function (n) { r.appendChild(opt(n, cur === n && !otherOn, function () { pick(n); })); }); if (other) { r.appendChild(opt(other, !!otherOn, function () { pick(null); }, 'other')); } host.appendChild(r); };
        var field = function (host, id, ph, val, set) { var i = input(ph, val, null, 40); i.id = id; i.addEventListener('input', function () { set(clean(i.value)); }); host.appendChild(i); return i; };
        var s1 = sect('poPlC', 'Страна', pd.country);
        chips(s1, known, pd.country, function (n) { if (n === null) { pd.oc = true; pd.country = ''; } else { pd.oc = false; pd.country = n; } pd.region = ''; pd.city = ''; pd.ot = false; paintW(); if (n === null) { try { $('poPlCIn').focus(); } catch (e) { /* поля нет */ } } }, 'Другая страна', pd.oc);
        if (pd.oc) { field(s1, 'poPlCIn', 'Напишите страну', pd.country, function (v) { pd.country = v; }); }
        if (!pd.country && !pd.oc) { return; }
        var s2 = sect('poPlR', 'Регион', regs.length ? pd.region : '');
        if (regs.length) { chips(s2, regs, pd.region, function (n) { pd.region = n; pd.city = ''; pd.ot = false; var one = PW.cities(pd.country, n); if (one.length === 1) { pd.city = one[0]; } paintW(); }); if (!pd.region) { return; } }
        else { field(s2, 'poPlRIn', 'Область, край или велаят', pd.region, function (v) { pd.region = v; }); }
        var s3 = sect('poPlT', 'Город или посёлок', cits.length && !pd.ot ? pd.city : '');
        if (cits.length) { chips(s3, cits, pd.city, function (n) { if (n === null) { pd.ot = true; pd.city = ''; } else { pd.ot = false; pd.city = n; } paintW(); if (n === null) { try { $('poPlTIn').focus(); } catch (e) { /* поля нет */ } } }, 'Другой город или посёлок', pd.ot); }
        if (!cits.length || pd.ot) { field(s3, 'poPlTIn', 'Напишите город или посёлок', pd.city, function (v) { pd.city = v; }); }
      };
      paintW();
      st.read = function () {
        if (!pd.country) { info('Укажите страну.', true); return false; } if (!pd.region) { info('Укажите регион: область, край или велаят.', true); return false; } if (!pd.city) { info('Укажите город или посёлок.', true); return false; }
        st.place = { country: pd.country, region: pd.region, city: pd.city }; save('ads.place', st.place); return true;
      };
      return;
    }
    /* несколько коротких вопросов на одном экране: у каждого свой ряд кнопок; x.max > 1 — можно отметить несколько */
    if (q.t === 'group') {
      A.className = 'po-group'; foot(true, true, 'Дальше'); st.read = function () { return true; };
      q.parts.forEach(function (x) {
        var max = x.max || 1, got = st.ans[x.k] ? st.ans[x.k].split(x.span ? '–' : ', ').filter(Boolean) : [], lab = el('p', 'po-lab'), row = el('div', 'po-opts tight' + (x.span ? ' span' : '')), tip = el('p', 'po-warn'); row.setAttribute('data-k', x.k); row.setAttribute('role', 'group'); row.setAttribute('aria-label', x.k);
        var say = function () { lab.textContent = x.q + (x.span ? (got.length ? ' · ' + got.join('–') : '') : (max > 1 ? ' · ' + (got.length ? got.length + ' из ' + max : 'до ' + max) : '')); var w = x.note ? got.map(function (o) { return x.note[o] || ''; }).filter(Boolean).join(' ') : ''; tip.textContent = w; tip.hidden = !w; };
        var fill = function () { row.textContent = ''; x.o.forEach(function (o, oi) {
          /* «от и до»: первое касание — одно число, второе — границы, третье начинает заново */
          var lo = x.span && got.length ? x.o.indexOf(got[0]) : -1, hi = x.span && got.length ? x.o.indexOf(got[got.length - 1]) : -1;
          var on = x.span ? (oi >= lo && oi <= hi && lo >= 0) : got.indexOf(o) >= 0, b = opt(o, on, function () {
            if (x.span) { if (got.length === 1 && got[0] !== o) { var i1 = x.o.indexOf(got[0]); got = i1 < oi ? [got[0], o] : [o, got[0]]; } else if (got.length === 1) { got = []; } else { got = [o]; } }
            else if (on) { got.splice(got.indexOf(o), 1); } else if (max === 1) { got = [o]; } else if (got.length < max) { got.push(o); } else { info('Можно отметить не больше ' + max + '. Снимите одну, чтобы выбрать другую.'); return; }
            info(''); answer(x.k, got.join(x.span ? '–' : ', ')); say(); fill(); }); b.setAttribute('aria-pressed', on ? 'true' : 'false'); row.appendChild(b); }); };
        say(); fill(); A.appendChild(lab); A.appendChild(row); if (x.note) { A.appendChild(tip); }
      });
      return;
    }
    /* языки: у каждого языка три уровня; касание по уровню отмечает язык, повторное — снимает */
    if (q.t === 'langs') {
      A.className = 'po-langs'; foot(true, true, 'Дальше'); st.read = function () { return true; };
      var lv = {}; String(cur).split(', ').forEach(function (x) { var i = x.indexOf(': '); if (i > 0) { lv[x.slice(0, i)] = x.slice(i + 2); } });
      var saveL = function () { answer(q.k, q.o.filter(function (n) { return lv[n]; }).map(function (n) { return n + ': ' + lv[n]; }).join(', ')); };
      q.o.forEach(function (n) {
        var r = el('div', 'po-lang'); r.setAttribute('data-lang', n); r.appendChild(el('strong', '', n)); var bx = el('div', 'po-lang-lv');
        var fillL = function () { bx.textContent = ''; r.classList.toggle('on', !!lv[n]); q.lv.forEach(function (l) { var b = opt(l, lv[n] === l, function () { if (lv[n] === l) { delete lv[n]; } else { lv[n] = l; } saveL(); fillL(); }); b.setAttribute('aria-pressed', lv[n] === l ? 'true' : 'false'); b.setAttribute('aria-label', n + ': ' + l); bx.appendChild(b); }); };
        fillL(); r.appendChild(bx); A.appendChild(r);
      });
      return;
    }
    /* профессии: пишут первые буквы и выбирают из подсказок; до q.max штук, первые q.main — основные */
    if (q.t === 'profs' && window.APP_JOBS) {
      var J = window.APP_JOBS, max = q.max || 10, chosen = cur ? cur.split(', ').filter(Boolean) : [];
      var tags = el('div', 'po-profs'); tags.id = 'poProfs'; var cnt = el('p', 'po-lab'); cnt.id = 'poProfN';
      var pin = input(max > 1 ? 'Первые буквы: прод, вод, бух…' : 'Первые буквы профессии', '', null, 40); pin.id = 'poProfIn'; var pac = el('div', 'po-ac'); pac.id = 'poProfAc';
      var keep = function () {
        answer(q.k, chosen.join(', '));
        /* полка — по сфере первой профессии: человек её не выбирает */
        var sp = chosen.length ? J.sphere(chosen[0]) : '', u = sp && st.comm ? st.comm.u.filter(function (x) { return x.n === sp || (sp === 'Без опыта и подработка' && x.n === 'Разовая работа'); })[0] : null;
        if (u) { st.sub = u; }
      };
      var add = function (n) { if (!n || chosen.length >= max || chosen.some(function (x) { return x.toLowerCase() === n.toLowerCase(); })) { return; } chosen.push(n); pin.value = ''; keep(); paint(); try { pin.focus(); } catch (e) { /* поле скрыто */ } };
      var paint = function () {
        tags.textContent = '';
        chosen.forEach(function (n, i) { var b = el('button', 'po-prof' + (max > 1 && i < (q.main || 0) ? ' main' : ''), n); b.type = 'button'; b.setAttribute('aria-label', 'Убрать: ' + n); b.appendChild(el('i', '', '×')); b.addEventListener('click', function () { chosen.splice(i, 1); keep(); paint(); }); tags.appendChild(b); });
        var full = chosen.length >= max; pin.hidden = full;
        cnt.textContent = max > 1 ? (chosen.length ? 'Выбрано ' + chosen.length + ' из ' + max + (q.main && chosen.length ? ' · первые ' + Math.min(q.main, chosen.length) + ' — основные' : '') : '') : ''; cnt.hidden = !cnt.textContent;
        pac.textContent = ''; if (full) { $('poSend').disabled = false; return; }
        var v = pin.value.trim(), hits = v.length > 1 ? J.find(v, 6, chosen) : (chosen.length ? [] : J.of(st.sub ? st.sub.n : '', 8));
        if (!hits.length && v.length < 2 && !chosen.length) { hits = ['Продавец', 'Водитель легкового автомобиля', 'Бухгалтер', 'Повар', 'Охранник', 'Швея', 'Курьер', 'Администратор']; }
        hits.forEach(function (n) { var b = el('button', 'po-ac-b', n); b.type = 'button'; b.addEventListener('click', function () { add(n); }); pac.appendChild(b); });
        var mine = v.length > 2 && !J.exact(v) ? J.own(v) : ''; if (mine && hits.indexOf(mine) < 0) { var ob = el('button', 'po-ac-b own', 'Добавить: «' + mine + '»'); ob.type = 'button'; ob.addEventListener('click', function () { add(mine); }); pac.appendChild(ob); }
        $('poSend').disabled = !chosen.length;
      };
      pin.addEventListener('input', paint); A.appendChild(tags); A.appendChild(cnt); A.appendChild(pin); A.appendChild(pac);
      foot(false, true, 'Дальше'); paint();
      st.read = function () { var v = pin.value.trim(); if (v && chosen.length < max) { var e = J.exact(v) || (J.find(v, 1, chosen)[0]) || J.own(v); if (e && !chosen.length) { add(e); } } if (!chosen.length) { info('Выберите хотя бы одну профессию'); return false; } keep(); return true; };
      window.setTimeout(function () { try { pin.focus(); } catch (e) { /* поле скрыто */ } }, 60); return;
    }
    if (q.t === 'pick') {
      var list = q.dep ? (q.map[st.ans[q.dep]] || null) : q.o;
      if (!list || !list.length) { typed('Напишите: ' + q.k.toLowerCase()); return; }
      A.className = 'po-opts'; foot(true, false);
      list.forEach(function (o) { A.appendChild(opt(o, cur === o, function () { done(o); })); });
      if (q.other) { A.appendChild(opt('Другое', !!cur && list.indexOf(cur) < 0, function () { A.textContent = ''; A.className = ''; typed('Напишите свой вариант'); }, 'other')); }
      return;
    }
    if (q.t === 'hours' && window.APP_HOURS) {
      A.className = 'po-hours'; foot(true, true, 'Дальше'); var hv = cur && window.APP_HOURS.parse(cur) ? cur : 'Каждый день · 09:00–18:00';
      A.appendChild(window.APP_HOURS.picker(hv, function (v) { hv = v; })); st.read = function () { answer(q.k, hv); return true; };
      return;
    }
    if (q.t === 'year') {
      A.className = 'po-years'; foot(true, false); var y = new Date().getFullYear();
      for (var n = y; n >= 1980; n -= 1) { (function (v) { A.appendChild(opt(String(v), cur === String(v), function () { done(v); })); }(n)); }
      A.appendChild(opt('Старше 1980', cur === 'до 1980', function () { done('до 1980'); }, 'other'));
      return;
    }
    if (q.t === 'color') {
      A.className = 'po-opts'; foot(true, false);
      F.colors.forEach(function (c) { var b = opt(c[0], cur === c[0], function () { done(c[0]); }, 'col'); var d = el('i'); d.style.background = c[1]; b.insertBefore(d, b.firstChild); A.appendChild(b); });
      A.appendChild(opt('Другой', false, function () { A.textContent = ''; A.className = ''; typed('Напишите цвет'); }, 'other'));
      return;
    }
    if (q.t === 'num') {
      var m = /^([\d\s]+)\s*(.*)$/.exec(cur) || [], unit = (m[2] && q.units.indexOf(m[2]) >= 0) ? m[2] : q.units[0];
      var ni = input(q.ph || 'Число', (m[1] || '').replace(/\s/g, ''), 'numeric', 9); ni.addEventListener('input', function () { var v = ni.value.replace(/[^0-9]/g, ''); if (v !== ni.value) { ni.value = v; } }); A.appendChild(ni);
      var us = el('div', 'po-opts tight'); function units() { us.textContent = ''; q.units.forEach(function (u) { us.appendChild(opt(u, unit === u, function () { unit = u; units(); })); }); } units(); if (q.units.length > 1) { A.appendChild(us); }
      foot(true, true, 'Дальше'); st.read = function () { var v = ni.value.replace(/[^0-9]/g, ''); answer(q.k, v ? String(+v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + unit : ''); return true; };
      window.setTimeout(function () { ni.focus(); }, 60); return;
    }
    if (q.t === 'price' && q.range) {
      var num = function (i) { i.addEventListener('input', function () { var v = i.value.replace(/[^0-9]/g, ''); if (v !== i.value) { i.value = v; } }); return i; };
      var two = el('div', 'po-range'), f0 = st.rng === 'to' ? '' : (typeof st.price === 'number' ? String(st.price) : ''), t0 = st.rng === 'to' ? String(st.price) : (st.priceTo ? String(st.priceTo) : '');
      var fi = num(input('от', f0, 'numeric', 12)); fi.id = 'poFrom'; fi.setAttribute('aria-label', 'Зарплата от'); var ti = num(input('до', t0, 'numeric', 12)); ti.id = 'poTo'; ti.setAttribute('aria-label', 'Зарплата до');
      var l1 = el('label', ''); l1.appendChild(el('span', '', 'от')); l1.appendChild(fi); var l2 = el('label', ''); l2.appendChild(el('span', '', 'до')); l2.appendChild(ti); two.appendChild(l1); two.appendChild(l2); A.appendChild(two);
      A.appendChild(el('p', 'po-lab', 'Валюта'));
      var cs2 = el('div', 'po-opts tight'); var curs2 = function () { cs2.textContent = ''; F.currencies.forEach(function (c) { cs2.appendChild(opt(c, st.cur === c, function () { st.cur = c; save('ads.cur', c); curs2(); })); }); }; curs2(); A.appendChild(cs2);
      A.appendChild(opt('По договорённости', st.deal, function () { st.deal = true; st.price = null; st.priceTo = null; st.rng = ''; nextQ(); }, 'other wide'));
      foot(true, true, 'Дальше'); st.unit = q.unit || '';
      st.read = function () {
        var a = fi.value ? +fi.value : null, b = ti.value ? +ti.value : null; st.deal = false;
        if (a !== null && b !== null && b < a) { info('«До» должно быть не меньше, чем «от».', true); return false; }
        if (a !== null && b !== null && b > a) { st.price = a; st.priceTo = b; st.rng = 'both'; } else if (a !== null) { st.price = a; st.priceTo = null; st.rng = 'from'; } else if (b !== null) { st.price = b; st.priceTo = null; st.rng = 'to'; } else { st.price = null; st.priceTo = null; st.rng = ''; }
        return true;
      };
      window.setTimeout(function () { fi.focus(); }, 60); return;
    }
    if (q.t === 'price') {
      var pi = input('Сумма цифрами', typeof st.price === 'number' ? String(st.price) : '', 'numeric', 12); pi.addEventListener('input', function () { var v = pi.value.replace(/[^0-9]/g, ''); if (v !== pi.value) { pi.value = v; } }); A.appendChild(pi);
      A.appendChild(el('p', 'po-lab', 'Валюта'));
      var cs = el('div', 'po-opts tight'); function curs() { cs.textContent = ''; F.currencies.forEach(function (c) { cs.appendChild(opt(c, st.cur === c, function () { st.cur = c; save('ads.cur', c); try { window.localStorage.setItem('biz.cur', c); } catch (e0) { /* закрыто */ } curs(); })); }); } curs(); A.appendChild(cs);
      A.appendChild(opt('Цена договорная', st.deal, function () { st.deal = true; st.price = null; nextQ(); }, 'other wide'));
      foot(true, true, 'Дальше'); st.unit = q.unit || '';
      st.read = function () { var v = pi.value.replace(/[^0-9]/g, ''); st.deal = false; st.price = v ? +v : null; return true; };
      window.setTimeout(function () { pi.focus(); }, 60); return;
    }
    if (q.t === 'money') {
      var mi = input('Сумма цифрами', cur, 'numeric', 9); mi.addEventListener('input', function () { var v = mi.value.replace(/[^0-9]/g, ''); if (v !== mi.value) { mi.value = v; } hint(); }); A.appendChild(mi);
      var note = el('p', 'po-calc'); A.appendChild(note);
      function hint() {
        if (q.k !== 'Стало') { note.textContent = ''; return; }
        var was = +String(st.ans['Было'] || '').replace(/\s/g, ''), now = +mi.value; note.classList.remove('warn');
        if (!was || !mi.value) { note.textContent = 'Обычная цена: ' + (st.ans['Было'] || '—') + ' ' + st.cur; return; }
        if (now >= was) { note.textContent = 'Цена по акции должна быть ниже обычной (' + st.ans['Было'] + ' ' + st.cur + ').'; note.classList.add('warn'); return; }
        var pct = Math.round((was - now) / was * 100);
        note.textContent = '−' + pct + '% · покупатель экономит ' + (was - now) + ' ' + st.cur + (pct > 50 ? '. Скидка больше половины — проверьте, что не уходите в минус.' : (pct >= 5 ? '. Хорошая скидка: заметная, но не в убыток.' : '. Маленькая скидка — её могут не заметить.'));
        if (pct > 50) { note.classList.add('warn'); }
      }
      if (q.k === 'Было') { A.appendChild(el('p', 'po-lab', 'Валюта')); var cs2 = el('div', 'po-opts tight'); (function curs2() { cs2.textContent = ''; F.currencies.slice(0, 6).forEach(function (c) { cs2.appendChild(opt(c, st.cur === c, function () { st.cur = c; save('ads.cur', c); try { window.localStorage.setItem('biz.cur', c); } catch (e0) { /* закрыто */ } curs2(); })); }); }()); A.appendChild(cs2); }
      hint(); foot(false, true, 'Дальше');
      st.read = function () { var v = mi.value.replace(/[^0-9]/g, ''); if (!v || +v <= 0) { info('Напишите сумму цифрами.', true); return false; } if (q.k === 'Стало' && +v >= +String(st.ans['Было'] || '0').replace(/\s/g, '')) { info('Цена по акции должна быть ниже обычной.', true); return false; } answer(q.k, String(+v)); return true; };
      window.setTimeout(function () { mi.focus(); }, 60); return;
    }
    if (q.t === 'point' && window.APP_PLACE) {
      /* страна → регион → город. Быстрый путь: начать писать город — и выбрать готовую точку одним касанием */
      var PL = window.APP_PLACE, pt = (st.pt && st.pt.k === q.k) ? st.pt : (st.pt = { k: q.k, c: '', r: '' });
      var fin = function (c, r, city) { st.pt = null; answer(q.k, PL.point(c, r, city)); nextQ(); };
      var crumb = function (text, back) { var b = el('button', 'pt-crumb', '‹ ' + text); b.type = 'button'; b.addEventListener('click', back); A.appendChild(b); };
      if (!pt.c) {
        var si = typed('Начните писать город или страну'), sg = el('div', 'bz-sug lg-sug'); si.value = ''; A.appendChild(sg);
        var psug = function () { sg.textContent = ''; PL.search(si.value, 6).forEach(function (x) { var b = el('button', '', PL.point(x.country, x.region, x.city)); b.type = 'button'; b.addEventListener('click', function () { fin(x.country, x.region, x.city); }); sg.appendChild(b); }); };
        si.addEventListener('input', psug);
        A.appendChild(el('small', 'lg-src', 'Или выберите страну:')); var cl = el('div', 'po-opts tight pt-list');
        PL.countries().forEach(function (n) { cl.appendChild(opt(n, false, function () { pt.c = n; pt.r = ''; draw(); })); }); A.appendChild(cl);
        if (cur) { A.appendChild(el('small', 'lg-src', 'Сейчас: ' + cur)); }
        /* написал сам: известный город дополняем страной и регионом, незнакомое место берём как есть */
        st.read = function () { var v = si.value.trim().replace(/\s+/g, ' '), f = v && PL.find(v); if (f) { st.pt = null; answer(q.k, PL.point(f.country, f.region, f.city)); } else if (v) { st.pt = null; answer(q.k, v); } return true; };
        return;
      }
      var rs = PL.regions(pt.c);
      if (rs.length && !pt.r) {
        A.className = 'po-opts'; foot(true, false); crumb(pt.c, function () { pt.c = ''; draw(); });
        rs.forEach(function (n) { A.appendChild(opt(n, false, function () { var cs1 = PL.cities(pt.c, n); if (cs1.length === 1) { fin(pt.c, n, cs1[0]); } else { pt.r = n; draw(); } })); });
        return;
      }
      A.className = ''; crumb([pt.c, pt.r].filter(Boolean).join(' › '), function () { if (pt.r) { pt.r = ''; } else { pt.c = ''; } draw(); });
      var cb = el('div', 'po-opts tight pt-list'); PL.cities(pt.c, pt.r).forEach(function (n) { cb.appendChild(opt(n, false, function () { fin(pt.c, pt.r, n); })); }); A.appendChild(cb);
      var ci = input('Другой город или посёлок', '', null, 40); A.appendChild(ci); foot(true, true, 'Дальше');
      st.read = function () { var v = ci.value.trim().replace(/\s+/g, ' '); if (v) { var c0 = pt.c, r0 = pt.r; st.pt = null; answer(q.k, PL.point(c0, r0, v)); } return true; };
      return;
    }
    if (q.t === 'geo' && window.APP_LOGIST) {
      /* город, аэропорт или железнодорожная станция: пишем — приложение подсказывает; свой вариант тоже принимается */
      var gi = typed(q.ph || 'Город и страна'), gs = el('div', 'bz-sug lg-sug'), gseq = 0, LG = window.APP_LOGIST;
      var gdone = function (v) { answer(q.k, v); railKm(); nextQ(); };
      var gsug = function () { var my = (gseq += 1); LG.suggest(q.set, gi.value, 6).then(function (l) { if (my !== gseq || !gs.isConnected) { return; } gs.textContent = ''; l.forEach(function (n) { var b = el('button', '', n); b.type = 'button'; b.addEventListener('click', function () { gdone(n); }); gs.appendChild(b); }); }, function () { if (my === gseq) { gs.textContent = ''; if (q.set === 'rail') { gs.appendChild(el('small', '', 'Справочник станций не загрузился. Напишите название станции сами.')); } } }); };
      gi.addEventListener('input', gsug); A.appendChild(gs); gsug();
      if (q.set === 'rail') { A.appendChild(el('small', 'lg-src', 'Станции и коды — по Тарифному руководству № 4.')); }
      st.read = function () { answer(q.k, gi.value.trim()); railKm(); return true; };
      return;
    }
    if (q.t === 'place') {
      var li2 = typed('Например: Мир 2, 11 микрорайон'), sg = el('div', 'bz-sug');
      function sug() { sg.textContent = ''; var l2 = window.APP_PLACES && li2.value.trim() ? window.APP_PLACES.suggest(li2.value, 6) : []; l2.forEach(function (n) { var b = el('button', '', n); b.type = 'button'; b.addEventListener('click', function () { done(n); }); sg.appendChild(b); }); }
      li2.addEventListener('input', sug); A.appendChild(sg); sug();
      st.read = function () { var v = li2.value.trim(), k = window.APP_PLACES && v ? window.APP_PLACES.find(v) : null; answer(q.k, k && v.length <= k.name.length + 6 ? k.name : v); return true; };
      return;
    }
    typed();
  }
  /* ---------- «Расскажи ДайФу»: голосом или текстом, одной фразой ---------- */
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null, rec = null, hearing = false;
  var MIC_ERR = { 'not-allowed': 'Микрофон закрыт. Разрешите доступ к микрофону в настройках браузера или напишите текстом.', 'service-not-allowed': 'Микрофон закрыт. Разрешите доступ к микрофону или напишите текстом.', 'audio-capture': 'Микрофон не найден. Напишите текстом.', network: 'Для распознавания речи нужен интернет. Напишите текстом.', 'no-speech': 'Ничего не слышно. Нажмите микрофон и скажите ещё раз.', 'language-not-supported': 'Браузер не распознаёт русскую речь. Напишите текстом.' };
  function micStop() { if (rec && hearing) { try { rec.stop(); } catch (e) { /* уже остановлено */ } } }
  function tell(A) {
    head('mic', 'Расскажите, что хотите опубликовать', 'Например: «Продаю Тойоту Камри 2015 года, белая, автомат, 150 тысяч манат». Или: «Сдаю двухкомнатную квартиру надолго, с мебелью».');
    var box = el('div', 'po-tellbox'), ta = el('textarea', 'bz-in'); ta.id = 'poTellText'; ta.rows = 4; ta.maxLength = 500; ta.placeholder = Rec ? 'Нажмите микрофон и говорите, или напишите здесь' : 'Напишите одним сообщением. На телефоне можно нажать микрофон на клавиатуре.'; ta.value = st.voice || '';
    ta.addEventListener('input', function () { $('poSend').disabled = !ta.value.trim(); });
    if (Rec) {
      var mic = el('button', 'po-mic'); mic.type = 'button'; mic.id = 'poMic'; mic.innerHTML = icon('mic'); mic.setAttribute('aria-label', 'Говорить'); var lab = el('span', 'po-mic-l', 'Нажмите и говорите');
      var base = '';
      function mark() { mic.classList.toggle('on', hearing); lab.textContent = hearing ? 'Слушаю… нажмите, чтобы закончить' : 'Нажмите и говорите'; }
      mic.addEventListener('click', function () {
        if (hearing) { micStop(); return; }
        base = ta.value.trim(); rec = new Rec(); rec.lang = 'ru-RU'; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
        rec.onstart = function () { hearing = true; mark(); if (window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(true); } };
        rec.onresult = function (ev) { var all = ''; for (var i = 0; i < ev.results.length; i += 1) { all += ev.results[i][0].transcript + ' '; } ta.value = (base ? base + ' ' : '') + all.replace(/\s+/g, ' ').trim(); $('poSend').disabled = !ta.value.trim(); };
        rec.onerror = function (e) { if (e && MIC_ERR[e.error]) { info(MIC_ERR[e.error], true); } };
        rec.onend = function () { var was = hearing; hearing = false; mark(); if (was && window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(false); } };
        info(''); try { rec.start(); } catch (e) { info('Микрофон не включился. Напишите текстом.', true); }
      });
      var mw = el('div', 'po-micw'); mw.appendChild(mic); mw.appendChild(lab); box.appendChild(mw);
    }
    box.appendChild(ta); A.appendChild(box);
    foot(false, true, 'Готово', !ta.value.trim());
    st.read = function () { micStop(); var v = ta.value.replace(/\s+/g, ' ').trim(); if (!v) { return false; } st.voice = v; heard(); return false; };
    if (!Rec) { window.setTimeout(function () { ta.focus(); }, 60); }
  }
  /* разбор фразы: полка → ответы → первый вопрос, на который нет ответа */
  function heard() {
    var T = window.APP_TELL, v = st.voice; st.text = v.charAt(0).toUpperCase() + v.slice(1);
    var g = T ? T.shelf(v, groups()) : null;
    if (!g) { st.topic = null; go('topic'); info('Не понял, в какой раздел. Выберите его, остальное ДайФу заполнит сам.'); return; }
    st.topic = g.g; st.comm = g.c; st.plain = false; st.promo = false;
    if (!g.u) { st.sub = null; go('sub'); info('Раздел: ' + g.c.n + '. Выберите полку.'); return; }
    st.sub = g.u; st.form = F.pick(g.g.id, g.c.n, g.u.n); useVoice();
  }
  function useVoice() {
    var r = window.APP_TELL.fill(st.voice, st.form, F);
    Object.keys(r.ans).forEach(function (k) { if (!st.ans[k]) { st.ans[k] = r.ans[k]; } });
    if (r.deal) { st.deal = true; st.price = null; } else if (typeof r.price === 'number') { st.price = r.price; st.deal = false; if (r.cur) { st.cur = r.cur; } }
    st.guess = r.guess;
    var first = -1; qs().forEach(function (q, i) { if (first < 0 && !answered(q)) { first = i; } });
    if (first < 0) { go('final'); } else { go('q', first); }
    info(r.n ? 'ДайФу понял: ' + st.comm.n + ' › ' + st.sub.n + '. Заполнено ответов: ' + r.n + ' — проверьте их вверху.' : 'Полка: ' + st.sub.n + '. Ответьте на пару вопросов.');
  }
  function final(A) {
    var ad = !st.plain;
    head('pic', ad ? 'Фото и описание' : 'Фото и подпись', ad ? 'Нужно хотя бы одно фото или видео: без него объявление не публикуется.' : 'Публикацию увидят все в ленте.');
    if (ad) {
      var s = el('div', 'po-review'); s.appendChild(el('strong', '', title()));
      var pr = st.promo ? ((st.ans['Было'] ? '~' + st.ans['Было'] + '~ ' : '') + (st.ans['Стало'] || '') + ' ' + st.cur) : priceText(); if (st.promo && st.ans['Было'] && st.ans['Стало']) { pr = st.ans['Стало'] + ' ' + st.cur + ' вместо ' + st.ans['Было'] + ' · −' + Math.round((st.ans['Было'] - st.ans['Стало']) / st.ans['Было'] * 100) + '%'; } if (pr) { s.appendChild(el('span', 'po-price', pr + (st.unit && !st.deal ? ' ' + st.unit : ''))); }
      var fl = el('div', 'fd-facts'); facts().filter(function (x) { return x[0].charAt(0) !== '_'; }).forEach(function (x) { var r = el('span', 'fd-fact'); r.appendChild(el('i', '', x[0])); r.appendChild(document.createTextNode(' ' + x[1])); fl.appendChild(r); }); s.appendChild(fl);
      var ed = opt('Изменить ответы', false, function () { go('q', 0); }, 'other'); s.appendChild(ed); A.appendChild(s);
    }
    var w = where(), wb = el('button', 'po-where'); wb.type = 'button'; wb.id = 'poWhere'; var wi = el('span', 'po-where-ic'); wi.innerHTML = icon('pin'); wb.appendChild(wi);
    var wt = el('span', 'po-where-t'); wt.appendChild(el('i', '', 'Где')); wt.appendChild(el('strong', '', w.city ? window.APP_PLACE.line(w) : 'Укажите страну и город')); wb.appendChild(wt); wb.appendChild(el('em', '', w.city ? 'Изменить' : 'Указать'));
    wb.addEventListener('click', function () { var wq = -1; qs().forEach(function (x, i) { if (x.t === 'where') { wq = i; } }); if (wq >= 0) { go('q', wq); return; }   /* у работы место — свой обязательный вопрос: страна, регион, город */
      st.pd = { country: w.country, region: w.region, city: w.city }; st.pp = 'c'; go('place'); }); A.appendChild(wb);
    /* Фото и видео: до 9 фото и один ролик. Первое фото — обложка; если есть ролик, обложкой становится кадр из него. */
    var media = el('div', 'po-media'); media.id = 'poMedia';
    function mtile(src, label, onX) { var t = el('div', 'po-mt'); var im = el('img'); im.src = src; im.alt = ''; t.appendChild(im); if (label) { t.appendChild(el('b', '', label)); } var x = el('button', 'po-mx', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать'); x.addEventListener('click', onX); t.appendChild(x); media.appendChild(t); }
    if (st.video) { mtile(st.vf.preview, '▶ Видео · ' + st.vdur + ' с', function () { URL.revokeObjectURL(st.vf.preview); st.video = null; st.vf = null; st.vdur = 0; draw(); }); }
    st.pics.forEach(function (x, k) { mtile(x.preview, x.illus ? 'Иллюстрация' : (k === 0 && !st.video ? 'Обложка' : ''), function () { URL.revokeObjectURL(x.preview); st.pics.splice(k, 1); draw(); }); });
    var ph = el('button', 'po-photo' + (st.pics.length || st.video ? ' more' : '')); ph.type = 'button'; ph.id = 'poPhoto';
    var inn = el('span'); inn.appendChild(el('i', '', '+')); inn.appendChild(document.createTextNode(st.pics.length || st.video ? 'Ещё' : (ad ? 'Добавить фото или видео' : 'Выбрать фото или видео'))); ph.appendChild(inn);
    ph.hidden = st.pics.length >= 9 && !!st.video;
    ph.addEventListener('click', function () { $('poFile').click(); }); media.appendChild(ph); A.appendChild(media);
    A.appendChild(el('p', 'po-hint', 'Фото: ' + st.pics.length + ' из 9 · видео: ' + (st.video ? '1' : '0') + ' из 1. Можно выбрать сразу несколько. Первое фото станет обложкой.'));
    var short = ad && !!st.video, ta = el('textarea', 'bz-in'); ta.id = 'poText'; ta.maxLength = 500; ta.rows = short ? 2 : 3;
    ta.placeholder = short ? 'Одна строка от себя, до ' + SHORT + ' знаков: торг, срочно, с гарантией' : (ad ? 'Описание от себя: что важно знать' : 'Подпись: что на фото или в ролике'); ta.value = st.text; ta.setAttribute('aria-label', 'Описание'); A.appendChild(ta);
    var cnt = el('p', 'po-count'); cnt.id = 'poCount'; A.appendChild(cnt);
    var count = function () {
      var n = ta.value.length, bad = ad ? banned(ta.value) : '';
      cnt.textContent = bad || (short ? n + ' из ' + SHORT + (n > SHORT ? '. Сократите: подпись стоит поверх видео.' : '') : (ad ? 'Без номера телефона и ссылок: вам напишут в приложении.' : ''));
      cnt.classList.toggle('warn', !!bad || (short && n > SHORT)); cnt.hidden = !cnt.textContent;
    };
    ta.addEventListener('input', function () { st.text = ta.value; count(); }); count();
    if (st.who && !fits(st.who)) { st.who = (st.from.filter(function (f) { return !f.id || fits(f.id); })[0] || st.from[0]).id; }
    var canFrom = st.from.filter(function (f) { return !f.id || fits(f.id); }), offFrom = st.from.filter(function (f) { return f.id && !fits(f.id); });
    if (canFrom.length > 1) { A.appendChild(el('p', 'po-lab', 'От кого?')); var w = el('div', 'po-opts tight'); w.id = 'poWho'; canFrom.forEach(function (f) { w.appendChild(opt(f.name, st.who === f.id, function () { st.who = f.id; draw(); })); }); A.appendChild(w); }
    if (offFrom.length) { var on = el('p', 'po-fromoff'); on.id = 'poFromOff'; on.textContent = (offFrom.length === 1 ? 'Страница «' + offFrom[0].name + '» не стоит' : 'Ваши страницы не стоят') + ' на этой полке, поэтому от её имени сюда не публикуют. Её полки — на первом шаге, вверху.'; A.appendChild(on); }
    /* похоже, объявление про другое: честно говорим до публикации и предлагаем перенести одним касанием */
    if (ad && !st.promo && st.topic && st.keepHere !== shelfKey()) {
      var gsrc = title() !== st.sub.n ? title() : String(st.text || '').split(/\s+/).slice(0, 6).join(' '), gl = guessList(gsrc, 6), gg = gl.sure ? gl[0] : null, here = shelfKey();
      if (gg && gg.g.id !== st.topic.id && !gl.some(function (x) { return x.u && x.g.id + ':' + x.c.n + ' › ' + x.u.n === here; })) {
        var wb = el('div', 'po-wrong'); wb.id = 'poWrong';
        wb.appendChild(el('b', '', 'Похоже, это объявление для раздела «' + gg.g.n + '»')); wb.appendChild(el('span', '', 'На полке «' + st.sub.n + '» его увидят люди, которые ищут другое.'));
        var mv = el('button', 'po-wrong-go', 'Перенести: ' + gg.c.n + (gg.u ? ' › ' + gg.u.n : '')); mv.type = 'button'; mv.id = 'poWrongGo'; mv.addEventListener('click', function () { var keepText = st.text; jump(gg); st.text = keepText; });
        var stay = el('button', 'po-wrong-stay', 'Оставить здесь'); stay.type = 'button'; stay.id = 'poWrongStay'; stay.addEventListener('click', function () { st.keepHere = shelfKey(); draw(); });
        var wr = el('div', 'po-wrong-r'); wr.appendChild(mv); wr.appendChild(stay); wb.appendChild(wr); A.appendChild(wb);
      }
    }
    /* объявление от страницы дела, у которой есть логотип: одним касанием — ставить его на фото и видео или нет */
    var LGO = window.APP_LOGO; if (LGO && st.who) { if (LGO.cached(st.who)) { var lt = LGO.toggle(st.who); lt.id = 'poLogo'; A.appendChild(lt); } else if (LGO.cached(st.who) === undefined) { var who0 = st.who, st0 = st; LGO.get(who0).then(function (u) { if (u && st === st0 && st.who === who0 && st.ph === 'final') { draw(); } }); } }
    /* нет своего фото — можно поставить картинку раздела; на ней всегда пометка «Иллюстрация», чтобы покупатель не принял её за снимок товара */
    var ill = ad && !st.pics.length && !st.video ? illusUrl() : '';
    if (ill) {
      var ib = el('button', 'po-illus'); ib.type = 'button'; ib.id = 'poIllus'; var ii = el('img'); ii.src = ill; ii.alt = ''; ib.appendChild(ii);
      var it = el('span'); it.appendChild(el('strong', '', 'Нет своего фото? Поставить картинку раздела')); it.appendChild(el('i', '', 'На ней будет пометка «Иллюстрация»: видно, что это не снимок вашего товара. С настоящим фото откликаются чаще.')); ib.appendChild(it);
      ib.addEventListener('click', function () { ib.disabled = true; addIllus(ill).then(function (err) { if (err) { info(err, true); ib.disabled = false; } else { info(''); draw(); } }); });
      A.insertBefore(ib, media.nextSibling);
    }
    var need = !st.pics.length && !st.video;
    foot(false, true, sending ? (st.video ? 'Загружаю видео…' : (st.pics.length > 1 ? 'Загружаю фото…' : 'Публикую…')) : (need ? (ad ? 'Сначала добавьте фото' : 'Сначала выберите фото или видео') : 'Опубликовать'), need || sending);
  }
  /* Место объявления: выбранное человеком, иначе город его страницы или дела. */
  function where() {
    if (st.place && st.place.city) { return st.place; }
    var shop = st.who ? window.APP_BIZ.work().filter(function (x) { return x.id === st.who; })[0] : null, city = shop ? shop.city : ((load('me.profile', {}) || {}).city || '');
    return window.APP_PLACE.find(city) || { country: city ? window.APP_REGION.name() : '', region: '', city: city };
  }
  function place(A) {
    var P = window.APP_PLACE, d = st.pd; A.className = 'po-opts'; st.read = null; foot(false, false);
    function step(pp) { st.pp = pp; info(''); draw(); $('poBody').scrollTop = 0; }
    function done() { st.place = { country: d.country, region: d.region || '', city: d.city }; save('ads.place', st.place); go('final'); }
    function typed(ph, fn) { A.textContent = ''; A.className = ''; var i = input(ph, '', null, 40); A.appendChild(i); foot(false, true, 'Дальше'); st.read = function () { var v = i.value.trim().replace(/\s+/g, ' '); if (v) { fn(v); } }; window.setTimeout(function () { i.focus(); }, 60); }
    if (st.pp === 'c') {
      head('pin', 'В какой стране?', 'Объявление найдут те, кто ищет в этом месте.');
      P.countries().forEach(function (n) { A.appendChild(opt(n, d.country === n, function () { d.country = n; d.region = ''; d.city = ''; step(P.regions(n).length ? 'r' : 't'); })); });
      A.appendChild(opt('Другая страна', false, function () { typed('Напишите страну', function (v) { d.country = v; d.region = ''; d.city = ''; step('t'); }); }, 'other')); return;
    }
    if (st.pp === 'r') {
      head('pin', d.country + ': какой регион?', '');
      P.regions(d.country).forEach(function (n) { A.appendChild(opt(n, d.region === n, function () { d.region = n; d.city = ''; var cs = P.cities(d.country, n); if (cs.length === 1) { d.city = cs[0]; done(); } else { step('t'); } })); }); return;
    }
    var cs = P.cities(d.country, d.region); head('pin', 'Какой город или посёлок?', [d.country, d.region].filter(Boolean).join(' › '));
    function own() { typed('Напишите город или посёлок', function (v) { d.city = v; done(); }); }
    if (!cs.length) { own(); return; }
    cs.forEach(function (n) { A.appendChild(opt(n, d.city === n, function () { d.city = n; done(); })); });
    A.appendChild(opt('Другой город или посёлок', false, own, 'other'));
  }
  /* Акция: что, обычная цена, цена по акции, срок, сколько купонов, скидка тому, кто позовёт друга. */
  var PROMO = { head: function (a) { return a['Что'] || 'Акция'; }, q: [
    { k: 'Что', q: 'Что по акции?', t: 'text', i: 'tag', ph: 'Например: мужская стрижка, плов на двоих, шиномонтаж' },
    { k: 'Было', q: 'Обычная цена?', t: 'money', i: 'tag', hint: 'Честная цена, по которой вы продаёте обычно. Её покажем зачёркнутой.' },
    { k: 'Стало', q: 'Цена по акции?', t: 'money', i: 'tag', hint: 'Покупатель получит её по купону. Совет: скидка плюс комиссия приложения 3% — не больше трети вашей наценки.' },
    { k: 'Срок', q: 'Сколько дней идёт акция?', t: 'pick', i: 'cal', o: ['1 день', '3 дня', '7 дней', '14 дней', '30 дней'] },
    { k: 'Купонов', q: 'Сколько купонов выдать?', t: 'pick', i: 'check', o: ['20', '50', '100', '200', '500'], hint: 'Покупатели увидят, сколько осталось. Когда купоны кончатся, акция закроется сама.' },
    { k: 'За друга', q: 'Скидка тому, кто приведёт друга?', t: 'pick', i: 'user', o: ['Без скидки', '5%', '10%', '15%'], hint: 'Если друг придёт по ссылке и купит, тот, кто позвал, получит эту скидку на следующую покупку.' }] };
  /* у железнодорожного маршрута считаем расстояние по справочнику станций, если обе станции выбраны из него */
  function railKm() {
    var LG = window.APP_LOGIST, a = st.ans['Откуда'], b = st.ans['Куда'], mine = st; delete st.ans['Расстояние'];
    if (!LG || !a || !b || !LG.code(a) || !LG.code(b)) { return; }
    LG.km(a, b).then(function (km) { if (st === mine && st.ans['Откуда'] === a && st.ans['Куда'] === b && km) { st.ans['Расстояние'] = '≈ ' + String(km).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' км'; } }, function () { /* без расстояния */ });
  }
  function facts() {
    if (st.promo) { return [['_promo', '1'], ['_old', String(st.ans['Было'] || '')], ['Срок', st.ans['Срок'] || ''], ['Купонов', st.ans['Купонов'] || '']].filter(function (x) { return x[1]; }); } var out = []; qs().forEach(function (q) { if (q.t === 'price') { if (st.deal) { out.push(['Цена', 'Договорная']); } return; } if (q.parts) { q.parts.forEach(function (x) { if (st.ans[x.k]) { out.push([x.k, st.ans[x.k]]); } }); return; } if (st.ans[q.k]) { out.push([q.k, st.ans[q.k]]); if (q.k === 'Куда' && st.ans['Расстояние']) { out.push(['Расстояние', st.ans['Расстояние']]); } } }); if (st.unit && typeof st.price === 'number') { out.push(['_unit', st.unit]); } if (typeof st.price === 'number' && st.rng) { out.push(['_rng', st.rng]); if (st.rng === 'both') { out.push(['_to', String(st.priceTo)]); } } return out; }
  function title() { var t = ''; try { t = st.form.head(st.ans, st.sub.n) || ''; } catch (e) { t = ''; } t = String(t).replace(/^[\s,·:]+|[\s,·:]+$/g, ''); return (t || st.sub.n).slice(0, 120); }

  /* Ролик: до 60 секунд и до 50 МБ. Из него берётся кадр — он станет обложкой и покажется, пока ролик грузится. */
  function pickVideo(f) {
    var ext = /webm/.test(f.type) ? 'webm' : (/quicktime/.test(f.type) ? 'mov' : (/mp4/.test(f.type) ? 'mp4' : ''));
    if (!ext) { info('Такое видео не подходит: нужен обычный файл MP4.', true); return; }
    if (f.size > 50 * 1048576) { info('Видео больше 50 МБ. Обрежьте его или снимите короче.', true); return; }
    info('Готовлю видео…');
    var url = URL.createObjectURL(f), v = document.createElement('video'), done = false, mine = st;
    function fail(t) { if (done) { return; } done = true; URL.revokeObjectURL(url); if (st === mine) { info(t, true); } }
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadedmetadata = function () { var onStage = !!(window.APP_STAGE && st.topic && st.sub && st.comm && window.APP_STAGE.is({ topic: st.topic.id, sub: st.comm.n + ' › ' + st.sub.n })); if (onStage && v.duration && isFinite(v.duration) && v.duration > 40.500) { fail('На Сцене ролик — до 40 секунд. Обрежьте его в галерее телефона и выберите снова.'); return; } if (v.duration && isFinite(v.duration) && v.duration > 60.500) { fail('Ролик длиннее 60 секунд. Обрежьте его в галерее телефона и выберите снова.'); } };
    v.onloadeddata = function () { if (done) { return; } try { v.currentTime = Math.min(0.500, (v.duration || 1) / 2); } catch (e) { fail('Это видео не открылось. Попробуйте другое.'); } };
    v.onseeked = function () {
      if (done || !v.videoWidth) { return; }
      var k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(v.videoWidth * k)); c.height = Math.max(1, Math.round(v.videoHeight * k));
      try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch (e) { fail('Это видео не открылось. Попробуйте другое.'); return; }
      c.toBlob(function (b) {
        if (done) { return; } if (!b || b.size > 1000000) { fail('Не получилось взять кадр из видео. Попробуйте другое.'); return; }
        done = true; URL.revokeObjectURL(url); if (st !== mine) { return; }
        if (st.vf) { URL.revokeObjectURL(st.vf.preview); } st.vf = { blob: b, w: c.width, h: c.height, preview: URL.createObjectURL(b) }; st.video = f; st.vext = ext; st.vmime = f.type; st.vdur = Math.max(1, Math.min(60, Math.round(v.duration || 1)));
        info(''); if (st.ph === 'final') { draw(); }
      }, 'image/jpeg', 0.780);
    };
    v.onerror = function () { fail('Это видео не открылось. Попробуйте другое.'); };
    window.setTimeout(function () { fail('Телефон не смог открыть это видео. Попробуйте другое.'); }, 9000);
    v.src = url;
  }
  /* Одно фото: уменьшаем до 1600 по длинной стороне и держим в пределах 1 МБ — на весь экран оно остаётся резким. */
  /* картинка раздела для объявления без своего фото: рисунок подраздела, а если его ещё нет — рисунок раздела */
  function illusUrl() {
    if (!st.topic || !window.APP_COMM || !window.APP_COMM.groups) { return ''; }
    var g = window.APP_COMM.groups().filter(function (x) { return x.id === st.topic.id; })[0]; if (!g) { return ''; }
    var ci = -1, k = -1; g.s.forEach(function (c, i) { if (st.comm && c.n === st.comm.n) { ci = i; (c.u || []).forEach(function (u, j) { var n = typeof u === 'string' ? u.split('|')[0] : u.n; if (st.sub && n === st.sub.n) { k = j; } }); } });
    var have = ci >= 0 ? ((window.APP_SUBPICS || {})[g.id + '-' + (ci + 1)] || []) : [];
    return k >= 0 && have.indexOf(k + 1) >= 0 ? 'img/sub/' + g.id + '-' + (ci + 1) + '-' + (k + 1) + '.webp' : 'img/tiles/' + g.id + '-1.webp';
  }
  function addIllus(url) {
    return new Promise(function (done) {
      var img = new Image(), mine = st;
      img.onload = function () { var c = document.createElement('canvas'); c.width = 800; c.height = 800; var x = c.getContext('2d'), s = Math.min(img.width, img.height); x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 800, 800);
        c.toBlob(function (b) { if (!b) { done('Картинка не открылась. Добавьте своё фото.'); return; } if (st === mine && !st.pics.length) { st.pics.push({ blob: b, w: 800, h: 800, preview: URL.createObjectURL(b), illus: true }); } done(''); }, 'image/jpeg', 0.860); };
      img.onerror = function () { done('Картинка не открылась. Добавьте своё фото.'); };
      img.src = url;
    });
  }
  function addPhoto(f) {
    return new Promise(function (done) {
      var url = URL.createObjectURL(f), img = new Image(), mine = st;
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'), q = [0.820, 0.720, 0.620, 0.500, 0.400], i = 0;
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        (function next() { c.toBlob(function (b) { if (b && b.size > 1000000 && i < q.length - 1) { i += 1; next(); return; } if (!b || b.size > 1000000) { done('Одно фото слишком тяжёлое, оно пропущено.'); return; }
          if (st === mine) { st.pics = st.pics.filter(function (x) { if (x.illus) { URL.revokeObjectURL(x.preview); } return !x.illus; }); }
          if (st === mine && st.pics.length < 9) { st.pics.push({ blob: b, w: c.width, h: c.height, preview: URL.createObjectURL(b) }); } done(''); }, 'image/jpeg', q[i]); }());
      };
      img.onerror = function () { URL.revokeObjectURL(url); done('Одно фото не открылось, оно пропущено.'); };
      img.src = url;
    });
  }
  $('poFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || []); this.value = ''; if (!files.length || !st) { return; }
    var vids = files.filter(function (f) { return /^video\//.test(f.type); }), pics = files.filter(function (f) { return /^image\//.test(f.type); }), note = '';
    if (!vids.length && !pics.length) { info('Можно выбрать фото или видео.', true); return; }
    var room = 9 - st.pics.length; if (pics.length > room) { note = 'В объявлении может быть до 9 фото. Лишние не добавлены.'; pics = pics.slice(0, Math.max(0, room)); }
    if (vids.length > 1 || (vids.length && st.video)) { note = note || 'В объявлении может быть одно видео: взято ' + (st.video ? 'новое вместо прежнего' : 'первое') + '.'; }
    if (pics.length) { info('Готовлю фото…'); }
    pics.reduce(function (chain, f) { return chain.then(function () { return addPhoto(f).then(function (err) { if (err) { note = note || err; } }); }); }, Promise.resolve()).then(function () {
      if (!st) { return; } info(note, !!note); if (st.ph === 'final') { draw(); }
      if (vids.length) { pickVideo(vids[0]); }
    });
  });
  $('poSkip').addEventListener('click', function () { if (st.ph !== 'q') { return; } var q = qs()[st.qi]; if (q.t === 'price') { st.price = null; st.deal = false; } else { answer(q.k, ''); } nextQ(); });
  $('poSend').addEventListener('click', function () {
    if (!st || sending) { return; }
    if (st.ph === 'place' || st.ph === 'tell') { if (st.read) { st.read(); } return; }
    if (st.ph === 'q') { if (st.read && st.read()) { nextQ(); } return; }
    if (st.ph !== 'final') { return; }
    var ad = !st.plain; if (!st.pics.length && !st.video) { return; }
    if (ad) { var why0 = ruleFail(); if (why0) { info(why0, true); return; } }
    sending = true; draw(); info('');
    var LG1 = window.APP_LOGO, mark = !!(LG1 && st.who && LG1.cached(st.who) && LG1.markOn(st.who)), mine1 = st;
    var pre = !mark ? Promise.resolve() : Promise.all(st.pics.filter(function (x) { return !x.illus && !x.lgo; }).map(function (x) { return LG1.stamp(x.blob, st.who).then(function (b) { x.blob = b; x.lgo = true; }); }).concat(st.video && st.vf && !st.vf.lgo ? [LG1.stamp(st.vf.blob, st.who).then(function (b) { st.vf.blob = b; st.vf.lgo = true; })] : []));
    pre.then(function () { if (st === mine1) { sendNow(ad, mark); } }, function () { if (st === mine1) { sendNow(ad, false); } });
    function sendNow(ad, mark) {
    var hex = ''; for (var i = 0; i < 32; i += 1) { hex += Math.floor(Math.random() * 16).toString(16); }
    var w = where();
    function rnd() { var h = ''; for (var k = 0; k < 32; k += 1) { h += Math.floor(Math.random() * 16).toString(16); } return h; }
    /* обложка: кадр ролика, если он есть, иначе первое фото; остальные фото идут следом */
    var cov = st.video ? st.vf : st.pics[0], rest = st.video ? st.pics : st.pics.slice(1);
    var d = { file: cov ? hex + '_' + cov.w + 'x' + cov.h + '.jpg' : '', blob: cov ? cov.blob : null, topic: st.topic.id, body: st.text.trim(), shop: st.who || null, city: w.city };
    d.more = rest.map(function (x) { return { file: rnd() + '_' + x.w + 'x' + x.h + '.jpg', blob: x.blob }; });
    if (st.video) { d.video = st.video; d.vext = st.vext; d.vmime = st.vmime; d.vdur = st.vdur; }
    if (ad) { d.sub = st.comm.n + ' › ' + st.sub.n; d.title = title(); d.facts = facts(); if (w.country) { d.facts.push(['_country', w.country]); } if (w.region) { d.facts.push(['_region', w.region]); } if (!st.video && st.pics[0] && st.pics[0].illus) { d.facts.push(['_illus', '1']); } if (mark && st.video) { d.facts.push(['_logo', '1']); } d.cur = typeof st.price === 'number' ? st.cur : ''; if (typeof st.price === 'number') { d.price = st.price; } }
    var keep = { topic: st.topic.id, comm: ad ? st.comm.n : '', sub: ad ? st.sub.n : '' };
    if (st.promo) {
      var was = +st.ans['Было'], now = +st.ans['Стало'], days = parseInt(st.ans['Срок'], 10) || 7, max = parseInt(st.ans['Купонов'], 10) || 100, fr = parseInt(st.ans['За друга'], 10) || 0;
      d.sub = 'Акция'; d.price = now; d.cur = st.cur; d.shop = st.who;
      var made = null;
      SRV.createPost(d).then(function (id) { made = id; return SRV.createPromo(id, { old: was, now: now, cur: st.cur, days: days, max: max, friend: fr }); }).then(function () {
        sending = false; shut(true); window.APP_FEED.fresh('promo'); toast('Акция опубликована во вкладке «Акции». Покупатели берут купоны, а вы гасите их по коду.');
      }).catch(function (e) {
        sending = false; if (made) { SRV.removePost({ id: made, photo: d.blob ? d.file : '' }).catch(function () { /* уберёт оператор */ }); }
        draw(); info(e && e.noFn ? 'Акции включатся после обновления базы.' : (e && /акции|Акция|Купон/.test(e.message) ? e.message : 'Не получилось: нет связи. Ответы сохранены, попробуйте ещё раз.'), true);
      });
      return;
    }
    SRV.createPost(d).then(function () {
      sending = false; shut(true);
      window.APP_FEED.fresh();
      window.APP_COMM.mode(false);
      if (ad && window.APP_COMM.shelf(keep.topic, keep.comm, keep.sub)) { toast('Объявление стоит на полке «' + keep.sub + '» и в ленте.'); } else { toast('Опубликовано.'); }
    }).catch(function (e) {
      sending = false; draw(); var why = String((e && e.message) || '') + ' ' + String((e && e.code) || '');
      if (/Номер телефона|Ссылки и адреса|до 80 знаков/.test(why)) { info(String(e.message).replace(/^.*?(Номер телефона|Ссылки и адреса|У объявления)/, '$1'), true); return; }
      if (/уже стоит на полке|не стоит на этой полке|её раздел каталога/.test(why)) { info(String(e.message), true); return; }   /* порядок на полках (файл 85) */
      if (e && e.noPics) { info('Несколько фото включатся после обновления базы: файл 39. Пока оставьте одно фото.', true); return; }
      if (e && e.noVideo) { info('Видео включится после обновления базы: файл 38. Пока можно выложить фото.', true); return; }
      if (/5 роликов/.test(why)) { info('Сегодня вы уже выложили 5 роликов. Продолжите завтра.', true); return; }
      info(/posts_limit|P0001/.test(why) ? 'Сегодня вы уже опубликовали 20 раз. Продолжите завтра.' : (/PGRST204|42703|column|schema cache/i.test(why) ? 'Объявления включатся после обновления базы. Пока можно выложить простую публикацию с фото.' : (/row-level|42501|23514/.test(why) ? 'Сервер не принял объявление. Проверьте, что ваша страница заполнена.' : 'Нет связи с сервером. Ответы на месте: нажмите «Опубликовать» ещё раз.')), true);
    });
    }
  });
  $('poBack').addEventListener('click', function () {
    if (!st) { shut(); return; }
    if (st.ph === 'tell') { micStop(); go('topic'); return; }
    if (st.ph === 'place') { if (st.pp === 't' && st.pd.country) { st.pp = window.APP_PLACE.regions(st.pd.country).length ? 'r' : 'c'; info(''); draw(); } else if (st.pp === 'r') { st.pp = 'c'; info(''); draw(); } else { go('final'); } return; }
    if (st.ph === 'final') { if (st.plain) { go(st.topic.id === 'life' ? 'topic' : 'comm'); } else { go('q', qs().length - 1); } return; }
    if (st.ph === 'q') { if (st.qi > 0) { go('q', st.qi - 1); } else if (st.pre) { shut(); } else if (st.promo) { st.promo = false; reopen(); } else if (st.topic && st.topic.id === 'jobs' && qs()[0] && qs()[0].t === 'profs') { st.sub = null; go('comm'); } else { go('sub'); } return; }
    if (st.ph === 'sub') { if (st.pre) { shut(); } else { go('comm'); } return; }
    if (st.ph === 'comm') { go('topic'); return; }
    shut();
  });
  /* назад с первого вопроса акции — снова к выбору раздела, с полным списком «от кого» */
  function reopen() { var u = under; open(); under = u; }
  var under = false;
  function shut(keep) { micStop(); $('post').hidden = true; st = null; if (under && !keep) { $('comm').hidden = false; } under = false; }
  function open(pre) {
    var hasPage = !!(window.APP_ME && window.APP_ME.ready && window.APP_ME.ready()), shops = window.APP_BIZ ? window.APP_BIZ.work() : [];
    if (!hasPage && !shops.length) { toast('Сначала заполните свою страницу: имя и @имя. Так люди увидят, кто автор.'); $('comm').hidden = true; window.APP_ME.edit(); return; }
    var from = []; if (hasPage) { from.push({ id: '', name: 'От себя' }); } shops.forEach(function (x) { from.push({ id: x.id, name: x.name }); });
    st = { ph: 'topic', qi: 0, topic: null, comm: null, sub: null, form: null, plain: false, ans: {}, price: null, deal: false, cur: load('ads.cur', 'TMT'), unit: '', place: load('ads.place', null), pp: 'c', pd: {}, pics: [], vf: null, video: null, vdur: 0, text: '', who: from[0].id, from: from, pre: false, read: null }; sending = false;
    if (pre && pre.topic) {
      var g = groups().filter(function (x) { return x.id === pre.topic; })[0], c = g ? g.s.filter(function (x) { return x.n === pre.comm; })[0] : null, u = c ? c.u.filter(function (x) { return x.n === pre.sub; })[0] : null;
      if (c) { st.topic = g; st.comm = c; st.pre = true; if (u) { st.sub = u; st.form = F.pick(g.id, c.n, u.n); st.ph = 'q'; } else { st.ph = 'sub'; } }
    }
    info(''); draw(); under = !$('comm').hidden; if (under) { $('comm').hidden = true; } $('post').hidden = false; $('poBody').scrollTop = 0;
    /* фраза из разговора со ДайФу: «продам кроссовки 42 размер, 300 манат» — ответы заполняются сами */
    if (pre && pre.voice) { st.voice = String(pre.voice).replace(/^\s*((дай\s?фу|дайву|тайфу)[\s,!.]+)/i, '').trim(); st.text = st.voice.charAt(0).toUpperCase() + st.voice.slice(1); if (st.sub) { useVoice(); } else if (!st.comm) { heard(); } }
  }
  window.APP_ADS = { open: open };
}());
