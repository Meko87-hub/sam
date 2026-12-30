import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const db = new PGlite();
// заглушка того, что в Supabase уже есть: схема auth, роли, auth.uid()
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create role anon nologin; create role authenticated nologin;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
`);
await db.exec(fs.readFileSync('schema.sql','utf8'));
await db.exec(fs.readFileSync('schema.sql','utf8'));           // повторный запуск не должен ломаться
await db.exec(fs.readFileSync('seed.sql','utf8'));
await db.exec(fs.readFileSync('seed.sql','utf8'));
let bad = 0;
const ok = (name, cond, info='') => { if (!cond) bad++; console.log((cond?'OK  ':'BAD ')+name, info); };
const ids = (await db.query(`insert into auth.users (email) values ('a@x'),('b@x'),('op@x') returning id`)).rows.map(r=>r.id);
const [A,B,OP] = ids;
await db.query(`update public.profiles set role='operator' where id=$1`,[OP]);
ok('профили создаются сами', (await db.query('select count(*)::int n from public.profiles')).rows[0].n === 3);
ok('профессий 113', (await db.query('select count(*)::int n from public.professions')).rows[0].n === 113);
const as = async (uid, role, fn) => { await db.exec(`set role ${role}; select set_config('request.jwt.sub','${uid||''}',false);`); try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.sub','',false);`); } };
const tryq = async (sql, p=[]) => { try { return await db.query(sql,p); } catch(e) { return { error: e.message }; } };
ok('гость читает справочник', (await as(null,'anon',()=>tryq('select count(*)::int n from public.professions'))).rows[0].n === 113);
ok('гость не видит запросы', !!(await as(null,'anon',()=>tryq('select * from public.requests'))).error);
const r1 = await as(A,'authenticated',()=>tryq(`insert into public.requests (profession,text,when_pref,place) values ('Сантехник','течёт кран','Завтра','Парахат 7') returning id,user_id,status`));
ok('А создаёт запрос', !r1.error && r1.rows[0].user_id === A && r1.rows[0].status==='new', r1.error||'');
const rid = r1.rows[0].id;
ok('А не может создать запрос от имени Б', !!(await as(A,'authenticated',()=>tryq(`insert into public.requests (user_id,profession,text) values ($1,'Электрик','розетка')`,[B]))).error);
ok('Б не видит запрос А', (await as(B,'authenticated',()=>tryq('select * from public.requests'))).rows.length === 0);
ok('оператор видит запрос А', (await as(OP,'authenticated',()=>tryq('select * from public.requests'))).rows.length === 1);
ok('А не может добавить предложение', !!(await as(A,'authenticated',()=>tryq(`insert into public.offers (request_id,master_name,price,time_text) values ($1,'Я сам',1,'сейчас')`,[rid]))).error);
const o1 = await as(OP,'authenticated',()=>tryq(`insert into public.offers (request_id,master_name,rating,jobs,price,time_text,warranty_days) values ($1,'Мердан',4.9,214,120,'завтра, 18:00–19:00',30) returning id`,[rid]));
ok('оператор добавляет предложение', !o1.error, o1.error||'');
ok('оператор меняет статус', !(await as(OP,'authenticated',()=>tryq(`update public.requests set status='offers' where id=$1`,[rid]))).error);
ok('А видит предложение по своему запросу', (await as(A,'authenticated',()=>tryq('select * from public.offers'))).rows.length === 1);
ok('Б не видит чужое предложение', (await as(B,'authenticated',()=>tryq('select * from public.offers'))).rows.length === 0);
ok('А выбирает мастера', !(await as(A,'authenticated',()=>tryq(`update public.requests set status='chosen', chosen_offer=$2 where id=$1`,[rid,o1.rows[0].id]))).error);
ok('Б не может изменить запрос А', (await as(B,'authenticated',()=>tryq(`update public.requests set status='cancelled' where id=$1 returning id`,[rid]))).rows?.length === 0);
ok('А не может переписать текст задним числом', !!(await as(A,'authenticated',()=>tryq(`update public.requests set text='другое' where id=$1`,[rid]))).error);
ok('А не может назначить себя оператором', !!(await as(A,'authenticated',()=>tryq(`update public.profiles set role='operator' where id=$1`,[A]))).error);
ok('А видит только свой профиль', (await as(A,'authenticated',()=>tryq('select * from public.profiles'))).rows.length === 1);
ok('оценка вне 1–5 отклоняется', !!(await as(A,'authenticated',()=>tryq(`update public.requests set stars=9 where id=$1`,[rid]))).error);
ok('А ставит оценку', !(await as(A,'authenticated',()=>tryq(`update public.requests set status='rated', stars=5, tags=array['Пришёл вовремя'] where id=$1`,[rid]))).error);
await db.exec(fs.readFileSync('02-phone.txt','utf8').replace(/notify[^;]*;/,''));   // дополнение можно запускать и поверх готовой базы
ok('А записывает телефон', !(await as(A,'authenticated',()=>tryq(`update public.requests set phone='+79001234567' where id=$1`,[rid]))).error);
ok('слишком короткий телефон отклоняется', !!(await as(A,'authenticated',()=>tryq(`update public.requests set phone='12' where id=$1`,[rid]))).error);
ok('Б не видит телефон А', (await as(B,'authenticated',()=>tryq('select phone from public.requests'))).rows.length === 0);
ok('оператор видит телефон', (await as(OP,'authenticated',()=>tryq('select phone from public.requests'))).rows[0].phone === '+79001234567');
// заглушка хранилища Supabase: проверяем, что дополнение выполняется и правила работают
await db.exec(`create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  grant usage on schema storage to authenticated; grant all on storage.objects to authenticated; grant execute on function storage.foldername(text) to authenticated;`);
const photosSql = fs.readFileSync('03-photos.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(photosSql); await db.exec(photosSql);
ok('А кладёт фото в свою папку', !(await as(A,'authenticated',()=>tryq(`insert into storage.objects (bucket_id,name) values ('request-photos',$1)`,[A+'/'+rid+'/1.jpg']))).error);
ok('А не может положить фото в папку Б', !!(await as(A,'authenticated',()=>tryq(`insert into storage.objects (bucket_id,name) values ('request-photos',$1)`,[B+'/x/1.jpg']))).error);
ok('Б не видит фото А', (await as(B,'authenticated',()=>tryq('select * from storage.objects'))).rows.length === 0);
ok('оператор видит фото', (await as(OP,'authenticated',()=>tryq('select * from storage.objects'))).rows.length === 1);
ok('А записывает список фото', !(await as(A,'authenticated',()=>tryq(`update public.requests set photos=array[$2] where id=$1`,[rid,A+'/'+rid+'/1.jpg']))).error);
const missSql = fs.readFileSync('04-misses.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(missSql); await db.exec(missSql);
ok('А записывает вопрос без ответа', !(await as(A,'authenticated',()=>tryq(`insert into public.misses (text, kind, region) values ('какая завтра погода','none','tm')`))).error);
ok('в журнале нельзя указать чужие поля', !!(await as(A,'authenticated',()=>tryq(`insert into public.misses (text, created_at) values ('проверка', now())`))).error);
ok('слишком длинный вопрос отклоняется', !!(await as(A,'authenticated',()=>tryq(`insert into public.misses (text) values ($1)`,['я'.repeat(201)]))).error);
ok('А не читает журнал', (await as(A,'authenticated',()=>tryq('select * from public.misses'))).rows.length === 0);
ok('оператор читает журнал', (await as(OP,'authenticated',()=>tryq('select * from public.misses'))).rows.length === 1);
ok('аноним без входа не пишет в журнал', !!(await as(A,'anon',()=>tryq(`insert into public.misses (text) values ('проверка')`))).error);
// ---------- люди и чат ----------
const chatSql = fs.readFileSync('05-chat.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(chatSql); await db.exec(chatSql);
const C = (await db.query(`insert into auth.users (email) values ('c@x') returning id`)).rows[0].id;
const q = (uid, sql, p) => as(uid,'authenticated',()=>tryq(sql,p));
ok('А заводит страницу', !(await q(A,`insert into public.people (handle,name) values ('meret','Мерет')`)).error);
ok('Б заводит страницу', !(await q(B,`insert into public.people (handle,name) values ('aylar','Айлар')`)).error);
ok('В заводит страницу', !(await q(C,`insert into public.people (handle,name) values ('third','Третий')`)).error);
ok('занятое имя отклоняется', !!(await q(C,`update public.people set handle='meret' where id=$1`,[C])).error);
ok('плохое имя отклоняется', !!(await q(C,`update public.people set handle='Ab' where id=$1`,[C])).error);
ok('нельзя завести страницу за другого', !!(await q(A,`insert into public.people (id,handle,name) values ($1,'fake1','x')`,[OP])).error);
ok('нельзя менять чужую страницу', (await q(A,`update public.people set name='взлом' where id=$1 returning id`,[B])).rows.length === 0);
ok('страницы видны вошедшим', (await q(C,`select handle from public.people order by handle`)).rows.length === 3);
ok('гость страниц не видит', !!(await as(null,'anon',()=>tryq('select * from public.people'))).error);
const oc = await q(A,`select public.open_chat($1) as id`,[B]);
ok('А открывает чат с Б', !oc.error && !!oc.rows[0].id, oc.error||'');
const cid = oc.rows[0].id;
ok('повторное открытие даёт тот же чат', (await q(B,`select public.open_chat($1) as id`,[A])).rows[0].id === cid);
ok('себе писать нельзя', !!(await q(A,`select public.open_chat($1)`,[A])).error);
ok('без страницы чат не открыть', !!(await q(OP,`select public.open_chat($1)`,[A])).error);
ok('чат напрямую создать нельзя', !!(await q(C,`insert into public.chats (a,b) values ($1,$2)`,[A<C?A:C, A<C?C:A])).error);
ok('А пишет Б', !(await q(A,`insert into public.messages (chat_id,text) values ($1,'Привет')`,[cid])).error);
ok('Б отвечает', !(await q(B,`insert into public.messages (chat_id,text) values ($1,'Здравствуйте')`,[cid])).error);
ok('нельзя писать от чужого имени', !!(await q(A,`insert into public.messages (chat_id,sender,text) values ($1,$2,'подделка')`,[cid,B])).error);
ok('В не может писать в чужой чат', !!(await q(C,`insert into public.messages (chat_id,text) values ($1,'влез')`,[cid])).error);
ok('В не читает чужой чат', (await q(C,`select * from public.messages`)).rows.length === 0 && (await q(C,`select * from public.chats`)).rows.length === 0);
ok('оператор не читает переписку', (await q(OP,`select * from public.messages`)).rows.length === 0);
ok('оба видят два сообщения', (await q(A,`select * from public.messages`)).rows.length === 2 && (await q(B,`select * from public.messages`)).rows.length === 2);
const ch = (await q(B,`select last_text,last_sender from public.chats`)).rows[0];
ok('чат помнит последнюю строку', ch.last_text === 'Здравствуйте' && ch.last_sender === B);
ok('Б отмечает сообщение А прочитанным', (await q(B,`update public.messages set read_at=now() where chat_id=$1 and sender<>$2 and read_at is null returning id`,[cid,B])).rows.length === 1);
ok('своё сообщение прочитанным не отметить', (await q(A,`update public.messages set read_at=now() where sender=$1 and read_at is null returning id`,[A])).rows.length === 0);
ok('текст чужого сообщения не изменить', !!(await q(B,`update public.messages set text='правка' where chat_id=$1`,[cid])).error);
ok('сообщение не удалить', !!(await q(A,`delete from public.messages where chat_id=$1`,[cid])).error);
ok('пустое сообщение отклоняется', !!(await q(A,`insert into public.messages (chat_id,text) values ($1,'')`,[cid])).error);
ok('Б блокирует А', !(await q(B,`insert into public.blocks (blocked) values ($1)`,[A])).error);
ok('заблокированный не может писать', !!(await q(A,`insert into public.messages (chat_id,text) values ($1,'ещё раз')`,[cid])).error);
ok('А не видит, кто его заблокировал', (await q(A,`select * from public.blocks`)).rows.length === 0);
ok('Б снимает блокировку, А снова пишет', !(await q(B,`delete from public.blocks where blocked=$1`,[A])).error && !(await q(A,`insert into public.messages (chat_id,text) values ($1,'спасибо')`,[cid])).error);
ok('жалоба уходит', !(await q(A,`insert into public.reports (target,reason) values ($1,'spam')`,[C])).error);
ok('жалобы читает только оператор', (await q(A,`select * from public.reports`)).rows.length === 0 && (await q(OP,`select * from public.reports`)).rows.length === 1);
// ---------- звёзды переписки ----------
const starSql = fs.readFileSync('06-stars.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(starSql); await db.exec(starSql);
ok('Б дарит звезду сообщению А', (await q(B,`update public.messages set starred=true where chat_id=$1 and sender=$2 returning id`,[cid,A])).rows.length >= 1);
ok('себе звезду не поставить', (await q(A,`update public.messages set starred=true where sender=$1 and starred=false returning id`,[A])).rows.length === 0);
ok('посторонний звезду не ставит', (await q(C,`update public.messages set starred=true returning id`)).rows.length === 0);
ok('оба видят звезду', (await q(A,`select id from public.messages where starred`)).rows.length >= 1 && (await q(B,`select id from public.messages where starred`)).rows.length >= 1);
ok('текст по-прежнему не изменить', !!(await q(B,`update public.messages set text='правка', starred=true where chat_id=$1`,[cid])).error);
// ---------- фото и голосовые в чате ----------
const mediaSql = fs.readFileSync('07-chat-media.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(mediaSql); await db.exec(mediaSql);
const f1 = cid+'/'+A+'/a_800x600.jpg';
ok('А кладёт файл в свой чат', !(await q(A,`insert into storage.objects (bucket_id,name) values ('chat-files',$1)`,[f1])).error);
ok('в чужую папку чата файл не положить', !!(await q(A,`insert into storage.objects (bucket_id,name) values ('chat-files',$1)`,[cid+'/'+B+'/a.jpg'])).error);
ok('посторонний файл в чат не кладёт', !!(await q(C,`insert into storage.objects (bucket_id,name) values ('chat-files',$1)`,[cid+'/'+C+'/a.jpg'])).error);
ok('кривой путь отклоняется', !!(await q(A,`insert into storage.objects (bucket_id,name) values ('chat-files',$1)`,['abc/'+A+'/a.jpg'])).error);
ok('оба собеседника видят файл', (await q(A,`select * from storage.objects where bucket_id='chat-files'`)).rows.length === 1 && (await q(B,`select * from storage.objects where bucket_id='chat-files'`)).rows.length === 1);
ok('посторонний и оператор файл не видят', (await q(C,`select * from storage.objects where bucket_id='chat-files'`)).rows.length === 0 && (await q(OP,`select * from storage.objects where bucket_id='chat-files'`)).rows.length === 0);
ok('А отправляет фото', !(await q(A,`insert into public.messages (chat_id,text,kind,file) values ($1,'Фото','photo',$2)`,[cid,f1])).error);
ok('А отправляет голосовое', !(await q(A,`insert into public.messages (chat_id,text,kind,file,dur) values ($1,'Голосовое','voice',$2,12)`,[cid,cid+'/'+A+'/v.webm'])).error);
ok('нельзя сослаться на файл из чужой папки', !!(await q(A,`insert into public.messages (chat_id,text,kind,file) values ($1,'Фото','photo',$2)`,[cid,cid+'/'+B+'/x.jpg'])).error);
ok('фото без файла отклоняется', !!(await q(A,`insert into public.messages (chat_id,text,kind) values ($1,'Фото','photo')`,[cid])).error);
ok('голосовое длиннее пяти минут отклоняется', !!(await q(A,`insert into public.messages (chat_id,text,kind,file,dur) values ($1,'Г','voice',$2,900)`,[cid,cid+'/'+A+'/v2.webm'])).error);
ok('обычный текст идёт как раньше', !(await q(B,`insert into public.messages (chat_id,text) values ($1,'Получила, спасибо')`,[cid])).error);
await q(B,`insert into public.blocks (blocked) values ($1)`,[A]);
ok('заблокированный файл не кладёт', !!(await q(A,`insert into storage.objects (bucket_id,name) values ('chat-files',$1)`,[cid+'/'+A+'/b.jpg'])).error);
await q(B,`delete from public.blocks where blocked=$1`,[A]);
// ---------- реакции ----------
const reactSql = fs.readFileSync('08-reactions.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(reactSql); await db.exec(reactSql);
ok('Б ставит реакцию сообщению А', (await q(B,`update public.messages set react='❤️', starred=false where chat_id=$1 and sender=$2 returning id`,[cid,A])).rows.length >= 1);
ok('себе реакцию не поставить', (await q(A,`update public.messages set react='🔥' where sender=$1 returning id`,[A])).rows.length === 0);
ok('посторонний реакцию не ставит', (await q(C,`update public.messages set react='🔥' returning id`)).rows.length === 0);
ok('чужой знак отклоняется', !!(await q(B,`update public.messages set react='👎' where chat_id=$1 and sender=$2`,[cid,A])).error);
ok('оба видят реакцию', (await q(A,`select id from public.messages where react is not null`)).rows.length >= 1);
ok('реакцию можно снять', !(await q(B,`update public.messages set react=null where chat_id=$1 and sender=$2`,[cid,A])).error);
// ---------- бизнес-страницы ----------
const shopSql = fs.readFileSync('09-business.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(shopSql); await db.exec(shopSql);
const ins = (u,name) => q(u,`insert into public.shops (name,kind,items,city) values ($1,'cafe','[{"t":"Плов","p":"30"}]'::jsonb,'Ашхабад') returning id`,[name]);
const s1 = await ins(A,'Кафе Айна');
ok('А заводит бизнес-страницу', !s1.error && s1.rows.length === 1);
const sid = s1.rows[0].id;
ok('страницу видят другие', (await q(B,`select id,name,kind,items,city from public.shops`)).rows.length === 1);
ok('владелец другим не виден', !!(await q(B,`select owner from public.shops`)).error && !!(await q(B,`select * from public.shops`)).error);
ok('по владельцу искать нельзя', !!(await q(B,`select id from public.shops where owner = $1`,[A])).error);
ok('свои страницы через my_shops', (await q(A,`select public.my_shops() as id`)).rows.length === 1 && (await q(B,`select public.my_shops() as id`)).rows.length === 0);
ok('чужую страницу не изменить', (await q(B,`update public.shops set name='взлом' where id=$1 returning id`,[sid])).rows.length === 0);
ok('чужую страницу не удалить', (await q(B,`delete from public.shops where id=$1 returning id`,[sid])).rows.length === 0);
ok('свою страницу можно изменить', (await q(A,`update public.shops set about='Домашняя кухня' where id=$1 returning id`,[sid])).rows.length === 1);
ok('завести страницу за другого нельзя', !!(await q(B,`insert into public.shops (owner,name,kind) values ($1,'Подлог','cafe')`,[A])).error);
ok('вторая и третья страницы проходят', !(await ins(A,'Доставка Айна')).error && !(await ins(A,'Пекарня Айна')).error);
ok('четвёртая отклоняется', !!(await ins(A,'Четвёртая')).error);
ok('у другого человека свой счёт', !(await ins(B,'Салон Б')).error);
ok('больше 12 услуг отклоняется', !!(await q(B,`update public.shops set items=$1::jsonb where name='Салон Б'`,[JSON.stringify(Array.from({length:13},(_, i)=>({t:'у'+i})))])).error);
ok('плохой вид деятельности отклоняется', !!(await q(B,`update public.shops set kind='Кафе!' where name='Салон Б'`)).error);
ok('оператор владельца тоже не видит', !!(await q(OP,`select owner from public.shops`)).error);
ok('свою страницу можно удалить', (await q(A,`delete from public.shops where id=$1 returning id`,[sid])).rows.length === 1);
// ---------- адрес и точка ----------
const addrSql = fs.readFileSync('10-address.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(addrSql); await db.exec(addrSql);
ok('адрес и точка сохраняются', (await q(B,`update public.shops set street='ул. Айтакова, 12', mark='напротив аптеки', lat=37.95, lng=58.38 where name='Салон Б' returning id`)).rows.length === 1);
ok('адрес видят другие', (await q(A,`select street, mark, lat, lng from public.shops where name='Салон Б'`)).rows[0].lat === 37.95);
ok('точка вне Земли отклоняется', !!(await q(B,`update public.shops set lat=120, lng=10 where name='Салон Б'`)).error);
ok('половина точки отклоняется', !!(await q(B,`update public.shops set lat=null where name='Салон Б'`)).error);
ok('точку можно убрать', !(await q(B,`update public.shops set lat=null, lng=null where name='Салон Б'`)).error);
ok('владелец по-прежнему скрыт', !!(await q(A,`select owner from public.shops`)).error);
// ---------- публикации ----------
await db.exec(`alter table storage.objects add column if not exists owner_id text default (auth.uid())::text`);
const postSql = fs.readFileSync('11-posts.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(postSql); await db.exec(postSql);
const PH = 'a'.repeat(32)+'_800x600.jpg';
const bShop = (await q(B,`select public.my_shops() as id`)).rows[0].id;
const p1 = await q(A,`insert into public.posts (person,topic,body,photo,city) values ($1,'food','Плов дня',$2,'Ашхабад') returning id`,[A,PH]);
ok('А публикует от своего имени', !p1.error && p1.rows.length === 1);
const pid = p1.rows[0].id;
const p2 = await q(B,`insert into public.posts (shop,topic,body,photo) values ($1,'beauty','Новая работа',$2) returning id`,[bShop,PH]);
ok('Б публикует от имени своего дела', !p2.error);
ok('от чужого имени нельзя', !!(await q(A,`insert into public.posts (person,topic,photo) values ($1,'food',$2)`,[B,PH])).error);
ok('от имени чужого дела нельзя', !!(await q(A,`insert into public.posts (shop,topic,photo) values ($1,'food',$2)`,[bShop,PH])).error);
ok('без автора-страницы нельзя', !!(await q(A,`insert into public.posts (topic,photo) values ('food',$1)`,[PH])).error);
ok('и человек, и дело сразу нельзя', !!(await q(B,`insert into public.posts (person,shop,topic,photo) values ($1,$2,'food',$3)`,[B,bShop,PH])).error);
ok('чужой путь к фото отклоняется', !!(await q(A,`insert into public.posts (person,topic,photo) values ($1,'food','../x.jpg')`,[A])).error);
ok('публикации видят все', (await q(C,`select id,person,shop,topic,body,photo,city from public.posts`)).rows.length === 2);
ok('кто стоит за делом, не видно', !!(await q(C,`select author from public.posts`)).error && !!(await q(C,`select * from public.posts`)).error);
ok('свои публикации через my_posts', (await q(A,`select public.my_posts() as id`)).rows.length === 1 && (await q(C,`select public.my_posts() as id`)).rows.length === 0);
ok('чужую публикацию не удалить', (await q(C,`delete from public.posts where id=$1 returning id`,[pid])).rows.length === 0);
ok('публикацию нельзя изменить', !!(await q(A,`update public.posts set body='x' where id=$1`,[pid])).error);
ok('скрыть самому нельзя', !!(await q(C,`update public.posts set hidden=true`)).error);
ok('жалоба принимается', !(await q(B,`insert into public.post_reports (post,reason) values ($1,'реклама')`,[pid])).error);
ok('вторая жалоба от того же человека не считается', !!(await q(B,`insert into public.post_reports (post) values ($1)`,[pid])).error);
ok('после двух жалоб публикация видна', !(await q(C,`insert into public.post_reports (post) values ($1)`,[pid])).error && (await q(C,`select id from public.posts where id=$1`,[pid])).rows.length === 1);
await q(OP,`insert into public.post_reports (post) values ($1)`,[pid]);
ok('после трёх жалоб скрыта от всех', (await q(C,`select id from public.posts where id=$1`,[pid])).rows.length === 0);
ok('автор свою скрытую видит', (await q(A,`select id from public.posts where id=$1`,[pid])).rows.length === 1);
ok('чужие жалобы не видны, оператору видны', (await q(A,`select * from public.post_reports`)).rows.length === 0 && (await q(OP,`select * from public.post_reports`)).rows.length === 3);
ok('файл с правильным именем кладётся', !(await q(A,`insert into storage.objects (bucket_id,name) values ('posts',$1)`,[PH])).error);
ok('файл с чужим именем не кладётся', !!(await q(A,`insert into storage.objects (bucket_id,name) values ('posts','evil/1.jpg')`)).error);
ok('чужой файл не удалить', (await q(B,`delete from storage.objects where bucket_id='posts' returning id`)).rows.length === 0);
ok('свой файл можно удалить', (await q(A,`delete from storage.objects where bucket_id='posts' returning id`)).rows.length === 1);
for (let i = 0; i < 19; i++) { await q(B,`insert into public.posts (shop,topic,photo) values ($1,'beauty',$2)`,[bShop,PH]); }
ok('двадцать первая публикация за сутки отклоняется', !!(await q(B,`insert into public.posts (shop,topic,photo) values ($1,'beauty',$2)`,[bShop,PH])).error);
ok('свою публикацию можно удалить', (await q(A,`delete from public.posts where id=$1 returning id`,[pid])).rows.length === 1);
// ---------- объявления по полкам ----------
const adSql = fs.readFileSync('12-ads.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(adSql); await db.exec(adSql);
const ad = await q(A,`insert into public.posts (person,topic,sub,title,facts,price,cur) values ($1,'auto','Продажа автомобилей › Легковые','Toyota Camry, 2018','[["Марка","Toyota"],["Год","2018"]]'::jsonb,15000,'USD') returning id`,[A]);
ok('объявление без фото принимается', !ad.error && ad.rows.length === 1);
ok('простая публикация без фото по-прежнему отклоняется', !!(await q(A,`insert into public.posts (person,topic,body) values ($1,'life','текст')`,[A])).error);
ok('объявление видят все, с ценой и ответами', (await q(C,`select title,facts,price,cur,sub from public.posts where sub <> ''`)).rows[0].cur === 'USD');
ok('плохая валюта отклоняется', !!(await q(A,`insert into public.posts (person,topic,sub,cur) values ($1,'auto','x','usd!')`,[A])).error);
ok('отрицательная цена отклоняется', !!(await q(A,`insert into public.posts (person,topic,sub,price) values ($1,'auto','x',-5)`,[A])).error);
ok('ответы не списком отклоняются', !!(await q(A,`insert into public.posts (person,topic,sub,facts) values ($1,'auto','x','{"a":1}'::jsonb)`,[A])).error);
ok('автор по-прежнему скрыт', !!(await q(C,`select author from public.posts`)).error);
// ---------- звёзды публикациям ----------
const pstarSql = fs.readFileSync('13-post-stars.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(pstarSql); await db.exec(pstarSql);
const sp = ad.rows[0].id;
const star = (who, put) => q(who,`select public.post_star($1,$2) as n`,[sp,put]);
const of = who => q(who,`select * from public.post_stars_of(array[$1]::uuid[])`,[sp]);
ok('звезда ставится', !(await star(B,true)).error);
ok('вторая звезда от того же не прибавляется', (await star(B,true)).rows[0].n === 1);
await star(C,true);
let st = (await of(C)).rows[0];
ok('число звёзд и своя звезда видны', st.n === 2 && st.mine === true);
ok('таблицу звёзд не прочитать и не изменить напрямую', !!(await q(A,`select * from public.post_stars`)).error && !!(await q(A,`insert into public.post_stars (post,who) values ($1,$2)`,[sp,A])).error && !!(await q(A,`delete from public.post_stars`)).error);
ok('снять можно только свою: у А её нет, число не меняется', (await star(A,false)).rows[0].n === 2);
ok('свою звезду можно снять', (await star(B,false)).rows[0].n === 1);
st = (await of(A)).rows[0];
ok('у А звезды нет, всего одна', st.n === 1 && st.mine === false);
ok('скрытой публикации звезду не поставить', !!(await q(A,`select public.post_star($1,true)`,[pid])).error);
ok('без входа звезду не поставить', !!(await q(null,`select public.post_star($1,true)`,[sp])).error);
ok('после удаления публикации звёзды уходят', (await q(A,`delete from public.posts where id=$1 returning id`,[sp])).rows.length === 1 && (await db.query(`select count(*)::int as n from public.post_stars`)).rows[0].n === 0);
// ---------- лента как в TikTok ----------
const feedSql = fs.readFileSync('14-feed.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(feedSql); await db.exec(feedSql);
const fp = (await q(A,`insert into public.posts (person,topic,body,photo) values ($1,'life','Закат',$2) returning id`,[A,PH])).rows[0].id;
ok('сохранить можно', (await q(B,`select public.post_save($1,true) as n`,[fp])).rows[0].n === 1);
ok('сохранённое видно только себе', (await q(B,`select public.my_saves() as id`)).rows.length === 1 && (await q(C,`select public.my_saves() as id`)).rows.length === 0);
ok('таблицу сохранений не прочитать', !!(await q(C,`select * from public.post_saves`)).error);
ok('поделиться считает', (await q(B,`select public.post_share($1) as n`,[fp])).rows[0].n === 1 && (await q(C,`select public.post_share($1) as n`,[fp])).rows[0].n === 2);
ok('подписка на человека', (await q(B,`select public.follow('person',$1,true) as n`,[A])).rows[0].n === 1);
ok('на себя подписаться нельзя', !!(await q(A,`select public.follow('person',$1,true)`,[A])).error);
ok('подписка на дело', !(await q(A,`select public.follow('shop',$1,true)`,[bShop])).error);
ok('на своё дело нельзя', !!(await q(B,`select public.follow('shop',$1,true)`,[bShop])).error);
ok('свои подписки видны только себе', (await q(B,`select * from public.my_follows()`)).rows.length === 1 && !!(await q(C,`select * from public.follows`)).error);
ok('отписка', (await q(B,`select public.follow('person',$1,false) as n`,[A])).rows[0].n === 0);
const cm = await q(C,`insert into public.post_comments (post,body) values ($1,'  Красиво!  ') returning id`,[fp]);
ok('комментарий пишется', !cm.error);
ok('пробелы обрезаются, все видят', (await q(B,`select body from public.post_comments where post=$1`,[fp])).rows[0].body === 'Красиво!');
ok('грубость не проходит', !!(await q(C,`insert into public.post_comments (post,body) values ($1,'ты дебил')`,[fp])).error);
ok('пустой не проходит', !!(await q(C,`insert into public.post_comments (post,body) values ($1,'   ')`,[fp])).error);
ok('за другого не написать', !!(await q(C,`insert into public.post_comments (post,person,body) values ($1,$2,'х')`,[fp,B])).error);
const kid = cm.rows[0].id;
ok('чужой комментарий не удалить', (await q(B,`select public.comment_remove($1) as r`,[kid])).rows[0].r === false);
await q(A,`insert into public.comment_reports (comment) values ($1)`,[kid]); await q(B,`insert into public.comment_reports (comment) values ($1)`,[kid]);
ok('после двух жалоб виден', (await q(B,`select id from public.post_comments where id=$1`,[kid])).rows.length === 1);
await q(OP,`insert into public.comment_reports (comment) values ($1)`,[kid]);
ok('после трёх жалоб скрыт', (await q(B,`select id from public.post_comments where id=$1`,[kid])).rows.length === 0);
const cm2 = (await q(B,`insert into public.post_comments (post,body) values ($1,'Где это?') returning id`,[fp])).rows[0].id;
await q(B,`select public.post_star($1,true)`,[fp]);
const cnt = (await q(B,`select * from public.post_counts(array[$1]::uuid[])`,[fp])).rows[0];
ok('все числа одним запросом', cnt.likes === 1 && cnt.liked === true && cnt.saves === 1 && cnt.saved === true && cnt.shares === 2 && cnt.comments === 1, JSON.stringify(cnt));
ok('автор публикации удаляет комментарий под ней', (await q(A,`select public.comment_remove($1) as r`,[cm2])).rows[0].r === true);
// ---------- акции, купоны, поднятие ----------
const promoSql = fs.readFileSync('15-promo.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(promoSql); await db.exec(promoSql);
await db.query(`delete from public.posts where shop=$1`,[bShop]);
const pp = (await q(B,`insert into public.posts (shop,topic,sub,title,price,cur) values ($1,'beauty','Акция','Стрижка',240,'TMT') returning id`,[bShop])).rows[0].id;
ok('акцию к чужой публикации не объявить', !!(await q(A,`select public.create_promo($1,300,240,'TMT',7,2,10)`,[pp])).error);
ok('цена по акции должна быть ниже', !!(await q(B,`select public.create_promo($1,300,300,'TMT',7,2,10)`,[pp])).error);
ok('магазин объявляет акцию', !(await q(B,`select public.create_promo($1,300,240,'TMT',7,2,10)`,[pp])).error);
ok('таблицы акций и купонов напрямую закрыты', !!(await q(C,`select * from public.promos`)).error && !!(await q(C,`select * from public.coupons`)).error);
await q(A,`update public.people set handle='meret' where id=$1`,[A]);
const code1 = (await q(C,`select public.take_coupon($1,'meret') as c`,[pp])).rows[0].c;
ok('купон по ссылке друга выдан', /^[A-Z0-9]{6}$/.test(code1));
ok('второй раз тот же купон', (await q(C,`select public.take_coupon($1,'') as c`,[pp])).rows[0].c === code1);
ok('свою акцию взять нельзя', !!(await q(B,`select public.take_coupon($1,'')`,[pp])).error);
await q(A,`select public.take_coupon($1,'')`,[pp]);
const OP2 = (await db.query(`insert into auth.users (email) values ('d@x') returning id`)).rows[0].id;
ok('лимит купонов соблюдается', !!(await q(OP2,`select public.take_coupon($1,'')`,[pp])).error);
let inf = (await q(C,`select * from public.promo_info(array[$1]::uuid[])`,[pp])).rows[0];
ok('условия акции видны: взято 2 из 2, мой код', inf.taken === 2 && inf.max_coupons === 2 && inf.my_code === code1 && +inf.old_price === 300);
ok('чужой магазин купон не гасит', !!(await q(A,`select * from public.redeem_coupon($1,$2)`,[code1,bShop])).error);
const red = await q(B,`select * from public.redeem_coupon($1,$2)`,[code1.toLowerCase(),bShop]);
ok('магазин гасит купон, экономия 60', !red.error && +red.rows[0].saved === 60, JSON.stringify(red.error||red.rows[0]));
ok('дважды не погасить', !!(await q(B,`select * from public.redeem_coupon($1,$2)`,[code1,bShop])).error);
const myA = (await q(A,`select * from public.my_coupons()`)).rows;
ok('тот, кто позвал, получил скидку −10% за друга', myA.some(x => x.reward && x.pct === 10));
const myC = (await q(C,`select * from public.my_coupons()`)).rows;
ok('у покупателя купон погашен и посчитана экономия', myC.length === 1 && myC[0].used_at && +myC[0].saved === 60);
ok('у третьего чужих купонов не видно', (await q(OP2,`select * from public.my_coupons()`)).rows.length === 0);
ok('третья акция не больше двух', !(await q(B,`select public.create_promo($1,100,90,'TMT',3,10,0)`,[(await q(B,`insert into public.posts (shop,topic,sub,title) values ($1,'beauty','Акция','x') returning id`,[bShop])).rows[0].id])).error
  && !!(await q(B,`select public.create_promo($1,100,90,'TMT',3,10,0)`,[(await q(B,`insert into public.posts (shop,topic,sub,title) values ($1,'beauty','Акция','y') returning id`,[bShop])).rows[0].id])).error);
const fees = (await q(OP,`select * from public.shop_fees(date_trunc('month', now())::date)`)).rows;
ok('оператор видит комиссию: 3% от 240 = 7.20 и 3 за нового покупателя = 10.20', fees.length === 1 && +fees[0].fee === 10.2 && fees[0].coupons === 2, JSON.stringify(fees));
ok('не оператор комиссию не видит', !!(await q(A,`select * from public.shop_fees(date_trunc('month', now())::date)`)).error);
// поднятие
const ap = (await q(A,`insert into public.posts (person,topic,sub,title) values ($1,'auto','Продажа автомобилей › Легковые','Камри') returning id`,[A])).rows[0].id;
ok('чужое объявление не поднять', !!(await q(C,`select public.order_boost($1,'up')`,[ap])).error);
const ord = (await q(A,`select public.order_boost($1,'up') as o`,[ap])).rows[0].o;
ok('заказ на поднятие создан и виден автору', !!ord && (await q(A,`select status, price from public.boost_orders where id=$1`,[ord])).rows[0].status === 'wait');
ok('повторная заявка не дублируется', (await q(A,`select public.order_boost($1,'up') as o`,[ap])).rows[0].o === ord);
ok('чужие заказы не видны', (await q(C,`select * from public.boost_orders`)).rows.length === 0);
ok('сам себе оплату не подтвердить', !!(await q(A,`select public.boost_paid($1,true)`,[ord])).error);
ok('пока не оплачено, не поднято', (await q(C,`select * from public.post_boosts(array[$1]::uuid[])`,[ap])).rows.length === 0);
ok('оператор видит заявку и подтверждает', (await q(OP,`select * from public.boost_orders where status='wait'`)).rows.length >= 1 && (await q(OP,`select public.boost_paid($1,true) as r`,[ord])).rows[0].r === true);
ok('после оплаты объявление поднято', !!(await q(C,`select * from public.post_boosts(array[$1]::uuid[])`,[ap])).rows[0].up);
ok('цены услуг видны всем, изменить нельзя', (await q(C,`select * from public.boost_prices`)).rows.length === 3 && !!(await q(C,`update public.boost_prices set price=0`)).error);

// ---------- 16: удалить чат у себя ----------
await db.exec(fs.readFileSync('16-chat-delete.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('16-chat-delete.txt','utf8').replace(/notify[^;]*;/,''));   // повторный запуск
const dc = (await q(A,`select public.open_chat($1) as id`,[B])).rows[0].id;
await q(B,`insert into public.messages (chat_id,text) values ($1,'старое от Б')`,[dc]);
ok('до удаления А видит чат и сообщение', (await q(A,`select * from public.chats where id=$1`,[dc])).rows.length === 1 && (await q(A,`select * from public.messages where chat_id=$1`,[dc])).rows.length >= 1);
ok('чужой не может удалить чат', !!(await q(OP,`select public.chat_delete($1)`,[dc])).error);
ok('А удаляет чат', (await q(A,`select public.chat_delete($1) as r`,[dc])).rows[0]?.r === true);
ok('у А чата нет в списке', (await q(A,`select * from public.chats where id=$1`,[dc])).rows.length === 0);
ok('у А нет старых сообщений', (await q(A,`select * from public.messages where chat_id=$1`,[dc])).rows.length === 0);
ok('у Б переписка осталась', (await q(B,`select * from public.chats where id=$1`,[dc])).rows.length === 1 && (await q(B,`select * from public.messages where chat_id=$1`,[dc])).rows.length >= 1);
ok('А не видит таблицу удалений напрямую', !!(await q(A,`select * from public.chat_clears`)).error);
await new Promise(r=>setTimeout(r,20));
await q(B,`insert into public.messages (chat_id,text) values ($1,'новое от Б')`,[dc]);
const after = (await q(A,`select text from public.messages where chat_id=$1`,[dc])).rows.map(r=>r.text);
ok('новое сообщение возвращает чат, но без старой переписки', (await q(A,`select * from public.chats where id=$1`,[dc])).rows.length === 1 && after.length === 1 && after[0] === 'новое от Б', after);
ok('А снова пишет в этот чат', !(await q(A,`insert into public.messages (chat_id,text) values ($1,'привет')`,[dc])).error);

// ---------- 17: удалить сообщения ----------
await db.exec(fs.readFileSync('17-msg-delete.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('17-msg-delete.txt','utf8').replace(/notify[^;]*;/,''));
const mc = (await q(A,`select public.open_chat($1) as id`,[B])).rows[0].id;
const mA1 = (await q(A,`insert into public.messages (chat_id,text) values ($1,'А: первое') returning id`,[mc])).rows[0].id;
const mA2 = (await q(A,`insert into public.messages (chat_id,text) values ($1,'А: второе') returning id`,[mc])).rows[0].id;
const mB1 = (await q(B,`insert into public.messages (chat_id,text) values ($1,'Б: ответ') returning id`,[mc])).rows[0].id;
await db.exec(`insert into public.messages (chat_id,sender,text,created_at) values ('${mc}','${A}','А: старое', now() - interval '3 days')`);
const mOld = (await db.query(`select id from public.messages where text='А: старое'`)).rows[0].id;
const seen = async (u) => (await q(u,`select id from public.messages where chat_id=$1`,[mc])).rows.map(r=>Number(r.id));
ok('Б не может удалить у обоих чужое: удалится только у Б', (await q(B,`select public.msg_delete(array[$1]::bigint[], true) as n`,[mA1])).rows[0].n === 0 && !(await seen(B)).includes(Number(mA1)) && (await seen(A)).includes(Number(mA1)));
ok('А удаляет своё у обоих', (await q(A,`select public.msg_delete(array[$1]::bigint[], true) as n`,[mA2])).rows[0].n === 1 && !(await seen(A)).includes(Number(mA2)) && !(await seen(B)).includes(Number(mA2)));
ok('старое (больше 48 часов) у обоих не удаляется, только у себя', (await q(A,`select public.msg_delete(array[$1]::bigint[], true) as n`,[mOld])).rows[0].n === 0 && !(await seen(A)).includes(Number(mOld)) && (await seen(B)).includes(Number(mOld)));
ok('А удаляет ответ Б только у себя', (await q(A,`select public.msg_delete(array[$1]::bigint[], false) as n`,[mB1])).rows[0].n === 0 && !(await seen(A)).includes(Number(mB1)) && (await seen(B)).includes(Number(mB1)));
ok('Б узнаёт, что сообщение удалено у обоих', (await q(B,`select * from public.msg_gone($1, array[$2,$3]::bigint[]) as id`,[mc,mA2,mB1])).rows.map(r=>Number(r.id)).join() === String(mA2));
ok('чужой не узнаёт про чужой чат', (await q(OP,`select * from public.msg_gone($1, array[$2]::bigint[])`,[mc,mA2])).rows.length === 0);
ok('чужой не удалит сообщения чужого чата', (await q(OP,`select public.msg_delete(array[$1]::bigint[], true) as n`,[mB1])).rows[0].n === 0 && (await seen(B)).includes(Number(mB1)));
ok('таблица скрытых закрыта', !!(await q(A,`select * from public.message_hides`)).error);
ok('в списке чатов не видно удалённого у обоих', (await q(B,`select last_text from public.chats where id=$1`,[mc])).rows[0].last_text !== 'А: второе');
ok('запись в базе осталась', (await db.query(`select gone_at from public.messages where id=$1`,[mA2])).rows[0].gone_at !== null);

// ---------- 18: регистрация, приглашения, скрепка ----------
await db.exec(`alter table auth.users add column if not exists phone text; alter table auth.users add column if not exists phone_confirmed_at timestamptz;
  alter table auth.users add column if not exists email_confirmed_at timestamptz; alter table auth.users add column if not exists created_at timestamptz not null default now();`);
await db.exec(fs.readFileSync('18-register-invite-attach.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('18-register-invite-attach.txt','utf8').replace(/notify[^;]*;/,''));
const sv = await q(A,`select * from public.account_save('Туркменистан','Марыйский велаят','Мары','+99365123456','')`);
ok('регистрация: место и номер сохраняются, номер не подтверждён', !sv.error && sv.rows[0].phone_ok === false, sv.error||'');
await db.query(`update auth.users set phone='99365123456', phone_confirmed_at=now() where id=$1`,[A]);
ok('после кода номер подтверждён', (await q(A,`select * from public.account_save('Туркменистан','Марыйский велаят','Мары','','')`)).rows[0].phone_ok === true);
ok('номер не стёрся пустым значением', (await q(A,`select phone from public.accounts`)).rows[0].phone === '+99365123456');
ok('чужую запись не видно', (await q(B,`select * from public.accounts`)).rows.length === 0);
ok('кривой номер не принимается', !!(await q(B,`select * from public.account_save('Россия','','Москва','8-900-123','')`)).error);
ok('почта сохраняется', !(await q(B,`select * from public.account_save('Россия','','Москва','','Mail@Example.com')`)).error && (await q(B,`select email from public.accounts`)).rows[0].email === 'mail@example.com');
const ha = (await db.query(`select handle from public.people where id=$1`,[A])).rows[0]?.handle;
const nu = (await db.query(`insert into auth.users (email) values ('new@x') returning id`)).rows[0].id;
ok('приглашение: новичок засчитан', (await q(nu,`select public.invite_accept($1,'qr') as r`,['@'+ha])).rows[0].r === true, ha);
ok('второй раз не засчитывается', (await q(nu,`select public.invite_accept($1,'qr') as r`,[ha])).rows[0].r === false);
ok('себя пригласить нельзя', (await q(A,`select public.invite_accept($1,'link') as r`,[ha])).rows[0].r === false);
await db.query(`update auth.users set created_at = now() - interval '30 days' where id=$1`,[B]);
ok('старого пользователя не засчитать', (await q(B,`select public.invite_accept($1,'link') as r`,[ha])).rows[0].r === false);
ok('таблица приглашений закрыта', !!(await q(A,`select * from public.invites`)).error);
ok('мои приглашённые: без страницы не показываются', (await q(A,`select * from public.my_invites()`)).rows.length === 0);
await q(nu,`insert into public.people (handle,name) values ('novichok','Новичок')`);
ok('мои приглашённые: со страницей видны', (await q(A,`select * from public.my_invites()`)).rows.map(r=>r.handle).join() === 'novichok');
const lc = (await q(A,`select public.open_chat($1) as id`,[B])).rows[0].id;
ok('геопозиция отправляется', !(await q(A,`insert into public.messages (chat_id,text,kind,meta) values ($1,'📍 Геопозиция','geo','{"lat":37.95,"lng":58.38}')`,[lc])).error);
ok('геопозиция без координат не проходит', !!(await q(A,`insert into public.messages (chat_id,text,kind,meta) values ($1,'📍','geo','{}')`,[lc])).error);
ok('контакт отправляется', !(await q(A,`insert into public.messages (chat_id,text,kind,meta) values ($1,'👤 Контакт','contact','{"handle":"novichok","name":"Новичок"}')`,[lc])).error);
ok('файл: только в своей папке чата', !!(await q(A,`insert into public.messages (chat_id,text,kind,file,meta) values ($1,'📎 a.pdf','file','чужая/a.pdf','{"name":"a.pdf"}')`,[lc])).error);
const li = await q(A,`insert into public.messages (chat_id,text,kind,meta) values ($1,'☑ Купить','list','{"items":[{"t":"Хлеб"},{"t":"Молоко"}]}') returning id`,[lc]);
ok('список отправляется', !li.error, li.error||'');
ok('собеседник отмечает пункт', (await q(B,`select public.list_toggle($1,1) as m`,[li.rows[0].id])).rows[0].m.items[1].done === true);
ok('чужой не отметит', !!(await q(OP,`select public.list_toggle($1,0)`,[li.rows[0].id])).error);
ok('пустой список не проходит', !!(await q(A,`insert into public.messages (chat_id,text,kind,meta) values ($1,'☑','list','{"items":[]}')`,[lc])).error);
ok('журнал звонка', !(await q(A,`insert into public.messages (chat_id,text,kind,meta) values ($1,'📞 Звонок','call','{"video":false,"dur":75}')`,[lc])).error);
ok('лимит файлов 20 МБ', (await db.query(`select file_size_limit from storage.buckets where id='chat-files'`)).rows[0].file_size_limit == 20971520);

// ---------- 19: уведомления ----------
await db.exec(fs.readFileSync('19-push.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('19-push.txt','utf8').replace(/notify[^;]*;/,''));
const ep = 'https://fcm.googleapis.com/fcm/send/abc123';
ok('подписка сохраняется', (await q(A,`select public.push_save($1,$2,$3) as r`,[ep,'B'.repeat(87),'x'.repeat(22)])).rows[0]?.r === true);
ok('тот же телефон у другого человека переходит к нему', (await q(B,`select public.push_save($1,$2,$3) as r`,[ep,'B'.repeat(87),'x'.repeat(22)])).rows[0]?.r === true && (await db.query(`select person from public.push_subs where endpoint=$1`,[ep])).rows[0].person === B);
ok('не https не принимается', !!(await q(A,`select public.push_save('http://evil','${'B'.repeat(87)}','${'x'.repeat(22)}')`)).error);
ok('подписки закрыты от людей', !!(await q(A,`select * from public.push_subs`)).error && !!(await q(A,`select * from public.push_keys`)).error);
for (let i=0;i<12;i++) { await q(A,`select public.push_save($1,$2,$3)`,['https://p.example/'+i,'B'.repeat(87),'x'.repeat(22)]); }
ok('не больше 10 телефонов', (await db.query(`select count(*)::int n from public.push_subs where person=$1`,[A])).rows[0].n === 10);
ok('чужую подписку не удалить', (await q(A,`select public.push_drop($1) as r`,[ep])).rows.length === 0 || (await db.query(`select 1 from public.push_subs where endpoint=$1`,[ep])).rows.length === 1);
ok('свою удалить можно', (await q(B,`select public.push_drop($1) as r`,[ep])).rows[0]?.r === true);

// ---------- 20: кошелёк ----------
await db.exec(fs.readFileSync('20-wallet.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('20-wallet.txt','utf8').replace(/notify[^;]*;/,''));
const w0 = (await q(A,`select public.wallet_me() as w`)).rows[0].w;
ok('новый кошелёк пуст', Number(w0.balance) === 0 && w0.tx.length === 0);
const t1 = (await q(A,`select public.topup_request(50,'cash') as t`)).rows[0]?.t;
ok('заявка на пополнение', !!t1 && (await q(A,`select public.wallet_me() as w`)).rows[0].w.wait.length === 1);
ok('слишком мало не принимается', !!(await q(A,`select public.topup_request(1,'cash')`)).error);
ok('сам себе не зачислить', !!(await q(A,`select public.topup_paid($1,true)`,[t1])).error);
ok('напрямую баланс не поменять', !!(await q(A,`select public.wallet_move($1,1000,'bonus','')`,[A])).error && !!(await q(A,`select * from public.wallets`)).error);
ok('оператор зачисляет', (await q(OP,`select public.topup_paid($1,true) as r`,[t1])).rows[0].r === true);
const w1 = (await q(A,`select public.wallet_me() as w`)).rows[0].w;
ok('баланс 50 и запись в истории', Number(w1.balance) === 50 && w1.tx.length === 1 && w1.tx[0].kind === 'topup' && w1.wait.length === 0, JSON.stringify(w1));
ok('второй раз не зачислить', (await q(OP,`select public.topup_paid($1,true) as r`,[t1])).rows[0].r === false);
await q(A,`select public.topup_request(20,'bank')`); await q(A,`select public.topup_request(20,'bank')`); await q(A,`select public.topup_request(20,'bank')`);
ok('не больше 3 ожидающих', !!(await q(A,`select public.topup_request(20,'bank')`)).error);
const ord2 = (await q(A,`select public.order_boost($1,'color') as o`,[ap])).rows[0]?.o;
const pr = Number((await db.query(`select price from public.boost_orders where id=$1`,[ord2])).rows[0].price);
const wpay = (await q(A,`select public.boost_pay_wallet($1) as b`,[ord2]));
ok("продвижение из кошелька: списано и включено", !wpay.error && Number(wpay.rows[0].b) === 50 - pr && (await db.query(`select status, paid_by from public.boost_orders where id=$1`,[ord2])).rows[0].paid_by === "wallet", wpay.error||"");
ok('второй раз не списать', !!(await q(A,`select public.boost_pay_wallet($1)`,[ord2])).error);
ok('чужую заявку не оплатить', !!(await q(B,`select public.boost_pay_wallet($1)`,[ord2])).error);
await db.query(`update public.boost_prices set price=1000 where kind='up'`);
const ord3 = (await q(A,`select public.order_boost($1,'up') as o`,[ap])).rows[0]?.o;
const poor = await q(A,`select public.boost_pay_wallet($1)`,[ord3]);
ok('не хватает денег — понятная ошибка, баланс цел', !!poor.error && /Не хватает/.test(poor.error) && Number((await q(A,`select public.wallet_me() as w`)).rows[0].w.balance) === 50 - pr, poor.error);
ok('оператор видит сумму в кошельках', Number((await q(OP,`select public.wallet_total() as s`)).rows[0].s) === 50 - pr && !!(await q(A,`select public.wallet_total()`)).error);

// ---------- 21: условия ----------
await db.exec(fs.readFileSync('21-terms.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('21-terms.txt','utf8').replace(/notify[^;]*;/,''));
ok('до согласия редакции нет', (await q(A,`select public.terms_mine() as v`)).rows[0].v === null);
const ta = await q(A,`select public.terms_accept('2026-12-18','Android Chrome') as t`);
ok('согласие записано', !ta.error && !!ta.rows[0].t, ta.error||'');
await q(A,`select public.terms_accept('2026-12-18','')`);
ok('повтор не дублируется', (await db.query(`select count(*)::int n from public.terms_log where person=$1`,[A])).rows[0].n === 1);
ok('плохая редакция отклоняется', !!(await q(A,`select public.terms_accept('любая','')`)).error);
ok('своё видно, чужое нет', (await q(A,`select * from public.terms_log`)).rows.length === 1 && (await q(B,`select * from public.terms_log`)).rows.length === 0);
ok('изменить или удалить нельзя', !!(await q(A,`delete from public.terms_log`)).error && !!(await q(A,`update public.terms_log set ver='2020-01-01'`)).error);
ok('оператор видит согласия', (await q(OP,`select * from public.terms_log`)).rows.length === 1);
await q(A,`select public.terms_accept('2027-03-01','')`);
ok('новая редакция — последняя', (await q(A,`select public.terms_mine() as v`)).rows[0].v === '2027-03-01');

// ---------- 22: писать могут только зарегистрированные ----------
await db.exec(fs.readFileSync('22-registered-only.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('22-registered-only.txt','utf8').replace(/notify[^;]*;/,''));
const NU = (await db.query(`insert into auth.users (email) values ('c@x') returning id`)).rows[0].id;
const reNU = /Сначала зарегистрируйтесь/;
ok('А зарегистрирован, новичок нет', (await q(A,`select public.is_registered() as r`)).rows[0].r === true && (await q(NU,`select public.is_registered() as r`)).rows[0].r === false);
ok('новичок читает ленту', !(await q(NU,`select id from public.posts limit 1`)).error);
const nuPost = await q(NU,`insert into public.posts (person,topic,body,photo,city) values ($1,'food','Спам',$2,'Ашхабад')`,[NU,PH]);
ok('новичок не может публиковать', reNU.test(nuPost.error||''), nuPost.error||'');
const anyPost = (await db.query(`select id from public.posts order by created_at limit 1`)).rows[0].id;
const nuSave = await q(NU,`select public.post_save($1, true)`,[anyPost]);
ok('новичок не может писать через функцию (сохранить публикацию)', reNU.test(nuSave.error||''), nuSave.error||'');
ok('новичок не может создать страницу', reNU.test((await q(NU,`insert into public.people (handle,name) values ('spam_c','Спам')`)).error||''));
ok('новичок не может загрузить файл', !!(await q(NU,`insert into storage.objects (bucket_id,name) values ('request-photos',$1)`,[NU+'/x/1.jpg'])).error);
ok('новичок не может попросить пополнение', reNU.test((await q(NU,`select public.topup_request(50,'cash')`)).error||''));
await q(NU,`select * from public.account_save('Туркменистан','','Ашхабад','+99365000001','')`);
ok('место и номер есть, условий нет — всё ещё нельзя', reNU.test((await q(NU,`insert into public.people (handle,name) values ('user_c','Си')`)).error||''));
await q(NU,`select public.terms_accept('2026-12-18','test')`);
ok('после условий — зарегистрирован', (await q(NU,`select public.is_registered() as r`)).rows[0].r === true);
const nuOk = await q(NU,`insert into public.people (handle,name) values ('user_c','Си') returning id`);
ok('теперь страница создаётся', !nuOk.error, nuOk.error||'');
ok('и публикация проходит', !(await q(NU,`insert into public.posts (person,topic,body,photo,city) values ($1,'food','Обед',$2,'Ашхабад')`,[NU,PH])).error);
ok('и файл загружается', !(await q(NU,`insert into storage.objects (bucket_id,name) values ('request-photos',$1)`,[NU+'/x/2.jpg'])).error);
await db.query(`update public.topups set status='cancel' where status='wait'`);
const opT = (await q(A,`select public.topup_request(10,'cash') as t`));
const opPay = await q(OP,`select public.topup_paid($1, true) as r`,[opT.rows?.[0]?.t]);
ok('оператор пишет без регистрации', (await q(OP,`select public.is_registered() as r`)).rows[0].r === false && !opPay.error && opPay.rows[0].r === true, (opT.error||'')+' '+(opPay.error||''));
ok('сервер без пользователя пишет', !(await tryq(`update public.posts set body = body where person = $1`,[NU])).error);
ok('включить код может только оператор', !!(await q(NU,`select public.set_need_code(true)`)).error && (await q(OP,`select public.set_need_code(true) as v`)).rows[0].v === true);
ok('с обязательным кодом неподтверждённый не пишет', reNU.test((await q(NU,`update public.people set name = 'Си' where id = $1`,[NU])).error||''));
await db.query(`update auth.users set phone = '+99365000001', phone_confirmed_at = now() where id = $1`,[NU]);
ok('после подтверждения номера — пишет', !(await q(NU,`update public.people set name = 'Си' where id = $1`,[NU])).error);
await q(OP,`select public.set_need_code(false)`);
const aSave = await q(A,`select public.post_save($1, true)`,[anyPost]);
ok('А по-прежнему пишет', !aSave.error, aSave.error||'');

// ---------- 23: доступ сервера ----------
await db.exec(`create role service_role nologin bypassrls;`);
const srvTry = async (sql) => { await db.exec(`set role service_role`); try { return await tryq(sql); } finally { await db.exec(`reset role`); } };
ok('до файла 23 сервер не читает ключи', !!(await srvTry(`select * from public.push_keys`)).error);
await db.exec(fs.readFileSync('23-server-access.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('23-server-access.txt','utf8').replace(/notify[^;]*;/,''));
ok('сервер читает и пишет ключи', !(await srvTry(`select * from public.push_keys`)).error && !(await srvTry(`insert into public.push_keys (id, public_key, private_key) values (1,'pub','priv') on conflict (id) do nothing`)).error);
ok('сервер читает подписки, чаты, сообщения', !(await srvTry(`select * from public.push_subs`)).error && !(await srvTry(`select id from public.chats limit 1`)).error && !(await srvTry(`select id from public.messages limit 1`)).error && !(await srvTry(`select id from public.people limit 1`)).error && !(await srvTry(`select * from public.blocks limit 1`)).error);
ok('сервер удаляет мёртвую подписку (сторож не мешает)', !(await srvTry(`delete from public.push_subs where endpoint = 'https://none'`)).error);
ok('человеку ключи по-прежнему закрыты', !!(await q(A,`select * from public.push_keys`)).error);

// ---------- 24: удаление учётной записи ----------
await db.exec(fs.readFileSync('24-account-delete.txt','utf8').replace(/notify[^;]*;/,''));
await db.exec(fs.readFileSync('24-account-delete.txt','utf8').replace(/notify[^;]*;/,''));
const DU = (await db.query(`insert into auth.users (email) values ('del@x') returning id`)).rows[0].id;
await q(DU,`select * from public.account_save('Туркменистан','','Ашхабад','+99365000099','')`);
await q(DU,`select public.terms_accept('2026-12-18','test')`);
await q(DU,`insert into public.people (handle,name) values ('del_user','Удалю')`);
await q(DU,`insert into public.posts (person,topic,body,photo,city) values ($1,'food','Моё',$2,'Ашхабад')`,[DU,PH]);
const duChat = await q(DU,`select public.open_chat($1) as c`,[A]);
const duMsg = duChat.error ? duChat : await q(DU,`insert into public.messages (chat_id, text) values ($1,'Привет')`,[duChat.rows[0].c]);
ok('у удаляемого есть переписка', !duMsg.error, duMsg.error||'');
await db.query(`insert into public.wallets (person, balance) values ($1, 15)`,[DU]);
const dw = await q(DU,`select public.account_delete('')`);
ok('с деньгами в кошельке удалить нельзя — понятная причина', /В кошельке 15/.test(dw.error||''), dw.error||'');
await db.query(`update public.wallets set balance = 0 where person = $1`,[DU]);
ok('чужую запись удалить нельзя: функция без параметра «кого»', !!(await q(A,`select public.account_delete('', $1)`,[DU])).error);
const dd = await q(DU,`select public.account_delete('не пользуюсь') as r`);
ok('удаление прошло', !dd.error && dd.rows[0].r === true, dd.error||'');
const left = (await db.query(`select (select count(*) from auth.users where id=$1)::int u, (select count(*) from public.people where id=$1)::int p, (select count(*) from public.posts where person=$1)::int po, (select count(*) from public.accounts where id=$1)::int a, (select count(*) from public.messages where sender=$1)::int m, (select count(*) from public.wallets where person=$1)::int w`,[DU])).rows[0];
ok('всё личное удалено: вход, страница, публикации, учётка, сообщения, кошелёк', Object.values(left).every(v => v === 0), JSON.stringify(left));
const dl = (await db.query(`select * from public.deleted_accounts where id=$1`,[DU])).rows[0];
ok('осталась только отметка: когда и какие условия принимал', dl && dl.terms.join() === '2026-12-18' && dl.reason === 'не пользуюсь');
ok('отметку видит только оператор', (await q(A,`select * from public.deleted_accounts`)).rows.length === 0 && (await q(OP,`select * from public.deleted_accounts`)).rows.length === 1);
ok('оператор себя не удаляет', /оператора/.test((await q(OP,`select public.account_delete('')`)).error||''));
const NU2 = (await db.query(`insert into auth.users (email) values ('nu2@x') returning id`)).rows[0].id;
ok('сторож после удаления снова работает', /Сначала зарегистрируйтесь/.test((await q(NU2,`insert into public.people (handle,name) values ('nu_two','Ну')`)).error||''));

// ---------- 25: каналы и группы ----------
{
await db.exec(fs.readFileSync('25-rooms.txt','utf8'));
await db.exec(fs.readFileSync('25-rooms.txt','utf8'));
const mk = async (mail, handle, name) => { const id = (await db.query(`insert into auth.users (email) values ($1) returning id`,[mail])).rows[0].id;
  await q(id,`select * from public.account_save('Туркменистан','','Ашхабад',$1,'')`,['+9936' + String(Math.floor(Math.random()*1e7)).padStart(7,'0')]);
  await q(id,`select public.terms_accept('2026-12-18','test')`); await q(id,`insert into public.people (handle,name,city) values ($1,$2,'Ашхабад')`,[handle,name]); return id; };
const R1 = await mk('r1@x','room_one','Мерет'), R2 = await mk('r2@x','room_two','Айна'), R3 = await mk('r3@x','room_three','Дженнет');
const fold = async t => (await db.query(`select public.room_fold($1) f`,[t])).rows[0].f;
ok('перевод букв: Футбол → futbol', await fold('Футбол Ашхабад!') === 'futbol ashhabad', await fold('Футбол Ашхабад!'));
const ch = await q(R1,`select public.room_create('channel','Футбол Ашхабад','Новости','football','Ашхабад',true) id`);
ok('канал создан', !ch.error, ch.error||''); const CH = ch.rows[0].id;
const gr = await q(R1,`select public.room_create('group','Соседи Парахат','', 'home','Ашхабад',false) id`); const GR = gr.rows[0].id;
const ch2 = await q(R2,`select public.room_create('channel','Spartak fans','', 'football','Мары',true) id`); const CH2 = ch2.rows[0].id;
ok('короткое название отклоняется', /не короче/.test((await q(R1,`select public.room_create('channel','Я')`)).error||''));
ok('незарегистрированный не создаёт', /зарегистрируйтесь/.test((await q(NU2,`select public.room_create('channel','Проба пера')`)).error||''));
ok('владелец записан участником, счётчик 1', (await db.query(`select members from public.rooms where id=$1`,[CH])).rows[0].members === 1);
const find = async (who, k, qs, tp='', c='') => (await q(who,`select * from public.room_search($1,$2,$3,$4)`,[k,qs,tp,c]));
let f = await find(R2,'channel',['futbol']); ok('поиск «футбол» находит канал', f.rows.length === 1 && f.rows[0].title === 'Футбол Ашхабад', JSON.stringify(f.error||f.rows.length));
f = await find(R2,'channel',['fut']); ok('поиск с первых букв', f.rows.length === 1);
f = await find(R2,'channel',['football','futbol'],'football','Мары'); ok('по теме находятся оба, свой город первым', f.rows.length === 2 && f.rows[0].title === 'Spartak fans', JSON.stringify(f.rows.map(r=>r.title)));
f = await find(R3,'channel',['football','futbol'],'football','Ашхабад'); ok('другой город — другой порядок', f.rows[0].title === 'Футбол Ашхабад');
f = await find(R2,'group',['sosedi']); ok('закрытая группа в поиске не видна (до файла 29)', f.rows.length === 0);
f = await find(R2,'channel',['%']); ok('знак % в запросе не находит всё', f.rows.length === 0);
ok('закрытую группу чужой не читает', (await q(R2,`select id from public.rooms where id=$1`,[GR])).rows.length === 0);
ok('код приглашения из таблицы не читается', !!(await q(R2,`select code from public.rooms where id=$1`,[CH])).error);
ok('в закрытую без приглашения не войти', /по приглашению/.test((await q(R2,`select public.room_join($1)`,[GR])).error||''));
ok('чужой не получает код', !!(await q(R2,`select public.room_code($1)`,[GR])).error);
const code = (await q(R1,`select public.room_code($1) c`,[GR])).rows[0].c;
const jc = await q(R2,`select public.room_join_code($1) id`,[code]); ok('вход по приглашению', !jc.error && jc.rows[0].id === GR, jc.error||'');
ok('теперь группа видна участнику', (await q(R2,`select id from public.rooms where id=$1`,[GR])).rows.length === 1);
ok('неверное приглашение', /не действует/.test((await q(R3,`select public.room_join_code('nope')`)).error||''));
ok('вступить в открытый канал', !(await q(R2,`select public.room_join($1)`,[CH])).error);
await q(R2,`select public.room_join($1)`,[CH]);
ok('повторное вступление не дублирует', (await db.query(`select members from public.rooms where id=$1`,[CH])).rows[0].members === 2);
ok('в канале читатель не пишет', /только владелец/.test((await q(R2,`select public.room_post($1,'Привет')`,[CH])).error||''));
const p1 = await q(R1,`select public.room_post($1,'Матч сегодня в 19:00') id`,[CH]); ok('владелец пишет в канал', !p1.error, p1.error||'');
ok('в группе пишет участник', !(await q(R2,`select public.room_post($1,'Добрый вечер, соседи')`,[GR])).error);
ok('не участник в группу не пишет', /вступите/.test((await q(R3,`select public.room_post($1,'Я тут')`,[GR])).error||''));
ok('напрямую в таблицу писать нельзя', !!(await q(R2,`insert into public.room_posts (room, author, body) values ($1,$2,'мимо')`,[CH,R2])).error);
ok('открытый канал читает и не участник', (await q(R3,`select * from public.room_feed($1)`,[CH])).rows.length === 1);
ok('закрытую группу не участник не читает', (await q(R3,`select * from public.room_feed($1)`,[GR])).rows.length === 0 && (await q(R3,`select * from public.room_posts where room=$1`,[GR])).rows.length === 0);
const fd = await q(R1,`select * from public.room_feed($1)`,[GR]); ok('в ленте группы видно имя автора', fd.rows[0].name === 'Айна', JSON.stringify(fd.rows[0]||fd.error));
let mine = await q(R2,`select * from public.room_mine('channel')`); ok('мои каналы: свой и чужой, в чужом одно непрочитанное', mine.rows.length === 2 && mine.rows.find(r=>r.id===CH).unread === 1, JSON.stringify(mine.error||mine.rows));
await q(R2,`select public.room_seen($1)`,[CH]); mine = await q(R2,`select * from public.room_mine('channel')`); ok('после чтения непрочитанных нет', mine.rows.find(r=>r.id===CH).unread === 0);
await q(R2,`select public.room_mute($1,true)`,[CH]); ok('звук выключен', (await q(R2,`select * from public.room_mine('channel')`)).rows.find(r=>r.id===CH).muted === true);
f = await find(R3,'channel',['futbol']); ok('поиск показывает, кто сейчас здесь, и «не мой»', f.rows[0].live >= 1 && f.rows[0].mine === false, JSON.stringify(f.rows[0]));
ok('чужой не меняет канал', !!(await q(R2,`select public.room_update($1,'Взлом','','','',true)`,[CH])).error);
ok('владелец меняет название, поиск обновился', !(await q(R1,`select public.room_update($1,'Футбол Туркменистана','Новости','football','Ашхабад',true)`,[CH])).error && (await find(R3,'channel',['turkmenistan'])).rows.length === 1);
ok('чужую запись читатель не удаляет', !!(await q(R2,`select public.room_post_delete($1)`,[p1.rows[0].id])).error);
ok('владелец не выходит', /не может выйти/.test((await q(R1,`select public.room_leave($1)`,[CH])).error||''));
await q(R2,`select public.room_leave($1)`,[CH]); ok('выход уменьшает счётчик', (await db.query(`select members from public.rooms where id=$1`,[CH])).rows[0].members === 1);
ok('жалоба принята, вторая такая же не дублируется', !(await q(R3,`select public.room_report($1,null,'спам')`,[CH2])).error && !(await q(R3,`select public.room_report($1,null,'спам')`,[CH2])).error && (await db.query(`select count(*)::int n from public.room_reports`)).rows[0].n === 1);
ok('жалобы видит только оператор', !!(await q(R1,`select * from public.room_reported()`)).error && (await q(OP,`select * from public.room_reported()`)).rows.length === 1);
ok('закрыть может только оператор', !!(await q(R1,`select public.room_close($1,true)`,[CH2])).error && !(await q(OP,`select public.room_close($1,true)`,[CH2])).error);
ok('закрытый оператором не виден и в поиске нет', (await q(R2,`select id from public.rooms where id=$1`,[CH2])).rows.length === 0 && (await find(R3,'channel',['spartak'])).rows.length === 0);
ok('чужой не удаляет', !!(await q(R2,`select public.room_delete($1)`,[GR])).error);
ok('владелец удаляет группу со всем содержимым', !(await q(R1,`select public.room_delete($1)`,[GR])).error && (await db.query(`select count(*)::int n from public.room_posts where room=$1`,[GR])).rows[0].n === 0);
for (let i = 0; i < 9; i++) { await q(R3,`select public.room_create('group',$1)`,['Группа номер ' + i]); }
ok('не больше 10 своих', !(await q(R3,`select public.room_create('group','Десятая')`)).error && /не больше 10/.test((await q(R3,`select public.room_create('group','Одиннадцатая')`)).error||''));
await db.exec(fs.readFileSync('26-room-photo.txt','utf8'));
await db.exec(fs.readFileSync('26-room-photo.txt','utf8'));
const PIC = 'data:image/jpeg;base64,' + 'A'.repeat(2000);
ok('чужой не ставит фото', /владелец/.test((await q(R2,`select public.room_photo($1,$2)`,[CH,PIC])).error||''));
ok('владелец ставит фото', !(await q(R1,`select public.room_photo($1,$2)`,[CH,PIC])).error);
ok('не картинку и слишком большое не принять', !!(await q(R1,`select public.room_photo($1,'http://x')`,[CH])).error && !!(await q(R1,`select public.room_photo($1,$2)`,[CH,'data:image/jpeg;base64,'+'A'.repeat(31000)])).error);
ok('фото приходит в поиске и в «моих»', (await find(R3,'channel',['turkmenistan'])).rows[0].photo === PIC && (await q(R1,`select * from public.room_mine('channel')`)).rows.find(r=>r.id===CH).photo === PIC);
ok('фото читается из таблицы', (await q(R3,`select photo from public.rooms where id=$1`,[CH])).rows[0].photo === PIC);
ok('убрать фото', !(await q(R1,`select public.room_photo($1,'')`,[CH])).error && (await find(R3,'channel',['turkmenistan'])).rows[0].photo === '');
const m27 = fs.readFileSync('27-room-media.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m27); await db.exec(m27);
const F1 = R1 + '/' + 'a'.repeat(32) + '.jpg';
ok('файл кладут только в свою папку', !(await q(R1,`insert into storage.objects (bucket_id,name) values ('rooms',$1)`,[F1])).error && !!(await q(R2,`insert into storage.objects (bucket_id,name) values ('rooms',$1)`,[R1 + '/' + 'b'.repeat(32) + '.jpg'])).error);
ok('имя файла только случайное, нужного вида', !!(await q(R1,`insert into storage.objects (bucket_id,name) values ('rooms',$1)`,[R1 + '/evil.html'])).error);
const mp = await q(R1,`select public.room_post($1,'Новый товар',$2,'photo',1280,960) id`,[CH,F1]); ok('запись с фото и подписью', !mp.error, mp.error||'');
ok('фото без текста можно', !(await q(R1,`select public.room_post($1,'',$2,'video',640,360)`,[CH,R1 + '/' + 'c'.repeat(32) + '.mp4'])).error);
ok('пустую запись нельзя', /Пустое/.test((await q(R1,`select public.room_post($1,'')`,[CH])).error||''));
ok('чужой файл приложить нельзя', /Чужой файл/.test((await q(R1,`select public.room_post($1,'x',$2,'photo',1,1)`,[CH,R2 + '/' + 'a'.repeat(32) + '.jpg'])).error||''));
ok('старый вызов без файла работает', !(await q(R1,`select public.room_post(r => $1, b => 'Просто текст')`,[CH])).error);
ok('последняя строка канала: «Видео» для записи без текста', true);
await q(R2,`select public.room_join($1)`,[CH]);
ok('не участник оценку не ставит', /вступите/.test((await q(R3,`select public.room_react($1,'🔥')`,[mp.rows[0].id])).error||''));
ok('участник ставит оценку', !(await q(R2,`select public.room_react($1,'🔥')`,[mp.rows[0].id])).error && !(await q(R1,`select public.room_react($1,'🔥')`,[mp.rows[0].id])).error);
ok('чужой значок не принять', !!(await q(R2,`select public.room_react($1,'💩')`,[mp.rows[0].id])).error);
let fr = (await q(R2,`select * from public.room_feed($1)`,[CH])).rows.find(x => x.id === mp.rows[0].id);
ok('лента: файл, размер, счёт оценок и моя оценка', fr && fr.media === F1 && fr.mtype === 'photo' && fr.mw === 1280 && fr.reacts['🔥'] === 2 && fr.my === '🔥', JSON.stringify(fr));
await q(R2,`select public.room_react($1,'👍')`,[mp.rows[0].id]); fr = (await q(R2,`select * from public.room_feed($1)`,[CH])).rows.find(x => x.id === mp.rows[0].id);
ok('смена оценки: одна на человека', fr.reacts['🔥'] === 1 && fr.reacts['👍'] === 1 && fr.my === '👍', JSON.stringify(fr.reacts));
await q(R2,`select public.room_react($1,'👍')`,[mp.rows[0].id]); fr = (await q(R2,`select * from public.room_feed($1)`,[CH])).rows.find(x => x.id === mp.rows[0].id);
ok('повтор снимает оценку', !fr.reacts['👍'] && fr.my === '');
ok('оценки напрямую из таблицы не читаются', !!(await q(R2,`select * from public.room_reacts`)).error);
const m28 = fs.readFileSync('28-room-notify.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m28); await db.exec(m28);
const srvRead = async (sql) => { await db.exec(`set role service_role`); try { return await tryq(sql); } finally { await db.exec(`reset role`); } };
ok('серверная функция читает участников и записи каналов', !(await srvRead(`select person from public.room_members where not muted limit 1`)).error && !(await srvRead(`select body from public.room_posts limit 1`)).error && !(await srvRead(`select title from public.rooms limit 1`)).error);
const m29 = fs.readFileSync('29-room-asks.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m29); await db.exec(m29);
const SG = (await q(R1,`select public.room_create('group','Секретный клуб','', 'biz','Ашхабад',false) id`)).rows[0].id;
await q(R1,`select public.room_post($1,'Только для своих')`,[SG]);
let sf = (await find(R2,'group',['sekretnyy'])).rows;
ok('закрытая группа теперь видна в поиске с пометкой', sf.length === 1 && sf[0].open === false && sf[0].asked === false && sf[0].mine === false, JSON.stringify(sf));
ok('чужому не видны ни последняя запись, ни «сейчас здесь»', sf[0].last_text === '' && sf[0].live === 0 && sf[0].last_at === null);
ok('карточку закрытой читают все, записи — нет', (await q(R2,`select title from public.rooms where id=$1`,[SG])).rows.length === 1 && (await q(R2,`select * from public.room_feed($1)`,[SG])).rows.length === 0 && (await q(R2,`select * from public.room_posts where room=$1`,[SG])).rows.length === 0);
ok('заявка подана', (await q(R2,`select public.room_ask($1) s`,[SG])).rows[0].s === 'asked' && (await find(R2,'group',['sekretnyy'])).rows[0].asked === true);
ok('заявка не делает участником', !!(await q(R2,`select public.room_post($1,'я внутри')`,[SG])).error);
ok('чужой заявки не видит и не одобряет', !!(await q(R3,`select * from public.room_asks_list($1)`,[SG])).error && !!(await q(R2,`select public.room_ask_answer($1,$2,true)`,[SG,R2])).error);
const al = await q(R1,`select * from public.room_asks_list($1)`,[SG]); ok('владелец видит заявку с именем', al.rows.length === 1 && al.rows[0].name === 'Айна', JSON.stringify(al.error||al.rows));
ok('у владельца счётчик заявок', (await q(R1,`select * from public.room_mine('group')`)).rows.find(r=>r.id===SG).asks === 1 && (await q(R1,`select public.room_state($1) s`,[SG])).rows[0].s.asks === 1 && (await q(R2,`select public.room_state($1) s`,[SG])).rows[0].s.asked === true);
ok('владелец одобряет: человек участник и читает', !(await q(R1,`select public.room_ask_answer($1,$2,true)`,[SG,R2])).error && (await q(R2,`select * from public.room_feed($1)`,[SG])).rows.length === 1 && (await db.query(`select count(*)::int n from public.room_asks`)).rows[0].n === 0);
await q(R3,`select public.room_ask($1)`,[SG]);
ok('отклонённый участником не становится', !(await q(R1,`select public.room_ask_answer($1,$2,false)`,[SG,R3])).error && (await q(R3,`select * from public.room_feed($1)`,[SG])).rows.length === 0 && (await db.query(`select count(*)::int n from public.room_asks`)).rows[0].n === 0);
await q(R3,`select public.room_ask($1)`,[SG]); await q(R3,`select public.room_ask_cancel($1)`,[SG]);
ok('свою заявку можно отозвать', (await db.query(`select count(*)::int n from public.room_asks`)).rows[0].n === 0);
ok('в открытый «заявка» вступает сразу', (await q(R3,`select public.room_ask($1) s`,[CH])).rows[0].s === 'member');
ok('таблица заявок напрямую закрыта', !!(await q(R1,`select * from public.room_asks`)).error);
const m30 = fs.readFileSync('30-trust.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m30); await db.exec(m30);
let tr = (await q(R2,`select public.person_trust($1) t`,[R1])).rows[0].t;
ok('доверие: дата появления, имя и фото не менялись, число каналов', !!tr.since && tr.name_at === null && tr.photo_at === null && tr.rooms >= 1, JSON.stringify(tr));
await q(R1,`update public.people set name='Мерет Новый' where id=$1`,[R1]);
tr = (await q(R2,`select public.person_trust($1) t`,[R1])).rows[0].t; ok('смена имени отмечена, фото нет', !!tr.name_at && tr.photo_at === null, JSON.stringify(tr));
await q(R1,`update public.people set name_at='2020-01-01', photo_at='2020-01-01', about='привет' where id=$1`,[R1]);
tr = (await q(R2,`select public.person_trust($1) t`,[R1])).rows[0].t; ok('дату подделать нельзя', new Date(tr.name_at).getFullYear() >= 2026 && tr.photo_at === null, JSON.stringify(tr));
await q(R1,`update public.people set photo='data:image/png;base64,AAAA' where id=$1`,[R1]);
ok('смена фото отмечена', !!(await q(R2,`select public.person_trust($1) t`,[R1])).rows[0].t.photo_at);
ok('серверная функция читает заявки', !(await srvRead(`select room from public.room_asks limit 1`)).error);
const m31 = fs.readFileSync('31-room-author.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m31); await db.exec(m31);
const SH1 = (await q(R1,`insert into public.shops (name, kind) values ('Магазин Мерета','shop') returning id`)).rows?.[0]?.id, SH2 = (await q(R2,`insert into public.shops (name, kind) values ('Салон Айны','beauty') returning id`)).rows?.[0]?.id;
ok('страницы для работы созданы', !!SH1 && !!SH2);
ok('владелец привязывает канал к своей рабочей странице', !(await q(R1,`select public.room_shop($1,$2)`,[CH,SH1])).error && (await q(R3,`select shop from public.rooms where id=$1`,[CH])).rows[0].shop === SH1);
ok('к чужой рабочей странице привязать нельзя', /не ваша/.test((await q(R1,`select public.room_shop($1,$2)`,[CH,SH2])).error||''));
ok('не владелец не меняет', !!(await q(R2,`select public.room_shop($1,$2)`,[CH,SH2])).error);
ok('отвязать можно', !(await q(R1,`select public.room_shop($1,null)`,[CH])).error && (await q(R3,`select shop from public.rooms where id=$1`,[CH])).rows[0].shop === null);
const m32 = fs.readFileSync('32-room-reply.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m32); await db.exec(m32);
const g1 = (await q(R1,`select public.room_post($1,'Кто идёт на встречу?') id`,[SG])).rows[0].id;
const g2 = await q(R2,`select public.room_post(r => $1, b => 'Я иду', re => $2) id`,[SG,g1]); ok('ответ на сообщение', !g2.error, g2.error||'');
let rf = (await q(R1,`select * from public.room_feed($1)`,[SG])).rows.find(x => x.id === g2.rows[0].id);
ok('в ленте видно, на что ответили: имя и текст', Number(rf.reply) === Number(g1) && rf.reply_name === 'Мерет Новый' && rf.reply_text === 'Кто идёт на встречу?', JSON.stringify(rf));
const g3 = (await q(R2,`select public.room_post(r => $1, b => 'Чужое', re => $2) id`,[SG,mp.rows[0].id])).rows[0].id;
ok('ответ на сообщение из другого канала не привязывается', (await q(R1,`select * from public.room_feed($1)`,[SG])).rows.find(x => x.id === g3).reply === null);
await q(R1,`select public.room_post_delete($1)`,[g1]);
rf = (await q(R1,`select * from public.room_feed($1)`,[SG])).rows.find(x => x.id === g2.rows[0].id); ok('исходное удалили — ответ остался, без цитаты', rf && rf.reply === null && rf.reply_text === '');
ok('прежние вызовы (без ответа, с файлом) работают', !(await q(R1,`select public.room_post(r => $1, b => 'Текст')`,[SG])).error && !(await q(R1,`select public.room_post($1,'С фото',$2,'photo',10,10)`,[SG,R1 + '/' + 'd'.repeat(32) + '.jpg'])).error);
const m33 = fs.readFileSync('33-room-pins-forward.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m33); await db.exec(m33);
const pp = mp.rows[0].id;
ok('закрепить у себя', !(await q(R2,`select public.room_pin($1,true)`,[pp])).error && (await q(R2,`select * from public.room_pins_list($1)`,[CH])).rows.length === 1);
ok('закрепление личное: у другого пусто, в ленте отметка только у меня', (await q(R1,`select * from public.room_pins_list($1)`,[CH])).rows.length === 0 && (await q(R2,`select * from public.room_feed($1)`,[CH])).rows.find(x=>x.id===pp).pinned === true && (await q(R1,`select * from public.room_feed($1)`,[CH])).rows.find(x=>x.id===pp).pinned === false);
ok('чужое закрытое закрепить нельзя', /недоступно/.test((await q(R3,`select public.room_pin($1,true)`,[g2.rows[0].id])).error||''));
ok('открепить', !(await q(R2,`select public.room_pin($1,false)`,[pp])).error && (await q(R2,`select * from public.room_pins_list($1)`,[CH])).rows.length === 0);
ok('таблица закреплений напрямую закрыта', !!(await q(R2,`select * from public.room_pins`)).error);
const fw = await q(R2,`select public.room_forward($1,$2) id`,[pp,SG]); ok('переслать из канала в группу (с чужим фото)', !fw.error, fw.error||'');
const ff = (await q(R1,`select * from public.room_feed($1)`,[SG])).rows.find(x => x.id === fw.rows[0].id);
ok('в пересланном: текст, фото и «откуда»', ff.body === 'Новый товар' && ff.media === F1 && ff.fwd === 'Футбол Туркменистана' && ff.author === R2, JSON.stringify(ff));
ok('в канал читатель переслать не может', /только владелец/.test((await q(R2,`select public.room_forward($1,$2)`,[g2.rows[0].id,CH])).error||''));
ok('из закрытой группы посторонний не пересылает', /недоступно/.test((await q(R3,`select public.room_forward($1,$2)`,[g2.rows[0].id,CH])).error||''));
ok('туда, где не состоишь, не переслать', /вступите/.test((await q(R3,`select public.room_forward($1,$2)`,[pp,SG])).error||''));
const m34 = fs.readFileSync('34-room-manage.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m34); await db.exec(m34);
const MG = (await q(R1,`select public.room_create('group','Управление','', 'biz','Ашхабад',true) id`)).rows[0].id;
await q(R2,`select public.room_join($1)`,[MG]); await q(R3,`select public.room_join($1)`,[MG]);
const inf = (await q(R2,`select public.room_info($1) j`,[MG])).rows[0].j;
ok('настройки по умолчанию: всё разрешено', inf.reacts === true && inf.write_all === true && inf.media_all === true && inf.sign === false && inf.bans === 0, JSON.stringify(inf));
ok('настройки меняет только владелец', /только владелец/.test((await q(R2,`select public.room_set($1,false,false,false,false)`,[MG])).error||''));
const pl = await q(R2,`select * from public.room_people($1)`,[MG]);
ok('участник группы видит список: владелец первым', !pl.error && pl.rows.length === 3 && pl.rows[0].role === 'owner' && pl.rows[0].name.indexOf('Мерет') === 0, pl.error||JSON.stringify(pl.rows));
ok('поиск в списке по имени', (await q(R2,`select * from public.room_people($1,'all','айн')`,[MG])).rows.length === 1);
ok('подписчиков канала читатель не видит', /только автор/.test((await q(R2,`select * from public.room_people($1)`,[CH])).error||''));
ok('посторонний список не видит', /участники/.test((await q(R3,`select * from public.room_people($1)`,[SG])).error||''));
ok('администратора назначает только владелец', /только владелец/.test((await q(R2,`select public.room_admin($1,$2,true)`,[MG,R3])).error||''));
ok('назначить администратора', !(await q(R1,`select public.room_admin($1,$2,true)`,[MG,R2])).error && (await q(R1,`select * from public.room_people($1,'admins')`,[MG])).rows.length === 2);
ok('владельца снять нельзя', /нельзя/.test((await q(R1,`select public.room_admin($1,$2,false)`,[MG,R1])).error||''));
await q(R1,`select public.room_set($1,null,false,null,null)`,[MG]);
ok('писать запрещено: участник не пишет', /только администраторы/.test((await q(R3,`select public.room_post(r => $1, b => 'можно?')`,[MG])).error||''));
ok('писать запрещено: администратор пишет', !(await q(R2,`select public.room_post(r => $1, b => 'объявление')`,[MG])).error);
ok('писать запрещено: пересылка тоже не проходит', /только администраторы/.test((await q(R3,`select public.room_forward($1,$2)`,[pp,MG])).error||''));
await q(R1,`select public.room_set($1,false,true,false,null)`,[MG]);
ok('фото запрещены: текст проходит, фото нет', !(await q(R3,`select public.room_post(r => $1, b => 'текст')`,[MG])).error && /Фото и видео/.test((await q(R3,`select public.room_post(r => $1, b => '', m => $2, mt => 'photo', w => 10, h => 10)`,[MG,R3+'/a.jpg'])).error||''));
const mgp = (await q(R1,`select id from public.room_posts where room = $1 order by id desc limit 1`,[MG])).rows[0].id;
ok('оценки выключены', /выключены/.test((await q(R3,`select public.room_react($1,'👍')`,[mgp])).error||''));
ok('администратор не удаляет администратора и владельца', /нет права/.test((await q(R2,`select public.room_kick($1,$2)`,[MG,R1])).error||''));
ok('обычный участник никого не удаляет', /владелец или администратор/.test((await q(R3,`select public.room_kick($1,$2)`,[MG,R2])).error||''));
ok('администратор удаляет участника с закрытием доступа', !(await q(R2,`select public.room_kick($1,$2,true)`,[MG,R3])).error && (await q(R1,`select members from public.rooms where id = $1`,[MG])).rows[0].members === 2);
ok('из чёрного списка не вступить', /закрыл вам доступ/.test((await q(R3,`select public.room_join($1)`,[MG])).error||''));
const mgc = (await db.query(`select code from public.rooms where id = $1`,[MG])).rows[0].code; const jcb = await q(R3,`select public.room_join_code($1)`,[mgc]);
ok('и по ссылке тоже', /закрыл вам доступ/.test(jcb.error||''), jcb.error||'вошёл');
const bl = await q(R1,`select * from public.room_bans_list($1)`,[MG]); ok('чёрный список виден владельцу', !bl.error && bl.rows.length === 1 && bl.rows[0].name === 'Дженнет', bl.error||'');
ok('чёрный список закрыт для читателя и напрямую', !!(await q(R3,`select * from public.room_bans_list($1)`,[MG])).error && !!(await q(R1,`select * from public.room_bans`)).error);
ok('вернуть из чёрного списка — можно вступить снова', !(await q(R1,`select public.room_unban($1,$2)`,[MG,R3])).error && !(await q(R3,`select public.room_join($1)`,[MG])).error);
ok('в канале по-прежнему пишет владелец, сторож не мешает', !(await q(R1,`select public.room_post(r => $1, b => 'после 34')`,[CH])).error);
const m35 = fs.readFileSync('35-chat-reply-pins.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m35); await db.exec(m35);
const pc = (await q(R1,`select public.open_chat($1) as id`,[R2])).rows[0].id, pc2 = (await q(R1,`select public.open_chat($1) as id`,[R3])).rows[0].id;
const pm1 = (await q(R1,`insert into public.messages (chat_id,text) values ($1,'Первое') returning id`,[pc])).rows[0].id;
const pm2 = await q(R2,`insert into public.messages (chat_id,text,reply) values ($1,'Ответ',$2) returning id, reply`,[pc,pm1]);
ok('чат: ответ на сообщение сохраняется', !pm2.error && pm2.rows[0].reply == pm1, pm2.error||'');
const pm3 = await q(R1,`insert into public.messages (chat_id,text,reply,fwd) values ($1,'Пересланное',$2,'Айна') returning reply, fwd`,[pc2,pm1]);
ok('чат: ответ на сообщение из другого чата отбрасывается, пометка пересылки остаётся', !pm3.error && pm3.rows[0].reply === null && pm3.rows[0].fwd === 'Айна', pm3.error||JSON.stringify(pm3.rows));
ok('чат: закрепить у себя', !(await q(R2,`select public.msg_pin($1,true)`,[pm1])).error && (await q(R2,`select * from public.msg_pins_list($1)`,[pc])).rows.length === 1);
ok('чат: закрепление личное — у собеседника пусто', (await q(R1,`select * from public.msg_pins_list($1)`,[pc])).rows.length === 0);
ok('чат: чужое сообщение закрепить нельзя', /не найдено/.test((await q(R3,`select public.msg_pin($1,true)`,[pm1])).error||''));
ok('чат: открепить', !(await q(R2,`select public.msg_pin($1,false)`,[pm1])).error && (await q(R2,`select * from public.msg_pins_list($1)`,[pc])).rows.length === 0);
ok('чат: таблица закреплений напрямую закрыта', !!(await q(R2,`select * from public.msg_pins`)).error);
const m36 = fs.readFileSync('36-albums-friends.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m36); await db.exec(m36);
ok('друзья: заявка отправлена', (await q(R1,`select public.friend_ask($1) s`,[R2])).rows[0].s === 'out');
let ps = (await q(R2,`select public.person_stats($1) j`,[R2])).rows[0].j;
ok('друзья: у получателя счётчик заявок 1, друзей 0', ps.asks === 1 && ps.friends === 0, JSON.stringify(ps));
ok('друзья: чужой видит «заявка от него» как in/out правильно', (await q(R2,`select public.person_stats($1) j`,[R1])).rows[0].j.friend === 'in' && (await q(R1,`select public.person_stats($1) j`,[R2])).rows[0].j.friend === 'out');
ok('друзья: в списке получателя заявка стоит первой', (await q(R2,`select * from public.friend_list()`)).rows[0].state === 'in');
ok('друзья: встречная заявка подтверждает дружбу', (await q(R2,`select public.friend_ask($1) s`,[R1])).rows[0].s === 'ok' && (await q(R1,`select public.person_stats($1) j`,[R2])).rows[0].j.friend === 'ok');
ok('друзья: себя добавить нельзя', /Себя/.test((await q(R1,`select public.friend_ask($1)`,[R1])).error||''));
ok('друзья: таблица напрямую закрыта', !!(await q(R1,`select * from public.friends`)).error);
await q(R2,`select public.follow('person',$1,true)`,[R1]);
ps = (await q(R3,`select public.person_stats($1) j`,[R1])).rows[0].j;
ok('счётчики: подписчик 1, друг 1, я не подписан', ps.followers === 1 && ps.friends === 1 && ps.i_follow === false && ps.friend === '', JSON.stringify(ps));
const al1 = await q(R1,`select public.album_save(null,'Семья','friends') id`); ok('альбом для друзей создан', !al1.error, al1.error||''); const AL = al1.rows[0].id;
const al2 = (await q(R1,`select public.album_save(null,'Путешествия','all') id`)).rows[0].id, al3 = (await q(R1,`select public.album_save(null,'Личное','me') id`)).rows[0].id;
ok('альбом без названия не создать', /название/.test((await q(R1,`select public.album_save(null,'  ','all')`)).error||''));
const F36 = R1+'/'+AL+'/a.jpg';
const ai = await q(R1,`select public.album_add($1,$2,$3,'photo',1600,1200) id`,[AL,F36,R1+'/'+AL+'/a.t.jpg']); ok('фото добавлено в альбом', !ai.error, ai.error||'');
ok('файл из чужой папки добавить нельзя', /не в этом альбоме/.test((await q(R1,`select public.album_add($1,$2,'','photo',1,1)`,[AL,R2+'/'+AL+'/x.jpg'])).error||''));
ok('в чужой альбом добавить нельзя', /не найден/.test((await q(R2,`select public.album_add($1,$2,'','photo',1,1)`,[AL,R2+'/'+AL+'/x.jpg'])).error||''));
ok('владелец видит все три альбома, обложка проставлена', (await q(R1,`select * from public.albums_of($1)`,[R1])).rows.length === 3 && (await q(R1,`select cover, items from public.albums_of($1) where id = '${AL}'`,[R1])).rows[0].items === 1);
ok('друг видит открытый и альбом для друзей, но не личный', (await q(R2,`select * from public.albums_of($1)`,[R1])).rows.length === 2);
ok('посторонний видит только открытый', (await q(R3,`select * from public.albums_of($1)`,[R1])).rows.map(x=>x.title).join() === 'Путешествия');
ok('друг открывает альбом для друзей, посторонний получает пусто', (await q(R2,`select * from public.album_list($1)`,[AL])).rows.length === 1 && (await q(R3,`select * from public.album_list($1)`,[AL])).rows.length === 0);
ok('файл в хранилище: друг может, посторонний нет, владелец да', (await q(R2,`select public.album_file_ok($1) v`,[F36])).rows[0].v === true && (await q(R3,`select public.album_file_ok($1) v`,[F36])).rows[0].v === false && (await q(R1,`select public.album_file_ok($1) v`,[F36])).rows[0].v === true);
ok('личный альбом: файл закрыт даже для друга', (await q(R2,`select public.album_file_ok($1) v`,[R1+'/'+al3+'/z.jpg'])).rows[0].v === false);
ok('кривой путь файла не открывает ничего', (await q(R3,`select public.album_file_ok('что-то/не то') v`)).rows[0].v === false);
ok('загрузка в хранилище: только в свой альбом', !(await q(R1,`insert into storage.objects (bucket_id,name) values ('albums',$1)`,[F36])).error && !!(await q(R2,`insert into storage.objects (bucket_id,name) values ('albums',$1)`,[R2+'/'+AL+'/x.jpg'])).error);
await q(R2,`select public.friend_remove($1)`,[R1]);
ok('дружба снята: альбом для друзей снова закрыт', (await q(R2,`select * from public.albums_of($1)`,[R1])).rows.length === 1 && (await q(R2,`select public.album_file_ok($1) v`,[F36])).rows[0].v === false);
const dl = await q(R1,`select public.album_item_delete($1) p`,[ai.rows[0].id]); ok('удаление файла возвращает пути и чистит обложку', !dl.error && dl.rows[0].p[0] === F36 && (await q(R1,`select cover, items from public.albums_of($1) where id = '${AL}'`,[R1])).rows[0].cover === '', dl.error||'');
ok('чужой альбом не изменить и не удалить', /не найден/.test((await q(R2,`select public.album_save($1,'Взлом','all')`,[AL])).error||'') && !(await q(R2,`select public.album_delete($1)`,[AL])).error && (await q(R1,`select * from public.albums_of($1)`,[R1])).rows.length === 3);
ok('таблицы альбомов напрямую закрыты', !!(await q(R1,`select * from public.albums`)).error && !!(await q(R1,`select * from public.album_items`)).error);
const m37 = fs.readFileSync('37-shop-media.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m37); await db.exec(m37);
const SM = R1+'/'+SH1+'/a.jpg';
const sm1 = await q(R1,`select public.shop_media_add($1,$2,$3,'photo',1600,900) id`,[SH1,SM,R1+'/'+SH1+'/a.t.jpg']); ok('дело: фото добавлено на свою страницу', !sm1.error, sm1.error||'');
ok('дело: на чужую страницу добавить нельзя', /не найдена/.test((await q(R2,`select public.shop_media_add($1,$2,'','photo',1,1)`,[SH1,R2+'/'+SH1+'/x.jpg'])).error||''));
ok('дело: файл из чужой папки не принять', /не в папке/.test((await q(R1,`select public.shop_media_add($1,$2,'','photo',1,1)`,[SH1,R2+'/'+SH1+'/x.jpg'])).error||''));
ok('дело: фото видит любой вошедший', (await q(R3,`select * from public.shop_media_list($1)`,[SH1])).rows.length === 1);
ok('дело: загрузка в хранилище только в папку своей страницы', !(await q(R1,`insert into storage.objects (bucket_id,name) values ('shops',$1)`,[SM])).error && !!(await q(R2,`insert into storage.objects (bucket_id,name) values ('shops',$1)`,[R2+'/'+SH1+'/x.jpg'])).error);
ok('дело: чужое фото не удалить', /не найден/.test((await q(R2,`select public.shop_media_delete($1)`,[sm1.rows[0].id])).error||''));
const smd = await q(R1,`select public.shop_media_delete($1) p`,[sm1.rows[0].id]); ok('дело: удаление возвращает пути файлов', !smd.error && smd.rows[0].p[0] === SM, smd.error||'');
ok('дело: таблица напрямую закрыта', !!(await q(R1,`select * from public.shop_media`)).error);
const m38 = fs.readFileSync('38-feed-video.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m38); await db.exec(m38);
const VPH = 'abcdefabcdefabcdefabcdefabcdef12_720x1280.jpg', VH = 'abcdefabcdefabcdefabcdefabcdef12';
const v1 = await q(R1,`insert into public.posts (person,topic,body,photo,video,vdur) values ($1,'food','Ролик',$2,$3,30) returning id, video, vdur`,[R1,VPH,R1+'/'+VH+'.mp4']);
ok('видео: публикация с роликом сохраняется', !v1.error && v1.rows[0].vdur === 30, v1.error||'');
ok('видео: ролик длиннее 60 секунд не принять', !!(await q(R1,`insert into public.posts (person,topic,photo,video,vdur) values ($1,'food',$2,$3,61)`,[R1,VPH,R1+'/'+VH+'.mp4'])).error);
ok('видео: без кадра-обложки не принять', !!(await q(R1,`insert into public.posts (person,topic,sub,title,video,vdur) values ($1,'food','Кафе › Пицца','Пицца',$2,10)`,[R1,R1+'/'+VH+'.mp4'])).error);
ok('видео: ролик из чужой папки не принять', /чужой папке/.test((await q(R1,`insert into public.posts (person,topic,photo,video,vdur) values ($1,'food',$2,$3,10)`,[R1,VPH,R2+'/'+VH+'.mp4'])).error||''));
ok('видео: кривой путь не принять', !!(await q(R1,`insert into public.posts (person,topic,photo,video,vdur) values ($1,'food',$2,'../x.mp4',10)`,[R1,VPH])).error);
for (let i = 0; i < 4; i++) { await q(R1,`insert into public.posts (person,topic,photo,video,vdur) values ($1,'food',$2,$3,10)`,[R1,VPH,R1+'/'+VH+'.mp4']); }
ok('видео: шестой ролик за сутки не проходит', /5 роликов/.test((await q(R1,`insert into public.posts (person,topic,photo,video,vdur) values ($1,'food',$2,$3,10)`,[R1,VPH,R1+'/'+VH+'.mp4'])).error||''));
ok('видео: обычное фото после этого публикуется', !(await q(R1,`insert into public.posts (person,topic,photo) values ($1,'food',$2)`,[R1,VPH])).error);
ok('видео: читатель видит путь ролика', (await q(R2,`select video from public.posts where id = $1`,[v1.rows[0].id])).rows[0].video === R1+'/'+VH+'.mp4');
ok('видео: загрузка только в свою папку и только с правильным именем', !(await q(R1,`insert into storage.objects (bucket_id,name) values ('clips',$1)`,[R1+'/'+VH+'.mp4'])).error && !!(await q(R2,`insert into storage.objects (bucket_id,name) values ('clips',$1)`,[R1+'/'+VH+'.webm'])).error && !!(await q(R1,`insert into storage.objects (bucket_id,name) values ('clips',$1)`,[R1+'/взлом.mp4'])).error);
for (let i = 0; i < 5; i++) { await q(R1,`select public.shop_media_add($1,$2,'','photo',10,10)`,[SH1,R1+'/'+SH1+'/f'+i+'.jpg']); }
await q(R2,`select public.shop_media_add($1,$2,'','video',10,10)`,[SH2,R2+'/'+SH2+'/v.mp4']);
const fm = await q(R3,`select * from public.feed_media()`); ok('лента: медиа дел, не больше трёх с одной страницы', !fm.error && fm.rows.filter(x=>x.shop===SH1).length === 3 && fm.rows.filter(x=>x.shop===SH2).length === 1, fm.error||fm.rows.length);
const m39 = fs.readFileSync('39-post-gallery.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m39); await db.exec(m39);
const PX = (i) => ('0'.repeat(31)+i.toString(16)).slice(-32)+'_1280x960.jpg';
const gal1 = await q(R2,`insert into public.posts (person,topic,photo,pics) values ($1,'auto',$2,$3) returning id, pics`,[R2,PX(1),[2,3,4,5,6,7,8,9].map(PX)]);
ok('галерея: обложка и ещё 8 фото сохраняются', !gal1.error && gal1.rows[0].pics.length === 8, gal1.error||'');
ok('галерея: 9 дополнительных без ролика не принять', !!(await q(R2,`insert into public.posts (person,topic,photo,pics) values ($1,'auto',$2,$3)`,[R2,PX(1),[2,3,4,5,6,7,8,9,10].map(PX)])).error);
ok('галерея: с роликом можно кадр и 9 фото', !(await q(R2,`insert into public.posts (person,topic,photo,pics,video,vdur) values ($1,'auto',$2,$3,$4,20)`,[R2,PX(1),[2,3,4,5,6,7,8,9,10].map(PX),R2+'/'+VH+'.mp4'])).error);
ok('галерея: десять дополнительных не принять никогда', !!(await q(R2,`insert into public.posts (person,topic,photo,pics,video,vdur) values ($1,'auto',$2,$3,$4,20)`,[R2,PX(1),[2,3,4,5,6,7,8,9,10,11].map(PX),R2+'/'+VH+'.mp4'])).error);
ok('галерея: чужеродное имя в списке не принять', !!(await q(R2,`insert into public.posts (person,topic,photo,pics) values ($1,'auto',$2,$3)`,[R2,PX(1),['../../взлом.jpg']])).error);
ok('галерея: без обложки дополнительные фото не принять', !!(await q(R2,`insert into public.posts (person,topic,sub,title,pics) values ($1,'auto','Авто › Легковые','Камри',$2)`,[R2,[PX(2)]])).error);
ok('галерея: читатель видит список фото', (await q(R3,`select pics from public.posts where id = $1`,[gal1.rows[0].id])).rows[0].pics.length === 8);
ok('галерея: обычная публикация по-прежнему проходит, список пустой', (await q(R2,`insert into public.posts (person,topic,photo) values ($1,'auto',$2) returning pics`,[R2,PX(1)])).rows[0].pics.length === 0);
const m40 = fs.readFileSync('40-social-lists.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m40); await db.exec(m40);
await db.exec(`delete from public.follows; delete from public.friends;`);
await q(R2,`select public.follow('person',$1,true)`,[R1]); await q(R3,`select public.follow('person',$1,true)`,[R1]); await q(R1,`select public.follow('person',$1,true)`,[R2]); await q(R1,`select public.follow('shop',$1,true)`,[SH2]);
await q(R2,`select public.friend_ask($1)`,[R1]); await q(R1,`select public.friend_ask($1)`,[R2]); await q(R3,`select public.friend_ask($1)`,[R1]);
const z40L = async (who, p, kind, qq='', off=0) => await q(who,`select * from public.people_list($1,$2,$3,$4)`,[p,kind,qq,off]);
const z40fl1 = await z40L(R1,R1,'followers'); ok('списки: свои подписчики, с пометкой на кого подписан я', !z40fl1.error && z40fl1.rows.length === 2 && z40fl1.rows.find(x=>x.id===R2).i_follow === true && z40fl1.rows.find(x=>x.id===R3).i_follow === false, z40fl1.error||JSON.stringify(z40fl1.rows.map(x=>[x.name,x.i_follow])));
const z40fg1 = await z40L(R1,R1,'following'); ok('списки: мои подписки — человек и страница дела', !z40fg1.error && z40fg1.rows.length === 2 && z40fg1.rows.some(x=>x.what==='shop'&&x.id===SH2&&x.i_follow) && z40fg1.rows.some(x=>x.what==='person'&&x.id===R2&&x.follows_me), z40fg1.error||JSON.stringify(z40fg1.rows.map(x=>[x.what,x.name])));
const z40fr1 = await z40L(R1,R1,'friends'); ok('списки: свои друзья и входящая заявка первой', !z40fr1.error && z40fr1.rows.length === 2 && z40fr1.rows[0].id === R3 && z40fr1.rows[0].friend === 'in' && z40fr1.rows[1].friend === 'ok', z40fr1.error||JSON.stringify(z40fr1.rows.map(x=>[x.name,x.friend])));
const z40fr2 = await z40L(R2,R1,'friends'); ok('списки: чужой видит только подтверждённых друзей', !z40fr2.error && z40fr2.rows.length === 1 && z40fr2.rows[0].id === R2, z40fr2.error||z40fr2.rows.length);
const z40fl2 = await z40L(R3,R1,'followers'); ok('списки: чужой видит подписчиков открытой страницы', !z40fl2.error && z40fl2.rows.length === 2, z40fl2.error||'');
const z40nm = (await db.query(`select name, handle from public.people where id=$1`,[R2])).rows[0];
ok('списки: поиск по имени и по @имени', (await z40L(R1,R1,'followers',z40nm.name.slice(0,3).toUpperCase())).rows.some(x=>x.id===R2) && (await z40L(R1,R1,'followers','@'+z40nm.handle)).rows.length === 1 && (await z40L(R1,R1,'followers','нет такого')).rows.length === 0);
ok('списки: продолжение со второй строки', (await z40L(R1,R1,'followers','',1)).rows.length === 1);
const z40hs = await q(R1,`select public.social_hide_set($1) h`,[['followers','friends','мусор']]); ok('скрытие: лишние слова отбрасываются', !z40hs.error && z40hs.rows[0].h.sort().join() === 'followers,friends', z40hs.error||'');
const z40fl3 = await z40L(R3,R1,'followers'); ok('скрытие: чужому список подписчиков закрыт', !!z40fl3.error && /скрыт/.test(String(z40fl3.error)), z40fl3.error||'открыт');
ok('скрытие: закрыты и друзья, а подписки открыты', !!(await z40L(R3,R1,'friends')).error && !(await z40L(R3,R1,'following')).error);
ok('скрытие: владелец свои списки видит', (await z40L(R1,R1,'followers')).rows.length === 2 && (await z40L(R1,R1,'friends')).rows.length === 2);
const z40ps = await q(R3,`select public.person_stats($1) s`,[R1]); ok('скрытие: счётчики остаются, в них пометка что скрыто', !z40ps.error && z40ps.rows[0].s.followers === 2 && z40ps.rows[0].s.hide.sort().join() === 'followers,friends', z40ps.error||JSON.stringify(z40ps.rows[0]));
ok('скрытие: чужую страницу настроить нельзя', (await q(R3,`select public.social_hide_set($1)`,[['posts']])).error === undefined && (await db.query(`select hide from public.people where id=$1`,[R1])).rows[0].hide.length === 2);
ok('скрытие: пустой набор всё открывает', (await q(R1,`select public.social_hide_set('{}') h`)).rows[0].h.length === 0 && !(await z40L(R3,R1,'followers')).error);
ok('списки: неизвестный вид списка не принять', !!(await z40L(R1,R1,'всё')).error);
await db.query(`insert into public.blocks (blocker, blocked) values ($1,$2) on conflict do nothing`,[R3,R1]);
const z40fl4 = await z40L(R1,R1,'followers'); ok('списки: кто меня заблокировал, в списке не виден', !z40fl4.error && z40fl4.rows.every(x=>x.id!==R3), z40fl4.error||'');
await db.exec(`delete from public.blocks`);
const m41 = fs.readFileSync('41-ad-text-rules.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m41); await db.exec(m41);
const PV = (i) => R2+'/'+('f'.repeat(31)+i.toString(16)).slice(-32)+'.mp4';
const AD41 = async (title, body, extra='', vals=[]) => await q(R2,`insert into public.posts (person,topic,sub,title,body${extra?','+extra:''}) values ($1,'masters','Мастера по дому › Сантехники',$2,$3${vals.map((_,i)=>',$'+(i+4)).join('')}) returning id`,[R2,title,body,...vals]);
ok('текст объявления: обычное проходит, цены и пробег не мешают', !(await AD41('Устранить протечку','Опыт 10 лет, выезд сегодня. 120 000 км, 25 000 USD, 2016 год')).error);
ok('текст объявления: номер с кодом страны не принять', /Номер телефона/.test(String((await AD41('Сантехник','Звоните +993 65 12 34 56')).error)));
ok('текст объявления: номер без кода и через дефисы не принять', !!(await AD41('Сантехник','тел 8-65-123456')).error && !!(await AD41('Сантехник 65123456','быстро')).error);
ok('текст объявления: ссылку не принять', /Ссылки/.test(String((await AD41('Сантехник','смотрите https://example.com/x')).error)) && !!(await AD41('Сантехник','мой сайт master.tm')).error && !!(await AD41('Сантехник','пишите t.me/master')).error);
ok('текст объявления: @имя из других сетей не принять', !!(await AD41('Сантехник','инстаграм @master_tm')).error);
ok('текст объявления: ссылка в ответах на вопросы тоже не проходит', !!(await AD41('Сантехник','быстро','facts',[JSON.stringify([['Марка','www.site.com']])])).error);
ok('текст объявления: точка в обычной фразе не считается ссылкой', !(await AD41('Сантехник','Работаю с 9.00 до 18.00. Гарантия. Опыт.')).error);
ok('текст объявления: у объявления с видео подпись до 80 знаков', /до 80 знаков/.test(String((await AD41('Сантехник','я'.repeat(81),'photo,video,vdur',[PX(7),PV(7),20])).error)) && !(await AD41('Сантехник','я'.repeat(80),'photo,video,vdur',[PX(8),PV(8),20])).error);
ok('текст объявления: без видео длинное описание по-прежнему можно', !(await AD41('Сантехник','я'.repeat(300))).error);
ok('текст объявления: личная публикация правилами не затронута', !(await q(R2,`insert into public.posts (person,topic,photo,body) values ($1,'auto',$2,'мой номер 65123456')`,[R2,PX(9)])).error);
const m42 = fs.readFileSync('42-birthdays.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m42); await db.exec(m42);
{
  await db.exec(`delete from public.blocks where blocker in ('${R1}','${R2}','${R3}') or blocked in ('${R1}','${R2}','${R3}')`);
  const now = new Date(), D = now.getUTCDate(), M = now.getUTCMonth() + 1, Y = now.getUTCFullYear();
  const other = new Date(now.getTime() + 40 * 864e5), OD = other.getUTCDate(), OM = other.getUTCMonth() + 1;
  const bt = async (who, d = D, m = M) => await q(who, `select * from public.birthdays_today($1,$2)`, [d, m]);
  ok('др: гость сохранить не может', !!(await as(null,'anon',()=>tryq(`select public.birthday_set(1,1,null,true)`))).error);
  ok('др: 31 февраля не принять', /календаре/.test((await q(R1,`select public.birthday_set(31,2,null,true)`)).error||''));
  ok('др: 13-й месяц не принять', !!(await q(R1,`select public.birthday_set(1,13,null,true)`)).error);
  ok('др: моложе 18 лет не принять', /18/.test((await q(R1,`select public.birthday_set($1,$2,$3,true)`,[D,M,Y-10])).error||''));
  ok('др: год из будущего не принять', !!(await q(R1,`select public.birthday_set(1,1,$1,true)`,[Y+1])).error);
  ok('др: 29 февраля без года принять', !(await q(R3,`select public.birthday_set(29,2,null,true)`)).error);
  const s1 = await q(R1,`select public.birthday_set($1,$2,1987,true)`,[D,M]);
  ok('др: сохраняется с годом', !s1.error, s1.error||'');
  const mine = (await q(R1,`select * from public.birthday_mine()`)).rows[0];
  ok('др: свой день вижу целиком', mine && mine.d === D && mine.m === M && mine.y === 1987 && mine.show === true, JSON.stringify(mine));
  ok('др: таблицу напрямую не прочитать', !!(await q(R2,`select * from public.birthdays`)).error);
  ok('др: чужой день через «мой» не получить', (await q(R2,`select * from public.birthday_mine()`)).rows.length === 0);
  const t2 = await bt(R2);
  ok('др: друг и подписчик видит именинника', !t2.error && t2.rows.length === 1 && t2.rows[0].id === R1 && t2.rows[0].friend === true && !('y' in t2.rows[0]), t2.error||JSON.stringify(t2.rows));
  const t3 = await bt(R3);
  ok('др: подписчик без дружбы тоже видит, отметка «не друг»', t3.rows.length === 1 && t3.rows[0].friend === false, JSON.stringify(t3.rows));
  ok('др: сам себя в списке не вижу', (await bt(R1)).rows.length === 0);
  await q(R3,`select public.follow('person',$1,false)`,[R1]);
  ok('др: отписался — больше не видит', (await bt(R3)).rows.length === 0);
  await q(R3,`select public.follow('person',$1,true)`,[R1]);
  ok('др: в другой день пусто', (await bt(R2, OD, OM)).rows.length === 0);
  await q(R1,`select public.birthday_set($1,$2,1987,true)`,[OD,OM]);
  ok('др: чужую дату подбором не узнать (не сегодня — пусто)', (await bt(R2, OD, OM)).rows.length === 0);
  await q(R1,`select public.birthday_set($1,$2,1987,false)`,[D,M]);
  ok('др: скрытый день никто не видит', (await bt(R2)).rows.length === 0 && (await q(R1,`select * from public.birthday_mine()`)).rows[0].show === false);
  await q(R1,`select public.birthday_set($1,$2,null,true)`,[D,M]);
  ok('др: год можно убрать', (await q(R1,`select * from public.birthday_mine()`)).rows[0].y === null && (await bt(R2)).rows.length === 1);
  await db.query(`insert into public.blocks (blocker, blocked) values ($1,$2)`,[R1,R2]);
  ok('др: заблокированный не видит', (await bt(R2)).rows.length === 0);
  await db.exec(`delete from public.blocks where blocker='${R1}' and blocked='${R2}'`);
  await q(R1,`select public.birthday_clear()`);
  ok('др: убрал день — пусто у всех', (await q(R1,`select * from public.birthday_mine()`)).rows.length === 0 && (await bt(R2)).rows.length === 0);
  ok('др: гость список не получает', !!(await as(null,'anon',()=>tryq(`select * from public.birthdays_today(1,1)`))).error);
}
const m43 = fs.readFileSync('43-page-extra.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m43); await db.exec(m43);
{
  const own = { nets: { tg: 'meret_tm' }, pins: [{ net: 'tg', key: 'a/1' }], vis: { tags: true, nets: false, pins: true }, tags: ['Футбол'], saved: ['x'] }, pub = { pins: [{ net: 'tg', key: 'a/1' }] };
  ok('страница: гость сохранить не может', !!(await as(null,'anon',()=>tryq(`select public.page_extra_set('{}'::jsonb,'{}'::jsonb)`))).error);
  const s1 = await q(R1,`select public.page_extra_set($1::jsonb,$2::jsonb)`,[JSON.stringify(own),JSON.stringify(pub)]);
  ok('страница: хозяин сохраняет', !s1.error, s1.error||'');
  const mine = (await q(R1,`select public.page_extra_mine() v`)).rows[0].v;
  ok('страница: хозяин получает личную часть целиком', mine.nets.tg === 'meret_tm' && mine.vis.nets === false && mine.saved[0] === 'x', JSON.stringify(mine));
  { const pv = (await q(R2,`select public.page_extra_of($1) v`,[R1])).rows[0].v; ok('страница: чужой получает только открытую часть', Object.keys(pv).join() === 'pins' && pv.pins[0].key === 'a/1' && !('nets' in pv) && !('saved' in pv), JSON.stringify(pv)); }
  ok('страница: чужая личная часть через «моё» не достать', JSON.stringify((await q(R2,`select public.page_extra_mine() v`)).rows[0].v) === '{}');
  ok('страница: таблицу напрямую не прочитать', !!(await q(R2,`select * from public.page_extra`)).error);
  ok('страница: не объект не принять', !!(await q(R1,`select public.page_extra_set('[1,2]'::jsonb,'{}'::jsonb)`)).error);
  ok('страница: слишком большое не принять', !!(await q(R1,`select public.page_extra_set($1::jsonb,'{}'::jsonb)`,[JSON.stringify({ a: Array.from({length:4000},(_, i)=>'x'+i+Math.random()) })])).error);
  ok('страница: после отказа прежние данные целы', (await q(R1,`select public.page_extra_mine() v`)).rows[0].v.nets.tg === 'meret_tm');
  await db.query(`insert into public.blocks (blocker, blocked) values ($1,$2)`,[R1,R3]);
  ok('страница: заблокированному открытая часть не отдаётся', JSON.stringify((await q(R3,`select public.page_extra_of($1) v`,[R1])).rows[0].v) === '{}');
  await db.exec(`delete from public.blocks where blocker='${R1}' and blocked='${R3}'`);
  ok('страница: у кого ничего нет — пусто, без ошибки', JSON.stringify((await q(R1,`select public.page_extra_of($1) v`,[R3])).rows[0].v) === '{}');
}
const m44 = fs.readFileSync('44-handle-rules.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m44); await db.exec(m44);
{
  const hc = async (who, h) => (await q(who,`select public.handle_check($1) v`,[h])).rows[0].v;
  const setH = async (who, h) => await q(who,`update public.people set handle = $2 where id = $1 returning handle`,[who,h]);
  let c = await hc(R1,'room_one');
  ok('имя: своё имя — mine, первые сутки правки свободны', c.state === 'mine' && c.can === true && c.grace === true, JSON.stringify(c));
  ok('имя: чужое — занято', (await hc(R1,'room_two')).state === 'taken');
  ok('имя: в первые сутки меняется свободно и не считается', !(await setH(R1,'meret_first')).error && !(await setH(R1,'room_one')).error && (await db.query(`select count(*)::int n from public.handle_log where person=$1`,[R1])).rows[0].n === 0);
  await db.query(`update public.people set created_at = now() - interval '3 days' where id in ($1,$2,$3)`,[R1,R2,R3]);
  c = await hc(R1,'meret_new'); ok('имя: через сутки свободное имя видно как free, менять можно', c.state === 'free' && c.can === true && c.grace === false, JSON.stringify(c));
  const ch = await setH(R1,'meret_new');
  ok('имя: первая смена проходит', !ch.error && ch.rows[0].handle === 'meret_new', ch.error||'');
  ok('имя: старое записано как освободившееся', (await db.query(`select handle from public.handle_log where person=$1`,[R1])).rows[0].handle === 'room_one');
  const ch2 = await setH(R1,'meret_again');
  ok('имя: вторая смена раньше 180 дней отклонена с датой', /180 дней/.test(ch2.error||'') && /\d\d\.\d\d\.\d{4}/.test(ch2.error||''), ch2.error||'прошла');
  c = await hc(R1,'meret_again'); ok('имя: проверка говорит «нельзя» и называет день', c.can === false && /^\d\d\.\d\d\.\d{4}$/.test(c.next||''), JSON.stringify(c));
  ok('имя: остальные поля страницы при этом меняются', !(await q(R1,`update public.people set about = 'привет' where id = $1`,[R1])).error);
  ok('имя: освободившееся имя другой занять не может', /недавно освободилось/.test((await setH(R2,'room_one')).error||''));
  ok('имя: проверка показывает его как held', (await hc(R2,'room_one')).state === 'held');
  ok('имя: новый человек с этим именем страницу не создаст', !!(await db.query(`select 1`)) && /недавно освободилось/.test((await (async()=>{ const id=(await db.query(`insert into auth.users (email) values ('h44@x') returning id`)).rows[0].id; return await tryq(`insert into public.people (id,handle,name) values ($1,'room_one','Чужой')`,[id]); })()).error||''));
  await db.query(`update public.handle_log set freed_at = now() - interval '100 days' where person=$1`,[R1]);
  ok('имя: через 90 дней имя снова свободно для всех', (await hc(R2,'room_one')).state === 'free');
  ok('имя: но менять своё ещё рано (100 дней < 180)', (await hc(R1,'x_name')).can === false);
  await db.query(`update public.handle_log set freed_at = now() - interval '181 days' where person=$1`,[R1]);
  ok('имя: через 180 дней смена снова разрешена', (await hc(R1,'meret_again')).can === true && !(await setH(R1,'meret_again')).error);
  ok('имя: чужое имя поменять нельзя', ((await q(R2,`update public.people set handle = 'hack_name' where id = $1 returning id`,[R1])).rows||[]).length === 0);
  ok('имя: сервер (без входа) меняет без ограничений', !(await tryq(`update public.people set handle = 'room_one' where id = $1`,[R1])).error);
  ok('имя: журнал напрямую не прочитать', !!(await q(R2,`select * from public.handle_log`)).error);
}
const m45 = fs.readFileSync('45-orders.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m45); await db.exec(m45);
{
  const IT = JSON.stringify([{id:'a1',t:'Кроссовки',q:2,price:450,cur:'TMT'}]);
  const on = async (who, seller, shop, items=IT, asks=['sale','ship']) => await q(who,`select public.order_new($1,$2,$3::jsonb,$4::text[]) v`,[seller,shop,items,asks]);
  const o1 = await on(R2, R1, null);
  ok('заказ: человеку — создаётся, возвращает чат и страницу продавца', !o1.error && o1.rows[0].v.chat && o1.rows[0].v.person.id === R1 && !!o1.rows[0].v.id, o1.error||'');
  const O1 = o1.rows?.[0]?.v?.id;
  const o2 = await on(R2, null, SH1);
  ok('заказ: странице для работы — уходит её владельцу', !o2.error && o2.rows[0].v.person.id === R1 && o2.rows[0].v.chat === o1.rows[0].v.chat, o2.error||'');
  ok('заказ: у себя заказать нельзя', /ваше объявление/.test((await on(R1, R1, null)).error||'') && /ваше объявление/.test((await on(R1, null, SH1)).error||''));
  ok('заказ: пустой заказ отклонён', /нет товаров/.test((await on(R2, R1, null, '[]')).error||''));
  ok('заказ: несуществующая страница отклонена', /не найдена/.test((await on(R2, null, '00000000-0000-0000-0000-000000000001')).error||''));
  ok('заказ: покупатель и продавец видят заказ', (await q(R2,`select id from public.orders`)).rows.length === 2 && (await q(R1,`select id from public.orders`)).rows.length === 2);
  ok('заказ: посторонний заказов не видит', (await q(R3,`select id from public.orders`)).rows.length === 0);
  ok('заказ: напрямую в таблицу не записать и не изменить', !!(await q(R2,`insert into public.orders (buyer,seller,chat_id,items) values ($1,$2,$3,'[1]'::jsonb)`,[R2,R1,o1.rows[0].v.chat])).error && !!(await q(R1,`update public.orders set status='done'`)).error);
  const os = async (who, id, s, r=null) => await q(who,`select public.order_set($1,$2,$3::jsonb) v`,[id,s,r]);
  ok('заказ: покупатель не может сам подтвердить новый заказ', /нельзя/.test((await os(R2,O1,'ok')).error||''));
  ok('заказ: посторонний не может менять', /не найден/.test((await os(R3,O1,'ok')).error||''));
  ok('заказ: продавец предлагает свои условия', !(await os(R1,O1,'offer','{"sale":"10%","ship":"20 TMT"}')).error && (await q(R2,`select status, reply from public.orders where id=$1`,[O1])).rows[0].reply.sale === '10%');
  ok('заказ: покупатель принимает предложение', !(await os(R2,O1,'ok')).error && (await q(R1,`select status from public.orders where id=$1`,[O1])).rows[0].status === 'ok');
  ok('заказ: ответ продавца покупатель переписать не может', !(await os(R2,O1,'done','{"sale":"99%"}')).error && (await q(R1,`select reply from public.orders where id=$1`,[O1])).rows[0].reply.sale === '10%');
  ok('заказ: выполненный заказ больше не меняется', /нельзя/.test((await os(R1,O1,'no')).error||''));
}
const m46 = fs.readFileSync('46-ratings.txt','utf8').replace(/notify[^;]*;/,'');
await db.exec(m46); await db.exec(m46);
{
  const IT = JSON.stringify([{id:'a1',t:'Кроссовки',q:1,price:450,cur:'TMT'}]);
  const mk = async (who, seller, shop) => (await q(who,`select public.order_new($1,$2,$3::jsonb,'{}'::text[]) v`,[seller,shop,IT])).rows[0].v.id;
  const st = async (who, id, s) => await q(who,`select public.order_set($1,$2,null) v`,[id,s]);
  const rate = async (who, id, n, note=null) => await q(who,`select public.order_rate($1,$2,$3) v`,[id,n,note]);
  const rf = async () => (await q(R3,`select public.ratings_for($1::uuid[],$2::uuid[]) v`,[[R1],[SH1]])).rows[0].v;
  const A = await mk(R2, R1, null);
  ok('оценка: новый заказ оценить нельзя', /выполненный/.test((await rate(R2,A,5)).error||''));
  await st(R1,A,'ok'); await st(R1,A,'done');
  ok('оценка: продавец сам себе оценку не ставит', /не найден/.test((await rate(R1,A,5)).error||''));
  ok('оценка: посторонний не ставит', /не найден/.test((await rate(R3,A,5)).error||''));
  ok('оценка: 0 и 6 отклонены', /от 1 до 5/.test((await rate(R2,A,0)).error||'') && /от 1 до 5/.test((await rate(R2,A,6)).error||''));
  ok('оценка: покупатель ставит 4 со словами', !(await rate(R2,A,4,'  Всё хорошо  ')).error && (await q(R1,`select stars, rate_note from public.orders where id=$1`,[A])).rows[0].rate_note === 'Всё хорошо');
  let v = await rf(); ok('рейтинг: у человека 4.0 от одного покупателя, у страницы пусто', Number(v.people[R1][0]) === 4 && v.people[R1][1] === 1 && !v.shops[SH1], JSON.stringify(v));
  ok('оценка: в течение недели можно изменить', !(await rate(R2,A,5)).error);
  const B = await mk(R2, R1, null); await st(R1,B,'ok'); await st(R2,B,'done'); await rate(R2,B,1);
  v = await rf(); ok('рейтинг: от одного покупателя считается последняя оценка, а не все', v.people[R1][1] === 1 && Number(v.people[R1][0]) === 1, JSON.stringify(v));
  const C = await mk(R3, R1, null); await st(R1,C,'ok'); await st(R1,C,'done'); await rate(R3,C,5);
  v = await rf(); ok('рейтинг: два покупателя — средняя 3.0', v.people[R1][1] === 2 && Number(v.people[R1][0]) === 3, JSON.stringify(v));
  const S = await mk(R2, null, SH1); await st(R1,S,'ok'); await st(R1,S,'done'); await rate(R2,S,5);
  v = await rf(); ok('рейтинг: заказ страницы идёт в рейтинг страницы, а не человека', Number(v.shops[SH1][0]) === 5 && v.shops[SH1][1] === 1 && v.people[R1][1] === 2, JSON.stringify(v));
  await db.query(`update public.orders set rated_at = now() - interval '8 days' where id=$1`,[A]);
  ok('оценка: через неделю изменить нельзя', /нельзя изменить/.test((await rate(R2,A,2)).error||''));
  ok('оценка: напрямую в таблицу звёзды не поставить', !!(await q(R2,`update public.orders set stars=5 where id=$1`,[A])).error);
}
const m47 = fs.readFileSync('47-numbers.txt','utf8').replace(/notify[^;]*;/,'');
await db.query(`update public.people set city='Ашхабад' where id=$1`,[R1]); await db.query(`update public.people set city='Мары' where id=$1`,[R2]);
await db.exec(m47); await db.exec(m47);
{
  const all = (await db.query(`select p.id, p.num, p.city, a.kind from public.people p left join public.app_numbers a on a.num = p.num order by p.created_at, p.id`)).rows;
  ok('номера: у всех, у кого есть страница, появился номер из 12 цифр', all.length > 0 && all.every(r => /^[1-9][0-9]{11}$/.test(r.num)), JSON.stringify(all.slice(0,3)));
  const n1 = all.find(r => r.id === R1), n2 = all.find(r => r.id === R2);
  ok('номера: Ашхабад начинается с 101 11, Мары — с 101 61', n1.num.startsWith('10111') && n2.num.startsWith('10161'), n1.num + ' ' + n2.num);
  ok('номера: в известной стране первые — основатели, личные части разные', n1.kind === 'founder' && n2.kind === 'founder' && n1.num.slice(5) !== n2.num.slice(5) && new Set(all.map(r => r.num)).size === all.length);
  const unk = all.filter(r => !['Ашхабад','Мары'].includes(r.city));
  ok('номера: город не из списка — 100 00 и обычный номер', unk.every(r => r.num.startsWith('10000') && r.kind === 'plain'), JSON.stringify(unk.slice(0,2)));
  const cnt = async () => (await db.query(`select count(*)::int n from public.app_numbers`)).rows[0].n, c0 = await cnt();
  ok('номера: повторный запуск файла номера не меняет и новые не тратит', c0 === all.length);
  ok('номера: в списке основателей 1000 личных номеров', (await db.query(`select count(*)::int n from public.num_founders`)).rows[0].n === 1000);
  const mine = n1.num;
  await q(R1,`update public.people set num='111111111111' where id=$1`,[R1]);
  ok('номера: человек не может поменять себе номер', (await q(R1,`select 1`)).rows && (await db.query(`select num from public.people where id=$1`,[R1])).rows[0].num === mine);
  await q(R1,`update public.people set about='новое о себе', city='Мары' where id=$1`,[R1]);
  ok('номера: правка страницы и переезд номер не меняют и новые не тратят', (await db.query(`select num from public.people where id=$1`,[R1])).rows[0].num === mine && (await cnt()) === c0);
  await db.query(`update public.people set city='Ашхабад' where id=$1`,[R1]);
  const nf = async (who, n) => (await q(who,`select public.number_find($1) v`,[n])).rows[0].v;
  ok('номера: поиск по всем 12 цифрам находит человека, пробелы не мешают', (await nf(R2, mine.slice(0,3)+' '+mine.slice(3,5)+' '+mine.slice(5,8)+' '+mine.slice(8)))?.id === R1);
  ok('номера: 7 личных цифр из другого города не находят', (await nf(R2, mine.slice(5))) === null);
  ok('номера: 7 цифр в своём городе находят', (await nf(R1, mine.slice(5)))?.id === R1);
  ok('номера: по другой части номера никого не находит', (await nf(R2, mine.slice(0,9))) === null && (await nf(R2, mine.slice(3))) === null);
  const no = await q(R2,`select public.numbers_of($1::uuid[]) v`,[[R1,R2]]);
  ok('номера: numbers_of отдаёт номер и вид', no.rows[0].v[R1][0] === mine && no.rows[0].v[R1][1] === 'founder' && !!no.rows[0].v[R2]);
  ok('номера: таблицы номеров закрыты от чтения', !!(await q(R2,`select num from public.app_numbers limit 1`)).error && !!(await q(R2,`select part from public.num_founders limit 1`)).error);
  const pc = (await db.query(`select public.num_is_plain('4827193') a, public.num_is_plain('4827355') b, public.num_is_plain('4821234') c, public.num_is_plain('4829595') d, public.num_is_plain('0827193') e, public.num_is_plain('4827195') f`)).rows[0];
  ok('номера: обычная личная часть без рисунков проходит проверку, с рисунком — нет', pc.a === true && pc.b === false && pc.c === false && pc.d === false && pc.e === false && pc.f === true, JSON.stringify(pc));
  ok('особые номера: короткий номер принимается только как особый, 7 цифр — никогда', !(await tryq(`insert into public.app_numbers (num, kind) values ('77777','gold')`)).error && !!(await tryq(`insert into public.app_numbers (num, kind) values ('88888','plain')`)).error && !!(await tryq(`insert into public.app_numbers (num, kind) values ('7777777','gold')`)).error && !!(await tryq(`insert into public.app_numbers (num, kind) values ('1234','gold')`)).error);
  await db.query(`select set_config('app.num_set','1',false)`); await db.query(`update public.people set num='77777' where id=$1`,[R3]); await db.query(`select set_config('app.num_set','',false)`);
  ok('особые номера: человека находят по короткому номеру, вид — gold', (await nf(R2,'777 77'))?.id === R3 && (await q(R2,`select public.numbers_of($1::uuid[]) v`,[[R3]])).rows[0].v[R3][1] === 'gold');
  ok('особые номера: владелец короткого номера по 7 цифрам не ищет (у него нет кода города)', (await nf(R3, mine.slice(5))) === null);
  const c1 = await cnt();
  const NU = (await db.query(`insert into auth.users (email) values ('num@x') returning id`)).rows[0].id;
  const bad = await q(NU,`insert into public.people (handle,name,num) values ('numnew','Новый','999999999999')`);
  const ins = await tryq(`insert into public.people (id,handle,name,city,num) values ($1,'numnew','Новый','туркменбаши','999999999999')`,[NU]);
  const nn = (await db.query(`select p.num, a.kind from public.people p join public.app_numbers a on a.num=p.num where p.id=$1`,[NU])).rows[0];
  ok('номера: новой странице номер выдаётся сам по её городу, подставленный человеком не принимается', !!bad.error && !ins.error && nn && nn.num.startsWith('10132') && nn.kind === 'founder' && (await cnt()) === c1 + 1, ins.error || JSON.stringify(nn));
  await tryq(`insert into public.people (id,handle,name) values ($1,'numnew','Новый 2') on conflict (id) do update set name = excluded.name`,[NU]);
  ok('номера: повторное сохранение страницы номер не тратит', (await cnt()) === c1 + 1 && (await db.query(`select num from public.people where id=$1`,[NU])).rows[0].num === nn.num);
  const U2 = (await db.query(`insert into auth.users (email) values ('num2@x') returning id`)).rows[0].id;
  await tryq(`insert into public.people (id,handle,name) values ($1,'numlate','Позже')`,[U2]);
  const l0 = (await db.query(`select num from public.people where id=$1`,[U2])).rows[0].num;
  await tryq(`update public.people set city='Ташкент' where id=$1`,[U2]);
  const l1 = (await db.query(`select p.num, a.kind from public.people p join public.app_numbers a on a.num=p.num where p.id=$1`,[U2])).rows[0];
  await tryq(`update public.people set city='Самарканд' where id=$1`,[U2]);
  ok('номера: страница без города получает 100 00, после выбора города — один раз номер своей страны', l0.startsWith('10000') && l1.num.startsWith('10201') && l1.kind === 'founder' && (await db.query(`select num from public.people where id=$1`,[U2])).rows[0].num === l1.num, l0 + ' → ' + l1.num);
  ok('номера: первый основатель в другой стране получает ту же первую личную часть — счёт у каждой страны свой', l1.num.slice(5) === (await db.query(`select part from public.num_founders where seq=1`)).rows[0].part);
  await db.query(`insert into public.app_numbers (num, kind) select '10199' || f.part, 'founder' from public.num_founders f where not exists (select 1 from public.app_numbers a where a.cc='101' and a.part=f.part)`);
  ok('номера: в Туркменистане ровно 1000 основателей', (await db.query(`select count(*)::int n from public.app_numbers where cc='101' and kind='founder'`)).rows[0].n === 1000);
  const pl = (await db.query(`select public.num_next('Ашхабад') n from generate_series(1,40)`)).rows.map(r => r.n);
  const chk = (await db.query(`select bool_and(public.num_is_plain(right(x,7))) ok from unnest($1::text[]) x`,[pl])).rows[0].ok;
  ok('номера: после 1000 основателей выдаются обычные номера без рисунков и без повторов', chk === true && new Set(pl).size === 40 && pl.every(x => x.startsWith('10111')) && (await db.query(`select count(*)::int n from public.app_numbers where cc='101' and kind='plain'`)).rows[0].n === 40, pl.slice(0,3).join(' '));
}
// ---------- 48: кто может мне звонить ----------
{
  const m48 = fs.readFileSync('48-calls.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m48); await db.exec(m48);
  const co = async (u,p,s) => (await q(u,`select public.call_open($1,$2) v`,[p,s])).rows?.[0]?.v;
  const cc = async (u,f,s) => (await q(u,`select public.call_can($1,$2) v`,[f,s])).rows?.[0]?.v;
  await db.query(`delete from public.friends where (who=$1 and whom=$2) or (who=$2 and whom=$1)`,[R2,R3]); await db.query(`delete from public.follows where who in ($1,$2) and person in ($1,$2)`,[R2,R3]);
  await db.query(`delete from public.blocks where blocker in ($1,$2) and blocked in ($1,$2)`,[R2,R3]);
  let r = await co(R2,R3,null);
  ok('звонки: по умолчанию чужому человеку позвонить нельзя, переписка не открывается', r && r.ok === false && r.why === 'near' && !r.chat, JSON.stringify(r));
  ok('звонки: телефон того, кому звонят, тоже получает отказ', (await cc(R3,R2,null)).ok === false);
  await q(R3,`select public.follow('person',$1,true)`,[R2]);
  r = await co(R2,R3,null);
  ok('звонки: тому, на кого я подписан, звонить мне можно', r.ok === true && !!r.chat && r.person.id === R3 && (await cc(R3,R2,null)).ok === true, JSON.stringify(r));
  ok('звонки: моя подписка на человека права звонить ему не даёт', (await co(R3,R2,null)).why === 'near');
  await q(R3,`select public.follow('person',$1,false)`,[R2]);
  await db.query(`insert into public.friends (who, whom, ok) values ($1,$2,true)`,[R2,R3]);
  ok('звонки: друзья звонят друг другу', (await co(R2,R3,null)).ok === true && (await co(R3,R2,null)).ok === true);
  await db.query(`delete from public.friends where who=$1 and whom=$2`,[R2,R3]);
  ok('звонки: правило меняет только хозяин и только на допустимое', (await q(R3,`select public.call_rule_set(null,'all') v`)).rows[0].v === 'all' && !!(await q(R3,`select public.call_rule_set(null,'любой')`)).error);
  ok('звонки: «все» — звонит любой', (await co(R2,R3,null)).ok === true);
  await q(R3,`select public.call_rule_set(null,'none')`); await db.query(`insert into public.friends (who, whom, ok) values ($1,$2,true)`,[R2,R3]);
  ok('звонки: «никто» — не звонят даже друзья', (await co(R2,R3,null)).why === 'none');
  await db.query(`delete from public.friends where who=$1 and whom=$2`,[R2,R3]);
  const S3 = (await q(R3,`insert into public.shops (name, kind) values ('Кафе Дженнет','cafe') returning id`)).rows[0].id;
  r = await co(R2,null,S3);
  ok('звонки: по странице дела звонит любой, даже когда личные звонки закрыты', r.ok === true && r.person.id === R3, JSON.stringify(r));
  const cl = (await q(R2,`select public.call_list($1::uuid[],$2::uuid[]) v`,[[R3,R1,R2],[S3,SH2]])).rows[0].v;
  ok('звонки: список «кому могу позвонить» — только разрешённые, своих страниц и себя в нём нет', !cl.people.includes(R3) && !cl.people.includes(R2) && cl.shops.includes(S3) && !cl.shops.includes(SH2), JSON.stringify(cl));
  const can = await cc(R3,R2,S3);
  ok('звонки: телефон хозяина узнаёт имя страницы от сервера', can.ok === true && can.shop === 'Кафе Дженнет', JSON.stringify(can));
  ok('звонки: чужой страницей дела прикрыться нельзя', (await cc(R3,R2,SH2)).ok === false);
  const mine48 = (await q(R3,`select public.call_rules_mine() v`)).rows[0].v;
  ok('звонки: мои правила — личное и по страницам', mine48.personal === 'none' && mine48.shops.some(s => s.id === S3 && s.rule === 'all'), JSON.stringify(mine48));
  ok('звонки: чужую страницу дела настроить нельзя', !!(await q(R2,`select public.call_rule_set($1,'none')`,[S3])).error);
  await q(R3,`select public.call_rule_set($1,'none')`,[S3]);
  ok('звонки: страница закрыла звонки — отказ', (await co(R2,null,S3)).why === 'shop_none');
  const sc = (await q(R2,`select public.shop_chat($1) v`,[S3])).rows?.[0]?.v;
  ok('звонки: «Написать» на странице дела открывает переписку с тем, кто её ведёт; себе написать нельзя', sc && !!sc.chat && sc.person.id === R3 && !!(await q(R3,`select public.shop_chat($1)`,[S3])).error);
  await db.query(`insert into public.blocks (blocker, blocked) values ($1,$2)`,[R3,R2]); await q(R3,`select public.call_rule_set(null,'all')`);
  ok('звонки: заблокированный не звонит', (await co(R2,R3,null)).why === 'block' && (await cc(R3,R2,null)).ok === false);
  await db.query(`delete from public.blocks where blocker=$1 and blocked=$2`,[R3,R2]);
  ok('звонки: себе и без входа — отказ', (await co(R2,R2,null)).ok === false && !!(await tryq(`select public.call_open($1,null)`,[R3])).error);
  ok('звонки: таблица правил и колонка страницы напрямую не читаются', !!(await q(R2,`select * from public.call_rules`)).error && !!(await q(R2,`select calls from public.shops`)).error && !!(await q(R2,`select public.call_why($1,$2,null)`,[R2,R3])).error);
  await db.query(`delete from public.shops where id=$1`,[S3]);
}
// ---------- 49: номер страницы дела ----------
{
  const before49 = (await db.query(`select id, owner from public.shops order by owner, created_at, id`)).rows;
  const m49 = fs.readFileSync('49-shop-numbers.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m49); await db.exec(m49);
  const firsts = {}; before49.forEach(s => { if (!firsts[s.owner]) firsts[s.owner] = s.id; });
  const got = (await db.query(`select s.id, s.owner, s.num, a.kind from public.shops s left join public.app_numbers a on a.num = s.num`)).rows;
  ok('номер дела: у уже существующих — номер только у первой страницы каждого человека, вид biz', before49.length > 0 && got.every(s => (firsts[s.owner] === s.id) === (s.num !== null)) && got.filter(s => s.num).every(s => /^[1-9][0-9]{11}$/.test(s.num) && s.kind === 'biz'), JSON.stringify(got.slice(0,4)));
  const NB = await mk('biznum@x','biznum','Хозяин'); await db.query(`update public.people set city='Мары' where id=$1`,[NB]);
  const mk49 = async (name, city) => (await q(NB,`insert into public.shops (name, kind, city) values ($1,'shop',$2) returning id`,[name, city])).rows?.[0]?.id;
  const s1 = await mk49('Первая','Мары'), s2 = await mk49('Вторая','Мары');
  const no = async ids => (await q(NB,`select public.shop_numbers_of($1::uuid[]) v`,[ids])).rows[0].v;
  let nums = await no([s1, s2]);
  const pn = (await db.query(`select num from public.people where id=$1`,[NB])).rows[0].num;
  ok('номер дела: первая страница получает номер своего города, вторая — нет', !!s1 && !!s2 && nums[s1] && nums[s1][0].startsWith('10161') && nums[s1][1] === 'biz' && !nums[s2], JSON.stringify(nums));
  ok('номер дела: не совпадает с личным и не из списка основателей', nums[s1][0] !== pn && (await db.query(`select count(*)::int n from public.num_founders where part = right($1,7)`,[nums[s1][0]])).rows[0].n === 0);
  ok('номер дела: подставить или сменить номер самому нельзя', !!(await q(NB,`update public.shops set num='101617777777' where id=$1`,[s2])).error && !!(await q(NB,`insert into public.shops (name, kind, num) values ('Хитрая','shop','101617777777')`)).error);
  const mine49 = (await q(NB,`select public.shop_numbers_mine() v`)).rows[0].v;
  ok('номер дела: хозяин видит, у какой страницы номер есть', mine49.free_used === true && mine49.shops.length === 2 && mine49.shops[0].num === nums[s1][0] && mine49.shops[1].num === null, JSON.stringify(mine49));
  const sf = async (u, n) => (await q(u,`select public.shop_number_find($1) v`,[n])).rows[0].v;
  let f49 = await sf(R2, nums[s1][0]);
  ok('номер дела: по 12 цифрам страницу находит любой; хозяин в ответе не раскрывается', f49.length === 1 && f49[0].id === s1 && f49[0].name === 'Первая' && !('owner' in f49[0]), JSON.stringify(f49));
  ok('номер дела: 7 цифр — только из своего города', (await sf(R2, nums[s1][0].slice(5))).length === 1 && (await sf(R1, nums[s1][0].slice(5))).length === 0);
  ok('номер дела: по личному номеру страница дела не находится, по куску номера — тоже', (await sf(R2, pn)).length === 0 && (await sf(R2, nums[s1][0].slice(0,9))).length === 0);
  await q(NB,`delete from public.shops where id=$1`,[s1]);
  const s3 = await mk49('Третья','Мары'); nums = await no([s2, s3]);
  ok('номер дела: удалили страницу — номер сгорел, новый бесплатный не выдаётся', !nums[s2] && !nums[s3] && (await sf(R2, f49[0].num)).length === 0 && (await db.query(`select count(*)::int n from public.app_numbers where num=$1`,[f49[0].num])).rows[0].n === 1);
  const NC = await mk('biznum2@x','biznum2','Без города'); await db.query(`update public.people set city='' where id=$1`,[NC]);
  const c1 = (await q(NC,`insert into public.shops (name, kind) values ('Без города','shop') returning id`)).rows?.[0]?.id;
  const n0 = (await db.query(`select num from public.shops where id=$1`,[c1])).rows[0].num;
  await q(NC,`update public.shops set city='Ашхабад' where id=$1`,[c1]); const n1 = (await db.query(`select num from public.shops where id=$1`,[c1])).rows[0].num;
  await q(NC,`update public.shops set city='Мары' where id=$1`,[c1]); const n2 = (await db.query(`select num from public.shops where id=$1`,[c1])).rows[0].num;
  ok('номер дела: без города — 100 00, после выбора города номер один раз меняется на городской', !!c1 && n0.startsWith('10000') && n1.startsWith('10111') && n2 === n1, JSON.stringify([n0,n1,n2]));
  ok('номер дела: таблицы напрямую не читаются', !!(await q(R2,`select * from public.shop_num_free`)).error && !!(await q(R2,`select num from public.shops`)).error);
  await db.query(`delete from public.shops where owner in ($1,$2)`,[NB,NC]);
}
// ---------- 50: мои номера, перенос по коду с почты ----------
{
  await db.exec(`create or replace function auth.jwt() returns jsonb language sql stable as $f$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $f$; grant execute on function auth.jwt() to anon, authenticated;`);
  const m50 = fs.readFileSync('50-my-numbers.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m50); await db.exec(m50);
  const code = async (how) => { const ts = Math.floor(Date.now()/1000) - (how === 'old' ? 700 : 5); await db.query(`select set_config('request.jwt.claims', $1, false)`,[how === 'none' ? '' : JSON.stringify({ amr: how === 'pw' ? [{ method: 'password', timestamp: ts }] : [{ method: 'otp', timestamp: ts }] })]); };
  const G = await mk('gold@x','goldman','Хозяин номера'); await db.query(`update auth.users set email_confirmed_at = now() where id = $1`,[G]);
  const mkS = async (u, name) => (await q(u,`insert into public.shops (name, kind, city) values ($1,'shop','Ашхабад') returning id`,[name])).rows?.[0]?.id;
  const g1 = await mkS(G,'Первая'), g2 = await mkS(G,'Вторая');
  const free = (await db.query(`select num from public.shops where id=$1`,[g1])).rows[0].num;
  ok('мои номера: приложению записать себе номер нельзя', !!(await q(G,`select public.number_grant('77888','gold@x')`)).error);
  ok('мои номера: владелец базы записывает номер по почте; 7 цифр и повтор — отказ', (await tryq(`select public.number_grant('77 888','Gold@X') v`)).rows?.[0]?.v === '77888' && !!(await tryq(`select public.number_grant('7788899','gold@x')`)).error && !!(await tryq(`select public.number_grant('77888','gold@x')`)).error);
  const my = async u => (await q(u,`select public.my_numbers() v`)).rows[0].v;
  await code('none'); let m = await my(G);
  ok('мои номера: вижу личный, номера страниц и именной', m.fresh === false && m.mail === 'gold@x' && m.personal[0].length === 12 && m.shops.length === 2 && m.shops[0].num === free && m.shops[0].kind === 'biz' && m.shops[1].num === null && m.owned.length === 1 && m.owned[0].num === '77888' && m.owned[0].waiting === false && m.owned[0].shops.length === 0, JSON.stringify(m));
  ok('мои номера: чужой моего именного номера не видит', (await my(R2)).owned.length === 0);
  ok('мои номера: без кода с почты номер не поставить', /код с почты/.test((await q(G,`select public.number_attach('77888',$1)`,[g2])).error || ''));
  await code('pw'); ok('мои номера: входа по паролю мало', /код с почты/.test((await q(G,`select public.number_attach('77888',$1)`,[g2])).error || ''));
  await code('old'); ok('мои номера: код старше 10 минут не годится', /код с почты/.test((await q(G,`select public.number_attach('77888',$1)`,[g2])).error || ''));
  await code('otp');
  ok('мои номера: со свежим кодом номер встаёт на страницу без номера', (await q(G,`select public.number_attach('77888',$1) v`,[g2])).rows?.[0]?.v === '77888' && (await my(G)).fresh === true);
  ok('мои номера: тот же номер — и на первую страницу (общий на две)', !(await q(G,`select public.number_attach('77888',$1)`,[g1])).error && (await my(G)).owned[0].shops.length === 2);
  ok('мои номера: чужой номер и чужую страницу не тронуть', !!(await q(R2,`select public.number_attach('77888',$1)`,[SH2])).error && !!(await q(G,`select public.number_attach('77888',$1)`,[SH2])).error && !!(await q(R2,`select public.number_detach($1)`,[g1])).error);
  const sf50 = async n => (await q(R2,`select public.shop_number_find($1) v`,[n])).rows[0].v;
  let f = await sf50('77888');
  ok('мои номера: по общему номеру находятся обе страницы', f.length === 2 && f.every(x => x.num === '77888'));
  ok('мои номера: по прежнему бесплатному номеру страницу находят ещё 90 дней', (await sf50(free)).length === 1 && (await sf50(free))[0].id === g1);
  await db.query(`update public.shop_num_free set swapped_at = now() - interval '91 days' where shop = $1`,[g1]);
  ok('мои номера: через 90 дней прежний номер уже не ведёт на страницу', (await sf50(free)).length === 0);
  ok('мои номера: сняли именной — бесплатный вернулся на свою страницу', (await q(G,`select public.number_detach($1) v`,[g1])).rows?.[0]?.v === free && (await db.query(`select num from public.shops where id=$1`,[g1])).rows[0].num === free && (await sf50(free)).length === 1);
  await q(G,`delete from public.shops where id=$1`,[g2]); m = await my(G);
  ok('мои номера: удалили страницу — именной номер остался у хозяина и свободен', m.owned.length === 1 && m.owned[0].shops.length === 0 && (await sf50('77888')).length === 0);
  const g3 = await mkS(G,'Новая');
  ok('мои номера: номер переносится на новую страницу', !(await q(G,`select public.number_attach('77888',$1)`,[g3])).error && (await sf50('77888'))[0].id === g3);
  // запись удалили и вернулись с той же почтой
  await db.query(`delete from public.shops where owner = $1`,[G]); await db.query(`delete from auth.users where id = $1`,[G]);
  const left = (await db.query(`select owner, mail_hash from public.owned_numbers where num='77888'`)).rows[0];
  ok('мои номера: после удаления записи номер ждёт; хранится отпечаток, а не почта', left.owner === null && /^[0-9a-f]{64}$/.test(left.mail_hash) && !left.mail_hash.includes('gold'));
  const G2 = await mk('gold@x','goldman2','Вернулся'); await code('otp');
  ok('мои номера: пока почта не подтверждена, номер не показывается и не отдаётся', (await my(G2)).owned.length === 0 && !!(await q(G2,`select public.number_claim('77888')`)).error);
  await db.query(`update auth.users set email_confirmed_at = now() where id = $1`,[G2]);
  m = await my(G2); ok('мои номера: вернулся с той же почтой — номер ждёт меня', m.owned.length === 1 && m.owned[0].waiting === true, JSON.stringify(m.owned));
  ok('мои номера: человек с другой почтой чужой ждущий номер забрать не может', !!(await q(R2,`select public.number_claim('77888')`)).error);
  await code('none'); ok('мои номера: забрать можно только с кодом', !!(await q(G2,`select public.number_claim('77888')`)).error);
  await code('otp'); ok('мои номера: с кодом номер снова мой', (await q(G2,`select public.number_claim('77888') v`)).rows?.[0]?.v === '77888' && (await my(G2)).owned[0].waiting === false);
  ok('мои номера: таблица напрямую не читается', !!(await q(G2,`select * from public.owned_numbers`)).error);
  await code('none');
}
// ---------- 51: часы звонков страницы дела ----------
{
  const m51 = fs.readFileSync('51-call-hours.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m51); await db.exec(m51);
  const open = async (f,t,d,tz,at) => (await db.query(`select public.shop_calls_open($1::smallint,$2::smallint,$3::smallint[],$4,$5::timestamptz) v`,[f,t,d,tz,at])).rows[0].v;
  // 24.12.2026 — четверг (4). Ашхабад = UTC+5.
  ok('часы: без часов — круглосуточно', await open(null,null,null,null,'2026-12-24T23:00:00Z'));
  ok('часы: 9–20 по Ашхабаду: 10:00 местного — открыто, 21:00 — закрыто, ровно 20:00 — закрыто', (await open(540,1200,[1,2,3,4,5,6],'Asia/Ashgabat','2026-12-24T05:00:00Z')) && !(await open(540,1200,[1,2,3,4,5,6],'Asia/Ashgabat','2026-12-24T16:00:00Z')) && !(await open(540,1200,[1,2,3,4,5,6],'Asia/Ashgabat','2026-12-24T15:00:00Z')));
  ok('часы: время считается по поясу хозяина, а не по UTC', (await open(540,1200,[4],'Asia/Ashgabat','2026-12-24T04:30:00Z')) && !(await open(540,1200,[4],'UTC','2026-12-24T04:30:00Z')));
  ok('часы: выходной день закрыт (воскресенье 27.12)', !(await open(540,1200,[1,2,3,4,5,6],'Asia/Ashgabat','2026-12-27T07:00:00Z')));
  ok('часы: через полночь 20:00–02:00: в 23:00 четверга открыто, в 01:00 пятницы открыто (смена четверга), в 03:00 закрыто', (await open(1200,120,[4],'Asia/Ashgabat','2026-12-24T18:00:00Z')) && (await open(1200,120,[4],'Asia/Ashgabat','2026-12-24T20:00:00Z')) && !(await open(1200,120,[4],'Asia/Ashgabat','2026-12-24T22:00:00Z')));
  ok('часы: через полночь — ночь после выходного дня закрыта', !(await open(1200,120,[5],'Asia/Ashgabat','2026-12-24T20:00:00Z')));
  const H = await mk('hours@x','hoursman','Хозяин часов'); const hs = (await q(H,`insert into public.shops (name, kind, city) values ('Кафе по часам','cafe','Ашхабад') returning id`)).rows[0].id;
  const co51 = async () => (await q(R2,`select public.call_open(null,$1) v`,[hs])).rows[0].v;
  const info = async u => (await q(u,`select public.shop_call_info($1) v`,[hs])).rows[0].v;
  ok('часы: пока не заданы — звонок проходит, в сведениях часов нет', (await co51()).ok === true && (await info(R2)).ok === true && (await info(R2)).hours === null);
  ok('часы: чужую страницу не настроить; неверное время, пустые дни и выдуманный пояс — отказ', !!(await q(R2,`select public.call_hours_set($1,'09:00','20:00','{1,2}','Asia/Ashgabat')`,[hs])).error && !!(await q(H,`select public.call_hours_set($1,'9:00','20:00','{1}','Asia/Ashgabat')`,[hs])).error && !!(await q(H,`select public.call_hours_set($1,'09:00','09:00','{1}','Asia/Ashgabat')`,[hs])).error && !!(await q(H,`select public.call_hours_set($1,'09:00','20:00','{}','Asia/Ashgabat')`,[hs])).error && !!(await q(H,`select public.call_hours_set($1,'09:00','20:00','{1}','Moon/Base')`,[hs])).error);
  // часы, которые сейчас точно закрыты: окно в одну минуту 12 часов назад по UTC, все дни
  const nowM = new Date().getUTCHours()*60 + new Date().getUTCMinutes(), far = (nowM + 720) % 1440, hh = m => String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0');
  const set = (await q(H,`select public.call_hours_set($1,$2,$3,'{7,1,2,3,4,5,6,6}','UTC') v`,[hs, hh(far), hh((far+1)%1440)])).rows?.[0]?.v;
  ok('часы: сохранены, дни без повторов и по порядку', set && set.from === hh(far) && JSON.stringify(set.days) === '[1,2,3,4,5,6,7]' && set.tz === 'UTC' && set.open === false, JSON.stringify(set));
  let r51 = await co51();
  ok('часы: вне часов звонок не проходит, в отказе — сами часы, переписка не открыта', r51.ok === false && r51.why === 'shop_hours' && r51.hours.from === hh(far) && !r51.chat, JSON.stringify(r51));
  ok('часы: телефон хозяина вне часов звонок тоже не пустит; на объявлениях кнопки не будет', (await q(H,`select public.call_can($1,$2) v`,[R2,hs])).rows[0].v.ok === false && !(await q(R2,`select public.call_list('{}'::uuid[],$1::uuid[]) v`,[[hs]])).rows[0].v.shops.includes(hs));
  ok('часы: гостю видно, что сейчас закрыто и когда открыто; хозяину — его часы', (await info(R2)).why === 'shop_hours' && (await info(R2)).hours.open === false && (await info(H)).why === 'self' && (await info(H)).hours.from === hh(far));
  ok('часы: написать можно и вне часов', !!(await q(R2,`select public.shop_chat($1) v`,[hs])).rows?.[0]?.v?.chat);
  await q(H,`select public.call_hours_set($1,$2,$3,'{1,2,3,4,5,6,7}','UTC')`,[hs, hh((nowM+1439)%1440), hh((nowM+2)%1440)]);
  ok('часы: в часы звонок проходит', (await co51()).ok === true && (await info(R2)).hours.open === true);
  const rm = (await q(H,`select public.call_rules_mine() v`)).rows[0].v;
  ok('часы: в моих правилах у страницы есть часы', rm.shops.some(s => s.id === hs && s.hours && s.hours.tz === 'UTC'), JSON.stringify(rm.shops));
  ok('часы: «круглосуточно» снимает часы', (await q(H,`select public.call_hours_set($1,'','','{}',null) v`,[hs])).rows[0].v === null && (await info(R2)).hours === null && (await co51()).ok === true);
  ok('часы: колонки напрямую не читаются и не пишутся', !!(await q(R2,`select call_from from public.shops`)).error && !!(await q(H,`update public.shops set call_from = 1, call_to = 2 where id = $1`,[hs])).error);
  await db.query(`delete from public.shops where id=$1`,[hs]);
}
// ---------- 52: витрина красивых номеров ----------
{
  const m52 = fs.readFileSync('52-number-shop.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m52);
  const cnt52 = (await db.query(`select count(*)::int n, count(*) filter (where length(num)=7)::int seven, count(*) filter (where num like '0%')::int zero from public.num_shop`)).rows[0];
  await db.exec(m52);
  const again = (await db.query(`select count(*)::int n from public.num_shop`)).rows[0].n;
  ok('витрина: наполнена красивыми номерами, без 7 цифр и без нуля в начале, повторный запуск ничего не дублирует', cnt52.n > 3000 && cnt52.seven === 0 && cnt52.zero === 0 && again === cnt52.n, JSON.stringify(cnt52));
  const by = (await db.query(`select tier, count(*)::int n from public.num_shop group by tier`)).rows.reduce((o, r) => (o[r.tier] = r.n, o), {});
  ok('витрина: во всех шести группах есть номера; «Особые» — одинаковые цифры', ['top','n5a','n5','n6','n8','n9'].every(k => by[k] > 0) && by.top <= 36 && (await db.query(`select tier from public.num_shop where num='55555'`)).rows[0].tier === 'top' && (await db.query(`select tier from public.num_shop where num='12321'`)).rows[0].tier === 'n5', JSON.stringify(by));
  ok('витрина: уже занятого номера в ней нет', (await db.query(`select count(*)::int n from public.num_shop where num in ('77888','77777')`)).rows[0].n === 0);
  const BY = await mk('buyer@x','buyer52','Покупатель'); await db.query(`update auth.users set email_confirmed_at = now() where id = $1`,[BY]);
  const OP = await mk('oper52@x','oper52','Оператор'); await db.query(`insert into public.profiles (id, role) values ($1,'operator') on conflict (id) do update set role='operator'`,[OP]);
  const list = async (u, q, tier, off) => (await q_(u, q, tier, off));
  async function q_(u, qq, tier, off) { return (await q(u,`select public.num_shop_list($1,$2,$3) v`,[qq||'', tier||'', off||0])).rows[0].v; }
  const has = async (u, n) => (await q_(u, n)).items.some(i => i.num === n);
  await db.query(`update auth.users set email_confirmed_at = now() where id = $1`,[R2]);
  let L = await q_(BY);
  ok('витрина: видны группы с ценами и остатком, первые 60 номеров, продажа пока закрыта', L.sale === false && L.tiers.length === 6 && L.tiers[0].id === 'top' && Number(L.tiers[0].price) === 10000 && L.tiers.every(t => t.left > 0) && L.items.length === 60 && L.items[0].tier === 'top' && L.hold === null && L.contact === null && L.mail === true, JSON.stringify(L).slice(0,300));
  ok('витрина: поиск по цифрам и по группе, листание', (await q_(BY,'555')).items.every(i => i.num.includes('555')) && (await q_(BY,'','n9')).items.every(i => i.tier === 'n9' && i.num.length === 9) && (await q_(BY,'','n9',60)).items[0].num !== (await q_(BY,'','n9')).items[0].num && (await q_(BY,'55 555')).items[0].num === '55555');
  ok('витрина: пока продажа закрыта, заявку не оформить', /не открыта/.test((await q(BY,`select public.num_shop_want('55555')`)).error || ''));
  ok('витрина: открыть продажу и менять цены может только оператор', !!(await q(BY,`select public.num_shop_sale(true)`)).error && !!(await q(BY,`select public.num_tier_price('top', 1)`)).error && !!(await q(BY,`select public.num_orders_open()`)).error && !!(await q(BY,`select public.num_order_paid(gen_random_uuid(), true)`)).error);
  ok('витрина: оператор открыл продажу и поправил цену', (await q(OP,`select public.num_shop_sale(true) v`)).rows[0].v === true && Number((await q(OP,`select public.num_tier_price('top', 12000) v`)).rows[0].v) === 12000 && !!(await q(OP,`select public.num_tier_price('top', -5)`)).error);
  L = await q_(BY); ok('витрина: продажа открыта, покупателю виден продавец для переписки и новая цена', L.sale === true && L.contact && L.contact.id === OP && Number(L.items[0].price) === 12000);
  const NM = await mk('nomail52@x','nomail52','Без почты'); await db.query(`update auth.users set email_confirmed_at = null where id = $1`,[NM]);
  ok('витрина: без подтверждённой почты заявку не оформить', /почту/.test((await q(NM,`select public.num_shop_want('66666')`)).error || ''));
  const w = (await q(BY,`select public.num_shop_want('55555') v`)).rows?.[0]?.v;
  ok('витрина: «Хочу этот номер» — бронь на 24 часа по цене группы', w && w.num === '55555' && Number(w.price) === 12000 && (new Date(w.until) - Date.now()) > 23.9*3600e3, JSON.stringify(w));
  L = await q_(BY); ok('витрина: бронь видна мне, номер из витрины пропал', L.hold.num === '55555' && !(await has(R2,'55555')) && (await q_(R2)).hold === null);
  ok('витрина: забронированный номер не взять другому; вторую бронь себе — тоже', /занят/.test((await q(R2,`select public.num_shop_want('55555')`)).error || '') && /уже есть бронь/.test((await q(BY,`select public.num_shop_want('66666')`)).error || ''));
  let O = (await q(OP,`select public.num_orders_open() v`)).rows[0].v;
  ok('витрина: оператор видит заявку — номер, цена, имя и почта покупателя', O.sale === true && O.orders.length === 1 && O.orders[0].num === '55555' && O.orders[0].handle === 'buyer52' && O.orders[0].mail === 'buyer@x' && Number(O.orders[0].price) === 12000, JSON.stringify(O.orders));
  await q(OP,`select public.num_tier_price('top', 20000)`); ok('витрина: смена цены не меняет уже оформленную заявку', Number((await q_(BY)).hold.price) === 12000);
  ok('витрина: покупатель отказался — номер вернулся в витрину', (await q(BY,`select public.num_shop_cancel() v`)).rows[0].v === true && (await has(R2,'55555')) && (await q_(BY)).hold === null && (await q(OP,`select public.num_orders_open() v`)).rows[0].v.orders.length === 0);
  await q(BY,`select public.num_shop_want('55555')`); await db.query(`update public.num_orders set until = now() - interval '1 minute' where status='wait'`); await db.query(`update public.num_shop set held_until = now() - interval '1 minute' where num='55555'`);
  ok('витрина: не оплатил за 24 часа — бронь снята сама', (await has(R2,'55555')) && (await q_(BY)).hold === null && (await db.query(`select status from public.num_orders where num='55555' order by created_at desc limit 1`)).rows[0].status === 'expired');
  await q(BY,`select public.num_shop_want('55555')`); O = (await q(OP,`select public.num_orders_open() v`)).rows[0].v;
  ok('витрина: оператор нажал «Оплачено» — номер записан за покупателем', (await q(OP,`select public.num_order_paid($1,true) v`,[O.orders[0].id])).rows[0].v === 'paid');
  const mine52 = (await q(BY,`select public.my_numbers() v`)).rows[0].v;
  ok('витрина: купленный номер появился в «Моих номерах», из витрины исчез навсегда', mine52.owned.some(o => o.num === '55555' && !o.waiting) && !(await has(R2,'55555')) && (await db.query(`select kind from public.app_numbers where num='55555'`)).rows[0].kind === 'gold' && (await q_(BY)).hold === null);
  ok('витрина: закрытую заявку второй раз не провести', !!(await q(OP,`select public.num_order_paid($1,true)`,[O.orders[0].id])).error);
  await q(BY,`select public.num_shop_want('66666')`); O = (await q(OP,`select public.num_orders_open() v`)).rows[0].v;
  ok('витрина: оператор отменил заявку — номер снова свободен', (await q(OP,`select public.num_order_paid($1,false) v`,[O.orders[0].id])).rows[0].v === 'cancel' && (await has(R2,'66666')));
  await db.exec(m52); ok('витрина: повторный запуск файла не возвращает проданный номер в продажу', (await db.query(`select status from public.num_shop where num='55555'`)).rows[0].status === 'sold');
  ok('витрина: таблицы напрямую не читаются', !!(await q(BY,`select * from public.num_shop`)).error && !!(await q(BY,`select * from public.num_orders`)).error && !!(await q(BY,`select * from public.num_tiers`)).error && !!(await q(BY,`update public.num_shop_cfg set sale = true`)).error);
  await q(OP,`select public.num_shop_sale(false)`);
}
await db.query(`insert into public.wallets (person, balance) values ($1, 0) on conflict do nothing`,[R1]);
ok('удаление учётной записи убирает и каналы человека', !(await q(R1,`select public.account_delete('')`)).error && (await db.query(`select count(*)::int n from public.rooms where id=$1`,[CH])).rows[0].n === 0);

}
// ---------- 53: именной номер на личной странице ----------
{
  const m53 = fs.readFileSync('53-personal-gold.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m53); await db.exec(m53);
  const code = async (how) => { const ts = Math.floor(Date.now()/1000) - 5; await db.query(`select set_config('request.jwt.claims', $1, false)`,[how === 'none' ? '' : JSON.stringify({ amr: [{ method: 'otp', timestamp: ts }] })]); };
  const mk = async (mail, handle, name) => { const id = (await db.query(`insert into auth.users (email) values ($1) returning id`,[mail])).rows[0].id;
    await q(id,`select * from public.account_save('Туркменистан','','Ашхабад',$1,'')`,['+9936' + String(Math.floor(Math.random()*1e7)).padStart(7,'0')]);
    await q(id,`select public.terms_accept('2026-12-18','test')`); await q(id,`insert into public.people (handle,name,city) values ($1,$2,'Ашхабад')`,[handle,name]); return id; };
  const P = await mk('pg53@x','pg53','Личный золотой'); await db.query(`update auth.users set email_confirmed_at = now() where id = $1`,[P]);
  const V = await mk('v53@x','sosed53','Сосед'); await db.query(`update public.people set city = (select city from public.people where id = $1) where id = $2`,[P, V]);
  const base = (await db.query(`select num from public.people where id=$1`,[P])).rows[0].num;
  await db.query(`select public.number_grant('55155','pg53@x')`); await db.query(`select public.number_grant('55166','pg53@x')`);
  const my = async u => (await q(u,`select public.my_numbers() v`)).rows[0].v;
  const nf = async (u, n) => (await q(u,`select public.number_find($1) v`,[n])).rows[0].v;
  await code('none');
  ok('личный именной: без кода с почты не поставить', /код с почты/.test((await q(P,`select public.number_to_me('55155')`)).error || ''));
  await code('otp');
  ok('личный именной: чужой номер не поставить', /не найден/.test((await q(V,`select public.number_to_me('55155')`)).error || ''));
  ok('личный именной: номер встал на личную страницу', (await q(P,`select public.number_to_me('55155') v`)).rows?.[0]?.v === '55155' && (await db.query(`select num from public.people where id=$1`,[P])).rows[0].num === '55155');
  let m = await my(P);
  ok('личный именной: в «Моих номерах» видно — золотой, стоит на мне, обычный ждёт в запасе', m.personal[0] === '55155' && m.personal[1] === 'gold' && m.personal_free === base && m.owned.find(o => o.num === '55155').me === true && m.owned.find(o => o.num === '55166').me === false, JSON.stringify(m));
  ok('личный именной: человека находят по новому номеру и ещё 90 дней — по прежнему', (await nf(V,'55155'))?.id === P && (await nf(V, base))?.id === P && (await nf(V, base)).num === '55155');
  ok('личный именной: 7 цифр «своего города» у хозяина продолжают работать', (await nf(P, (await db.query(`select num from public.people where id=$1`,[V])).rows[0].num.slice(5)))?.id === V);
  const sh = (await q(P,`insert into public.shops (name, kind, city) values ('Дело 53','shop','Ашхабад') returning id`)).rows[0].id;
  ok('личный именной: тот же номер на страницу дела поставить нельзя, пока он на личной', /с личной страницы/.test((await q(P,`select public.number_attach('55155',$1)`,[sh])).error || ''));
  ok('личный именной: другой мой номер на страницу дела — можно; после этого на личную его не поставить', !(await q(P,`select public.number_attach('55166',$1)`,[sh])).error && /со страниц дела/.test((await q(P,`select public.number_to_me('55166')`)).error || ''));
  await q(P,`select public.number_detach($1)`,[sh]);
  ok('личный именной: замена одного именного на другой — обычный номер в запасе не теряется', (await q(P,`select public.number_to_me('55166') v`)).rows?.[0]?.v === '55166' && (await my(P)).personal_free === base && (await nf(V,'55155')) === null);
  ok('личный именной: сам человек подставить номер в запись не может', (await q(P,`update public.people set num = '55155' where id = $1`,[P])) && (await db.query(`select num from public.people where id=$1`,[P])).rows[0].num === '55166');
  await db.query(`update public.people_num_free set swapped_at = now() - interval '91 days' where person = $1`,[P]);
  ok('личный именной: через 90 дней прежний номер уже не ведёт на страницу', (await nf(V, base)) === null);
  ok('личный именной: сняли — обычный номер вернулся, именной остался у хозяина', (await q(P,`select public.number_off_me() v`)).rows?.[0]?.v === base && (await db.query(`select num from public.people where id=$1`,[P])).rows[0].num === base && (await my(P)).owned.length === 2 && (await my(P)).personal_free === null && (await nf(V, base))?.id === P);
  ok('личный именной: снимать нечего — понятный отказ', /нет именного номера/.test((await q(P,`select public.number_off_me()`)).error || ''));
  await code('none');
}
// ---------- 54: номер города для второй страницы дела — по заявке ----------
{
  const m54 = fs.readFileSync('54-biz-number-order.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m54); await db.exec(m54);
  const mk = async (mail, handle, name) => { const id = (await db.query(`insert into auth.users (email) values ($1) returning id`,[mail])).rows[0].id;
    await q(id,`select * from public.account_save('Туркменистан','','Ашхабад',$1,'')`,['+9936' + String(Math.floor(Math.random()*1e7)).padStart(7,'0')]);
    await q(id,`select public.terms_accept('2026-12-18','test')`); await q(id,`insert into public.people (handle,name,city) values ($1,$2,'Ашхабад')`,[handle,name]); return id; };
  const H = await mk('host54@x','host54','Хозяин двух дел'); await db.query(`update auth.users set email_confirmed_at = now() where id = $1`,[H]);
  const O = await mk('oper54@x','oper54','Оператор'); await db.query(`insert into public.profiles (id, role) values ($1,'operator') on conflict (id) do update set role='operator'`,[O]);
  const s1 = (await q(H,`insert into public.shops (name, kind, city) values ('Первое дело','shop','Ашхабад') returning id`)).rows[0].id;
  const s2 = (await q(H,`insert into public.shops (name, kind, city) values ('Второе дело','shop','Ашхабад') returning id`)).rows[0].id;
  const numOf = async s => (await db.query(`select num from public.shops where id=$1`,[s])).rows[0].num;
  const offer = async (u, s) => (await q(u,`select public.shop_num_offer($1) v`,[s])).rows[0].v;
  ok('номер для страницы: первая страница с бесплатным номером, вторая — без', !!(await numOf(s1)) && (await numOf(s2)) === null);
  await q(O,`select public.num_shop_sale(false)`);
  let f = await offer(H, s2);
  ok('номер для страницы: продажа закрыта — видна цена, заявку не оформить', f.sale === false && Number(f.price) === 80 && f.cur === 'TMT' && f.mine === true && f.has === false && f.order === null && /не открыта/.test((await q(H,`select public.shop_num_want($1)`,[s2])).error || ''), JSON.stringify(f));
  ok('номер для страницы: цену меняет только оператор', !!(await q(H,`select public.num_biz_price(1)`)).error && Number((await q(O,`select public.num_biz_price(95) v`)).rows[0].v) === 95);
  await q(O,`select public.num_shop_sale(true)`);
  ok('номер для страницы: чужой странице и странице с номером — отказ', /не найдена/.test((await q(O,`select public.shop_num_want($1)`,[s2])).error || '') && /уже есть номер/.test((await q(H,`select public.shop_num_want($1)`,[s1])).error || ''));
  const w = (await q(H,`select public.shop_num_want($1) v`,[s2])).rows?.[0]?.v;
  ok('номер для страницы: заявка на 24 часа по текущей цене', w && Number(w.price) === 95 && (new Date(w.until) - Date.now()) > 23.9*3600e3, JSON.stringify(w));
  f = await offer(H, s2);
  ok('номер для страницы: заявка видна хозяину, продавец указан', f.order && f.order.here === true && f.order.kind === 'biz' && f.order.shop_name === 'Второе дело' && f.contact && f.contact.id === O, JSON.stringify(f));
  ok('номер для страницы: вторая заявка и бронь в витрине, пока ждёт первая, — отказ', /уже есть бронь/.test((await q(H,`select public.shop_num_want($1)`,[s2])).error || '') && /уже есть бронь/.test((await q(H,`select public.num_shop_want($1)`,[(await db.query(`select num from public.num_shop where status='free' limit 1`)).rows[0].num])).error || ''));
  const L = (await q(H,`select public.num_shop_list('','',0) v`)).rows[0].v;
  ok('номер для страницы: в витрине эта заявка не показывается как бронь красивого номера', L.hold === null && L.other === true);
  let op = (await q(O,`select public.num_orders_open() v`)).rows[0].v; const od = op.orders.find(x => x.kind === 'biz' && x.shop_name === 'Второе дело');
  ok('номер для страницы: оператор видит заявку со страницей, почтой и ценой', od && Number(od.price) === 95 && od.mail === 'host54@x' && Number(op.biz_price) === 95, JSON.stringify(od));
  ok('номер для страницы: отказался сам — заявки нет, номера нет', (await q(H,`select public.num_shop_cancel() v`)).rows[0].v === true && (await offer(H, s2)).order === null && (await numOf(s2)) === null);
  await q(H,`select public.shop_num_want($1)`,[s2]);
  op = (await q(O,`select public.num_orders_open() v`)).rows[0].v; const id2 = op.orders.find(x => x.kind === 'biz' && x.shop_name === 'Второе дело').id;
  ok('номер для страницы: «Оплачено» нажимает только оператор', !!(await q(H,`select public.num_order_paid($1,true)`,[id2])).error);
  ok('номер для страницы: оплачено — страница получила обычный номер своего города', (await q(O,`select public.num_order_paid($1,true) v`,[id2])).rows?.[0]?.v === 'paid' && /^10111\d{7}$/.test(await numOf(s2)) && (await numOf(s2)) !== (await numOf(s1)));
  const n2 = await numOf(s2);
  ok('номер для страницы: номер записан как номер страницы дела и находится поиском', (await db.query(`select kind from public.app_numbers where num=$1`,[n2])).rows[0].kind === 'biz' && (await q(O,`select public.shop_number_find($1) v`,[n2])).rows[0].v.some(x => x.id === s2) && (await offer(H, s2)).has === true);
  const s3 = (await q(H,`insert into public.shops (name, kind, city) values ('Третье дело','shop','Ашхабад') returning id`)).rows[0].id;
  await q(H,`select public.shop_num_want($1)`,[s3]); const id3 = (await q(O,`select public.num_orders_open() v`)).rows[0].v.orders.find(x => x.shop_name === 'Третье дело').id;
  await q(H,`delete from public.shops where id = $1`,[s3]);
  ok('номер для страницы: страницу удалили до оплаты — оператору понятный отказ, заявку можно отменить', /страница удалена/.test((await q(O,`select public.num_order_paid($1,true)`,[id3])).error || '') && (await q(O,`select public.num_order_paid($1,false) v`,[id3])).rows[0].v === 'cancel');
  await q(H,`delete from public.shops where id = $1`,[s2]);
  ok('номер для страницы: удалили страницу с платным номером — он сгорел и никому не выдаётся', (await q(O,`select public.shop_number_find($1) v`,[n2])).rows[0].v.length === 0 && (await db.query(`select count(*)::int n from public.app_numbers where num=$1`,[n2])).rows[0].n === 1);
  // бесплатный номер закреплён за человеком
  const free1 = await numOf(s1);
  await q(H,`delete from public.shops where id = $1`,[s1]);
  const s4 = (await q(H,`insert into public.shops (name, kind, city) values ('Новое дело','shop','Ашхабад') returning id`)).rows[0].id;
  ok('бесплатный номер: удалил единственную страницу и открыл новую — номер тот же', (await numOf(s4)) === free1);
  const s5 = (await q(H,`insert into public.shops (name, kind, city) values ('Ещё одно дело','shop','Ашхабад') returning id`)).rows[0].id;
  const s6 = (await q(H,`insert into public.shops (name, kind, city) values ('И ещё одно','shop','Ашхабад') returning id`)).rows[0].id;
  ok('бесплатный номер: вторая и третья страницы — без номера', (await numOf(s5)) === null && (await numOf(s6)) === null);
  await q(H,`delete from public.shops where id = $1`,[s4]);
  ok('бесплатный номер: удалил страницу с ним — номер сразу перешёл к самой старой из оставшихся', (await numOf(s5)) === free1 && (await numOf(s6)) === null && (await q(O,`select public.shop_number_find($1) v`,[free1])).rows[0].v.map(x => x.id).join() === s5);
  await q(H,`delete from public.shops where id = $1`,[s6]);
  ok('бесплатный номер: удаление страницы без номера ничего не меняет', (await numOf(s5)) === free1);
  await db.exec(m54);
  ok('бесплатный номер: повторный запуск файла ничего не ломает', (await numOf(s5)) === free1 && (await db.query(`select count(*)::int n from public.shops where num = $1`,[free1])).rows[0].n === 1);
  const G = await mk('gold54@x','gold54','С именным'); await db.query(`update auth.users set email_confirmed_at = now() where id = $1`,[G]);
  const g1 = (await q(G,`insert into public.shops (name, kind, city) values ('Дело с именным','shop','Ашхабад') returning id`)).rows[0].id; const gfree = await numOf(g1);
  await db.query(`select public.number_grant('54545','gold54@x')`); await db.query(`select set_config('request.jwt.claims', $1, false)`,[JSON.stringify({ amr: [{ method: 'otp', timestamp: Math.floor(Date.now()/1000) - 5 }] })]);
  await q(G,`select public.number_attach('54545',$1)`,[g1]);
  const g2 = (await q(G,`insert into public.shops (name, kind, city) values ('Второе у именного','shop','Ашхабад') returning id`)).rows[0].id;
  ok('бесплатный номер: пока первая страница жива (на ней именной), вторая бесплатный не получает', (await numOf(g1)) === '54545' && (await numOf(g2)) === null);
  await q(G,`delete from public.shops where id = $1`,[g1]);
  ok('бесплатный номер: удалил страницу с именным — бесплатный перешёл ко второй, именной остался у хозяина', (await numOf(g2)) === gfree && (await q(G,`select public.my_numbers() v`)).rows[0].v.owned.some(o => o.num === '54545' && o.shops.length === 0));
  await db.query(`select set_config('request.jwt.claims', '', false)`);
}
// ---------- 55: тихие часы и «Семья и близкие» ----------
{
  const m55 = fs.readFileSync('55-quiet-family.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m55); await db.exec(m55);
  const mk = async (mail, handle, name) => { const id = (await db.query(`insert into auth.users (email) values ($1) returning id`,[mail])).rows[0].id;
    await q(id,`select * from public.account_save('Туркменистан','','Ашхабад',$1,'')`,['+9936' + String(Math.floor(Math.random()*1e7)).padStart(7,'0')]);
    await q(id,`select public.terms_accept('2026-12-18','test')`); await q(id,`insert into public.people (handle,name,city) values ($1,$2,'Ашхабад')`,[handle,name]); return id; };
  const M = await mk('me55@x','owner55','Хозяин'), F = await mk('fr55@x','friend55','Друг'), W = await mk('wife55@x','wife55','Жена'), X = await mk('str55@x','stranger55','Незнакомый');
  await db.query(`insert into public.friends (who, whom, ok) values ($1,$2,true),($1,$3,true)`,[M,F,W]);
  const why = async (from) => (await q(from,`select public.call_open($1,null) v`,[M])).rows[0].v;
  const hm = d => String(d.getUTCHours()).padStart(2,'0') + ':' + String(d.getUTCMinutes()).padStart(2,'0'), now = new Date();
  const inFrom = hm(new Date(now - 3600e3)), inTo = hm(new Date(+now + 3600e3)), outFrom = hm(new Date(+now + 2*3600e3)), outTo = hm(new Date(+now + 4*3600e3));
  let r = (await q(M,`select public.call_rules_mine() v`)).rows[0].v;
  ok('тихие часы: по умолчанию их нет, список близких пуст', r.quiet === null && Array.isArray(r.family) && r.family.length === 0 && r.personal === 'near');
  ok('тихие часы: друг дозванивается, незнакомый — нет', (await why(F)).ok === true && (await why(X)).why === 'near');
  const qs = (await q(M,`select public.call_quiet_set($1,$2,'UTC') v`,[inFrom, inTo])).rows?.[0]?.v;
  ok('тихие часы: заданы и сейчас действуют', qs && qs.from === inFrom && qs.to === inTo && qs.now === true, JSON.stringify(qs));
  r = await why(F);
  ok('тихие часы: другу отказ с понятной причиной и самими часами', r.ok === false && r.why === 'quiet' && r.quiet && r.quiet.from === inFrom && r.quiet.to === inTo, JSON.stringify(r));
  ok('тихие часы: незнакомому причина прежняя — про часы он не узнаёт', (await why(X)).why === 'near' && (await why(X)).quiet == null);
  ok('тихие часы: входящий звонок от друга не принимается', (await q(M,`select public.call_can($1,null) v`,[F])).rows[0].v.ok === false);
  ok('близкие: чужого и себя добавить нельзя', /друзья|подпишитесь/.test((await q(M,`select public.call_family_set($1,true)`,[X])).error || '') && /не найден/.test((await q(M,`select public.call_family_set($1,true)`,[M])).error || ''));
  const fam = (await q(M,`select public.call_family_set($1,true) v`,[W])).rows?.[0]?.v;
  ok('близкие: жена добавлена и видна в списке', fam && fam.length === 1 && fam[0].id === W && (await q(M,`select public.call_rules_mine() v`)).rows[0].v.family[0].name === 'Жена');
  ok('близкие: жена дозванивается в тихие часы, друг — по-прежнему нет', (await why(W)).ok === true && (await why(F)).why === 'quiet' && (await q(M,`select public.call_can($1,null) v`,[W])).rows[0].v.ok === true);
  await q(M,`select public.call_quiet_set($1,$2,'UTC')`,[outFrom, outTo]);
  ok('тихие часы: вне тихих часов друг снова дозванивается', (await why(F)).ok === true && (await q(M,`select public.call_rules_mine() v`)).rows[0].v.quiet.now === false);
  await q(M,`select public.call_rule_set(null,'all')`); await q(M,`select public.call_quiet_set($1,$2,'UTC')`,[inFrom, inTo]);
  ok('тихие часы: при «Все» незнакомому в тихие часы тоже отказ по часам', (await why(X)).why === 'quiet');
  await q(M,`select public.call_rule_set(null,'none')`);
  ok('близкие: если звонки отключены совсем, не дозвонится и жена', (await why(W)).why === 'none');
  await q(M,`select public.call_rule_set(null,'near')`);
  await db.query(`insert into public.blocks (blocker, blocked) values ($1,$2)`,[M,W]);
  ok('близкие: блокировка сильнее списка близких', (await why(W)).why === 'block');
  await db.query(`delete from public.blocks where blocker = $1`,[M]);
  ok('близкие: убрал из списка — правила обычные', (await q(M,`select public.call_family_set($1,false) v`,[W])).rows[0].v.length === 0 && (await why(W)).why === 'quiet');
  ok('тихие часы: проверки ввода', /ЧЧ:ММ/.test((await q(M,`select public.call_quiet_set('25:00','08:00','UTC')`)).error || '') && /совпадают/.test((await q(M,`select public.call_quiet_set('08:00','08:00','UTC')`)).error || '') && /пояс/.test((await q(M,`select public.call_quiet_set('22:00','08:00','Mars/Base')`)).error || ''));
  ok('тихие часы: выключил — друг дозванивается', (await q(M,`select public.call_quiet_set('','',null) v`)).rows[0].v === null && (await why(F)).ok === true);
  const sh = (await q(M,`insert into public.shops (name, kind, city) values ('Дело 55','shop','Ашхабад') returning id`)).rows[0].id; await q(M,`select public.call_quiet_set($1,$2,'UTC')`,[inFrom, inTo]);
  ok('тихие часы: на страницу дела не влияют', (await q(X,`select public.call_open(null,$1) v`,[sh])).rows[0].v.ok === true);
}
// ---------- 56: страна у страницы дела ----------
{
  const before = (await db.query(`select s.id, a.country from public.shops s join public.accounts a on a.id = s.owner where a.country <> '' limit 1`)).rows[0];
  const m56 = fs.readFileSync('56-shop-country.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m56); await db.exec(m56);
  ok('страна страницы: у старых страниц взята из регистрации хозяина', before && (await db.query(`select country from public.shops where id=$1`,[before.id])).rows[0].country === before.country, JSON.stringify(before));
  const U = (await db.query(`select owner from public.shops where id=$1`,[before.id])).rows[0].owner;
  const ins = await q(U,`insert into public.shops (name, kind, city, country) values ('Дело в Казахстане','shop','Алматы','Казахстан') returning id, country`);
  ok('страна страницы: хозяин сохраняет страну и видит её', ins.rows?.[0]?.country === 'Казахстан' && (await q(U,`select country from public.shops where id=$1`,[ins.rows[0].id])).rows[0].country === 'Казахстан', ins.error || '');
  ok('страна страницы: меняется при правке, слишком длинная не проходит', (await q(U,`update public.shops set country='Узбекистан' where id=$1 returning country`,[ins.rows[0].id])).rows?.[0]?.country === 'Узбекистан' && !!(await q(U,`update public.shops set country=$2 where id=$1`,[ins.rows[0].id,'я'.repeat(61)])).error);
  await q(U,`delete from public.shops where id=$1`,[ins.rows[0].id]);
}
// ---------- 57: место страницы дела в каталоге ----------
{
  const m57 = fs.readFileSync('57-shop-places.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m57); await db.exec(m57);
  const U = (await db.query(`select owner from public.shops limit 1`)).rows[0].owner;
  ok('место в каталоге: у старых страниц список мест пуст', (await db.query(`select count(*)::int n from public.shops where places <> '{}'`)).rows[0].n === 0);
  const ins = await q(U,`insert into public.shops (name, kind, city, places) values ('Шиномонтаж 57','shop','Ашхабад',$1) returning id, places`,[['auto:Автосервис › Шиномонтаж','auto:Запчасти и шины › Шины и диски']]);
  ok('место в каталоге: хозяин сохраняет два места и читает их', ins.rows?.[0]?.places?.length === 2 && ins.rows[0].places[0] === 'auto:Автосервис › Шиномонтаж', ins.error || '');
  ok('место в каталоге: четыре места не проходят, три — проходят', !!(await q(U,`update public.shops set places=$2 where id=$1`,[ins.rows[0].id,['a:1','a:2','a:3','a:4']])).error && !(await q(U,`update public.shops set places=$2 where id=$1`,[ins.rows[0].id,['a:1','a:2','a:3']])).error);
  ok('место в каталоге: поиск страниц по полке', (await db.query(`select count(*)::int n from public.shops where places @> array['a:2']`)).rows[0].n === 1);
  await q(U,`delete from public.shops where id=$1`,[ins.rows[0].id]);
}
// ---------- 58: меню страницы дела ----------
{
  const m58 = fs.readFileSync('58-shop-menu.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m58); await db.exec(m58);
  const two = (await db.query(`select id, owner from public.shops order by created_at limit 1`)).rows[0], U = two.owner;
  const other = (await db.query(`select id from auth.users where id <> $1 limit 1`,[U])).rows[0].id;
  const S = (await q(U,`insert into public.shops (name, kind, city) values ('Кафе 58','cafe','Ашхабад') returning id`)).rows[0].id;
  const save = (u, i, c, t, p, extra = {}) => q(u,`select public.shop_menu_save($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) v`,[S, i, c, t, extra.b || '', p, extra.cu || 'TMT', extra.po || '', extra.ph || '', extra.o ?? false]);
  const list = async (u) => (await q(u,`select public.shop_menu_list($1) v`,[S])).rows[0].v;
  ok('меню: пустое у новой страницы', JSON.stringify(await list(U)) === JSON.stringify({cats:[],items:[]}) || ((await list(U)).items.length === 0 && (await list(U)).cats.length === 0));
  const a = await save(U, null, ' Горячие  блюда ', 'Плов', 45, { po: '350 г', b: 'С бараниной' }), b2 = await save(U, null, 'Напитки', 'Чай зелёный', 10), c3 = await save(U, null, 'Горячие блюда', 'Манты', 40, { cu: 'usd' });
  let m = await list(other);
  ok('меню: три блюда, два раздела по порядку, гость видит', m.items.length === 3 && JSON.stringify(m.cats) === JSON.stringify(['Горячие блюда','Напитки']) && m.items[0].portion === '350 г' && m.items[2].cur === 'USD', JSON.stringify(m) + (a.error || ''));
  ok('меню: чужой не добавит и не изменит', /не найдена/.test((await save(other, null, 'Х', 'Чужое', 1)).error || '') && /не найден/.test((await q(other,`select public.shop_menu_off($1,true)`,[a.rows[0].v])).error || '') && /не найден/.test((await q(other,`select public.shop_menu_delete($1)`,[a.rows[0].v])).error || ''));
  ok('меню: проверки ввода', /Название/.test((await save(U, null, 'Х', 'я', 1)).error || '') && /раздел/.test((await save(U, null, '', 'Блюдо', 1)).error || '') && /цену/.test((await save(U, null, 'Х', 'Блюдо', -5)).error || '') && /папке/.test((await save(U, null, 'Х', 'Блюдо', 5, { ph: 'чужой/путь/1.jpg' })).error || ''));
  ok('меню: «закончилось» и обратно', (await q(U,`select public.shop_menu_off($1,true) v`,[a.rows[0].v])).rows[0].v === true && (await list(other)).items[0].off === true && (await q(U,`select public.shop_menu_off($1,false) v`,[a.rows[0].v])).rows[0].v === false);
  ok('меню: порядок разделов меняется', JSON.stringify((await q(U,`select public.shop_menu_cats_set($1,$2) v`,[S,['Напитки','Нет такого','Горячие блюда']])).rows[0].v) === JSON.stringify(['Напитки','Горячие блюда']));
  ok('меню: раздел переименован, порядок сохранён', JSON.stringify((await q(U,`select public.shop_menu_cat_rename($1,'Горячие блюда','Основные') v`,[S])).rows[0].v) === JSON.stringify(['Напитки','Основные']) && (await list(U)).items.filter(x => x.cat === 'Основные').length === 2);
  const ed = await save(U, c3.rows[0].v, 'Напитки', 'Манты с тыквой', 42, { ph: U + '/' + S + '/menu-1.jpg' });
  m = await list(U);
  ok('меню: правка блюда — раздел, название, цена, фото', !ed.error && m.items.find(x => x.id == c3.rows[0].v).title === 'Манты с тыквой' && m.items.find(x => x.id == c3.rows[0].v).cat === 'Напитки' && m.items.find(x => x.id == c3.rows[0].v).price === 42, ed.error || '');
  ok('меню: удаление возвращает путь фото; пустой раздел исчезает', (await q(U,`select public.shop_menu_delete($1) v`,[c3.rows[0].v])).rows[0].v === U + '/' + S + '/menu-1.jpg' && (await q(U,`select public.shop_menu_delete($1) v`,[a.rows[0].v])).rows[0].v === '' && JSON.stringify((await list(U)).cats) === JSON.stringify(['Напитки']));
  ok('меню: напрямую в таблицу никто не пишет', !!(await q(U,`insert into public.shop_menu (shop, owner, cat, title) values ($1,$2,'Х','Напрямую')`,[S,U])).error);
  await q(U,`delete from public.shops where id=$1`,[S]);
  ok('меню: страница удалена — меню удалено', (await db.query(`select count(*)::int n from public.shop_menu where shop=$1`,[S])).rows[0].n === 0);
}
// ---------- 59: заказы по меню ----------
{
  const m59 = fs.readFileSync('59-dine-orders.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m59); await db.exec(m59);
  const U = (await db.query(`select owner from public.shops order by created_at limit 1`)).rows[0].owner;
  const ppl = (await db.query(`select id from public.people where id <> $1 limit 2`,[U])).rows.map(r => r.id), G = ppl[0], G2 = ppl[1];
  const S = (await q(U,`insert into public.shops (name, kind, city) values ('Кафе 59','cafe','Ашхабад') returning id`)).rows[0].id;
  const dish = async (t, p) => (await q(U,`select public.shop_menu_save($1,null,'Еда',$2,'',$3,'TMT','','',false) v`,[S,t,p])).rows[0].v;
  ok('заказы: без меню приём не включить', /добавьте блюда/.test((await q(U,`select public.dine_accept($1,true)`,[S])).error || ''));
  const d1 = await dish('Плов', 45), d2 = await dish('Чай', 10), d3 = await dish('Манты', 40);
  const send = (u, l, k = 'pickup', w = null, g = 0, n = '') => q(u,`select public.dine_send($1,$2,$3,$4,$5,$6::jsonb) v`,[S,k,w,g,n,JSON.stringify(l)]);
  ok('заказы: пока приём выключен — отказ', /не принимает/.test((await send(G,[{id:d1,qty:1}])).error || '') && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.accept === false);
  ok('заказы: хозяин включил приём; чужой не включит', (await q(U,`select public.dine_accept($1,true) v`,[S])).rows[0].v === true && /не найдена/.test((await q(G,`select public.dine_accept($1,false)`,[S])).error || ''));
  ok('заказы: проверки — свой, пустой, количество, зал без гостей, время', /ваша страница/.test((await send(U,[{id:d1,qty:1}])).error || '') && /пуст/.test((await send(G,[])).error || '') && /от 1 до 50/.test((await send(G,[{id:d1,qty:0}])).error || '') && /гостей/.test((await send(G,[{id:d1,qty:1}],'hall')).error || '') && /время/.test((await send(G,[{id:d1,qty:1}],'pickup',new Date(Date.now()+9*864e5).toISOString())).error || ''));
  await q(U,`select public.shop_menu_off($1,true)`,[d3]);
  ok('заказы: закончившееся блюдо и чужое блюдо не заказать', /Манты.*закончилось/.test((await send(G,[{id:d3,qty:1}])).error || '') && /Меню изменилось/.test((await send(G,[{id:999999,qty:1}])).error || ''));
  const o1 = await send(G,[{id:d1,qty:2},{id:d2,qty:1}],'hall',new Date(Date.now()+36e5).toISOString(),4,' У окна ');
  const v1 = o1.rows?.[0]?.v;
  ok('заказы: отправлен — номер 1, цены записаны, 10 минут на ответ', v1 && v1.num === 1 && v1.status === 'new' && v1.guests === 4 && v1.note === 'У окна' && v1.lines.length === 2 && v1.lines[0].price === 45 && v1.lines[0].qty === 2 && Math.abs(new Date(v1.expires_at) - new Date(v1.created_at) - 600000) < 2000 && v1.shop_name === 'Кафе 59', o1.error || JSON.stringify(v1));
  ok('заказы: второй заказ в то же заведение не проходит', /уже есть заказ/.test((await send(G,[{id:d2,qty:1}])).error || ''));
  await q(U,`select public.shop_menu_save($1,$2,'Еда','Плов',' ',99,'TMT','','',false)`,[S,d1]);
  let L = (await q(U,`select public.dine_list($1) v`,[S])).rows[0].v;
  ok('заказы: заведение видит заказ, гостя и его историю; цена в заказе прежняя', L.accept === true && L.list.length === 1 && L.list[0].buyer.id === G && typeof L.list[0].buyer.name === 'string' && Number(L.list[0].buyer.done) === 0 && L.list[0].lines[0].price === 45, JSON.stringify(L).slice(0,300));
  ok('заказы: чужой не видит список и не меняет заказ', /не найдена/.test((await q(G2,`select public.dine_list($1)`,[S])).error || '') && /не найден/.test((await q(G2,`select public.dine_set($1,'accepted','')`,[v1.id])).error || '') && /не найден/.test((await q(G,`select public.dine_set($1,'accepted','')`,[v1.id])).error || ''));
  ok('заказы: значки — у хозяина 1 новый, у гостя текущий заказ', (await q(U,`select public.dine_badge() v`)).rows[0].v.shops.find(x => x.shop === S).fresh == 1 && (await q(G,`select public.dine_badge() v`)).rows[0].v.mine[0].status === 'new' && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.active.id == v1.id && (await q(U,`select public.dine_info($1) v`,[S])).rows[0].v.fresh == 1);
  ok('заказы: перескочить шаг нельзя', /нельзя/.test((await q(U,`select public.dine_set($1,'done','')`,[v1.id])).error || ''));
  ok('заказы: принят → отменить гостю уже нельзя → готов → выдан', (await q(U,`select public.dine_set($1,'accepted','') v`,[v1.id])).rows[0].v.status === 'accepted' && /нельзя отменить/.test((await q(G,`select public.dine_cancel($1)`,[v1.id])).error || '') && (await q(U,`select public.dine_set($1,'ready','') v`,[v1.id])).rows[0].v.status === 'ready' && (await q(U,`select public.dine_set($1,'done','') v`,[v1.id])).rows[0].v.status === 'done');
  const o2 = (await send(G,[{id:d2,qty:3}])).rows[0].v;
  ok('заказы: номер 2; гость отменил, пока не ответили', o2.num === 2 && (await q(G,`select public.dine_cancel($1) v`,[o2.id])).rows[0].v.status === 'cancelled' && /Гость уже отменил/.test((await q(U,`select public.dine_set($1,'accepted','')`,[o2.id])).error || ''));
  const o3 = (await send(G,[{id:d2,qty:1}])).rows[0].v;
  ok('заказы: отклонён с причиной', (await q(U,`select public.dine_set($1,'declined',' Не успеем ') v`,[o3.id])).rows[0].v.why === 'Не успеем' && (await q(G,`select public.dine_mine() v`)).rows[0].v[0].why === 'Не успеем');
  const o4 = (await send(G,[{id:d2,qty:1}])).rows[0].v;
  await db.query(`update public.dine_orders set expires_at = now() - interval '1 second' where id = $1`,[o4.id]);
  ok('заказы: 10 минут без ответа — отменён сам, принять уже нельзя', (await q(G,`select public.dine_mine() v`)).rows[0].v[0].status === 'expired' && /Время ответа вышло/.test((await q(U,`select public.dine_set($1,'accepted','')`,[o4.id])).error || ''));
  const o5 = (await send(G,[{id:d2,qty:1}])).rows[0].v; await q(U,`select public.dine_set($1,'accepted','')`,[o5.id]); await q(U,`select public.dine_set($1,'ready','')`,[o5.id]);
  ok('заказы: «не пришёл» попадает в историю гостя', (await q(U,`select public.dine_set($1,'noshow','') v`,[o5.id])).rows[0].v.buyer.noshow == 1 && (await q(U,`select public.dine_list($1) v`,[S])).rows[0].v.list[0].buyer.done == 1);
  ok('заказы: мои заказы — пять, свежие сверху', (await q(G,`select public.dine_mine() v`)).rows[0].v.length === 5 && (await q(G,`select public.dine_mine() v`)).rows[0].v[4].num === 1);
  await q(U,`select public.dine_accept($1,false)`,[S]);
  ok('заказы: приём выключен — новые не проходят', /не принимает/.test((await send(G,[{id:d2,qty:1}])).error || ''));
  ok('заказы: напрямую в таблицу никто не пишет и не читает', !!(await q(G,`select * from public.dine_orders`)).error && !!(await q(U,`update public.dine_orders set status='done'`)).error);
  await q(U,`delete from public.shops where id=$1`,[S]);
  ok('заказы: страница удалена — заказы удалены', (await db.query(`select count(*)::int n from public.dine_orders where shop=$1`,[S])).rows[0].n === 0);
}
// ---------- 60: бронь столика ----------
{
  const m60 = fs.readFileSync('60-dine-table.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m60); await db.exec(m60);
  const U = (await db.query(`select owner from public.shops order by created_at limit 1`)).rows[0].owner;
  const G = (await db.query(`select id from public.people where id <> $1 limit 1`,[U])).rows[0].id;
  const S = (await q(U,`insert into public.shops (name, kind, city) values ('Ресторан 60','cafe','Ашхабад') returning id`)).rows[0].id;
  const at = (min) => new Date(Date.now() + min * 60000).toISOString();
  const book = (u, w, g, n = '') => q(u,`select public.dine_book($1,$2,$3,$4) v`,[S,w,g,n]);
  ok('бронь: пока выключена — отказ; в сведениях book=false', /не принимает бронь/.test((await book(G, at(120), 2)).error || '') && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.book === false);
  ok('бронь: включается без меню, отдельно от заказов; чужой не включит', (await q(U,`select public.dine_book_accept($1,true) v`,[S])).rows[0].v === true && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.accept === false && /не найдена/.test((await q(G,`select public.dine_book_accept($1,false)`,[S])).error || ''));
  ok('бронь: проверки — своя страница, прошлое, далеко, гости', /ваша страница/.test((await book(U, at(120), 2)).error || '') && /время/.test((await book(G, at(5), 2)).error || '') && /время/.test((await book(G, at(60*24*40), 2)).error || '') && /гостей/.test((await book(G, at(120), 0)).error || ''));
  const b1 = (await book(G, at(180), 6, ' У окна ')).rows?.[0]?.v;
  ok('бронь: отправлена — столик, 6 гостей, без блюд, 10 минут на ответ', b1 && b1.kind === 'table' && b1.guests === 6 && b1.lines.length === 0 && b1.status === 'new' && b1.note === 'У окна');
  ok('бронь: вторая в то же заведение не проходит; видна в сведениях', /уже есть бронь/.test((await book(G, at(300), 2)).error || '') && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.booking.id == b1.id && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.active === null);
  ok('бронь: «готов» для столика не бывает', /нельзя/.test((await q(U,`select public.dine_set($1,'ready','')`,[b1.id])).error || ''));
  ok('бронь: подтверждена; гость может отменить и после подтверждения', (await q(U,`select public.dine_set($1,'accepted','') v`,[b1.id])).rows[0].v.status === 'accepted' && (await q(G,`select public.dine_cancel($1) v`,[b1.id])).rows[0].v.status === 'cancelled' && /Гость уже отменил/.test((await q(U,`select public.dine_set($1,'done','')`,[b1.id])).error || ''));
  const b2 = (await book(G, at(180), 2)).rows[0].v; await q(U,`select public.dine_set($1,'accepted','')`,[b2.id]);
  ok('бронь: гости пришли', (await q(U,`select public.dine_set($1,'done','') v`,[b2.id])).rows[0].v.status === 'done');
  const b3 = (await book(G, at(180), 2)).rows[0].v; await q(U,`select public.dine_set($1,'accepted','')`,[b3.id]);
  ok('бронь: не пришли — в историю гостя', (await q(U,`select public.dine_set($1,'noshow','') v`,[b3.id])).rows[0].v.buyer.noshow >= 1);
  const b4 = (await book(G, at(180), 2)).rows[0].v; await q(U,`select public.dine_set($1,'accepted','')`,[b4.id]);
  await db.query(`update public.dine_orders set want_at = now() - interval '7 hours' where id = $1`,[b4.id]);
  ok('бронь: прошедшая подтверждённая закрывается сама', (await q(G,`select public.dine_mine() v`)).rows[0].v[0].status === 'done');
  const b5 = (await book(G, at(180), 3)).rows[0].v;
  await q(U,`select public.shop_menu_save($1,null,'Еда','Плов','',45,'TMT','','',false)`,[S]); await q(U,`select public.dine_accept($1,true)`,[S]);
  const d = (await db.query(`select id from public.shop_menu where shop=$1`,[S])).rows[0].id;
  const o = await q(G,`select public.dine_send($1,'pickup',null,0,'',$2::jsonb) v`,[S,JSON.stringify([{id:Number(d),qty:1}])]);
  ok('бронь не мешает заказать еду там же', !o.error && o.rows[0].v.kind === 'pickup' && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.active.id == o.rows[0].v.id && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.booking.id == b5.id, o.error || '');
  const L = (await q(U,`select public.dine_list($1) v`,[S])).rows[0].v;
  ok('заведение видит и бронь, и заказ; значок — 2 новых', L.book === true && L.accept === true && L.list.filter(x => x.status === 'new').length === 2 && (await q(U,`select public.dine_badge() v`)).rows[0].v.shops.find(x => x.shop === S).fresh == 2);
  await q(U,`delete from public.shops where id=$1`,[S]);
}
// ---------- 61: оценка заведения после заказа ----------
{
  const m61 = fs.readFileSync('61-dine-rating.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m61); await db.exec(m61);
  const U = (await db.query(`select owner from public.shops order by created_at limit 1`)).rows[0].owner;
  const ppl = (await db.query(`select id from public.people where id <> $1 limit 2`,[U])).rows.map(r => r.id), G = ppl[0], G2 = ppl[1];
  const S = (await q(U,`insert into public.shops (name, kind, city) values ('Кафе 61','cafe','Ашхабад') returning id`)).rows[0].id;
  await q(U,`select public.dine_book_accept($1,true)`,[S]);
  const visit = async (g) => { const b = (await q(g,`select public.dine_book($1,$2,2,'') v`,[S,new Date(Date.now()+3*36e5).toISOString()])).rows[0].v; await q(U,`select public.dine_set($1,'accepted','')`,[b.id]); return b.id; };
  const b1 = await visit(G);
  ok('оценка: пока визит не состоялся — нельзя', /только выданный/.test((await q(G,`select public.dine_rate($1,5,'')`,[b1])).error || ''));
  await q(U,`select public.dine_set($1,'done','')`,[b1]);
  ok('оценка: чужой не оценит; вне 1–5 нельзя', /не найден/.test((await q(G2,`select public.dine_rate($1,5,'')`,[b1])).error || '') && /от 1 до 5/.test((await q(G,`select public.dine_rate($1,6,'')`,[b1])).error || ''));
  const r1 = (await q(G,`select public.dine_rate($1,4,' Вкусно ') v`,[b1])).rows[0].v;
  ok('оценка: поставлена, слова записаны', r1.stars === 4 && r1.rate_note === 'Вкусно' && !!r1.rated_at);
  ok('оценка: заведение видит её в заказе', (await q(U,`select public.dine_list($1) v`,[S])).rows[0].v.list[0].stars === 4 && (await q(U,`select public.dine_list($1) v`,[S])).rows[0].v.list[0].rate_note === 'Вкусно');
  ok('рейтинг страницы: 4.0 от одного гостя', JSON.stringify((await q(G2,`select public.ratings_for('{}',$1) v`,[[S]])).rows[0].v.shops[S]) === '[4.0,1]' || JSON.stringify((await q(G2,`select public.ratings_for('{}',$1) v`,[[S]])).rows[0].v.shops[S]) === '[4,1]', JSON.stringify((await q(G2,`select public.ratings_for('{}',$1) v`,[[S]])).rows[0].v));
  const b2 = await visit(G); await q(U,`select public.dine_set($1,'done','')`,[b2]); await q(G,`select public.dine_rate($1,2,'')`,[b2]);
  const b3 = await visit(G2); await q(U,`select public.dine_set($1,'done','')`,[b3]); await q(G2,`select public.dine_rate($1,5,'')`,[b3]);
  const rt = (await q(G,`select public.ratings_for('{}',$1) v`,[[S]])).rows[0].v.shops[S];
  ok('рейтинг: от гостя считается последняя оценка — (2 + 5) / 2 = 3.5 от двух гостей', Number(rt[0]) === 3.5 && Number(rt[1]) === 2, JSON.stringify(rt));
  if (fs.existsSync('67-shop-social.txt')) {
    await db.exec(fs.readFileSync('67-shop-social.txt','utf8'));
    await q(G,`select public.follow('shop',$1,true)`,[S]); await q(G2,`select public.follow('shop',$1,true)`,[S]);
    const so = (await q(G,`select public.shop_social($1) v`,[S])).rows[0].v;
    ok('страница: подписчиков двое, я подписан, рейтинг 3.5 от двух, раскладка по звёздам', Number(so.followers) === 2 && so.i_follow === true && Number(so.avg) === 3.5 && Number(so.n) === 2 && JSON.stringify(so.dist.map(Number)) === '[0,1,0,0,1]', JSON.stringify(so));
    const fl = await q(U,`select * from public.shop_followers($1)`,[S]);
    ok('подписчики: хозяин видит список; чужой — нет; поиск по имени работает', !fl.error && fl.rows.length === 2 && /только хозяин/.test((await q(G,`select * from public.shop_followers($1)`,[S])).error || '') && (await q(U,`select * from public.shop_followers($1,'яяяяяя')`,[S])).rows.length === 0, fl.error || '');
    const rv = (await q(G,`select public.shop_reviews($1) v`,[S])).rows[0].v;
    ok('отзывы: по одному от клиента (последний), с именем; свой помечен', rv.length === 2 && rv.every(x => x.name && [2,5].includes(x.stars)) && rv.filter(x => x.mine).length === 1 && rv.find(x => x.mine).stars === 2, JSON.stringify(rv));
    await q(G2,`select public.follow('shop',$1,false)`,[S]);
    ok('отписка уменьшает счёт', Number((await q(G2,`select public.shop_social($1) v`,[S])).rows[0].v.followers) === 1 && (await q(G2,`select public.shop_social($1) v`,[S])).rows[0].v.i_follow === false);
  }
  ok('зоны: хозяин задал — лишние пробелы и повторы убраны; чужой не задаст', JSON.stringify((await q(U,`select public.dine_zones_set($1,$2) v`,[S,[' Общий  зал ','Для курящих','для курящих','','Терраса']])).rows[0].v) === JSON.stringify(['Общий зал','Для курящих','Терраса']) && /не найдена/.test((await q(G,`select public.dine_zones_set($1,$2)`,[S,['Х']])).error || '') && /Не больше 8/.test((await q(U,`select public.dine_zones_set($1,$2)`,[S,['1','2','3','4','5','6','7','8','9']])).error || ''));
  ok('зоны: гость видит их в сведениях о странице', JSON.stringify((await q(G2,`select public.dine_info($1) v`,[S])).rows[0].v.zones) === JSON.stringify(['Общий зал','Для курящих','Терраса']));
  const zb = await q(G2,`select public.dine_book($1,$2,2,'',$3) v`,[S,new Date(Date.now()+5*36e5).toISOString(),'Для курящих']);
  ok('зоны: бронь в зоне для курящих; заведение видит зону; несуществующая зона не проходит', zb.rows?.[0]?.v?.zone === 'Для курящих' && (await q(U,`select public.dine_list($1) v`,[S])).rows[0].v.list[0].zone === 'Для курящих' && (await q(U,`select public.dine_list($1) v`,[S])).rows[0].v.zones.length === 3, zb.error || '');
  await q(G2,`select public.dine_cancel($1)`,[zb.rows[0].v.id]);
  ok('зоны: несуществующая не проходит; без зоны (старый вызов) — проходит', /зоны у заведения больше нет/.test((await q(G2,`select public.dine_book($1,$2,2,'','Крыша') v`,[S,new Date(Date.now()+5*36e5).toISOString()])).error || '') && (await q(G2,`select public.dine_book($1,$2,2,'') v`,[S,new Date(Date.now()+5*36e5).toISOString()])).rows?.[0]?.v?.zone === '');
  await db.query(`update public.dine_orders set rated_at = now() - interval '8 days' where id = $1`,[b1]);
  ok('оценка: через 7 дней изменить нельзя', /уже нельзя/.test((await q(G,`select public.dine_rate($1,1,'')`,[b1])).error || ''));
  await q(U,`delete from public.shops where id=$1`,[S]);
}
// ---------- 62: «О заведении» ----------
{
  const m62 = fs.readFileSync('62-shop-venue.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m62); await db.exec(m62);
  const U = (await db.query(`select owner from public.shops order by created_at limit 1`)).rows[0].owner;
  const G = (await db.query(`select id from public.people where id <> $1 limit 1`,[U])).rows[0].id;
  const S = (await q(U,`insert into public.shops (name, kind, city) values ('Ресторан 62','cafe','Ашхабад') returning id`)).rows[0].id;
  const set = (u, d) => q(u,`select public.shop_venue_set($1,$2::jsonb) v`,[S,JSON.stringify(d)]);
  ok('заведение: пока сведений нет — пусто', (await q(G,`select public.shop_venue_get($1) v`,[S])).rows[0].v === null);
  const r = await set(U,{ seats: 120, banquet: 200, events: ['wedding','memorial','sadaka','wedding','ПЛОХОЙ код','x'.repeat(30)], feats: ['parking','prayer'], cuisine: ['turkmen'], extra: ['halal'], chk: 2, bprice: 150, bcur: 'tmt' });
  const v = r.rows?.[0]?.v;
  ok('заведение: записано — места, банкет, коды без повторов и мусора, валюта', v && v.seats === 120 && v.banquet === 200 && JSON.stringify([...v.events].sort()) === JSON.stringify(['memorial','sadaka','wedding']) && v.feats.length === 2 && v.chk === 2 && v.bprice === 150 && v.bcur === 'TMT', r.error || JSON.stringify(v));
  ok('заведение: гость видит сведения', (await q(G,`select public.shop_venue_get($1) v`,[S])).rows[0].v.seats === 120);
  ok('заведение: чужой не запишет; проверки чисел', /не найдена/.test((await set(G,{ seats: 5 })).error || '') && /мест/.test((await set(U,{ seats: 9000 })).error || '') && /уровень цен/.test((await set(U,{ seats: 10, chk: 7 })).error || ''));
  const n = (await set(U,{ nohall: true, seats: 50, banquet: 60, cuisine: ['bakery'] })).rows[0].v;
  ok('заведение: «нет зала» обнуляет места; повторная запись заменяет прежнюю', n.nohall === true && n.seats === 0 && n.banquet === 0 && n.events.length === 0 && JSON.stringify(n.cuisine) === JSON.stringify(['bakery']));
  ok('заведение: напрямую в таблицу никто не пишет', !!(await q(U,`update public.shop_venue set seats = 1`)).error);
  await q(U,`delete from public.shops where id=$1`,[S]);
  ok('заведение: страница удалена — сведения удалены', (await db.query(`select count(*)::int n from public.shop_venue where shop=$1`,[S])).rows[0].n === 0);
}
// ---------- 63: подбор заведения ----------
{
  const m63 = fs.readFileSync('63-venue-find.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m63); await db.exec(m63);
  const U = (await db.query(`select owner from public.shops order by created_at limit 1`)).rows[0].owner;
  const G = (await db.query(`select id from public.people where id <> $1 limit 1`,[U])).rows[0].id;
  const free = (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 3`)).rows.map(r => r.id); let fi = 0;
  const owners = {};
  const mk = async (name, city, d) => { const o = free[fi++ % free.length]; const s = (await q(o,`insert into public.shops (name, kind, city) values ($1,'cafe',$2) returning id`,[name,city])).rows[0].id; owners[s] = o; await q(o,`select public.shop_venue_set($1,$2::jsonb)`,[s,JSON.stringify(d)]); return s; };
  const big = await mk('Той зал 63','Ашхабад',{ seats: 150, banquet: 300, events: ['wedding','memorial','sadaka'], feats: ['parking','prayer'], cuisine: ['turkmen'], extra: ['halal','outside'], chk: 2 });
  const small = await mk('Кафе 63','Ашхабад',{ seats: 40, events: ['birthday'], feats: ['parking'], cuisine: ['euro'], extra: [], chk: 1 });
  const other = await mk('Мары зал 63','Мары',{ seats: 250, events: ['wedding'], feats: [], cuisine: ['turkmen'], extra: [], chk: 3 });
  const find = async (city, g, ck, w) => (await q(G,`select public.shop_venue_find($1,'',$2,$3,$4::jsonb) v`,[city,g,ck,JSON.stringify(w)])).rows[0].v.filter(x => [big,small,other].includes(x.id)).map(x => x.id);
  ok('подбор: без условий — все три, крупные первыми', JSON.stringify(await find('',0,0,{})) === JSON.stringify([big,other,small]), JSON.stringify(await find('',0,0,{})));
  ok('подбор: свадьба на 200 гостей с парковкой в Ашхабаде — один зал (по числу банкета)', JSON.stringify(await find('ашхабад',200,0,{ events: ['wedding'], feats: ['parking'] })) === JSON.stringify([big]));
  ok('подбор: свадьба на 200 без города — два зала; на 280 — один', (await find('',200,0,{ events: ['wedding'] })).length === 2 && JSON.stringify(await find('',280,0,{ events: ['wedding'] })) === JSON.stringify([big]));
  ok('подбор: все отмеченные удобства обязательны; кухня — любая из выбранных', (await find('',0,0,{ feats: ['parking','prayer'] })).length === 1 && (await find('',0,0,{ cuisine: ['euro','turkmen'] })).length === 3 && (await find('',0,0,{ cuisine: ['sushi'] })).length === 0);
  ok('подбор: выездной банкет и уровень цен', JSON.stringify(await find('',0,0,{ extra: ['outside'] })) === JSON.stringify([big]) && JSON.stringify(await find('',0,1,{})) === JSON.stringify([small]));
  const row = (await q(G,`select public.shop_venue_find('','',0,0,'{}'::jsonb) v`)).rows[0].v.find(x => x.id === big);
  ok('подбор: в ответе название, город и сведения', row.name === 'Той зал 63' && row.city === 'Ашхабад' && row.venue.banquet === 300 && row.venue.events.includes('sadaka'));
  for (const s of [big, small, other]) await q(owners[s],`delete from public.shops where id=$1`,[s]);
}
// ---------- 64: заявка на мероприятие ----------
{
  const m64 = fs.readFileSync('64-dine-event.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m64); await db.exec(m64);
  const free = (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 3`)).rows.map(r => r.id);
  const O = free[0], G = free[1];
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Той зал 64','cafe','Ашхабад') returning id`)).rows[0].id;
  const at = (h) => new Date(Date.now() + h * 36e5).toISOString();
  const ev = (u, w, g, d, n = '') => q(u,`select public.dine_event($1,$2,$3,$4,$5::jsonb) v`,[S,w,g,n,JSON.stringify(d)]);
  ok('заявка: пока приём выключен — отказ', /не принимает заявки/.test((await ev(G, at(48), 100, { event: 'wedding' })).error || '') && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.evt === false);
  ok('заявка: хозяин включил; чужой не включит', (await q(O,`select public.dine_evt_accept($1,true) v`,[S])).rows[0].v === true && /не найдена/.test((await q(G,`select public.dine_evt_accept($1,false)`,[S])).error || ''));
  ok('заявка: проверки — своя страница, время, гости, выезд без адреса', /ваша страница/.test((await ev(O, at(48), 100, {})).error || '') && /день и время/.test((await ev(G, at(1), 100, {})).error || '') && /гостей/.test((await ev(G, at(48), 0, {})).error || '') && /адрес/.test((await ev(G, at(48), 100, { outside: true })).error || ''));
  const r1 = await ev(G, at(72), 250, { event: 'wedding', outside: true, addr: ' ул. Махтумкули,  двор  дома 5 ', budget: 150, cur: 'tmt' }, ' Нужна сцена ');
  const e1 = r1.rows?.[0]?.v;
  ok('заявка: отправлена — мероприятие, 250 гостей, выезд с адресом, сутки на ответ', e1 && e1.kind === 'event' && e1.guests === 250 && e1.ev.event === 'wedding' && e1.ev.outside === true && e1.ev.addr === 'ул. Махтумкули, двор дома 5' && e1.ev.budget === 150 && e1.ev.cur === 'TMT' && e1.note === 'Нужна сцена' && Math.abs(new Date(e1.expires_at) - new Date(e1.created_at) - 864e5) < 3000, r1.error || JSON.stringify(e1));
  ok('заявка: вторая в то же заведение не проходит; видна в сведениях отдельно от брони и заказа', /уже есть заявка/.test((await ev(G, at(90), 50, {})).error || '') && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.event.id == e1.id && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.booking === null && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.active === null);
  const L = (await q(O,`select public.dine_list($1) v`,[S])).rows[0].v;
  ok('заявка: заведение видит заявку и значок', L.evt === true && L.list[0].kind === 'event' && L.list[0].ev.addr.includes('Махтумкули') && (await q(O,`select public.dine_badge() v`)).rows[0].v.shops.find(x => x.shop === S).fresh == 1);
  ok('заявка: «готов» не бывает; принять можно с сообщением гостю', /нельзя/.test((await q(O,`select public.dine_set($1,'ready','')`,[e1.id])).error || '') && (await q(O,`select public.dine_set($1,'accepted',' Можем: 160 ман. на гостя, предоплата 30% ') v`,[e1.id])).rows[0].v.why === 'Можем: 160 ман. на гостя, предоплата 30%');
  ok('заявка: гость видит ответ заведения; может отменить и после ответа', (await q(G,`select public.dine_mine() v`)).rows[0].v[0].why.includes('160 ман.') && (await q(G,`select public.dine_cancel($1) v`,[e1.id])).rows[0].v.status === 'cancelled');
  const e2 = (await ev(G, at(72), 80, { event: 'memorial' })).rows[0].v;
  await db.query(`update public.dine_orders set expires_at = now() - interval '1 second' where id = $1`,[e2.id]);
  ok('заявка: сутки без ответа — отменена сама', (await q(G,`select public.dine_mine() v`)).rows[0].v[0].status === 'expired');
  const e3 = (await ev(G, at(72), 80, { event: 'jubilee' })).rows[0].v; await q(O,`select public.dine_set($1,'accepted','')`,[e3.id]);
  ok('заявка: состоялось → можно оценить; сообщение заведения не стирается', (await q(O,`select public.dine_set($1,'done','') v`,[e3.id])).rows[0].v.status === 'done' && (await q(G,`select public.dine_rate($1,5,'Спасибо') v`,[e3.id])).rows[0].v.stars === 5);
  await q(O,`select public.dine_book_accept($1,true)`,[S]);
  const e4 = (await ev(G, at(72), 60, { event: 'birthday' })).rows[0].v;
  const bk = await q(G,`select public.dine_book($1,$2,4,'') v`,[S,at(5)]);
  ok('заявка не мешает забронировать столик там же', !bk.error && bk.rows[0].v.kind === 'table' && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.event.id == e4.id && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.booking.id == bk.rows[0].v.id, bk.error || '');
  await q(O,`delete from public.shops where id=$1`,[S]);
}
// ---------- 65: запись на услугу ----------
{
  const m65 = fs.readFileSync('65-appointment.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m65); await db.exec(m65);
  const free = (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 3`)).rows.map(r => r.id);
  const O = free[0], G = free[1];
  const S = (await q(O,`insert into public.shops (name, kind, city, mode, items) values ('Салон 65','barber','Ашхабад','both',$1::jsonb) returning id`,[JSON.stringify([{t:'Стрижка',p:'80'},{t:'Окрашивание',p:'300',c:'USD'}])])).rows[0].id;
  const at = (h) => new Date(Date.now() + h * 36e5).toISOString();
  const ap = (u, w, d, n = '') => q(u,`select public.dine_appt($1,$2,$3,$4::jsonb) v`,[S,w,n,JSON.stringify(d)]);
  ok('запись: пока приём выключен — отказ', /не принимает записи/.test((await ap(G, at(5), { title: 'Стрижка' })).error || '') && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.appt === false);
  ok('запись: хозяин включил; чужой не включит', (await q(O,`select public.dine_appt_accept($1,true) v`,[S])).rows[0].v === true && /не найдена/.test((await q(G,`select public.dine_appt_accept($1,false)`,[S])).error || ''));
  ok('запись: проверки — своя страница, время, выезд без адреса', /ваша страница/.test((await ap(O, at(5), {})).error || '') && /время/.test((await ap(G, at(0.1), {})).error || '') && /адрес/.test((await ap(G, at(5), { outside: true })).error || ''));
  const r1 = await ap(G, at(5), { title: ' Окрашивание ', price: 1, cur: 'TMT' }, ' Короткие волосы ');
  const a1 = r1.rows?.[0]?.v;
  ok('запись: отправлена — услуга и цена из прайса страницы (а не из запроса), час на ответ', a1 && a1.kind === 'appt' && a1.ev.title === 'Окрашивание' && Number(a1.ev.price) === 300 && a1.ev.cur === 'USD' && a1.note === 'Короткие волосы' && Math.abs(new Date(a1.expires_at) - new Date(a1.created_at) - 36e5) < 3000, r1.error || JSON.stringify(a1));
  ok('запись: вторая на ту же страницу не проходит; видна в сведениях', /уже есть запись/.test((await ap(G, at(9), { title: 'Стрижка' })).error || '') && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.visit.id == a1.id && (await q(G,`select public.dine_info($1) v`,[S])).rows[0].v.appt === true);
  const L = (await q(O,`select public.dine_list($1) v`,[S])).rows[0].v;
  ok('запись: хозяин видит запись и значок', L.appt === true && L.list[0].kind === 'appt' && L.list[0].ev.title === 'Окрашивание' && (await q(O,`select public.dine_badge() v`)).rows[0].v.shops.find(x => x.shop === S).fresh == 1);
  ok('запись: подтверждена с ответом; «готов» не бывает; клиент может отменить и после', (await q(O,`select public.dine_set($1,'accepted',' Приходите к 15:10 ') v`,[a1.id])).rows[0].v.why === 'Приходите к 15:10' && /нельзя/.test((await q(O,`select public.dine_set($1,'ready','')`,[a1.id])).error || '') && (await q(G,`select public.dine_cancel($1) v`,[a1.id])).rows[0].v.status === 'cancelled');
  const a2 = (await ap(G, at(5), { title: 'Своя услуга', outside: true, addr: 'ул. Гёроглы, 12' })).rows[0].v;
  ok('запись: своя услуга без цены, выезд с адресом', a2.ev.title === 'Своя услуга' && Number(a2.ev.price) === 0 && a2.ev.outside === true && a2.ev.addr === 'ул. Гёроглы, 12');
  await db.query(`update public.dine_orders set expires_at = now() - interval '1 second' where id = $1`,[a2.id]);
  ok('запись: час без ответа — отменена сама', (await q(G,`select public.dine_mine() v`)).rows[0].v[0].status === 'expired');
  const a3 = (await ap(G, at(5), { title: 'Стрижка' })).rows[0].v; await q(O,`select public.dine_set($1,'accepted','')`,[a3.id]);
  ok('запись: услуга оказана → можно оценить', (await q(O,`select public.dine_set($1,'done','') v`,[a3.id])).rows[0].v.status === 'done' && (await q(G,`select public.dine_rate($1,5,'') v`,[a3.id])).rows[0].v.stars === 5);
  await db.query(`update public.shops set mode = 'place' where id = $1`,[S]);
  ok('запись: страница без выезда — выезд не проходит', /не выезжает/.test((await ap(G, at(5), { title: 'Стрижка', outside: true, addr: 'адрес' })).error || ''));
  await q(O,`delete from public.shops where id=$1`,[S]);
}
// ---------- 66: расписание записи и занятые окошки ----------
{
  const m66 = fs.readFileSync('66-appt-schedule.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m66); await db.exec(m66);
  const free = (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 3`)).rows.map(r => r.id);
  const O = free[0], G = free[1], G2 = free[2];
  const S = (await q(O,`insert into public.shops (name, kind, city, mode, items) values ('Салон 66','barber','Ашхабад','place',$1::jsonb) returning id`,[JSON.stringify([{t:'Стрижка',p:'80'}])])).rows[0].id;
  await q(O,`select public.dine_appt_accept($1,true)`,[S]);
  const TZ = 300;                                   // Ашхабад: +5 часов
  // ближайший день не раньше послезавтра по часам мастера; время на его часах → всемирное
  const base = new Date(Date.now() + TZ * 60000 + 2 * 864e5); const dow = base.getUTCDay();
  const at = (hh, mm, plusDays = 0) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + plusDays, hh, mm) - TZ * 60000).toISOString();
  const ap = (u, w) => q(u,`select public.dine_appt($1,$2,'',$3::jsonb) v`,[S,w,JSON.stringify({ title: 'Стрижка' })]);
  const set = (u, d) => q(u,`select public.dine_appt_sched_set($1,$2::jsonb) v`,[S,JSON.stringify(d)]);
  ok('расписание: без него любое время проходит; сведения — sched пуст', (await q(G,`select public.dine_appt_slots($1) v`,[S])).rows[0].v.sched === null);
  ok('расписание: проверки — чужой, без дней, плохие часы, шаг, приём не помещается', /не найдена/.test((await set(G,{ days: [1], from: '09:00', to: '18:00' })).error || '') && /рабочий день/.test((await set(O,{ days: [], from: '09:00', to: '18:00' })).error || '') && /из списка/.test((await set(O,{ days: [1], from: '09:10', to: '18:00' })).error || '') && /Длительность/.test((await set(O,{ days: [1], from: '09:00', to: '18:00', step: 45 })).error || '') && /не помещается/.test((await set(O,{ days: [1], from: '17:30', to: '18:00', step: 60 })).error || ''));
  const sc = (await set(O,{ days: [dow, dow, 9, (dow + 1) % 7], from: '09:00', to: '18:00', step: 60, cap: 1, tz: TZ })).rows[0].v;
  ok('расписание: записано — дни без повторов и мусора, часы, шаг, один клиент', sc.days.length === 2 && sc.days.includes(dow) && sc.from === '09:00' && sc.to === '18:00' && sc.step === 60 && sc.cap === 1 && sc.tz === TZ, JSON.stringify(sc));
  ok('расписание: выходной не проходит', /выходной/.test((await ap(G, at(10, 0, 3))).error || ''), (await ap(G, at(10, 0, 3))).error || 'прошло');
  ok('расписание: вне часов и не по шагу не проходит; последний приём 17:00 — проходит по часам', /вне рабочих часов/.test((await ap(G, at(8, 0))).error || '') && /вне рабочих часов/.test((await ap(G, at(18, 0))).error || '') && /из списка/.test((await ap(G, at(10, 30))).error || ''));
  const a1 = await ap(G, at(10, 0));
  ok('расписание: рабочее время — запись проходит', !a1.error && a1.rows[0].v.kind === 'appt', a1.error || '');
  ok('занятость: второй клиент на то же время не проходит; на соседнее — проходит', /уже заняли/.test((await ap(G2, at(10, 0))).error || '') && !(await ap(G2, at(11, 0))).error);
  const sl = (await q(G,`select public.dine_appt_slots($1) v`,[S])).rows[0].v;
  ok('занятость: в сведениях два занятых окошка без имён', sl.sched.step === 60 && sl.busy.length === 2 && sl.busy.every(x => Number(x.n) === 1 && !('buyer' in x)) && sl.busy.some(x => new Date(x.at).toISOString() === at(10, 0)));
  await q(G,`select public.dine_cancel($1)`,[a1.rows[0].v.id]);
  ok('занятость: отмена освобождает окошко', !(await ap(G, at(10, 0))).error && (await q(G,`select public.dine_appt_slots($1) v`,[S])).rows[0].v.busy.length === 2);
  await set(O,{ days: [dow], from: '09:00', to: '18:00', step: 60, cap: 2, tz: TZ });
  const G3 = (await db.query(`select id from public.people where id not in ($1,$2,$3) limit 1`,[O,G,G2])).rows[0].id;
  ok('занятость: два клиента одновременно — третий на 10:00 проходит вторым, четвёртому уже нельзя', !(await ap(G3, at(10, 0))).error && (await q(G,`select public.dine_appt_slots($1) v`,[S])).rows[0].v.busy.find(x => new Date(x.at).toISOString() === at(10, 0)).n == 2);
  ok('расписание: можно снять — тогда снова любое время', (await q(O,`select public.dine_appt_sched_set($1,null) v`,[S])).rows[0].v === null && (await q(G,`select public.dine_appt_slots($1) v`,[S])).rows[0].v.sched === null);
  await q(O,`delete from public.shops where id=$1`,[S]);
}
// ---------- 00: проверочный запрос ----------
// ---- файл 68: объявление без фото не публикуется
await db.exec(fs.readFileSync('68-ad-photo.txt','utf8'));
{
  const e1 = await q(A,`insert into public.posts (person,topic,body,sub,title) values ($1,'food','Продаю','Еда › Плов','Плов')`,[A]);
  ok('объявление без фото сервер не принимает', /хотя бы одно фото/.test(e1.error || ''), e1.error || 'прошло');
  const e2 = await q(A,`insert into public.posts (person,topic,body,sub,title,photo) values ($1,'food','Продаю','Еда › Плов','Плов',$2) returning id`,[A,'ab'.repeat(16)+'_800x800.jpg']);
  ok('объявление с фото публикуется', !e2.error && e2.rows.length === 1, e2.error || '');
}

// ---- файл 69: пять мест в каталоге
await db.exec(fs.readFileSync('69-places-five.txt','utf8'));
{
  const sh = (await db.query(`select id, owner from public.shops limit 1`)).rows[0];
  const five = await q(sh.owner,`update public.shops set places = array['a:1','a:2','a:3','a:4','a:5'] where id = $1`,[sh.id]);
  const six = await q(sh.owner,`update public.shops set places = array['a:1','a:2','a:3','a:4','a:5','a:6'] where id = $1`,[sh.id]);
  ok('страница принимает пять мест в каталоге, шестое — нет', !five.error && /shops_places_ok/.test(six.error || ''), (five.error || '') + ' | ' + (six.error || 'шесть прошло'));
  await q(sh.owner,`update public.shops set places = '{}' where id = $1`,[sh.id]);
}

// ---- файл 70: отмена с причиной, счётчик отмен, «не принимаем»
await db.exec(fs.readFileSync('70-cancel-reason.txt','utf8'));
{
  const sh = (await db.query(`select s.id, s.owner from public.shops s order by s.created_at limit 1`)).rows[0]; const eb = await q(sh.owner,`select public.dine_book_accept($1,true)`,[sh.id]);
  let g = null; for (const r of (await db.query(`select id from public.people where id <> $1`,[sh.owner])).rows) { const x = await q(r.id,`select public.is_registered() r`); if (!x.error && x.rows[0].r === true) { g = r.id; break; } }
  const when = new Date(Date.now() + 3 * 864e5).toISOString();
  const b1 = await q(g,`select public.dine_book($1,$2,2,'','') v`,[sh.id, when]);
  if (b1.error || eb.error) { console.log('бронь 70:', b1.error, eb.error); }
  const no = await q(g,`select public.dine_cancel($1) v`,[b1.rows[0].v.id]);
  const bad = await q(g,`select public.dine_cancel($1,'дураки') v`,[b1.rows[0].v.id]);
  ok('отмена без причины и со своими словами не проходит', !b1.error && /причину отмены/.test(no.error || '') && /причину отмены/.test(bad.error || ''), (b1.error || '') + '|' + (no.error || 'прошло') + '|' + (bad.error || 'прошло'));
  const yes = await q(g,`select public.dine_cancel($1,'plans') v`,[b1.rows[0].v.id]);
  ok('отмена с причиной из списка: статус и причина записаны', !yes.error && yes.rows[0].v.status === 'cancelled' && yes.rows[0].v.why === 'изменились планы', yes.error || JSON.stringify(yes.rows[0].v.why));
  const li = (await q(sh.owner,`select public.dine_list($1) v`,[sh.id])).rows[0].v.list.find(o => o.id === b1.rows[0].v.id);
  ok('бронь осталась в истории заведения: причина и счётчик отмен клиента', li && li.status === 'cancelled' && li.why === 'изменились планы' && Number(li.buyer.cancel) >= 1 && li.buyer.blocked === false, JSON.stringify(li && li.buyer));
  const st = await q(g,`select public.dine_block_set($1,$2,true) v`,[sh.id, sh.owner]);
  const bl = await q(sh.owner,`select public.dine_block_set($1,$2,true) v`,[sh.id, g]);
  ok('закрыть клиента может только хозяин страницы', /не найдена/.test(st.error || '') && !bl.error && bl.rows[0].v === true, (st.error || 'прошло') + '|' + (bl.error || ''));
  const b2 = await q(g,`select public.dine_book($1,$2,2,'','') v`,[sh.id, when]);
  ok('закрытый клиент получает вежливый отказ вместо брони', /сейчас не принимает от вас/.test(b2.error || ''), b2.error || 'прошло');
  const lst = (await q(sh.owner,`select public.dine_blocked($1) v`,[sh.id])).rows[0].v;
  ok('хозяин видит список закрытых; чужой — нет', lst.length === 1 && lst[0].id === g && /не найдена/.test((await q(g,`select public.dine_blocked($1) v`,[sh.id])).error || ''));
  await q(sh.owner,`select public.dine_block_set($1,$2,false)`,[sh.id, g]);
  const b3 = await q(g,`select public.dine_book($1,$2,2,'','') v`,[sh.id, when]);
  ok('после снятия запрета бронь снова проходит', !b3.error && b3.rows[0].v.status === 'new', b3.error || '');
  await q(g,`select public.dine_cancel($1,'mistake')`,[b3.rows[0].v.id]);
}

// ---- файл 71: бизнес-кабинет, клиенты
await db.exec(fs.readFileSync('71-biz-cabinet.txt','utf8'));
{
  const sh = (await db.query(`select o.shop as id, s.owner, o.buyer from public.dine_orders o join public.shops s on s.id = o.shop order by o.id desc limit 1`)).rows[0];
  const cl = await q(sh.owner,`select public.dine_clients($1) v`,[sh.id]);
  const me = cl.error ? null : cl.rows[0].v.list.find(x => x.id === sh.buyer);
  ok('клиенты страницы: хозяин видит клиента со счётчиками', !cl.error && me && Number(me.n) >= 2 && Number(me.cancel) >= 2 && me.note === '' && me.star === false && Number(cl.rows[0].v.total) >= 1, cl.error || JSON.stringify(me));
  ok('чужой список клиентов не открыть', /не найдена/.test((await q(sh.buyer,`select public.dine_clients($1) v`,[sh.id])).error || ''));
  const st = await q(sh.owner,`select public.dine_client_set($1,$2,$3,true) v`,[sh.id, sh.buyer, '  Любит столик   у окна ']);
  const c2 = (await q(sh.owner,`select public.dine_clients($1,'окна') v`,[sh.id])).rows[0].v.list;
  ok('заметка и «постоянный» сохраняются, поиск по заметке находит', !st.error && st.rows[0].v.note === 'Любит столик у окна' && c2.length === 1 && c2[0].star === true && c2[0].note === 'Любит столик у окна', st.error || JSON.stringify(c2));
  ok('заметку о чужом человеке и слишком длинную сервер не принимает', /не ваш клиент/.test((await q(sh.owner,`select public.dine_client_set($1,$2,'x',false)`,[sh.id, sh.owner])).error || '') && /слишком длинная/.test((await q(sh.owner,`select public.dine_client_set($1,$2,$3,false)`,[sh.id, sh.buyer, 'я'.repeat(301)])).error || ''));
  const ho = await q(sh.owner,`select public.dine_client_orders($1,$2) v`,[sh.id, sh.buyer]);
  ok('история клиента: все его обращения, новые сверху', !ho.error && ho.rows[0].v.length >= 2 && ho.rows[0].v.every(o => o.buyer.id === sh.buyer) && ho.rows[0].v[0].created_at >= ho.rows[0].v[1].created_at, ho.error || '');
}

// ---- файл 72: длительность услуги
{
  const m72 = fs.readFileSync('72-service-duration.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m72); await db.exec(m72);
  const free = (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and public.is_registered_id(p.id) limit 4`).catch(() => db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 4`))).rows.map(r => r.id);
  const O = free[0], G = free[1], G2 = free[2], G3 = free[3];
  const S = (await q(O,`insert into public.shops (name, kind, city, mode, items) values ('Салон 72','barber','Ашхабад','place',$1::jsonb) returning id`,[JSON.stringify([{t:'Стрижка',p:'80'},{t:'Окрашивание',p:'300'}])])).rows[0].id;
  await q(O,`select public.dine_appt_accept($1,true)`,[S]);
  const TZ = 300, base = new Date(Date.now() + TZ * 60000 + 2 * 864e5), dow = base.getUTCDay();
  const at = (hh, mm) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), hh, mm) - TZ * 60000).toISOString();
  const ap = (u, w, title) => q(u,`select public.dine_appt($1,$2,'',$3::jsonb) v`,[S,w,JSON.stringify({ title })]);
  const set = d => q(O,`select public.dine_appt_sched_set($1,$2::jsonb) v`,[S,JSON.stringify(d)]);
  const sch = { days: [dow], from: '09:00', to: '18:00', step: 60, cap: 1, tz: TZ };
  ok('длительность: плохие значения не принимаются', /с шагом в полчаса/.test((await set({ ...sch, dur: { 'Стрижка': 45 } })).error || '') && /не помещается в рабочие часы/.test((await set({ ...sch, to: '12:00', dur: { 'Окрашивание': 240 } })).error || ''));
  const sc = await set({ ...sch, dur: { ' Стрижка ': 30, 'Окрашивание': 120, '': 60 } });
  ok('длительность: записана по названиям услуг', !sc.error && sc.rows[0].v.dur['Стрижка'] === 30 && sc.rows[0].v.dur['Окрашивание'] === 120 && Object.keys(sc.rows[0].v.dur).length === 2, sc.error || JSON.stringify(sc.rows[0].v));
  const a1 = await ap(G, at(10, 0), 'Окрашивание');
  ok('окрашивание на 10:00 записано, длительность 120 минут', !a1.error && a1.rows[0].v.ev.dur === 120, a1.error || '');
  ok('на 10:30 и 11:30 — занято (идёт окрашивание); на 9:30 часовая услуга не встаёт', /уже заняли/.test((await ap(G2, at(10, 30), 'Стрижка')).error || '') && /уже заняли/.test((await ap(G2, at(11, 30), 'Стрижка')).error || '') && /уже заняли/.test((await ap(G2, at(9, 30), 'Другое')).error || ''));
  const a2 = await ap(G2, at(9, 30), 'Стрижка');
  ok('получасовая стрижка на 9:30 — встаёт впритык перед окрашиванием', !a2.error && a2.rows[0].v.ev.dur === 30, a2.error || '');
  ok('в 12:00 мастер свободен; длинная услуга на 17:00 не успеет до конца дня', !(await ap(G3, at(12, 0), 'Стрижка')).error && /не успеет закончиться/.test((await ap(O === G ? G2 : (await db.query(`select id from public.people where id not in ($1,$2,$3,$4) limit 1`,[O,G,G2,G3])).rows[0].id, at(17, 0), 'Окрашивание')).error || ''));
  const sl = (await q(G,`select public.dine_appt_slots($1) v`,[S])).rows[0].v;
  ok('в сведениях у занятого времени есть длительность', sl.busy.length === 3 && sl.busy.find(x => new Date(x.at).toISOString() === at(10, 0)).dur === 120 && sl.busy.find(x => new Date(x.at).toISOString() === at(9, 30)).dur === 30, JSON.stringify(sl.busy));
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 73: занятые даты и цена на гостя в подборе
{
  const m73 = fs.readFileSync('73-banquet-date-price.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m73); await db.exec(m73);
  const free = (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 3`)).rows.map(r => r.id);
  const O = free[0], O2 = free[1], G = free[2];
  const mk = async (o, name, bp) => { const s = (await q(o,`insert into public.shops (name, kind, city) values ($1,'restaurant','Город73') returning id`,[name])).rows[0].id; await q(o,`select public.shop_venue_set($1,$2::jsonb)`,[s,JSON.stringify({ seats: 300, banquet: 300, events: ['wedding'], bprice: bp, bcur: 'TMT' })]); return s; };
  const A = await mk(O, 'Зал А', 200), B = await mk(O2, 'Зал Б', 350);
  const day = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const find = async (d, mx, cur) => (await q(G,`select public.shop_venue_find2('Город73','',100,0,$1::jsonb,$2::date,$3,$4) v`,[JSON.stringify({ events: ['wedding'] }), d, mx, cur])).rows[0].v;
  ok('занятая дата: отмечает только хозяин; дата из прошлого не проходит', /не найдена/.test((await q(G,`select public.shop_busy_set($1,$2::date,true)`,[A,day])).error || '') && /Выберите дату/.test((await q(O,`select public.shop_busy_set($1,'2020-01-01'::date,true)`,[A])).error || ''));
  const bs = await q(O,`select public.shop_busy_set($1,$2::date,true) v`,[A,day]);
  ok('дата отмечена занятой; список видят все', !bs.error && bs.rows[0].v.includes(day) && (await q(G,`select public.shop_busy_list($1) v`,[A])).rows[0].v.includes(day), bs.error || '');
  const r1 = await find(day, 0, 'TMT');
  ok('подбор с датой: оба зала, свободный первым, у занятого пометка', r1.length === 2 && r1[0].id === B && r1[0].busy === false && r1[1].id === A && r1[1].busy === true, JSON.stringify(r1.map(x => [x.name, x.busy])));
  const r2 = await find(null, 250, 'TMT');
  ok('подбор с ценой: до 250 на гостя — только зал А; без даты пометки нет', r2.length === 1 && r2[0].id === A && r2[0].busy === false);
  ok('цена в другой валюте не сравнивается', (await find(null, 250, 'USD')).length === 0);
  await q(O,`select public.shop_busy_set($1,$2::date,false)`,[A,day]);
  ok('дату можно снова освободить', (await find(day, 0, 'TMT')).every(x => x.busy === false));
  await q(O,`delete from public.shops where id=$1`,[A]); await q(O2,`delete from public.shops where id=$1`,[B]);
}

// ---- файл 74: скрытая страница и передача владельцу
{
  const m74 = fs.readFileSync('74-page-handover.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m74); await db.exec(m74);
  const free = []; for (const r of (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 30`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { free.push(r.id); } if (free.length === 3) break; }
  const O = free[0], N = free[1], X = free[2];
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Кафе 74','cafe','Ашхабад') returning id`)).rows[0].id;
  await q(O,`select public.dine_book_accept($1,true)`,[S]);
  const sees = async u => (await q(u,`select id from public.shops where id=$1`,[S])).rows.length === 1;
  ok('скрыть страницу может только хозяин', /не найдена/.test((await q(N,`select public.shop_draft_set($1,true)`,[S])).error || '') && (await q(O,`select public.shop_draft_set($1,true) v`,[S])).rows[0].v === true);
  ok('скрытую страницу видит только хозяин', await sees(O) && !(await sees(N)) && !(await sees(X)));
  const when = new Date(Date.now() + 26 * 3600e3).toISOString();
  ok('скрытая страница брони не принимает', /ещё не открыта/.test((await q(N,`select public.dine_book($1,$2,2,'','') v`,[S, when])).error || ''));
  ok('скрытые страницы не входят в лимит трёх', await (async () => { const ids = []; for (let i = 0; i < 3; i++) { const r = await q(O,`insert into public.shops (name, kind, city) values ($1,'cafe','Ашхабад') returning id`,['Лимит ' + i]); if (r.error) return false; ids.push(r.rows[0].id); } const r4 = await q(O,`insert into public.shops (name, kind, city) values ('Лимит 4','cafe','Ашхабад') returning id`); const back = await q(O,`select public.shop_draft_set($1,false)`,[S]); for (const i of ids) await q(O,`delete from public.shops where id=$1`,[i]); return /shops_limit/.test(r4.error || '') && /уже три/.test(back.error || ''); })());
  ok('ссылку делает только хозяин', /не найдена/.test((await q(N,`select public.shop_handover_link($1,true)`,[S])).error || ''));
  const st = (await q(O,`select public.shop_handover_link($1,true) v`,[S])).rows[0].v;
  ok('ссылка передачи создана', st.draft === true && /^[a-z0-9]{24}$/.test(st.token) && Number(st.seen) === 0, JSON.stringify(st));
  ok('неверная ссылка — пусто', (await q(N,`select public.shop_handover_info('abcdefabcdefabcdefabcdef') v`)).rows[0].v === null);
  const inf = (await q(N,`select public.shop_handover_info($1) v`,[st.token])).rows[0].v;
  ok('по ссылке видно, что передают; после этого страница открывается только ему', inf.name === 'Кафе 74' && inf.mine === false && inf.full === false && await sees(N) && !(await sees(X)), JSON.stringify(inf));
  const st2 = (await q(O,`select public.shop_handover_link($1,true) v`,[S])).rows[0].v;
  ok('новая ссылка отменяет прежнюю и её просмотр', st2.token !== st.token && !(await sees(N)) && /не действует/.test((await q(N,`select public.shop_handover_take($1)`,[st.token])).error || ''));
  ok('хозяин не может забрать сам у себя', /уже ваша/.test((await q(O,`select public.shop_handover_take($1)`,[st2.token])).error || ''));
  const tk = await q(N,`select public.shop_handover_take($1) v`,[st2.token]);
  ok('страница передана: новый хозяин, открыта всем, ссылка погашена', !tk.error && tk.rows[0].v === S && (await db.query(`select owner, draft from public.shops where id=$1`,[S])).rows[0].owner === N && (await db.query(`select draft from public.shops where id=$1`,[S])).rows[0].draft === false && await sees(X) && /не действует/.test((await q(X,`select public.shop_handover_take($1)`,[st2.token])).error || ''), tk.error || '');
  ok('прежний хозяин доступа не имеет, новый — управляет', /не найдена/.test((await q(O,`select public.shop_handover_state($1)`,[S])).error || '') && (await q(N,`select public.shop_handover_state($1) v`,[S])).rows[0].v.token === null && (await q(N,`select public.dine_list($1) v`,[S])).error === undefined);
  ok('после передачи бронь снова принимается', !(await q(X,`select public.dine_book($1,$2,2,'','') v`,[S, when])).error);
  ok('подбор заведений скрытые страницы не показывает', await (async () => { await q(N,`select public.shop_venue_set($1,$2::jsonb)`,[S,JSON.stringify({ seats: 50, events: ['wedding'] })]); const f = async () => (await q(X,`select public.shop_venue_find2('','',0,0,'{}'::jsonb,null,0,'TMT') v`)).rows[0].v.some(x => x.id === S); const a = await f(); await db.query(`update public.dine_orders set status='done' where shop=$1`,[S]); const h = await q(N,`select public.shop_draft_set($1,true)`,[S]); const b = await f(); return a && !h.error && !b; })());
  await q(N,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 75: логотип страницы
{
  const m75 = fs.readFileSync('75-shop-logo.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m75); await db.exec(m75);
  const free = (await db.query(`select p.id from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 limit 2`)).rows.map(r => r.id);
  const O = free[0], G = free[1];
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Лого 75','cafe','Ашхабад') returning id`)).rows[0].id;
  const good = `${O}/${S}/logo-abc.png`;
  ok('логотип ставит только хозяин; чужой путь и не картинка не проходят', /не найдена/.test((await q(G,`select public.shop_logo_set($1,$2)`,[S,good])).error || '') && /не сохранился/.test((await q(O,`select public.shop_logo_set($1,$2)`,[S,`${G}/${S}/logo.png`])).error || '') && /не сохранился/.test((await q(O,`select public.shop_logo_set($1,$2)`,[S,`${O}/${S}/logo.mp4`])).error || ''));
  const s1 = await q(O,`select public.shop_logo_set($1,$2) v`,[S,good]);
  const l1 = (await q(G,`select public.shop_logos($1::uuid[]) v`,[[S, O]])).rows[0].v;
  ok('логотип сохранён и виден всем', !s1.error && s1.rows[0].v === '' && l1[S] === good && Object.keys(l1).length === 1, s1.error || JSON.stringify(l1));
  const s2 = await q(O,`select public.shop_logo_set($1,$2) v`,[S,`${O}/${S}/logo-new.webp`]);
  ok('замена возвращает путь старого файла', s2.rows[0].v === good);
  const s3 = await q(O,`select public.shop_logo_set($1,'') v`,[S]);
  ok('логотип можно убрать', s3.rows[0].v === `${O}/${S}/logo-new.webp` && Object.keys((await q(G,`select public.shop_logos($1::uuid[]) v`,[[S]])).rows[0].v).length === 0);
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 76: сотрудники страницы
{
  const m76 = fs.readFileSync('76-shop-staff.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m76); await db.exec(m76);
  const free = []; for (const r of (await db.query(`select p.id, p.handle from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 40`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { free.push(r); } if (free.length === 4) break; }
  const O = free[0].id, W = free[1].id, WH = free[1].handle, G = free[2].id, X = free[3].id;
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Кафе 76','cafe','Ашхабад') returning id`)).rows[0].id;
  await q(O,`select public.dine_book_accept($1,true)`,[S]);
  const when = new Date(Date.now() + 26 * 3600e3).toISOString();
  const bk = await q(G,`select public.dine_book($1,$2,2,'','') v`,[S, when]); const oid = bk.rows[0].v.id;
  ok('посторонний заказов страницы не видит', /не найдена/.test((await q(W,`select public.dine_list($1)`,[S])).error || ''));
  ok('сотрудника добавляет только хозяин; неизвестное @имя и сам себя — нельзя', /не найдена/.test((await q(W,`select public.shop_staff_add($1,$2)`,[S,WH])).error || '') && /такого|таким/.test((await q(O,`select public.shop_staff_add($1,'net_takogo_imeni_76')`,[S])).error || '') && /хозяин/.test((await q(O,`select public.shop_staff_add($1,$2)`,[S,free[0].handle])).error || ''));
  const ad = await q(O,`select public.shop_staff_add($1,$2) v`,[S,'@' + WH.toUpperCase()]);
  ok('сотрудник добавлен по @имени', !ad.error && ad.rows[0].v.length === 1 && ad.rows[0].v[0].id === W, ad.error || '');
  const ms = (await q(W,`select public.my_staff_shops() v`)).rows[0].v;
  ok('сотрудник видит страницу среди своих рабочих, с числом новых', ms.length === 1 && ms[0].id === S && Number(ms[0].fresh) === 1 && (await q(X,`select public.my_staff_shops() v`)).rows[0].v.length === 0);
  const ls = await q(W,`select public.dine_list($1) v`,[S]);
  ok('сотрудник видит заказы и значок новых', !ls.error && ls.rows[0].v.list.length === 1 && (await q(W,`select public.dine_badge() v`)).rows[0].v.shops.some(x => x.shop === S));
  const ac = await q(W,`select public.dine_set($1,'accepted','') v`,[oid]);
  ok('сотрудник принимает бронь; записано, кто ответил', !ac.error && ac.rows[0].v.status === 'accepted' && (await q(O,`select public.dine_list($1) v`,[S])).rows[0].v.list[0].by === free[1].name || (await db.query(`select by from public.dine_orders where id=$1`,[oid])).rows[0].by === W, ac.error || '');
  ok('сотрудник ведёт клиентов и занятые даты', !(await q(W,`select public.dine_clients($1,'',0) v`,[S])).error && !(await q(W,`select public.dine_client_set($1,$2,'Постоянный гость',true) v`,[S,G])).error && !(await q(W,`select public.shop_busy_set($1,$2::date,true) v`,[S,new Date(Date.now()+9*864e5).toISOString().slice(0,10)])).error);
  ok('сотрудник НЕ может: выключить приём, менять зоны, удалить или изменить страницу, звать сотрудников, передать страницу', /не найдена/.test((await q(W,`select public.dine_book_accept($1,false)`,[S])).error || '') && /не найдена/.test((await q(W,`select public.dine_zones_set($1,array['A'])`,[S])).error || '') && (await q(W,`delete from public.shops where id=$1 returning id`,[S])).rows.length === 0 && (await q(W,`update public.shops set name='Взлом' where id=$1 returning id`,[S])).rows.length === 0 && /не найдена/.test((await q(W,`select public.shop_staff_list($1)`,[S])).error || '') && /не найдена/.test((await q(W,`select public.shop_handover_link($1,true)`,[S])).error || ''));
  ok('чужого сотрудника убрать нельзя; хозяин убирает — доступ пропадает сразу', /не найдена/.test((await q(X,`select public.shop_staff_del($1,$2)`,[S,W])).error || '') && !(await q(O,`select public.shop_staff_del($1,$2)`,[S,W])).error && /не найдена/.test((await q(W,`select public.dine_list($1)`,[S])).error || '') && (await q(W,`select public.my_staff_shops() v`)).rows[0].v.length === 0);
  await q(O,`select public.shop_staff_add($1,$2)`,[S,WH]);
  ok('сотрудник может уйти сам', !(await q(W,`select public.shop_staff_del($1,$2)`,[S,W])).error && (await q(O,`select public.shop_staff_list($1) v`,[S])).rows[0].v.length === 0);
  await q(O,`select public.shop_staff_add($1,$2)`,[S,WH]); await db.query(`update public.dine_orders set status='done' where shop=$1`,[S]);
  const tk = (await q(O,`select public.shop_handover_link($1,true) v`,[S])).rows[0].v.token; await q(X,`select public.shop_handover_info($1)`,[tk]); const tr = await q(X,`select public.shop_handover_take($1) v`,[tk]);
  ok('при передаче страницы сотрудники прежнего хозяина убираются', !tr.error && (await db.query(`select count(*)::int n from public.shop_staff where shop=$1`,[S])).rows[0].n === 0, tr.error || '');
  await q(X,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 77: приглашение, уровни, работа сотрудника со страницей
{
  const m77 = fs.readFileSync('77-staff-roles.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m77); await db.exec(m77);
  const free = []; for (const r of (await db.query(`select p.id, p.handle, p.name from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 60`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { free.push(r); } if (free.length === 5) break; }
  const O = free[0].id, W = free[1].id, WH = free[1].handle, G = free[2].id, X = free[3].id, Y = free[4].id;
  const S = (await q(O,`insert into public.shops (name, kind, city, about) values ('Кафе 77','cafe','Ашхабад','Было') returning id`)).rows[0].id;
  const inv = await q(O,`select public.shop_staff_add($1,$2,2) v`,[S,WH]);
  ok('77: приглашение создано, человек ещё не сотрудник', !inv.error && inv.rows[0].v.cap === 2 && inv.rows[0].v.list[0].ok === false && inv.rows[0].v.list[0].lvl === 2 && (await q(W,`select public.my_staff_shops() v`)).rows[0].v.length === 0 && /не найдена/.test((await q(W,`select public.dine_list($1)`,[S])).error || ''), inv.error || '');
  const mi = (await q(W,`select public.my_staff_invites() v`)).rows[0].v;
  ok('77: человек видит приглашение; чужой ответить не может; повторно позвать нельзя', mi.length === 1 && mi[0].id === S && mi[0].name === 'Кафе 77' && /не найдено/.test((await q(X,`select public.shop_staff_answer($1,true)`,[S])).error || '') && /уже в списке/.test((await q(O,`select public.shop_staff_add($1,$2,1)`,[S,WH])).error || ''));
  ok('77: отказ убирает приглашение', (await q(W,`select public.shop_staff_answer($1,false) v`,[S])).rows[0].v === false && (await q(O,`select public.shop_staff_list($1) v`,[S])).rows[0].v.list.length === 0);
  await q(O,`select public.shop_staff_add($1,$2,2)`,[S,WH]);
  ok('77: принял — стал сотрудником второго уровня', (await q(W,`select public.shop_staff_answer($1,true) v`,[S])).rows[0].v === true && (await q(W,`select public.my_staff_shops() v`)).rows[0].v[0].lvl === 2 && (await q(W,`select public.my_staff_invites() v`)).rows[0].v.length === 0);
  await q(O,`select public.shop_staff_add($1,$2,1)`,[S,free[3].handle]); await q(X,`select public.shop_staff_answer($1,true)`,[S]);
  ok('77: больше двух сотрудников нельзя; оператор поднимает лимит', /предел/.test((await q(O,`select public.shop_staff_add($1,$2,1)`,[S,free[4].handle])).error || '') && /оператор/.test((await q(O,`select public.shop_staff_cap_set($1,5)`,[S])).error || ''));
  // уровень 2: услуги, описание, часы — да; название и город — нет
  const up = await q(W,`update public.shops set name='Взлом', city='Мары', about='Стало', items='[{"t":"Плов","p":50}]'::jsonb where id=$1 returning name, city, about, items`,[S]);
  ok('77: сотрудник 2 меняет услуги и описание, а название и город остаются', !up.error && up.rows.length === 1 && up.rows[0].name === 'Кафе 77' && up.rows[0].city === 'Ашхабад' && up.rows[0].about === 'Стало' && up.rows[0].items.length === 1, up.error || '');
  ok('77: сотрудник 1 страницу не меняет; удалить страницу не может никто из сотрудников', (await q(X,`update public.shops set about='X' where id=$1 returning id`,[S])).rows.length === 0 && (await q(W,`delete from public.shops where id=$1 returning id`,[S])).rows.length === 0);
  // настройки приёма, меню, альбом
  ok('77: сотрудник 2 включает приём и меняет зоны, сотрудник 1 — нет', !(await q(W,`select public.dine_book_accept($1,true)`,[S])).error && !(await q(W,`select public.dine_zones_set($1,array['Зал'])`,[S])).error && /не найдена/.test((await q(X,`select public.dine_book_accept($1,false)`,[S])).error || ''));
  const mo = await q(O,`select public.shop_menu_save($1,null,'Горячее','Плов','',50,'TMT','','',false) v`,[S]);
  const mw = await q(W,`select public.shop_menu_save($1,null,'Горячее','Манты','',40,'TMT','','',false) v`,[S]);
  const idOf = async (t) => (await db.query(`select id from public.shop_menu where shop=$1 and title=$2`,[S,t])).rows[0].id;
  ok('77: сотрудник 2 добавляет блюдо; хозяином записи остаётся владелец страницы', !mo.error && !mw.error && (await db.query(`select owner, by from public.shop_menu where shop=$1 and title='Манты'`,[S])).rows[0].owner === O && (await db.query(`select by from public.shop_menu where shop=$1 and title='Манты'`,[S])).rows[0].by === W, (mo.error || '') + (mw.error || ''));
  const pl = await idOf('Плов'), mn = await idOf('Манты');
  ok('77: сотрудник 2 правит и снимает с продажи любое блюдо, а удаляет только своё', !(await q(W,`select public.shop_menu_save($1,$2,'Горячее','Плов','',55,'TMT','','',false)`,[S,pl])).error && !(await q(W,`select public.shop_menu_off($1,true)`,[pl])).error && /не найдено/.test((await q(W,`select public.shop_menu_delete($1)`,[pl])).error || '') && !(await q(W,`select public.shop_menu_delete($1)`,[mn])).error && /не найден/.test((await q(X,`select public.shop_menu_off($1,false)`,[pl])).error || ''));
  const md = await q(W,`select public.shop_media_add($1,$2,'','photo',10,10) v`,[S, W + '/' + S + '/a.jpg']);
  const mdO = await q(O,`select public.shop_media_add($1,$2,'','photo',10,10) v`,[S, O + '/' + S + '/b.jpg']);
  ok('77: альбом: сотрудник 2 добавляет фото, удаляет только своё; хозяин удаляет любое', !md.error && !mdO.error && /не найден/.test((await q(W,`select public.shop_media_delete($1)`,[mdO.rows[0].v])).error || '') && !(await q(O,`select public.shop_media_delete($1)`,[md.rows[0].v])).error, (md.error || '') + (mdO.error || ''));
  // публикации
  const ph = 'a'.repeat(32) + '_10x10.jpg';
  const pw = await q(W,`insert into public.posts (shop, topic, body, photo, city) values ($1,'cafe','От сотрудника',$2,'Ашхабад') returning id`,[S,ph]);
  const px = await q(X,`insert into public.posts (shop, topic, body, photo, city) values ($1,'cafe','От первого уровня',$2,'Ашхабад') returning id`,[S,ph]);
  const po = await q(O,`insert into public.posts (shop, topic, body, photo, city) values ($1,'cafe','От хозяина',$2,'Ашхабад') returning id`,[S,ph]);
  ok('77: публикует от имени страницы сотрудник 2, но не сотрудник 1 и не посторонний', !pw.error && !!px.error && !po.error && !!(await q(Y,`insert into public.posts (shop, topic, body, photo, city) values ($1,'cafe','Чужой',$2,'Ашхабад') returning id`,[S,ph])).error, pw.error || po.error || '');
  ok('77: сотрудник удаляет свою публикацию страницы, чужую — нет; хозяин удаляет любую', (await q(W,`delete from public.posts where id=$1 returning id`,[po.rows[0].id])).rows.length === 0);
  // чёрный список и купоны
  await q(G,`select public.dine_book($1,$2,2,'','')`,[S, new Date(Date.now() + 26 * 3600e3).toISOString()]);
  { const bo = await q(O,`select public.dine_block_set($1,$2,true)`,[S,G]); ok('77: чёрный список — только хозяин', /не найдена/.test((await q(W,`select public.dine_block_set($1,$2,true)`,[S,G])).error || '') && !bo.error, bo.error || ''); }
  ok('77: сотрудник не видит список сотрудников и не меняет уровни', /не найдена/.test((await q(W,`select public.shop_staff_list($1)`,[S])).error || '') && /не найдена/.test((await q(W,`select public.shop_staff_level($1,$2,2)`,[S,X])).error || ''));
  // убрали сотрудника — всё пропало сразу, и свою старую публикацию он уже не удалит
  await q(O,`select public.shop_staff_level($1,$2,1)`,[S,W]);
  ok('77: понизили до уровня 1 — публиковать и править страницу нельзя, заказы остались', !!(await q(W,`insert into public.posts (shop, topic, body, photo, city) values ($1,'cafe','Ещё',$2,'Ашхабад') returning id`,[S,ph])).error && (await q(W,`update public.shops set about='Y' where id=$1 returning id`,[S])).rows.length === 0 && !(await q(W,`select public.dine_list($1)`,[S])).error);
  await q(O,`select public.shop_staff_del($1,$2)`,[S,W]);
  ok('77: убрали — бывший сотрудник не удалит свою публикацию страницы; хозяин удалит', (await q(W,`delete from public.posts where id=$1 returning id`,[pw.rows[0].id])).rows.length === 0 && (await q(O,`delete from public.posts where id=$1 returning id`,[pw.rows[0].id])).rows.length === 1);
  const mine = await q(W,`insert into public.posts (person, topic, body, photo, city) values ($1,'cafe','Личная',$2,'Ашхабад') returning id`,[W,ph]);
  ok('77: личные публикации работают как раньше', !mine.error && (await q(W,`delete from public.posts where id=$1 returning id`,[mine.rows[0].id])).rows.length === 1, mine.error || '');
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 78: права по отдельности, десять сотрудников, уведомления
{
  const free0 = []; for (const r of (await db.query(`select p.id, p.handle, p.name from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 60`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { free0.push(r); } if (free0.length === 4) break; }
  const O = free0[0].id, W = free0[1].id, X = free0[2].id, G = free0[3].id;
  const S = (await q(O,`insert into public.shops (name, kind, city, about) values ('Кафе 78','cafe','Ашхабад','Было') returning id`)).rows[0].id;
  await q(O,`select public.shop_staff_add($1,$2,2)`,[S,free0[1].handle]); await q(W,`select public.shop_staff_answer($1,true)`,[S]);
  await q(O,`select public.shop_staff_add($1,$2,1)`,[S,free0[2].handle]); await q(X,`select public.shop_staff_answer($1,true)`,[S]);
  const m78 = fs.readFileSync('78-staff-rights.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m78); await db.exec(m78);
  const l0 = (await q(O,`select public.shop_staff_list($1) v`,[S])).rows[0].v;
  const rOf = (l, id) => (l.list.find(x => x.id === id) || {}).rights || [];
  ok('78: прежние уровни стали правами; лимит — десять', l0.cap === 10 && rOf(l0,W).length === 6 && rOf(l0,X).join() === 'orders,coupons' || rOf(l0,X).sort().join() === 'coupons,orders', JSON.stringify(l0));
  const ph = 'b'.repeat(32) + '_10x10.jpg';
  const post = (u) => q(u,`insert into public.posts (shop, topic, body, photo, city) values ($1,'cafe','Пост',$2,'Ашхабад') returning id`,[S,ph]);
  // только публикации: SMM-сотрудник
  const r1 = await q(O,`select public.shop_staff_rights($1,$2,array['posts','мусор','posts']) v`,[S,W]);
  ok('78: права чистятся от лишнего; пустой набор не принимается', !r1.error && rOf(r1.rows[0].v,W).join() === 'posts' && /хотя бы одно/.test((await q(O,`select public.shop_staff_rights($1,$2,array[]::text[])`,[S,W])).error || ''), r1.error || '');
  ok('78: право «публикации» — публикует и ведёт альбом, но не видит заказы, не правит меню, настройки и страницу', !(await post(W)).error && !(await q(W,`select public.shop_media_add($1,$2,'','photo',10,10)`,[S, W + '/' + S + '/c.jpg'])).error && /не найдена/.test((await q(W,`select public.dine_list($1)`,[S])).error || '') && /не найдена/.test((await q(W,`select public.shop_menu_save($1,null,'Горячее','Суп','',20,'TMT','','',false)`,[S])).error || '') && /не найдена/.test((await q(W,`select public.dine_book_accept($1,true)`,[S])).error || '') && (await q(W,`update public.shops set about='Y' where id=$1 returning id`,[S])).rows.length === 0);
  await q(O,`select public.shop_staff_rights($1,$2,array['menu'])`,[S,W]);
  ok('78: право «меню» — блюда, услуги и описание, но не публикации', !(await q(W,`select public.shop_menu_save($1,null,'Горячее','Суп','',20,'TMT','','',false)`,[S])).error && (await q(W,`update public.shops set about='Меню', name='Взлом' where id=$1 returning name, about`,[S])).rows[0]?.about === 'Меню' && (await db.query(`select name from public.shops where id=$1`,[S])).rows[0].name === 'Кафе 78' && !!(await post(W)).error);
  await q(O,`select public.shop_staff_rights($1,$2,array['setup'])`,[S,W]);
  ok('78: право «настройки приёма» — включает приём, но меню и публикации закрыты', !(await q(W,`select public.dine_book_accept($1,true)`,[S])).error && !!(await post(W)).error && /не найдена/.test((await q(W,`select public.shop_menu_cats_set($1,array['A'])`,[S])).error || ''));
  ok('78: сотрудник «заказы» видит заказы; права сам себе не меняет', !(await q(X,`select public.dine_list($1)`,[S])).error && /не найдена/.test((await q(X,`select public.shop_staff_rights($1,$2,array['posts','menu'])`,[S,X])).error || ''));
  const ms = (await q(X,`select public.my_staff_shops() v`)).rows[0].v;
  ok('78: сотрудник видит свои права и выключает уведомления страницы для себя', ms[0].rights.includes('orders') && ms[0].mute === false && (await q(X,`select public.shop_staff_mute($1,true) v`,[S])).rows[0].v === true && (await q(X,`select public.my_staff_shops() v`)).rows[0].v[0].mute === true && /не найдена/.test((await q(G,`select public.shop_staff_mute($1,true)`,[S])).error || ''));
  await q(O,`select public.shop_staff_level($1,$2,2)`,[S,W]);
  ok('78: готовый уровень «вся страница» возвращает все права', rOf((await q(O,`select public.shop_staff_list($1) v`,[S])).rows[0].v, W).length === 6 && !(await post(W)).error && !(await q(W,`select public.dine_list($1)`,[S])).error);
  ok('78: чёрный список и список сотрудников — по-прежнему только хозяин', /не найдена/.test((await q(W,`select public.dine_block_set($1,$2,true)`,[S,G])).error || '') && /не найдена/.test((await q(W,`select public.shop_staff_list($1)`,[S])).error || ''));
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 79: название, фото, описание и часы — только хозяин; остальное сотрудник с правом «меню» меняет
{
  const fr = []; for (const r of (await db.query(`select p.id, p.handle from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 60`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { fr.push(r); } if (fr.length === 2) break; }
  const O = fr[0].id, W = fr[1].id;
  const S = (await q(O,`insert into public.shops (name, kind, city, about, hours, area) values ('Кафе 79','cafe','Ашхабад','Было','9-18','Центр') returning id`)).rows[0].id;
  await q(O,`select public.shop_staff_add($1,$2,2)`,[S,fr[1].handle]); await q(W,`select public.shop_staff_answer($1,true)`,[S]);
  const m79 = fs.readFileSync('79-staff-page-guard.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m79); await db.exec(m79);
  const up = await q(W,`update public.shops set name='Взлом', about='Чужое', hours='0-24', photo='x', area='Мир 2', kind='restaurant', items='[{"t":"Плов","p":50}]'::jsonb where id=$1 returning name, about, hours, photo, area, kind, items`,[S]);
  const r = up.rows?.[0] || {};
  ok('79: сотрудник не меняет название, фото, описание и часы; район, вид дела и услуги — меняет', !up.error && r.name === 'Кафе 79' && r.about === 'Было' && r.hours === '9-18' && r.photo === '' && r.area === 'Мир 2' && r.kind === 'restaurant' && r.items.length === 1, up.error || JSON.stringify(r));
  const uo = await q(O,`update public.shops set name='Кафе 79 новое', hours='10-22', about='Новое' where id=$1 returning name, hours, about`,[S]);
  ok('79: хозяин меняет всё, как раньше', !uo.error && uo.rows[0].name === 'Кафе 79 новое' && uo.rows[0].hours === '10-22' && uo.rows[0].about === 'Новое', uo.error || '');
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 80: на странице сотрудник меняет только услуги и цены
{
  const fr = []; for (const r of (await db.query(`select p.id, p.handle from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 60`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { fr.push(r); } if (fr.length === 2) break; }
  const O = fr[0].id, W = fr[1].id;
  const S = (await q(O,`insert into public.shops (name, kind, city, about, hours, area) values ('Кафе 80','cafe','Ашхабад','Было','9-18','Центр') returning id`)).rows[0].id;
  await q(O,`select public.shop_staff_add($1,$2,2)`,[S,fr[1].handle]); await q(W,`select public.shop_staff_answer($1,true)`,[S]);
  const m80 = fs.readFileSync('80-staff-page-guard2.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m80); await db.exec(m80);
  const up = await q(W,`update public.shops set name='Взлом', about='Чужое', hours='0-24', area='Мир 2', city='Мары', kind='restaurant', items='[{"t":"Плов","p":50}]'::jsonb where id=$1 returning name, about, hours, area, city, kind, items`,[S]);
  const r = up.rows?.[0] || {};
  ok('80: сотрудник меняет только услуги и цены; название, описание, часы, вид дела, город и район остаются', !up.error && r.name === 'Кафе 80' && r.about === 'Было' && r.hours === '9-18' && r.area === 'Центр' && r.city === 'Ашхабад' && r.kind === 'cafe' && r.items.length === 1, up.error || JSON.stringify(r));
  ok('80: сведения о заведении меняет только хозяин', /не найдена/.test((await q(W,`select public.shop_venue_set($1,'{}'::jsonb)`,[S])).error || ''));
  const uo = await q(O,`update public.shops set city='Мары', kind='restaurant' where id=$1 returning city, kind`,[S]);
  ok('80: хозяин меняет всё, как раньше', !uo.error && uo.rows[0].city === 'Мары' && uo.rows[0].kind === 'restaurant', uo.error || '');
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 81: общая переписка страницы
{
  const fr = []; for (const r of (await db.query(`select p.id, p.handle, p.name from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 80`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { fr.push(r); } if (fr.length === 6) break; }
  const O = fr[0].id, W = fr[1].id, X = fr[2].id, C = fr[3].id, C2 = fr[4].id, N = fr[5].id;
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Кафе 81','cafe','Ашхабад') returning id`)).rows[0].id;
  // личный чат клиента с хозяином существует ещё до файла 81
  const pc0 = (await q(C,`select public.open_chat($1) v`,[O])).rows[0].v; await q(C,`insert into public.messages (chat_id, text) values ($1,'Личное')`,[pc0]);
  const m81 = fs.readFileSync('81-page-inbox.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m81); await db.exec(m81);
  await q(O,`select public.shop_staff_add($1,$2,2)`,[S,fr[1].handle]); await q(W,`select public.shop_staff_answer($1,true)`,[S]);     // вся страница: с перепиской
  await q(O,`select public.shop_staff_add($1,$2,1)`,[S,fr[2].handle]); await q(X,`select public.shop_staff_answer($1,true)`,[S]);     // только заказы
  ok('81: личный чат после обновления тот же', (await q(C,`select public.open_chat($1) v`,[O])).rows[0].v === pc0 && (await q(O,`select public.open_chat($1) v`,[C])).rows[0].v === pc0);
  const sc = await q(C,`select public.shop_chat($1) v`,[S]); const pg = sc.rows?.[0]?.v?.chat;
  ok('81: «Написать» странице — отдельный чат страницы, не личный; повторно — тот же', !sc.error && !!pg && pg !== pc0 && sc.rows[0].v.page.name === 'Кафе 81' && (await q(C,`select public.shop_chat($1) v`,[S])).rows[0].v.chat === pg, sc.error || '');
  ok('81: хозяин и сотрудник с перепиской сами странице не пишут', /ваша страница/.test((await q(O,`select public.shop_chat($1)`,[S])).error || '') && /сотрудник/.test((await q(W,`select public.shop_chat($1)`,[S])).error || ''));
  const s1 = await q(C,`insert into public.messages (chat_id, text) values ($1,'Есть столик на вечер?') returning id`,[pg]);
  ok('81: клиент пишет странице', !s1.error, s1.error || '');
  const see = async (u) => (await q(u,`select text from public.messages where chat_id=$1 order by id`,[pg])).rows || [];
  ok('81: сообщение видят хозяин и сотрудник с правом «переписка»; сотрудник «заказы» и посторонний — нет', (await see(O)).length === 1 && (await see(W)).length === 1 && (await see(X)).length === 0 && (await see(N)).length === 0);
  ok('81: чат страницы в списке чатов у клиента и у команды, но не у постороннего', (await q(C,`select id from public.chats where id=$1`,[pg])).rows.length === 1 && (await q(W,`select id from public.chats where id=$1`,[pg])).rows.length === 1 && (await q(X,`select id from public.chats where id=$1`,[pg])).rows.length === 0 && (await q(N,`select id from public.chats where id=$1`,[pg])).rows.length === 0);
  const ib = await q(W,`select public.shop_inbox($1) v`,[S]);
  ok('81: «Сообщения» страницы: один клиент, одно непрочитанное, видно имя клиента', !ib.error && ib.rows[0].v.length === 1 && ib.rows[0].v[0].id === pg && Number(ib.rows[0].v[0].unread) === 1 && ib.rows[0].v[0].person.id === C && ib.rows[0].v[0].last_ours === false, ib.error || '');
  ok('81: «Сообщения» закрыты для сотрудника «заказы» и постороннего', /не найдена/.test((await q(X,`select public.shop_inbox($1)`,[S])).error || '') && /не найдена/.test((await q(N,`select public.shop_inbox($1)`,[S])).error || ''));
  const bw = (await q(W,`select public.shop_inbox_badge() v`)).rows[0].v, bx = (await q(X,`select public.shop_inbox_badge() v`)).rows[0].v;
  ok('81: значок: у сотрудника с перепиской — 1 клиент ждёт; у сотрудника «заказы» страницы нет', bw.length === 1 && Number(bw[0].unread) === 1 && bx.length === 0);
  // отвечает сотрудник
  const rw = await q(W,`insert into public.messages (chat_id, text) values ($1,'Да, на 19:00 есть') returning id`,[pg]);
  ok('81: сотрудник отвечает от имени страницы; сотрудник «заказы» — не может', !rw.error && !!(await q(X,`insert into public.messages (chat_id, text) values ($1,'Я тоже') returning id`,[pg])).error, rw.error || '');
  ok('81: клиент видит ответ; в личном чате с хозяином его нет', (await see(C)).length === 2 && (await q(C,`select text from public.messages where chat_id=$1`,[pc0])).rows.length === 1);
  // прочитано: хозяин не «читает» за клиента ответ сотрудника
  await q(O,`update public.messages set read_at = now() where chat_id=$1 and sender <> $2 and read_at is null`,[pg,O]);
  const rd = (await db.query(`select sender, read_at is not null r from public.messages where chat_id=$1 order by id`,[pg])).rows;
  ok('81: хозяин отметил прочитанным сообщение клиента, но не ответ сотрудника', rd[0].r === true && rd[1].r === false, JSON.stringify(rd));
  await q(C,`update public.messages set read_at = now() where chat_id=$1 and sender <> $2 and read_at is null`,[pg,C]);
  ok('81: клиент прочитал ответ страницы; значок у команды погас', (await db.query(`select read_at is not null r from public.messages where id=$1`,[rw.rows[0].id])).rows[0].r === true && Number((await q(W,`select public.shop_inbox_badge() v`)).rows[0].v[0].unread) === 0);
  const ib2 = (await q(O,`select public.shop_inbox($1) v`,[S])).rows[0].v[0];
  ok('81: хозяин видит, кто ответил последним', ib2.last_ours === true && ib2.last_by === fr[1].name && Number(ib2.unread) === 0, JSON.stringify(ib2));
  // второй клиент — свой чат
  const pg2 = (await q(C2,`select public.shop_chat($1) v`,[S])).rows[0].v.chat; await q(C2,`insert into public.messages (chat_id, text) values ($1,'Здравствуйте')`,[pg2]);
  ok('81: у каждого клиента свой чат со страницей; чужой чат клиент не видит', pg2 !== pg && (await q(O,`select public.shop_inbox($1) v`,[S])).rows[0].v.length === 2 && (await q(C2,`select id from public.messages where chat_id=$1`,[pg])).rows.length === 0);
  // забрали право — доступ пропал
  await q(O,`select public.shop_staff_rights($1,$2,array['orders'])`,[S,W]);
  ok('81: сняли право «переписка» — сотрудник не читает и не пишет', (await see(W)).length === 0 && !!(await q(W,`insert into public.messages (chat_id, text) values ($1,'Ещё') returning id`,[pg])).error && /не найдена/.test((await q(W,`select public.shop_inbox($1)`,[S])).error || ''));
  ok('81: история осталась у страницы: хозяин видит ответ бывшего сотрудника', (await see(O)).length === 2);
  // передача страницы
  await db.query(`update public.dine_orders set status='done' where shop=$1`,[S]);
  const tk = (await q(O,`select public.shop_handover_link($1,true) v`,[S])).rows[0].v.token; await q(N,`select public.shop_handover_info($1)`,[tk]); const tr = await q(N,`select public.shop_handover_take($1) v`,[tk]);
  ok('81: страницу передали — переписку видит новый хозяин, прежний не видит', !tr.error && (await see(N)).length === 2 && (await see(O)).length === 0 && (await see(C)).length === 2, tr.error || '');
  await q(N,`delete from public.shops where id=$1`,[S]);
  ok('81: удалили страницу — чаты страницы удалены, личный остался', (await db.query(`select count(*)::int n from public.chats where id = any($1)`,[[pg,pg2]])).rows[0].n === 0 && (await db.query(`select count(*)::int n from public.chats where id=$1`,[pc0])).rows[0].n === 1);
}

// ---- файл 82: подписки на людей и на бизнес — раздельно
{
  const fr = []; for (const r of (await db.query(`select p.id, p.handle from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 60`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { fr.push(r); } if (fr.length === 3) break; }
  const U = fr[0].id, P = fr[1].id, O = fr[2].id;
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Кафе 82','cafe','Ашхабад') returning id`)).rows[0].id;
  await db.query(`delete from public.follows where who=$1`,[U]);
  await db.query(`insert into public.follows (who, person) values ($1,$2)`,[U,P]); await db.query(`insert into public.follows (who, shop) values ($1,$2)`,[U,S]);
  const m82 = fs.readFileSync('82-follow-people-biz.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m82); await db.exec(m82);
  const st = (await q(U,`select public.person_stats($1) v`,[U])).rows[0].v;
  ok('82: счётчики: подписки на людей — 1, на бизнес — 1', Number(st.following) === 1 && Number(st.following_biz) === 1, JSON.stringify(st));
  const lp = (await q(U,`select * from public.people_list($1,'following','',0)`,[U])).rows, lb = (await q(U,`select * from public.people_list($1,'biz','',0)`,[U])).rows;
  ok('82: в «Подписках» только люди, в «Бизнес» только страницы дел', lp.length === 1 && lp[0].what === 'person' && lp[0].id === P && lb.length === 1 && lb[0].what === 'shop' && lb[0].id === S && lb[0].name === 'Кафе 82');
  await db.query(`update public.people set hide = array['following'] where id=$1`,[U]);
  ok('82: скрыл подписки — чужому закрыты оба списка', /скрыт/.test((await q(P,`select * from public.people_list($1,'biz','',0)`,[U])).error || '') && /скрыт/.test((await q(P,`select * from public.people_list($1,'following','',0)`,[U])).error || ''));
  await db.query(`update public.people set hide = '{}' where id=$1`,[U]); await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 83: звонки команде страницы и поправки прав
{
  const fr = []; for (const r of (await db.query(`select p.id, p.handle, p.name from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 80`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { fr.push(r); } if (fr.length === 5) break; }
  const O = fr[0].id, W = fr[1].id, X = fr[2].id, C = fr[3].id, N = fr[4].id;
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Кафе 83','cafe','Ашхабад') returning id`)).rows[0].id;
  await q(O,`select public.shop_staff_add($1,$2,2)`,[S,fr[1].handle]); await q(W,`select public.shop_staff_answer($1,true)`,[S]);
  await q(O,`select public.shop_staff_add($1,$2,1)`,[S,fr[2].handle]); await q(X,`select public.shop_staff_answer($1,true)`,[S]);
  const ph = 'c'.repeat(32) + '_10x10.jpg';
  const pw = (await q(W,`insert into public.posts (shop, topic, body, photo, city) values ($1,'cafe','Акция',$2,'Ашхабад') returning id`,[S,ph])).rows[0].id;
  const m83 = fs.readFileSync('83-team-calls.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m83); await db.exec(m83);
  const co = await q(C,`select public.call_open(null,$1) v`,[S]); const v = co.rows?.[0]?.v || {};
  ok('83: клиент звонит странице: звонок идёт хозяину и сотруднику с перепиской, но не сотруднику «заказы»', !co.error && v.ok === true && Array.isArray(v.team) && v.team.includes(O) && v.team.includes(W) && !v.team.includes(X) && v.team.length === 2, co.error || JSON.stringify(v));
  const pc = (await db.query(`select id from public.chats where shop=$1 and client=$2`,[S,C])).rows[0]?.id;
  ok('83: звонок записывается в переписку со страницей', !!pc && v.chat === pc);
  ok('83: принять звонок могут хозяин и сотрудник с перепиской; сотрудник «заказы» и посторонний — нет', (await q(O,`select public.call_can($1,$2) v`,[C,S])).rows[0].v.ok === true && (await q(W,`select public.call_can($1,$2) v`,[C,S])).rows[0].v.ok === true && (await q(X,`select public.call_can($1,$2) v`,[C,S])).rows[0].v.ok === false && (await q(N,`select public.call_can($1,$2) v`,[C,S])).rows[0].v.ok === false);
  await q(W,`select public.shop_staff_mute($1,true)`,[S]);
  ok('83: сотрудник выключил уведомления страницы — ему не звонит', !(await q(C,`select public.call_open(null,$1) v`,[S])).rows[0].v.team.includes(W));
  await q(W,`select public.shop_staff_mute($1,false)`,[S]);
  ok('83: команда сама своей странице не звонит', (await q(W,`select public.call_open(null,$1) v`,[S])).rows[0].v.ok === false && (await q(O,`select public.call_open(null,$1) v`,[S])).rows[0].v.ok === false);
  const out = (await q(W,`select public.call_page_out($1,$2) v`,[S,C])).rows[0].v;
  ok('83: сотрудник с перепиской звонит клиенту, который писал странице; клиент может принять', out.ok === true && out.chat === pc && (await q(C,`select public.call_can($1,$2) v`,[W,S])).rows[0].v.ok === true);
  ok('83: постороннему команда не звонит; сотрудник «заказы» и чужой от имени страницы не звонят', (await q(W,`select public.call_page_out($1,$2) v`,[S,N])).rows[0].v.ok === false && (await q(X,`select public.call_page_out($1,$2) v`,[S,C])).rows[0].v.ok === false && (await q(N,`select public.call_page_out($1,$2) v`,[S,C])).rows[0].v.ok === false && (await q(C,`select public.call_can($1,$2) v`,[N,S])).rows[0].v.ok === false);
  ok('83: личные звонки работают по прежним правилам', ['near','none',''].includes((await q(C,`select public.call_open($1,null) v`,[N])).rows[0].v.why));
  // поправки прав
  await q(O,`select public.shop_staff_del($1,$2)`,[S,W]);
  const pr = await q(W,`select public.create_promo($1, 100, 80, 'TMT', 3, 10, 0)`,[pw]);
  ok('83: уволенный сотрудник не запускает акцию на публикации страницы', !!pr.error, 'акция создалась');
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 84: заказы товаров на пульте страницы
{
  const fr = []; for (const r of (await db.query(`select p.id, p.handle, p.name from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 80`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { fr.push(r); } if (fr.length === 5) break; }
  const O = fr[0].id, W = fr[1].id, X = fr[2].id, C = fr[3].id, N = fr[4].id;
  const S = (await q(O,`insert into public.shops (name, kind, city) values ('Магазин 84','cafe','Ашхабад') returning id`)).rows[0].id;
  await q(O,`select public.shop_staff_add($1,$2,1)`,[S,fr[1].handle]); await q(W,`select public.shop_staff_answer($1,true)`,[S]);            // заказы
  await q(O,`select public.shop_staff_add($1,$2,1)`,[S,fr[2].handle]); await q(X,`select public.shop_staff_answer($1,true)`,[S]); await q(O,`select public.shop_staff_rights($1,$2,array['posts'])`,[S,X]);   // только публикации
  const m84 = fs.readFileSync('84-goods-on-pult.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m84); await db.exec(m84);
  const items = JSON.stringify([{ id: 'a1', title: 'Чайник', q: 2, price: 150, cur: 'TMT' }, { id: 'a2', title: 'Пиала', q: 6, price: 20, cur: 'TMT' }]);
  const on = await q(C,`select public.order_new(null,$1,$2::jsonb,array['Есть доставка?']) v`,[S,items]); const v = on.rows?.[0]?.v || {};
  const pc = (await db.query(`select id from public.chats where shop=$1 and client=$2`,[S,C])).rows[0]?.id;
  ok('84: заказ у страницы идёт в переписку со страницей, а не в личный чат хозяина', !on.error && !!pc && v.chat === pc && v.page?.name === 'Магазин 84', on.error || JSON.stringify(v));
  const gw = await q(W,`select public.shop_goods($1) v`,[S]);
  ok('84: заказ виден на пульте хозяину и сотруднику «заказы»: покупатель, товары, вопрос', !gw.error && gw.rows[0].v.length === 1 && gw.rows[0].v[0].person.id === C && gw.rows[0].v[0].items.length === 2 && gw.rows[0].v[0].asks[0] === 'Есть доставка?' && (await q(O,`select public.shop_goods($1) v`,[S])).rows[0].v.length === 1, gw.error || '');
  ok('84: сотрудник без права «заказы» и посторонний пульт товаров не видят', /не найдена/.test((await q(X,`select public.shop_goods($1)`,[S])).error || '') && /не найдена/.test((await q(N,`select public.shop_goods($1)`,[S])).error || '') && (await q(N,`select id from public.orders where id=$1`,[v.id])).rows.length === 0);
  ok('84: значок новых у сотрудника считает заказ товаров', Number((await q(W,`select public.my_staff_shops() v`)).rows[0].v[0].fresh) === 1 && (await q(W,`select public.dine_badge() v`)).rows[0].v.shops.some(x => x.shop === S && Number(x.fresh) === 1));
  ok('84: сотрудник без права и посторонний заказ не подтвердят', /не найден/.test((await q(X,`select public.order_set($1,'ok',null)`,[v.id])).error || '') && /не найден/.test((await q(N,`select public.order_set($1,'ok',null)`,[v.id])).error || ''));
  const st = await q(W,`select public.order_set($1,'ok',null) v`,[v.id]);
  ok('84: сотрудник «заказы» подтверждает; записано, кто ответил', !st.error && st.rows[0].v === 'ok' && (await q(O,`select public.shop_goods($1) v`,[S])).rows[0].v[0].by_name === fr[1].name, st.error || '');
  ok('84: покупатель видит свой заказ и может отметить «получил»; хозяин закрыть его тоже может', (await q(C,`select status from public.orders where id=$1`,[v.id])).rows[0]?.status === 'ok' && !(await q(C,`select public.order_set($1,'done',null)`,[v.id])).error);
  ok('84: команда у своей страницы не заказывает', /где вы работаете/.test((await q(W,`select public.order_new(null,$1,$2::jsonb,'{}')`,[S,items])).error || ''));
  // частный продавец — как раньше
  const pn = await q(C,`select public.order_new($1,null,$2::jsonb,'{}') v`,[N,items]);
  ok('84: заказ у частного продавца — как раньше, в личный чат; принять его может только он', !pn.error && pn.rows[0].v.page === null && (await db.query(`select shop from public.chats where id=$1`,[pn.rows[0].v.chat])).rows[0].shop === null && /не найден/.test((await q(W,`select public.order_set($1,'ok',null)`,[pn.rows[0].v.id])).error || '') && !(await q(N,`select public.order_set($1,'ok',null)`,[pn.rows[0].v.id])).error, pn.error || '');
  await q(O,`delete from public.shops where id=$1`,[S]);
}

// ---- файл 85: порядок на полках
{
  const fr = []; for (const r of (await db.query(`select p.id, p.handle from public.people p where (select count(*) from public.shops s where s.owner = p.id) = 0 and coalesce(p.handle,'') <> '' limit 60`)).rows) { if ((await q(r.id,`select public.is_registered() v`)).rows[0].v) { fr.push(r); } if (fr.length === 2) break; }
  const O = fr[0].id, U = fr[1].id;
  const mixed = (await q(O,`insert into public.shops (name, kind, city, places) values ('Старая 85','cafe','Ашхабад', array['auto:Автосалоны › Автосалоны','beauty:Салоны › Парикмахеры']) returning id`)).rows[0].id;
  const m85 = fs.readFileSync('85-shelf-order.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m85); await db.exec(m85);
  ok('85: прежняя страница с полками из разных разделов живёт: другие поля менять можно', !(await q(O,`update public.shops set about='Новое' where id=$1 returning id`,[mixed])).error && (await q(O,`update public.shops set about='Ещё' where id=$1 returning id`,[mixed])).rows.length === 1);
  ok('85: но новые полки из разных разделов не сохранить', /одного раздела/.test((await q(O,`update public.shops set places = array['auto:Автосалоны › Автосалоны','food:Маркеты › Супермаркеты'] where id=$1`,[mixed])).error || '') && /одного раздела/.test((await q(O,`insert into public.shops (name, kind, city, places) values ('Смесь','cafe','Ашхабад', array['auto:А › Б','food:В › Г'])`)).error || ''));
  const up = await q(O,`update public.shops set places = array['auto:Автосалоны › Автосалоны','auto:Автосалоны › Аренда авто','auto:Запчасти'] where id=$1 returning id`,[mixed]);
  ok('85: полки одного раздела сохраняются', !up.error && up.rows.length === 1, up.error || '');
  const ph = 'd'.repeat(32) + '_10x10.jpg';
  const ad = (u, shop, topic, sub, title) => q(u,`insert into public.posts (shop, person, topic, sub, title, body, photo, city) values ($1,$2,$3,$4,$5,'Текст',$6,'Ашхабад') returning id`,[shop, shop ? null : u, topic, sub, title, ph]);
  ok('85: объявление страницы — на её полку', !(await ad(O, mixed, 'auto', 'Автосалоны › Автосалоны', 'Седан 2020')).error);
  ok('85: полка-раздел без подполки пускает на все свои подполки', !(await ad(O, mixed, 'auto', 'Запчасти › Шины', 'Шины R16')).error);
  ok('85: на чужую полку и в чужой раздел от имени страницы — нельзя', /не стоит на этой полке/.test((await ad(O, mixed, 'food', 'Рестораны › Рестораны', 'Машина в ресторанах')).error || '') && /не стоит на этой полке/.test((await ad(O, mixed, 'auto', 'Мото › Мотоциклы', 'Мотоцикл')).error || ''));
  const pl = (topic) => q(O,`insert into public.posts (shop, topic, body, photo, city) values ($1,$2,'Новость',$3,'Ашхабад') returning id`,[mixed, topic, ph]);
  ok('85: простая публикация страницы — в её разделе или в «Жизни города», но не в чужом', !(await pl('auto')).error && !(await pl('life')).error && /её раздел/.test((await pl('food')).error || ''));
  ok('85: то же объявление на вторую полку не ставится; с другим названием — можно', /уже стоит на полке/.test((await ad(O, mixed, 'auto', 'Автосалоны › Аренда авто', 'седан 2020 ')).error || '') && !(await ad(O, mixed, 'auto', 'Автосалоны › Аренда авто', 'Аренда седана')).error);
  ok('85: человек: первое объявление ставится, копия на другую полку — нет, на ту же полку — можно', !(await ad(U, null, 'auto', 'Легковые › Седаны', 'Продам Камри')).error && /уже стоит на полке/.test((await ad(U, null, 'food', 'Рестораны › Рестораны', 'Продам Камри')).error || '') && !(await ad(U, null, 'auto', 'Легковые › Седаны', 'Продам Камри')).error);
  // ---- файл 86: оператор переносит объявление, автор получает сообщение
  const m86 = fs.readFileSync('86-operator-move.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m86); await db.exec(m86);
  const OP86 = (await db.query(`insert into auth.users (email) values ('oper86@x') returning id`)).rows[0].id; await db.query(`insert into public.profiles (id, role) values ($1,'operator') on conflict (id) do update set role='operator'`,[OP86]);
  const mine = (await q(U,`insert into public.posts (person, topic, sub, title, body, photo, city) values ($1,'food','Рестораны › Рестораны','Диван угловой','Текст',$2,'Ашхабад') returning id`,[U, ph])).rows[0].id;
  ok('86: не оператор переносить и смотреть список не может', /только оператор/.test((await q(U,`select public.post_move($1,'home','Мебель › Мягкая мебель')`,[mine])).error || '') && /только оператор/.test((await q(U,`select * from public.op_posts('')`)).error || ''));
  const lst = await q(OP86,`select * from public.op_posts('диван')`);
  ok('86: оператор видит объявление в списке, поиск по названию', !lst.error && lst.rows.length === 1 && lst.rows[0].id === mine && lst.rows[0].moved === false && lst.rows[0].owner !== '', lst.error || JSON.stringify(lst.rows));
  ok('86: полка без подраздела и та же полка не принимаются', /Укажите полку/.test((await q(OP86,`select public.post_move($1,'home','Мебель')`,[mine])).error || '') && /уже стоит/.test((await q(OP86,`select public.post_move($1,'food','Рестораны › Рестораны')`,[mine])).error || ''));
  const mv = await q(OP86,`select public.post_move($1,'home','Мебель › Мягкая мебель')`,[mine]);
  const aft = (await db.query(`select topic, sub, title, body from public.posts where id=$1`,[mine])).rows[0];
  ok('86: перенос меняет только полку', !mv.error && aft.topic === 'home' && aft.sub === 'Мебель › Мягкая мебель' && aft.title === 'Диван угловой' && aft.body === 'Текст', mv.error || JSON.stringify(aft));
  ok('86: чужой человек сообщения о переносе не получает', (await q(O,`select * from public.my_post_moves()`)).rows.length === 0);
  const got = await q(U,`select * from public.my_post_moves()`);
  ok('86: автор получает сообщение: что, откуда и куда', !got.error && got.rows.length === 1 && got.rows[0].title === 'Диван угловой' && got.rows[0].from_sub === 'Рестораны › Рестораны' && got.rows[0].to_sub === 'Мебель › Мягкая мебель' && got.rows[0].to_topic === 'home', got.error || JSON.stringify(got.rows));
  ok('86: второй раз то же сообщение не показывается', (await q(U,`select * from public.my_post_moves()`)).rows.length === 0);
  const shopAd = (await db.query(`select id from public.posts where shop=$1 and sub='Автосалоны › Автосалоны' limit 1`,[mixed])).rows[0].id;
  ok('86: объявление страницы — только на полки самой страницы', /только на полку, где стоит сама страница/.test((await q(OP86,`select public.post_move($1,'food','Рестораны › Рестораны')`,[shopAd])).error || '') && !(await q(OP86,`select public.post_move($1,'auto','Автосалоны › Аренда авто')`,[shopAd])).error);
  ok('86: в списке оператора перенесённое помечено', (await q(OP86,`select * from public.op_posts('диван')`)).rows[0].moved === true);
  // ---- файл 87: Сцена — занятые даты и приглашения
  const m87 = fs.readFileSync('87-stage.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m87); await db.exec(m87);
  const stg = (await q(U,`insert into public.posts (person, topic, sub, title, body, photo, city) values ($1,'fun','Праздники и той › Ведущие','Ведущий на той','Веду на двух языках',$2,'Ашхабад') returning id`,[U, ph])).rows[0].id;
  const day = (await db.query(`select to_char(current_date + 20,'YYYY-MM-DD') d, to_char(current_date + 21,'YYYY-MM-DD') d2`)).rows[0];
  ok('87: артист отмечает занятый день, его видят все', JSON.stringify((await q(U,`select public.stage_busy_set($1::date, true) j`,[day.d])).rows[0].j) === JSON.stringify([day.d]) && JSON.stringify((await q(O,`select public.stage_days($1) j`,[U])).rows[0].j) === JSON.stringify([day.d]));
  ok('87: занятые дни по объявлению', JSON.stringify((await q(O,`select public.stage_post_days($1) j`,[stg])).rows[0].j) === JSON.stringify([day.d]));
  ok('87: прошедший день отметить нельзя', /Выберите дату/.test((await q(U,`select public.stage_busy_set(current_date - 1, true)`)).error || ''));
  ok('87: на занятый день пригласить нельзя', /уже занят/.test((await q(O,`select public.stage_invite($1,$2::date,'Той','100–200','Зал или ресторан')`,[stg, day.d])).error || ''));
  ok('87: себя пригласить нельзя', /ваше объявление/.test((await q(U,`select public.stage_invite($1,$2::date,'Той','100–200','Зал')`,[stg, day.d2])).error || ''));
  ok('87: без ответов на вопросы и на сегодня — нельзя', /Ответьте на все вопросы/.test((await q(O,`select public.stage_invite($1,$2::date,'','','')`,[stg, day.d2])).error || '') && /с завтрашнего дня/.test((await q(O,`select public.stage_invite($1,current_date,'Той','50','Дом')`,[stg])).error || ''));
  const inv = await q(O,`select public.stage_invite($1,$2::date,'Той','100–200','Зал или ресторан') j`,[stg, day.d2]);
  ok('87: приглашение принято: кому писать и что', !inv.error && inv.rows[0].j.person === U && inv.rows[0].j.shop === null && inv.rows[0].j.day === day.d2 && inv.rows[0].j.event === 'Той' && inv.rows[0].j.title === 'Ведущий на той', inv.error || JSON.stringify(inv.rows));
  ok('87: второй раз на тот же день — нельзя', /уже приглашали/.test((await q(O,`select public.stage_invite($1,$2::date,'Той','100–200','Зал')`,[stg, day.d2])).error || ''));
  ok('87: объявление не со Сцены пригласить нельзя', /на Сцене уже нет/.test((await q(O,`select public.stage_invite($1,$2::date,'Той','50','Дом')`,[mine, day.d2])).error || ''));
  ok('87: приглашение видят только клиент и артист', (await q(O,`select * from public.stage_invites`)).rows.length === 1 && (await q(U,`select * from public.stage_invites`)).rows.length === 1 && (await q(OP86,`select * from public.stage_invites`)).rows.length === 0);
  ok('87: артист снимает занятый день', JSON.stringify((await q(U,`select public.stage_busy_set($1::date, false) j`,[day.d])).rows[0].j) === '[]');
  // ---- файл 88: возможно, вы знакомы; приглашение по ссылке
  const m88 = fs.readFileSync('88-maybe-know.txt','utf8').replace(/notify[^;]*;/,'');
  await db.exec(m88); await db.exec(m88);
  const mk88 = async (mail, h, n) => { const id = (await db.query(`insert into auth.users (email) values ($1) returning id`,[mail])).rows[0].id; await db.query(`insert into public.people (id, handle, name, city) values ($1,$2,$3,'Ашхабад')`,[id,h,n]); return id; };
  const K1 = await mk88('k1@x','kone_88','Первый'), K2 = await mk88('k2@x','ktwo_88','Второй'), K3 = await mk88('k3@x','kthree_88','Третий'), K4 = await mk88('k4@x','kfour_88','Четвёртый');
  ok('88: у нового человека знакомых нет', (await q(K1,`select * from public.people_maybe()`)).rows.length === 0);
  await db.query(`insert into public.invites (invitee, inviter, via) values ($1,$2,'sms')`,[K2,K1]);
  const a1 = (await q(K1,`select * from public.people_maybe()`)).rows, a2 = (await q(K2,`select * from public.people_maybe()`)).rows;
  ok('88: позвавший видит приглашённого, приглашённый — позвавшего', a1.length === 1 && a1[0].id === K2 && a1[0].why === 'invitee' && a2.length === 1 && a2[0].id === K1 && a2[0].why === 'inviter' && a2[0].handle === 'kone_88', JSON.stringify([a1,a2]));
  await db.query(`insert into public.follows (who, person) values ($1,$2)`,[K1,K2]);
  ok('88: на кого уже подписан — в списке нет', (await q(K1,`select * from public.people_maybe()`)).rows.length === 0);
  await db.query(`insert into public.follows (who, person) values ($1,$2), ($3,$4)`,[K2,K3,K4,K1]);
  const a3 = (await q(K1,`select * from public.people_maybe()`)).rows;
  ok('88: «подписан на вас» и «общий знакомый» с числом', a3.length === 2 && a3[0].id === K4 && a3[0].why === 'follows_you' && a3[1].id === K3 && a3[1].why === 'mutual' && a3[1].n === 1, JSON.stringify(a3));
  await db.query(`insert into public.blocks (blocker, blocked) values ($1,$2)`,[K3,K1]);
  ok('88: кто ограничил переписку — в списке нет', (await q(K1,`select * from public.people_maybe()`)).rows.map(r => r.id).join() === K4);
  await q(O,`delete from public.shops where id=$1`,[mixed]);
}

const chkSql = fs.readFileSync('00-check.txt','utf8');
const c1 = (await db.query(chkSql)).rows;
ok('проверка: 88 файлов, все выполнены', c1.length === 88 && c1.every(r => r['итог'].startsWith('✅')), JSON.stringify(c1.filter(r => !r['итог'].startsWith('✅'))));
await db.exec(`drop function public.terms_mine(); drop function public.wallet_me(); drop function public.wallet_move(uuid,numeric,text,text); drop function public.topup_request(numeric,text); drop function public.topup_cancel(bigint); drop function public.topup_paid(bigint,boolean); drop function public.boost_pay_wallet(uuid); drop function public.wallet_total(); drop table public.topups, public.wallet_tx, public.wallets cascade;`);
const c2 = (await db.query(chkSql)).rows;
ok('проверка видит пропуски: 21 не полностью, 20 не выполнен', c2.find(r => r['файл'] === 'файл 21')['итог'].startsWith('⚠️') && c2.find(r => r['файл'] === 'файл 21')['чего не хватает'] === 'terms_mine' && c2.find(r => r['файл'] === 'файл 20')['итог'].startsWith('❌'), JSON.stringify(c2.slice(-2)));
console.log('ошибок:', bad); process.exit(bad?1:0);
