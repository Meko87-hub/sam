// ДайФу: серверная функция уведомлений «notify».
// Работает внутри Supabase. Ключ доступа к базе (service_role) Supabase подставляет сюда сам —
// он никогда не попадает ни в приложение, ни в чат.
// Ключи для уведомлений функция создаёт при первом запуске и хранит в закрытой таблице push_keys.
//
// Запросы из приложения:
//   { op: 'key' }                                  → открытый ключ для подписки телефона
//   { op: 'send', chat, kind: 'msg' }              → «новое сообщение» собеседнику
//   { op: 'send', chat, kind: 'call', id, video }  → «входящий звонок» собеседнику
//   { op: 'test', id, delay }                      → проверочное уведомление самому себе
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const SITE = Deno.env.get('SAM_SITE') ?? 'https://meko87-hub.github.io/sam/';
const db = createClient(URL_, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

let cached: { public_key: string; private_key: string } | null = null;
async function keys() {
  if (cached) return cached;
  let { data } = await db.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await db.from('push_keys').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
    ({ data } = await db.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle());
  }
  if (!data) throw new Error('нет таблицы push_keys: выполните 19-push.txt');
  cached = data;
  return data;
}

function preview(kind: string, text: string) {
  if (kind === 'photo') return '📷 Фото';
  if (kind === 'voice') return '🎤 Голосовое сообщение';
  return (text || '').replace(/\s+/g, ' ').slice(0, 120);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const k = await keys();
    if (body.op === 'key') return reply({ key: k.public_key });

    // кто просит: проверяем вход по его ключу
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: who } = await db.auth.getUser(jwt);
    const me = who?.user;
    if (!me) return reply({ error: 'нужен вход' }, 401);

    // Проверка уведомлений: человек шлёт уведомление самому себе, сразу или с задержкой (чтобы успеть выключить экран).
    // В ответе видно, сколько телефонов подписано и принял ли сигнал сервис доставки каждого из них.
    if (body.op === 'test') {
      const wait = Math.max(0, Math.min(90, Number(body.delay) || 0));
      const id = String(body.id || '').slice(0, 40);
      const { data: mine } = await db.from('push_subs').select('endpoint, p256dh, auth').eq('person', me.id);
      const run = async () => {
        if (wait) await new Promise((r) => setTimeout(r, wait * 1000));
        webpush.setVapidDetails(SITE, k.public_key, k.private_key);
        const out: { host: string; code: number }[] = [];
        for (const s of mine || []) {
          let host = ''; try { host = new URL(s.endpoint).host; } catch (_) { host = '?'; }
          try {
            const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              JSON.stringify({ type: 'test', id, title: 'ДайФу: проверка уведомлений', body: 'Уведомление дошло до телефона.', tag: 'test', url: SITE }), { TTL: 600, urgency: 'high' });
            out.push({ host, code: r.statusCode || 201 });
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode || 0;
            if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
            out.push({ host, code });
          }
        }
        return out;
      };
      if (wait) {
        const bg = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
        if (bg && bg.waitUntil) { bg.waitUntil(run()); return reply({ test: true, subs: (mine || []).length, queued: wait }); }
      }
      return reply({ test: true, subs: (mine || []).length, results: await run() });
    }

    // Разослать одно уведомление нескольким людям
    const sendTo = async (ids: string[], payload: Record<string, unknown>) => {
      if (!ids.length) return 0;
      const { data: subs } = await db.from('push_subs').select('endpoint, p256dh, auth').in('person', ids.slice(0, 200));
      webpush.setVapidDetails(SITE, k.public_key, k.private_key);
      const res = await Promise.allSettled((subs || []).map((s: { endpoint: string; p256dh: string; auth: string }) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400, urgency: 'high' })
          .catch(async (e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); throw e; })));
      return res.filter((r) => r.status === 'fulfilled').length;
    };
    // Заявка в закрытый канал: сообщаем владельцу и администраторам. Только если заявка этого человека действительно есть.
    if (body.ask) {
      const { data: room } = await db.from('rooms').select('id, title, closed').eq('id', body.ask).maybeSingle();
      const { data: mine } = await db.from('room_asks').select('room').eq('room', body.ask).eq('person', me.id).maybeSingle();
      if (!room || room.closed || !mine) return reply({ sent: 0 });
      const { data: asker } = await db.from('people').select('name').eq('id', me.id).maybeSingle();
      const { data: adm } = await db.from('room_members').select('person').eq('room', room.id).in('role', ['owner', 'admin']);
      return reply({ sent: await sendTo((adm || []).map((x: { person: string }) => x.person),
        { type: 'msg', title: room.title, body: 'Заявка на вступление: ' + (asker?.name || 'новый человек'), tag: 'ask-' + room.id, url: SITE + '?r=' + room.id }) });
    }
    // Заявку одобрили: сообщаем человеку. Только от владельца или администратора и только тому, кто уже стал участником.
    if (body.accepted && body.person) {
      const { data: room } = await db.from('rooms').select('id, title, closed').eq('id', body.accepted).maybeSingle();
      const { data: boss } = await db.from('room_members').select('role').eq('room', body.accepted).eq('person', me.id).maybeSingle();
      const { data: who2 } = await db.from('room_members').select('joined_at').eq('room', body.accepted).eq('person', body.person).maybeSingle();
      if (!room || room.closed || !boss || (boss.role !== 'owner' && boss.role !== 'admin') || !who2 || Date.now() - new Date(who2.joined_at).getTime() > 120000) return reply({ sent: 0 });
      return reply({ sent: await sendTo([body.person], { type: 'msg', title: room.title, body: 'Заявка одобрена. Добро пожаловать!', tag: 'room-' + room.id, url: SITE + '?r=' + room.id }) });
    }

    // Заказ по меню: заведению — о новом заказе, гостю — об ответе заведения. Писать может только участник заказа.
    if (body.dine) {
      const { data: o } = await db.from('dine_orders').select('id, num, kind, shop, buyer, status, status_at').eq('id', body.dine).maybeSingle();
      if (!o) return reply({ sent: 0 });
      const { data: shop } = await db.from('shops').select('id, name, owner').eq('id', o.shop).maybeSingle();
      if (!shop) return reply({ error: 'нет такого заказа' }, 403);
      // Команда страницы: хозяин и сотрудники с правом «заказы». Уведомление получают все, кроме тех, кто выключил его для этой страницы.
      // Пока в базе нет файлов 77–78, запрос вернёт ошибку — тогда команда состоит из одного хозяина, как раньше.
      const st = await db.from('shop_staff').select('person, ok, rights, mute').eq('shop', shop.id);
      const crew = ((st.error ? [] : st.data) || []).filter((x: { ok: boolean; rights: string[] | null }) => x.ok && (x.rights || []).includes('orders'));
      const inTeam = me.id === shop.owner || crew.some((x: { person: string }) => x.person === me.id);
      const team = [shop.owner as string].concat(crew.filter((x: { mute: boolean }) => !x.mute).map((x: { person: string }) => x.person));
      if (me.id !== o.buyer && !inTeam) return reply({ error: 'нет такого заказа' }, 403);
      if (Date.now() - new Date(o.status_at).getTime() > 120000) return reply({ sent: 0 });
      if (me.id === o.buyer) {
        if (o.kind === 'appt') {
          if (o.status === 'cancelled') return reply({ sent: await sendTo(team, { type: 'msg', title: 'Запись отменена · ' + shop.name, body: 'Клиент отменил запись № ' + o.num + '.', tag: 'dine-' + o.id, url: SITE }) });
          if (o.status !== 'new') return reply({ sent: 0 });
          return reply({ sent: await sendTo(team, { type: 'msg', title: 'Новая запись · ' + shop.name, body: 'Запись № ' + o.num + '. Ответьте в течение часа.', tag: 'dine-' + o.id, url: SITE }) });
        }
        if (o.kind === 'event') {
          if (o.status === 'cancelled') return reply({ sent: await sendTo(team, { type: 'msg', title: 'Заявка отменена · ' + shop.name, body: 'Гость отменил заявку № ' + o.num + '.', tag: 'dine-' + o.id, url: SITE }) });
          if (o.status !== 'new') return reply({ sent: 0 });
          return reply({ sent: await sendTo(team, { type: 'msg', title: 'Заявка на мероприятие · ' + shop.name, body: 'Заявка № ' + o.num + '. Ответьте в течение суток.', tag: 'dine-' + o.id, url: SITE }) });
        }
        const tbl = o.kind === 'table';
        if (tbl && o.status === 'cancelled') return reply({ sent: await sendTo(team, { type: 'msg', title: 'Бронь отменена · ' + shop.name, body: 'Гость отменил бронь № ' + o.num + '.', tag: 'dine-' + o.id, url: SITE }) });
        if (o.status !== 'new') return reply({ sent: 0 });
        return reply({ sent: await sendTo(team, { type: 'msg', title: (tbl ? 'Бронь столика · ' : 'Новый заказ · ') + shop.name, body: (tbl ? 'Бронь № ' : 'Заказ № ') + o.num + '. Ответьте в течение 10 минут.', tag: 'dine-' + o.id, url: SITE }) });
      }
      if (o.kind === 'appt') {
        const at: Record<string, string> = { accepted: 'Запись подтверждена. Вас ждут!', declined: 'Записать на это время не получится.' };
        if (!at[o.status]) return reply({ sent: 0 });
        return reply({ sent: await sendTo([o.buyer], { type: 'msg', title: shop.name + ' · запись № ' + o.num, body: at[o.status], tag: 'dine-' + o.id, url: SITE }) });
      }
      if (o.kind === 'event') {
        const et: Record<string, string> = { accepted: 'Заведение готово принять вашу заявку. Откройте ответ.', declined: 'Заведение не может принять вашу заявку.' };
        if (!et[o.status]) return reply({ sent: 0 });
        return reply({ sent: await sendTo([o.buyer], { type: 'msg', title: shop.name + ' · заявка № ' + o.num, body: et[o.status], tag: 'dine-' + o.id, url: SITE }) });
      }
      const text: Record<string, string> = o.kind === 'table' ? { accepted: 'Бронь подтверждена. Вас ждут!', declined: 'Заведение не может принять бронь на это время.' } : { accepted: 'Заказ принят, готовится.', ready: 'Заказ готов.', declined: 'Заведение не может принять заказ.' };
      if (!text[o.status]) return reply({ sent: 0 });
      return reply({ sent: await sendTo([o.buyer], { type: 'msg', title: shop.name + (o.kind === 'table' ? ' · бронь № ' : ' · заказ № ') + o.num, body: text[o.status], tag: 'dine-' + o.id, url: SITE }) });
    }

    // Канал или группа: новая запись уходит всем участникам, кроме автора и тех, кто выключил звук.
    if (body.room) {
      const { data: room } = await db.from('rooms').select('id, kind, title, closed').eq('id', body.room).maybeSingle();
      const { data: mem } = await db.from('room_members').select('role').eq('room', body.room).eq('person', me.id).maybeSingle();
      if (!room || room.closed || !mem) return reply({ error: 'нет такого канала' }, 403);
      if (room.kind === 'channel' && mem.role !== 'owner' && mem.role !== 'admin') return reply({ error: 'в канале пишет владелец' }, 403);
      // уведомляем только о настоящей свежей записи этого человека: нельзя «звонить» участникам без записи
      const { data: post } = await db.from('room_posts').select('body, mtype, created_at').eq('room', room.id).eq('author', me.id).order('id', { ascending: false }).limit(1).maybeSingle();
      if (!post || Date.now() - new Date(post.created_at).getTime() > 120000) return reply({ sent: 0 });
      const { data: author } = await db.from('people').select('name').eq('id', me.id).maybeSingle();
      const text = post.body || (post.mtype === 'video' ? '🎬 Видео' : post.mtype === 'gif' ? 'GIF' : '📷 Фото');
      const payload = { type: 'msg', title: room.title, body: (room.kind === 'group' ? (author?.name || 'Участник') + ': ' : '') + String(text).slice(0, 140),
        tag: 'room-' + room.id, url: SITE + '?r=' + room.id };
      const { data: list } = await db.from('room_members').select('person').eq('room', room.id).eq('muted', false).neq('person', me.id).limit(5000);
      const ids = (list || []).map((x: { person: string }) => x.person);
      webpush.setVapidDetails(SITE, k.public_key, k.private_key);
      let sent = 0;
      for (let i = 0; i < ids.length; i += 200) {
        const { data: subs } = await db.from('push_subs').select('endpoint, p256dh, auth').in('person', ids.slice(i, i + 200));
        const res = await Promise.allSettled((subs || []).map((s: { endpoint: string; p256dh: string; auth: string }) =>
          webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400, urgency: 'high' })
            .catch(async (e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); throw e; })));
        sent += res.filter((r) => r.status === 'fulfilled').length;
      }
      return reply({ sent });
    }

    // только своему собеседнику
    const { data: chat } = await db.from('chats').select('*').eq('id', body.chat).maybeSingle();
    // Чат страницы дела (файл 81): клиент пишет странице — уведомление всей команде с правом «переписка»;
    // отвечает кто-то из команды — уведомление клиенту от имени страницы.
    if (chat && chat.shop) {
      const { data: pg } = await db.from('shops').select('id, name, owner').eq('id', chat.shop).maybeSingle();
      if (!pg) return reply({ sent: 0 });
      const st2 = await db.from('shop_staff').select('person, ok, rights, mute').eq('shop', pg.id);
      const crew2 = ((st2.error ? [] : st2.data) || []).filter((x: { ok: boolean; rights: string[] | null }) => x.ok && (x.rights || []).includes('chat'));
      const inTeam2 = me.id === pg.owner || crew2.some((x: { person: string }) => x.person === me.id);
      if (me.id !== chat.client && !inTeam2) return reply({ error: 'нет такого чата' }, 403);
      // Звонок: клиент звонит странице — телефон звонит у всей команды; команда звонит клиенту — у клиента, от имени страницы.
      if (body.kind === 'call') {
        const { data: cp } = await db.from('people').select('name').eq('id', me.id).maybeSingle();
        const icon = body.video ? '📹 Видеозвонок' : '📞 Звонок';
        const ids = me.id === chat.client
          ? [pg.owner as string].concat(crew2.filter((x: { mute: boolean }) => !x.mute).map((x: { person: string }) => x.person))
          : [chat.client as string];
        const title = me.id === chat.client ? icon + ' — ' + (cp?.name || 'Клиент') + ' → ' + pg.name : icon + ' — ' + pg.name;
        const { data: subs2 } = await db.from('push_subs').select('endpoint, p256dh, auth').in('person', ids.filter((x) => x !== me.id).slice(0, 200));
        webpush.setVapidDetails(SITE, k.public_key, k.private_key);
        const res2 = await Promise.allSettled((subs2 || []).map((s: { endpoint: string; p256dh: string; auth: string }) =>
          webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ type: 'call', title, body: 'Нажмите, чтобы ответить', tag: 'call-' + chat.id, url: SITE + '?call=' + chat.id, video: !!body.video }), { TTL: 40, urgency: 'high' })
            .catch(async (e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); throw e; })));
        return reply({ sent: res2.filter((r) => r.status === 'fulfilled').length });
      }
      const { data: last2 } = await db.from('messages').select('text, kind, created_at').eq('chat_id', chat.id).eq('sender', me.id).order('id', { ascending: false }).limit(1).maybeSingle();
      if (!last2 || Date.now() - new Date(last2.created_at).getTime() > 120000) return reply({ sent: 0 });
      const text2 = preview(last2.kind || 'text', last2.text || 'Новое сообщение');
      if (me.id === chat.client) {
        const { data: cl } = await db.from('people').select('name').eq('id', me.id).maybeSingle();
        const team2 = [pg.owner as string].concat(crew2.filter((x: { mute: boolean }) => !x.mute).map((x: { person: string }) => x.person));
        return reply({ sent: await sendTo(team2, { type: 'msg', title: (cl?.name || 'Клиент') + ' → ' + pg.name, body: text2, tag: 'chat-' + chat.id, url: SITE + '?box=' + pg.id }) });
      }
      return reply({ sent: await sendTo([chat.client], { type: 'msg', title: pg.name, body: text2, tag: 'chat-' + chat.id, url: SITE + '?chat=' + chat.id }) });
    }
    if (!chat || (chat.a !== me.id && chat.b !== me.id)) return reply({ error: 'нет такого чата' }, 403);
    const to = chat.a === me.id ? chat.b : chat.a;
    const { data: block } = await db.from('blocks').select('blocker').eq('blocker', to).eq('blocked', me.id).maybeSingle();
    if (block) return reply({ sent: 0 });

    const { data: person } = await db.from('people').select('name, handle').eq('id', me.id).maybeSingle();
    const name = person?.name || (person?.handle ? '@' + person.handle : 'Кто-то');

    let payload: Record<string, unknown>;
    let ttl = 86400;
    if (body.kind === 'call') {
      payload = { type: 'call', title: (body.video ? '📹 Видеозвонок' : '📞 Звонок') + ' — ' + name, body: 'Нажмите, чтобы ответить',
        tag: 'call-' + chat.id, url: SITE + '?call=' + chat.id, video: !!body.video };
      ttl = 40;
    } else {
      const { data: last } = await db.from('messages').select('text, kind').eq('chat_id', chat.id).eq('sender', me.id).order('id', { ascending: false }).limit(1).maybeSingle();
      payload = { type: 'msg', title: name, body: preview(last?.kind || 'text', last?.text || 'Новое сообщение'), tag: 'chat-' + chat.id, url: SITE + '?chat=' + chat.id };
    }

    const { data: subs } = await db.from('push_subs').select('endpoint, p256dh, auth').eq('person', to);
    webpush.setVapidDetails(SITE, k.public_key, k.private_key);
    let sent = 0;
    for (const s of subs || []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: ttl, urgency: 'high' });
        sent += 1;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); // телефон отписался
      }
    }
    return reply({ sent });
  } catch (e) {
    return reply({ error: String((e as Error).message || e) }, 500);
  }
});
