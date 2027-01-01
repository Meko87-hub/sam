/* Мои заказы для проверки: я покупатель — еда, бронь, банкет, запись и товары из корзины; и у меня заказали товар */
(function () {
  var d = JSON.parse(localStorage.getItem('fake.db')), u = (JSON.parse(localStorage.getItem('sam.session') || 'null') || {}).id, M = 60000, now = Date.now(), at = function (m) { return new Date(now + m * M).toISOString(); };
  d.dine_orders = d.dine_orders || []; var n = 500;
  function O(x) { n += 1; d.dine_orders.push(Object.assign({ id: n, num: n - 460, shop: 'shA', shop_name: 'Кафе «Айна»', buyer: u, kind: 'pickup', guests: 0, note: '', why: '', zone: '', lines: [], want_at: null, stars: 0 }, x)); }
  function l(t, p, q) { return { title: t, price: p, cur: 'KZT', qty: q || 1, portion: '' }; }
  O({ status: 'new', lines: [l('Плов', 3000, 2), l('Чай с мятой', 600)], created_at: at(-3), status_at: at(-3), expires_at: at(7) });
  O({ status: 'accepted', kind: 'table', guests: 4, zone: 'Терраса', want_at: at(150), created_at: at(-200), status_at: at(-190), expires_at: at(-180), note: 'Столик у окна' });
  O({ status: 'ready', lines: [l('Пирог с ягодами', 2200)], created_at: at(-50), status_at: at(-5), expires_at: at(-40) });
  O({ status: 'accepted', kind: 'event', guests: 60, want_at: at(60 * 24 * 5), created_at: at(-2000), status_at: at(-1900), expires_at: at(500), ev: { event: 'wedding', outside: false, budget: 9000, cur: 'KZT' } });
  O({ status: 'done', lines: [l('Манты', 2600), l('Салат', 1400)], created_at: at(-3000), status_at: at(-2950), expires_at: at(-2990) });
  O({ status: 'done', lines: [l('Суп дня', 1800, 2)], created_at: at(-6000), status_at: at(-5950), expires_at: at(-5990), stars: 5 });
  O({ status: 'cancelled', why: 'изменились планы', lines: [l('Плов', 3000)], created_at: at(-9000), status_at: at(-8990), expires_at: at(-8980) });
  d.orders = d.orders || [];
  function G(id, buyer, seller, status, items, m, stars) { d.orders.push({ id: id, buyer: buyer, seller: seller, shop: null, status: status, items: items, created_at: at(m), status_at: at(m + 5), reply: '', stars: stars || 0, note: '' }); }
  G('og1', u, 'p2', 'new', [{ post: 'x1', title: 'Кроссовки беговые', price: 24000, cur: 'KZT', q: 1 }], -30);
  G('og2', u, 'p3', 'ok', [{ post: 'x2', title: 'Чехол для телефона', price: 3500, cur: 'KZT', q: 2 }, { post: 'x3', title: 'Зарядка', price: 6000, cur: 'KZT', q: 1 }], -400);
  G('og3', u, 'p2', 'done', [{ post: 'x4', title: 'Настольная лампа', price: 12000, cur: 'KZT', q: 1 }], -7000);
  G('og4', 'p3', u, 'new', [{ post: 'x5', title: 'Toyota Corolla, 2018', price: 6100000, cur: 'KZT', q: 1 }], -15);
  localStorage.setItem('fake.db', JSON.stringify(d)); return d.dine_orders.length + d.orders.length;
})()
