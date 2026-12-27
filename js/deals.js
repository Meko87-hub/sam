/* Раздел «Дела»: новый запрос, список своих запросов, предложения, условия, оценка.
   Запросы уходят на сервер, а на устройстве хранится их копия: список открывается сразу и без связи.
   Адрес со словом ?demo включает показ с ненастоящими мастерами, сервер при этом не трогается. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'deals.requests';
  var WHEN = ['Сегодня', 'Завтра', 'Не срочно'];
  var MAX_PHOTOS = 3;
  /* По словам в описании сами определяем, какой специалист нужен и когда: меньше нажатий. */
  var CAT = window.APP_CATALOG;
  var POPULAR = ['Сантехник', 'Электрик', 'Мастер на час', 'Уборка', 'Парикмахер'];
  function norm(text) { return String(text || '').toLowerCase().replace(/ё/g, 'е'); }
  function guess(text) {
    var t = norm(text), top = CAT.find(text, 1)[0], out = { cat: top ? top.item.name : '', when: '' };
    if (/(не срочно|несрочно|на неделе|когда удобно|в любое время|послезавтра)/.test(t)) { out.when = 'Не срочно'; }
    else if (/(завтра)/.test(t)) { out.when = 'Завтра'; }
    else if (/(сегодня|срочно|сейчас|прямо сейчас|как можно скорее)/.test(t)) { out.when = 'Сегодня'; }
    return out;
  }
  /* Что показать кнопками: подходящие по тексту профессии, затем частые, в конце «Другое». */
  function catChoices() {
    var out = [];
    function add(n) { if (n && out.indexOf(n) < 0 && out.length < 5) { out.push(n); } }
    if (draft && draft.cat && draft.cat !== 'Другое') { add(draft.cat); }
    CAT.find($('rText').value, 3).forEach(function (r) { add(r.item.name); });
    POPULAR.forEach(add);
    out.push('Другое');
    return out;
  }
  var deals = $('deals'), req = $('request');
  var draft = null, rec = null, dictating = false;
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var TRASH = 'deals.trash';

  function load() { try { return JSON.parse(window.localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function save(list) {
    try { window.localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }
  function when(iso) {
    var d = new Date(iso), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' в ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- список своих запросов ---------- */
  var STATUS = { new: ['Ищем мастеров', ''], offers: ['Есть предложения', 's-offers'], chosen: ['Мастер выбран', 's-chosen'], done: ['Ждёт оценки', 's-chosen'], rated: ['Завершён', 's-rated'] };
  function plural(n, one, few, many) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? one : (a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many)); }
  /* update меняет только копию на устройстве; change ещё и сообщает серверу. */
  function update(id, patch) {
    var list = load(), out = null;
    list.forEach(function (r) { if (r.id === id) { for (var k in patch) { r[k] = patch[k]; } out = r; } });
    save(list);
    return out;
  }
  function find(id) { var out = null; load().forEach(function (r) { if (r.id === id) { out = r; } }); return out; }

  /* ---------- сервер ---------- */
  function live(r) { return ONLINE && r && r.srv; }
  var uploading = {};
  /* Запрос, которого ещё нет на сервере, отправляем один раз, даже если спросили дважды подряд. */
  function upload(r) {
    if (r.sid) { return Promise.resolve(r); }
    if (!uploading[r.id]) {
      uploading[r.id] = SRV.createRequest({ cat: r.cat, text: r.text.slice(0, 600), when: r.when, place: r.place, geo: r.geo, region: REG.id() })
        .then(function (row) { delete uploading[r.id]; var saved = update(r.id, { sid: row.id }) || r; sendPhotos(saved); return saved; }, function (e) { delete uploading[r.id]; throw e; });
    }
    return uploading[r.id];
  }
  /* Фото уходят после самого запроса и не задерживают его: предложения можно получать и без них. */
  var photoBusy = {};
  function sendPhotos(r) {
    if (!r || !r.sid || r.photosSent || !r.photos || !r.photos.length || photoBusy[r.id] || !SRV.uploadPhoto) { return; }
    photoBusy[r.id] = true;
    Promise.all(r.photos.map(function (data, i) { return SRV.uploadPhoto(r.sid, i + 1, data); }))
      .then(function (paths) { return SRV.update(r.sid, { photos: paths }); })
      .then(function () { update(r.id, { photosSent: true }); })
      .catch(function () { /* попробуем при следующей сверке */ })
      .then(function () { delete photoBusy[r.id]; });
  }
  function serverPatch(patch) {
    var p = {}, any = false;
    if ('status' in patch) { p.status = patch.status; any = true; }
    if ('chosen' in patch) { p.chosen_offer = patch.chosen ? (patch.chosen.sid || null) : null; any = true; }
    if ('stars' in patch) { p.stars = patch.stars; any = true; }
    if ('tags' in patch) { p.tags = patch.tags; any = true; }
    if ('phone' in patch) { p.phone = patch.phone; any = true; }
    return any ? p : null;
  }
  /* Если связи нет, изменение не теряется: оно ждёт в поле unsent и уходит при следующей сверке. */
  function sendUnsent(r) {
    if (!r.sid || !r.unsent) { return Promise.resolve(); }
    var sent = JSON.stringify(r.unsent);
    function done() { var now = find(r.id); if (now && JSON.stringify(now.unsent) === sent) { update(r.id, { unsent: null }); } }
    return SRV.update(r.sid, r.unsent).then(done, function (e) {
      /* сервер ещё не знает про поле «телефон»: остальное всё равно должно дойти */
      if (!('phone' in r.unsent) || !/phone|42703|42501|PGRST204/.test(String(e.code) + ' ' + e.message)) { throw e; }
      var rest = {}; for (var k in r.unsent) { if (k !== 'phone') { rest[k] = r.unsent[k]; } }
      return SRV.update(r.sid, rest).then(done);
    });
  }
  function change(id, patch) {
    var r = update(id, patch), p = serverPatch(patch);
    if (!live(r) || !p) { return r; }
    var u = r.unsent || {}; for (var k in p) { u[k] = p[k]; }
    r = update(id, { unsent: u });
    if (r.sid) { sendUnsent(r).catch(function () { /* уйдёт при следующей сверке */ }); }
    return r;
  }
  function trash() { try { return JSON.parse(window.localStorage.getItem(TRASH) || '[]') || []; } catch (e) { return []; } }
  function dropFromServer(sid) {
    var t = trash(); if (sid && t.indexOf(sid) < 0) { t.push(sid); }
    try { window.localStorage.setItem(TRASH, JSON.stringify(t)); } catch (e) { /* нет места */ }
    t.forEach(function (x) {
      SRV.remove(x).then(function () {
        try { window.localStorage.setItem(TRASH, JSON.stringify(trash().filter(function (y) { return y !== x; }))); } catch (e) { /* нет места */ }
      }).catch(function () { /* попробуем при следующей сверке */ });
    });
  }
  function offerFromRow(o) {
    var kind = o.price_kind || 'fix', price = o.price;
    return { sid: o.id, name: o.master_name, rating: o.rating === null || o.rating === undefined ? '' : String(o.rating).replace('.', ','), jobs: o.jobs || 0, warranty: o.warranty_days || 0,
      terms: o.terms, time: o.time_text, price: price, kind: kind, diag: kind === 'diag', check: o.check_text,
      priceText: kind === 'diag' ? 'диагностика ' + REG.money(price) : (kind === 'talk' ? 'первая встреча ' + REG.money(price) : REG.money(price)), priceShort: REG.short(price), priceFull: REG.money(price) };
  }
  function byRating(a, b) { return (parseFloat(String(b.rating).replace(',', '.')) || 0) - (parseFloat(String(a.rating).replace(',', '.')) || 0) || a.price - b.price; }
  function byPrice(a, b) { return a.price - b.price || byRating(a, b); }
  var WISH = { rating: ['хороший рейтинг', 'ДайФу советует: лучший рейтинг, как вы просили'], cheap: ['подешевле', 'ДайФу советует: самая низкая цена, как вы просили'] };
  function stats(o) { return (o.rating ? '★ ' + o.rating + ' · ' : '') + (o.jobs ? plural(o.jobs, 'работа', 'работы', 'работ') : 'новый мастер'); }
  var syncing = false;
  /* Сверка с сервером: досылаем неотправленное и забираем новые статусы. */
  function sync() {
    if (!ONLINE || syncing) { return; }
    var mine = load().filter(function (r) { return r.srv; });
    if (!mine.length && !trash().length) { return; }
    syncing = true;
    if (trash().length) { dropFromServer(''); }
    mine.forEach(sendPhotos);
    Promise.all(mine.map(function (r) { return upload(r).then(sendUnsent).catch(function () { /* нет связи */ }); }))
      .then(function () { return SRV.myRequests(); })
      .then(function (rows) {
        var map = {}, changed = false, list = load(), news = [];
        rows.forEach(function (x) { map[x.id] = x; });
        list.forEach(function (r) {
          var row = r.sid && map[r.sid];
          if (!row || r.unsent || row.status === 'cancelled' || row.status === r.status) { return; }
          if (r.status === 'new' && row.status === 'offers' && flow.hidden) { news.push(r); }
          r.status = row.status; changed = true;
        });
        if (changed) { save(list); if (!deals.hidden) { drawList(true); } }
        if (news.length) { tell(news[news.length - 1]); }
        setInfo('');
      })
      .catch(function () { if (!deals.hidden) { setInfo('Нет связи с сервером. Запросы сохранены на устройстве и уйдут, когда связь появится.'); } })
      .then(function () { syncing = false; });
  }
  var infoAuto = false;
  function setInfo(text) { if (text) { $('dInfo').textContent = text; infoAuto = true; } else if (infoAuto) { $('dInfo').textContent = ''; infoAuto = false; } }

  function drawList(noSync) {
    var box = $('dList'), list = load();
    box.textContent = '';
    $('dEmpty').hidden = list.length > 0;
    list.slice().reverse().forEach(function (r) {
      var st = STATUS[r.status || 'offers'] || STATUS.offers;
      if (r.status === 'offers' && r.offers && r.offers.length) { st = [plural(r.offers.length, 'предложение', 'предложения', 'предложений'), st[1]]; }
      var card = el('article', 'd-card');
      var top = el('div', 'd-top');
      top.appendChild(el('strong', '', r.cat));
      top.appendChild(el('span', 'd-status ' + st[1], st[0]));
      card.appendChild(top);
      /* путь заказа: запрос → предложения → мастер → готово */
      var at = { new: 0, offers: 1, chosen: 2, done: 3, rated: 4 }[r.status || 'offers'];
      var track = el('div', 'd-track' + (at === 0 ? ' seek' : ''));
      ['Запрос', 'Предложения', 'Мастер', 'Готово'].forEach(function (name, n) { track.appendChild(el('span', 'd-step' + (n < at || at === 4 ? ' done' : '') + (n === at ? ' done now' : ''), name)); });
      track.setAttribute('role', 'img'); track.setAttribute('aria-label', 'Этап: ' + st[0]);
      card.appendChild(track);
      card.appendChild(el('p', '', r.text));
      if (r.photos && r.photos.length) {
        var ph = el('div', 'd-photos');
        r.photos.forEach(function (src) { var i = el('img'); i.src = src; i.alt = 'Фото к запросу'; ph.appendChild(i); });
        card.appendChild(ph);
      }
      if (r.chosen) { card.appendChild(el('p', '', 'Выбран: ' + r.chosen.name + ' · ' + r.chosen.time + ' · ' + r.chosen.priceText)); }
      if (r.status === 'rated' && r.stars) { card.appendChild(el('p', '', 'Ваша оценка: ' + new Array(r.stars + 1).join('★'))); }
      card.appendChild(el('small', '', 'Когда: ' + r.when + (r.time ? ' ' + r.time : '') + (r.place ? ' · ' + r.place : '') + (r.wish ? ' · ' + WISH[r.wish][0] : '') + ' · создан ' + when(r.at)));
      var row = el('div', 'd-row');
      var act = null;
      if (!r.status || r.status === 'new' || r.status === 'offers') { act = ['Посмотреть предложения', function () { showOffers(r.id, false); }]; }
      else if (r.status === 'chosen') { act = ['Работа выполнена', function () { change(r.id, { status: 'done' }); showRate(r.id); }]; }
      else if (r.status === 'done') { act = ['Оценить работу', function () { showRate(r.id); }]; }
      if (act) { var ab = el('button', 'd-act', act[0]); ab.type = 'button'; ab.addEventListener('click', act[1]); row.appendChild(ab); }
      var del = el('button', 'd-del', r.status === 'chosen' ? 'Отменить заказ' : 'Удалить'); del.type = 'button';
      del.addEventListener('click', function () {
        if (del.getAttribute('data-sure') !== '1') { del.setAttribute('data-sure', '1'); del.textContent = r.status === 'chosen' ? 'Точно отменить?' : 'Точно удалить?'; return; }
        if (r.status === 'chosen') { change(r.id, { status: 'offers', chosen: null, phone: null }); infoAuto = false; $('dInfo').textContent = live(r) ? 'Заказ отменён.' : 'Заказ отменён. До назначенного времени больше часа, поэтому отмена бесплатная.'; }
        else { save(load().filter(function (x) { return x.id !== r.id; })); if (live(r) && r.sid) { dropFromServer(r.sid); } }
        drawList(true);
      });
      row.appendChild(del);
      card.appendChild(row);
      box.appendChild(card);
    });
    if (!noSync) { sync(); }
  }

  /* ---------- предложения мастеров (пока примеры) ---------- */
  var flow = $('flow'), flowTimer = null, flowRun = 0;
  var REG = window.APP_REGION;
  var MASTERS = [
    { name: 'Мердан', rating: '4,9', jobs: 214, warranty: 30, terms: 'Отмена бесплатно за час до назначенного времени' },
    { name: 'Сергей', rating: '4,8', jobs: 131, warranty: 14, terms: 'Отмена бесплатно за час до назначенного времени' },
    { name: 'Батыр', rating: '4,6', jobs: 58, warranty: 7, terms: 'Отмена бесплатно в любой момент до начала' }
  ];
  function makeOffers(r) {
    var it = CAT.byName(r.cat), group = it ? it.group : '', p = REG.prices(group), kind = it ? it.price : 'fix';
    var warranty = CAT.hasWarranty(it), check = it && it.check === 3 ? 'личность и документы проверены' : 'личность проверена';
    var day = r.when === 'Завтра' ? 'завтра' : (r.when === 'Сегодня' ? 'сегодня' : 'в субботу');
    var times = [day + ', 18:00–19:00', day + ', 15:00–16:00', day + ', 20:00–21:00'];
    var order = [1, 0, 2];                                   // средняя цена у самого опытного, дешёвая у новичка
    return MASTERS.map(function (m, i) {
      var price = p[order[i]];
      return { name: m.name, rating: m.rating, jobs: m.jobs, warranty: warranty ? m.warranty : 0, terms: m.terms, time: times[i], price: price, kind: kind, diag: kind === 'diag', check: check,
        priceText: kind === 'diag' ? 'диагностика ' + REG.money(price) : (kind === 'talk' ? 'первая встреча ' + REG.money(price) : REG.money(price)), priceShort: REG.short(price), priceFull: REG.money(price) };
    });
  }
  function head(title, sub) { $('fTitle').textContent = title; $('fSub').textContent = sub; }
  function mainBtn(text, fn) { var b = $('fMain'); b.hidden = !text; b.textContent = text || ''; b.onclick = fn || null; b.disabled = false; }
  function openFlow() { if (window.APP_ME) { window.APP_ME.hide(); } if (window.APP_CHAT) { window.APP_CHAT.hide(); } flowRun += 1; window.clearTimeout(flowTimer); deals.hidden = true; req.hidden = true; flow.hidden = false; $('fBody').textContent = ''; $('fBody').scrollTop = 0; }
  function closeFlow() { flowRun += 1; window.clearTimeout(flowTimer); flow.hidden = true; openList(); }
  function fact(label, value) { var f = el('div', 'fact'); f.appendChild(el('b', '', label)); f.appendChild(document.createTextNode(value)); return f; }
  function speak(text) { if (window.APP_SAM && window.APP_SAM.speak) { window.APP_SAM.speak(text); } }

  function spokenTime(t) { return t.replace('–', ' до ').replace(', ', ' в '); }
  function drawOffers(r, id, demo) {
    var body = $('fBody');
    head('Предложения', r.cat + ' · ' + r.when.toLowerCase() + (r.time ? ' ' + r.time : ''));
    body.textContent = '';
    if (demo) { body.appendChild(el('span', 'demo-tag', 'Пример: мастера и цены ненастоящие')); }
    r.offers.forEach(function (o, i) {
      var c = el('article', 'offer' + (i === 0 && r.offers.length > 1 ? ' best' : ''));
      c.style.animationDelay = (i * 0.14) + 's';
      c.classList.add(i === 0 ? 'fly-mid' : (i % 2 ? 'fly-l' : 'fly-r'));
      if (i === 0 && r.offers.length > 1) { c.appendChild(el('span', 'offer-best', r.wish ? WISH[r.wish][1] : (demo ? 'ДайФу советует: лучший рейтинг и опыт' : 'ДайФу советует: лучший рейтинг'))); }
      var top = el('div', 'offer-top');
      top.appendChild(el('div', 'ava', o.name.charAt(0)));
      var nm = el('div', 'offer-name'); nm.appendChild(el('strong', '', o.name)); nm.appendChild(el('span', '', stats(o) + ' · ' + (o.check || 'личность проверена')));
      top.appendChild(nm);
      var pr = el('div', 'offer-price', o.priceShort || REG.short(o.price)); pr.appendChild(el('small', '', o.kind === 'diag' ? 'диагностика' : (o.kind === 'talk' ? 'первая встреча' : 'цена работы')));
      top.appendChild(pr);
      c.appendChild(top);
      var facts = el('div', 'facts');
      facts.appendChild(fact('Когда', o.time));
      facts.appendChild(o.warranty ? fact('Гарантия', plural(o.warranty, 'день', 'дня', 'дней')) : fact('Отмена', demo ? 'бесплатно за час' : 'по условиям'));
      c.appendChild(facts);
      var b = el('button', '', 'Выбрать'); b.type = 'button'; b.setAttribute('aria-label', 'Выбрать мастера: ' + o.name);
      b.addEventListener('click', function () { showConfirm(id, i); });
      c.appendChild(b);
      body.appendChild(c);
    });
  }
  function announce(offers) {
    var o = offers[0], tail = o.name + ', ' + o.priceText + ', ' + spokenTime(o.time) + '.';
    speak(offers.length === 1 ? 'Есть предложение: ' + tail : 'Предложений: ' + offers.length + '. Советую: ' + tail);
  }

  function showOffers(id, fresh) {
    var r = find(id); if (!r) { return; }
    openFlow(); mainBtn('');
    if (live(r)) { showLive(r, fresh); return; }
    var body = $('fBody');
    function list() {
      r = update(id, { status: r.status === 'chosen' ? 'chosen' : 'offers', offers: r.offers || makeOffers(r).sort(r.wish === 'cheap' ? byPrice : byRating) });
      drawOffers(r, id, true);
      if (fresh) { announce(r.offers); }
    }
    if (fresh) {
      head('Ищем мастеров', 'Обычно это занимает несколько минут');
      var w = el('div', 'searching'); w.appendChild(el('div', 'radar')); w.appendChild(el('span', '', 'Отправляю запрос проверенным мастерам рядом с вами…'));
      body.appendChild(w);
      flowTimer = window.setTimeout(list, 2600);
    } else { list(); }
  }

  /* Настоящие предложения: ждём, пока их внесут, и показываем, как только появятся. */
  function showLive(r, fresh) {
    var id = r.id, run = flowRun, body = $('fBody'), shown = '', waitText = '';
    function sign(list) { return list.map(function (o) { return o.sid; }).join(','); }
    function wait(text) {
      if (waitText === text) { return; }
      waitText = text; shown = '';
      head('Ищем мастеров', 'Обычно это занимает несколько минут');
      body.textContent = '';
      var w = el('div', 'searching'); w.appendChild(el('div', 'radar')); w.appendChild(el('span', '', text));
      body.appendChild(w);
      body.appendChild(el('small', 'center', 'Окно можно закрыть: запрос сохранён в разделе «Дела», предложения появятся там.'));
    }
    function show(list, say) {
      var s = sign(list); if (s === shown) { return; }
      shown = s; waitText = '';
      r = update(id, { offers: list, status: r.status === 'new' ? 'offers' : r.status }) || r;
      drawOffers(r, id, false);
      if (say) { announce(list); }
    }
    function tick() {
      if (run !== flowRun) { return; }
      upload(r).then(function (x) { r = x; return SRV.offersFor(r.sid); }).then(function (rows) {
        if (run !== flowRun) { return; }
        var list = rows.map(offerFromRow).sort(r.wish === 'cheap' ? byPrice : byRating);
        if (list.length) { show(list, fresh || !!waitText); } else { update(id, { offers: null }); wait('Запрос отправлен. Жду предложения от проверенных мастеров…'); }
        flowTimer = window.setTimeout(tick, list.length ? 20000 : 8000);
      }).catch(function () {
        if (run !== flowRun) { return; }
        if (!shown) { wait('Нет связи с сервером. Запрос сохранён на устройстве, отправлю его, как только связь появится.'); }
        flowTimer = window.setTimeout(tick, 8000);
      });
    }
    if (r.offers && r.offers.length && !fresh) { show(r.offers, false); } else { wait('Отправляю запрос проверенным мастерам…'); }
    tick();
  }

  function showConfirm(id, i) {
    var r = find(id); if (!r || !r.offers) { return; }
    var o = r.offers[i];
    openFlow();
    head('Условия заказа', 'Проверьте и подтвердите');
    var body = $('fBody');
    var top = el('div', 'offer-top'); top.appendChild(el('div', 'ava', o.name.charAt(0)));
    var nm = el('div', 'offer-name'); nm.appendChild(el('strong', '', o.name)); nm.appendChild(el('span', '', stats(o))); top.appendChild(nm);
    body.appendChild(top);
    var ul = el('ul', 'terms');
    [['Что нужно сделать', r.text],
     ['Цена', o.kind === 'diag' ? 'Диагностика ' + REG.money(o.price) + '. Цену ремонта мастер назовёт после осмотра, и вы решите, соглашаться или нет.'
       : (o.kind === 'talk' ? 'Первая встреча ' + REG.money(o.price) + '. Стоимость дальнейшей работы вы согласуете после неё, и она тоже будет записана.' : REG.money(o.price) + '. Цена не меняется без вашего согласия.')],
     ['Когда', o.time.charAt(0).toUpperCase() + o.time.slice(1)],
     ['Оплата', 'Наличными после работы'],
     ['Отмена', o.terms]
    ].concat(o.warranty ? [['Гарантия', plural(o.warranty, 'день', 'дня', 'дней') + ' на выполненную работу']] : []).forEach(function (t) { var li = el('li'); li.appendChild(el('b', '', t[0])); li.appendChild(document.createTextNode(t[1])); ul.appendChild(li); });
    body.appendChild(ul);
    var phone = null;
    if (live(r)) {
      var lab = el('label', 'field', 'Ваш телефон для связи');
      phone = el('input'); phone.type = 'tel'; phone.id = 'fPhone'; phone.autocomplete = 'tel'; phone.inputMode = 'tel'; phone.maxLength = 20; phone.placeholder = 'Номер с кодом страны';
      try { phone.value = window.localStorage.getItem('sam.phone') || ''; } catch (e) { /* хранилище закрыто */ }
      lab.appendChild(phone); body.appendChild(lab);
      body.appendChild(el('small', '', 'Телефон увидят только оператор ДайФу и выбранный мастер, и только после подтверждения.'));
    } else { body.appendChild(el('small', '', 'После подтверждения специалист увидит ваш телефон и адрес. До этого их не видит никто.')); }
    mainBtn('Подтвердить заказ', function () {
      var tel = phone ? phone.value.replace(/[^\d+]/g, '') : '';
      if (phone && tel.replace(/\D/g, '').length < 7) { phone.focus(); phone.classList.add('bad'); speak('Напишите телефон, чтобы мастер мог с вами связаться.'); return; }
      if (phone) { try { window.localStorage.setItem('sam.phone', phone.value.trim()); } catch (e) { /* хранилище закрыто */ } }
      change(id, phone ? { status: 'chosen', chosen: o, phone: tel } : { status: 'chosen', chosen: o });
      flowRun += 1; flow.hidden = true; openList();
      infoAuto = false; $('dInfo').textContent = 'Заказ подтверждён: ' + o.name + ', ' + o.time + '. Условия записаны и не меняются.';
      speak('Заказ подтверждён. Время: ' + spokenTime(o.time) + '.');
    });
  }

  var TAGS = { good: ['Пришёл вовремя', 'Цена как договорились', 'Аккуратно', 'Вежливый', 'Объяснил, что сделал'], bad: ['Опоздал', 'Цена изменилась', 'Неаккуратно', 'Грубил', 'Не доделал'] };
  function showRate(id) {
    var r = find(id); if (!r || !r.chosen) { return; }
    openFlow();
    head('Оценка работы', r.cat + ' · ' + r.chosen.name);
    var body = $('fBody'), stars = 0, picked = {};
    body.appendChild(el('h2', 'center', 'Как прошла работа?'));
    var sb = el('div', 'stars'), tagBox = el('div', 'r-chips'), hint = el('small', 'center', 'Поставьте оценку от одной до пяти звёзд.');
    function drawTags() {
      tagBox.textContent = '';
      if (!stars) { return; }
      (stars >= 4 ? TAGS.good : TAGS.bad).forEach(function (t) {
        var b = el('button', picked[t] ? 'on' : '', t); b.type = 'button'; b.setAttribute('aria-pressed', picked[t] ? 'true' : 'false');
        b.addEventListener('click', function () { picked[t] = !picked[t]; drawTags(); });
        tagBox.appendChild(b);
      });
    }
    function drawStars() {
      sb.textContent = '';
      for (var n = 1; n <= 5; n++) {
        (function (n) {
          var b = el('button', n <= stars ? 'on' : '', '★'); b.type = 'button'; b.setAttribute('aria-label', 'Оценка ' + n + ' из 5');
          b.addEventListener('click', function () { if ((stars >= 4) !== (n >= 4)) { picked = {}; } stars = n; drawStars(); drawTags(); hint.textContent = stars >= 4 ? 'Что понравилось? Отметьте, если хотите.' : 'Что пошло не так? Отметьте, если хотите.'; $('fMain').disabled = false; });
          sb.appendChild(b);
        })(n);
      }
    }
    drawStars();
    body.appendChild(sb); body.appendChild(hint); body.appendChild(tagBox);
    body.appendChild(el('small', 'center', 'Мастер тоже оценит заказ. Оценки открываются одновременно, когда поставили оба.'));
    mainBtn('Отправить оценку', function () {
      if (!stars) { return; }
      change(id, { status: 'rated', stars: stars, tags: Object.keys(picked).filter(function (k) { return picked[k]; }) });
      flow.hidden = true; openList();
      infoAuto = false; $('dInfo').textContent = 'Спасибо. Ваша оценка помогает другим выбирать мастера.';
      speak('Спасибо за оценку.');
    });
    $('fMain').disabled = true;
  }

  function openList() { if (window.APP_ME) { window.APP_ME.hide(); } if (window.APP_CHAT) { window.APP_CHAT.hide(); } $('dockDeals').classList.remove('news'); closeRequest(true); flow.hidden = true; deals.hidden = false; if (!ONLINE && !infoAuto && !$('dInfo').textContent) { $('dInfo').textContent = 'Режим показа: запросы хранятся на этом устройстве, а мастера и цены показаны для примера.'; } drawList(); $('dNew').focus({ preventScroll: true }); }
  function closeList() { deals.hidden = true; }

  /* ---------- новый запрос ---------- */
  function chips(boxId, items, field) {
    var box = $(boxId); box.textContent = '';
    items.forEach(function (name) {
      var b = el('button', draft[field] === name ? 'on' : '', name); b.type = 'button';
      b.setAttribute('aria-pressed', draft[field] === name ? 'true' : 'false');
      b.addEventListener('click', function () { draft[field] = name; draft[field + 'Manual'] = true; chips(boxId, items, field); check(); });
      box.appendChild(b);
    });
  }
  function drawPhotos() {
    var box = $('rPhotos'); box.textContent = '';
    draft.photos.forEach(function (src, i) {
      var w = el('div', 'r-photo'), img = el('img'); img.src = src; img.alt = 'Фото ' + (i + 1);
      var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать фото ' + (i + 1));
      x.addEventListener('click', function () { draft.photos.splice(i, 1); drawPhotos(); });
      w.appendChild(img); w.appendChild(x); box.appendChild(w);
    });
    $('rAddPhoto').hidden = draft.photos.length >= MAX_PHOTOS;
    $('rPhotoHint').textContent = draft.photos.length ? 'Добавлено фото: ' + draft.photos.length + ' из ' + MAX_PHOTOS : 'Фото помогает мастеру назвать точную цену. До ' + MAX_PHOTOS + ' штук.';
  }
  /* Фото уменьшаем до 1024 точек: так оно быстро отправляется и не занимает память. */
  function shrink(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var k = Math.min(1, 1024 / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      done(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(null); };
    img.src = url;
  }
  function note(text, bad) {
    var n = $('rNote'); n.textContent = text || ''; n.hidden = !text; n.classList.toggle('bad', !!bad);
    if (text) { var body = n.parentNode; body.scrollTop = body.scrollHeight; }
  }
  /* Пока человек не выбрал сам, подставляем вид работы и срок по тексту. */
  function autofill() {
    var g = guess($('rText').value), changed = false;
    if (!draft.catManual && g.cat && g.cat !== draft.cat) { draft.cat = g.cat; changed = true; }
    if (!draft.whenManual && g.when && g.when !== draft.when) { draft.when = g.when; changed = true; }
    chips('rCats', catChoices(), 'cat'); if (changed) { chips('rWhen', WHEN, 'when'); }
    $('rAuto').hidden = !(draft.cat && !draft.catManual && draft.cat !== 'Другое');
  }
  function check() {
    autofill();
    var ok = $('rText').value.trim().length >= 5;
    $('rSend').disabled = !ok;
    return ok;
  }
  function openRequest(prefill, preset) {
    closeList();
    draft = { cat: '', when: 'Сегодня', photos: [], place: '', geo: null, catManual: false, whenManual: false };
    $('rText').value = prefill || '';
    $('rPlace').value = '';
    $('rGeo').textContent = 'Определить место';
    if (preset) {
      if (preset.cat) { draft.cat = preset.cat; draft.catManual = true; }
      if (preset.when) { draft.when = preset.when; draft.whenManual = true; }
      draft.time = preset.time || ''; draft.wish = preset.wish || '';
      if (preset.place) { $('rPlace').value = preset.place; }
      if (preset.geo) { draft.geo = preset.geo; $('rGeo').textContent = 'Место определено'; }
    }
    note('');
    chips('rCats', catChoices(), 'cat'); chips('rWhen', WHEN, 'when'); drawPhotos(); check();
    req.hidden = false;
    $('rText').focus({ preventScroll: true });
  }
  function closeRequest(silent) { stopDictation(); req.hidden = true; if (!silent) { deals.hidden = true; } }
  function send() {
    if (!check()) { note('Опишите задачу хотя бы несколькими словами.', true); return; }
    if (!draft.cat) { draft.cat = 'Другое'; }
    var list = load();
    var item = { status: 'new', srv: ONLINE, id: Date.now().toString(36), at: new Date().toISOString(), cat: draft.cat, text: $('rText').value.trim(), when: draft.when, time: draft.time || '', wish: draft.wish || '', photos: draft.photos, place: $('rPlace').value.trim(), geo: draft.geo };
    list.push(item);
    if (!save(list)) {
      item.photos = []; list[list.length - 1] = item;
      if (!save(list)) { note('Не получилось сохранить запрос: на устройстве нет места.', true); return; }
    }
    req.hidden = true;
    showOffers(item.id, true);
  }

  /* Запрос, собранный ДайФу в разговоре: форма не нужна. */
  /* quiet: запрос создан в разговоре, окно ожидания не открываем, о предложениях сообщим сами. */
  function create(data, quiet) {
    var list = load();
    var item = { status: 'new', srv: ONLINE, id: Date.now().toString(36), at: new Date().toISOString(), cat: data.cat || 'Другое', text: data.text, when: data.when || 'Не срочно', time: data.time || '', wish: data.wish || '', photos: [], place: data.place || '', geo: data.geo || null };
    list.push(item);
    if (!save(list)) { return false; }
    if (!quiet) { showOffers(item.id, true); return true; }
    if (live(item)) { upload(item).catch(function () { /* уйдёт при следующей сверке */ }); }
    else {
      window.setTimeout(function () {
        var r = find(item.id); if (!r || r.status !== 'new') { return; }
        r = update(item.id, { status: 'offers', offers: makeOffers(r).sort(r.wish === 'cheap' ? byPrice : byRating) });
        tell(r); if (!deals.hidden) { drawList(true); }
      }, 4000);
    }
    return true;
  }
  function tell(r) {
    if (!window.APP_SAM || !window.APP_SAM.notify) { return; }
    window.APP_SAM.notify('Есть предложения по запросу: ' + r.cat + '.', function () { showOffers(r.id, false); });
  }

  /* ---------- диктовка описания ---------- */
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function micDraw() {
    var b = $('rMic');
    b.classList.toggle('listening', dictating);
    b.setAttribute('aria-pressed', dictating ? 'true' : 'false');
    b.querySelector('span').textContent = dictating ? 'Слушаю… нажмите, чтобы закончить' : 'Рассказать голосом';
  }
  function stopDictation() { if (rec && dictating) { try { rec.abort(); } catch (e) { /* уже остановлено */ } } }
  function dictate() {
    if (!Rec) { note('Этот браузер не умеет распознавать речь. Напишите текстом.', true); return; }
    if (dictating) { try { rec.stop(); } catch (e) { /* уже остановлено */ } return; }
    if (window.APP_SAM && window.APP_SAM.stop) { window.APP_SAM.stop(); }
    var base = $('rText').value.trim(), failed = '';
    rec = new Rec(); rec.lang = 'ru-RU'; rec.interimResults = true; rec.continuous = false;
    rec.onstart = function () { dictating = true; micDraw(); note(''); };
    if (window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(true); }
    rec.onresult = function (ev) {
      var all = '';
      for (var i = 0; i < ev.results.length; i++) { all += ev.results[i][0].transcript; }
      $('rText').value = (base ? base + ' ' : '') + all.trim();
      check();
    };
    rec.onerror = function (ev) { failed = ev.error || ''; };
    rec.onend = function () {
      dictating = false; micDraw();
      if (window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(false); }
      if (failed === 'not-allowed' || failed === 'service-not-allowed') { note('Микрофон закрыт. Разрешите доступ в браузере: значок слева от адреса страницы.', true); }
      else if (failed === 'network') { note('Для распознавания речи нужен интернет. Напишите текстом.', true); }
      else if (failed === 'no-speech') { note('Ничего не слышно. Нажмите кнопку и скажите ещё раз.', true); }
      check();
    };
    try { rec.start(); } catch (e) { dictating = false; micDraw(); if (window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(false); } }
  }

  /* ---------- место: только по нажатию кнопки ---------- */
  function locate() {
    if (!navigator.geolocation) { note('Это устройство не умеет определять место. Напишите район текстом.', true); return; }
    $('rGeo').textContent = 'Определяю…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      draft.geo = { lat: +pos.coords.latitude.toFixed(5), lon: +pos.coords.longitude.toFixed(5) };
      $('rGeo').textContent = 'Место определено';
      note('Точное место увидит только выбранный вами мастер.');
    }, function (err) {
      $('rGeo').textContent = 'Определить место';
      note(err && err.code === 1 ? 'Доступ к месту закрыт. Напишите район текстом или разрешите доступ в браузере.' : 'Не получилось определить место. Напишите район текстом.', true);
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  }

  /* ---------- события ---------- */
  $('dNew').addEventListener('click', function () { deals.hidden = true; if (window.APP_SAM && window.APP_SAM.newRequest) { window.APP_SAM.newRequest(); } else { openRequest(''); } });
  $('dClose').addEventListener('click', closeList);
  $('fClose').addEventListener('click', closeFlow);
  $('rClose').addEventListener('click', function () { closeRequest(true); openList(); });
  $('rText').addEventListener('input', check);
  $('rMic').addEventListener('click', dictate);
  $('rGeo').addEventListener('click', locate);
  $('rSend').addEventListener('click', send);
  $('rAddPhoto').addEventListener('click', function () { $('rFile').click(); });
  $('rFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || [], 0, MAX_PHOTOS - draft.photos.length), left = files.length;
    if (!left) { return; }
    files.forEach(function (f) {
      shrink(f, function (data) {
        if (data && draft.photos.length < MAX_PHOTOS) { draft.photos.push(data); } else if (!data) { note('Один из файлов не похож на фото.', true); }
        left -= 1; if (left <= 0) { drawPhotos(); }
      });
    });
    this.value = '';
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') { return; }
    if (!flow.hidden) { closeFlow(); } else if (!req.hidden) { closeRequest(true); openList(); } else if (!deals.hidden) { closeList(); }
  });

  /* Пока список открыт, сверяемся с сервером сами: статус меняется без нажатий. */
  function waiting() { return load().some(function (r) { return r.srv && (r.status === 'new' || !r.sid || r.unsent || (r.photos && r.photos.length && !r.photosSent)); }); }
  window.setInterval(function () { if (ONLINE && !document.hidden && (!deals.hidden || (flow.hidden && waiting()))) { sync(); } }, 15000);

  window.APP_DEALS = { openList: openList, openRequest: openRequest, guess: guess, create: create, count: function () { return load().length; },
    active: function () { return load().filter(function (r) { return !r.status || r.status === 'new' || r.status === 'offers' || r.status === 'chosen'; }).length; } };
})();
