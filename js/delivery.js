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
  function line(d, p) { var z = d.zones || {}; return ZONES(p).filter(function (x) { return z[x[0]] && z[x[0]].on; }).map(function (x) { var o = z[x[0]]; return SHORT[x[0]] + (x[0] === 'out' ? ' до ' + o.km + ' км' : '') + ' — ' + money(o.price, d.cur); }); }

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
      if (food(shop) && typeof shop.lat !== 'number') { body.appendChild(el('p', 'brg-warn', 'Для зоны «За город» отметьте своё заведение на карте: страница → «Адрес». Без точки расстояние не посчитать.')); }
      body.appendChild(el('p', 'brg-rule', 'Доставку покупатель оплачивает вам или вашему курьеру при получении. Приложение денег не принимает.'));
      var note = el('p', 'brg-note'); note.id = 'dlvNote'; note.setAttribute('role', 'status'); body.appendChild(note);
      var acts = el('div', 'brg-acts'), ok = el('button', 'pf-main', 'Сохранить'); ok.type = 'button'; ok.id = 'dlvSave'; acts.appendChild(ok); body.appendChild(acts);
      ok.addEventListener('click', function () {
        var z = {}, bad = '';
        Object.keys(st).forEach(function (k) { var o = st[k]; if (!o.on || bad) { return; } if (o.price === '' || isNaN(Number(o.price))) { bad = 'Укажите цену для зоны «' + ZONES(shop).filter(function (x) { return x[0] === k; })[0][1] + '». Бесплатно — поставьте 0.'; rows[k].pi.focus(); return; } if (k === 'out' && !(Number(o.km) >= 1 && Number(o.km) <= 100)) { bad = 'За город: укажите расстояние от 1 до 100 км.'; return; } z[k] = { on: true, price: Number(o.price) }; if (k === 'out') { z[k].km = Number(o.km); } });
        if (bad) { note.textContent = bad; return; } ok.disabled = true; note.textContent = 'Сохраняем…';
        SRV.deliverySet(shop.id, z, cur).then(function () { delete cache[shop.id]; toast(Object.keys(z).length ? 'Доставка сохранена. Покупатели увидят её на вашей странице.' : 'Доставка выключена.'); setP.hidden = true; refresh(shop); if (window.APP_WEBSET && window.APP_WEBSET.shown && window.APP_WEBSET.shown()) { setup(shop); } }, function (e) { ok.disabled = false; note.textContent = e && e.noFn ? 'Доставка включится после обновления базы.' : ((e && e.message) || 'Не получилось сохранить: нет связи.'); });
      });
    });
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
  window.APP_DELIVERY = { paint: paint, setup: setup, on: live, of: load, zones: ZONES, food: food, money: money };
})();
