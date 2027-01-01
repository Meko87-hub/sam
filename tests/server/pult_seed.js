/* Живой пульт для проверки: кафе (kind='cafe') или мастер (kind='master') на странице shM0 */
(function (kind) {
  var d = JSON.parse(localStorage.getItem('fake.db')), M = 60000, now = Date.now(), at = function (m) { return new Date(now + m * M).toISOString(); }, S = 'shM0', food = kind !== 'master';
  [['g1', 'Тимур', 'timur'], ['g2', 'Айна', 'aina'], ['g3', 'Марк', 'mark'], ['g4', 'Лейла', 'leila'], ['g5', 'Даниил', 'daniil']].forEach(function (x) { if (!d.people.some(function (p) { return p.id === x[0]; })) { d.people.push({ id: x[0], name: x[1], handle: x[2], city: '', about: '', photo: '', tags: [], seen_at: at(0), created_at: at(-9000) }); } });
  d.dine_cfg = {}; d.dine_book = {}; d.dine_evt = {}; d.dine_appt = {}; d.dine_orders = []; var n = 0;
  function O(x) { n += 1; d.dine_orders.push(Object.assign({ id: n, num: 40 + n, shop: S, shop_name: 'x', kind: 'pickup', guests: 0, note: '', why: '', zone: '', lines: [], want_at: null, stars: 0 }, x)); }
  function l(t, p, q, po) { return { title: t, price: p, cur: 'KZT', qty: q || 1, portion: po || '' }; }
  var P = d.shops.filter(function (s) { return s.id === S; })[0];
  if (food) {
    d.dine_cfg[S] = true; d.dine_book[S] = true; d.dine_evt[S] = true;
    d.shop_menu = [{ id: 'mn1', shop: S, title: 'Плов', sec: '', price: 3000, cur: 'KZT', portion: '', about: '', photo: '', off: false, pos: 1, created_at: at(-9000) }];
    O({ buyer: 'g3', status: 'done', lines: [l('Плов', 3000, 2)], created_at: at(-200), status_at: at(-160), expires_at: at(-190), stars: 5 });
    O({ buyer: 'g4', status: 'done', lines: [l('Суп дня', 1800), l('Чай', 500, 2)], created_at: at(-170), status_at: at(-130), expires_at: at(-160) });
    O({ buyer: 'g5', status: 'cancelled', why: 'изменились планы', lines: [l('Плов', 3000)], created_at: at(-120), status_at: at(-100), expires_at: at(-110) });
    O({ buyer: 'g3', status: 'accepted', lines: [l('Манты', 2600, 1, '5 штук'), l('Салат', 1400)], created_at: at(-20), status_at: at(-14), expires_at: at(-10) });
    O({ buyer: 'g1', kind: 'hall', guests: 3, note: 'Стол 5. Без лука, пожалуйста', status: 'accepted', lines: [l('Плов', 3000, 3), l('Лимонад', 900, 3)], want_at: at(18), created_at: at(-12), status_at: at(-9), expires_at: at(-2) });
    O({ buyer: 'g4', status: 'ready', lines: [l('Пирог с ягодами', 2200)], created_at: at(-40), status_at: at(-6), expires_at: at(-30) });
    O({ buyer: 'g2', kind: 'table', guests: 4, zone: 'Терраса', status: 'accepted', want_at: at(130), created_at: at(-300), status_at: at(-295), expires_at: at(-290), note: 'Столик у окна' });
    O({ buyer: 'g5', kind: 'event', guests: 60, status: 'accepted', want_at: at(60 * 24 * 3), created_at: at(-900), status_at: at(-800), expires_at: at(500), why: 'Меню пришлём завтра', ev: { event: 'wedding', outside: false, budget: 9000, cur: 'KZT' } });
    O({ buyer: 'g1', status: 'new', lines: [l('Плов', 3000, 2), l('Чай с мятой', 600)], created_at: at(-2), status_at: at(-2), expires_at: at(8) });
    O({ buyer: 'g2', kind: 'table', guests: 2, status: 'new', want_at: at(200), created_at: at(-1), status_at: at(-1), expires_at: at(9), note: 'Детский стул, если есть' });
    O({ buyer: 'g5', kind: 'event', guests: 120, status: 'new', want_at: at(60 * 24 * 9), created_at: at(-60), status_at: at(-60), expires_at: at(1380), note: 'Нужна сцена', ev: { event: 'wedding', outside: false, budget: 12000, cur: 'KZT' } });
  } else {
    P.kind = 'service'; P.name = 'Салон «Линия»'; P.items = [{ t: 'Стрижка', p: '5000', c: 'KZT' }, { t: 'Укладка', p: '4000', c: 'KZT' }]; P.places = ['beauty:Волосы › Стрижка']; d.dine_appt[S] = true;
    O({ buyer: 'g3', kind: 'appt', status: 'done', want_at: at(-120), created_at: at(-900), status_at: at(-70), expires_at: at(-840), ev: { title: 'Стрижка', price: 5000, cur: 'KZT', dur: 60 } });
    O({ buyer: 'g2', kind: 'appt', status: 'accepted', want_at: at(40), created_at: at(-900), status_at: at(-880), expires_at: at(-840), ev: { title: 'Укладка', price: 4000, cur: 'KZT', dur: 60 } });
    O({ buyer: 'g4', kind: 'appt', status: 'accepted', want_at: at(60 * 25), created_at: at(-500), status_at: at(-480), expires_at: at(-440), ev: { title: 'Стрижка', price: 5000, cur: 'KZT', dur: 60 } });
    O({ buyer: 'g5', kind: 'appt', status: 'accepted', want_at: at(60 * 50), created_at: at(-500), status_at: at(-480), expires_at: at(-440), ev: { title: 'Стрижка', price: 5000, cur: 'KZT', dur: 60 } });
    O({ buyer: 'g1', kind: 'appt', status: 'new', want_at: at(60 * 26), created_at: at(-5), status_at: at(-5), expires_at: at(55), note: 'Можно пораньше?', ev: { title: 'Стрижка', price: 5000, cur: 'KZT', dur: 60 } });
  }
  localStorage.setItem('fake.db', JSON.stringify(d)); return d.dine_orders.length;
})
