/* Связь с сервером. Всё, что приложение знает о сервере, собрано в этом файле:
   при переезде на другой сервер меняется только он. */
(function () {
  'use strict';
  var cfg = window.APP_CONFIG || {}, lib = window.supabase, client = null, userPromise = null;
  function make() {
    if (client || !lib || !cfg.serverUrl || !cfg.publicKey) { return client; }
    client = lib.createClient(cfg.serverUrl, cfg.publicKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'sam.session' } });
    return client;
  }
  /* функции в базе нет: SQL ещё не выполнен */
  function noFn(e) { return !!e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function|does not exist/i.test(e.message || '')); }
  /* вызов функции базы: число в ответ; нет функции — ошибка с пометкой noFn */
  function staffBox(d) { if (Array.isArray(d)) { return { cap: 10, old: true, list: d.map(function (m) { m.lvl = 1; m.ok = true; return m; }) }; } return { cap: (d && d.cap) || 2, old: false, list: (d && d.list) || [] }; }
  function rpcN(name, args) { return ready().then(function () { return client.rpc(name, args); }).then(function (r) { if (r.error) { if (noFn(r.error)) { var e = new Error('нужно обновление базы'); e.noFn = true; throw e; } fail(r.error); } return r.data; }); }
  /* сервер пускает писать только зарегистрированных: ловим его отказ в одном месте и зовём окно входа */
  function needReg(error) {
    var m = String((error && error.message) || '');
    function call() { try { window.dispatchEvent(new Event('sam:needreg')); } catch (x) { /* старый браузер */ } }
    if (/Сначала зарегистрируйтесь/.test(m)) { call(); return true; }
    /* загрузка файла отклонена правилом: проверяем, не в регистрации ли дело */
    if (/row-level security/i.test(m) && api && api.isRegistered) { api.isRegistered().then(function (v) { if (v === false) { call(); } }); }
    return false;
  }
  function fail(error) { needReg(error); var e = new Error(error && error.message ? error.message : String(error)); e.code = error && error.code; throw e; }
  /* Запись на устройстве есть, а на сервере её удалили: один раз за запуск спрашиваем сервер, не мешая открытию.
     Если записи нет — выходим и открываем приложение заново уже без неё. Нет связи — ничего не трогаем. */
  var checked = false;
  function goneErr(e) { return /user_not_found|session_not_found|sub claim|does not exist|bad_jwt/i.test(String((e && e.code) || '') + ' ' + String((e && e.message) || '')); }
  function alive() {
    if (checked || !client.auth.getUser) { return; }
    checked = true;
    client.auth.getUser().then(function (u) {
      if (!u || !u.error || !goneErr(u.error)) { return; }
      var again = function () { userPromise = null; try { if (sessionStorage.getItem('sam.gone') === '1') { return; } sessionStorage.setItem('sam.gone', '1'); } catch (x) { return; } window.location.reload(); };
      client.auth.signOut({ scope: 'local' }).then(again, again);
    }, function () {});
  }
  /* Вход: если устройство уже знакомо серверу, берём прежнюю учётную запись; иначе заводим новую без регистрации. */
  function ready() {
    if (!make()) { return Promise.reject(new Error('Сервер не настроен')); }
    if (!userPromise) {
      userPromise = client.auth.getSession().then(function (r) {
        if (r.error) { fail(r.error); }
        if (r.data && r.data.session) { alive(); return r.data.session.user; }
        return client.auth.signInAnonymously().then(function (s) { if (s.error) { fail(s.error); } return s.data.user; });
      }).catch(function (e) { userPromise = null; throw e; });
    }
    return userPromise;
  }
  function rows(q) { return q.then(function (r) { if (r.error) { fail(r.error); } return r.data || []; }); }
  function one(q) { return rows(q).then(function (list) { return list[0] || null; }); }

  /* Страницы для работы читаем с адресом. Если база ещё без адреса, читаем по-старому: приложение работает в обоих случаях. */
  var SHOP = 'id, created_at, name, kind, items, city, area, mode, about, hours, photo', ADDR = ', street, mark, lat, lng', CTRY = ', country', PLC = ', places', addrOk = true, ctryOk = true, plcOk = true, adsOk = true, videoOk = true, picsOk = true;
  function noCol(e) { return /PGRST204|42703|column|schema cache/i.test(String((e && e.code) || '') + ' ' + String((e && e.message) || '')); }
  function shopSel() {
    var make = function (cols) { return client.from('shops').select(cols); }, cols = function () { return SHOP + (addrOk ? ADDR : '') + (ctryOk ? CTRY : '') + (plcOk ? PLC : ''); }, steps = [];
    var api = { then: function (ok, bad) {
      var run = function (b) { steps.forEach(function (st) { b = b[st[0]].apply(b, st[1]); }); return b; };
      /* база ещё без страны (файл 56) или без адреса (файл 10): читаем без этих столбцов */
      return run(make(cols())).then(function (r) { if (r.error && plcOk && noCol(r.error)) { plcOk = false; return run(make(cols())); } return r; })
        .then(function (r) { if (r.error && ctryOk && noCol(r.error)) { ctryOk = false; return run(make(cols())); } return r; })
        .then(function (r) { if (r.error && addrOk && noCol(r.error)) { addrOk = false; return run(make(cols())); } return r; }).then(ok, bad);
    } };
    ['in', 'order', 'limit', 'eq'].forEach(function (m) { api[m] = function () { steps.push([m, arguments]); return api; }; });
    return api;
  }
  var api = window.APP_SERVER = {
    available: function () { return !!make(); },
    ready: ready,
    client: function () { return make(); },
    professionsCount: function () {
      return make().from('professions').select('id', { count: 'exact', head: true }).then(function (r) { if (r.error) { fail(r.error); } return r.count; });
    },
    profile: function () { return ready().then(function (u) { return one(client.from('profiles').select('*').eq('id', u.id)); }); },
    createRequest: function (d) {
      return ready().then(function () {
        return one(client.from('requests').insert({ profession: d.cat, text: d.text, when_pref: d.when, place: d.place || '', lat: d.geo ? d.geo.lat : null, lon: d.geo ? d.geo.lon : null, region: d.region || 'tm' }).select());
      });
    },
    myRequests: function () { return ready().then(function (u) { return rows(client.from('requests').select('*').eq('user_id', u.id).order('created_at', { ascending: false })); }); },
    offersFor: function (requestId) { return ready().then(function () { return rows(client.from('offers').select('*').eq('request_id', requestId).order('created_at')); }); },
    update: function (requestId, patch) { return ready().then(function () { return one(client.from('requests').update(patch).eq('id', requestId).select()); }); },
    /* Вместе с запросом удаляются и его фото. */
    remove: function (requestId) {
      return ready().then(function () { return one(client.from('requests').select('*').eq('id', requestId)); }).then(function (row) {
        var paths = row && row.photos ? row.photos : [];
        var files = paths.length ? client.storage.from('request-photos').remove(paths).then(function () {}, function () {}) : Promise.resolve();
        return files.then(function () { return rows(client.from('requests').delete().eq('id', requestId).select()); });
      });
    },
    /* ---------- люди и чат ---------- */
    myId: function () { return ready().then(function (u) { return u.id; }); },
    myCard: function () { return ready().then(function (u) { return one(client.from('people').select('*').eq('id', u.id)); }); },
    /* Сохранить свою карточку: первая запись создаёт её, следующие обновляют. */
    saveCard: function (d) {
      var row = { handle: d.handle, name: d.name, about: d.about || '', city: d.city || '', photo: d.photo || '', tags: d.tags || [] };
      return ready().then(function (u) {
        return one(client.from('people').update(row).eq('id', u.id).select('id')).then(function (done) {
          return done || one(client.from('people').insert(row).select('id'));
        });
      });
    },
    handleFree: function (handle) {
      return ready().then(function (u) { return one(client.from('people').select('id').eq('handle', handle)).then(function (row) { return !row || row.id === u.id; }); });
    },
    seen: function () { return ready().then(function (u) { return client.from('people').update({ seen_at: new Date().toISOString() }).eq('id', u.id); }).then(function () {}); },
    /* Номера людей: { id: [номер, 'founder' | 'plain'] } (файл базы 47) */
    /* Звонки по правилам «кто может мне звонить» (файл базы 48). Нет файла — ошибка с noFn. */
    callOpen: function (person, shop) { return rpcN('call_open', { pperson: person || null, pshop: shop || null }); },
    /* команда страницы звонит клиенту (файл 83) */
    callPageOut: function (shop, clientId) { return rpcN('call_page_out', { pshop: shop, pclient: clientId }); },
    callCan: function (from, shop) { return rpcN('call_can', { pfrom: from, pshop: shop || null }); },
    callList: function (people, shops) { return rpcN('call_list', { ppeople: people || [], pshops: shops || [] }).then(function (r) { return r || { people: [], shops: [] }; }); },
    callRules: function () { return rpcN('call_rules_mine', {}); },
    /* Часы звонков страницы дела (файл базы 51) */
    callInfo: function (shop) { return rpcN('shop_call_info', { pshop: shop }); },
    callHoursSet: function (shop, from, to, days, tz) { return rpcN('call_hours_set', { pshop: shop, pfrom: from || '', pto: to || '', pdays: days || [], ptz: tz || null }); },
    callQuietSet: function (from, to, tz) { return rpcN('call_quiet_set', { pfrom: from || '', pto: to || '', ptz: tz || null }); },
    callFamilySet: function (person, on) { return rpcN('call_family_set', { pperson: person, pon: !!on }); },
    callRuleSet: function (shop, rule) { return rpcN('call_rule_set', { pshop: shop || null, prule: rule }); },
    shopChat: function (shop) { return rpcN('shop_chat', { pshop: shop }); },
    /* «Сообщения» страницы (файл 81): переписки клиентов со страницей и сколько из них ждут ответа */
    shopInbox: function (shop) { return rpcN('shop_inbox', { s: shop }).then(function (l) { return l || []; }); },
    shopInboxBadge: function () { return rpcN('shop_inbox_badge', {}).then(function (l) { return l || []; }); },
    /* Журнал звонков: записи «звонок» из моих переписок. Запись делает тот, кто звонил, поэтому чужая — входящий. */
    callLog: function () {
      var self = this;
      return ready().then(function (u) {
        return Promise.all([rows(client.from('messages').select('id, chat_id, sender, created_at, meta').eq('kind', 'call').order('created_at', { ascending: false }).limit(80)), self.chats()]).then(function (r) {
          var by = {}; r[1].forEach(function (c) { by[c.id] = c.other; });
          return r[0].filter(function (m) { return by[m.chat_id]; }).map(function (m) { var x = m.meta || {}; return { id: m.id, at: m.created_at, out: m.sender === u.id, missed: !!x.missed, video: !!x.video, dur: x.dur || 0, shop: x.shop || '', shopName: x.shopName || '', other: by[m.chat_id] }; });
        });
      });
    },
    /* Витрина красивых номеров (файл базы 52) */
    numShop: function (q, tier, off) { return rpcN('num_shop_list', { pq: q || '', ptier: tier || '', poff: off || 0 }); },
    numShopWant: function (num) { return rpcN('num_shop_want', { pnum: num }); },
    numShopCancel: function () { return rpcN('num_shop_cancel', {}); },
    /* Мои номера и перенос именного номера по коду с почты (файл базы 50) */
    myNumbers: function () { return rpcN('my_numbers', {}); },
    numberClaim: function (num) { return rpcN('number_claim', { pnum: num }); },
    numberAttach: function (num, shop) { return rpcN('number_attach', { pnum: num, pshop: shop }); },
    numberDetach: function (shop) { return rpcN('number_detach', { pshop: shop }); },
    shopNumOffer: function (shop) { return rpcN('shop_num_offer', { pshop: shop }); },
    shopNumWant: function (shop) { return rpcN('shop_num_want', { pshop: shop }); },
    numberToMe: function (num) { return rpcN('number_to_me', { pnum: num }); },
    numberOffMe: function () { return rpcN('number_off_me', {}); },
    /* Номера страниц дел (файл базы 49) */
    shopNumbersOf: function (ids) { return rpcN('shop_numbers_of', { pids: ids || [] }).then(function (r) { return r || {}; }); },
    shopNumbersMine: function () { return rpcN('shop_numbers_mine', {}); },
    shopNumberFind: function (num) { return rpcN('shop_number_find', { pnum: String(num || '').replace(/\D/g, '') }).then(function (r) { return r || []; }).catch(function (e) { if (e && e.noFn) { return []; } throw e; }); },
    numbersOf: function (ids) { return rpcN('numbers_of', { pids: ids || [] }).then(function (r) { return r || {}; }); },
    /* Человек по номеру: все 12 цифр, 7 личных (в своём городе) или короткий особый номер; иначе null */
    numberFind: function (num) { return rpcN('number_find', { pnum: String(num || '').replace(/\D/g, '') }); },
    findPeople: function (text) {
      var digits = String(text || '').replace(/[\s\-()]/g, '');
      if (/^\d{3,}$/.test(digits)) { return ([5, 6, 7, 8, 9, 12].indexOf(digits.length) >= 0) ? this.numberFind(digits).then(function (p) { return p ? [p] : []; }) : Promise.resolve([]); }
      var q = String(text || '').toLowerCase().replace(/^@/, '').replace(/[^a-zа-яё0-9_ ]/g, '').trim().slice(0, 30);
      if (q.length < 2) { return Promise.resolve([]); }
      return ready().then(function (u) {
        return rows(client.from('people').select('id, handle, name, city, about, photo, tags, seen_at').or('handle.ilike.' + q + '%,name.ilike.%' + q + '%').neq('id', u.id).order('handle').limit(20));
      });
    },
    person: function (id) { return ready().then(function () { return one(client.from('people').select('id, handle, name, city, about, photo, tags, seen_at').eq('id', id)); }); },
    /* Заказ из корзины: seller — { kind: 'shop' | 'man', id }. Возвращает { id, chat, person }. Нужен файл базы 45. */
    /* заказ из корзины с доставкой (файл 96): зону и цену ставит база */
    orderDeliver: function (shop, items, asks, addr) { return rpcN('order_deliver', { pshop: shop, pitems: items, pasks: asks || [], a: addr }); },
    orderNew: function (seller, items, asks) { return rpcN('order_new', { pseller: seller.kind === 'shop' ? null : seller.id, pshop: seller.kind === 'shop' ? seller.id : null, pitems: items, pasks: asks || [] }); },
    /* Оценка продавца покупателем по выполненному заказу (файл базы 46). */
    orderRate: function (id, stars, note) { return rpcN('order_rate', { pid: id, pstars: stars, pnote: note || null }); },
    /* Рейтинги людей и страниц: { people: { id: [средняя, сколько] }, shops: { … } } */
    ratingsFor: function (people, shops) { return rpcN('ratings_for', { ppeople: people || [], pshops: shops || [] }).then(function (r) { return r || { people: {}, shops: {} }; }); },
    /* заказы товаров страницы для пульта (файл 84) */
    /* Сцена (файл 87): занятые дни артиста и приглашение на праздник */
    stageDays: function (post) { return rpcN('stage_post_days', { ppost: post }).then(function (l) { return l || []; }); },
    stageBusySet: function (day, on) { return rpcN('stage_busy_set', { d: day, v: !!on }).then(function (l) { return l || []; }); },
    stageInvite: function (post, d) { return rpcN('stage_invite', { ppost: post, pday: d.day, pevent: d.event, pguests: d.guests, pplace: d.place }); },
    myPostMoves: function () { return rpcN('my_post_moves', {}).then(function (l) { return l || []; }); },
    shopGoods: function (shop) { return rpcN('shop_goods', { s: shop }).then(function (l) { return l || []; }); },
    orderSet: function (id, status, reply) { return rpcN('order_set', { pid: id, pstatus: status, preply: reply || null }); },
    /* Заказы по номерам — для карточек в чате. Чужие заказы сервер не отдаёт. */
    orders: function (ids) { return ready().then(function () { return rows(client.from('orders').select('*').in('id', ids)); }).catch(function (e) { if (noCol(e) || /PGRST205|does not exist/i.test(String(e && e.code) + ' ' + String(e && e.message))) { e.noFn = true; } throw e; }); },
    /* Все мои заказы (покупки и продажи) и страницы вторых сторон: { orders: [], people: { id: человек } } */
    ordersMine: function () {
      return ready().then(function (u) {
        return rows(client.from('orders').select('*').order('created_at', { ascending: false }).limit(100)).then(function (list) {
          var ids = []; list.forEach(function (o) { [o.buyer, o.seller].forEach(function (x) { if (x !== u.id && ids.indexOf(x) < 0) { ids.push(x); } }); });
          if (!ids.length) { return { orders: list, people: {} }; }
          return rows(client.from('people').select('id, handle, name, city, about, photo, tags, seen_at').in('id', ids)).then(function (pp) { var map = {}; pp.forEach(function (p) { map[p.id] = p; }); return { orders: list, people: map }; });
        });
      }).catch(function (e) { if (noCol(e) || /PGRST205|does not exist/i.test(String(e && e.code) + ' ' + String(e && e.message))) { e.noFn = true; } throw e; });
    },
    openChat: function (otherId) {
      return ready().then(function () { return client.rpc('open_chat', { other: otherId }); }).then(function (r) { if (r.error) { fail(r.error); } return r.data; });
    },
    /* Список чатов: собеседник, последняя строка и число непрочитанных. */
    chats: function () {
      return ready().then(function (u) {
        return rows(client.from('chats').select('*').order('last_at', { ascending: false }).limit(100)).then(function (list) {
          /* чаты страниц (файл 81): клиент видит свой чат со страницей под её названием; чаты, где я отвечаю от имени страницы, живут в «Сообщениях» страницы */
          list = list.filter(function (c) { return !c.shop || c.client === u.id; });
          if (!list.length) { return []; }
          var others = list.filter(function (c) { return !c.shop; }).map(function (c) { return c.a === u.id ? c.b : c.a; });
          var sids = list.filter(function (c) { return c.shop; }).map(function (c) { return c.shop; });
          return Promise.all([
            others.length ? rows(client.from('people').select('id, handle, name, city, about, photo, tags, seen_at').in('id', others)) : [],
            rows(client.from('messages').select('chat_id').is('read_at', null).neq('sender', u.id).limit(1000)),
            sids.length ? rows(shopSel().in('id', sids)).catch(function () { return []; }) : []
          ]).then(function (res) {
            var who = {}, unread = {}, pg = {};
            res[0].forEach(function (p) { who[p.id] = p; });
            res[1].forEach(function (m) { unread[m.chat_id] = (unread[m.chat_id] || 0) + 1; });
            res[2].forEach(function (s) { pg[s.id] = s; });
            return list.map(function (c) {
              if (c.shop) { var sp = pg[c.shop] || {}; return { id: c.id, other: { id: 'shop:' + c.shop, shop: c.shop, isShop: true, handle: '', name: sp.name || 'Страница дела', photo: /^(https?:|data:)/.test(sp.photo || '') ? sp.photo : '' }, lastText: c.last_text, lastAt: c.last_at, lastMine: c.last_sender === u.id, unread: unread[c.id] || 0 }; }
              var o = c.a === u.id ? c.b : c.a;
              return { id: c.id, other: who[o] || { id: o, handle: '', name: 'Человек', photo: '' }, lastText: c.last_text, lastAt: c.last_at, lastMine: c.last_sender === u.id, unread: unread[c.id] || 0 };
            });
          });
        });
      });
    },
    /* Удалить чат у себя: переписка пропадает только у меня, у собеседника остаётся. Нет функции в базе — ошибка с noFn. */
    deleteChat: function (chatId) { return rpcN('chat_delete', { c: chatId }); },
    /* ---------- регистрация: номер или почта привязываются к этой же учётной записи ---------- */
    /* Человек вошёл не гостем: номер или почта подтверждены кодом. */
    registered: function () {
      if (!make()) { return Promise.resolve(false); }
      return client.auth.getSession().then(function (r) { var u = r.data && r.data.session && r.data.session.user; return !!(u && !u.is_anonymous && (u.phone || u.email)); }).catch(function () { return false; });
    },
    /* Отправить код. Номер или почта уже есть у другой записи — это вход в неё с нового устройства. */
    authStart: function (kind, value) {
      function err(e) { var x = new Error((e && e.message) || 'ошибка'); x.code = e && e.code; x.noProvider = /provider|disabled|not.?authori[sz]ed|unsupported|sms_send_failed|smtp|error sending|not enabled|signups not allowed/i.test(String(x.message) + ' ' + String(x.code || '')); x.wait = /rate|too many|seconds|over_.*limit/i.test(String(x.message) + ' ' + String(x.code || '')); return x; }
      /* Запись на устройстве есть, а на сервере её уже нет (удалена): выходим, заводим новую и пробуем ещё раз. */
      function gone(e) { return /user_not_found|session_not_found|sub claim|does not exist|bad_jwt/i.test(String((e && e.code) || '') + ' ' + String((e && e.message) || '')); }
      function fresh() { userPromise = null; return client.auth.signOut({ scope: 'local' }).then(ready, ready); }
      function go(again) { return ready().then(function () {
        var attrs = {}; attrs[kind] = value;
        return client.auth.updateUser(attrs).then(function (r) {
          if (!r.error) { return { mode: 'link' }; }
          if (!again && gone(r.error)) { return fresh().then(function () { return go(true); }); }
          if (/already|exists|registered|taken/i.test(String(r.error.message) + ' ' + String(r.error.code || ''))) {
            /* почта уже занята: письмо не тратим, человек войдёт по паролю */
            if (kind === 'email') { return { mode: 'exists' }; }
            var o = kind === 'phone' ? { phone: value, options: { shouldCreateUser: false } } : { email: value, options: { shouldCreateUser: false } };
            return client.auth.signInWithOtp(o).then(function (s) { if (s.error) { throw err(s.error); } return { mode: 'login' }; });
          }
          throw err(r.error);
        });
      }); }
      return go(false);
    },
    /* ---------- пароль ---------- */
    /* Вход по почте и паролю. bad — не подошли почта или пароль, wait — слишком часто. */
    passLogin: function (email, pw) {
      if (!make()) { return Promise.reject(new Error('Сервер не настроен')); }
      return client.auth.signInWithPassword({ email: email, password: pw }).then(function (r) {
        if (r.error) { var x = new Error(r.error.message || 'ошибка'); x.code = r.error.code; x.bad = /invalid.*credential|invalid_grant|not.?confirmed/i.test(String(x.message) + ' ' + String(x.code || '')); x.wait = /rate|too many|over_.*limit/i.test(String(x.message) + ' ' + String(x.code || '')); throw x; }
        userPromise = null; return true;
      });
    },
    /* Код на почту уже существующей страницы: для нового пароля. none — такой почты нет. */
    passCode: function (email) {
      if (!make()) { return Promise.reject(new Error('Сервер не настроен')); }
      return client.auth.signInWithOtp({ email: email, options: { shouldCreateUser: false } }).then(function (r) {
        if (r.error) { var x = new Error(r.error.message || 'ошибка'); x.code = r.error.code; x.none = /signups not allowed|otp_disabled|user not found|not.?found/i.test(String(x.message) + ' ' + String(x.code || '')); x.wait = /rate|too many|seconds|over_.*limit/i.test(String(x.message) + ' ' + String(x.code || '')); throw x; }
        return true;
      });
    },
    /* Сохранить пароль своей страницы. weak — слишком простой, same — такой же, как был, again — сервер просит подтвердить кодом. */
    passSet: function (pw) {
      return ready().then(function () { return client.auth.updateUser({ password: pw, data: { has_pw: true } }); }).then(function (r) {
        if (r.error) { var x = new Error(r.error.message || 'ошибка'); x.code = r.error.code; var t = String(x.message) + ' ' + String(x.code || ''); x.weak = /weak|at least|characters|pwned/i.test(t); x.same = /same_password|different from the old/i.test(t); x.again = /reauth/i.test(t); throw x; }
        userPromise = null; return true;
      });
    },
    /* Почта моей страницы и есть ли у неё пароль (отметку ставим сами при сохранении). */
    myLogin: function () {
      if (!make()) { return Promise.resolve({ email: '', pw: false }); }
      return client.auth.getSession().then(function (r) { var u = r.data && r.data.session && r.data.session.user; return { email: (u && u.email) || '', pw: !!(u && u.user_metadata && u.user_metadata.has_pw) }; }).catch(function () { return { email: '', pw: false }; });
    },
    authVerify: function (kind, value, code, mode) {
      var o = { token: code, type: kind === 'phone' ? (mode === 'login' ? 'sms' : 'phone_change') : (mode === 'login' ? 'email' : 'email_change') }; o[kind] = value;
      return ready().then(function () { return client.auth.verifyOtp(o); }).then(function (r) {
        if (r.error) { var x = new Error(r.error.message || 'неверный код'); x.code = r.error.code; throw x; }
        userPromise = null;
        return client.auth.refreshSession().then(function () { return { mode: mode }; }, function () { return { mode: mode }; });
      });
    },
    /* ---------- уведомления ---------- */
    pushKey: function () { return ready().then(function () { return client.functions.invoke('notify', { body: { op: 'key' } }); }).then(function (r) { if (r.error || !r.data || !r.data.key) { var x = new Error((r.error && r.error.message) || 'нет ключа'); x.noNotify = true; throw x; } return r.data.key; }); },
    pushSave: function (endpoint, p256dh, auth) { return rpcN('push_save', { endpoint: endpoint, p256dh: p256dh, auth: auth }); },
    pushDrop: function (endpoint) { return rpcN('push_drop', { endpoint: endpoint }); },
    /* проверочное уведомление самому себе; delay — через сколько секунд сервер его отправит */
    pushTest: function (id, delay) { return ready().then(function () { return client.functions.invoke('notify', { body: { op: 'test', id: id, delay: delay || 0 } }); }).then(function (r) { if (r.error) { var x = new Error((r.error && r.error.message) || 'ошибка'); x.noFn = true; throw x; } if (!r.data || !r.data.test) { var y = new Error('старая функция'); y.old = true; throw y; } return r.data; }); },
    /* Сигнал собеседнику: «новое сообщение» (с задержкой 1,5 с, чтобы серия сообщений дала одно уведомление) или «звонок». Ошибки молча. */
    notify: (function () {
      var wait = {};
      function go(body) { ready().then(function () { return client.functions.invoke('notify', { body: body }); }).catch(function () {}); }
      return function (chatId, kind, extra) {
        if (!make() || !chatId) { return; }
        if (kind === 'call') { go({ op: 'send', chat: chatId, kind: 'call', video: !!(extra && extra.video) }); return; }
        /* первое сообщение — сразу; если человек пишет подряд, следующие собираем в одно уведомление */
        var w = wait[chatId] || (wait[chatId] = { last: 0, t: 0 }), now = Date.now();
        if (now - w.last > 4000 && !w.t) { w.last = now; go({ op: 'send', chat: chatId, kind: 'msg' }); return; }
        window.clearTimeout(w.t); w.t = window.setTimeout(function () { w.t = 0; w.last = Date.now(); go({ op: 'send', chat: chatId, kind: 'msg' }); }, 1200);
      };
    }()),
    /* Выход: закрывает вход на этом телефоне. Номер или почта, к которым привязана запись, нужны, чтобы вернуться. */
    signOut: function () { userPromise = null; return make() ? client.auth.signOut().then(function () { userPromise = null; }, function () { userPromise = null; }) : Promise.resolve(); },
    contact: function () { if (!make()) { return Promise.resolve(null); } return client.auth.getSession().then(function (r) { var u = r.data && r.data.session && r.data.session.user; return u ? { phone: u.phone || '', email: u.email || '' } : null; }).catch(function () { return null; }); },
    /* Место и контакт — в закрытую запись. Нет функции в базе — ошибка с noFn. */
    /* true/false — ответ сервера; undefined — база ещё без этой проверки или нет связи */
    accountDelete: function () { return rpcN('account_delete', { reason: '' }); },
    isRegistered: function () { return rpcN('is_registered', {}).then(function (v) { return v === true; }).catch(function () { return undefined; }); },
    termsAccept: function (v, dev) { return rpcN('terms_accept', { v: v, dev: dev || '' }); },
    termsMine: function () { return rpcN('terms_mine', {}).catch(function (e) { if (e && e.noFn) { return undefined; } throw e; }); },
    accountPlace: function () { return ready().then(function (u) { return client.from('accounts').select('country,region,city').eq('id', u.id); }).then(function (r) { if (r.error) { throw r.error; } return (r.data && r.data[0]) || null; }); },
    accountSave: function (d) { return rpcN('account_save', { country: d.country || '', region: d.region || '', city: d.city || '', phone: d.phone || '', email: d.email || '' }).then(function (r) { return (r && r[0]) || { phone_ok: false, email_ok: false }; }); },
    inviteAccept: function (handle, via) { return rpcN('invite_accept', { h: handle, via: via || 'link' }); },
    myInvites: function () { return rpcN('my_invites', {}); },
    /* возможные знакомые по настоящим связям (файл 88) */
    peopleMaybe: function () { return rpcN('people_maybe', {}).then(function (l) { return l || []; }); },
    /* Свежие отметки в списках: только meta нужных сообщений. */
    messagesMeta: function (chatId, ids) { if (!ids.length) { return Promise.resolve([]); } return ready().then(function () { return rows(client.from('messages').select('id, meta').eq('chat_id', chatId).in('id', ids)); }); },
    listToggle: function (msgId, i) { return rpcN('list_toggle', { m: msgId, i: i }); },
    /* Звонки: канал сигналов. Без сервера — null. */
    channel: function (name) { return make() ? client.channel(name, { config: { broadcast: { self: false, ack: false } } }) : null; },
    unchannel: function (ch) { try { if (ch && client) { client.removeChannel(ch); } } catch (e) { /* уже закрыт */ } },
    /* Удалить сообщения: forBoth — «также у собеседника» (сервер сам удалит у обоих только свои и не старше 48 часов). */
    deleteMessages: function (ids, forBoth) { return rpcN('msg_delete', { ids: ids, for_both: !!forBoth }); },
    /* Какие из показанных сообщений собеседник удалил у обоих. Нет функции в базе — пустой список. */
    goneMessages: function (chatId, ids) {
      if (!ids.length) { return Promise.resolve([]); }
      return ready().then(function () { return client.rpc('msg_gone', { c: chatId, ids: ids }); }).then(function (r) { if (r.error) { if (noFn(r.error)) { return []; } fail(r.error); } return (r.data || []).map(Number); });
    },
    /* Сообщения чата: без afterId последние 80, с afterId только новые. mine проставляется здесь. */
    messages: function (chatId, afterId) {
      return ready().then(function (u) {
        var q = client.from('messages').select('*').eq('chat_id', chatId);
        q = afterId ? q.gt('id', afterId).order('id').limit(200) : q.order('id', { ascending: false }).limit(80);
        return rows(q).then(function (list) {
          if (!afterId) { list.reverse(); }
          return list.map(function (m) { return { id: m.id, sender: m.sender, text: m.text, at: m.created_at, mine: m.sender === u.id, read: !!m.read_at, star: !!m.starred, kind: m.kind || 'text', file: m.file || '', dur: m.dur || 0, meta: m.meta || null, reply: m.reply || null, fwd: m.fwd || '' }; });
        });
      });
    },
    /* До какого своего сообщения собеседник дочитал. */
    readUpTo: function (chatId) {
      return ready().then(function (u) {
        return one(client.from('messages').select('id').eq('chat_id', chatId).eq('sender', u.id).not('read_at', 'is', null).order('id', { ascending: false }).limit(1));
      }).then(function (row) { return row ? row.id : 0; });
    },
    /* extra: { reply: номер сообщения, на которое отвечаем; fwd: от кого переслано }. До файла 35 этих столбцов нет: тогда шлём без них. */
    sendMessage: function (chatId, text, media, extra) {
      var row = { chat_id: chatId, text: text }, plus = false;
      if (media) { row.kind = media.kind; if (media.file) { row.file = media.file; } if (media.dur) { row.dur = media.dur; } if (media.meta) { row.meta = media.meta; } }
      if (extra && extra.reply) { row.reply = extra.reply; plus = true; } if (extra && extra.fwd) { row.fwd = String(extra.fwd).slice(0, 80); plus = true; }
      var put = function (r) { return one(client.from('messages').insert(r).select()); };
      return ready().then(function () { return put(row); })
        .catch(function (e) { if (plus && (noCol(e) || /permission denied/i.test(String(e.message)))) { delete row.reply; delete row.fwd; return put(row); } throw e; })
        .then(function (m) { if (m.kind !== 'call') { api.notify(chatId, 'msg'); } return { id: m.id, text: m.text, at: m.created_at, mine: true, read: false, kind: m.kind || 'text', file: m.file || '', dur: m.dur || 0, meta: m.meta || null, reply: m.reply || null, fwd: m.fwd || '' }; });
    },
    msgPin: function (id, on) { return rpcN('msg_pin', { m: id, pin: !!on }); },
    msgPins: function (chatId) { return rpcN('msg_pins_list', { c: chatId }).then(function (d) { return d || []; }); },
    /* Копия файла в другой чат: без неё получатель пересланного не смог бы его открыть. */
    copyChatFile: function (path, toChat) {
      return ready().then(function (u) {
        var to = toChat + '/' + u.id + '/' + Date.now().toString(36) + '-' + String(path).split('/').pop();
        return client.storage.from('chat-files').copy(path, to).then(function (r) { if (r.error) { fail(r.error); } return to; });
      });
    },
    /* Файл чата: лежит в закрытом хранилище в папке «чат/отправитель». Открыть его могут только двое собеседников. */
    uploadChatFile: function (chatId, blob, name, mime) {
      return ready().then(function (u) {
        var path = chatId + '/' + u.id + '/' + name;
        return client.storage.from('chat-files').upload(path, new Blob([blob], { type: mime }), { contentType: mime, upsert: false })
          .then(function (r) { if (r.error) { fail(r.error); } return path; });
      });
    },
    /* Временная ссылка на файл чата: живёт час. */
    chatFileUrl: function (path) {
      return ready().then(function () { return client.storage.from('chat-files').createSignedUrl(path, 3600); })
        .then(function (r) { if (r.error || !r.data) { fail(r.error || { message: 'нет ссылки' }); } return r.data.signedUrl; });
    },
    markRead: function (chatId) {
      return ready().then(function (u) { return client.from('messages').update({ read_at: new Date().toISOString() }).eq('chat_id', chatId).neq('sender', u.id).is('read_at', null); })
        .then(function (r) { if (r.error) { fail(r.error); } });
    },
    /* Лента «Рядом»: свежие страницы для работы и люди, заполнившие страницу. Чего нет на сервере, то просто не попадает в ленту. */
    feed: function () {
      return ready().then(function (u) {
        var shops = shopSel().order('created_at', { ascending: false }).limit(30)
          .then(function (r) { return r.error ? { err: r.error } : (r.data || []); });
        var people = client.from('people').select('id, handle, name, city, about, photo, tags, seen_at').neq('id', u.id).order('seen_at', { ascending: false }).limit(30)
          .then(function (r) { return r.error ? { err: r.error } : (r.data || []).filter(function (p) { return p.name && p.handle; }); });
        /* таблицы дел может ещё не быть: это не ошибка. Но если не ответило ничего, связи нет */
        return Promise.all([shops, people]).then(function (x) {
          if (x[0].err && x[1].err) { fail(x[1].err); }
          return { shops: x[0].err ? [] : x[0], people: x[1].err ? [] : x[1] };
        });
      });
    },
    /* ---------- публикации ---------- */
    /* null означает, что база ещё без публикаций: лента работает по-старому, кнопка «+» не показывается. */
    /* null означает, что база ещё без публикаций: лента работает по-старому, кнопка «+» не показывается.
       topic задан — это полки одной группы сообществ: только объявления этой темы. */
    posts: function (topic, person, id, shop) {
      var base = 'id, created_at, person, shop, topic, body, photo, city', ad = ', sub, title, facts, price, cur';
      function ask(cols) { var q = client.from('posts').select(cols); if (topic) { q = q.eq('topic', topic); } if (person) { q = q.eq('person', person); } if (shop) { q = q.eq('shop', shop); } if (id) { q = q.eq('id', id); } return q.order('created_at', { ascending: false }).limit(topic ? 200 : (person ? 90 : 60)); }
      var vid = ', video, vdur';   /* ролики появляются после файла 38; без него лента грузится как раньше */
      var gal = ', pics';         /* несколько фото появляются после файла 39 */
      function cols() { return base + (adsOk ? ad : '') + (videoOk ? vid : '') + (picsOk ? gal : ''); }
      return ready().then(function () { return ask(cols()); })
        .then(function (r) { if (r.error && picsOk && noCol(r.error) && /pics/.test(String(r.error.message)) && !/PGRST205|42P01/.test(String(r.error.code))) { picsOk = false; return ask(cols()); } return r; })
        .then(function (r) { if (r.error && videoOk && noCol(r.error) && /video|vdur/.test(String(r.error.message)) && !/PGRST205|42P01/.test(String(r.error.code))) { videoOk = false; return ask(cols()); } return r; })
        .then(function (r) { if (r.error && adsOk && noCol(r.error) && !/PGRST205|42P01/.test(String(r.error.code))) { adsOk = false; return ask(base); } return r; })
        .then(function (r) {
          if (r.error) { if (/PGRST20[25]|42P01|does not exist|schema cache/i.test(String(r.error.code) + ' ' + String(r.error.message))) { return null; } fail(r.error); }
          var list = r.data || [], ids = []; list.forEach(function (p) { if (p.person && ids.indexOf(p.person) < 0) { ids.push(p.person); } p.url = p.photo ? client.storage.from('posts').getPublicUrl(p.photo).data.publicUrl : ''; p.vurl = p.video ? client.storage.from('clips').getPublicUrl(p.video).data.publicUrl : ''; p.more = (p.pics || []).map(function (f) { return { url: client.storage.from('posts').getPublicUrl(f).data.publicUrl, file: f }; }); });
          if (topic) { list = list.filter(function (p) { return !!p.sub; }); }
          var who = ids.length ? client.from('people').select('id, handle, name, city, about, photo, tags, seen_at').in('id', ids).then(function (x) { return x.error ? [] : (x.data || []); }) : Promise.resolve([]);
          var mine = client.rpc('my_posts').then(function (x) { return x.error ? [] : (x.data || []).map(function (v) { return typeof v === 'string' ? v : (v.my_posts || v.id); }); });
          return Promise.all([who, mine]).then(function (x) { return { list: list, people: x[0], mine: x[1], ads: adsOk }; });
        });
    },
    hasAds: function () { return adsOk; },
    hasVideo: function () { return videoOk; },
    /* свежие фото и видео со страниц дел — для ленты */
    feedMedia: function () {
      return rpcN('feed_media', {}).then(function (d) { return (d || []).map(function (m) { m.url = client.storage.from('shops').getPublicUrl(m.kind === 'photo' ? m.path : (m.thumb || '')).data.publicUrl; if (m.kind === 'video') { m.vurl = client.storage.from('shops').getPublicUrl(m.path).data.publicUrl; if (!m.thumb) { m.url = ''; } } return m; }); }).catch(function () { return []; });
    },
    createPost: function (d) {
      return ready().then(function (u) {
        var up = d.blob ? client.storage.from('posts').upload(d.file, d.blob, { contentType: 'image/jpeg', upsert: false }) : Promise.resolve({});
        var vpath = d.video ? u.id + '/' + d.file.slice(0, 32) + '.' + d.vext : '';
        var sent = [];
        return up.then(function (r) {
          if (r.error) { fail(r.error); }
          /* остальные фото грузятся по одному; если одно не дошло, убираем всё уже загруженное */
          return (d.more || []).reduce(function (chain, x) {
            return chain.then(function () { return client.storage.from('posts').upload(x.file, x.blob, { contentType: 'image/jpeg', upsert: false }).then(function (u2) { if (u2.error) { fail(u2.error); } sent.push(x.file); }); });
          }, Promise.resolve()).catch(function (e) { client.storage.from('posts').remove(sent.concat(d.blob ? [d.file] : [])); throw e; });
        }).then(function () {
          /* ролик грузится после кадра-обложки; если он не дошёл, обложку убираем */
          if (!d.video) { return; }
          return client.storage.from('clips').upload(vpath, d.video, { contentType: d.vmime, upsert: false, cacheControl: '31536000' }).then(function (v) {
            if (v.error) { client.storage.from('posts').remove(sent.concat([d.file])); if (/bucket|not found/i.test(String(v.error.message))) { videoOk = false; var e = new Error('нет хранилища роликов'); e.noVideo = true; throw e; } fail(v.error); }
          });
        }).then(function () {
          var row = { topic: d.topic, body: d.body || '', city: d.city || '' }; if (d.blob) { row.photo = d.file; } if (d.shop) { row.shop = d.shop; } else { row.person = u.id; }
          if (d.video) { row.video = vpath; row.vdur = d.vdur; }
          if (sent.length) { row.pics = sent; }
          if (d.sub) { row.sub = d.sub; row.title = d.title || ''; row.facts = d.facts || []; row.cur = d.cur || ''; if (typeof d.price === 'number') { row.price = d.price; } }
          return one(client.from('posts').insert(row).select('id')).catch(function (e) { if (d.blob) { client.storage.from('posts').remove(sent.concat([d.file])); } if (sent.length && noCol(e) && /pics/.test(String(e.message))) { picsOk = false; if (d.video) { client.storage.from('clips').remove([vpath]); } e.noPics = true; throw e; } if (d.video) { client.storage.from('clips').remove([vpath]); if (noCol(e) && /video|vdur/.test(String(e.message))) { videoOk = false; e.noVideo = true; throw e; } } if (d.sub && noCol(e)) { adsOk = false; } throw e; });
        });
      }).then(function (r) { if (!r) { throw new Error('публикация не сохранилась'); } return r.id; });
    },
    removePost: function (p) {
      return ready().then(function () { return rows(client.from('posts').delete().eq('id', p.id).select('id')); })
        .then(function (r) { if (!r.length) { throw new Error('публикация не удалена'); } if (p.photo) { client.storage.from('posts').remove([p.photo].concat(p.pics || [])); } if (p.video) { client.storage.from('clips').remove([p.video]); } });
    },
    /* Звёзды публикациям. null — функции в базе ещё нет (не выполнен 13-post-stars.txt). */
    postStars: function (ids) {
      if (!ids.length) { return Promise.resolve({}); }
      return ready().then(function () { return client.rpc('post_stars_of', { ids: ids.slice(0, 200) }); }).then(function (r) {
        if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); }
        var out = {}; (r.data || []).forEach(function (x) { out[x.post] = { n: x.n, mine: !!x.mine }; }); return out;
      });
    },
    starPost: function (id, put) {
      return ready().then(function () { return client.rpc('post_star', { p: id, put: !!put }); }).then(function (r) {
        if (r.error) { if (noFn(r.error)) { var e = new Error('нужно обновление базы'); e.noFn = true; throw e; } fail(r.error); }
        return r.data;
      });
    },
    /* ---------- лента как в TikTok (14-feed.txt). Пока SQL не выполнен, функции отвечают null. ---------- */
    postCounts: function (ids) {
      if (!ids.length) { return Promise.resolve({}); }
      return ready().then(function () { return client.rpc('post_counts', { ids: ids.slice(0, 200) }); }).then(function (r) {
        if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); }
        var out = {}; (r.data || []).forEach(function (x) { out[x.post] = x; }); return out;
      });
    },
    savePost: function (id, put) { return rpcN('post_save', { p: id, put: !!put }); },
    sharePost: function (id) { return rpcN('post_share', { p: id }); },
    /* акция «Приведи друга» (файл 89). Без файла: bringOf отвечает null, остальное бросает noFn */
    bringOf: function (shop) { return ready().then(function () { return client.rpc('bring_of', { s: shop }); }).then(function (r) { if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } var x = (r.data || [])[0]; return x || { none: true }; }); },
    bringSet: function (shop, d) { return rpcN('bring_set', { s: shop, gift: d.gift, reward: d.reward, goal: d.goal, till: d.until, turn_on: !!d.on }); },
    /* учёт акции (файл 90): без файла оба отвечают null */
    bringMine: function (shop) { return ready().then(function () { return client.rpc('bring_mine', { s: shop }); }).then(function (r) { if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } return (r.data || [])[0] || { opened: 0, followed: 0, ordered: 0 }; }); },
    bringTable: function (shop) { return ready().then(function () { return client.rpc('bring_table', { s: shop }); }).then(function (r) { if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } return r.data || []; }); },
    /* награда и жалобы (файл 91) */
    bringReward: function (shop, person, step) { return rpcN('bring_reward', { s: shop, person: person, st: step }); },
    bringRewardUse: function (shop, code) { return rpcN('bring_reward_use', { s: shop, c: code }); },
    bringRewardsMine: function (shop) { return ready().then(function () { return client.rpc('bring_rewards_mine', { s: shop }); }).then(function (r) { if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } return r.data || []; }); },
    bringSpam: function (shop) { return rpcN('bring_spam_mark', { s: shop }); },
    /* лестница бесплатных приведённых и новые страницы (файл 92) */
    bringFree: function (shop) { return ready().then(function () { return client.rpc('bring_free', { s: shop }); }).then(function (r) { if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } return (r.data || [])[0] || null; }); },
    shopsNew: function () { return ready().then(function () { return client.rpc('shops_new'); }).then(function (r) { return r.error ? [] : (r.data || []).map(function (x) { return typeof x === 'string' ? x : (x.shops_new || x.id || ''); }); }); },
    /* доставка: зоны и цены продавца (файл 93). Без файла deliveryOf отвечает null */
    deliveryOf: function (shop) {
      /* файл 95 отдаёт ещё и правила (минимум, «бесплатно от»); без него — только зоны */
      return ready().then(function () { return client.rpc('delivery_info', { s: shop }); }).then(function (r) {
        if (r.error) { if (!noFn(r.error)) { fail(r.error); } return client.rpc('delivery_of', { s: shop }).then(function (r2) { if (r2.error) { if (noFn(r2.error)) { return null; } fail(r2.error); } return (r2.data || [])[0] || { zones: {}, cur: '' }; }); }
        var d = r.data || { zones: {}, cur: '' }; return { zones: d.zones || {}, cur: d.cur || '', min: d.min === undefined ? null : d.min, free: d.free === undefined ? null : d.free, rules: true };
      });
    },
    /* кто доставит в это место (файл 97): { id страницы: { zone, price, cur, km, min, free } }. Без файла — null */
    deliveryTo: function (a) { return ready().then(function () { return client.rpc('delivery_to', { a: a }); }).then(function (r) { if (r.error) { return null; } return r.data || {}; }); },
    deliveryRules: function (shop, min, free) { return rpcN('delivery_rules_set', { s: shop, m: min || null, f: free || null }); },
    /* заказ с доставкой (файл 94): цена до заказа и сам заказ */
    deliveryQuote: function (shop, a, sum) { return ready().then(function () { return client.rpc('delivery_quote', { s: shop, a: a, t: Number(sum) || 0 }); }).then(function (r) { if (r.error && noFn(r.error)) { return client.rpc('delivery_quote', { s: shop, a: a }); } return r; }).then(function (r) { if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } return r.data || null; }); },
    dineDeliver: function (shop, d) { return rpcN('dine_deliver', { s: shop, w: d.want || null, n: d.note || '', l: d.lines, a: d.addr }); },
    deliverySet: function (shop, zones, cur) { return rpcN('delivery_set', { s: shop, z: zones, c: cur }); },
    bringOpen: function (shop, ref) { return ready().then(function () { return client.rpc('bring_open', { s: shop, ref: ref }); }).then(function (r) { return r.error ? '' : (r.data || ''); }); },
    follow: function (kind, id, put) { return rpcN('follow', { kind: kind, target: id, put: !!put }); },
    mySaves: function () { return ready().then(function () { return client.rpc('my_saves'); }).then(function (r) { if (r.error) { return noFn(r.error) ? null : []; } return (r.data || []).map(function (v) { return typeof v === 'string' ? v : (v.my_saves || v.id); }); }); },
    myFollows: function () { return ready().then(function () { return client.rpc('my_follows'); }).then(function (r) { if (r.error) { return noFn(r.error) ? null : { people: [], shops: [] }; } var o = { people: [], shops: [] }; (r.data || []).forEach(function (x) { if (x.person) { o.people.push(x.person); } if (x.shop) { o.shops.push(x.shop); } }); return o; }); },
    /* комментарии под публикацией: старые сверху, с именами авторов */
    comments: function (post) {
      return ready().then(function () { return client.from('post_comments').select('id, post, person, body, created_at').eq('post', post).order('created_at').limit(200); }).then(function (r) {
        if (r.error) { if (/PGRST205|42P01|does not exist|schema cache/i.test(String(r.error.code) + ' ' + String(r.error.message))) { return null; } fail(r.error); }
        var list = r.data || [], ids = []; list.forEach(function (c) { if (ids.indexOf(c.person) < 0) { ids.push(c.person); } });
        if (!ids.length) { return list; }
        return client.from('people').select('id, handle, name, photo').in('id', ids).then(function (x) { var who = {}; (x.data || []).forEach(function (p) { who[p.id] = p; }); list.forEach(function (c) { c.who = who[c.person] || { name: 'Человек', handle: '', photo: '' }; }); return list; });
      });
    },
    addComment: function (post, body) {
      return ready().then(function () { return client.from('post_comments').insert({ post: post, body: body }).select('id, post, person, body, created_at'); }).then(function (r) { if (r.error) { fail(r.error); } return (r.data || [])[0]; });
    },
    removeComment: function (id) { return rpcN('comment_remove', { c: id }); },
    reportComment: function (id) { return ready().then(function () { return client.from('comment_reports').insert({ comment: id }); }).then(function (r) { if (r.error && r.error.code !== '23505') { fail(r.error); } }); },
    /* ---------- акции, купоны, поднятие (15-promo.txt). null — SQL ещё не выполнен ---------- */
    promoInfo: function (ids) {
      if (!ids.length) { return Promise.resolve({}); }
      return ready().then(function () { return client.rpc('promo_info', { ids: ids.slice(0, 200) }); }).then(function (r) {
        if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } var o = {}; (r.data || []).forEach(function (x) { o[x.post] = x; }); return o;
      });
    },
    createPromo: function (post, d) { return rpcN('create_promo', { p: post, old_price: d.old, new_price: d.now, cur: d.cur, days: d.days, max_coupons: d.max, friend_pct: d.friend }); },
    takeCoupon: function (post, ref) { return rpcN('take_coupon', { p: post, ref_handle: ref || '' }); },
    myCoupons: function () { return ready().then(function () { return client.rpc('my_coupons'); }).then(function (r) { if (r.error) { if (noFn(r.error)) { return null; } fail(r.error); } return r.data || []; }); },
    redeemCoupon: function (code, shop) { return ready().then(function () { return client.rpc('redeem_coupon', { c: code, s: shop }); }).then(function (r) { if (r.error) { if (noFn(r.error)) { var e = new Error('нужно обновление базы'); e.noFn = true; throw e; } fail(r.error); } return (r.data || [])[0] || null; }); },
    boostPrices: function () { return ready().then(function () { return client.from('boost_prices').select('kind, price, cur, days'); }).then(function (r) { return r.error ? null : (r.data || []); }); },
    orderBoost: function (post, kind) { return rpcN('order_boost', { p: post, k: kind }); },
    /* ---------- Каналы и Группы (db/25-rooms.txt) ---------- */
    roomSearch: function (kind, qs, topic, city) { return rpcN('room_search', { k: kind, qs: qs, tp: topic || '', c: city || '' }).then(function (d) { return d || []; }); },
    roomMine: function (kind) { return rpcN('room_mine', { k: kind }).then(function (d) { return d || []; }); },
    roomGet: function (id) {
      return ready().then(function (u) {
        var cols = 'id, kind, title, about, topic, city, open, owner, members, posts, last_at';
        /* фото появляется после файла 26; пока его нет, читаем без фото */
        var older = function (e) { return noCol(e) || /permission denied/i.test(String(e.message)); };
        var room = one(client.from('rooms').select(cols + ', photo, shop').eq('id', id))
          .catch(function (e) { if (older(e)) { return one(client.from('rooms').select(cols + ', photo').eq('id', id)); } throw e; })
          .catch(function (e) { if (older(e)) { return one(client.from('rooms').select(cols).eq('id', id)); } throw e; });
        return Promise.all([room,
          one(client.from('room_members').select('role, muted').eq('room', id).eq('person', u.id))]).then(function (r) {
          if (!r[0]) { return null; } r[0].role = r[1] ? r[1].role : ''; r[0].muted = !!(r[1] && r[1].muted); r[0].me = u.id;
          return api.roomState(id).then(function (st) { r[0].asked = !!st.asked; r[0].asks = st.asks || 0; return rpcN('room_info', { r: id }).catch(function () { return null; }); })
            .then(function (inf) {   /* настройки автора появляются после файла 34; без него всё разрешено, как раньше */
              var x = r[0]; x.manage = !!inf; inf = inf || {};
              x.reacts = inf.reacts !== false; x.write_all = inf.write_all !== false; x.media_all = inf.media_all !== false; x.sign = !!inf.sign; x.admins = inf.admins || 0; x.bans = inf.bans || 0;
              return x;
            });
        });
      });
    },
    roomCreate: function (d) { return rpcN('room_create', { k: d.kind, t: d.title, a: d.about || '', tp: d.topic || '', c: d.city || '', o: d.open !== false }); },
    roomUpdate: function (id, d) { return rpcN('room_update', { r: id, t: d.title, a: d.about || '', tp: d.topic || '', c: d.city || '', o: d.open !== false }); },
    roomShop: function (id, shop) { return rpcN('room_shop', { r: id, s: shop || null }); },
    shopById: function (id) { return ready().then(function () { return one(shopSel().eq('id', id)); }); },
    roomPhoto: function (id, data) { return rpcN('room_photo', { r: id, p: data || '' }); },
    /* Заявки в закрытые каналы и группы (db/29-room-asks.txt) */
    roomAsk: function (id) { return rpcN('room_ask', { r: id }); },
    roomAskCancel: function (id) { return rpcN('room_ask_cancel', { r: id }); },
    roomAsks: function (id) { return rpcN('room_asks_list', { r: id }).then(function (d) { return d || []; }); },
    roomAskAnswer: function (id, person, ok) { return rpcN('room_ask_answer', { r: id, p: person, ok: !!ok }); },
    roomState: function (id) { return rpcN('room_state', { r: id }).then(function (d) { return d || {}; }, function () { return {}; }); },
    roomJoin: function (id) { return rpcN('room_join', { r: id }); },
    roomJoinCode: function (code) { return rpcN('room_join_code', { c: code }); },
    roomCode: function (id, fresh) { return rpcN('room_code', { r: id, fresh: !!fresh }); },
    roomLeave: function (id) { return rpcN('room_leave', { r: id }); },
    roomDelete: function (id) { return rpcN('room_delete', { r: id }); },
    roomMute: function (id, on) { return rpcN('room_mute', { r: id, m: !!on }); },
    roomSeen: function (id) { return rpcN('room_seen', { r: id }); },
    /* m — приложенный файл: { path, type: photo|video|gif, w, h }. Без файла вызов прежний: он работает и до файла 27. */
    roomPost: function (id, text, m, re) {
      var a = m ? { r: id, b: text || '', m: m.path, mt: m.type, w: m.w || 0, h: m.h || 0 } : { r: id, b: text };
      if (re) { a.re = re; }                                   // ответ на сообщение: появляется после файла 32
      return rpcN('room_post', a);
    },
    /* Файл в хранилище: своя папка, случайное имя. Срок хранения в памяти телефона — год: второй раз он с сервера не качается. */
    roomUpload: function (blob, ext, mime) {
      return ready().then(function (u) {
        var hex = ''; for (var i = 0; i < 32; i++) { hex += Math.floor(Math.random() * 16).toString(16); }
        var path = u.id + '/' + hex + '.' + ext;
        return client.storage.from('rooms').upload(path, blob, { contentType: mime, cacheControl: '31536000', upsert: false }).then(function (r) { if (r.error) { fail(r.error); } return path; });
      });
    },
    roomFileUrl: function (path) { return make() && path ? client.storage.from('rooms').getPublicUrl(path).data.publicUrl : ''; },
    roomFileRemove: function (path) { return ready().then(function () { return client.storage.from('rooms').remove([path]); }).then(function () {}, function () {}); },
    /* Уведомить участников о новой записи. Пишет подряд — не чаще раза в 4 секунды на канал: остальное соберётся в одно. */
    roomNotify: (function () {
      var last = {};
      return function (id) {
        if (!make() || !id) { return; } var now = Date.now(); if (last[id] && now - last[id] < 4000) { return; } last[id] = now;
        ready().then(function () { return client.functions.invoke('notify', { body: { room: id } }); }).catch(function () {});
      };
    }()),
    /* заявка подана → владельцу; заявка одобрена → человеку */
    roomNotifyAsk: function (id) { if (make() && id) { ready().then(function () { return client.functions.invoke('notify', { body: { ask: id } }); }).catch(function () {}); } },
    roomNotifyAccepted: function (id, person) { if (make() && id && person) { ready().then(function () { return client.functions.invoke('notify', { body: { accepted: id, person: person } }); }).catch(function () {}); } },
    personTrust: function (id) { return rpcN('person_trust', { p: id }); },
    /* ===== страница человека: счётчики, друзья, альбомы (файл 36) ===== */
    /* списки страницы: kind — followers, following или friends; по 30 строк, off — с какой продолжать */
    peopleList: function (id, kind, q, off) { return rpcN('people_list', { p: id, kind: kind, q: q || '', off: off || 0 }).then(function (d) { return d || []; }); },
    /* что скрыто на моей странице от других: набор из posts, followers, following, friends */
    /* что с именем: { state: mine|free|taken|held, can, next, grace } */
    handleInfo: function (h) { return rpcN('handle_check', { h: h }).then(function (d) { return d && typeof d === 'object' ? d : { state: 'free', can: true, next: null, grace: true }; }); },
    /* ---------- остальная часть страницы: сети, витрина, переключатели, закреплённые люди ---------- */
    pageOwn: function () { return rpcN('page_extra_mine', {}).then(function (d) { return d && typeof d === 'object' ? d : {}; }); },
    pageSave: function (own, pub) { return rpcN('page_extra_set', { pown: own || {}, ppub: pub || {} }).then(function () { return true; }); },
    pagePub: function (id) { return rpcN('page_extra_of', { p: id }).then(function (d) { return d && typeof d === 'object' ? d : {}; }).catch(function () { return {}; }); },
    /* ---------- день рождения ---------- */
    birthdayMine: function () { return rpcN('birthday_mine', {}).then(function (d) { var r = Array.isArray(d) ? d[0] : d; return r ? { d: r.d, m: r.m, y: r.y || null, show: r.show !== false } : null; }); },
    birthdaySet: function (d, m, y, show) { return rpcN('birthday_set', { pd: d, pm: m, py: y || null, pshow: show !== false }).then(function () { return true; }); },
    birthdayClear: function () { return rpcN('birthday_clear', {}).then(function () { return true; }); },
    /* у кого сегодня праздник: день и месяц — по часам телефона, у каждого своя полночь */
    birthdaysToday: function () { var t = new Date(); return rpcN('birthdays_today', { pd: t.getDate(), pm: t.getMonth() + 1 }).then(function (d) { return d || []; }).catch(function () { return []; }); },
    socialHide: function (h) { return rpcN('social_hide_set', { h: h || [] }).then(function (d) { return d || []; }); },
    personStats: function (id) { return ready().then(function (u) { return rpcN('person_stats', { p: id || u.id }); }).catch(function (e) { if (e && e.noFn) { return null; } throw e; }); },
    friendAsk: function (id) { return rpcN('friend_ask', { p: id }); },
    friendRemove: function (id) { return rpcN('friend_remove', { p: id }); },
    friendList: function () { return rpcN('friend_list', {}).then(function (d) { return d || []; }); },
    albumsOf: function (id) { return ready().then(function (u) { return rpcN('albums_of', { p: id || u.id }); }).then(function (d) { return d || []; }); },
    albumSave: function (id, title, access) { return rpcN('album_save', { a: id || null, t: title, acc: access || 'all' }); },
    albumDelete: function (id) { return rpcN('album_delete', { a: id }); },
    albumList: function (id) { return rpcN('album_list', { a: id }).then(function (d) { return d || []; }); },
    albumAdd: function (id, path, thumb, kind, w, h) { return rpcN('album_add', { a: id, p: path, th: thumb || '', k: kind, ww: w || 0, hh: h || 0 }); },
    albumItemDelete: function (id) { return rpcN('album_item_delete', { i: id }).then(function (paths) { var list = (paths || []).filter(Boolean); if (list.length) { client.storage.from('albums').remove(list).then(function () {}, function () {}); } }); },
    /* файл альбома: закрытое хранилище, папка «человек/альбом» */
    albumUpload: function (albumId, blob, name, mime) {
      return ready().then(function (u) {
        var path = u.id + '/' + albumId + '/' + name;
        return client.storage.from('albums').upload(path, blob, { contentType: mime, upsert: false, cacheControl: '31536000' }).then(function (r) { if (r.error) { fail(r.error); } return path; });
      });
    },
    albumFilesRemove: function (paths) { return ready().then(function () { return client.storage.from('albums').remove(paths); }).then(function () {}, function () {}); },
    /* временные ссылки сразу на много файлов: путь → ссылка. Живут час. */
    albumUrls: function (paths) {
      paths = (paths || []).filter(Boolean); if (!paths.length) { return Promise.resolve({}); }
      return ready().then(function () { return client.storage.from('albums').createSignedUrls(paths, 3600); }).then(function (r) {
        var map = {}; (r.data || []).forEach(function (x, i) { if (x && x.signedUrl) { map[x.path || paths[i]] = x.signedUrl; } }); return map;
      });
    },
    /* подписчики и рейтинг страницы дела (файл 67) */
    shopSocial: function (shop) { return rpcN('shop_social', { s: shop }); },
    shopFollowers: function (shop, q, off) { return rpcN('shop_followers', { s: shop, q: q || '', off: off || 0 }).then(function (d) { return d || []; }); },
    shopReviews: function (shop, off) { return rpcN('shop_reviews', { s: shop, off: off || 0 }).then(function (d) { return d || []; }); },
    /* фото и видео страницы дела (файл 37): открытое хранилище, папка «человек/страница» */
    shopMediaList: function (shop) { return rpcN('shop_media_list', { s: shop }).then(function (d) { return d || []; }); },
    shopMediaAdd: function (shop, path, thumb, kind, w, h) { return rpcN('shop_media_add', { s: shop, p: path, th: thumb || '', k: kind, ww: w || 0, hh: h || 0 }); },
    shopMediaDelete: function (id) { return rpcN('shop_media_delete', { i: id }).then(function (paths) { var l = (paths || []).filter(Boolean); if (l.length) { client.storage.from('shops').remove(l).then(function () {}, function () {}); } }); },
    shopMediaUpload: function (shop, blob, name, mime) {
      return ready().then(function (u) { var path = u.id + '/' + shop + '/' + name; return client.storage.from('shops').upload(path, blob, { contentType: mime, upsert: false, cacheControl: '31536000' }).then(function (r) { if (r.error) { fail(r.error); } return path; }); });
    },
    /* меню страницы дела (файл 58): разделы и блюда; фото блюд — в том же хранилище, что и фото страницы */
    shopMenu: function (shop) { return rpcN('shop_menu_list', { s: shop }); },
    shopDishSave: function (shop, d) { return rpcN('shop_menu_save', { s: shop, i: d.id || null, c: d.cat, t: d.title, b: d.body || '', p: d.price || 0, cu: d.cur || 'TMT', po: d.portion || '', ph: d.photo || '', o: !!d.off }); },
    shopDishOff: function (id, off) { return rpcN('shop_menu_off', { i: id, o: !!off }); },
    shopDishDelete: function (id) { return rpcN('shop_menu_delete', { i: id }).then(function (path) { if (path) { client.storage.from('shops').remove([path]).then(function () {}, function () {}); } }); },
    shopMenuCats: function (shop, cats) { return rpcN('shop_menu_cats_set', { s: shop, c: cats }); },
    shopMenuCatRename: function (shop, a, b) { return rpcN('shop_menu_cat_rename', { s: shop, a: a, b: b }); },
    shopFileRemove: function (path) { if (path) { client.storage.from('shops').remove([path]).then(function () {}, function () {}); } },
    /* заказы по меню (файл 59) */
    dineInfo: function (shop) { return rpcN('dine_info', { s: shop }); },
    dineAccept: function (shop, on) { return rpcN('dine_accept', { s: shop, o: !!on }); },
    dineSend: function (shop, d) { return rpcN('dine_send', { s: shop, k: d.kind, w: d.want || null, g: d.guests || 0, n: d.note || '', l: d.lines }); },
    /* отмена с причиной из списка (файл 70); до него сервер знает только отмену без причины */
    dineCancel: function (id, why) { return rpcN('dine_cancel', { i: id, w: why || '' }).catch(function (e) { if (e && e.noFn) { return rpcN('dine_cancel', { i: id }); } throw e; }); },
    /* бизнес-кабинет: клиенты страницы (файл 71) */
    dineClients: function (shop, q, off) { return rpcN('dine_clients', { s: shop, q: q || '', off: off || 0 }); },
    dineClientSet: function (shop, person, note, star) { return rpcN('dine_client_set', { s: shop, p: person, n: note || '', st: !!star }); },
    dineClientOrders: function (shop, person) { return rpcN('dine_client_orders', { s: shop, p: person }).then(function (d) { return d || []; }); },
    dineBlockSet: function (shop, person, on) { return rpcN('dine_block_set', { s: shop, p: person, v: !!on }); },
    dineBlocked: function (shop) { return rpcN('dine_blocked', { s: shop }).then(function (d) { return d || []; }); },
    dineMine: function () { return rpcN('dine_mine', {}); },
    dineList: function (shop) { return rpcN('dine_list', { s: shop }); },
    dineSet: function (id, st, why) { return rpcN('dine_set', { i: id, st: st, w: why || '' }); },
    dineBook: function (shop, d) { var a = { s: shop, w: d.want, g: d.guests, n: d.note || '' }; if (d.zone !== undefined) { a.z = d.zone || ''; } return rpcN('dine_book', a); },
    dineZones: function (shop, list) { return rpcN('dine_zones_set', { s: shop, z: list || [] }); },
    dineBookAccept: function (shop, on) { return rpcN('dine_book_accept', { s: shop, o: !!on }); },
    dineRate: function (id, stars, note) { return rpcN('dine_rate', { i: id, st: stars, n: note || '' }); },
    dineEvent: function (shop, d) { return rpcN('dine_event', { s: shop, w: d.want, g: d.guests, n: d.note || '', d: { event: d.event || '', outside: !!d.outside, addr: d.addr || '', budget: d.budget || 0, cur: d.cur || 'TMT' } }); },
    dineEvtAccept: function (shop, on) { return rpcN('dine_evt_accept', { s: shop, o: !!on }); },
    dineAppt: function (shop, d) { return rpcN('dine_appt', { s: shop, w: d.want, n: d.note || '', d: { title: d.title || '', outside: !!d.outside, addr: d.addr || '' } }); },
    dineApptAccept: function (shop, on) { return rpcN('dine_appt_accept', { s: shop, o: !!on }); },
    dineSlots: function (shop) { return rpcN('dine_appt_slots', { s: shop }); },
    dineSchedSet: function (shop, d) { return rpcN('dine_appt_sched_set', { s: shop, d: d }); },
    dineBadge: function () { return rpcN('dine_badge', {}); },
    /* уведомление на телефон: заведению — о новом заказе, гостю — об ответе */
    dineNotify: function (id) { if (make() && id) { ready().then(function () { return client.functions.invoke('notify', { body: { dine: id } }); }).catch(function () {}); } },
    /* «О заведении» (файл 62) */
    shopVenue: function (shop) { return rpcN('shop_venue_get', { s: shop }); },
    /* подбор заведения; day — дата события 'ГГГГ-ММ-ДД', max — не дороже за гостя. Без файла 73 работает по-старому, без даты и цены */
    shopVenueFind: function (city, guests, chk, want, day, max, cur) {
      var old = function () { return rpcN('shop_venue_find', { pcity: city || '', pcountry: '', pguests: guests || 0, pchk: chk || 0, pwant: want || {} }); };
      return rpcN('shop_venue_find2', { pcity: city || '', pcountry: '', pguests: guests || 0, pchk: chk || 0, pwant: want || {}, pday: day || null, pmax: max || 0, pcur: cur || 'TMT' }).catch(function (e) { if (e && e.noFn) { return old().then(function (l) { if (l) { l.old = true; } return l; }); } throw e; });
    },
    /* сотрудники страницы (файл 76) */
    /* с файла 77 список приходит с лимитом, уровнем и согласием; до него — просто список (все уровня 1 и уже согласны) */
    shopStaffList: function (shop) { return rpcN('shop_staff_list', { s: shop }).then(staffBox); },
    shopStaffAdd: function (shop, handle, lvl) { return rpcN('shop_staff_add', { s: shop, h: handle, l: lvl === 2 ? 2 : 1 }).catch(function (e) { if (e && e.noFn) { return rpcN('shop_staff_add', { s: shop, h: handle }); } throw e; }).then(staffBox); },
    shopStaffLevel: function (shop, person, lvl) { return rpcN('shop_staff_level', { s: shop, p: person, l: lvl === 2 ? 2 : 1 }).then(staffBox); },
    shopStaffRights: function (shop, person, rights) { return rpcN('shop_staff_rights', { s: shop, p: person, r: rights || [] }).then(staffBox); },
    shopStaffMute: function (shop, v) { return rpcN('shop_staff_mute', { s: shop, v: !!v }); },
    shopStaffAnswer: function (shop, yes) { return rpcN('shop_staff_answer', { s: shop, yes: !!yes }); },
    myStaffInvites: function () { return rpcN('my_staff_invites', {}); },
    shopStaffDel: function (shop, person) { return rpcN('shop_staff_del', { s: shop, p: person }); },
    myStaffShops: function () { return rpcN('my_staff_shops', {}); },
    /* логотип страницы (файл 75) */
    shopLogos: function (ids) { return rpcN('shop_logos', { ids: ids || [] }); },
    shopLogoSet: function (shop, path) { return rpcN('shop_logo_set', { s: shop, p: path || '' }); },
    shopBusyList: function (shop) { return rpcN('shop_busy_list', { s: shop }); },
    shopBusySet: function (shop, day, on) { return rpcN('shop_busy_set', { s: shop, d: day, v: !!on }); },
    /* скрытая страница и передача владельцу (файл 74) */
    shopDraftSet: function (shop, on) { return rpcN('shop_draft_set', { s: shop, v: !!on }); },
    shopHandoverState: function (shop) { return rpcN('shop_handover_state', { s: shop }); },
    shopHandoverLink: function (shop, on) { return rpcN('shop_handover_link', { s: shop, v: !!on }); },
    shopHandoverInfo: function (token) { return rpcN('shop_handover_info', { t: token }); },
    shopHandoverTake: function (token) { return rpcN('shop_handover_take', { t: token }); },
    shopVenueSet: function (shop, d) { return rpcN('shop_venue_set', { s: shop, d: d }); },
    shopMediaUrl: function (path) { return path ? client.storage.from('shops').getPublicUrl(path).data.publicUrl : ''; },
    roomSet: function (id, d) { return rpcN('room_set', { r: id, re: 'reacts' in d ? d.reacts : null, wa: 'write_all' in d ? d.write_all : null, ma: 'media_all' in d ? d.media_all : null, sg: 'sign' in d ? d.sign : null }); },
    roomPeople: function (id, what, q, skip) { return rpcN('room_people', { r: id, what: what || 'all', q: q || '', skip: skip || 0 }).then(function (d) { return d || []; }); },
    roomAdmin: function (id, person, make) { return rpcN('room_admin', { r: id, p: person, make: !!make }); },
    roomKick: function (id, person, ban) { return rpcN('room_kick', { r: id, p: person, ban: !!ban }); },
    roomBans: function (id) { return rpcN('room_bans_list', { r: id }).then(function (d) { return d || []; }); },
    roomUnban: function (id, person) { return rpcN('room_unban', { r: id, p: person }); },
    roomPin: function (pid, on) { return rpcN('room_pin', { p: pid, pin: !!on }); },
    roomPins: function (id) { return rpcN('room_pins_list', { r: id }).then(function (d) { return d || []; }); },
    roomForward: function (pid, dest) { return rpcN('room_forward', { p: pid, dest: dest }); },
    roomReact: function (pid, emoji) { return rpcN('room_react', { p: pid, e: emoji || '' }); },
    roomPostDelete: function (pid) { return rpcN('room_post_delete', { p: pid }); },
    roomFeed: function (id, before) { return rpcN('room_feed', { r: id, before: before || null }).then(function (d) { return d || []; }); },
    roomReport: function (id, post, why) { return rpcN('room_report', { r: id, p: post || null, why: why || '' }); },
    roomReported: function () { return rpcN('room_reported', {}).then(function (d) { return d || []; }); },
    roomClose: function (id, on) { return rpcN('room_close', { r: id, v: !!on }); },
    walletMe: function () { return rpcN('wallet_me', {}).then(function (w) { return w || { balance: 0, tx: [], wait: [] }; }); },
    topupRequest: function (amount, method) { return rpcN('topup_request', { amount: amount, method: method }); },
    topupCancel: function (id) { return rpcN('topup_cancel', { t: id }); },
    boostPayWallet: function (order) { return rpcN('boost_pay_wallet', { o: order }); },
    myOrders: function () { return ready().then(function () { return client.from('boost_orders').select('id, post, kind, price, cur, days, status, created_at, until').order('created_at', { ascending: false }).limit(50); }).then(function (r) { return r.error ? [] : (r.data || []); }); },
    postBoosts: function (ids) {
      if (!ids.length) { return Promise.resolve({}); }
      return ready().then(function () { return client.rpc('post_boosts', { ids: ids.slice(0, 200) }); }).then(function (r) { if (r.error) { return noFn(r.error) ? null : {}; } var o = {}; (r.data || []).forEach(function (x) { o[x.post] = x; }); return o; });
    },
    reportPost: function (id, reason) {
      return ready().then(function () { return client.from('post_reports').insert({ post: id, reason: reason || '' }); })
        .then(function (r) { if (r.error && r.error.code !== '23505') { fail(r.error); } });
    },
    /* Все страницы для работы: сообщества раскладывают их по своим полкам. */
    shops: function () {
      return ready().then(function () { return shopSel().order('created_at', { ascending: false }).limit(500); })
        .then(function (r) { return r.error ? [] : (r.data || []); });
    },
    /* ---------- бизнес-страницы («Моё дело») ---------- */
    myShops: function () {
      return ready().then(function () { return client.rpc('my_shops'); }).then(function (r) {
        if (r.error) { fail(r.error); }
        var ids = (r.data || []).map(function (x) { return typeof x === 'string' ? x : (x.my_shops || x.id); });
        if (!ids.length) { return []; }
        return rows(shopSel().in('id', ids).order('created_at'));
      });
    },
    saveShop: function (id, d) {
      var row = { name: d.name, kind: d.kind, items: d.items || [], city: d.city || '', area: d.area || '', mode: d.mode || 'place', about: d.about || '', hours: d.hours || '', photo: d.photo || '' };
      var full = { street: d.street || '', mark: d.mark || '', lat: typeof d.lat === 'number' ? d.lat : null, lng: typeof d.lng === 'number' ? d.lng : null }, k;
      function send(r) { return one(id ? client.from('shops').update(r).eq('id', id).select('id') : client.from('shops').insert(r).select('id')); }
      return ready().then(function () {
        var build = function () { var all = {}; for (k in row) { all[k] = row[k]; } if (addrOk) { for (k in full) { all[k] = full[k]; } } if (ctryOk) { all.country = d.country || ''; } if (plcOk) { all.places = (d.places || []).slice(0, 3); } return all; };
        /* база ещё без страны или без адреса: страница сохраняется без них, а не теряется целиком */
        return send(build()).catch(function (e) { if (!noCol(e) || !plcOk) { throw e; } plcOk = false; return send(build()); })
          .catch(function (e) { if (!noCol(e) || !ctryOk) { throw e; } ctryOk = false; return send(build()); })
          .catch(function (e) { if (!noCol(e) || !addrOk) { throw e; } addrOk = false; return send(build()); });
      }).then(function (r) { if (!r) { throw new Error('страница не сохранилась'); } return r.id; });
    },
    hasAddress: function () { return addrOk; }, hasCountry: function () { return ctryOk; }, hasPlaces: function () { return plcOk; },
    removeShop: function (id) { return ready().then(function () { return rows(client.from('shops').delete().eq('id', id).select('id')); }).then(function (r) { if (!r.length) { throw new Error('страница не удалена'); } }); },
    /* Звёзды переписки: номера отмеченных сообщений. Если база ещё без звёзд, возвращает null, и чат работает как раньше. */
    stars: function (chatId) {
      function pack(rows, react) { var marks = {}; (rows || []).forEach(function (m) { marks[m.id] = m.react || '✦'; }); return { marks: marks, react: react }; }
      return ready().then(function () { return client.from('messages').select('id,react').eq('chat_id', chatId).or('starred.eq.true,react.not.is.null').order('id').limit(500); })
        .then(function (r) {
          if (!r.error) { return pack(r.data, true); }
          /* база ещё без реакций: остаются одни звёзды */
          return client.from('messages').select('id').eq('chat_id', chatId).eq('starred', true).order('id').limit(500).then(function (o) { return o.error ? null : pack(o.data, false); });
        });
    },
    /* Реакция: один знак на сообщение, ставит только получатель. Пустой знак снимает её. */
    react: function (id, sign) {
      return ready().then(function () { return client.from('messages').update({ react: sign || null, starred: false }).eq('id', id).select(); })
        .then(function (r) { if (r.error) { fail(r.error); } if (!r.data || !r.data.length) { throw new Error('реакция не сохранилась'); } });
    },
    /* Звезду дарит только получатель сообщения: так устроены правила базы. */
    star: function (id, on, withReact) {
      var row = { starred: !!on }; if (withReact) { row.react = null; }
      return ready().then(function () { return client.from('messages').update(row).eq('id', id).select(); })
        .then(function (r) { if (r.error) { fail(r.error); } if (!r.data || !r.data.length) { throw new Error('звезда не сохранилась'); } });
    },
    isBlocked: function (id) { return ready().then(function () { return one(client.from('blocks').select('blocked').eq('blocked', id)); }).then(function (r) { return !!r; }); },
    block: function (id) { return ready().then(function () { return client.from('blocks').insert({ blocked: id }); }).then(function (r) { if (r.error && r.error.code !== '23505') { fail(r.error); } }); },
    unblock: function (id) { return ready().then(function () { return client.from('blocks').delete().eq('blocked', id); }).then(function (r) { if (r.error) { fail(r.error); } }); },
    report: function (id, reason) { return ready().then(function () { return client.from('reports').insert({ target: id, reason: reason }); }).then(function (r) { if (r.error) { fail(r.error); } }); },

    /* Журнал вопросов без ответа: без имени и без номера пользователя. */
    logMiss: function (text, kind, region) {
      return ready().then(function () { return client.from('misses').insert({ text: text, kind: kind, region: region }); })
        .then(function (r) { if (r.error) { fail(r.error); } });
    },
    /* Фото запроса: лежат в закрытом хранилище, в папке владельца. Видит их только он сам и оператор. */
    uploadPhoto: function (requestId, index, dataUrl) {
      return ready().then(function (u) {
        var bin = atob(String(dataUrl).split(',')[1] || ''), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) { bytes[i] = bin.charCodeAt(i); }
        var path = u.id + '/' + requestId + '/' + index + '.jpg';
        return client.storage.from('request-photos').upload(path, new Blob([bytes], { type: 'image/jpeg' }), { contentType: 'image/jpeg', upsert: true })
          .then(function (r) { if (r.error) { fail(r.error); } return path; });
      });
    },
    /* только для проверки защиты: обычному пользователю сервер должен отказать */
    tryAddOffer: function (requestId) { return ready().then(function () { return client.from('offers').insert({ request_id: requestId, master_name: 'проверка', price: 1, time_text: 'проверка' }).select(); }); }
  };
})();
