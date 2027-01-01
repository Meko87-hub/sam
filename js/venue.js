/* «О заведении» для страниц еды: посадочные места, мероприятия, удобства, кухня, уровень цен.
   В анкете — отдельный блок с готовыми кнопками; на странице — карточка со значками.
   Сведения указывает само заведение. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER, OK = !!(SRV && SRV.shopVenue);
  var SETS = {
    events: { title: 'Какие мероприятия проводите', view: 'Проводим', cls: 'gold', list: [['wedding', 'Свадьба'], ['birthday', 'День рождения'], ['kids', 'Детский праздник'], ['jubilee', 'Юбилей'], ['corp', 'Корпоратив'], ['grad', 'Выпускной'], ['sunnet', 'Сюннет-той'], ['memorial', 'Поминки'], ['sadaka', 'Садака'], ['newyear', 'Новый год'], ['whole', 'Аренда всего зала']] },
    feats: { title: 'Удобства', view: 'Удобства', cls: 'blue', list: [['cabins', 'Кабинки'], ['terrace', 'Терраса'], ['kidsroom', 'Детская комната'], ['parking', 'Парковка'], ['music', 'Живая музыка'], ['stage', 'Сцена и звук'], ['prayer', 'Намазхана'], ['smoking', 'Зона для курящих'], ['wifi', 'Wi-Fi'], ['ac', 'Кондиционер']] },
    cuisine: { title: 'Кухня', view: 'Кухня', cls: 'warm', list: [['turkmen', 'Туркменская'], ['uzbek', 'Узбекская'], ['turkish', 'Турецкая'], ['euro', 'Европейская'], ['caucasus', 'Кавказская'], ['grill', 'Шашлык и мангал'], ['bakery', 'Выпечка'], ['coffee', 'Кофейня'], ['fastfood', 'Фастфуд'], ['sushi', 'Суши и роллы'], ['pizza', 'Пицца']] },
    out: { store: 'extra', title: 'Выезд и питание для организаций', view: 'Выезд и кейтеринг', cls: 'violet', list: [['outside', 'Выездной банкет с персоналом'], ['fieldkitchen', 'Выездная кухня'], ['officelunch', 'Обеды для офисов'], ['officedinner', 'Ужины для офисов'], ['buffet', 'Кофе-брейк и фуршет']] },
    extra: { title: 'Ещё', view: 'Ещё', cls: 'green', list: [['halal', 'Халяль'], ['breakfast', 'Завтраки'], ['allday', 'Круглосуточно'], ['delivery', 'Своя доставка'], ['takeaway', 'С собой']] }
  };
  var CHK = ['', 'Бюджетно', 'Средние цены', 'Премиум'], ORDER = ['events', 'out', 'feats', 'cuisine', 'extra'];
  function st(k) { return SETS[k].store || k; }
  function blank() { return { nohall: false, seats: 0, banquet: 0, events: [], feats: [], cuisine: [], extra: [], chk: 0, bprice: 0, bcur: window.APP_REGION.cur() }; }
  function many(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function cur(c) { return window.APP_REGION.sign(c); }
  function fillB(want) { var s = $('vnBcur'); s.textContent = ''; window.APP_REGION.curs(want).forEach(function (x) { var o = document.createElement('option'); o.value = x; o.textContent = x; s.appendChild(o); }); s.value = want; }
  function label(set, code) { var r = SETS[set].list.filter(function (x) { return x[0] === code; })[0]; return r ? r[1] : ''; }
  var orig = '', d = blank(), on = false, forId = null, built = false;

  /* ---------- анкета ---------- */
  function renum() { var n = 0; Array.prototype.forEach.call(document.querySelectorAll('#biz .bz-step'), function (s) { if (s.hidden) { return; } n += 1; var i = s.querySelector('h3 > i'); if (i) { i.textContent = String(n); } }); }
  function digits(inp, max) { inp.addEventListener('input', function () { var v = inp.value.replace(/[^0-9]/g, '').slice(0, max); if (v !== inp.value) { inp.value = v; } read(); }); }
  function build() {
    var box = $('bzVenue'); if (!box || built) { return; } built = true;
    var body = el('div', 'vn-form'); body.id = 'vnForm';
    body.innerHTML = '<div class="vn-two"><label class="vn-f"><span>Посадочных мест</span><input type="text" class="bz-in" id="vnSeats" inputmode="numeric" maxlength="4" placeholder="120" autocomplete="off"></label>' +
      '<label class="vn-f"><span>Банкет — до скольких гостей</span><input type="text" class="bz-in" id="vnBanq" inputmode="numeric" maxlength="4" placeholder="200" autocomplete="off"></label></div>' +
      '<button type="button" class="vn-nohall" id="vnNoHall" role="switch" aria-checked="false"><span>Зала нет — работаем только с собой или на доставку</span><i class="pv-sw"></i></button>';
    ORDER.forEach(function (k) { var g = el('div', 'vn-group'); g.appendChild(el('b', '', SETS[k].title)); var row = el('div', 'vn-chips ' + SETS[k].cls); row.id = 'vnSet_' + k; g.appendChild(row); body.appendChild(g); });
    var g2 = el('div', 'vn-group'); g2.appendChild(el('b', '', 'Уровень цен')); var cr = el('div', 'vn-chips'); cr.id = 'vnChk'; g2.appendChild(cr); body.appendChild(g2);
    var g3 = el('div', 'vn-group'); g3.id = 'vnBpBox'; g3.innerHTML = '<b>Банкет: цена на одного гостя, от</b><div class="vn-price"><input type="text" class="bz-in" id="vnBprice" inputmode="numeric" maxlength="7" placeholder="150" autocomplete="off" aria-label="Цена банкета на гостя"><select class="bz-in bz-cur" id="vnBcur" aria-label="Валюта"></select></div>'; body.appendChild(g3);
    body.appendChild(el('p', 'bz-hint', 'Отмечайте только то, что у вас действительно есть: по этим отметкам гости будут вас искать.'));
    box.appendChild(body);
    fillB(window.APP_REGION.cur());
    digits($('vnSeats'), 4); digits($('vnBanq'), 4); digits($('vnBprice'), 7); $('vnBcur').addEventListener('change', read);
    $('vnNoHall').addEventListener('click', function () { d.nohall = !d.nohall; paint(); if (window.APP_BIZ && window.APP_BIZ.progress) { window.APP_BIZ.progress(); } });
  }
  function read() { d.seats = parseInt($('vnSeats').value, 10) || 0; d.banquet = parseInt($('vnBanq').value, 10) || 0; d.bprice = parseInt($('vnBprice').value, 10) || 0; d.bcur = $('vnBcur').value || window.APP_REGION.cur(); if (d.seats) { $('bzVenue').classList.remove('need'); } if (window.APP_BIZ && window.APP_BIZ.progress) { window.APP_BIZ.progress(); } }
  function paint() {
    if (!built) { return; }
    $('vnSeats').value = d.seats ? String(d.seats) : ''; $('vnBanq').value = d.banquet ? String(d.banquet) : ''; $('vnBprice').value = d.bprice ? String(d.bprice) : '';
    fillB(d.bcur || 'TMT');
    $('vnNoHall').classList.toggle('on', d.nohall); $('vnNoHall').setAttribute('aria-checked', d.nohall ? 'true' : 'false');
    $('vnSeats').disabled = d.nohall; $('vnBanq').disabled = d.nohall; $('vnForm').classList.toggle('nohall', d.nohall); if (d.nohall) { $('bzVenue').classList.remove('need'); }
    ORDER.forEach(function (k) {
      var row = $('vnSet_' + k); row.textContent = '';
      SETS[k].list.forEach(function (x) { var a = d[st(k)], b = el('button', 'vn-chip' + (a.indexOf(x[0]) >= 0 ? ' on' : ''), x[1]); b.type = 'button'; b.setAttribute('data-c', x[0]); b.setAttribute('aria-pressed', a.indexOf(x[0]) >= 0 ? 'true' : 'false'); b.addEventListener('click', function () { var i = a.indexOf(x[0]); if (i >= 0) { a.splice(i, 1); } else { a.push(x[0]); } paint(); }); row.appendChild(b); });
    });
    var cr = $('vnChk'); cr.textContent = ''; [1, 2, 3].forEach(function (n) { var b = el('button', 'vn-chip' + (d.chk === n ? ' on' : ''), CHK[n]); b.type = 'button'; b.setAttribute('data-c', n); b.addEventListener('click', function () { d.chk = d.chk === n ? 0 : n; paint(); }); cr.appendChild(b); });
  }
  /* анкету открыли или сменили вид дела: блок виден только заведениям с едой */
  function form(isFood, shopId) {
    var box = $('bzVenue'); if (!box) { return; } on = !!(isFood && OK); box.hidden = !on; renum(); if (!on) { return; }
    build();
    if (forId !== (shopId || 'new')) {
      forId = shopId || 'new'; d = blank(); try { d.bcur = window.localStorage.getItem('biz.cur') || window.APP_REGION.cur(); } catch (e) { d.bcur = window.APP_REGION.cur(); } orig = JSON.stringify(d); paint();
      if (shopId) { var id = shopId; SRV.shopVenue(id).then(function (r) { if (forId !== id || !r) { return; } var b = blank(), k; for (k in b) { if (r[k] !== undefined && r[k] !== null) { b[k] = r[k]; } } d = b; orig = JSON.stringify(d); paint(); }).catch(function (e) { if (e && e.noFn) { OK = false; on = false; box.hidden = true; renum(); } }); }
    } else { paint(); }
  }
  function need() { return on && !d.nohall && !d.seats ? 'Укажите, сколько у вас посадочных мест, или отметьте, что зала нет.' : ''; }
  function save(shopId) { if (!on || !shopId) { return Promise.resolve(); } var copy = JSON.parse(JSON.stringify(d)); forId = shopId; return SRV.shopVenueSet(shopId, copy).then(function (r) { cache[shopId] = r || copy; }).catch(function (e) { if (!(e && e.noFn)) { throw e; } }); }

  /* ---------- страница ---------- */
  var cache = {}, openFull = false;
  function draw(v) {
    var box = $('bvVenue'); if (!box) { return; } box.textContent = '';
    var has = v && (v.seats || v.banquet || v.bprice || v.chk || v.nohall || ORDER.some(function (k) { return (v[st(k)] || []).length; }));
    if (!has) { box.hidden = true; return; }
    /* обычному гостю хватает одной строки; подробности нужны тому, кто выбирает место для мероприятия, — они раскрываются по нажатию */
    var full = el('div', 'vn-full'); full.id = 'vnFull'; full.hidden = !openFull;
    var bits = []; if (v.seats) { bits.push(many(v.seats, 'место', 'места', 'мест')); } if (v.banquet) { bits.push('банкет до ' + num(v.banquet)); } if (v.bprice) { bits.push('от ' + num(v.bprice) + ' ' + cur(v.bcur) + ' на гостя'); }
    if (!bits.length) { ORDER.forEach(function (k) { (v[st(k)] || []).forEach(function (c) { var l = label(k, c); if (l && bits.length < 3) { bits.push(l); } }); }); }
    var sum = el('button', 'vn-sum' + (openFull ? ' open' : '')); sum.type = 'button'; sum.id = 'vnSum'; sum.setAttribute('aria-expanded', openFull ? 'true' : 'false');
    var si = el('i', 'vn-sum-i', '✦'); si.setAttribute('aria-hidden', 'true'); sum.appendChild(si); var sm = el('span', 'vn-sum-t'); sm.appendChild(el('b', '', 'Зал, банкеты и удобства')); sm.appendChild(el('span', '', bits.join(' · '))); sum.appendChild(sm); sum.appendChild(el('em', '', '›'));
    sum.addEventListener('click', function () { openFull = !openFull; full.hidden = !openFull; sum.classList.toggle('open', openFull); sum.setAttribute('aria-expanded', openFull ? 'true' : 'false'); });
    box.appendChild(sum); box.appendChild(full);
    var tiles = el('div', 'vn-tiles');
    var tile = function (big, small) { var t = el('div', 'vn-tile'); t.appendChild(el('b', big.length > 8 ? 'long' : '', big)); t.appendChild(el('span', '', small)); tiles.appendChild(t); };
    if (v.seats) { tile(num(v.seats), many(v.seats, 'место', 'места', 'мест').replace(/^\d+\s/, '') + ' в зале'); }
    if (v.banquet) { tile('до ' + num(v.banquet), 'гостей на банкет'); }
    if (v.bprice) { tile('от ' + num(v.bprice) + ' ' + cur(v.bcur), 'банкет на гостя'); }
    if (v.chk) { tile(CHK[v.chk], 'уровень цен'); }
    if (v.nohall && !v.seats) { tile('Без зала', 'с собой и доставка'); }
    if (tiles.children.length) { full.appendChild(tiles); }
    ORDER.forEach(function (k) {
      var list = (v[st(k)] || []).map(function (c) { return label(k, c); }).filter(Boolean); if (!list.length) { return; }
      /* в том же порядке, что в анкете */
      var order = SETS[k].list.map(function (x) { return x[1]; }); list.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
      var g = el('div', 'vn-vgroup'); g.appendChild(el('span', 'vn-cap', SETS[k].view)); var row = el('div', 'vn-chips view ' + SETS[k].cls); list.forEach(function (t) { row.appendChild(el('i', 'vn-chip on', t)); }); g.appendChild(row); full.appendChild(g);
    });
    box.hidden = false;
  }
  function view(p, isFood, real) {
    var box = $('bvVenue'); if (!box) { return; } box.hidden = true; box.textContent = ''; if (box.getAttribute('data-shop') !== String(p && p.id)) { openFull = false; }
    if (!OK || !isFood || !real || !p || !p.id) { return; }
    if (cache[p.id]) { draw(cache[p.id]); }
    SRV.shopVenue(p.id).then(function (r) { cache[p.id] = r || null; if ($('bizView').hidden || box.getAttribute('data-shop') !== String(p.id)) { return; } draw(r); }).catch(function (e) { if (e && e.noFn) { OK = false; } });
    box.setAttribute('data-shop', String(p.id));
  }
  /* ---------- подбор заведения: гости, событие, удобства, кухня ---------- */
  var fp = null, fq = { guests: 0, event: '', need: [], cuisine: [], chk: 0, all: false }, ft = null, fseq = 0, fmore = false, fcu = false;
  var GUESTS = [0, 10, 30, 50, 100, 200, 300, 500], 
    /* ступени цены банкета на гостя: у каждой валюты свои круглые числа; валюты нет в списке — ищем в долларах */
    STEPS = { TMT: [150, 250, 400, 600], USD: [20, 40, 70, 120], EUR: [20, 40, 70, 120], RUB: [2000, 3500, 5500, 9000], KZT: [10000, 20000, 30000, 50000], UZS: [200000, 350000, 600000, 1000000], AZN: [30, 60, 100, 150], TRY: [1000, 2000, 3500, 6000],
      CNY: [150, 300, 500, 900], AED: [100, 200, 350, 600], KGS: [1500, 3000, 5000, 8000], TJS: [200, 400, 700, 1200], BYN: [60, 120, 200, 350], AMD: [8000, 15000, 25000, 40000], GEL: [60, 120, 200, 350] };
  function findCur() { var c = window.APP_REGION.cur(); return STEPS[c] ? c : 'USD'; }
  /* «Нужно»: удобства и выезд вместе — так гостю проще */
  var NEED = [['feats', 'parking'], ['feats', 'cabins'], ['feats', 'kidsroom'], ['feats', 'terrace'], ['feats', 'music'], ['feats', 'stage'], ['feats', 'prayer'], ['feats', 'smoking'], ['extra', 'halal'], ['extra', 'outside'], ['extra', 'fieldkitchen'], ['extra', 'officelunch'], ['extra', 'officedinner'], ['extra', 'buffet'], ['extra', 'allday'], ['extra', 'delivery']];
  function anyLabel(code) { var out = ''; Object.keys(SETS).forEach(function (k) { var l = label(k, code); if (l) { out = l; } }); return out; }
  function myCity() { return window.APP_ME && window.APP_ME.city ? window.APP_ME.city() : ''; }
  function toast(x) { if (window.APP_SAM) { window.APP_SAM.toast(x); } }
  function chipRow(id, cls) { var r = el('div', 'vn-chips ' + (cls || '')); r.id = id; return r; }
  function openFind(preset) {
    if (!OK || !SRV.shopVenueFind) { toast('Подбор заведения появится после обновления.'); return; }
    if (!fp) {
      fp = el('section', 'ppl pv vn-find'); fp.id = 'vnFind'; fp.hidden = true;
      var h = el('header', 'ppl-head'), b = el('button', 'ppl-back', '‹'); b.type = 'button'; b.id = 'vfBack'; b.setAttribute('aria-label', 'Назад'); b.addEventListener('click', function () { fp.hidden = true; });
      h.appendChild(b); h.appendChild(el('b', 'ppl-title', 'Подбор заведения')); h.appendChild(el('span', 'ppl-gap')); fp.appendChild(h);
      var body = el('div', 'ppl-body'); body.id = 'vfBody'; fp.appendChild(body); document.body.appendChild(fp);
      var top = el('button', 'vf-top'); top.type = 'button'; top.id = 'vfTop'; top.addEventListener('click', function () { var r0 = $('vfRes'); if (r0) { r0.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }); body.appendChild(top);
      var box = el('div', 'vf-filters');
      box.appendChild(el('b', 'vf-l', 'Сколько гостей')); box.appendChild(chipRow('vfGuests', 'gold'));
      box.appendChild(el('b', 'vf-l', 'Событие')); box.appendChild(chipRow('vfEvent', 'gold'));
      box.appendChild(el('b', 'vf-l', 'Дата события'));
      var dr = el('div', 'vf-date'), di = el('input'); di.type = 'date'; di.id = 'vfDay'; di.setAttribute('aria-label', 'Дата события'); di.addEventListener('input', function () { fq.day = di.value; paintFind(); run(); }); dr.appendChild(di);
      var dx = el('button', 'vn-chip', 'Любая'); dx.type = 'button'; dx.id = 'vfDayAny'; dx.addEventListener('click', function () { fq.day = ''; paintFind(); run(); }); dr.appendChild(dx); box.appendChild(dr);
      box.appendChild(el('b', 'vf-l', 'Цена банкета на гостя')); box.appendChild(chipRow('vfPrice', 'gold'));
      box.appendChild(el('b', 'vf-l', 'Что нужно')); box.appendChild(chipRow('vfNeed', 'blue'));
      box.appendChild(el('b', 'vf-l', 'Кухня')); box.appendChild(chipRow('vfCuisine', 'warm'));
      var city = el('button', 'vn-nohall'); city.type = 'button'; city.id = 'vfCity'; city.setAttribute('role', 'switch'); city.appendChild(el('span', '')); city.appendChild(el('i', 'pv-sw')); city.addEventListener('click', function () { fq.all = !fq.all; paintFind(); run(); }); box.appendChild(city);
      body.appendChild(box);
      var res = el('div', 'vf-res'); res.id = 'vfRes'; body.appendChild(res);
    }
    fq = { guests: 0, event: '', need: [], cuisine: [], chk: 0, all: false, day: '', max: 0 }; fmore = false; fcu = false;
    if (preset) { fq.guests = preset.guests || 0; fq.event = preset.event || ''; fq.need = (preset.need || []).slice(); fq.cuisine = (preset.cuisine || []).slice(); }
    fmore = fq.need.some(function (k) { return NEED.slice(8).some(function (x) { return x[0] + ':' + x[1] === k; }); }); fcu = fq.cuisine.length > 0;
    paintFind(); fp.hidden = false; $('vfBody').scrollTop = 0; run();
  }
  function paintFind() {
    var chip = function (row, text, on, fn, code) { var b = el('button', 'vn-chip' + (on ? ' on' : ''), text); b.type = 'button'; if (code !== undefined) { b.setAttribute('data-c', code); } b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.addEventListener('click', function () { fn(); paintFind(); run(); }); row.appendChild(b); };
    var g = $('vfGuests'); g.textContent = ''; var list = GUESTS.slice(); if (fq.guests && list.indexOf(fq.guests) < 0) { list.push(fq.guests); list.sort(function (a, b) { return a - b; }); }
    list.forEach(function (n) { chip(g, n ? 'от ' + n : 'Любое', fq.guests === n, function () { fq.guests = n; }, n); });
    var e = $('vfEvent'); e.textContent = ''; chip(e, 'Любое', !fq.event, function () { fq.event = ''; }, ''); SETS.events.list.forEach(function (x) { chip(e, x[1], fq.event === x[0], function () { fq.event = fq.event === x[0] ? '' : x[0]; }, x[0]); });
    var dd = $('vfDay'), td = new Date(); dd.min = td.getFullYear() + '-' + ('0' + (td.getMonth() + 1)).slice(-2) + '-' + ('0' + td.getDate()).slice(-2); if (dd.value !== fq.day) { dd.value = fq.day; } $('vfDayAny').classList.toggle('on', !fq.day); $('vfDayAny').setAttribute('aria-pressed', fq.day ? 'false' : 'true');
    var pr = $('vfPrice'); pr.textContent = ''; var fc = findCur(); [0].concat(STEPS[fc]).forEach(function (n) { chip(pr, n ? 'до ' + num(n) + ' ' + cur(fc) : 'Любая', fq.max === n, function () { fq.max = n; }, n); });
    var nd = $('vfNeed'); nd.textContent = ''; (fmore ? NEED : NEED.slice(0, 8)).forEach(function (x) { var key = x[0] + ':' + x[1]; chip(nd, anyLabel(x[1]), fq.need.indexOf(key) >= 0, function () { var i = fq.need.indexOf(key); if (i >= 0) { fq.need.splice(i, 1); } else { fq.need.push(key); } }, x[1]); });
    if (!fmore) { var mb = el('button', 'vn-chip more', 'Ещё: выезд, кейтеринг…'); mb.type = 'button'; mb.id = 'vfMore'; mb.addEventListener('click', function () { fmore = true; paintFind(); }); nd.appendChild(mb); }
    var c = $('vfCuisine'); c.textContent = ''; if (!fcu) { var cb = el('button', 'vn-chip more', 'Любая — выбрать'); cb.type = 'button'; cb.id = 'vfCuMore'; cb.addEventListener('click', function () { fcu = true; paintFind(); }); c.appendChild(cb); } else SETS.cuisine.list.forEach(function (x) { chip(c, x[1], fq.cuisine.indexOf(x[0]) >= 0, function () { var i = fq.cuisine.indexOf(x[0]); if (i >= 0) { fq.cuisine.splice(i, 1); } else { fq.cuisine.push(x[0]); } }, x[0]); });
    var ct = $('vfCity'), mc = myCity(); ct.hidden = !mc; ct.classList.toggle('on', !fq.all); ct.setAttribute('aria-checked', fq.all ? 'false' : 'true'); ct.firstChild.textContent = fq.all ? 'Ищу во всех городах' : 'Только мой город: ' + mc;
  }
  function run() {
    window.clearTimeout(ft); var res = $('vfRes'), seq = (fseq += 1);
    ft = window.setTimeout(function () {
      var want = { events: fq.event ? [fq.event] : [], feats: [], extra: [], cuisine: fq.cuisine.slice() }; fq.need.forEach(function (k) { var p = k.split(':'); want[p[0]].push(p[1]); });
      SRV.shopVenueFind(fq.all ? '' : myCity(), fq.guests, fq.chk, want, fq.day, fq.max, findCur()).then(function (list) {
        if (seq !== fseq) { return; } res.textContent = ''; list = list || [];
        if (list.old && (fq.day || fq.max)) { var on0 = el('p', 'vf-old', 'Дата и цена пока не учитываются: нужно обновление базы.'); on0.id = 'vfOld'; res.appendChild(on0); }
        var cnt = el('p', 'vf-count', list.length ? 'Подходит: ' + many(list.length, 'заведение', 'заведения', 'заведений') : ''); cnt.id = 'vfCount'; res.appendChild(cnt);
        var tp = $('vfTop'); tp.textContent = list.length ? 'Подходит: ' + many(list.length, 'заведение', 'заведения', 'заведений') + '  ↓' : 'Ничего не подошло — уберите условие'; tp.classList.toggle('none', !list.length);
        if (!list.length) { var em = el('div', 'ppl-empty'); em.id = 'vfEmpty'; em.appendChild(el('i', '', '🍽')); em.appendChild(document.createTextNode('Таких заведений пока нет. Уберите одно из условий' + (!fq.all && myCity() ? ' или включите поиск во всех городах' : '') + '.')); res.appendChild(em); return; }
        list.forEach(function (s, i) {
          var v = s.venue || {}, r = el('button', 'vf-card' + (s.busy ? ' busy' : '')); r.type = 'button'; r.setAttribute('data-id', s.id); r.style.animationDelay = Math.min(i * 0.04, 0.4) + 's';
          var pic = el('span', 'vf-pic'); if (s.photo) { var im = el('img'); im.alt = ''; im.loading = 'lazy'; im.src = s.photo; im.onerror = function () { pic.textContent = (s.name || 'З').charAt(0).toUpperCase(); }; pic.appendChild(im); } else { pic.textContent = (s.name || 'З').charAt(0).toUpperCase(); } r.appendChild(pic);
          var t = el('span', 'vf-t'); t.appendChild(el('b', '', s.name)); t.appendChild(el('span', '', [s.city, s.area].filter(Boolean).join(' · ')));
          var facts = []; if (v.seats) { facts.push(num(v.seats) + ' мест'); } if (v.banquet) { facts.push('банкет до ' + num(v.banquet)); } if (v.bprice) { facts.push('от ' + num(v.bprice) + ' ' + cur(v.bcur) + ' на гостя'); } if (v.chk) { facts.push(CHK[v.chk].toLowerCase()); }
          if (facts.length) { t.appendChild(el('strong', '', facts.join(' · '))); }
          if (fq.day && !list.old) { t.appendChild(el('u', s.busy ? 'vf-busy' : 'vf-free', s.busy ? 'занято на эту дату' : 'дата свободна')); }
          var tags = []; if (fq.event) { tags.push(label('events', fq.event)); } fq.need.forEach(function (k) { tags.push(anyLabel(k.split(':')[1])); }); (v.cuisine || []).slice(0, 2).forEach(function (c2) { var l = label('cuisine', c2); if (l && tags.indexOf(l) < 0) { tags.push(l); } });
          if (tags.length) { var tr = el('span', 'vf-tags'); tags.slice(0, 5).forEach(function (x) { tr.appendChild(el('i', '', x)); }); t.appendChild(tr); }
          r.appendChild(t); r.appendChild(el('em', '', '›'));
          r.addEventListener('click', function () { r.disabled = true; SRV.shopById(s.id).then(function (p) { r.disabled = false; if (!p) { toast('Страница не найдена.'); return; } fp.hidden = true; var cm = document.getElementById('comm'); if (cm) { cm.hidden = true; } window.APP_BIZ.view(p); }, function () { r.disabled = false; toast('Не получилось открыть. Проверьте связь.'); }); });
          res.appendChild(r);
        });
      }, function (e) { if (seq !== fseq) { return; } res.textContent = ''; res.appendChild(el('p', 'ppl-wait', e && e.noFn ? 'Подбор заведения появится после обновления базы.' : 'Не получилось загрузить. Проверьте связь.')); });
    }, 250);
  }
  /* голос и текст: «ресторан на 200 мест для свадьбы с парковкой» → готовые условия подбора */
  function voice(text) {
    var s = ' ' + String(text || '').toLowerCase().replace(/ё/g, 'е') + ' ';
    if (!/(ресторан|кафе|чайхан|банкет|заведени|зал[аеу]?\s|свадьб|свадеб|помин|садак|юбиле|корпоратив|кейтеринг|выездн|фуршет|сюннет|суннет)/.test(s)) { return null; }
    var q = { guests: 0, event: '', need: [], cuisine: [] }, m = /(?:на|от|до|для)\s+(\d{1,4})\s*(?:мест|человек|чел|гост|персон|посадоч)/.exec(s) || /(\d{2,4})\s*(?:мест|человек|гост|персон)/.exec(s); if (m) { q.guests = Math.min(5000, +m[1]); }
    var EV = [['wedding', /свадьб|свадеб|\sтой\s|\sтоя\s/], ['birthday', /день рождени|дня рождени|днюх/], ['kids', /детск\S* праздник|детский день/], ['jubilee', /юбиле/], ['corp', /корпоратив/], ['grad', /выпускн/], ['sunnet', /сюннет|суннет|обрезани/], ['memorial', /помин/], ['sadaka', /садак/], ['newyear', /новый год|нового года|новогод/], ['whole', /весь зал|целиком|весь ресторан|все кафе|закрыть/]];
    EV.forEach(function (x) { if (!q.event && x[1].test(s)) { q.event = x[0]; } });
    var ND = [['feats:parking', /парковк|стоянк/], ['feats:cabins', /кабинк|кабин\s|отдельн\S* комнат/], ['feats:kidsroom', /детск\S* комнат|детск\S* зон/], ['feats:terrace', /террас|веранд|топчан|на улице/], ['feats:music', /жив\S* музык|музыкант/], ['feats:stage', /сцен|тамад/], ['feats:prayer', /намаз/], ['feats:smoking', /курящ|для курени/], ['extra:halal', /халял/], ['extra:outside', /выездн\S* (банкет|ресторан|обслуж)|с выездом|на выезд|во двор|у себя дома|к себе/], ['extra:fieldkitchen', /выездн\S* кухн/], ['extra:officelunch', /обед\S* (для|в) (офис|организ|сотрудник)|кейтеринг|питание (для|в) (офис|организ|сотрудник)/], ['extra:officedinner', /ужин\S* (для|в) (офис|организ|сотрудник)/], ['extra:buffet', /фуршет|кофе.?брейк/], ['extra:allday', /круглосуточ/]];
    ND.forEach(function (x) { if (x[1].test(s)) { q.need.push(x[0]); } });
    var CU = [['turkmen', /туркменск/], ['uzbek', /узбекск/], ['turkish', /турецк/], ['euro', /европейск/], ['caucasus', /кавказск|грузинск/], ['sushi', /суши|ролл/], ['pizza', /пицц/]];
    CU.forEach(function (x) { if (x[1].test(s)) { q.cuisine.push(x[0]); } });
    /* одно слово «ресторан» или «пицца» — это обычный поиск по полкам; подбор включается, когда есть гости, событие или «что нужно» */
    if (!q.guests && !q.event && !q.need.length) { return null; }
    var parts = []; if (q.event) { parts.push(label('events', q.event).toLowerCase()); } if (q.guests) { parts.push('от ' + q.guests + ' гостей'); } q.need.forEach(function (k) { parts.push(anyLabel(k.split(':')[1]).toLowerCase()); }); q.cuisine.forEach(function (c2) { parts.push(label('cuisine', c2).toLowerCase() + ' кухня'); });
    q.say = 'Подбираю заведение: ' + parts.join(', ') + '.'; return q;
  }
  window.APP_VENUE = { changed: function () { return on && JSON.stringify(d) !== orig; }, settle: function () { orig = JSON.stringify(d); }, drop: function () { forId = null; }, form: form, need: need, save: save, view: view, sets: SETS, label: label, find: openFind, voice: voice, back: function () { if (fp && !fp.hidden) { fp.hidden = true; return true; } return false; } };
}());
