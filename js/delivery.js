/* Доставка, шаг 1: продавец включает зоны и ставит цены; на странице видно, куда и за сколько он доставляет.
   Зоны: по своему городу, по региону, по стране, в другие страны; у страниц с едой — по городу и «за город до N км» (не больше 100).
   Деньги приложение не принимает: доставку оплачивают продавцу или курьеру. Нужен файл базы 93. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, cache = {}, setP = null;
  function el(t, c, x) { var n = document.createElement(t); if (c) { n.className = c; } if (x !== undefined && x !== null) { n.textContent = x; } return n; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function live() { return !!(SRV && SRV.available && SRV.available() && SRV.deliveryOf); }
  function food(p) { return (p.places || []).some(function (k) { return /^food:/.test(k); }); }
  function curName(c) { return window.APP_REGION && window.APP_REGION.sign ? window.APP_REGION.sign(c) : c; }
  function money(n, c) { return Number(n) === 0 ? 'бесплатно' : String(Math.round(n * 100) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + curName(c); }
  function ZONES(p) { var city = p.city || 'моему городу'; return food(p) ? [['city', 'По городу', 'Курьер привозит по адресу в городе ' + city + '.'], ['out', 'За город', 'На дачу, на природу, в соседний посёлок. Расстояние считается по прямой от вашей точки на карте.']] : [['city', 'По городу', 'По адресу в городе ' + city + '.'], ['region', 'По региону', 'В другие города и сёла вашего региона.'], ['country', 'По стране', p.country ? 'В любой город страны: ' + p.country + '.' : 'В любой город вашей страны.'], ['world', 'В другие страны', 'Почтой или транспортной компанией за границу.']]; }
  var SHORT = { city: 'по городу', out: 'за город', region: 'по региону', country: 'по стране', world: 'в другие страны' };
  function load(id, force) { if (!live()) { return Promise.resolve(null); } if (cache[id] && !force) { return Promise.resolve(cache[id]); } return SRV.deliveryOf(id).then(function (d) { cache[id] = d; return d; }, function () { return null; }); }
  function sum(n, c) { return String(Math.round(n * 100) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + curName(c); }
  function line(d, p) { var z = d.zones || {}, l = ZONES(p).filter(function (x) { return z[x[0]] && z[x[0]].on; }).map(function (x) { var o = z[x[0]]; return SHORT[x[0]] + (x[0] === 'out' ? ' до ' + o.km + ' км' : '') + ' — ' + money(o.price, d.cur); }); if (l.length && Number(d.min) > 0) { l.push('заказ от ' + sum(d.min, d.cur)); } if (l.length && Number(d.free) > 0) { l.push('бесплатно от ' + sum(d.free, d.cur)); } return l; }

  /* ---------- хозяин: зоны и цены ---------- */
  function setup(shop) {
    if (!shop || !shop.id) { return; }
    if (!setP) { setP = el('section', 'cartp brg dlv'); setP.id = 'dlvSet'; setP.hidden = true; setP.setAttribute('role', 'dialog'); setP.setAttribute('aria-modal', 'true'); setP.setAttribute('aria-label', 'Доставка');
      var h = el('div', 'cartp-head'), x = el('button', 'icon-btn brg-x'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.500"></path></svg>'; x.addEventListener('click', function () { setP.hidden = true; }); h.appendChild(x);
      var t = el('div', 'cartp-ttl'); t.appendChild(el('strong', '', 'Доставка')); t.appendChild(el('span', '', 'Куда вы доставляете и за сколько')); h.appendChild(t); setP.appendChild(h); var bd = el('div', 'cartp-body brg-body'); setP.appendChild(bd); setP._body = bd; document.body.appendChild(setP); }
    var body = setP._body; body.textContent = ''; body.appendChild(el('p', 'cartp-note', 'Загружаем…')); setP.hidden = false;
    load(shop.id, true).then(function (d) {
      body.textContent = '';
      if (d === null) { var n = el('div', 'cartp-empty'); n.appendChild(el('strong', '', 'Доставка включится после обновления базы')); n.appendChild(el('p', '', 'Нужен файл базы 93.')); body.appendChild(n); return; }
      var R = window.APP_REGION, cur = d.cur || (R && shop.country ? R.curOf(shop.country) : (R ? R.cur() : 'USD')), st = {}, rows = {};
      body.appendChild(el('p', 'dlv-lead', food(shop) ? 'Еду доставляют по городу и за город не дальше 100 км. Включите то, что делаете на самом деле: выключенное покупателю не предлагается.' : 'Включите только те зоны, куда вы на самом деле отправляете. Выключенное покупателю не предлагается, и заказ оттуда не придёт.'));
      ZONES(shop).forEach(function (z) {
        var o = (d.zones || {})[z[0]] || {}; st[z[0]] = { on: !!o.on, price: o.on ? String(o.price) : '', km: o.km ? String(o.km) : '' };
        var r = el('div', 'dlv-zone' + (st[z[0]].on ? ' on' : '')); r.setAttribute('data-z', z[0]); var top = el('label', 'dlv-top'), sw = el('input'); sw.type = 'checkbox'; sw.className = 'dlv-sw'; sw.checked = st[z[0]].on; sw.setAttribute('aria-label', z[1]);
        var tt = el('span', 'dlv-tt'); tt.appendChild(el('b', '', z[1])); tt.appendChild(el('small', '', z[2])); top.appendChild(tt); top.appendChild(sw); r.appendChild(top);
        var f = el('div', 'dlv-f'), pl = el('label', 'dlv-in'); pl.appendChild(el('span', '', 'Цена доставки')); var pi = el('input'); pi.type = 'text'; pi.inputMode = 'decimal'; pi.maxLength = 9; pi.placeholder = '0 — бесплатно'; pi.value = st[z[0]].price; pi.className = 'dlv-price'; pl.appendChild(pi); pl.appendChild(el('em', '', curName(cur))); f.appendChild(pl);
        pi.addEventListener('input', function () { pi.value = pi.value.replace(',', '.').replace(/[^\d.]/g, ''); st[z[0]].price = pi.value; });
        if (z[0] === 'out') { var kl = el('label', 'dlv-in'); kl.appendChild(el('span', '', 'Не дальше')); var ki = el('input'); ki.type = 'text'; ki.inputMode = 'numeric'; ki.maxLength = 3; ki.placeholder = 'до 100'; ki.value = st.out.km; ki.className = 'dlv-km'; kl.appendChild(ki); kl.appendChild(el('em', '', 'км')); f.appendChild(kl); ki.addEventListener('input', function () { ki.value = ki.value.replace(/\D/g, ''); st.out.km = ki.value; }); }
        r.appendChild(f); sw.addEventListener('change', function () { st[z[0]].on = sw.checked; r.classList.toggle('on', sw.checked); if (sw.checked) { pi.focus(); } }); rows[z[0]] = { r: r, pi: pi }; body.appendChild(r);
      });
      /* правила (файл 95): минимальный заказ и «бесплатно от суммы». Оба необязательны */
      var mi = null, fi = null;
      if (d.rules) {
        var rb = el('div', 'dlv-zone on dlv-rules'); var rt = el('div', 'dlv-top'), rtt = el('span', 'dlv-tt'); rtt.appendChild(el('b', '', 'Сумма заказа')); rtt.appendChild(el('small', '', 'Чтобы не везти маленький заказ далеко и чтобы покупатель брал больше. Можно оставить пустым.')); rt.appendChild(rtt); rb.appendChild(rt);
        var rf = el('div', 'dlv-f'), num = function (id, label, v) { var l = el('label', 'dlv-in'); l.appendChild(el('span', '', label)); var i = el('input'); i.type = 'text'; i.inputMode = 'decimal'; i.maxLength = 10; i.placeholder = 'не задано'; i.id = id; i.value = Number(v) > 0 ? String(v) : ''; i.addEventListener('input', function () { i.value = i.value.replace(',', '.').replace(/[^\d.]/g, ''); }); l.appendChild(i); l.appendChild(el('em', '', curName(cur))); rf.appendChild(l); return i; };
        mi = num('dlvMin', 'Доставляю при заказе от', d.min); fi = num('dlvFree', 'Бесплатно при заказе от', d.free); rb.appendChild(rf); body.appendChild(rb);
      }
      if (food(shop) && typeof shop.lat !== 'number') { body.appendChild(el('p', 'brg-warn', 'Для зоны «За город» отметьте своё заведение на карте: страница → «Адрес». Без точки расстояние не посчитать.')); }
      body.appendChild(el('p', 'brg-rule', 'Доставку покупатель оплачивает вам или вашему курьеру при получении. Приложение денег не принимает.'));
      var note = el('p', 'brg-note'); note.id = 'dlvNote'; note.setAttribute('role', 'status'); body.appendChild(note);
      var acts = el('div', 'brg-acts'), ok = el('button', 'pf-main', 'Сохранить'); ok.type = 'button'; ok.id = 'dlvSave'; acts.appendChild(ok); body.appendChild(acts);
      ok.addEventListener('click', function () {
        var z = {}, bad = '';
        Object.keys(st).forEach(function (k) { var o = st[k]; if (!o.on || bad) { return; } if (o.price === '' || isNaN(Number(o.price))) { bad = 'Укажите цену для зоны «' + ZONES(shop).filter(function (x) { return x[0] === k; })[0][1] + '». Бесплатно — поставьте 0.'; rows[k].pi.focus(); return; } if (k === 'out' && !(Number(o.km) >= 1 && Number(o.km) <= 100)) { bad = 'За город: укажите расстояние от 1 до 100 км.'; return; } z[k] = { on: true, price: Number(o.price) }; if (k === 'out') { z[k].km = Number(o.km); } });
        var mn = mi ? Number(mi.value) || 0 : 0, fr = fi ? Number(fi.value) || 0 : 0; if (!bad && mn && fr && fr < mn) { bad = '«Бесплатно от» не может быть меньше минимального заказа.'; fi.focus(); }
        if (bad) { note.textContent = bad; return; } ok.disabled = true; note.textContent = 'Сохраняем…';
        SRV.deliverySet(shop.id, z, cur).then(function () { return mi ? SRV.deliveryRules(shop.id, mn, fr) : null; }).then(function () { delete cache[shop.id]; toast(Object.keys(z).length ? 'Доставка сохранена. Покупатели увидят её на вашей странице.' : 'Доставка выключена.'); setP.hidden = true; refresh(shop); if (window.APP_WEBSET && window.APP_WEBSET.shown && window.APP_WEBSET.shown()) { setup(shop); } }, function (e) { ok.disabled = false; note.textContent = e && e.noFn ? 'Доставка включится после обновления базы.' : ((e && e.message) || 'Не получилось сохранить: нет связи.'); });
      });
    });
  }

  /* ---------- покупатель: куда привезти (шаг 2) ---------- */
  var ZNAME = { city: 'по городу', out: 'за город', region: 'по региону', country: 'по стране', world: 'в другую страну' };
  var A = null, quote = null, qTimer = null, qSeq = 0;
  function mine() { var m = window.APP_ME && window.APP_ME.card ? window.APP_ME.card() : {}; return { city: m.city || '', country: '' }; }
  /* страна не спрашивается: её видно по городу. Сначала ищем город в стране продавца, потом в остальных */
  function landOf(city, page) { var W = window.APP_WORLD, own = (page && page.country) || ''; if (!W || !String(city || '').trim()) { return own; } if (own && W.city(own, city)) { return own; } return W.countryOfCity(city) || own; }
  function addr() { if (A) { return A; } var s = null; try { s = JSON.parse(window.localStorage.getItem('dlv.addr') || 'null'); } catch (e) { s = null; } var m = mine(); A = { country: (s && s.country) || m.country, city: (s && s.city) || m.city, street: (s && s.street) || '', house: (s && s.house) || '', flat: (s && s.flat) || '', mark: (s && s.mark) || '', phone: '' }; return A; }
  /* адрес помнится на этом устройстве, чтобы не набирать его заново. Телефон и точка не запоминаются */
  function keep() { try { window.localStorage.setItem('dlv.addr', JSON.stringify({ country: A.country, city: A.city, street: A.street, house: A.house, flat: A.flat, mark: A.mark })); } catch (e) { /* закрыто */ } }
  function clean() { var a = addr(), o = {}; ['country', 'city', 'street', 'house', 'flat', 'mark', 'phone'].forEach(function (k) { var v = String(a[k] || '').trim(); if (v) { o[k] = v; } }); if (typeof a.lat === 'number') { o.lat = a.lat; o.lng = a.lng; } return o; }
  function form(box, page, onQuote, total, opt) {
    var a = addr(); box.textContent = ''; box.className = 'dlv-form'; quote = null; a.country = landOf(a.city, page);
    var inp = function (id, label, key, ph, max, cls, mode) { var w = el('label', 'dlv-fld' + (cls ? ' ' + cls : '')); w.appendChild(el('span', '', label)); var i = el('input'); i.type = 'text'; i.id = id; i.maxLength = max; i.placeholder = ph; i.value = a[key] || ''; i.autocomplete = 'off'; if (mode) { i.inputMode = mode; } i.addEventListener('input', function () { a[key] = i.value; if (key !== 'phone') { keep(); } if (key === 'city') { a.country = landOf(a.city, page); ask(600); } }); w.appendChild(i); return w; };
    var city = inp('dlvCity', 'Город или село', 'city', 'Например: ' + (page.city || 'ваш город'), 60), ci = city.lastChild, dl = el('datalist'); dl.id = 'dlvCities'; ci.setAttribute('list', 'dlvCities'); city.appendChild(dl);
    var fill = function () { var W = window.APP_WORLD; dl.textContent = ''; if (!W || !W.cities) { return; } var land = a.country || page.country || ''; (W.cities(land, ci.value, 8) || []).forEach(function (c) { var o = el('option'); o.value = c.ru || c; dl.appendChild(o); }); }; ci.addEventListener('input', fill); fill(); box.appendChild(city);
    var row = el('div', 'dlv-row'); row.appendChild(inp('dlvStreet', 'Улица', 'street', 'Название улицы', 80, 'wide')); row.appendChild(inp('dlvHouse', 'Дом', 'house', '12', 20)); row.appendChild(inp('dlvFlat', 'Кв. / офис', 'flat', '7', 20)); box.appendChild(row);
    box.appendChild(inp('dlvMark', 'Ориентир для курьера', 'mark', 'У аптеки, синие ворота, второй подъезд…', 120));
    var g = el('div', 'dlv-geo'), gb = el('button', 'pf-ghost', 'Показать, где я'); gb.type = 'button'; gb.id = 'dlvGeo'; var gs = el('span', 'dlv-geo-s'); gs.id = 'dlvGeoS'; g.appendChild(gb); g.appendChild(gs); box.appendChild(g);
    var geoDraw = function () { var on = typeof a.lat === 'number'; gb.textContent = on ? 'Убрать точку' : 'Показать, где я'; gs.textContent = on ? 'Точка поставлена: курьер увидит её на карте.' : 'По желанию. Точка помогает курьеру и нужна для доставки за город.'; g.classList.toggle('on', on); }; geoDraw();
    gb.addEventListener('click', function () {
      if (typeof a.lat === 'number') { delete a.lat; delete a.lng; geoDraw(); ask(0); return; }
      if (!navigator.geolocation) { gs.textContent = 'Это устройство не умеет показывать место. Опишите его в ориентире.'; return; }
      gb.disabled = true; gs.textContent = 'Определяю место…';
      navigator.geolocation.getCurrentPosition(function (p) { gb.disabled = false; a.lat = Math.round(p.coords.latitude * 1e5) / 1e5; a.lng = Math.round(p.coords.longitude * 1e5) / 1e5; geoDraw(); ask(0); }, function () { gb.disabled = false; gs.textContent = 'Не получилось: разрешите приложению доступ к месту или опишите его в ориентире.'; }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    });
    if (!(opt && opt.phone === false)) { var ph = inp('dlvPhone', 'Телефон для курьера (по желанию)', 'phone', 'Курьер может позвонить и в приложении', 20, '', 'tel'); box.appendChild(ph); box.appendChild(el('small', 'dlv-phn', 'Номер увидит только продавец. Через 7 дней после доставки он стирается.')); }
    var ql = el('p', 'dlv-quote'); ql.id = 'dlvQuote'; ql.setAttribute('role', 'status'); box.appendChild(ql);
    function show(q) { quote = q; ql.className = 'dlv-quote' + (q && q.zone ? ' ok' : (q ? ' no' : '')); ql.textContent = !q ? 'Считаю доставку…' : (q.zone ? 'Доставка ' + ZNAME[q.zone] + (q.km ? ', ' + q.km + ' км' : '') + ': ' + money(q.price, q.cur) + (q.gift && Number(q.base) > 0 ? ' — заказ от ' + sum(q.free, q.cur) : '') + (Number(q.more) > 0 ? '. Ещё на ' + sum(q.more, q.cur) + ' — и доставка бесплатно' : '') : (Number(q.need) > 0 ? 'Доставка при заказе от ' + sum(q.min, q.cur) + '. Добавьте ещё на ' + sum(q.need, q.cur) + ' или заберите сами.' : q.why)); if (onQuote) { onQuote(q); } }
    function ask(wait) { window.clearTimeout(qTimer); var my = (qSeq += 1); show(null); qTimer = window.setTimeout(function () { SRV.deliveryQuote(page.id, clean(), total ? total() : 0).then(function (q) { if (my !== qSeq) { return; } show(q || { zone: '', why: 'Доставка включится после обновления базы.' }); }, function () { if (my === qSeq) { show({ zone: '', why: 'Не получилось посчитать доставку: нет связи.' }); } }); }, wait); }
    ask(0);
  }
  /* строка адреса для заказа: покупателю и продавцу */
  function where(o, owner) {
    var d = o && o.deliv; if (!d) { return null; } var w = el('div', 'dlv-where');
    w.appendChild(el('b', '', [[d.street, d.house].filter(Boolean).join(' '), d.flat ? 'кв. ' + d.flat : '', d.city].filter(Boolean).join(', ') || 'Точка на карте'));
    if (d.mark) { w.appendChild(el('span', '', 'Ориентир: ' + d.mark)); }
    w.appendChild(el('span', 'dlv-pr', (owner ? 'Возьмите с покупателя за доставку — ' : 'Доставка ') + (ZNAME[o.deliv_zone] || '') + (d.km ? ', ' + d.km + ' км' : '') + ': ' + money(o.deliv_price || 0, (o.lines && o.lines[0] && o.lines[0].cur) || '')));
    if (owner && o.buyer && o.buyer.id && (o.status === 'new' || o.status === 'accepted' || o.status === 'ready')) {
      var who = { id: o.buyer.id, name: o.buyer.name, handle: o.buyer.handle }, bb = el('div', 'dlv-btns'), cb = el('button', 'pf-ghost dlv-call', 'Звонок в ДайФу'), wb = el('button', 'pf-ghost dlv-write', 'Написать'); cb.type = 'button'; wb.type = 'button';
      cb.addEventListener('click', function (e) { e.stopPropagation(); if (window.APP_CALL && window.APP_CALL.to) { window.APP_CALL.to(who, false); } });
      wb.addEventListener('click', function (e) { e.stopPropagation(); if (window.APP_CHAT && window.APP_CHAT.openWith) { var sp = document.getElementById('dnShop'); if (sp && !(window.APP_WEB && window.APP_WEB.on && window.APP_WEB.on())) { sp.hidden = true; } window.APP_CHAT.openWith(who); } });
      bb.appendChild(cb); bb.appendChild(wb); w.appendChild(bb);
    }
    if (owner && d.phone) { var t = el('a', 'dlv-tel', 'Позвонить: ' + d.phone); t.href = 'tel:' + d.phone.replace(/[^\d+]/g, ''); w.appendChild(t); }
    if (typeof d.lat === 'number') { var m = el('a', 'dlv-map', 'Открыть точку на карте'); m.href = 'https://www.openstreetmap.org/?mlat=' + d.lat + '&mlon=' + d.lng + '#map=17/' + d.lat + '/' + d.lng; m.target = '_blank'; m.rel = 'noopener'; w.appendChild(m); }
    return w;
  }

  /* ---------- на странице бизнеса: куда и за сколько доставляет ---------- */
  function box() { var a = document.getElementById('bvAbout'); if (!a) { return null; } var b = document.getElementById('bvDelivery'); if (!b) { b = el('div', 'dlv-card'); b.id = 'bvDelivery'; b.hidden = true; a.parentNode.insertBefore(b, a.nextSibling); } return b; }
  function paint(shop, own) {
    var bx = box(); if (!bx) { return; } bx.hidden = true; bx.textContent = ''; bx.removeAttribute('data-shop'); if (!shop || !shop.id || !live()) { return; }
    load(shop.id).then(function (d) {
      var v = window.APP_BIZ && window.APP_BIZ.viewing ? window.APP_BIZ.viewing() : shop; if (!v || v.id !== shop.id || d === null) { return; }
      own = own || !!(window.APP_BIZ && window.APP_BIZ.pages && window.APP_BIZ.pages().some(function (x) { return x.id === shop.id; }));
      var l = line(d, shop); if (!l.length && !own) { return; }
      bx.setAttribute('data-shop', shop.id); bx.className = 'dlv-card' + (own ? ' own' : '') + (l.length ? '' : ' none');
      var t = el('div', 'brg-ct'); t.appendChild(el('b', '', 'Доставка')); t.appendChild(el('span', '', l.length ? l.join(' · ') : 'Не настроена. Укажите, куда вы доставляете и за сколько.')); bx.appendChild(t);
      if (own) { var s = el('button', 'pf-ghost', l.length ? 'Изменить' : 'Настроить'); s.type = 'button'; s.id = 'bvDeliverySet'; s.addEventListener('click', function () { setup(shop); }); bx.appendChild(s); }
      bx.hidden = false;
    });
  }
  function refresh(shop) { var v = window.APP_BIZ && window.APP_BIZ.viewing ? window.APP_BIZ.viewing() : null; if (v && v.id === shop.id) { paint(v, true); } }
  window.APP_DELIVERY = { paint: paint, setup: setup, on: live, of: load, zones: ZONES, food: food, money: money, form: form, addr: clean, quote: function () { return quote; }, zname: ZNAME, sum: sum, where: where, has: function (d) { return !!d && !!d.zones && Object.keys(d.zones).length > 0; } };
})();
