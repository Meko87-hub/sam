/* Объявления на полках авто для проверки фильтров */
(function () {
  var d = JSON.parse(localStorage.getItem('fake.db')), t = Date.now(), n = 0;
  function hx(k) { return ('0'.repeat(31) + k.toString(16)).slice(-32); }
  function ad(sub, title, price, cur, city, facts, photo) { n += 1; d.posts.push({ id: 'sx' + n, author: 'p3', created_at: new Date(t - n * 3600000).toISOString(), hidden: false, person: 'p3', shop: null, topic: 'auto', body: 'Отвечу в чате.', city: city, photo: photo === false ? '' : hx(20 + n) + '_1600x900.jpg', pics: [], sub: sub, title: title, facts: facts, price: price, cur: cur }); }
  var S = 'Продажа автомобилей › Легковые';
  ad(S, 'Toyota Corolla, 2018', 6100000, 'KZT', 'Алматы', [['Марка', 'Toyota'], ['Модель', 'Corolla'], ['Коробка', 'Автомат'], ['Обмен', 'Без обмена']]);
  ad(S, 'Toyota RAV4, 2020', 14500000, 'KZT', 'Астана', [['Марка', 'Toyota'], ['Модель', 'RAV4'], ['Коробка', 'Автомат'], ['Обмен', 'Возможен']]);
  ad(S, 'Hyundai Accent, 2016', 4300000, 'KZT', 'Алматы', [['Марка', 'Hyundai'], ['Модель', 'Accent'], ['Коробка', 'Механика'], ['Обмен', 'Без обмена']], false);
  ad(S, 'Kia Rio, 2019', 5900000, 'KZT', 'Алматы', [['Марка', 'Kia'], ['Модель', 'Rio'], ['Коробка', 'Автомат'], ['Обмен', 'Без обмена']]);
  ad(S, 'BMW X5, 2017', 32000, 'USD', 'Алматы', [['Марка', 'BMW'], ['Модель', 'X5'], ['Коробка', 'Автомат'], ['Обмен', 'Возможен']]);
  ad('Продажа автомобилей › Внедорожники', 'Toyota Land Cruiser, 2014', 19000000, 'KZT', 'Алматы', [['Марка', 'Toyota'], ['Коробка', 'Автомат']]);
  ad('Запчасти и шины › Шины и диски', 'Зимние шины R16', 120000, 'KZT', 'Алматы', [['Вид', 'Шины'], ['Радиус', 'R16']]);
  for (var i = 0; i < 40; i += 1) { ad('Автосервис › Автомойки', 'Мойка кузова, место ' + (i + 1), 3000 + i * 100, 'KZT', 'Алматы', [['Я', 'Мастер']], false); }
  d.shops.push({ id: 'shCar', owner: 'p4', created_at: new Date(t).toISOString(), name: 'Автосалон «Старт»', kind: 'shop', items: [], country: 'Казахстан', city: 'Алматы', area: '', mode: 'place', about: '', hours: '', photo: '', places: ['auto:Продажа автомобилей › Легковые'] });
  localStorage.setItem('fake.db', JSON.stringify(d)); return n;
}())
