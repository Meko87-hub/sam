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
    extra: { title: 'Ещё', view: 'Ещё', cls: 'green', list: [['halal', 'Халяль'], ['breakfast', 'Завтраки'], ['allday', 'Круглосуточно'], ['delivery', 'Своя доставка'], ['takeaway', 'С собой']] }
  };
  var CHK = ['', 'Бюджетно', 'Средние цены', 'Премиум'], ORDER = ['events', 'feats', 'cuisine', 'extra'];
  function blank() { return { nohall: false, seats: 0, banquet: 0, events: [], feats: [], cuisine: [], extra: [], chk: 0, bprice: 0, bcur: 'TMT' }; }
  function many(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function cur(c) { return !c || c === 'TMT' ? 'ман.' : c; }
  function label(set, code) { var r = SETS[set].list.filter(function (x) { return x[0] === code; })[0]; return r ? r[1] : ''; }
  var d = blank(), on = false, forId = null, built = false;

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
    ((window.APP_FORMS && window.APP_FORMS.currencies) || ['TMT', 'USD', 'EUR', 'RUB']).forEach(function (x) { var o = document.createElement('option'); o.value = x; o.textContent = x; $('vnBcur').appendChild(o); });
    digits($('vnSeats'), 4); digits($('vnBanq'), 4); digits($('vnBprice'), 7); $('vnBcur').addEventListener('change', read);
    $('vnNoHall').addEventListener('click', function () { d.nohall = !d.nohall; paint(); if (window.APP_BIZ && window.APP_BIZ.progress) { window.APP_BIZ.progress(); } });
  }
  function read() { d.seats = parseInt($('vnSeats').value, 10) || 0; d.banquet = parseInt($('vnBanq').value, 10) || 0; d.bprice = parseInt($('vnBprice').value, 10) || 0; d.bcur = $('vnBcur').value || 'TMT'; if (d.seats) { $('bzVenue').classList.remove('need'); } if (window.APP_BIZ && window.APP_BIZ.progress) { window.APP_BIZ.progress(); } }
  function paint() {
    if (!built) { return; }
    $('vnSeats').value = d.seats ? String(d.seats) : ''; $('vnBanq').value = d.banquet ? String(d.banquet) : ''; $('vnBprice').value = d.bprice ? String(d.bprice) : '';
    $('vnBcur').value = d.bcur || 'TMT'; if ($('vnBcur').value !== d.bcur) { $('vnBcur').value = 'TMT'; }
    $('vnNoHall').classList.toggle('on', d.nohall); $('vnNoHall').setAttribute('aria-checked', d.nohall ? 'true' : 'false');
    $('vnSeats').disabled = d.nohall; $('vnBanq').disabled = d.nohall; $('vnForm').classList.toggle('nohall', d.nohall); if (d.nohall) { $('bzVenue').classList.remove('need'); }
    ORDER.forEach(function (k) {
      var row = $('vnSet_' + k); row.textContent = '';
      SETS[k].list.forEach(function (x) { var b = el('button', 'vn-chip' + (d[k].indexOf(x[0]) >= 0 ? ' on' : ''), x[1]); b.type = 'button'; b.setAttribute('data-c', x[0]); b.setAttribute('aria-pressed', d[k].indexOf(x[0]) >= 0 ? 'true' : 'false'); b.addEventListener('click', function () { var i = d[k].indexOf(x[0]); if (i >= 0) { d[k].splice(i, 1); } else { d[k].push(x[0]); } paint(); }); row.appendChild(b); });
    });
    var cr = $('vnChk'); cr.textContent = ''; [1, 2, 3].forEach(function (n) { var b = el('button', 'vn-chip' + (d.chk === n ? ' on' : ''), CHK[n]); b.type = 'button'; b.setAttribute('data-c', n); b.addEventListener('click', function () { d.chk = d.chk === n ? 0 : n; paint(); }); cr.appendChild(b); });
  }
  /* анкету открыли или сменили вид дела: блок виден только заведениям с едой */
  function form(isFood, shopId) {
    var box = $('bzVenue'); if (!box) { return; } on = !!(isFood && OK); box.hidden = !on; renum(); if (!on) { return; }
    build();
    if (forId !== (shopId || 'new')) {
      forId = shopId || 'new'; d = blank(); try { d.bcur = window.localStorage.getItem('biz.cur') || 'TMT'; } catch (e) { d.bcur = 'TMT'; } paint();
      if (shopId) { var id = shopId; SRV.shopVenue(id).then(function (r) { if (forId !== id || !r) { return; } var b = blank(), k; for (k in b) { if (r[k] !== undefined && r[k] !== null) { b[k] = r[k]; } } d = b; paint(); }).catch(function (e) { if (e && e.noFn) { OK = false; on = false; box.hidden = true; renum(); } }); }
    } else { paint(); }
  }
  function need() { return on && !d.nohall && !d.seats ? 'Укажите, сколько у вас посадочных мест, или отметьте, что зала нет.' : ''; }
  function save(shopId) { if (!on || !shopId) { return Promise.resolve(); } var copy = JSON.parse(JSON.stringify(d)); forId = shopId; return SRV.shopVenueSet(shopId, copy).then(function (r) { cache[shopId] = r || copy; }).catch(function (e) { if (!(e && e.noFn)) { throw e; } }); }

  /* ---------- страница ---------- */
  var cache = {};
  function draw(v) {
    var box = $('bvVenue'); if (!box) { return; } box.textContent = '';
    var has = v && (v.seats || v.banquet || v.bprice || v.chk || v.nohall || ORDER.some(function (k) { return (v[k] || []).length; }));
    if (!has) { box.hidden = true; return; }
    var tiles = el('div', 'vn-tiles');
    var tile = function (big, small) { var t = el('div', 'vn-tile'); t.appendChild(el('b', big.length > 8 ? 'long' : '', big)); t.appendChild(el('span', '', small)); tiles.appendChild(t); };
    if (v.seats) { tile(num(v.seats), many(v.seats, 'место', 'места', 'мест').replace(/^\d+\s/, '') + ' в зале'); }
    if (v.banquet) { tile('до ' + num(v.banquet), 'гостей на банкет'); }
    if (v.bprice) { tile('от ' + num(v.bprice) + ' ' + cur(v.bcur), 'банкет на гостя'); }
    if (v.chk) { tile(CHK[v.chk], 'уровень цен'); }
    if (v.nohall && !v.seats) { tile('Без зала', 'с собой и доставка'); }
    if (tiles.children.length) { box.appendChild(tiles); }
    ORDER.forEach(function (k) {
      var list = (v[k] || []).map(function (c) { return label(k, c); }).filter(Boolean); if (!list.length) { return; }
      /* в том же порядке, что в анкете */
      var order = SETS[k].list.map(function (x) { return x[1]; }); list.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
      var g = el('div', 'vn-vgroup'); g.appendChild(el('span', 'vn-cap', SETS[k].view)); var row = el('div', 'vn-chips view ' + SETS[k].cls); list.forEach(function (t) { row.appendChild(el('i', 'vn-chip on', t)); }); g.appendChild(row); box.appendChild(g);
    });
    box.hidden = false;
  }
  function view(p, isFood, real) {
    var box = $('bvVenue'); if (!box) { return; } box.hidden = true; box.textContent = '';
    if (!OK || !isFood || !real || !p || !p.id) { return; }
    if (cache[p.id]) { draw(cache[p.id]); }
    SRV.shopVenue(p.id).then(function (r) { cache[p.id] = r || null; if ($('bizView').hidden || box.getAttribute('data-shop') !== String(p.id)) { return; } draw(r); }).catch(function (e) { if (e && e.noFn) { OK = false; } });
    box.setAttribute('data-shop', String(p.id));
  }
  window.APP_VENUE = { form: form, need: need, save: save, view: view, sets: SETS, label: label };
}());
