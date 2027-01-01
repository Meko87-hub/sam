import { fullDb } from './full.mjs';
const { db, fails } = await fullDb(94); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log((c ? 'OK  ' : 'BAD ') + n, c ? '' : JSON.stringify(i).slice(0, 400)); };
ok('файлы 59–76, 93 и 94 встали на настоящую базу', !fails.some(f => /^(59|6[0-7]|69|7[0-6]|93|94)-/.test(f)), fails.filter(f => /^(59|6[0-7]|69|7[0-6]|93|94)-/.test(f)));
const fs = await import('fs'); try { await db.exec(fs.readFileSync('/home/claude/sam/db/94-delivery-order.txt', 'utf8')); ok('файл 94 выполняется повторно', true); } catch (e) { ok('файл 94 выполняется повторно', false, e.message); }
const q = (s, p = []) => db.query(s, p);
const U = (await q(`insert into auth.users (email) values ('o'),('b'),('c') returning id`)).rows.map(r => r.id); const [O, B, C] = U;
for (const [i, u] of U.entries()) { await q(`insert into public.people (id, name, handle) values ($1,$2,$3) on conflict (id) do update set name = excluded.name`, [u, ['Хозяин', 'Покупатель', 'Третий'][i], ['owner_h', 'buyer_h', 'third_h'][i]]).catch(e => console.log('people', e.message)); }
await db.exec('alter table public.shops disable trigger user'); await db.exec('create or replace function public.is_registered() returns boolean language sql stable as $f$ select true $f$');
const mk = async (name, city, places, lat, lng) => (await q(`insert into public.shops (owner, name, kind, city, country, places, lat, lng) values ($1,$2,'cafe',$3,'Туркменистан',$4,$5,$6) returning id`, [O, name, city, places, lat, lng])).rows[0].id;
let CAFE, SHOP; try { CAFE = await mk('Кафе в Мары', 'Мары', ['food:Кафе и рестораны › Национальная кухня'], 37.6, 61.83); SHOP = await mk('Ткани', 'Мары', ['clothes:Ткани, пошив и ремонт › Ткани и фурнитура'], 37.6, 61.83); } catch (e) { console.log('shops', e.message); }
for (const s of [CAFE, SHOP]) { await q(`insert into public.dine_cfg (shop, accept) values ($1, true) on conflict (shop) do update set accept = true`, [s]).catch(e => console.log('cfg', e.message)); }
const M1 = (await q(`insert into public.shop_menu (shop, owner, cat, title, price, cur) values ($1,'${O}','Горячее','Плов',50,'TMT') returning id`, [CAFE]).catch(e => (console.log('menu', e.message), { rows: [{}] }))).rows[0].id;
const M2 = (await q(`insert into public.shop_menu (shop, owner, cat, title, price, cur) values ($1,'${O}','Ткани','Ткань',90,'TMT') returning id`, [SHOP]).catch(e => ({ rows: [{}] }))).rows[0].id;
const as = async (u, fn) => { await db.exec(`set role authenticated; select set_config('request.jwt.sub','${u}',false);`); try { return await fn(); } catch (e) { return { error: e.message }; } finally { await db.exec(`reset role; select set_config('request.jwt.sub','',false);`); } };
const set = (s, z) => as(O, () => q(`select public.delivery_set($1,$2::jsonb,'TMT')`, [s, JSON.stringify(z)]));
const quote = (u, s, a) => as(u, () => q(`select public.delivery_quote($1,$2::jsonb) as j`, [s, JSON.stringify(a)])).then(r => r.rows ? r.rows[0].j : r);
const send = (u, s, m, a) => as(u, () => q(`select public.dine_deliver($1,null,'',$2::jsonb,$3::jsonb) as j`, [s, JSON.stringify([{ id: m, qty: 2 }]), JSON.stringify(a)])).then(r => r.rows ? r.rows[0].j : r);
let r = await quote(B, CAFE, { city: 'Мары', country: 'Туркменистан' }); ok('доставка не настроена: «не доставляет»', r.zone === '' && /не доставляет/.test(r.why), r);
await set(CAFE, { city: { on: true, price: 20 }, out: { on: true, price: 150, km: 100 } });
r = await quote(B, CAFE, { city: 'мары', country: 'Туркменистан' }); ok('кафе, тот же город: зона «город», 20', r.zone === 'city' && +r.price === 20 && r.cur === 'TMT', r);
r = await quote(B, CAFE, { city: 'Ашхабад', country: 'Туркменистан' }); ok('кафе в Мары, клиент в Ашхабаде без точки: просит точку, зоны нет', r.zone === '' && /точку/.test(r.why), r);
r = await quote(B, CAFE, { city: 'Ашхабад', country: 'Туркменистан', lat: 37.95, lng: 58.38 }); ok('кафе в Мары, клиент в Ашхабаде с точкой: слишком далеко', r.zone === '' && /Слишком далеко: 30\d км/.test(r.why), r);
r = await quote(B, CAFE, { city: 'Байрамали', country: 'Туркменистан', lat: 37.62, lng: 62.16 }); ok('за город 29 км: зона «за город», 150', r.zone === 'out' && +r.price === 150 && r.km >= 28 && r.km <= 31, r);
r = await send(B, CAFE, M1, { city: 'Мары', country: 'Туркменистан' }); ok('без улицы и дома заказ не уходит', /улицу и дом/.test(r.error || ''), r);
r = await send(B, CAFE, M1, { city: 'Мары', country: 'Туркменистан', street: 'Магтымгулы', house: '12', phone: 'позвоните' }); ok('телефон буквами не проходит', /Телефон/.test(r.error || ''), r);
r = await send(B, CAFE, M1, { city: 'Ашхабад', country: 'Туркменистан', street: 'Атамурата Ниязова', house: '5', lat: 37.95, lng: 58.38 }); ok('заказ из Ашхабада в кафе Мары не принимается', /Слишком далеко/.test(r.error || ''), r);
r = await send(B, CAFE, M1, { city: 'Мары', country: 'Туркменистан', street: 'Магтымгулы', house: '12', flat: '7', mark: 'у аптеки', phone: '+993 65 12 34 56' });
ok('заказ с доставкой принят: вид, зона, цена, адрес', r.kind === 'delivery' && r.deliv_zone === 'city' && +r.deliv_price === 20 && r.deliv?.street === 'Магтымгулы' && r.deliv.phone === '+993 65 12 34 56' && r.status === 'new' && r.lines?.[0]?.qty === 2, r);
const OID = r.id; r = await send(B, CAFE, M1, { city: 'Мары', country: 'Туркменистан', street: 'Магтымгулы', house: '12' }); ok('вторая доставка из того же места, пока первая идёт, не уходит', /уже есть доставка/.test(r.error || ''), r);
r = await as(O, () => q(`select public.dine_set($1,'accepted','') as j`, [OID])); ok('продавец принимает доставку, видит адрес и телефон', r.rows?.[0]?.j?.status === 'accepted' && r.rows[0].j.deliv?.house === '12' && r.rows[0].j.buyer?.name === 'Покупатель', r);
r = await as(O, () => q(`select public.dine_set($1,'ready','') as j`, [OID])); r = await as(O, () => q(`select public.dine_set($1,'done','') as j`, [OID])); ok('доставка проходит «готов» и «выполнен»', r.rows?.[0]?.j?.status === 'done', r);
await q(`update public.dine_orders set status_at = now() - interval '8 days' where id = $1`, [OID]); await send(C, CAFE, M1, { city: 'Мары', country: 'Туркменистан', street: 'Гёроглы', house: '3' });
r = await q(`select deliv from public.dine_orders where id = $1`, [OID]); ok('через 7 дней после завершения телефон стёрт, адрес остался', !('phone' in r.rows[0].deliv) && r.rows[0].deliv.street === 'Магтымгулы', r.rows);
await set(SHOP, { city: { on: true, price: 10 }, region: { on: true, price: 30 }, country: { on: true, price: 60 }, world: { on: true, price: 400 } });
r = await quote(B, SHOP, { city: 'Байрамали', country: 'Туркменистан' }); ok('магазин в Мары → Байрамали: зона «регион», 30', r.zone === 'region' && +r.price === 30, r);
r = await quote(B, SHOP, { city: 'Ашхабад', country: 'Туркменистан' }); ok('магазин в Мары → Ашхабад: зона «страна», 60', r.zone === 'country' && +r.price === 60, r);
r = await quote(B, SHOP, { city: 'Ташкент', country: 'Узбекистан' }); ok('магазин → Ташкент: зона «другие страны», 400', r.zone === 'world' && +r.price === 400, r);
await set(SHOP, { city: { on: true, price: 10 } });
r = await quote(B, SHOP, { city: 'Ашхабад', country: 'Туркменистан' }); ok('зона «страна» выключена: в Ашхабад не доставляет', r.zone === '' && /Сюда не доставляет: Ашхабад/.test(r.why), r);
r = await send(B, SHOP, M2, { city: 'Мары', country: 'Туркменистан', street: 'Магтымгулы', house: '12' }); ok('магазин: доставка по городу принята, 10', r.kind === 'delivery' && +r.deliv_price === 10, r);
console.log('ИТОГО ошибок:', bad);
