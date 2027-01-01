import { fullDb } from './full.mjs';
const { db, fails } = await fullDb(96); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log((c ? 'OK  ' : 'BAD ') + n, c ? '' : JSON.stringify(i).slice(0, 500)); };
ok('файлы 45, 93–96 встали на настоящую базу', !fails.some(f => /^(45|93|94|95|96)-/.test(f)), fails.filter(f => /^(45|93|94|95|96)-/.test(f)));
const fs = await import('fs'); try { await db.exec(fs.readFileSync('/home/claude/sam/db/96-delivery-goods.txt', 'utf8')); ok('файл 96 выполняется повторно', true); } catch (e) { ok('файл 96 выполняется повторно', false, e.message); }
const q = (s, p = []) => db.query(s, p);
const U = (await q(`insert into auth.users (email) values ('o'),('b') returning id`)).rows.map(r => r.id); const [O, B] = U;
for (const [i, u] of U.entries()) { await q(`insert into public.people (id, name, handle) values ($1,$2,$3) on conflict (id) do update set name = excluded.name`, [u, ['Хозяин', 'Покупатель'][i], ['owner_h', 'buyer_h'][i]]).catch(e => console.log('people', e.message)); }
await db.exec('alter table public.shops disable trigger user'); await db.exec('create or replace function public.is_registered() returns boolean language sql stable as $f$ select true $f$');
const SHOP = (await q(`insert into public.shops (owner, name, kind, city, country, places) values ($1,'Ткани','shop','Мары','Туркменистан',$2) returning id`, [O, ['clothes:Ткани, пошив и ремонт › Ткани и фурнитура']])).rows[0].id;
const as = async (u, fn) => { await db.exec(`set role authenticated; select set_config('request.jwt.sub','${u}',false);`); try { return await fn(); } catch (e) { return { error: e.message }; } finally { await db.exec(`reset role; select set_config('request.jwt.sub','',false);`); } };
await as(O, () => q(`select public.delivery_set($1,$2::jsonb,'TMT')`, [SHOP, JSON.stringify({ city: { on: true, price: 10 }, country: { on: true, price: 60 } })]));
await as(O, () => q(`select public.delivery_rules_set($1,100,500)`, [SHOP]));
const send = (items, a) => as(B, () => q(`select public.order_deliver($1,$2::jsonb,'{}',$3::jsonb) as j`, [SHOP, JSON.stringify(items), JSON.stringify(a)])).then(r => r.rows ? r.rows[0].j : r);
const IT = (price, n, cur = 'TMT') => [{ id: 'p1', t: 'Ткань', q: n, price, cur }], A = { city: 'Мары', country: 'Туркменистан', street: 'Магтымгулы', house: '12' };
let r = await send(IT(90, 2), { city: 'Мары', country: 'Туркменистан' }); ok('без улицы и дома заказ не уходит', /улицу и дом/.test(r.error || ''), r);
r = await send(IT(90, 1), A); ok('меньше минимума: «добавьте ещё на 10»', /Минимальный заказ для доставки — 100 TMT\. Добавьте ещё на 10\./.test(r.error || ''), r);
r = await send(IT(90, 2, 'USD'), A); ok('товары в другой валюте в сумму для минимума не идут', /Минимальный заказ/.test(r.error || ''), r);
r = await send(IT(90, 2), { city: 'Ташкент', country: 'Узбекистан', street: 'Навои', house: '1' }); ok('в другую страну (зона выключена) не уходит', /Сюда не доставляет/.test(r.error || ''), r);
r = await q(`select count(*)::int n from public.orders`); ok('отклонённые заказы в базе не остались', r.rows[0].n === 0, r.rows);
r = await send(IT(90, 2), A); ok('заказ на 180 по городу: принят, доставка 10, есть чат', r.id && r.chat && r.deliv?.zone === 'city' && +r.deliv.price === 10 && r.deliv.cur === 'TMT', r);
let row = (await q(`select deliv, deliv_price, deliv_zone from public.orders where id = $1`, [r.id])).rows[0]; ok('в заказе записаны адрес, зона и цена; телефона нет', row.deliv.street === 'Магтымгулы' && row.deliv_zone === 'city' && +row.deliv_price === 10 && !('phone' in row.deliv), row);
r = await send(IT(90, 6), { ...A, city: 'Ашхабад', phone: '+99365123456' }); ok('заказ на 540 в Ашхабад: зона «страна», доставка бесплатно (от 500)', r.deliv?.zone === 'country' && +r.deliv.price === 0, r);
row = (await q(`select deliv from public.orders where id = $1`, [r.id])).rows[0]; ok('телефон, даже если его прислали, не сохраняется', !('phone' in row.deliv), row);
r = await as(B, () => q(`select public.order_new(null,$1,$2::jsonb,'{}') as j`, [SHOP, JSON.stringify(IT(90, 1))])); ok('обычный заказ без доставки работает как раньше', !!r.rows?.[0]?.j?.id, r);
console.log('ИТОГО ошибок:', bad);
