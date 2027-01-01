/* Подмена библиотеки сервера для проверок: таблицы лежат в localStorage, общем для приложения и страницы оператора. */
(function () {
  function db() { return JSON.parse(localStorage.getItem('fake.db') || '{"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],"professions":[{"name":"Сантехник","price_kind":"fix"},{"name":"Юрист","price_kind":"talk"}]}'); }
  function put(d) { localStorage.setItem('fake.db', JSON.stringify(d)); }
  /* чат страницы (файл 81): c.shop и c.client. Команда — хозяин и сотрудники с правом «переписка». fake.no81 = файла ещё нет */
  function pgTeam(d, c, uid) { var s = (d.shops || []).filter(function (x) { return x.id === c.shop; })[0]; if (!s) { return false; } if (s.owner === uid) { return true; } if (((d.shop_staff || {})[s.id] || []).indexOf(uid) < 0) { return false; } var rt = ((d.shop_staff_rt || {})[s.id] || {})[uid]; return rt ? rt.indexOf('chat') >= 0 : ((d.shop_staff_lvl || {})[s.id] || {})[uid] === 2; }
  function chatMine(d, c, uid) { return c.shop ? (c.client === uid || pgTeam(d, c, uid)) : (c.a === uid || c.b === uid); }
  function chatOther(d, c, uid) { if (!c.shop) { return c.a === uid ? c.b : c.a; } if (c.client === uid) { return c.a === c.client ? c.b : c.a; } return c.client; }
  /* право сотрудника на странице (файлы 78, 84): хозяин — всегда */
  function pgRight(d, sid, uid, r) { var s = (d.shops || []).filter(function (x) { return x.id === sid; })[0]; if (!s) { return false; } if (s.owner === uid) { return true; } if (((d.shop_staff || {})[sid] || []).indexOf(uid) < 0) { return false; } var rt = ((d.shop_staff_rt || {})[sid] || {})[uid]; return rt ? rt.indexOf(r) >= 0 : (r === 'orders' || r === 'coupons' || ((d.shop_staff_lvl || {})[sid] || {})[uid] === 2); }
  function g84() { return localStorage.getItem('fake.no84') !== '1' && localStorage.getItem('fake.no81') !== '1'; }
  function uid() { return 'id-' + Math.random().toString(36).slice(2, 10); }
  function client(opts) {
    var key = opts.auth.storageKey;
    function me() { return JSON.parse(localStorage.getItem(key) || 'null'); }
    /* как база 22: писать может только тот, у кого есть учётная запись и согласие с условиями (проверка включается флагом fake.needreg) */
    function isReg() { var d0 = db(), u0 = me(); if (!u0) { return false; } if (u0.id === 'op') { return true; } var a0 = (d0.accounts || {})[u0.id]; return !!(a0 && (a0.phone || a0.email)) && (d0.terms_log || []).some(function (x) { return x.person === u0.id; }); }
    function regd() { return localStorage.getItem('fake.needreg') !== '1' || isReg(); }
    var READS = /^(handle_check$|page_extra_mine$|page_extra_of$|birthday_mine$|birthdays_today$|is_registered|terms_accept|terms_mine|account_save|my_|post_boosts$|post_counts$|post_stars_of$|promo_info$|wallet_me$|wallet_total$|room_search$|room_mine$|room_feed$|room_seen$|room_state$|room_info$|room_people$|room_pins_list$|room_bans_list$|msg_pins_list$|shop_media_list$|shop_social$|shop_followers$|shop_reviews$|shop_menu_list$|shop_venue_get$|dine_appt_slots$|shop_venue_find$|shop_venue_find2$|shop_busy_list$|shop_logos$|dine_info$|dine_mine$|dine_badge$|feed_media$|person_stats$|people_list$|friend_list$|albums_of$|album_list$|person_trust$)/;
    function Q(t) { this.t = t; this.f = []; this.op = 'select'; }
    Q.prototype.select = function (c) { if (c) { this.cols = c; } return this; };
    Q.prototype.insert = function (o) { this.op = 'insert'; this.p = o; return this; };
    Q.prototype.update = function (o) { this.op = 'update'; this.p = o; return this; };
    Q.prototype.delete = function () { this.op = 'delete'; return this; };
    Q.prototype.eq = function (k, v) { if (k === 'starred') { this.starQ = true; } this.f.push(function (r) { return r[k] === v; }); return this; };
    Q.prototype.neq = function (k, v) { this.f.push(function (r) { return r[k] !== v; }); return this; };
    Q.prototype.gt = function (k, v) { this.f.push(function (r) { return r[k] > v; }); return this; };
    Q.prototype.is = function (k, v) { this.f.push(function (r) { return (r[k] === undefined ? null : r[k]) === v; }); return this; };
    Q.prototype.not = function (k, op, v) { this.f.push(function (r) { return (r[k] === undefined ? null : r[k]) !== v; }); return this; };
    Q.prototype.ilike = function (k, v) { var re = new RegExp('^' + v.replace(/%/g, '.*') + '$', 'i'); this.f.push(function (r) { return re.test(r[k] || ''); }); return this; };
    Q.prototype.or = function (expr) { if (/react|starred/.test(expr)) { this.reactQ = true; this.f.push(function (r) { return r.starred === true || (r.react !== undefined && r.react !== null); }); return this; } var parts = expr.split(',').map(function (x) { var m = /^(\w+)\.ilike\.(.*)$/.exec(x); return [m[1], new RegExp('^' + m[2].replace(/%/g, '.*') + '$', 'i')]; }); this.f.push(function (r) { return parts.some(function (p) { return p[1].test(r[p[0]] || ''); }); }); return this; };
    Q.prototype.in = function (k, a) { this.f.push(function (r) { return a.indexOf(r[k]) >= 0; }); return this; };
    Q.prototype.order = function (k, o) { this.ord = [k, o && o.ascending === false ? -1 : 1]; return this; };
    Q.prototype.limit = function (n) { this.lim = n; return this; };
    Q.prototype.run = function () {
      /* учётные записи лежат словарём по id: читать можно только свою, как в настоящей базе */
      if (this.t === 'accounts') { var ad = db(), au = me(), ar = au && (ad.accounts || {})[au.id]; return { data: ar ? [Object.assign({ id: au.id }, ar)] : [], error: null }; }
      if (localStorage.getItem('fake.offline') === '1') { return { data: null, error: { message: 'Failed to fetch' } }; }
      if (this.op !== 'select' && this.t !== 'misses' && !regd()) { return { data: null, error: { code: 'P0001', message: 'Сначала зарегистрируйтесь: войдите по номеру или почте и примите условия.' } }; }
      var d = db(); d[this.t] = d[this.t] || []; var rows = d[this.t], u = me(), self = this, hit = function (r) { return self.f.every(function (f) { return f(r); }); };
      var op = u && u.id === 'op';
      if (this.t === 'boost_prices') { if (localStorage.getItem('fake.nopromo') === '1') { return { data: null, error: { code: 'PGRST205', message: "Could not find the table" } }; } return { data: [{ kind: 'up', price: 5, cur: 'TMT', days: 1 }, { kind: 'color', price: 3, cur: 'TMT', days: 7 }, { kind: 'urgent', price: 3, cur: 'TMT', days: 7 }], error: null }; }
      if (this.t === 'boost_orders') { return { data: (d.boost_orders || []).filter(function (o) { return u && o.who === u.id; }), error: null }; }
      if (this.t === 'post_comments' || this.t === 'comment_reports') {
        if (localStorage.getItem('fake.nofeed') === '1') { return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public." + this.t + "' in the schema cache" } }; }
        if (this.t === 'comment_reports') { if (rows.some(function (r) { return r.comment === self.p.comment && r.who === u.id; })) { return { data: null, error: { code: '23505', message: 'duplicate' } }; } rows.push({ comment: self.p.comment, who: u.id }); var nrep = rows.filter(function (r) { return r.comment === self.p.comment; }).length; if (nrep >= 3) { (d.post_comments || []).forEach(function (c) { if (c.id === self.p.comment) { c.hidden = true; } }); } put(d); return { data: null, error: null }; }
        if (this.op === 'insert') {
          var body = String(this.p.body || '').trim();
          if (!body || body.length > 300) { return { data: null, error: { code: '23514', message: 'check constraint' } }; }
          if (/(дебил|идиот|урод|сука|тупой|тупая)/i.test(body)) { return { data: null, error: { code: 'P0001', message: 'В комментарии есть грубые слова. Напишите по-доброму.' } }; }
          if (!(d.people || []).some(function (x) { return x.id === u.id; })) { return { data: null, error: { code: '23503', message: 'foreign key' } }; }
          var cmt = { id: 'k' + Date.now() + Math.floor(Math.random() * 1000), post: this.p.post, person: u.id, body: body, created_at: new Date().toISOString(), hidden: false }; rows.push(cmt); put(d);
          return { data: [{ id: cmt.id, post: cmt.post, person: cmt.person, body: cmt.body, created_at: cmt.created_at }], error: null };
        }
        return { data: rows.filter(function (r) { return !r.hidden && hit(r); }).map(function (r) { return { id: r.id, post: r.post, person: r.person, body: r.body, created_at: r.created_at }; }), error: null };
      }
      if (this.t === 'posts' || this.t === 'post_reports') {
        if (localStorage.getItem('fake.noposts') === '1') { return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.posts' in the schema cache" } }; }
        if (this.t === 'post_reports') { if (rows.some(function (r) { return r.post === self.p.post && r.reporter === u.id; })) { return { data: null, error: { code: '23505', message: 'duplicate' } }; } rows.push({ post: self.p.post, reporter: u.id, reason: self.p.reason }); if (rows.filter(function (r) { return r.post === self.p.post; }).length >= 3) { (d.posts || []).forEach(function (x) { if (x.id === self.p.post) { x.hidden = true; } }); } put(d); return { data: null, error: null }; }
        if (this.op === 'insert') {
          if (localStorage.getItem('fake.no39') === '1' && 'pics' in this.p) { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'pics' column of 'posts' in the schema cache" } }; }
          if (this.p.pics && (this.p.pics.length > (this.p.video ? 9 : 8) || !this.p.photo || this.p.pics.some(function (x) { return !/^[0-9a-f]{32}_\d{1,4}x\d{1,4}\.jpg$/.test(x); }))) { return { data: null, error: { code: '23514', message: 'check constraint posts_pics' } }; }
          if (localStorage.getItem('fake.no38') === '1' && 'video' in this.p) { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'video' column of 'posts' in the schema cache" } }; }
          if (this.p.video && (!/^[^/]+\/[0-9a-f]{32}\.(mp4|webm|mov)$/.test(this.p.video) || !this.p.photo || !(this.p.vdur >= 1 && this.p.vdur <= 60))) { return { data: null, error: { code: '23514', message: 'check constraint posts_video' } }; }
          if (localStorage.getItem('fake.noads') === '1' && 'sub' in this.p) { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'sub' column of 'posts' in the schema cache" } }; }
          if ((this.p.photo ? !/^[0-9a-f]{32}_\d{1,4}x\d{1,4}\.jpg$/.test(this.p.photo) : !this.p.sub) || !this.p.topic || ((this.p.person ? 1 : 0) + (this.p.shop ? 1 : 0)) !== 1) { return { data: null, error: { code: '23514', message: 'check constraint' } }; }
          if (this.p.person && this.p.person !== u.id) { return { data: null, error: { code: '42501', message: 'row-level security' } }; }
          if (this.p.shop && !(d.shops || []).some(function (x) { return x.id === self.p.shop && x.owner === u.id; })) { return { data: null, error: { code: '42501', message: 'row-level security' } }; }
          var post = Object.assign({ id: 'p' + Date.now() + Math.floor(Math.random() * 1000), author: u.id, created_at: new Date().toISOString(), hidden: false, person: null, shop: null }, this.p); rows.push(post); put(d); return { data: [{ id: post.id }], error: null };
        }
        if (this.op === 'delete') { rows = rows.filter(function (r) { return r.author === u.id; }); }
        if (this.op === 'select' && localStorage.getItem('fake.no39') === '1' && /\bpics\b/.test(this.cols || '')) { return { data: null, error: { code: '42703', message: 'column posts.pics does not exist' } }; }
        if (this.op === 'select' && localStorage.getItem('fake.no38') === '1' && /\bvideo\b/.test(this.cols || '')) { return { data: null, error: { code: '42703', message: 'column posts.video does not exist' } }; }
        if (this.op === 'select' && localStorage.getItem('fake.noads') === '1' && /\bfacts\b/.test(this.cols || '')) { return { data: null, error: { code: '42703', message: 'column posts.facts does not exist' } }; }
        if (this.op === 'select') { rows = rows.filter(function (r) { return !r.hidden || r.author === u.id; }); }
      }
      if (this.t === 'orders') {
        if (localStorage.getItem('fake.no45') === '1') { return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.orders' in the schema cache" } }; }
        rows = rows.filter(function (r) { return r.buyer === u.id || r.seller === u.id || (g84() && r.shop && (pgRight(d, r.shop, u.id, 'orders') || pgRight(d, r.shop, u.id, 'chat'))); });
      }
      if (this.t === 'shops') {
        if (localStorage.getItem('fake.noaddr') === '1' && (/\blat\b/.test(this.cols || '') || (this.p && 'lat' in this.p))) { return { data: null, error: { code: '42703', message: 'column shops.lat does not exist' } }; }
        if (localStorage.getItem('fake.noshops') === '1') { return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.shops' in the schema cache" } }; }
        if (this.op === 'select' || !this.op) { var seenH = d.shop_claim_seen || {}; rows = rows.filter(function (r) { return !r.draft || r.owner === u.id || (seenH[r.id] || []).indexOf(u.id) >= 0; }); }
        if (this.op === 'insert') { if (rows.filter(function (r) { return r.owner === u.id && !r.draft; }).length >= 3) { return { data: null, error: { code: 'P0001', message: 'shops_limit' } }; } var shop = Object.assign({ id: 's' + Date.now() + Math.floor(Math.random() * 1000), owner: u.id, created_at: new Date().toISOString() }, this.p); rows.push(shop); put(d); return { data: [{ id: shop.id }], error: null }; }
        if (this.op === 'update' || this.op === 'delete') { rows = rows.filter(function (r) { return r.owner === u.id; }); }
      }
      if (this.op === 'insert') {
        if (this.t === 'offers' && !op) { return { data: null, error: { code: '42501', message: 'row-level security' } }; }
        if (this.t === 'people') {
          if ((self.p.photo || '').length > 70000 || (self.p.about || '').length > 140 || (self.p.tags || []).length > 8) { return { data: null, error: { code: '23514', message: 'new row for relation "people" violates check constraint' } }; }
          if (rows.some(function (r) { return r.handle === self.p.handle; })) { return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }; }
          var card = Object.assign({ id: u.id, created_at: new Date().toISOString(), seen_at: new Date().toISOString() }, this.p); rows.push(card); put(d); return { data: [card], error: null };
        }
        if (this.t === 'messages') {
          if (('reply' in this.p || 'fwd' in this.p) && localStorage.getItem('fake.nochat35') === '1') { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'reply' column of 'messages' in the schema cache" } }; }
          var chat = (d.chats || []).filter(function (c) { return c.id === self.p.chat_id && chatMine(d, c, u.id); })[0];
          var other = chat && chatOther(d, chat, u.id);
          if (!chat || (d.blocks || []).some(function (b) { return b.blocker === other && b.blocked === u.id; })) { return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } }; }
          var seq = Number(localStorage.getItem('fake.seq') || '0') + 1; localStorage.setItem('fake.seq', String(seq));
          var msg = { id: seq, chat_id: chat.id, sender: u.id, created_at: new Date().toISOString(), text: this.p.text, read_at: null, kind: this.p.kind || 'text', file: this.p.file || null, dur: this.p.dur || null, meta: this.p.meta || null, reply: this.p.reply && (d.messages || []).some(function (x) { return x.id === self.p.reply && x.chat_id === chat.id; }) ? this.p.reply : null, fwd: this.p.fwd || '' };
          if (this.p.kind && localStorage.getItem('fake.nomedia') === '1') { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'kind' column of 'messages' in the schema cache" } }; }
          if (msg.file && msg.file.indexOf(chat.id + '/' + u.id + '/') !== 0) { return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } }; }
          rows.push(msg); chat.last_at = msg.created_at; chat.last_text = msg.text; chat.last_sender = u.id; put(d); return { data: [msg], error: null };
        }
        if (this.t === 'blocks') { var bl = { blocker: u.id, blocked: this.p.blocked }; rows.push(bl); put(d); return { data: [bl], error: null }; }
        if (this.t === 'reports') { rows.push({ reporter: u.id, target: this.p.target, reason: this.p.reason }); put(d); return { data: [], error: null }; }
        var row = Object.assign({ id: uid(), created_at: new Date().toISOString() }, this.t === 'requests' ? { user_id: u.id, status: 'new', chosen_offer: null, stars: null, tags: [], phone: null, photos: [] } : { jobs: 0, warranty_days: 0 }, this.p);
        rows.push(row); put(d); return { data: [row], error: null };
      }
      if (this.t === 'requests' && !op) { rows = rows.filter(function (r) { return r.user_id === u.id; }); }
      if (this.t === 'chats') { rows = rows.filter(function (c) { var cl = (d.chat_clears || []).filter(function (x) { return x.person === u.id && x.chat_id === c.id; })[0]; return chatMine(d, c, u.id) && (!cl || c.last_at > cl.at); }); }
      if (this.t === 'blocks') { rows = rows.filter(function (b) { return b.blocker === u.id; }); }
      if (this.t === 'messages') { var mine = (d.chats || []).filter(function (c) { return chatMine(d, c, u.id); }).map(function (c) { return c.id; }); var pgOf = {}; (d.chats || []).forEach(function (c) { if (c.shop) { pgOf[c.id] = c; } }); var isMark = this.op === 'update' && this.p && 'read_at' in this.p; rows = rows.filter(function (m) { if (isMark && pgOf[m.chat_id] && pgOf[m.chat_id].client !== u.id && m.sender !== pgOf[m.chat_id].client) { return false; } var cl = (d.chat_clears || []).filter(function (x) { return x.person === u.id && x.chat_id === m.chat_id; })[0]; return mine.indexOf(m.chat_id) >= 0 && (!cl || m.created_at > cl.at) && !m.gone_at && !(d.msg_hides || []).some(function (h) { return h.person === u.id && h.message === m.id; }); }); }
      if (this.t === 'people' && this.op === 'update') {
        if ((self.p.photo || '').length > 70000 || (self.p.about || '').length > 140 || (self.p.tags || []).length > 8) { return { data: null, error: { code: '23514', message: 'new row for relation "people" violates check constraint' } }; }
rows = rows.filter(function (r) { return r.id === u.id; });
        if (this.p.handle && d.people.some(function (r) { return r.handle === self.p.handle && r.id !== u.id; })) { return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }; }
      }
      if (this.t === 'messages' && 'starred' in (this.p || {})) {
        if (localStorage.getItem('fake.nostar') === '1') { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'starred' column" } }; }
        rows = rows.filter(function (m) { return m.sender !== u.id; });
      }
      if (this.t === 'messages' && (this.reactQ || 'react' in (this.p || {})) && localStorage.getItem('fake.noreact') === '1') { return { data: null, error: { code: '42703', message: 'column messages.react does not exist' } }; }
      if (this.t === 'messages' && 'react' in (this.p || {})) { rows = rows.filter(function (m) { return m.sender !== u.id; }); if (this.p.react !== null && ['❤️', '😂', '👍', '🙏', '🔥', '😮'].indexOf(this.p.react) < 0) { return { data: null, error: { code: '23514', message: 'check constraint' } }; } }
      if (this.t === 'messages' && (this.starQ || this.reactQ) && localStorage.getItem('fake.nostar') === '1') { return { data: null, error: { code: '42703', message: 'column messages.starred does not exist' } }; }
      if (this.op === 'update') {
        if ('phone' in this.p && localStorage.getItem('fake.nophone') === '1') { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'phone' column" } }; }
        var out = rows.filter(hit); out.forEach(function (r) { Object.assign(r, self.p); }); put(d); return { data: out, error: null };
      }
      if (this.op === 'delete') { var gone = rows.filter(hit); d[this.t] = d[this.t].filter(function (r) { return gone.indexOf(r) < 0; }); if (this.t === 'requests') { d.offers = d.offers.filter(function (o) { return !gone.some(function (g) { return g.id === o.request_id; }); }); } put(d); return { data: gone, error: null }; }
      var res = rows.filter(hit);
      if (this.ord) { var k = this.ord[0], s = this.ord[1]; res.sort(function (a, b) { return a[k] < b[k] ? -s : (a[k] > b[k] ? s : 0); }); }
      if (this.lim) { res = res.slice(0, this.lim); }
      return { data: res, error: null };
    };
    Q.prototype.then = function (a, b) { var self = this; return new Promise(function (ok) { setTimeout(function () { ok(self.run()); }, 20); }).then(a, b); };
    return {
      from: function (t) { return new Q(t); },
      rpc: function (name, args) {
        if (name === 'account_delete') {
          if (localStorage.getItem('fake.nodel') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.account_delete' } }); }
          var xd = db(), xu = me(); if (!xu) { return Promise.resolve({ data: null, error: { message: 'нужен вход' } }); }
          var bal = +((xd.wallets || {})[xu.id] || 0); if (bal > 0) { return Promise.resolve({ data: null, error: { message: 'В кошельке ' + bal + ' TMT. Сначала напишите оператору о возврате денег, потом удаляйте учётную запись.' } }); }
          ['people', 'posts', 'shops', 'messages', 'chats', 'requests', 'push_subs', 'coupons', 'promos', 'terms_log'].forEach(function (t) { if (Array.isArray(xd[t])) { xd[t] = xd[t].filter(function (r) { return r.id !== xu.id && r.person !== xu.id && r.sender !== xu.id && r.user_id !== xu.id && r.a !== xu.id && r.b !== xu.id && r.owner !== xu.id; }); } });
          if (xd.accounts) { delete xd.accounts[xu.id]; } xd.deleted_accounts = (xd.deleted_accounts || []).concat([{ id: xu.id }]); put(xd);
          return Promise.resolve({ data: true, error: null });
        }
        if (name === 'is_registered') { if (localStorage.getItem('fake.noterms') === '1' || localStorage.getItem('fake.needreg') !== '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.is_registered' } }); } return Promise.resolve({ data: isReg(), error: null }); }
        if (!READS.test(name) && !regd()) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Сначала зарегистрируйтесь: войдите по номеру или почте и примите условия.' } }); }
        if (name === 'my_posts') { if (localStorage.getItem('fake.noposts') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'no function' } }); } var pd = db(), pu = me(); return Promise.resolve({ data: (pd.posts || []).filter(function (r) { return r.author === pu.id; }).map(function (r) { return r.id; }), error: null }); }
        if (name === 'feed_media') {
          if (localStorage.getItem('fake.no38') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.feed_media' } }); }
          var fd0 = db(), per = {}; return Promise.resolve({ data: (fd0.shop_media || []).slice().reverse().filter(function (m) { per[m.shop] = (per[m.shop] || 0) + 1; return per[m.shop] <= 3; }).map(function (m) { return { id: m.id, shop: m.shop, path: m.path, thumb: m.thumb, kind: m.kind, w: m.w, h: m.h, created_at: m.created_at || new Date().toISOString() }; }), error: null });
        }
        if (/^dine_/.test(name) || name === 'delivery_quote' || name === 'delivery_to') {
          if (localStorage.getItem('fake.no59') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var od = db(), ou = me(), bad59 = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); }, ok59 = function (v) { put(od); return Promise.resolve({ data: v, error: null }); };
          od.dine_orders = od.dine_orders || []; od.dine_cfg = od.dine_cfg || {}; od.dine_book = od.dine_book || {}; od.dine_zones = od.dine_zones || {}; var no61 = localStorage.getItem('fake.no61') === '1';
          if (name === 'dine_zones_set') { if (no61) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.dine_zones_set' } }); } var sz = (od.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!sz || sz.owner !== ou.id) { return bad59('Страница не найдена.'); } od.dine_zones[args.s] = (args.z || []).map(function (x) { return String(x).trim(); }).filter(function (x, i, a2) { return x && a2.indexOf(x) === i; }); return ok59(od.dine_zones[args.s]); }
          od.dine_appt = od.dine_appt || {}; var no65 = localStorage.getItem('fake.no65') === '1';
          if (no65 && /^dine_appt/.test(name)) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          od.dine_evt = od.dine_evt || {}; var no64 = localStorage.getItem('fake.no64') === '1';
          if (no64 && /^dine_ev/.test(name)) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var no60 = localStorage.getItem('fake.no60') === '1';
          if (no60 && /^dine_book/.test(name)) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var LIVE59 = { 'new': 1, accepted: 1, ready: 1 }, shop59 = function (s) { return (od.shops || []).filter(function (x) { return x.id === s; })[0]; };
          od.dine_orders.forEach(function (o) { if (o.status === 'new' && new Date(o.expires_at).getTime() < Date.now()) { o.status = 'expired'; o.status_at = new Date().toISOString(); } });
          var json59 = function (o, ownerView) { var r = JSON.parse(JSON.stringify(o)); r.now = new Date().toISOString(); if (ownerView) { var pp = (od.people || []).filter(function (x) { return x.id === o.buyer; })[0] || {}; r.buyer = { id: o.buyer, name: pp.name || 'Гость', handle: pp.handle || '', done: od.dine_orders.filter(function (x) { return x.buyer === o.buyer && x.status === 'done'; }).length, noshow: od.dine_orders.filter(function (x) { return x.buyer === o.buyer && x.status === 'noshow'; }).length, cancel: od.dine_orders.filter(function (x) { return x.buyer === o.buyer && x.status === 'cancelled'; }).length, by: o.by ? (((od.people || []).filter(function (x) { return x.id === o.by; })[0] || {}).name || '') : '', blocked: localStorage.getItem('fake.no70') === '1' ? undefined : ((od.dine_block || {})[o.shop] || []).indexOf(o.buyer) >= 0 }; } else { delete r.buyer; r.shop_name = (shop59(o.shop) || {}).name || ''; } return r; };
          od.dine_block = od.dine_block || {};
          if (/^dine_(send|book|event|appt)$/.test(name) && localStorage.getItem('fake.no70') !== '1' && (od.dine_block[args.s] || []).indexOf(ou.id) >= 0) { return bad59('Это заведение сейчас не принимает от вас заказы и брони через приложение. Вы можете позвонить или написать ему.'); }
          if (name === 'dine_info') { var s0 = shop59(args.s), mine0 = !!(s0 && s0.owner === ou.id), a0 = od.dine_orders.filter(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind !== 'table' && o.kind !== 'event' && o.kind !== 'appt' && LIVE59[o.status]; }).slice(-1)[0], v0 = od.dine_orders.filter(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind === 'appt' && (o.status === 'new' || o.status === 'accepted'); }).slice(-1)[0], e0 = od.dine_orders.filter(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind === 'event' && (o.status === 'new' || o.status === 'accepted'); }).slice(-1)[0], b0 = od.dine_orders.filter(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind === 'table' && (o.status === 'new' || o.status === 'accepted'); }).slice(-1)[0]; if (no60) { return ok59({ accept: !!od.dine_cfg[args.s], mine: mine0, fresh: 0, active: a0 ? json59(a0, false) : null }); } return ok59({ accept: !!od.dine_cfg[args.s], book: !!od.dine_book[args.s], zones: no61 ? undefined : (od.dine_zones[args.s] || []), evt: no64 ? undefined : !!od.dine_evt[args.s], event: e0 ? json59(e0, false) : null, appt: no65 ? undefined : !!od.dine_appt[args.s], visit: v0 ? json59(v0, false) : null, booking: b0 ? json59(b0, false) : null, mine: mine0, fresh: mine0 ? od.dine_orders.filter(function (o) { return o.shop === args.s && o.status === 'new'; }).length : 0, active: a0 ? json59(a0, false) : null }); }
          if (name === 'dine_accept') { var s1 = shop59(args.s); if (!s1 || s1.owner !== ou.id) { return bad59('Страница не найдена.'); } if (args.o && !(od.shop_menu || []).some(function (x) { return x.shop === args.s; })) { return bad59('Сначала добавьте блюда в меню.'); } od.dine_cfg[args.s] = !!args.o; return ok59(!!args.o); }
          od.dine_sched = od.dine_sched || {};
          if (name === 'dine_appt_sched_set' || name === 'dine_appt_slots') {
            if (localStorage.getItem('fake.no66') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
            if (name === 'dine_appt_slots') { var bz = {}; od.dine_orders.forEach(function (o) { if (o.shop === args.s && o.kind === 'appt' && (o.status === 'new' || o.status === 'accepted')) { var k2 = new Date(o.want_at).toISOString() + '|' + ((o.ev && o.ev.dur) || ''); bz[k2] = (bz[k2] || 0) + 1; } }); var no72 = localStorage.getItem('fake.no72') === '1', sc72 = od.dine_sched[args.s] || null; return ok59({ sched: sc72, busy: Object.keys(bz).map(function (k3) { var q3 = k3.split('|'), r3 = { at: q3[0], n: bz[k3] }; if (!no72) { r3.dur = +q3[1] || (sc72 ? sc72.step : 60); } return r3; }) }); }
            var sS = (od.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!sS || sS.owner !== ou.id) { return bad59('Страница не найдена.'); }
            if (!args.d) { delete od.dine_sched[args.s]; return ok59(null); } if (!(args.d.days || []).length) { return bad59('Отметьте хотя бы один рабочий день.'); }
            var fm = +args.d.from.slice(0, 2) * 60 + +args.d.from.slice(3), tm2 = +args.d.to.slice(0, 2) * 60 + +args.d.to.slice(3); if (fm + args.d.step > tm2) { return bad59('В рабочие часы не помещается ни один приём. Проверьте время начала и конца.'); }
            od.dine_sched[args.s] = JSON.parse(JSON.stringify(args.d)); if (localStorage.getItem('fake.no72') === '1') { delete od.dine_sched[args.s].dur; } else { od.dine_sched[args.s].dur = od.dine_sched[args.s].dur || {}; } return ok59(od.dine_sched[args.s]);
          }
          if (name === 'dine_appt_accept') { var sA = (od.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!sA || sA.owner !== ou.id) { return bad59('Страница не найдена.'); } od.dine_appt[args.s] = !!args.o; return ok59(!!args.o); }
          if (name === 'dine_appt') {
            var sB = (od.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!sB) { return bad59('Страница не найдена.'); } if (sB.owner === ou.id) { return bad59('Это ваша страница: записаться к себе нельзя.'); } if (!od.dine_appt[args.s]) { return bad59('Страница сейчас не принимает записи.'); }
            if (od.dine_orders.some(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind === 'appt' && (o.status === 'new' || o.status === 'accepted'); })) { return bad59('У вас уже есть запись на этой странице. Отмените её, чтобы записаться заново.'); }
            var scA = localStorage.getItem('fake.no66') === '1' ? null : od.dine_sched[args.s]; if (scA) { var ltA = new Date(new Date(args.w).getTime() + scA.tz * 60000), mnA = ltA.getUTCHours() * 60 + ltA.getUTCMinutes(), f0 = +scA.from.slice(0, 2) * 60 + +scA.from.slice(3), t9 = +scA.to.slice(0, 2) * 60 + +scA.to.slice(3);
              if (scA.days.indexOf(ltA.getUTCDay()) < 0) { return bad59('В этот день записи нет: выходной. Выберите другой день.'); } var duA = (scA.dur && scA.dur[(args.d || {}).title]) || scA.step, grA = scA.dur && Object.keys(scA.dur).length ? 30 : scA.step; if (mnA < f0) { return bad59('Это время вне рабочих часов. Выберите время из списка.'); } if (mnA + duA > t9) { return bad59('Это время вне рабочих часов: услуга не успеет закончиться до конца рабочего дня. Выберите время пораньше.'); } if ((mnA - f0) % grA) { return bad59('Выберите время из списка.'); }
              if (od.dine_orders.filter(function (o) { return o.shop === args.s && o.kind === 'appt' && (o.status === 'new' || o.status === 'accepted') && new Date(o.want_at).getTime() < new Date(args.w).getTime() + duA * 60000 && new Date(o.want_at).getTime() + (((o.ev && o.ev.dur) || (scA.dur && scA.dur[(o.ev || {}).title]) || scA.step) * 60000) > new Date(args.w).getTime(); }).length >= scA.cap) { return bad59('Это время уже заняли. Выберите другое.'); } }
            var itA = (sB.items || []).filter(function (x) { return x.t === (args.d || {}).title; })[0] || {};
            var nA = { id: od.dine_orders.reduce(function (a2, x) { return Math.max(a2, x.id); }, 0) + 1, shop: args.s, buyer: ou.id, num: od.dine_orders.filter(function (x) { return x.shop === args.s; }).length + 1, created_at: new Date().toISOString(), kind: 'appt', want_at: args.w, guests: 0, note: String(args.n || '').trim(), lines: [], status: 'new', status_at: new Date().toISOString(), expires_at: new Date(Date.now() + 36e5).toISOString(), why: '', zone: '', ev: { title: (args.d || {}).title || '', price: Number(String(itA.p || '').replace(/\D/g, '')) || 0, cur: itA.c || 'TMT', outside: !!(args.d || {}).outside, addr: (args.d || {}).addr || '', dur: scA ? ((scA.dur && scA.dur[(args.d || {}).title]) || scA.step) : 0 } };
            if (sB.draft) { return bad59('Страница ещё не открыта: заказы и брони она пока не принимает.'); }
            od.dine_orders.push(nA); return ok59(json59(nA, false));
          }
          if (name === 'dine_evt_accept') { var s8 = (od.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!s8 || s8.owner !== ou.id) { return bad59('Страница не найдена.'); } od.dine_evt[args.s] = !!args.o; return ok59(!!args.o); }
          if (name === 'dine_event') {
            var s9 = (od.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!s9) { return bad59('Страница не найдена.'); } if (s9.owner === ou.id) { return bad59('Это ваша страница: заявку себе отправить нельзя.'); } if (!od.dine_evt[args.s]) { return bad59('Заведение сейчас не принимает заявки на мероприятия.'); }
            if (od.dine_orders.some(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind === 'event' && (o.status === 'new' || o.status === 'accepted'); })) { return bad59('У вас уже есть заявка в этом заведении. Отмените её, чтобы отправить новую.'); }
            var n8 = { id: od.dine_orders.reduce(function (a2, x) { return Math.max(a2, x.id); }, 0) + 1, shop: args.s, buyer: ou.id, num: od.dine_orders.filter(function (x) { return x.shop === args.s; }).length + 1, created_at: new Date().toISOString(), kind: 'event', want_at: args.w, guests: args.g, note: String(args.n || '').trim(), lines: [], status: 'new', status_at: new Date().toISOString(), expires_at: new Date(Date.now() + 864e5).toISOString(), why: '', zone: '', ev: args.d || {} };
            od.dine_orders.push(n8); return ok59(json59(n8, false));
          }
          if (name === 'dine_book_accept') { var s6 = shop59(args.s); if (!s6 || s6.owner !== ou.id) { return bad59('Страница не найдена.'); } od.dine_book[args.s] = !!args.o; return ok59(!!args.o); }
          if (name === 'dine_book') {
            var s7 = shop59(args.s); if (!s7) { return bad59('Страница не найдена.'); } if (s7.owner === ou.id) { return bad59('Это ваша страница: бронировать у себя не нужно.'); } if (!od.dine_book[args.s]) { return bad59('Заведение сейчас не принимает бронь.'); }
            if (!args.w || new Date(args.w).getTime() < Date.now() + 15 * 60000) { return bad59('Выберите время: не раньше чем через 15 минут и не позже чем через 30 дней.'); }
            if (od.dine_orders.some(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind === 'table' && (o.status === 'new' || o.status === 'accepted'); })) { return bad59('У вас уже есть бронь в этом заведении. Отмените её, чтобы сделать новую.'); }
            var n7 = { id: od.dine_orders.reduce(function (a2, x) { return Math.max(a2, x.id); }, 0) + 1, shop: args.s, buyer: ou.id, num: od.dine_orders.filter(function (x) { return x.shop === args.s; }).length + 1, created_at: new Date().toISOString(), kind: 'table', want_at: args.w, guests: args.g, note: String(args.n || '').trim(), lines: [], status: 'new', status_at: new Date().toISOString(), expires_at: new Date(Date.now() + 600000).toISOString(), why: '', zone: args.z || '' };
            if (args.z !== undefined && no61) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.dine_book(g, n, s, w, z)' } }); }
            od.dine_orders.push(n7); return ok59(json59(n7, false));
          }
          if (name === 'delivery_quote' || name === 'dine_deliver' || name === 'delivery_to') {
            if (localStorage.getItem('fake.no93') === '1' || localStorage.getItem('fake.no94') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
            var zq = function (sid, a) {
              var sh = shop59(sid) || {}, dl = (od.shop_delivery || {})[sid], z = dl ? dl.zones || {} : {}, c = dl ? dl.cur : '', low = function (x) { return String(x || '').trim().toLowerCase(); }, R = { 'мары': 'Марыйский велаят', 'байрамали': 'Марыйский велаят', 'алматы': 'Алматы', 'талгар': 'Алматинская область', 'конаев': 'Алматинская область' };
              if (!dl || !Object.keys(z).length) { return { zone: '', price: null, cur: c, km: null, why: 'Эта страница не доставляет.' }; }
              var sameLand = !low(a.country) || !low(sh.country) || low(a.country) === low(sh.country), sameCity = sameLand && !!low(a.city) && low(a.city) === low(sh.city), hasP = typeof a.lat === 'number' && typeof a.lng === 'number';
              if (sameCity && z.city) { return { zone: 'city', price: z.city.price, cur: c, km: null, why: '' }; }
              if (z.out) { if (!hasP) { if (!sameCity) { return { zone: '', price: null, cur: c, km: null, why: 'За город: покажите точку, куда привезти. Нажмите «Показать, где я».' }; } } else if (typeof sh.lat !== 'number') { return { zone: '', price: null, cur: c, km: null, why: 'Заведение ещё не отметило себя на карте: расстояние не посчитать.' }; } else { var rad = function (v) { return v * Math.PI / 180; }, d9 = Math.ceil(6371 * 2 * Math.asin(Math.min(1, Math.sqrt(Math.pow(Math.sin(rad(a.lat - sh.lat) / 2), 2) + Math.cos(rad(sh.lat)) * Math.cos(rad(a.lat)) * Math.pow(Math.sin(rad(a.lng - sh.lng) / 2), 2))))); if (d9 <= z.out.km) { return { zone: 'out', price: z.out.price, cur: c, km: d9, why: '' }; } return { zone: '', price: null, cur: c, km: d9, why: 'Слишком далеко: ' + d9 + ' км. Доставляют не дальше ' + z.out.km + ' км.' }; } }
              if (!low(a.city)) { return { zone: '', price: null, cur: c, km: null, why: 'Укажите город.' }; }
              if (sameLand && !sameCity) { if (z.region && R[low(sh.city)] && R[low(sh.city)] === R[low(a.city)]) { return { zone: 'region', price: z.region.price, cur: c, km: null, why: '' }; } if (z.country) { return { zone: 'country', price: z.country.price, cur: c, km: null, why: '' }; } }
              if (!sameLand && z.world) { return { zone: 'world', price: z.world.price, cur: c, km: null, why: '' }; }
              return { zone: '', price: null, cur: c, km: null, why: 'Сюда не доставляет: ' + String(a.city).trim() + (sameLand ? '' : ', ' + a.country) + '. Можно забрать самому.' };
            };
            if (name === 'delivery_to') { if (localStorage.getItem('fake.no97') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.delivery_to' } }); } var res97 = {}; Object.keys(od.shop_delivery || {}).forEach(function (sid) { var q97 = zq(sid, args.a || {}), d97 = od.shop_delivery[sid]; if (q97.zone) { res97[sid] = { zone: q97.zone, price: q97.price, cur: q97.cur, km: q97.km, min: d97.min || null, free: d97.free || null }; } }); return Promise.resolve({ data: res97, error: null }); }
            var qa = args.a || {}, qq = zq(args.s, qa), no95 = localStorage.getItem('fake.no95') === '1', dl5 = (od.shop_delivery || {})[args.s] || {}, mn5 = no95 ? 0 : Number(dl5.min) || 0, fr5 = no95 ? 0 : Number(dl5.free) || 0;
            var rule = function (q0, sm) { if (!q0.zone) { q0.min = mn5 || null; q0.free = fr5 || null; return q0; } if (mn5 && sm < mn5) { return { zone: '', price: q0.price, cur: q0.cur, km: q0.km, min: mn5, free: fr5 || null, need: mn5 - sm, why: 'Минимальный заказ для доставки — ' + mn5 + ' ' + q0.cur + '. Добавьте ещё на ' + (mn5 - sm) + '.' }; } var g5 = !!fr5 && sm >= fr5; return { zone: q0.zone, price: g5 ? 0 : q0.price, base: q0.price, cur: q0.cur, km: q0.km, why: '', min: mn5 || null, free: fr5 || null, gift: g5, more: fr5 && sm < fr5 && q0.price > 0 ? fr5 - sm : null }; };
            if (name === 'delivery_quote') { if (args.t !== undefined) { if (no95) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.delivery_quote(a, s, t)' } }); } return ok59(rule(qq, Number(args.t) || 0)); } return ok59(qq); }
            var sd = shop59(args.s); if (!sd) { return bad59('Страница не найдена.'); } if (sd.owner === ou.id) { return bad59('Это ваша страница: заказать у себя нельзя.'); } if (!od.dine_cfg[args.s]) { return bad59('Заведение сейчас не принимает заказы.'); }
            if (qa.phone && !/^\+?[0-9][0-9 ()-]{5,18}[0-9]$/.test(String(qa.phone).trim())) { return bad59('Телефон: только цифры, от 7 до 20 знаков. Можно не указывать.'); }
            if (!qq.zone) { return bad59(qq.why || 'Сюда эта страница не доставляет.'); }
            if (qq.zone !== 'out' && (String(qa.street || '').trim().length < 2 || !String(qa.house || '').trim())) { return bad59('Укажите улицу и дом: без них курьер вас не найдёт.'); }
            if (od.dine_orders.some(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind === 'delivery' && LIVE59[o.status]; })) { return bad59('У вас уже есть доставка из этого места. Дождитесь её или отмените.'); }
            var snd = [];
            (args.l || []).forEach(function (e) { var m8 = (od.shop_menu || []).filter(function (x) { return x.id === e.id && x.shop === args.s; })[0]; if (m8) { snd.push({ id: m8.id, title: m8.title, price: m8.price, cur: m8.cur, portion: m8.portion, qty: e.qty }); } });
            if (!snd.length || snd.length !== (args.l || []).length) { return bad59('Меню изменилось. Откройте его заново и соберите заказ ещё раз.'); }
            var ad = {}; ['country', 'city', 'street', 'house', 'flat', 'mark', 'phone'].forEach(function (k) { var v = String(qa[k] || '').trim(); if (v) { ad[k] = v; } }); if (typeof qa.lat === 'number') { ad.lat = qa.lat; ad.lng = qa.lng; } if (qq.km) { ad.km = qq.km; }
            var nd = { id: od.dine_orders.reduce(function (a2, x) { return Math.max(a2, x.id); }, 0) + 1, shop: args.s, buyer: ou.id, num: od.dine_orders.filter(function (x) { return x.shop === args.s; }).length + 1, created_at: new Date().toISOString(), kind: 'delivery', want_at: args.w || null, guests: 0, note: String(args.n || '').trim(), lines: snd, status: 'new', status_at: new Date().toISOString(), expires_at: new Date(Date.now() + 600000).toISOString(), why: '', deliv: ad, deliv_price: qq.price, deliv_zone: qq.zone };
            var sm5 = snd.reduce(function (a5, x) { return a5 + (Number(x.price) || 0) * x.qty; }, 0), q5 = rule(qq, sm5); if (!q5.zone) { return bad59(q5.why); } nd.deliv_price = q5.price;
            od.dine_orders.push(nd); return ok59(json59(nd, false));
          }
          if (name === 'dine_send') {
            var s2 = shop59(args.s); if (!s2) { return bad59('Страница не найдена.'); } if (s2.owner === ou.id) { return bad59('Это ваша страница: заказать у себя нельзя.'); } if (!od.dine_cfg[args.s]) { return bad59('Заведение сейчас не принимает заказы.'); }
            if (od.dine_orders.some(function (o) { return o.shop === args.s && o.buyer === ou.id && o.kind !== 'table' && o.kind !== 'event' && LIVE59[o.status]; })) { return bad59('У вас уже есть заказ в этом заведении. Дождитесь его или отмените.'); }
            var snap = [], off59 = '';
            (args.l || []).forEach(function (e) { var m9 = (od.shop_menu || []).filter(function (x) { return x.id === e.id && x.shop === args.s; })[0]; if (m9) { if (m9.off) { off59 = m9.title; } snap.push({ id: m9.id, title: m9.title, price: m9.price, cur: m9.cur, portion: m9.portion, qty: e.qty }); } });
            if (!snap.length || snap.length !== (args.l || []).length) { return bad59('Меню изменилось. Откройте его заново и соберите заказ ещё раз.'); } if (off59) { return bad59('Блюдо «' + off59 + '» закончилось. Уберите его из заказа.'); }
            var n9 = { id: od.dine_orders.reduce(function (a2, x) { return Math.max(a2, x.id); }, 0) + 1, shop: args.s, buyer: ou.id, num: od.dine_orders.filter(function (x) { return x.shop === args.s; }).length + 1, created_at: new Date().toISOString(), kind: args.k, want_at: args.w || null, guests: args.k === 'hall' ? args.g : 0, note: String(args.n || '').trim(), lines: snap, status: 'new', status_at: new Date().toISOString(), expires_at: new Date(Date.now() + 600000).toISOString(), why: '' };
            od.dine_orders.push(n9); return ok59(json59(n9, false));
          }
          if (name === 'dine_clients' || name === 'dine_client_set' || name === 'dine_client_orders') {
            if (localStorage.getItem('fake.no71') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
            var sc = shop59(args.s); if (!(function (sx) { return !!sx && (sx.owner === ou.id || ((od.shop_staff || {})[sx.id] || []).indexOf(ou.id) >= 0); })(sc)) { return bad59('Страница не найдена.'); } od.dine_client = od.dine_client || {}; var cn = od.dine_client[args.s] = od.dine_client[args.s] || {};
            var mineO = od.dine_orders.filter(function (o) { return o.shop === args.s; });
            if (name === 'dine_client_orders') { return ok59(mineO.filter(function (o) { return o.buyer === args.p; }).sort(function (x, y) { return String(y.created_at).localeCompare(String(x.created_at)); }).map(function (o) { return json59(o, true); })); }
            if (name === 'dine_client_set') { if (!mineO.some(function (o) { return o.buyer === args.p; })) { return bad59('Это не ваш клиент: у него нет заказов на этой странице.'); } var nv = String(args.n || '').replace(/\s+/g, ' ').trim(); if (nv.length > 300) { return bad59('Заметка слишком длинная: до 300 знаков.'); } cn[args.p] = { note: nv, star: !!args.st }; return ok59(cn[args.p]); }
            var agg = {}; mineO.forEach(function (o) { var a2 = agg[o.buyer] = agg[o.buyer] || { id: o.buyer, n: 0, done: 0, cancel: 0, noshow: 0, live: 0, last: '' }; a2.n += 1; if (o.status === 'done') { a2.done += 1; } if (o.status === 'cancelled') { a2.cancel += 1; } if (o.status === 'noshow') { a2.noshow += 1; } if (o.status === 'new' || o.status === 'accepted' || o.status === 'ready') { a2.live += 1; } if (String(o.created_at) > a2.last) { a2.last = String(o.created_at); } });
            var qq2 = String(args.q || '').toLowerCase(), rowsC = Object.keys(agg).map(function (k) { var pe = (od.people || []).filter(function (x) { return x.id === k; })[0] || {}, x = agg[k], c0 = cn[k] || {}; x.name = pe.name || 'Гость'; x.handle = pe.handle || ''; x.photo = pe.photo || ''; x.note = c0.note || ''; x.star = !!c0.star; x.blocked = ((od.dine_block || {})[args.s] || []).indexOf(k) >= 0; return x; });
            var tot = rowsC.length; rowsC = rowsC.filter(function (x) { return !qq2 || x.name.toLowerCase().indexOf(qq2) >= 0 || x.handle.toLowerCase().indexOf(qq2.replace('@', '')) >= 0 || x.note.toLowerCase().indexOf(qq2) >= 0; }).sort(function (x, y) { return (y.star - x.star) || String(y.last).localeCompare(String(x.last)); });
            return ok59({ total: tot, list: rowsC.slice(args.off || 0, (args.off || 0) + 40) });
          }
          if (name === 'dine_block_set' || name === 'dine_blocked') {
            if (localStorage.getItem('fake.no70') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
            var sb = shop59(args.s); if (!(function (sx) { return !!sx && (sx.owner === ou.id || ((od.shop_staff || {})[sx.id] || []).indexOf(ou.id) >= 0); })(sb)) { return bad59('Страница не найдена.'); } var lb = od.dine_block[args.s] = od.dine_block[args.s] || [];
            if (name === 'dine_blocked') { return ok59(lb.map(function (id) { var pe = (od.people || []).filter(function (x) { return x.id === id; })[0] || {}; return { id: id, name: pe.name || 'Гость' }; })); }
            if (args.v) { if (lb.indexOf(args.p) < 0) { lb.push(args.p); } } else { od.dine_block[args.s] = lb.filter(function (x) { return x !== args.p; }); } return ok59(!!args.v);
          }
          if (name === 'dine_cancel' && localStorage.getItem('fake.no70') === '1' && args.w !== undefined) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.dine_cancel(i, w)' } }); }
          var why70 = { plans: 'изменились планы', late: 'не успеваю ко времени', sick: 'плохо себя чувствую', guests: 'изменилось число гостей', mistake: 'ошибся при оформлении', place: 'выбрали другое место', other: 'личные обстоятельства' }; if (name === 'dine_cancel' && localStorage.getItem('fake.no70') !== '1' && !why70[args.w]) { return bad59('Выберите причину отмены: заведение должно знать, почему вы не придёте.'); }
          if (name === 'dine_cancel') { var c9 = od.dine_orders.filter(function (o) { return o.id === args.i && o.buyer === ou.id && (o.status === 'new' || ((o.kind === 'table' || o.kind === 'event' || o.kind === 'appt') && o.status === 'accepted')); })[0]; if (!c9) { return bad59('Заказ уже нельзя отменить здесь: заведение ответило. Позвоните или напишите ему.'); } c9.status = 'cancelled'; if (why70[args.w]) { c9.why = why70[args.w]; } c9.status_at = new Date().toISOString(); return ok59(json59(c9, false)); }
          if (name === 'dine_rate') { if (localStorage.getItem('fake.no61') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.dine_rate' } }); } var r9 = od.dine_orders.filter(function (o) { return o.id === args.i && o.buyer === ou.id; })[0]; if (!r9) { return bad59('Заказ не найден.'); } if (r9.status !== 'done') { return bad59('Оценить можно только выданный заказ или состоявшуюся бронь.'); } r9.stars = args.st; r9.rate_note = String(args.n || '').trim() || null; r9.rated_at = r9.rated_at || new Date().toISOString(); return ok59(json59(r9, false)); }
          if (name === 'dine_mine') { return ok59(od.dine_orders.filter(function (o) { return o.buyer === ou.id; }).slice(-30).reverse().map(function (o) { return json59(o, false); })); }
          if (name === 'dine_list') { var s3 = shop59(args.s); if (!(function (sx) { return !!sx && (sx.owner === ou.id || ((od.shop_staff || {})[sx.id] || []).indexOf(ou.id) >= 0); })(s3)) { return bad59('Страница не найдена.'); } return ok59({ accept: !!od.dine_cfg[args.s], book: no60 ? undefined : !!od.dine_book[args.s], zones: no61 || no60 ? undefined : (od.dine_zones[args.s] || []), evt: no64 ? undefined : !!od.dine_evt[args.s], appt: no65 ? undefined : !!od.dine_appt[args.s], list: od.dine_orders.filter(function (o) { return o.shop === args.s; }).slice().reverse().map(function (o) { return json59(o, true); }) }); }
          if (name === 'dine_set') {
            var o9 = od.dine_orders.filter(function (o) { var sx = shop59(o.shop) || {}; return o.id === args.i && (sx.owner === ou.id || ((od.shop_staff || {})[sx.id] || []).indexOf(ou.id) >= 0); })[0]; if (!o9) { return bad59('Заказ не найден.'); } o9.by = ou.id;
            var okT = (o9.kind === 'table' || o9.kind === 'event' || o9.kind === 'appt') ? ((o9.status === 'new' && /^(accepted|declined)$/.test(args.st)) || (o9.status === 'accepted' && /^(done|noshow|declined)$/.test(args.st))) : ((o9.status === 'new' && /^(accepted|declined)$/.test(args.st)) || (o9.status === 'accepted' && /^(ready|declined)$/.test(args.st)) || (o9.status === 'ready' && /^(done|noshow)$/.test(args.st)));
            if (!okT) { return bad59(o9.status === 'expired' ? 'Время ответа вышло: заказ уже отменён.' : (o9.status === 'cancelled' ? 'Гость уже отменил этот заказ.' : 'Так изменить заказ нельзя. Обновите список.')); }
            o9.status = args.st; o9.status_at = new Date().toISOString(); o9.why = (args.st === 'declined' || (args.st === 'accepted' && (o9.kind === 'event' || o9.kind === 'appt'))) ? String(args.w || '').trim() : ((o9.kind === 'event' || o9.kind === 'appt') ? o9.why : ''); return ok59(json59(o9, true));
          }
          if (name === 'dine_badge') { return ok59({ mine: od.dine_orders.filter(function (o) { return o.buyer === ou.id; }).slice(-5).reverse().map(function (o) { return { id: o.id, shop: o.shop, num: o.num, kind: o.kind, status: o.status, status_at: o.status_at }; }), shops: (od.shops || []).filter(function (s) { return (function (sx) { return !!sx && (sx.owner === ou.id || ((od.shop_staff || {})[sx.id] || []).indexOf(ou.id) >= 0); })(s) && (od.dine_cfg[s.id] || od.dine_book[s.id] || od.dine_evt[s.id] || od.dine_appt[s.id]); }).map(function (s) { return { shop: s.id, name: s.name, fresh: od.dine_orders.filter(function (o) { return o.shop === s.id && o.status === 'new'; }).length }; }) }); }
        }
        if (name === 'shop_inbox' || name === 'shop_inbox_badge') {
          if (localStorage.getItem('fake.no81') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var xd = db(), xu = me(), unr = function (c) { return (xd.messages || []).filter(function (m) { return m.chat_id === c.id && m.sender === c.client && !m.read_at && !m.gone_at; }).length; };
          if (name === 'shop_inbox_badge') { return Promise.resolve({ data: (xd.shops || []).filter(function (s) { return pgTeam(xd, { shop: s.id }, xu.id); }).map(function (s) { return { shop: s.id, unread: (xd.chats || []).filter(function (c) { return c.shop === s.id && unr(c) > 0; }).length }; }), error: null }); }
          if (!pgTeam(xd, { shop: args.s }, xu.id)) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Страница не найдена.' } }); }
          return Promise.resolve({ data: (xd.chats || []).filter(function (c) { return c.shop === args.s && c.last_text; }).sort(function (a, b) { return a.last_at < b.last_at ? 1 : -1; }).map(function (c) { var pe = (xd.people || []).filter(function (x) { return x.id === c.client; })[0] || {}, ls = (xd.people || []).filter(function (x) { return x.id === c.last_sender; })[0] || {}; return { id: c.id, last_at: c.last_at, last_text: c.last_text, client: c.client, last_ours: !!c.last_sender && c.last_sender !== c.client, last_by: c.last_sender && c.last_sender !== c.client ? (ls.name || '') : '', unread: unr(c), person: { id: pe.id, name: pe.name, handle: pe.handle, photo: pe.photo || '', city: pe.city || '', seen_at: pe.seen_at } }; }), error: null });
        }
        if (/^shop_staff_|^my_staff_shops$|^my_staff_invites$/.test(name)) {
          if (localStorage.getItem('fake.no76') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var sd = db(), su = me(), SOK = function (v) { put(sd); return Promise.resolve({ data: v, error: null }); }, SNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); }; sd.shop_staff = sd.shop_staff || {};
          if (name === 'my_staff_invites') { if (localStorage.getItem('fake.no77') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); } return SOK((sd.shops || []).filter(function (x) { return ((sd.shop_staff_inv || {})[x.id] || []).indexOf(su.id) >= 0; }).map(function (x) { return { id: x.id, name: x.name, kind: x.kind, city: x.city, photo: '', lvl: ((sd.shop_staff_lvl || {})[x.id] || {})[su.id] === 2 ? 2 : 1 }; })); }
          if (name === 'my_staff_shops') { return SOK((sd.shops || []).filter(function (x) { return (sd.shop_staff[x.id] || []).indexOf(su.id) >= 0; }).map(function (x) { return { id: x.id, name: x.name, kind: x.kind, city: x.city, photo: '', lvl: ((sd.shop_staff_lvl || {})[x.id] || {})[su.id] === 2 ? 2 : 1, rights: localStorage.getItem('fake.no78') === '1' ? undefined : (((sd.shop_staff_rt || {})[x.id] || {})[su.id] || (((sd.shop_staff_lvl || {})[x.id] || {})[su.id] === 2 ? ['orders', 'posts', 'menu', 'setup', 'coupons', 'chat'] : ['orders', 'coupons'])), mute: !!(((sd.shop_staff_mute || {})[x.id] || {})[su.id]), fresh: (sd.dine_orders || []).filter(function (o) { return o.shop === x.id && o.status === 'new'; }).length }; })); }
          var ssh = (sd.shops || []).filter(function (x) { return x.id === args.s; })[0], sl = sd.shop_staff[args.s] = sd.shop_staff[args.s] || [];
          var no77 = localStorage.getItem('fake.no77') === '1'; sd.shop_staff_inv = sd.shop_staff_inv || {}; sd.shop_staff_lvl = sd.shop_staff_lvl || {}; sd.shop_staff_cap = sd.shop_staff_cap || {};
          var sinv = sd.shop_staff_inv[args.s] = sd.shop_staff_inv[args.s] || [], slv = sd.shop_staff_lvl[args.s] = sd.shop_staff_lvl[args.s] || {}; var no78 = no77 || localStorage.getItem('fake.no78') === '1'; sd.shop_staff_rt = sd.shop_staff_rt || {}; sd.shop_staff_mute = sd.shop_staff_mute || {}; var srt = sd.shop_staff_rt[args.s] = sd.shop_staff_rt[args.s] || {}, PRE78 = function (l) { return l === 2 ? ['orders', 'posts', 'menu', 'setup', 'coupons', 'chat'] : ['orders', 'coupons']; }, no202 = function () { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); };
          var srow = function (i, okv) { var pe = (sd.people || []).filter(function (x) { return x.id === i; })[0] || {}; var r = { id: i, name: pe.name || '', handle: pe.handle || '', photo: '' }; if (!no77) { r.lvl = slv[i] === 2 ? 2 : 1; r.ok = okv; } if (!no78) { r.rights = srt[i] || PRE78(r.lvl); } return r; };
          var slist = function () { var l = sl.map(function (i) { return srow(i, true); }); if (no77) { return l; } return { cap: sd.shop_staff_cap[args.s] || (no78 ? 2 : 10), list: l.concat(sinv.map(function (i) { return srow(i, false); })) }; };
          if (name === 'shop_staff_answer') { if (no77) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); } var ai = sinv.indexOf(su.id); if (ai < 0) { return SNO('Приглашение не найдено: возможно, хозяин его отменил.'); } sinv.splice(ai, 1); if (args.yes) { sl.push(su.id); } else { delete slv[su.id]; } return SOK(!!args.yes); }
          if (name === 'shop_staff_mute') { if (no78) { return no202(); } if (sl.indexOf(su.id) < 0) { return SNO('Страница не найдена.'); } sd.shop_staff_mute[args.s] = sd.shop_staff_mute[args.s] || {}; sd.shop_staff_mute[args.s][su.id] = !!args.v; return SOK(!!args.v); }
          if (name === 'shop_staff_del') { if (!ssh || (ssh.owner !== su.id && args.p !== su.id)) { return SNO('Страница не найдена.'); } var di = sl.indexOf(args.p); if (di >= 0) { sl.splice(di, 1); } var dj = sinv.indexOf(args.p); if (dj >= 0) { sinv.splice(dj, 1); } delete slv[args.p]; return SOK(true); }
          if (!ssh || ssh.owner !== su.id) { return SNO('Страница не найдена.'); }
          if (name === 'shop_staff_level') { if (no77) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); } slv[args.p] = args.l === 2 ? 2 : 1; delete srt[args.p]; return SOK(slist()); }
          if (name === 'shop_staff_rights') { if (no78) { return no202(); } var cl = (args.r || []).filter(function (x, i2, a2) { return ['orders', 'posts', 'menu', 'setup', 'coupons', 'chat'].indexOf(x) >= 0 && a2.indexOf(x) === i2; }); if (!cl.length) { return SNO('Оставьте хотя бы одно право или уберите сотрудника.'); } srt[args.p] = cl; slv[args.p] = cl.some(function (x) { return ['posts', 'menu', 'setup'].indexOf(x) >= 0; }) ? 2 : 1; return SOK(slist()); }
          if (name === 'shop_staff_add') {
            if (!no77 && args.l === undefined) { args.l = 1; } if (no77 && args.l !== undefined) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.shop_staff_add(h, l, s)' } }); }
            var hv = String(args.h || '').trim().replace(/^@/, '').toLowerCase(), pp = (sd.people || []).filter(function (x) { return String(x.handle || '').toLowerCase() === hv; })[0]; if (!hv) { return SNO('Напишите @имя сотрудника.'); } if (!pp) { return SNO('Человека с таким @именем нет. Проверьте, как оно написано у него в профиле.'); } if (pp.id === su.id) { return SNO('Вы хозяин страницы: добавлять себя не нужно.'); }
            if (no77) { if (sl.indexOf(pp.id) < 0) { sl.push(pp.id); } }
            else { if (sl.indexOf(pp.id) >= 0 || sinv.indexOf(pp.id) >= 0) { return SNO('Этот человек уже в списке.'); } var cap = sd.shop_staff_cap[args.s] || (no78 ? 2 : 10); if (sl.length + sinv.length >= cap) { return SNO('Сотрудников уже ' + cap + ': это предел для страницы.'); } sinv.push(pp.id); slv[pp.id] = args.l === 2 ? 2 : 1; }
          }
          return SOK(slist());
        }
        if (name === 'shop_logos' || name === 'shop_logo_set') {
          if (localStorage.getItem('fake.no75') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var ld = db(), lu = me(); ld.shop_logo = ld.shop_logo || {};
          if (name === 'shop_logos') { var lm = {}; (args.ids || []).forEach(function (i) { if (ld.shop_logo[i]) { lm[i] = ld.shop_logo[i]; } }); return Promise.resolve({ data: lm, error: null }); }
          var ls = (ld.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!ls || ls.owner !== lu.id) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Страница не найдена.' } }); }
          var lo = ld.shop_logo[args.s] || ''; if (args.p) { ld.shop_logo[args.s] = args.p; } else { delete ld.shop_logo[args.s]; } put(ld); return Promise.resolve({ data: lo && lo !== args.p ? lo : '', error: null });
        }
        if (name === 'shop_busy_set' || name === 'shop_busy_list') {
          if (localStorage.getItem('fake.no73') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var bd = db(), bu = me(); bd.shop_busy = bd.shop_busy || {}; var bl = bd.shop_busy[args.s] = bd.shop_busy[args.s] || [];
          if (name === 'shop_busy_set') { var bs = (bd.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!bs || bs.owner !== bu.id) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Страница не найдена.' } }); } var bi = bl.indexOf(args.d); if (args.v && bi < 0) { bl.push(args.d); bl.sort(); } if (!args.v && bi >= 0) { bl.splice(bi, 1); } put(bd); }
          return Promise.resolve({ data: bl.slice(), error: null });
        }
        if (/^shop_(draft_set|handover_)/.test(name)) {
          if (localStorage.getItem('fake.no74') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var hd = db(), hu = me(), HOK = function (v) { put(hd); return Promise.resolve({ data: v, error: null }); }, HNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          hd.shop_claims = hd.shop_claims || {}; hd.shop_claim_seen = hd.shop_claim_seen || {};
          var hst = function (s) { var sh = (hd.shops || []).filter(function (x) { return x.id === s; })[0]; return { draft: !!sh.draft, token: hd.shop_claims[s] || null, expires: hd.shop_claims[s] ? new Date(Date.now() + 30 * 864e5).toISOString() : null, seen: (hd.shop_claim_seen[s] || []).length }; };
          if (name === 'shop_handover_info' || name === 'shop_handover_take') {
            var hk = Object.keys(hd.shop_claims).filter(function (k) { return hd.shop_claims[k] === String(args.t || '').toLowerCase(); })[0], hs = hk && (hd.shops || []).filter(function (x) { return x.id === hk; })[0], mineN = (hd.shops || []).filter(function (x) { return x.owner === hu.id && !x.draft; }).length;
            if (name === 'shop_handover_info') { if (!hs) { return HOK(null); } if (hs.owner !== hu.id) { hd.shop_claim_seen[hk] = hd.shop_claim_seen[hk] || []; if (hd.shop_claim_seen[hk].indexOf(hu.id) < 0) { hd.shop_claim_seen[hk].push(hu.id); } } return HOK({ id: hs.id, name: hs.name, kind: hs.kind, city: hs.city, area: hs.area, photo: '', mine: hs.owner === hu.id, draft: !!hs.draft, full: mineN >= 3 }); }
            if (!hs) { return HNO('Ссылка больше не действует. Попросите прислать новую.'); } if (hs.owner === hu.id) { return HNO('Это уже ваша страница.'); } if (mineN >= 3) { return HNO('У вас уже три страницы. Удалите или скройте одну, чтобы забрать эту.'); }
            hs.owner = hu.id; hs.draft = false; delete hd.shop_claims[hk]; delete hd.shop_claim_seen[hk]; return HOK(hs.id);
          }
          var hsh = (hd.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!hsh || hsh.owner !== hu.id) { return HNO('Страница не найдена.'); }
          if (name === 'shop_draft_set') { if (!args.v && (hd.shops || []).filter(function (x) { return x.owner === hu.id && !x.draft && x.id !== args.s; }).length >= 3) { return HNO('Открытых страниц уже три. Скройте или удалите одну из них.'); } if (args.v && (hd.dine_orders || []).some(function (o) { return o.shop === args.s && ['new', 'accepted', 'ready'].indexOf(o.status) >= 0; })) { return HNO('На странице есть незакрытые заказы или брони. Сначала закройте их.'); } hsh.draft = !!args.v; return HOK(!!args.v); }
          if (name === 'shop_handover_link') { delete hd.shop_claims[args.s]; delete hd.shop_claim_seen[args.s]; if (args.v) { hd.shop_claims[args.s] = ('t' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + 'aaaaaaaaaaaaaaaaaaaaaaaa').replace(/[^a-z0-9]/g, '').slice(0, 24); } return HOK(hst(args.s)); }
          return HOK(hst(args.s));
        }
        if (/^shop_venue_/.test(name)) {
          if (localStorage.getItem('fake.no62') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var vd = db(), vu = me(); vd.shop_venue = vd.shop_venue || {};
          if (name === 'shop_venue_find2' && localStorage.getItem('fake.no73') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.shop_venue_find2' } }); }
          if (name === 'shop_venue_find' || name === 'shop_venue_find2') {
            if (localStorage.getItem('fake.no63') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.shop_venue_find' } }); }
            var has63 = function (a2, b2) { return (b2 || []).every(function (x) { return (a2 || []).indexOf(x) >= 0; }); }, w63 = args.pwant || {};
            var out63 = (vd.shops || []).filter(function (s) { var v = vd.shop_venue[s.id]; if (!v || s.draft) { return false; } if (args.pmax && !(v.bprice > 0 && v.bprice <= args.pmax && (v.bcur || 'TMT') === (args.pcur || 'TMT'))) { return false; } if (args.pcity && String(s.city || '').toLowerCase() !== String(args.pcity).toLowerCase()) { return false; } if (args.pguests && Math.max(v.seats || 0, v.banquet || 0) < args.pguests) { return false; } if (args.pchk && v.chk !== args.pchk) { return false; }
              return has63(v.events, w63.events) && has63(v.feats, w63.feats) && has63(v.extra, w63.extra) && (!(w63.cuisine || []).length || (w63.cuisine || []).some(function (x) { return (v.cuisine || []).indexOf(x) >= 0; })); })
              .sort(function (a2, b2) { var va = vd.shop_venue[a2.id], vb2 = vd.shop_venue[b2.id]; return Math.max(vb2.seats || 0, vb2.banquet || 0) - Math.max(va.seats || 0, va.banquet || 0); })
              .map(function (s) { return { id: s.id, name: s.name, kind: s.kind, city: s.city, area: s.area, photo: '', venue: vd.shop_venue[s.id], busy: !!(args.pday && ((vd.shop_busy || {})[s.id] || []).indexOf(args.pday) >= 0) }; });
            if (name === 'shop_venue_find2') { out63.sort(function (a2, b2) { return (a2.busy ? 1 : 0) - (b2.busy ? 1 : 0); }); } else { out63.forEach(function (x) { delete x.busy; }); }
            return Promise.resolve({ data: out63, error: null });
          }
          if (name === 'shop_venue_get') { return Promise.resolve({ data: vd.shop_venue[args.s] || null, error: null }); }
          if (!(vd.shops || []).some(function (x) { return x.id === args.s && x.owner === vu.id; })) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Страница не найдена.' } }); }
          var vv = JSON.parse(JSON.stringify(args.d || {})); if (vv.nohall) { vv.seats = 0; vv.banquet = 0; } vd.shop_venue[args.s] = vv; put(vd); return Promise.resolve({ data: vv, error: null });
        }
        if (/^shop_menu_/.test(name)) {
          if (localStorage.getItem('fake.no58') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var nd = db(), nu = me(), bad58 = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); }; nd.shop_menu = nd.shop_menu || []; nd.shop_menu_cats = nd.shop_menu_cats || {};
          var mine58 = function (s) { return (nd.shops || []).some(function (x) { return x.id === s && x.owner === nu.id; }); };
          var tidy58 = function (s) { var have = []; nd.shop_menu.filter(function (x) { return x.shop === s; }).forEach(function (x) { if (have.indexOf(x.cat) < 0) { have.push(x.cat); } }); var res = (nd.shop_menu_cats[s] || []).filter(function (c, i, a2) { return have.indexOf(c) >= 0 && a2.indexOf(c) === i; }); have.forEach(function (c) { if (res.indexOf(c) < 0) { res.push(c); } }); nd.shop_menu_cats[s] = res; };
          if (name === 'shop_menu_list') { return Promise.resolve({ data: { cats: nd.shop_menu_cats[args.s] || [], items: nd.shop_menu.filter(function (x) { return x.shop === args.s; }).map(function (x) { return { id: x.id, cat: x.cat, title: x.title, body: x.body, price: x.price, cur: x.cur, portion: x.portion, photo: x.photo, off: x.off }; }) }, error: null }); }
          if (name === 'shop_menu_save') {
            if (!mine58(args.s)) { return bad58('Страница не найдена.'); } if (String(args.t || '').trim().length < 2) { return bad58('Название блюда: от 2 до 60 знаков.'); } if (!String(args.c || '').trim()) { return bad58('Укажите раздел меню: до 40 знаков.'); }
            var row58;
            if (args.i === null || args.i === undefined) { row58 = { id: nd.shop_menu.reduce(function (a2, x) { return Math.max(a2, x.id); }, 0) + 1, shop: args.s, owner: nu.id, off: !!args.o }; nd.shop_menu.push(row58); }
            else { row58 = nd.shop_menu.filter(function (x) { return x.id === args.i && x.owner === nu.id; })[0]; if (!row58) { return bad58('Блюдо не найдено.'); } }
            row58.cat = String(args.c).trim(); row58.title = String(args.t).trim(); row58.body = args.b || ''; row58.price = args.p || 0; row58.cur = args.cu || 'TMT'; row58.portion = args.po || ''; row58.photo = args.ph || ''; tidy58(args.s); put(nd); return Promise.resolve({ data: row58.id, error: null });
          }
          if (name === 'shop_menu_off' || name === 'shop_menu_delete') {
            var d58 = nd.shop_menu.filter(function (x) { return x.id === args.i && x.owner === nu.id; })[0]; if (!d58) { return bad58('Блюдо не найдено.'); }
            if (name === 'shop_menu_off') { d58.off = !!args.o; put(nd); return Promise.resolve({ data: d58.off, error: null }); }
            nd.shop_menu = nd.shop_menu.filter(function (x) { return x !== d58; }); tidy58(d58.shop); put(nd); return Promise.resolve({ data: d58.photo, error: null });
          }
          if (!mine58(args.s)) { return bad58('Страница не найдена.'); }
          if (name === 'shop_menu_cats_set') { nd.shop_menu_cats[args.s] = args.c || []; }
          if (name === 'shop_menu_cat_rename') { nd.shop_menu.forEach(function (x) { if (x.shop === args.s && x.cat === args.a) { x.cat = args.b; } }); nd.shop_menu_cats[args.s] = (nd.shop_menu_cats[args.s] || []).map(function (c) { return c === args.a ? args.b : c; }); }
          tidy58(args.s); put(nd); return Promise.resolve({ data: nd.shop_menu_cats[args.s], error: null });
        }
        if (/^shop_media_(add|delete|list)$/.test(name)) {
          if (localStorage.getItem('fake.no37') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var md = db(), mu = me(); md.shop_media = md.shop_media || [];
          if (name === 'shop_media_list') { return Promise.resolve({ data: md.shop_media.filter(function (x) { return x.shop === args.s; }), error: null }); }
          if (name === 'shop_media_add') { if (!(md.shops || []).some(function (x) { return x.id === args.s && x.owner === mu.id; })) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Страница не найдена.' } }); } var nm = { id: md.shop_media.reduce(function (a, x) { return Math.max(a, x.id); }, 0) + 1, shop: args.s, owner: mu.id, path: args.p, thumb: args.th || '', kind: args.k === 'video' ? 'video' : 'photo', w: args.ww, h: args.hh }; md.shop_media.push(nm); put(md); return Promise.resolve({ data: nm.id, error: null }); }
          var dm = md.shop_media.filter(function (x) { return x.id === args.i && x.owner === mu.id; })[0]; if (!dm) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Файл не найден.' } }); } md.shop_media = md.shop_media.filter(function (x) { return x !== dm; }); put(md); return Promise.resolve({ data: [dm.path, dm.thumb], error: null });
        }
        if (name === 'handle_check') {
          /* fake.no44 = файл 44 ещё не выполнен. Журнал смен — d.hlog: [{person, handle, at}] */
          if (localStorage.getItem('fake.no44') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.handle_check' } }); }
          var hd = db(), hu = me(), DAY = 86400000, hl = hd.hlog || [], mine = (hd.people || []).filter(function (x) { return hu && x.id === hu.id; })[0];
          var st = mine && mine.handle === args.h ? 'mine' : ((hd.people || []).some(function (x) { return x.handle === args.h; }) ? 'taken' : (hl.some(function (l) { return l.handle === args.h && (!hu || l.person !== hu.id) && Date.now() - new Date(l.at).getTime() < 90 * DAY; }) ? 'held' : 'free'));
          var gr = !mine || Date.now() - new Date(mine.created_at).getTime() < DAY, can = true, nx = null;
          if (mine && !gr) { var lastT = 0; hl.forEach(function (l) { if (l.person === hu.id) { lastT = Math.max(lastT, new Date(l.at).getTime()); } }); if (lastT && Date.now() - lastT < 180 * DAY) { can = false; var dn = new Date(lastT + 180 * DAY); nx = ('0' + dn.getDate()).slice(-2) + '.' + ('0' + (dn.getMonth() + 1)).slice(-2) + '.' + dn.getFullYear(); } }
          return Promise.resolve({ data: { state: st, can: can, next: nx, grace: gr }, error: null });
        }
        if (name.indexOf('page_extra') === 0) {
          /* fake.no43 = файл 43 ещё не выполнен */
          if (localStorage.getItem('fake.no43') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var ed = db(), eu = me(); ed.extra = ed.extra || {};
          if (!eu) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Нужно войти.' } }); }
          if (name === 'page_extra_mine') { return Promise.resolve({ data: (ed.extra[eu.id] || {}).own || {}, error: null }); }
          if (name === 'page_extra_of') { return Promise.resolve({ data: (ed.extra[args.p] || {}).pub || {}, error: null }); }
          if (name === 'page_extra_set') { ed.extra[eu.id] = { own: JSON.parse(JSON.stringify(args.pown || {})), pub: JSON.parse(JSON.stringify(args.ppub || {})) }; put(ed); return Promise.resolve({ data: null, error: null }); }
        }
        if (name.indexOf('birthday') === 0) {
          /* fake.no42 = файл 42 ещё не выполнен; fake.today = «сегодня» как ДД.ММ для проверок */
          if (localStorage.getItem('fake.no42') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var bd = db(), bu = me(); bd.bdays = bd.bdays || {};
          var BOK = function (v) { put(bd); return Promise.resolve({ data: v === undefined ? null : v, error: null }); }, BNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          if (!bu) { return BNO('Нужно войти.'); }
          if (name === 'birthday_mine') { var mine = bd.bdays[bu.id]; return BOK(mine ? [mine] : []); }
          if (name === 'birthday_clear') { delete bd.bdays[bu.id]; return BOK(); }
          if (name === 'birthday_set') {
            var breg = (bd.auth || []).filter(function (x) { return x.id === bu.id && (x.email || x.phone); })[0]; if (!breg && bu.id !== 'op') { return BNO('Сначала зарегистрируйтесь.'); }
            var dt = new Date(args.py || 2000, args.pm - 1, args.pd); if (!(args.pm >= 1 && args.pm <= 12) || dt.getMonth() !== args.pm - 1 || dt.getDate() !== args.pd) { return BNO('Такого дня нет в календаре.'); }
            if (args.py) { var lim = new Date(); lim.setFullYear(lim.getFullYear() - 18); if (args.py < 1900 || dt > new Date()) { return BNO('Проверьте год.'); } if (dt > lim) { return BNO('СЭМ — для тех, кому есть 18 лет.'); } }
            bd.bdays[bu.id] = { d: args.pd, m: args.pm, y: args.py || null, show: args.pshow !== false }; return BOK();
          }
          if (name === 'birthdays_today') {
            var ft = (localStorage.getItem('fake.today') || '').split('.'), nowd = new Date(), td = ft.length === 2 ? +ft[0] : nowd.getDate(), tm = ft.length === 2 ? +ft[1] : nowd.getMonth() + 1;
            if (args.pd !== td || args.pm !== tm) { return BOK([]); }
            var fol = function (id) { return (bd.follows || []).some(function (f) { return f.who === bu.id && f.person === id; }); };
            var fri = function (id) { return (bd.friends || []).some(function (f) { return f.ok && ((f.who === bu.id && f.whom === id) || (f.whom === bu.id && f.who === id)); }); };
            var out = []; Object.keys(bd.bdays).forEach(function (id) { var b = bd.bdays[id]; if (id === bu.id || !b.show || b.m !== args.pm || b.d !== args.pd || !(fol(id) || fri(id))) { return; } var pp = (bd.people || []).filter(function (x) { return x.id === id; })[0]; if (pp) { out.push({ id: id, handle: pp.handle, name: pp.name, photo: pp.photo || '', friend: fri(id) }); } });
            return BOK(out);
          }
        }
        if (name === 'shop_social' || name === 'shop_followers' || name === 'shop_reviews') {
          if (localStorage.getItem('fake.no67') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var qd = db(), qu = me(), qp = function (id) { return (qd.people || []).filter(function (x) { return x.id === id; })[0] || {}; }, qs = (qd.shops || []).filter(function (x) { return x.id === args.s; })[0];
          var qf = (qd.follows || []).filter(function (f) { return f.shop === args.s; }), last = {};
          (qd.orders || []).concat(qd.dine_orders || []).forEach(function (o) { if (o.shop === args.s && o.stars) { var w = last[o.buyer]; if (!w || String(o.rated_at || '') >= String(w.at || '')) { last[o.buyer] = { buyer: o.buyer, stars: Number(o.stars), note: o.rate_note || '', at: o.rated_at || new Date().toISOString() }; } } });
          var qr = Object.keys(last).map(function (k) { return last[k]; }).sort(function (x, y) { return String(y.at).localeCompare(String(x.at)); });
          if (name === 'shop_social') { if (!qs) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Страница не найдена.' } }); } return Promise.resolve({ data: { followers: qf.length, i_follow: qf.some(function (f) { return f.who === qu.id; }), avg: qr.length ? Math.round(qr.reduce(function (a2, x) { return a2 + x.stars; }, 0) / qr.length * 10) / 10 : null, n: qr.length, dist: [1, 2, 3, 4, 5].map(function (k) { return qr.filter(function (x) { return x.stars === k; }).length; }) }, error: null }); }
          if (name === 'shop_followers') { if (!qs || qs.owner !== qu.id) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Список подписчиков видит только хозяин страницы.' } }); } var qq = String(args.q || '').toLowerCase(); return Promise.resolve({ data: qf.map(function (f) { var pe = qp(f.who); return { id: f.who, name: pe.name || 'Без имени', handle: pe.handle || '', city: pe.city || '', photo: pe.photo || '', since: f.created_at || new Date().toISOString() }; }).filter(function (r) { return !qq || r.name.toLowerCase().indexOf(qq) >= 0 || r.handle.toLowerCase().indexOf(qq.replace('@', '')) >= 0; }).reverse().slice(args.off || 0, (args.off || 0) + 30), error: null }); }
          return Promise.resolve({ data: qr.slice(args.off || 0, (args.off || 0) + 30).map(function (x) { var pe = qp(x.buyer); return { stars: x.stars, note: x.note, at: x.at, name: pe.name || 'Клиент', photo: pe.photo || '', mine: x.buyer === qu.id }; }), error: null });
        }
        if (name === 'people_list' || name === 'social_hide_set') {
          if (localStorage.getItem('fake.no40') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var ld = db(), lu = me(); ld.friends = ld.friends || []; ld.follows = ld.follows || []; ld.hide = ld.hide || {};
          if (name === 'social_hide_set') { ld.hide[lu.id] = (args.h || []).filter(function (x) { return ['posts', 'followers', 'following', 'friends'].indexOf(x) >= 0; }); put(ld); return Promise.resolve({ data: ld.hide[lu.id], error: null }); }
          if (args.p !== lu.id && (ld.hide[args.p] || []).indexOf(args.kind) >= 0) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Этот список скрыт владельцем страницы.' } }); }
          var lp = function (id) { return (ld.people || []).filter(function (x) { return x.id === id; })[0]; }, rows = [];
          var iF = function (id) { return ld.follows.some(function (f) { return f.who === lu.id && f.person === id; }); }, fM = function (id) { return ld.follows.some(function (f) { return f.who === id && f.person === lu.id; }); };
          var frOf = function (id) { var f = ld.friends.filter(function (x) { return (x.who === lu.id && x.whom === id) || (x.who === id && x.whom === lu.id); })[0]; return f ? (f.ok ? 'ok' : (f.who === lu.id ? 'out' : 'in')) : ''; };
          if (args.kind === 'followers') { ld.follows.filter(function (f) { return f.person === args.p; }).forEach(function (f) { rows.push({ what: 'person', id: f.who, st: '' }); }); }
          var no82 = localStorage.getItem('fake.no82') === '1'; if (!no82 && args.kind === 'biz' && args.p !== lu.id && (ld.hide[args.p] || []).indexOf('following') >= 0) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Этот список скрыт владельцем страницы.' } }); }
          if (args.kind === 'following' || (!no82 && args.kind === 'biz')) { ld.follows.filter(function (f) { return f.who === args.p && (no82 || (args.kind === 'biz' ? !!f.shop : !!f.person)); }).forEach(function (f) { rows.push(f.person ? { what: 'person', id: f.person, st: '' } : { what: 'shop', id: f.shop, st: '' }); }); }
          if (args.kind === 'friends') { ld.friends.filter(function (f) { return (f.who === args.p || f.whom === args.p) && (f.ok || args.p === lu.id); }).forEach(function (f) { rows.push({ what: 'person', id: f.who === args.p ? f.whom : f.who, st: f.ok ? 'ok' : (f.who === args.p ? 'out' : 'in') }); }); }
          rows = rows.map(function (r) {
            if (r.what === 'shop') { var sh = (ld.shops || []).filter(function (x) { return x.id === r.id; })[0]; return sh ? { what: 'shop', id: r.id, name: sh.name, handle: '', city: sh.city || '', photo: '', i_follow: ld.follows.some(function (f) { return f.who === lu.id && f.shop === r.id; }), follows_me: false, friend: '' } : null; }
            var w = lp(r.id); return w ? { what: 'person', id: r.id, name: w.name || 'Без имени', handle: w.handle || '', city: w.city || '', photo: w.photo || '', i_follow: iF(r.id), follows_me: fM(r.id), friend: args.kind === 'friends' && args.p === lu.id ? r.st : frOf(r.id) } : null;
          }).filter(Boolean);
          var lq = String(args.q || '').toLowerCase().replace('@', ''); if (lq) { rows = rows.filter(function (r) { return r.name.toLowerCase().indexOf(lq) >= 0 || r.handle.indexOf(lq) >= 0; }); }
          rows.sort(function (a, b) { return (b.friend === 'in') - (a.friend === 'in'); });
          return Promise.resolve({ data: rows.slice(args.off || 0, (args.off || 0) + 30), error: null });
        }
        if (/^(person_stats|friend_ask|friend_remove|friend_list|albums_of|album_save|album_delete|album_list|album_add|album_item_delete)$/.test(name)) {
          if (localStorage.getItem('fake.no36') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var sd = db(), su = me(); sd.friends = sd.friends || []; sd.albums = sd.albums || []; sd.album_items = sd.album_items || []; sd.follows = sd.follows || [];
          var SOK = function (v) { put(sd); return Promise.resolve({ data: v === undefined ? null : v, error: null }); }, SNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          var pair = function (x, y) { return sd.friends.filter(function (f) { return (f.who === x && f.whom === y) || (f.who === y && f.whom === x); })[0]; };
          var isFr = function (x, y) { var f = pair(x, y); return !!(f && f.ok); }, pe = function (id) { return (sd.people || []).filter(function (q) { return q.id === id; })[0] || {}; };
          var sees = function (a) { return a.owner === su.id || a.access === 'all' || (a.access === 'friends' && isFr(a.owner, su.id)); };
          if (name === 'person_stats') { var f0 = pair(su.id, args.p); return SOK({ hide: localStorage.getItem('fake.no40') === '1' ? undefined : ((sd.hide || {})[args.p] || []), posts: (sd.posts || []).filter(function (x) { return x.person === args.p; }).length, followers: sd.follows.filter(function (x) { return x.person === args.p; }).length, following: sd.follows.filter(function (x) { return x.who === args.p && (x.person || localStorage.getItem('fake.no82') === '1'); }).length, following_biz: localStorage.getItem('fake.no82') === '1' ? undefined : sd.follows.filter(function (x) { return x.who === args.p && x.shop; }).length, friends: sd.friends.filter(function (f) { return f.ok && (f.who === args.p || f.whom === args.p); }).length, asks: args.p === su.id ? sd.friends.filter(function (f) { return f.whom === su.id && !f.ok; }).length : 0, i_follow: sd.follows.some(function (x) { return x.who === su.id && x.person === args.p; }), friend: f0 ? (f0.ok ? 'ok' : (f0.who === su.id ? 'out' : 'in')) : '' }); }
          if (name === 'friend_ask') { if (args.p === su.id) { return SNO('Себя в друзья добавить нельзя.'); } var f1 = pair(su.id, args.p); if (f1 && f1.ok) { return SOK('ok'); } if (f1 && f1.who === args.p) { f1.ok = true; return SOK('ok'); } if (!f1) { sd.friends.push({ who: su.id, whom: args.p, ok: false, created_at: new Date().toISOString() }); } return SOK('out'); }
          if (name === 'friend_remove') { sd.friends = sd.friends.filter(function (f) { return !((f.who === su.id && f.whom === args.p) || (f.who === args.p && f.whom === su.id)); }); return SOK(); }
          if (name === 'friend_list') { var ordF = { 'in': 0, ok: 1, out: 2 }; return SOK(sd.friends.filter(function (f) { return f.who === su.id || f.whom === su.id; }).map(function (f) { var o = f.who === su.id ? f.whom : f.who, w = pe(o); return { person: o, name: w.name || 'Без имени', handle: w.handle || '', city: w.city || '', state: f.ok ? 'ok' : (f.who === su.id ? 'out' : 'in'), created_at: f.created_at }; }).sort(function (a, b) { return ordF[a.state] - ordF[b.state]; })); }
          if (name === 'albums_of') { return SOK(sd.albums.filter(function (a) { return a.owner === args.p && sees(a); }).slice().reverse().map(function (a) { return { id: a.id, title: a.title, access: a.access, cover: a.cover, items: a.items, created_at: a.created_at }; })); }
          if (name === 'album_save') { var tt = String(args.t || '').trim(); if (!tt) { return SNO('Дайте альбому название.'); } if (!args.a) { var na = { id: uid(), owner: su.id, title: tt.slice(0, 40), access: args.acc || 'all', cover: '', items: 0, created_at: new Date().toISOString() }; sd.albums.push(na); return SOK(na.id); } var ea = sd.albums.filter(function (a) { return a.id === args.a && a.owner === su.id; })[0]; if (!ea) { return SNO('Альбом не найден.'); } ea.title = tt.slice(0, 40); ea.access = args.acc || 'all'; return SOK(ea.id); }
          if (name === 'album_delete') { sd.albums = sd.albums.filter(function (a) { return !(a.id === args.a && a.owner === su.id); }); sd.album_items = sd.album_items.filter(function (i) { return i.album !== args.a; }); return SOK(); }
          if (name === 'album_list') { var la = sd.albums.filter(function (a) { return a.id === args.a; })[0]; if (!la || !sees(la)) { return SOK([]); } return SOK(sd.album_items.filter(function (i) { return i.album === args.a; }).slice().reverse()); }
          if (name === 'album_add') { var aa = sd.albums.filter(function (a) { return a.id === args.a && a.owner === su.id; })[0]; if (!aa) { return SNO('Альбом не найден.'); } if (String(args.p).indexOf(su.id + '/' + aa.id + '/') !== 0) { return SNO('Файл лежит не в этом альбоме.'); } var ni = { id: sd.album_items.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1, album: aa.id, owner: su.id, path: args.p, thumb: args.th || '', kind: args.k === 'video' ? 'video' : 'photo', w: args.ww || 0, h: args.hh || 0, created_at: new Date().toISOString() }; sd.album_items.push(ni); aa.items += 1; if (ni.thumb) { aa.cover = ni.thumb; } return SOK(ni.id); }
          if (name === 'album_item_delete') { var di = sd.album_items.filter(function (i) { return i.id === args.i && i.owner === su.id; })[0]; if (!di) { return SNO('Файл не найден.'); } sd.album_items = sd.album_items.filter(function (i) { return i !== di; }); var da = sd.albums.filter(function (a) { return a.id === di.album; })[0]; if (da) { da.items = Math.max(0, da.items - 1); if (da.cover === di.thumb) { var lt = sd.album_items.filter(function (i) { return i.album === da.id && i.thumb; }).pop(); da.cover = lt ? lt.thumb : ''; } } return SOK([di.path, di.thumb]); }
        }
        if (name === 'msg_pin' || name === 'msg_pins_list') {
          if (localStorage.getItem('fake.nochat35') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var kd = db(), ku = me(); kd.msg_pins = kd.msg_pins || [];
          if (name === 'msg_pins_list') { return Promise.resolve({ data: kd.msg_pins.filter(function (k) { return k.person === ku.id && k.chat_id === args.c; }).reverse().map(function (k) { var x = (kd.messages || []).filter(function (q) { return q.id === k.msg; })[0]; return x ? { id: x.id, body: String(x.text || '').slice(0, 140), kind: x.kind || 'text' } : null; }).filter(Boolean), error: null }); }
          var km = (kd.messages || []).filter(function (q) { return q.id === args.m; })[0]; kd.msg_pins = kd.msg_pins.filter(function (k) { return !(k.person === ku.id && k.msg === args.m); });
          if (args.pin !== false) { if (!km) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Сообщение не найдено.' } }); } kd.msg_pins.push({ person: ku.id, msg: km.id, chat_id: km.chat_id }); }
          put(kd); return Promise.resolve({ data: null, error: null });
        }
        if (name === 'person_trust') { if (localStorage.getItem('fake.notrust') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.person_trust' } }); } var tp = (db().people || []).filter(function (x) { return x.id === args.p; })[0]; return Promise.resolve({ data: tp ? { since: tp.created_at, name_at: tp.name_at || null, photo_at: tp.photo_at || null, rooms: 1 } : null, error: null }); }
        if (/^room_/.test(name)) {
          if (localStorage.getItem('fake.norooms') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var rd = db(), ru = me(); rd.rooms = rd.rooms || []; rd.room_members = rd.room_members || []; rd.room_posts = rd.room_posts || []; rd.room_reports = rd.room_reports || [];
          var ROK = function (v) { put(rd); return Promise.resolve({ data: v === undefined ? null : v, error: null }); }, RNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          var fold = function (t) { return window.APP_ROOMFIND.fold(t); }, room = function (id) { return rd.rooms.filter(function (r) { return r.id === id; })[0]; };
          var mem = function (id) { return rd.room_members.filter(function (m) { return m.room === id && m.person === ru.id; })[0]; }, role = function (id) { var m = mem(id); return m ? m.role : ''; };
          var cnt = function (id) { var r = room(id); if (r) { r.members = rd.room_members.filter(function (m) { return m.room === id; }).length; } };
          var nowIso = new Date().toISOString();
          if (name === 'room_create') { if (String(args.t || '').trim().length < 2) { return RNO('Название: не короче 2 букв.'); } if (rd.rooms.filter(function (r) { return r.owner === ru.id; }).length >= 10) { return RNO('Можно создать не больше 10 каналов и групп.'); }
            var nr = { id: uid(), created_at: nowIso, kind: args.k, title: args.t.trim(), about: args.a || '', topic: args.tp || '', city: args.c || '', open: args.o !== false, code: 'c0de' + Math.random().toString(16).slice(2, 14) + '0000', owner: ru.id, fold: fold(args.t), members: 1, posts: 0, last_at: null, last_text: '', closed: false };
            rd.rooms.push(nr); rd.room_members.push({ room: nr.id, person: ru.id, role: 'owner', muted: false, seen_at: nowIso }); return ROK(nr.id); }
          if (name === 'room_update') { if (['owner', 'admin'].indexOf(role(args.r)) < 0) { return RNO('Менять может владелец или администратор.'); } var ur = room(args.r); ur.title = args.t.trim(); ur.about = args.a || ''; ur.topic = args.tp || ''; ur.city = args.c || ''; ur.open = args.o !== false; ur.fold = fold(ur.title); return ROK(); }
          /* файл 33: личные закрепления и пересылка; файл 34: настройки, люди, администраторы, чёрный список */
          rd.room_pins = rd.room_pins || []; rd.room_bans = rd.room_bans || [];
          var MISS = function () { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); };
          if (/^room_(pin|pins_list|forward)$/.test(name) && localStorage.getItem('fake.nopins') === '1') { return MISS(); }
          if (/^room_(info|set|people|admin|kick|bans_list|unban)$/.test(name) && localStorage.getItem('fake.nomanage') === '1') { return MISS(); }
          var boss = function (id) { return ['owner', 'admin'].indexOf(role(id)) >= 0; }, who = function (id) { return (rd.people || []).filter(function (q) { return q.id === id; })[0] || {}; };
          var banned = function (id) { return rd.room_bans.some(function (b) { return b.room === id && b.person === ru.id; }); };
          if (/^room_(join|join_code|ask)$/.test(name)) { var bj = name === 'room_join_code' ? rd.rooms.filter(function (r) { return r.code === args.c; })[0] : room(args.r); if (bj && banned(bj.id) && !mem(bj.id)) { return RNO('Автор закрыл вам доступ.'); } }
          if (name === 'room_post' || name === 'room_forward') { var gr = room(name === 'room_post' ? args.r : args.dest); if (gr && gr.kind === 'group' && role(gr.id) === 'member') { if (gr.write_all === false) { return RNO('Писать здесь могут только администраторы.'); } var gm = name === 'room_post' ? args.m : (rd.room_posts.filter(function (x) { return x.id === args.p; })[0] || {}).media; if (gr.media_all === false && gm) { return RNO('Фото и видео здесь отправляют только администраторы.'); } } }
          if (name === 'room_react') { var rp0 = rd.room_posts.filter(function (x) { return x.id === args.p; })[0], rr0 = rp0 && room(rp0.room); if (rr0 && rr0.reacts === false) { return RNO('Оценки здесь выключены.'); } }
          if (name === 'room_pin') { var pp = rd.room_posts.filter(function (x) { return x.id === args.p; })[0]; rd.room_pins = rd.room_pins.filter(function (k) { return !(k.person === ru.id && k.post === args.p); }); if (args.pin !== false) { if (!pp) { return RNO('Сообщение не найдено.'); } rd.room_pins.push({ person: ru.id, post: pp.id, room: pp.room, created_at: nowIso }); } return ROK(); }
          if (name === 'room_pins_list') { return ROK(rd.room_pins.filter(function (k) { return k.person === ru.id && k.room === args.r; }).reverse().map(function (k) { var x = rd.room_posts.filter(function (q) { return q.id === k.post; })[0]; return x ? { id: x.id, body: (x.body || '').slice(0, 140), mtype: x.mtype || '', name: who(x.author).name || x.name || '', created_at: x.created_at } : null; }).filter(Boolean)); }
          if (name === 'room_forward') { var fp = rd.room_posts.filter(function (x) { return x.id === args.p; })[0], fs = fp && room(fp.room), fd = room(args.dest), frl = role(args.dest); if (!fp) { return RNO('Сообщение не найдено.'); } if (!fd || fd.closed || !frl) { return RNO('Сначала вступите туда, куда пересылаете.'); } if (fd.kind === 'channel' && !boss(fd.id)) { return RNO('В канале пишет только владелец.'); }
            var fn = { id: rd.room_posts.reduce(function (a, x) { return Math.max(a, x.id); }, 0) + 1, room: fd.id, author: ru.id, body: fp.body, created_at: nowIso, media: fp.media || '', mtype: fp.mtype || '', mw: fp.mw || 0, mh: fp.mh || 0, reply: null, fwd: fp.fwd || fs.title }; rd.room_posts.push(fn); fd.posts += 1; fd.last_at = nowIso; fd.last_text = (fn.body || 'Фото').slice(0, 120); return ROK(fn.id); }
          if (name === 'room_info') { var ir = room(args.r); if (!ir || ir.closed) { return ROK(null); } return ROK({ reacts: ir.reacts !== false, write_all: ir.write_all !== false, media_all: ir.media_all !== false, sign: !!ir.sign, admins: rd.room_members.filter(function (m) { return m.room === ir.id && m.role === 'admin'; }).length, bans: boss(ir.id) ? rd.room_bans.filter(function (b) { return b.room === ir.id; }).length : 0 }); }
          if (name === 'room_set') { if (role(args.r) !== 'owner') { return RNO('Настройки меняет только владелец.'); } var sr = room(args.r); if (args.re !== null) { sr.reacts = args.re; } if (args.wa !== null) { sr.write_all = args.wa; } if (args.ma !== null) { sr.media_all = args.ma; } if (args.sg !== null) { sr.sign = args.sg; } return ROK(); }
          if (name === 'room_people') { var qr = room(args.r); if (!qr || !role(qr.id)) { return RNO('Список видят участники.'); } if (qr.kind === 'channel' && !boss(qr.id)) { return RNO('Подписчиков канала видит только автор.'); } var ord = { owner: 0, admin: 1, member: 2 }, ql = String(args.q || '').toLowerCase();
            return ROK(rd.room_members.filter(function (m) { return m.room === qr.id && (args.what !== 'admins' || m.role !== 'member'); }).map(function (m) { var w = who(m.person); return { person: m.person, name: w.name || 'Без имени', handle: w.handle || '', role: m.role, joined_at: m.seen_at }; }).filter(function (x) { return !ql || x.name.toLowerCase().indexOf(ql) >= 0 || x.handle.indexOf(ql) === 0; }).sort(function (a, b) { return ord[a.role] - ord[b.role]; }).slice(args.skip || 0, (args.skip || 0) + 60)); }
          if (name === 'room_admin') { if (role(args.r) !== 'owner') { return RNO('Администраторов назначает только владелец.'); } var am = rd.room_members.filter(function (m) { return m.room === args.r && m.person === args.p; })[0]; if (!am) { return RNO('Этот человек не состоит здесь.'); } if (am.role === 'owner') { return RNO('Владельца изменить нельзя.'); } am.role = args.make ? 'admin' : 'member'; return ROK(); }
          if (name === 'room_kick') { if (!boss(args.r)) { return RNO('Удалять участников может владелец или администратор.'); } var km = rd.room_members.filter(function (m) { return m.room === args.r && m.person === args.p; })[0]; if (km && (km.role === 'owner' || (km.role === 'admin' && role(args.r) !== 'owner'))) { return RNO('На это у вас нет права.'); } rd.room_members = rd.room_members.filter(function (m) { return !(m.room === args.r && m.person === args.p); }); cnt(args.r); if (args.ban) { rd.room_bans.push({ room: args.r, person: args.p, created_at: nowIso }); } return ROK(); }
          if (name === 'room_bans_list') { if (!boss(args.r)) { return RNO('Чёрный список видит владелец или администратор.'); } return ROK(rd.room_bans.filter(function (b) { return b.room === args.r; }).map(function (b) { var w = who(b.person); return { person: b.person, name: w.name || 'Без имени', handle: w.handle || '', created_at: b.created_at }; })); }
          if (name === 'room_unban') { if (!boss(args.r)) { return RNO('Чёрный список меняет владелец или администратор.'); } rd.room_bans = rd.room_bans.filter(function (b) { return !(b.room === args.r && b.person === args.p); }); return ROK(); }
          rd.room_asks = rd.room_asks || []; var NOASK = localStorage.getItem('fake.noasks') === '1';
          if (/^room_(ask|ask_cancel|asks_list|ask_answer|state)$/.test(name) && NOASK) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          if (name === 'room_ask') { var ar = room(args.r); if (!ar || ar.closed) { return RNO('Не найдено.'); } if (mem(ar.id)) { return ROK('member'); } if (ar.open) { rd.room_members.push({ room: ar.id, person: ru.id, role: 'member', muted: false, seen_at: nowIso }); cnt(ar.id); return ROK('member'); } if (!rd.room_asks.some(function (a) { return a.room === ar.id && a.person === ru.id; })) { rd.room_asks.push({ room: ar.id, person: ru.id, created_at: nowIso }); } return ROK('asked'); }
          if (name === 'room_ask_cancel') { rd.room_asks = rd.room_asks.filter(function (a) { return !(a.room === args.r && a.person === ru.id); }); return ROK(); }
          if (name === 'room_asks_list') { if (['owner', 'admin'].indexOf(role(args.r)) < 0) { return RNO('Заявки видит владелец или администратор.'); } return ROK(rd.room_asks.filter(function (a) { return a.room === args.r; }).map(function (a) { var pe = (rd.people || []).filter(function (q) { return q.id === a.person; })[0] || {}; return { person: a.person, name: pe.name || a.name || 'Без имени', handle: pe.handle || a.handle || '', city: pe.city || a.city || '', created_at: a.created_at }; })); }
          if (name === 'room_ask_answer') { if (['owner', 'admin'].indexOf(role(args.r)) < 0) { return RNO('Отвечает владелец или администратор.'); } var had = rd.room_asks.some(function (a) { return a.room === args.r && a.person === args.p; }); rd.room_asks = rd.room_asks.filter(function (a) { return !(a.room === args.r && a.person === args.p); }); if (had && args.ok) { rd.room_members.push({ room: args.r, person: args.p, role: 'member', muted: false, seen_at: nowIso }); cnt(args.r); } return ROK(); }
          if (name === 'room_state') { return ROK({ asked: rd.room_asks.some(function (a) { return a.room === args.r && a.person === ru.id; }), asks: ['owner', 'admin'].indexOf(role(args.r)) >= 0 ? rd.room_asks.filter(function (a) { return a.room === args.r; }).length : 0 }); }
          if (name === 'room_shop') { if (role(args.r) !== 'owner') { return RNO('Это меняет только владелец.'); } room(args.r).shop = args.s || null; return ROK(); }
          if (name === 'room_photo') { if (localStorage.getItem('fake.norphoto') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.room_photo' } }); } if (['owner', 'admin'].indexOf(role(args.r)) < 0) { return RNO('Фото меняет владелец или администратор.'); } if (args.p && (args.p.indexOf('data:image/') !== 0 || args.p.length > 30000)) { return RNO('Фото слишком большое.'); } room(args.r).photo = args.p || ''; return ROK(); }
          if (name === 'room_join') { var jr = room(args.r); if (!jr || jr.closed) { return RNO('Не найдено.'); } if (!jr.open) { return RNO('Вход только по приглашению.'); } if (!mem(jr.id)) { rd.room_members.push({ room: jr.id, person: ru.id, role: 'member', muted: false, seen_at: nowIso }); cnt(jr.id); } return ROK(); }
          if (name === 'room_join_code') { var cr = rd.rooms.filter(function (r) { return r.code === args.c && !r.closed; })[0]; if (!cr) { return RNO('Приглашение не действует.'); } if (!mem(cr.id)) { rd.room_members.push({ room: cr.id, person: ru.id, role: 'member', muted: false, seen_at: nowIso }); cnt(cr.id); } return ROK(cr.id); }
          if (name === 'room_code') { if (['owner', 'admin'].indexOf(role(args.r)) < 0) { return RNO('Приглашение выдаёт владелец или администратор.'); } var kr = room(args.r); if (args.fresh) { kr.code = 'c0de' + Math.random().toString(16).slice(2, 14) + '1111'; } return ROK(kr.code); }
          if (name === 'room_leave') { if (role(args.r) === 'owner') { return RNO('Владелец не может выйти. Можно удалить канал или группу.'); } rd.room_members = rd.room_members.filter(function (m) { return !(m.room === args.r && m.person === ru.id); }); cnt(args.r); return ROK(); }
          if (name === 'room_delete') { if (role(args.r) !== 'owner') { return RNO('Удалить может только владелец.'); } rd.rooms = rd.rooms.filter(function (r) { return r.id !== args.r; }); rd.room_members = rd.room_members.filter(function (m) { return m.room !== args.r; }); rd.room_posts = rd.room_posts.filter(function (x) { return x.room !== args.r; }); return ROK(); }
          if (name === 'room_mute') { var mm = mem(args.r); if (mm) { mm.muted = !!args.m; } return ROK(); }
          if (name === 'room_seen') { var sm = mem(args.r); if (sm) { sm.seen_at = nowIso; } return ROK(); }
          if (localStorage.getItem('fake.normedia') === '1' && (name === 'room_react' || (name === 'room_post' && 'm' in args))) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          if (name === 'room_react') { rd.room_reacts = rd.room_reacts || []; var xp = rd.room_posts.filter(function (x) { return x.id === args.p; })[0]; if (!xp) { return RNO('Запись не найдена.'); } if (!role(xp.room)) { return RNO('Оценки ставят участники. Сначала вступите.'); }
            var was = rd.room_reacts.filter(function (x) { return x.post === args.p && x.person === ru.id; })[0]; rd.room_reacts = rd.room_reacts.filter(function (x) { return !(x.post === args.p && x.person === ru.id); });
            if (args.e && !(was && was.emoji === args.e)) { if (['❤️', '😂', '👍', '🙏', '🔥', '😮'].indexOf(args.e) < 0) { return RNO('check'); } rd.room_reacts.push({ post: args.p, person: ru.id, emoji: args.e }); } return ROK(); }
          if (name === 'room_post' && 're' in args && localStorage.getItem('fake.noreply') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.room_post(b, r, re)' } }); }
          if (name === 'room_post') { var pr = room(args.r), rl = role(args.r); if (!pr || pr.closed) { return RNO('Не найдено.'); } if (!rl) { return RNO('Сначала вступите.'); } if (pr.kind === 'channel' && ['owner', 'admin'].indexOf(rl) < 0) { return RNO('В канале пишет только владелец.'); }
            var np = { id: (rd.room_posts.reduce(function (a, x) { return Math.max(a, x.id); }, 0) || 0) + 1, room: pr.id, author: ru.id, body: String(args.b || '').trim(), created_at: nowIso, media: args.m || '', mtype: args.m ? args.mt : '', mw: args.w || 0, mh: args.h || 0, reply: args.re && rd.room_posts.some(function (x) { return x.id === args.re && x.room === pr.id; }) ? args.re : null }; if (!np.body && !np.media) { return RNO('Пустое сообщение.'); } if (np.media && np.media.indexOf(ru.id + '/') !== 0) { return RNO('Чужой файл приложить нельзя.'); } rd.room_posts.push(np); pr.posts += 1; pr.last_at = nowIso; pr.last_text = (np.body || (np.mtype === 'video' ? 'Видео' : (np.mtype === 'gif' ? 'GIF' : 'Фото'))).slice(0, 120); return ROK(np.id); }
          if (name === 'room_post_delete') { var dp = rd.room_posts.filter(function (x) { return x.id === args.p; })[0]; if (dp && dp.author !== ru.id && ['owner', 'admin'].indexOf(role(dp.room)) < 0) { return RNO('Удалить может автор или администратор.'); } rd.room_posts = rd.room_posts.filter(function (x) { return x.id !== args.p; }); return ROK(); }
          if (name === 'room_feed') { var fr = room(args.r); if (!fr || fr.closed || (!fr.open && !mem(fr.id))) { return ROK([]); } return ROK(rd.room_posts.filter(function (x) { return x.room === args.r; }).sort(function (a, b) { return b.id - a.id; }).slice(0, 40).map(function (x) { var pe = (rd.people || []).filter(function (q) { return q.id === x.author; })[0]; var rs = {}, my = ''; (rd.room_reacts || []).forEach(function (q) { if (q.post === x.id) { rs[q.emoji] = (rs[q.emoji] || 0) + 1; if (q.person === ru.id) { my = q.emoji; } } }); (x.seedReacts ? Object.keys(x.seedReacts) : []).forEach(function (k) { rs[k] = (rs[k] || 0) + x.seedReacts[k]; }); var o = { id: x.id, author: x.author, name: pe ? pe.name : (x.name || ''), body: x.body, created_at: x.created_at }; if (localStorage.getItem('fake.normedia') !== '1') { o.media = x.media || ''; o.mtype = x.mtype || ''; o.mw = x.mw || 0; o.mh = x.mh || 0; o.reacts = rs; o.my = my; var op = x.reply ? rd.room_posts.filter(function (q) { return q.id === x.reply; })[0] : null, oe = op ? (rd.people || []).filter(function (q) { return q.id === op.author; })[0] : null; o.reply = op ? op.id : null; o.reply_name = op ? (oe ? oe.name : (op.name || '')) : ''; o.reply_text = op ? (op.body || 'Фото').slice(0, 120) : ''; } o.fwd = x.fwd || ''; o.pinned = (rd.room_pins || []).some(function (k) { return k.person === ru.id && k.post === x.id; }); return o; })); }
          if (name === 'room_mine') { return ROK(rd.room_members.filter(function (m) { return m.person === ru.id; }).map(function (m) { var r = room(m.room); return r && r.kind === args.k && !r.closed ? { id: r.id, kind: r.kind, title: r.title, about: r.about, topic: r.topic, city: r.city, open: r.open, members: r.members, last_at: r.last_at, last_text: r.last_text, asks: ['owner', 'admin'].indexOf(m.role) >= 0 ? rd.room_asks.filter(function (a) { return a.room === r.id; }).length : 0, photo: r.photo || '', role: m.role, muted: m.muted, unread: rd.room_posts.filter(function (x) { return x.room === r.id && x.created_at > m.seen_at && x.author !== ru.id; }).length } : null; }).filter(Boolean)); }
          if (name === 'room_search') { var qs = (args.qs || []).map(function (x) { return String(x).toLowerCase().replace(/[^a-z0-9 ]/g, ''); }).filter(Boolean), myc = String(args.c || '').toLowerCase();
            window.__roomSearches = (window.__roomSearches || 0) + 1; window.__roomLast = args;
            var res = rd.rooms.filter(function (r) { return r.kind === args.k && (r.open || !NOASK) && !r.closed && (qs.some(function (v) { return r.fold.indexOf(v) >= 0; }) || (args.tp && r.topic === args.tp)); });
            res.sort(function (a, b) { var ca = myc && a.city.toLowerCase() === myc ? 1 : 0, cb = myc && b.city.toLowerCase() === myc ? 1 : 0; if (ca !== cb) { return cb - ca; } var pa = qs.some(function (v) { return a.fold.indexOf(v) === 0; }) ? 1 : 0, pb = qs.some(function (v) { return b.fold.indexOf(v) === 0; }) ? 1 : 0; if (pa !== pb) { return pb - pa; } return b.members - a.members; });
            return ROK(res.slice(0, 30).map(function (r) { var vis = r.open || !!mem(r.id), o = { id: r.id, kind: r.kind, title: r.title, about: r.about, topic: r.topic, city: r.city, members: r.members, last_at: vis ? r.last_at : null, last_text: vis ? r.last_text : '', live: vis ? (r.live || 0) : 0, mine: !!mem(r.id), photo: r.photo || '' }; if (!NOASK) { o.open = r.open; o.asked = rd.room_asks.some(function (a) { return a.room === r.id && a.person === ru.id; }); } return o; })); }
          if (name === 'room_report') { rd.room_reports.push({ room: args.r, post: args.p, person: ru.id, reason: args.why }); return ROK(); }
          return RNO('нет такой функции: ' + name);
        }
        if (['promo_info', 'create_promo', 'take_coupon', 'my_coupons', 'redeem_coupon', 'order_boost', 'post_boosts', 'boost_paid', 'wallet_me', 'topup_request', 'topup_cancel', 'topup_paid', 'boost_pay_wallet', 'wallet_total'].indexOf(name) >= 0) {
          if (localStorage.getItem('fake.nopromo') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          var pd2 = db(), pu2 = me(); ['promos', 'coupons', 'boost_orders'].forEach(function (k) { pd2[k] = pd2[k] || []; });
          var OK = function (v) { put(pd2); return Promise.resolve({ data: v, error: null }); }, NO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          var myShops = (pd2.shops || []).filter(function (x) { return x.owner === pu2.id; }).map(function (x) { return x.id; });
          var code = function () { var c = ''; for (var i = 0; i < 6; i += 1) { c += '0123456789ABCDEF'.charAt(Math.floor(Math.random() * 16)); } return c; };
          if (name === 'create_promo') {
            var post = (pd2.posts || []).filter(function (x) { return x.id === args.p && x.author === pu2.id && x.shop; })[0];
            if (!post) { return NO('акцию объявляет только страница для работы, к своей публикации'); }
            if (!(args.new_price < args.old_price)) { return NO('check'); }
            if (pd2.promos.filter(function (m) { return m.shop === post.shop && new Date(m.ends_at) > new Date(); }).length >= 2) { return NO('У дела уже 2 действующие акции. Дождитесь окончания одной из них.'); }
            pd2.promos.push({ post: args.p, shop: post.shop, old_price: args.old_price, new_price: args.new_price, cur: args.cur, ends_at: new Date(Date.now() + args.days * 86400000).toISOString(), max_coupons: args.max_coupons, friend_pct: args.friend_pct }); return OK(true);
          }
          if (name === 'promo_info') { return OK(pd2.promos.filter(function (m) { return (args.ids || []).indexOf(m.post) >= 0; }).map(function (m) { var cs = pd2.coupons.filter(function (c) { return c.post === m.post && !c.reward; }), mine = cs.filter(function (c) { return c.who === pu2.id; })[0]; return { post: m.post, old_price: m.old_price, new_price: m.new_price, cur: m.cur, ends_at: m.ends_at, max_coupons: m.max_coupons, taken: cs.length, friend_pct: m.friend_pct, my_code: mine ? mine.code : null, my_used: !!(mine && mine.used_at) }; })); }
          if (name === 'take_coupon') {
            var m = pd2.promos.filter(function (x) { return x.post === args.p; })[0]; if (!m) { return NO('акции нет'); }
            var had = pd2.coupons.filter(function (c) { return c.post === args.p && c.who === pu2.id && !c.reward; })[0]; if (had) { return OK(had.code); }
            if (new Date(m.ends_at) <= new Date()) { return NO('Акция закончилась.'); }
            if (myShops.indexOf(m.shop) >= 0) { return NO('Это акция вашего дела.'); }
            if (pd2.coupons.filter(function (c) { return c.post === args.p && !c.reward; }).length >= m.max_coupons) { return NO('Купоны закончились.'); }
            var rp = args.ref_handle ? (pd2.people || []).filter(function (x) { return x.handle === String(args.ref_handle).toLowerCase(); })[0] : null;
            var cc = { id: 'c' + Date.now() + Math.floor(Math.random() * 1000), post: args.p, who: pu2.id, code: code(), ref: rp && rp.id !== pu2.id ? rp.id : null, reward: false, pct: null, created_at: new Date().toISOString(), expires_at: m.ends_at, used_at: null, saved: null };
            pd2.coupons.push(cc); return OK(cc.code);
          }
          if (name === 'my_coupons') { return OK(pd2.coupons.filter(function (c) { return c.who === pu2.id; }).map(function (c) { var m2 = pd2.promos.filter(function (x) { return x.post === c.post; })[0] || {}, p2 = (pd2.posts || []).filter(function (x) { return x.id === c.post; })[0] || {}, s2 = (pd2.shops || []).filter(function (x) { return x.id === m2.shop; })[0] || {}; return { id: c.id, post: c.post, code: c.code, reward: c.reward, pct: c.pct, expires_at: c.expires_at, used_at: c.used_at, saved: c.saved, title: p2.title, shop_name: s2.name, old_price: m2.old_price, new_price: m2.new_price, cur: m2.cur }; })); }
          if (name === 'redeem_coupon') {
            if (myShops.indexOf(args.s) < 0) { return NO('гасить купоны может только владелец дела'); }
            var k = pd2.coupons.filter(function (c) { return c.code === String(args.c || '').trim().toUpperCase(); })[0]; if (!k) { return NO('Такого купона нет. Проверьте код.'); }
            var m3 = pd2.promos.filter(function (x) { return x.post === k.post; })[0]; if (m3.shop !== args.s) { return NO('Этот купон другого дела.'); }
            if (k.used_at) { return NO('Купон уже использован.'); }
            var first = !pd2.coupons.some(function (x) { return x.who === k.who && x.used_at && (pd2.promos.filter(function (y) { return y.post === x.post; })[0] || {}).shop === args.s; });
            k.used_at = new Date().toISOString(); k.saved = k.reward ? null : m3.old_price - m3.new_price;
            if (!k.reward && k.ref && first && m3.friend_pct > 0) { pd2.coupons.push({ id: 'c' + Date.now() + 'r', post: k.post, who: k.ref, code: code(), ref: null, reward: true, pct: m3.friend_pct, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 30 * 86400000).toISOString(), used_at: null, saved: null }); }
            var p3 = (pd2.posts || []).filter(function (x) { return x.id === k.post; })[0] || {};
            return OK([{ saved: k.saved, cur: m3.cur, title: p3.title, reward: k.reward, pct: k.pct }]);
          }
          if (/^(wallet_me|topup_|boost_pay_wallet)/.test(name) && localStorage.getItem('fake.nowallet') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          pd2.wallets = pd2.wallets || {}; pd2.wallet_tx = pd2.wallet_tx || []; pd2.topups = pd2.topups || [];
          var move = function (who, amt, kind, note) { var b0 = +(pd2.wallets[who] || 0); if (b0 + amt < 0) { return null; } pd2.wallets[who] = Math.round((b0 + amt) * 100) / 100; pd2.wallet_tx.push({ id: pd2.wallet_tx.length + 1, person: who, amount: amt, kind: kind, note: note, balance_after: pd2.wallets[who], created_at: new Date().toISOString() }); return pd2.wallets[who]; };
          if (name === 'wallet_total') { var sm = 0; for (var wk in pd2.wallets) { sm += +pd2.wallets[wk]; } return OK(sm); }
          if (name === 'wallet_me') { return OK({ balance: +(pd2.wallets[pu2.id] || 0), tx: pd2.wallet_tx.filter(function (t) { return t.person === pu2.id; }).reverse(), wait: pd2.topups.filter(function (t) { return t.person === pu2.id && t.status === 'wait'; }).reverse() }); }
          if (name === 'topup_request') { if (!(args.amount >= 5 && args.amount <= 10000)) { return NO('check'); } if (pd2.topups.filter(function (t) { return t.person === pu2.id && t.status === 'wait'; }).length >= 3) { return NO('У вас уже 3 заявки ждут подтверждения.'); } var tp = { id: pd2.topups.length + 1, person: pu2.id, amount: args.amount, method: args.method, status: 'wait', created_at: new Date().toISOString() }; pd2.topups.push(tp); return OK(tp.id); }
          if (name === 'topup_cancel') { var tc = pd2.topups.filter(function (t) { return t.id === args.t && t.person === pu2.id && t.status === 'wait'; })[0]; if (tc) { tc.status = 'cancel'; } return OK(!!tc || null); }
          if (name === 'topup_paid') { var tq = pd2.topups.filter(function (t) { return t.id === args.t && t.status === 'wait'; })[0]; if (!tq) { return OK(false); } tq.status = args.ok ? 'paid' : 'cancel'; if (args.ok) { move(tq.person, +tq.amount, 'topup', tq.method === 'cash' ? 'Пополнение наличными' : 'Пополнение переводом'); } return OK(true); }
          if (name === 'boost_pay_wallet') { var ow = pd2.boost_orders.filter(function (o) { return o.id === args.o && o.who === pu2.id && o.status === 'wait'; })[0]; if (!ow) { return NO('Заявка не найдена или уже оплачена.'); } var left = move(pu2.id, -ow.price, 'boost', 'Продвижение публикации'); if (left === null) { return NO('Не хватает денег в кошельке.'); } ow.status = 'paid'; ow.paid_by = 'wallet'; ow.paid_at = new Date().toISOString(); ow.until = new Date(Date.now() + ow.days * 86400000).toISOString(); return OK(left); }
          if (name === 'order_boost') {
            var p4 = (pd2.posts || []).filter(function (x) { return x.id === args.p && x.author === pu2.id; })[0]; if (!p4) { return NO('поднять можно только свою публикацию'); }
            var pr = { up: [5, 1], color: [3, 7], urgent: [3, 7] }[args.k]; if (!pr) { return NO('нет такой услуги'); }
            var o0 = pd2.boost_orders.filter(function (o) { return o.post === args.p && o.kind === args.k && o.status === 'wait'; })[0]; if (o0) { return OK(o0.id); }
            var o = { id: 'o' + Date.now(), post: args.p, who: pu2.id, kind: args.k, price: pr[0], cur: 'TMT', days: pr[1], status: 'wait', created_at: new Date().toISOString(), until: null }; pd2.boost_orders.push(o); return OK(o.id);
          }
          if (name === 'boost_paid') { var o1 = pd2.boost_orders.filter(function (o) { return o.id === args.o && o.status === 'wait'; })[0]; if (!o1) { return OK(false); } if (args.ok) { o1.status = 'paid'; o1.paid_at = new Date().toISOString(); o1.until = new Date(Date.now() + o1.days * 86400000).toISOString(); } else { o1.status = 'cancel'; } return OK(true); }
          if (name === 'post_boosts') { var out = {}; pd2.boost_orders.filter(function (o) { return o.status === 'paid' && new Date(o.until) > new Date() && (args.ids || []).indexOf(o.post) >= 0; }).forEach(function (o) { var r = out[o.post] = out[o.post] || { post: o.post, up: null, color: null, urgent: null }; r[o.kind] = o.kind === 'up' ? o.paid_at : o.until; }); return OK(Object.keys(out).map(function (k2) { return out[k2]; })); }
        }
        if (['post_counts', 'post_save', 'post_share', 'follow', 'my_saves', 'my_follows', 'comment_remove'].indexOf(name) >= 0) {
          if (localStorage.getItem('fake.nofeed') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          var fd = db(), fu = me(); ['post_stars', 'post_saves', 'follows', 'post_comments'].forEach(function (k) { fd[k] = fd[k] || []; }); fd.post_shares = fd.post_shares || {};
          var R = function (v) { put(fd); return Promise.resolve({ data: v, error: null }); };
          if (name === 'post_counts') { return R((args.ids || []).map(function (id) { var L = fd.post_stars.filter(function (x) { return x.post === id; }), S = fd.post_saves.filter(function (x) { return x.post === id; }); return { post: id, likes: L.length, liked: L.some(function (x) { return x.who === fu.id; }), saves: S.length, saved: S.some(function (x) { return x.who === fu.id; }), shares: fd.post_shares[id] || 0, comments: fd.post_comments.filter(function (c) { return c.post === id && !c.hidden; }).length }; })); }
          if (name === 'post_save') { fd.post_saves = fd.post_saves.filter(function (x) { return !(x.post === args.p && x.who === fu.id); }); if (args.put) { fd.post_saves.push({ post: args.p, who: fu.id }); } return R(fd.post_saves.filter(function (x) { return x.post === args.p; }).length); }
          if (name === 'post_share') { fd.post_shares[args.p] = (fd.post_shares[args.p] || 0) + 1; return R(fd.post_shares[args.p]); }
          if (name === 'my_saves') { return R(fd.post_saves.filter(function (x) { return x.who === fu.id; }).map(function (x) { return x.post; })); }
          if (name === 'my_follows') { return R(fd.follows.filter(function (x) { return x.who === fu.id; }).map(function (x) { return { person: x.person || null, shop: x.shop || null }; })); }
          if (name === 'follow') {
            var key = args.kind === 'person' ? 'person' : 'shop';
            if (key === 'person' && args.target === fu.id) { return Promise.resolve({ data: null, error: { message: 'на себя подписаться нельзя' } }); }
            fd.follows = fd.follows.filter(function (x) { return !(x.who === fu.id && x[key] === args.target); }); if (args.put) { var fo = { who: fu.id }; fo[key] = args.target; fd.follows.push(fo); }
            return R(fd.follows.filter(function (x) { return x[key] === args.target; }).length);
          }
          if (name === 'comment_remove') { var kc = fd.post_comments.filter(function (c) { return c.id === args.c; })[0], kp = kc ? (fd.posts || []).filter(function (x) { return x.id === kc.post; })[0] : null; if (!kc || !(kc.person === fu.id || (kp && kp.author === fu.id))) { return R(false); } fd.post_comments = fd.post_comments.filter(function (c) { return c.id !== args.c; }); return R(true); }
        }
        if (name === 'post_star' || name === 'post_stars_of') {
          if (localStorage.getItem('fake.nopstar') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          var sd2 = db(), su = me(); sd2.post_stars = sd2.post_stars || [];
          if (name === 'post_star') {
            if (!su) { return Promise.resolve({ data: null, error: { message: 'нужен вход' } }); }
            sd2.post_stars = sd2.post_stars.filter(function (x) { return !(x.post === args.p && x.who === su.id); });
            if (args.put) { if (!(sd2.posts || []).some(function (x) { return x.id === args.p; })) { return Promise.resolve({ data: null, error: { message: 'публикации нет' } }); } sd2.post_stars.push({ post: args.p, who: su.id }); }
            put(sd2); return Promise.resolve({ data: sd2.post_stars.filter(function (x) { return x.post === args.p; }).length, error: null });
          }
          var res = (args.ids || []).map(function (id) { var l = sd2.post_stars.filter(function (x) { return x.post === id; }); return { post: id, n: l.length, mine: l.some(function (x) { return su && x.who === su.id; }) }; }).filter(function (x) { return x.n; });
          return Promise.resolve({ data: res, error: null });
        }
        if (name === 'push_save' || name === 'push_drop') {
          var pd = db(), pu = me(); pd.push_subs = (pd.push_subs || []).filter(function (x) { return x.endpoint !== args.endpoint; });
          if (name === 'push_save') { pd.push_subs.push({ endpoint: args.endpoint, person: pu.id }); }
          put(pd); return Promise.resolve({ data: true, error: null });
        }
        if (name === 'terms_accept' || name === 'terms_mine') {
          if (localStorage.getItem('fake.noterms') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          var tdb = db(), tu = me(); tdb.terms_log = tdb.terms_log || [];
          if (name === 'terms_accept') { var had2 = tdb.terms_log.filter(function (x) { return x.person === tu.id && x.ver === args.v; })[0]; if (!had2) { had2 = { person: tu.id, ver: args.v, device: args.dev, accepted_at: new Date().toISOString() }; tdb.terms_log.push(had2); put(tdb); } return Promise.resolve({ data: had2.accepted_at, error: null }); }
          var mine2 = tdb.terms_log.filter(function (x) { return x.person === tu.id; }).map(function (x) { return x.ver; }).sort().pop() || null; return Promise.resolve({ data: mine2, error: null });
        }
        if (name === 'account_save' && localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
        if (['account_save', 'invite_accept', 'my_invites', 'list_toggle'].indexOf(name) >= 0) {
          if (localStorage.getItem('fake.noreg') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var rd = db(), ru = me(); rd.accounts = rd.accounts || {}; rd.invites = rd.invites || []; rd.people = rd.people || [];
          if (name === 'account_save') {
            if (args.phone && !/^\+[1-9][0-9]{6,14}$/.test(args.phone)) { return Promise.resolve({ data: null, error: { code: '23514', message: 'check constraint' } }); }
            var old = rd.accounts[ru.id] || {}; rd.accounts[ru.id] = { country: args.country, region: args.region, city: args.city, phone: args.phone || old.phone || '', email: (args.email || old.email || '').toLowerCase() }; put(rd);
            return Promise.resolve({ data: [{ phone_ok: !!ru.phone, email_ok: !!ru.email }], error: null });
          }
          if (name === 'invite_accept') {
            var who = rd.people.filter(function (x) { return x.handle === String(args.h || '').replace(/^@/, '').toLowerCase(); })[0];
            if (!who || who.id === ru.id || rd.invites.some(function (x) { return x.invitee === ru.id; })) { return Promise.resolve({ data: false, error: null }); }
            rd.invites.push({ invitee: ru.id, inviter: who.id, via: args.via, at: new Date().toISOString() }); put(rd); return Promise.resolve({ data: true, error: null });
          }
          if (name === 'my_invites') { return Promise.resolve({ data: rd.invites.filter(function (x) { return x.inviter === ru.id; }).map(function (x) { var pp = rd.people.filter(function (q) { return q.id === x.invitee; })[0]; return pp ? { id: pp.id, handle: pp.handle, name: pp.name, photo: pp.photo || '', at: x.at } : null; }).filter(Boolean), error: null }); }
          var lm = (rd.messages || []).filter(function (x) { return x.id === args.m && x.kind === 'list'; })[0];
          if (!lm) { return Promise.resolve({ data: null, error: { message: 'список не найден' } }); }
          lm.meta.items[args.i].done = !lm.meta.items[args.i].done; put(rd); return Promise.resolve({ data: lm.meta, error: null });
        }
        if (name === 'msg_delete' || name === 'msg_gone') {
          if (localStorage.getItem('fake.nomsgdel') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          var md = db(), mu = me(); md.msg_hides = md.msg_hides || [];
          var myChats = (md.chats || []).filter(function (c) { return c.a === mu.id || c.b === mu.id; }).map(function (c) { return c.id; });
          if (name === 'msg_gone') { return Promise.resolve({ data: myChats.indexOf(args.c) < 0 ? [] : (md.messages || []).filter(function (m) { return m.chat_id === args.c && args.ids.indexOf(m.id) >= 0 && m.gone_at; }).map(function (m) { return m.id; }), error: null }); }
          var nb = 0, now = Date.now();
          (md.messages || []).forEach(function (m) {
            if (args.ids.indexOf(m.id) < 0 || m.gone_at || myChats.indexOf(m.chat_id) < 0) { return; }
            if (args.for_both && m.sender === mu.id && now - new Date(m.created_at).getTime() < 48 * 3600000) { m.gone_at = new Date().toISOString(); nb += 1; }
            else if (!md.msg_hides.some(function (h) { return h.person === mu.id && h.message === m.id; })) { md.msg_hides.push({ person: mu.id, message: m.id }); }
          });
          put(md); return Promise.resolve({ data: nb, error: null });
        }
        if (name === 'chat_delete') {
          if (localStorage.getItem('fake.nochatdel') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.chat_delete' } }); }
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          var cd = db(), cu = me(); cd.chat_clears = cd.chat_clears || [];
          if (!(cd.chats || []).some(function (c) { return c.id === args.c && (c.a === cu.id || c.b === cu.id); })) { return Promise.resolve({ data: null, error: { message: 'чат не найден' } }); }
          cd.chat_clears = cd.chat_clears.filter(function (x) { return !(x.person === cu.id && x.chat_id === args.c); }); cd.chat_clears.push({ person: cu.id, chat_id: args.c, at: new Date().toISOString() }); put(cd);
          return Promise.resolve({ data: true, error: null });
        }
        if (name === 'numbers_of' || name === 'number_find') {
          /* fake.no47 = файл 47 ещё не выполнен. Номера выдаются по порядку появления страниц. */
          if (localStorage.getItem('fake.no47') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var nd = db(), PARTS = ['4827355', '2679898', '1582002', '3652929', '1329595', '2313131'], PRE = { 'ашхабад': '10111', 'мары': '10161', 'туркменабат': '10151', 'ташкент': '10201' }, ch = false, low = function (s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').trim(); };
          (nd.people || []).forEach(function (p) { if (!p.num) { var pre = PRE[low(p.city)] || '10000', used = (nd.people || []).filter(function (x) { return x.num && x.num.length === 12 && x.num.slice(0, 3) === pre.slice(0, 3); }).length; p.num = pre + (pre === '10000' ? String(4071926 + used * 7919) : (PARTS[used] || String(4071926 + used * 7919))); p.numk = pre !== '10000' && used < 5 ? 'founder' : 'plain'; ch = true; } });
          if (ch) { put(nd); }
          if (name === 'numbers_of') { var no = {}; (nd.people || []).forEach(function (p) { if ((args.pids || []).indexOf(p.id) >= 0) { no[p.id] = [p.num, p.numk]; } }); return Promise.resolve({ data: no, error: null }); }
          var want = String(args.pnum || '').replace(/\D/g, ''), nme = (nd.people || []).filter(function (p) { return p.id === me().id; })[0];
          if (want.length === 7) { want = nme && nme.num && nme.num.length === 12 ? nme.num.slice(0, 5) + want : ''; }
          var hit = [5, 6, 8, 9, 12].indexOf(want.length) >= 0 ? (nd.people || []).filter(function (p) { return p.num === want; })[0] : null;
          return Promise.resolve({ data: hit ? { id: hit.id, handle: hit.handle, name: hit.name, city: hit.city, about: hit.about, photo: hit.photo, tags: hit.tags, seen_at: hit.seen_at, num: hit.num } : null, error: null });
        }
        if (name === 'order_rate' || name === 'ratings_for') {
          /* fake.no46 = файл 46 ещё не выполнен */
          if (localStorage.getItem('fake.no46') === '1' || localStorage.getItem('fake.no45') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var rd = db(), ru = me(); rd.orders = rd.orders || [];
          if (name === 'order_rate') {
            var ro = rd.orders.filter(function (x) { return x.id === args.pid && x.buyer === ru.id; })[0];
            if (!ro) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'заказ не найден' } }); }
            if (ro.status !== 'done') { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'оценить можно только выполненный заказ' } }); }
            if (!(args.pstars >= 1 && args.pstars <= 5)) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'оценка от 1 до 5' } }); }
            ro.stars = args.pstars; ro.rate_note = String(args.pnote || '').trim().slice(0, 200) || null; ro.rated_at = ro.rated_at || new Date().toISOString(); put(rd);
            return Promise.resolve({ data: args.pstars, error: null });
          }
          var agg = function (rows, key) { var last = {}, out = {}; rows.forEach(function (x) { var k = x[key] + '|' + x.buyer; if (!last[k] || last[k].rated_at <= x.rated_at) { last[k] = x; } }); Object.keys(last).forEach(function (k) { var x = last[k]; out[x[key]] = out[x[key]] || []; out[x[key]].push(x.stars); }); Object.keys(out).forEach(function (id) { var a = out[id]; out[id] = [Math.round(a.reduce(function (s, v) { return s + v; }, 0) / a.length * 10) / 10, a.length]; }); return out; };
          var rated = rd.orders.filter(function (x) { return x.stars; });
          return Promise.resolve({ data: { people: agg(rated.filter(function (x) { return !x.shop && (args.ppeople || []).indexOf(x.seller) >= 0; }), 'seller'), shops: agg(rated.filter(function (x) { return x.shop && (args.pshops || []).indexOf(x.shop) >= 0; }), 'shop') }, error: null });
        }
        if (name === 'stage_post_days' || name === 'stage_busy_set' || name === 'stage_invite') {
          if (localStorage.getItem('fake.no87') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var sd = db(), su = me(); sd.stage_busy = sd.stage_busy || []; sd.stage_invites = sd.stage_invites || [];
          var artOf = function (pid) { var p0 = (sd.posts || []).filter(function (x) { return x.id === pid; })[0]; if (!p0) { return null; } return p0.person || ((sd.shops || []).filter(function (x) { return x.id === p0.shop; })[0] || {}).owner || null; };
          var daysOf = function (a) { return sd.stage_busy.filter(function (x) { return x.artist === a; }).map(function (x) { return x.day; }).sort(); };
          var bad = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          if (name === 'stage_post_days') { return Promise.resolve({ data: daysOf(artOf(args.ppost)), error: null }); }
          if (!su) { return bad('нужно войти'); }
          if (name === 'stage_busy_set') { sd.stage_busy = sd.stage_busy.filter(function (x) { return !(x.artist === su.id && x.day === args.d); }); if (args.v) { sd.stage_busy.push({ artist: su.id, day: args.d }); } put(sd); return Promise.resolve({ data: daysOf(su.id), error: null }); }
          var sp = (sd.posts || []).filter(function (x) { return x.id === args.ppost; })[0], sa = artOf(args.ppost);
          if (!sp || !sa) { return bad('Этого артиста на Сцене уже нет.'); } if (sa === su.id) { return bad('Это ваше объявление.'); }
          if (daysOf(sa).indexOf(args.pday) >= 0) { return bad('На этот день артист уже занят. Выберите другую дату.'); }
          if (sd.stage_invites.some(function (x) { return x.client === su.id && x.post === args.ppost && x.day === args.pday; })) { return bad('Вы уже приглашали этого артиста на этот день. Ответ придёт в чат.'); }
          sd.stage_invites.push({ post: args.ppost, artist: sa, shop: sp.shop || null, client: su.id, day: args.pday, event: args.pevent, guests: args.pguests, place: args.pplace }); put(sd);
          return Promise.resolve({ data: { person: sp.shop ? null : sa, shop: sp.shop || null, title: sp.title, day: args.pday, event: args.pevent, guests: args.pguests, place: args.pplace }, error: null });
        }
        if (['bring_reward', 'bring_reward_use', 'bring_rewards_mine', 'bring_spam_mark'].indexOf(name) >= 0) {
          if (['fake.no89', 'fake.no90', 'fake.no91'].some(function (k) { return localStorage.getItem(k) === '1'; })) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var wd = db(), wu = me(), W9 = wd.bring_rewards = wd.bring_rewards || [], S9 = wd.bring_spam = wd.bring_spam || [], wsh = (wd.shops || []).filter(function (x) { return x.id === args.s; })[0], wown = !!wu && !!wsh && wsh.owner === wu.id;
          var WE = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); }, WK = function (v) { put(wd); return Promise.resolve({ data: v, error: null }); };
          if (name === 'bring_rewards_mine') { return WK(W9.filter(function (x) { return wu && x.shop === args.s && x.inviter === wu.id; }).sort(function (a, b) { return a.step - b.step; })); }
          if (name === 'bring_spam_mark') { var wr = (wd.bring_refs || []).filter(function (x) { return wu && x.shop === args.s && x.guest === wu.id; })[0]; if (wr) { if (!S9.some(function (x) { return x.shop === args.s && x.inviter === wr.inviter && x.who === wu.id; })) { S9.push({ shop: args.s, inviter: wr.inviter, who: wu.id }); } wd.bring_refs = wd.bring_refs.filter(function (x) { return x !== wr; }); } return WK(null); }
          if (name === 'bring_reward') {
            if (!wown) { return WE('Награду выдаёт только владелец страницы.'); } var wb = (wd.bring || {})[args.s] || {}, wk = { order: ['pickup', 'hall'], book: ['table', 'event'], appt: ['appt'] }[wb.goal];
            var wn = (wd.bring_refs || []).filter(function (x) { return x.shop === args.s && x.inviter === args.person && (wd.dine_orders || []).some(function (o) { return o.shop === args.s && o.buyer === x.guest && o.status === 'done' && (!wk || wk.indexOf(o.kind) >= 0) && o.created_at >= x.opened_at; }); }).length;
            if (wn < args.st) { return WE('У участника пока меньше ' + args.st + ' гостей с выполненным заказом.'); } var wo = W9.filter(function (x) { return x.shop === args.s && x.inviter === args.person && x.step === args.st; })[0]; if (wo) { return WK(wo.code); }
            var wc = Math.random().toString(16).slice(2, 8).toUpperCase(); W9.push({ shop: args.s, inviter: args.person, step: args.st, reward: wb.reward || 'Награда', code: wc, created_at: new Date().toISOString(), used_at: null }); return WK(wc);
          }
          if (!wown) { return WE('Отмечает только владелец страницы.'); } var wx = W9.filter(function (x) { return x.shop === args.s && x.code === String(args.c || '').trim().toUpperCase(); })[0];
          if (!wx) { return WE('Такого кода у этой страницы нет.'); } if (wx.used_at) { return WE('Эта награда уже получена.'); } wx.used_at = new Date().toISOString(); return WK(wx.reward);
        }
        if (name === 'delivery_info' || name === 'delivery_rules_set') {
          if (localStorage.getItem('fake.no93') === '1' || localStorage.getItem('fake.no95') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var rd = db(), ru = me(), R9 = rd.shop_delivery = rd.shop_delivery || {}, rsh = (rd.shops || []).filter(function (x) { return x.id === args.s; })[0], RE = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          if (name === 'delivery_info') { var ri = R9[args.s]; return Promise.resolve({ data: ri ? { zones: ri.zones, cur: ri.cur, min: ri.min || null, free: ri.free || null } : null, error: null }); }
          if (!ru || !rsh || rsh.owner !== ru.id) { return RE('Доставку настраивает только владелец страницы.'); } var rm = Number(args.m) || null, rf = Number(args.f) || null; if (rm && rf && rf < rm) { return RE('«Бесплатно от суммы» не может быть меньше минимального заказа.'); }
          R9[args.s] = R9[args.s] || { zones: {}, cur: 'USD' }; R9[args.s].min = rm; R9[args.s].free = rf; put(rd); return Promise.resolve({ data: null, error: null });
        }
        if (name === 'delivery_of' || name === 'delivery_set') {
          if (localStorage.getItem('fake.no93') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var vd = db(), vu = me(), V9 = vd.shop_delivery = vd.shop_delivery || {}, vsh = (vd.shops || []).filter(function (x) { return x.id === args.s; })[0], VE = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          if (name === 'delivery_of') { return Promise.resolve({ data: V9[args.s] ? [{ zones: V9[args.s].zones, cur: V9[args.s].cur }] : [], error: null }); }
          if (!vu || !vsh || vsh.owner !== vu.id) { return VE('Доставку настраивает только владелец страницы.'); } var vfood = (vsh.places || []).some(function (k) { return /^food:/.test(k); }), vout = {}, verr = '';
          ['city', 'region', 'country', 'world', 'out'].forEach(function (k) { var o = (args.z || {})[k]; if (!o || !o.on || verr) { return; } if (vfood && k !== 'city' && k !== 'out') { verr = 'Еду доставляют по городу и за город до 100 км. Дальние зоны для страниц с едой выключены.'; return; } if (!vfood && k === 'out') { verr = 'Зона «За город» есть только у страниц с едой.'; return; } var pr = o.price === '' || o.price === null || o.price === undefined ? NaN : Number(o.price); if (!(pr >= 0 && pr <= 1e7)) { verr = 'Укажите цену доставки: от 0 до 10 000 000.'; return; } if (k === 'out') { var km = Number(o.km); if (!(km >= 1 && km <= 100)) { verr = 'За город: от 1 до 100 км.'; return; } vout[k] = { on: true, price: pr, km: Math.round(km) }; } else { vout[k] = { on: true, price: pr }; } });
          if (verr) { return VE(verr); } V9[args.s] = { zones: vout, cur: args.c, min: (V9[args.s] || {}).min || null, free: (V9[args.s] || {}).free || null }; put(vd); return Promise.resolve({ data: null, error: null });
        }
        if (name === 'bring_free' || name === 'shops_new') {
          if (localStorage.getItem('fake.no92') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var fd = db(), fu = me();
          if (name === 'shops_new') { return Promise.resolve({ data: (fd.shops || []).filter(function (x) { return !x.draft && Date.now() - new Date(x.created_at).getTime() < 60 * 864e5 && (fd.follows || []).filter(function (f) { return f.shop === x.id; }).length < 1000; }).map(function (x) { return x.id; }), error: null }); }
          var fsh = (fd.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!fu || !fsh || fsh.owner !== fu.id) { return Promise.resolve({ data: [], error: null }); }
          var fb = (fd.bring || {})[args.s] || {}, fm = Math.max(0, Math.floor((Date.now() - new Date(fb.first_on || Date.now()).getTime()) / (30 * 864e5)));
          return Promise.resolve({ data: [{ month: fm + 1, free: fm < 6 ? [500, 400, 300, 200, 100, 50][fm] : 20, used: (fd.bring_refs || []).filter(function (x) { return x.shop === args.s && !x.held && (fd.follows || []).some(function (f) { return f.who === x.guest && f.shop === args.s; }); }).length, held: (fd.bring_refs || []).filter(function (x) { return x.shop === args.s && x.held; }).length, till: new Date(new Date(fb.first_on || Date.now()).getTime() + (fm + 1) * 30 * 864e5).toISOString() }], error: null });
        }
        if (name === 'bring_mine' || name === 'bring_table') {
          if (localStorage.getItem('fake.no89') === '1' || localStorage.getItem('fake.no90') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var cd = db(), cu = me(), cb = (cd.bring || {})[args.s] || {}, K9 = { order: ['pickup', 'hall'], book: ['table', 'event'], appt: ['appt'] }[cb.goal];
          var rows9 = (cd.bring_refs || []).filter(function (x) { return x.shop === args.s; }).map(function (x) { return { inviter: x.inviter, at: x.opened_at,
            f: (cd.follows || []).some(function (f) { return f.who === x.guest && f.shop === args.s; }),
            o: (cd.dine_orders || []).some(function (o) { return o.shop === args.s && o.buyer === x.guest && o.status === 'done' && (!K9 || K9.indexOf(o.kind) >= 0) && o.created_at >= x.opened_at; }) }; });
          var sum9 = function (l) { return { opened: l.length, followed: l.filter(function (x) { return x.f; }).length, ordered: l.filter(function (x) { return x.o; }).length }; };
          if (name === 'bring_mine') { return Promise.resolve({ data: [sum9(rows9.filter(function (x) { return cu && x.inviter === cu.id; }))], error: null }); }
          var csh = (cd.shops || []).filter(function (x) { return x.id === args.s; })[0]; if (!cu || !csh || csh.owner !== cu.id) { return Promise.resolve({ data: [], error: null }); }
          var by9 = {}; rows9.forEach(function (x) { (by9[x.inviter] = by9[x.inviter] || []).push(x); });
          return Promise.resolve({ data: Object.keys(by9).map(function (k) { var p9 = (cd.people || []).filter(function (x) { return x.id === k; })[0] || {}, t9 = sum9(by9[k]); var n91 = localStorage.getItem('fake.no91') === '1', rw9 = (cd.bring_rewards || []).filter(function (x) { return x.shop === args.s && x.inviter === k; }), sp9 = (cd.bring_spam || []).filter(function (x) { return x.shop === args.s && x.inviter === k; }).length; var o9x = { id: k, name: p9.name || '', handle: p9.handle || '', photo: p9.photo || '', opened: t9.opened, followed: t9.followed, ordered: t9.ordered, last_at: by9[k].map(function (x) { return x.at; }).sort().pop() }; if (!n91) { o9x.given = rw9.map(function (x) { return x.step; }); o9x.used = rw9.filter(function (x) { return x.used_at; }).map(function (x) { return x.step; }); o9x.spam = sp9; o9x.off = sp9 >= 3; } return o9x; }).sort(function (a, b) { return b.ordered - a.ordered || b.followed - a.followed || b.opened - a.opened; }), error: null });
        }
        if (name === 'bring_of' || name === 'bring_set' || name === 'bring_open') {
          if (localStorage.getItem('fake.no89') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var gd = db(), gu = me(), B9 = gd.bring = gd.bring || {}, R9 = gd.bring_refs = gd.bring_refs || [], sh9 = (gd.shops || []).filter(function (x) { return x.id === args.s; })[0], today9 = new Date().toISOString().slice(0, 10);
          var E9 = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); }, act9 = function (b) { return !!b && b.is_on && !!b.until && b.until >= today9; }, own9 = !!sh9 && !!gu && sh9.owner === gu.id;
          if (name === 'bring_of') { var b9 = B9[args.s]; return Promise.resolve({ data: b9 && (act9(b9) || own9) ? [{ gift: b9.gift, reward: b9.reward, goal: b9.goal, until: b9.until, is_on: b9.is_on, active: act9(b9), mine: own9 }] : [], error: null }); }
          if (name === 'bring_set') {
            if (!gu) { return E9('Войдите в приложение.'); } if (!own9) { return E9('Акцию включает только владелец страницы.'); }
            var g9 = String(args.gift || '').trim(), r9 = String(args.reward || '').trim(), bad9 = /(https?:\/\/|www\.|\+?\d[\d\s()-]{6,}\d)/;
            if (args.turn_on) { if (g9.length < 3 || g9.length > 120) { return E9('Напишите, что получит гость: от 3 до 120 знаков.'); } if (r9.length < 3 || r9.length > 120) { return E9('Напишите, что получит пригласивший: от 3 до 120 знаков.'); } if (bad9.test(g9) || bad9.test(r9)) { return E9('Ссылки и номера телефонов в акции не пишем.'); } var max9 = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10); if (!args.till || args.till < today9 || args.till > max9) { return E9('Срок акции: от сегодня до 90 дней.'); } }
            var o9 = B9[args.s] || {}; B9[args.s] = { gift: g9.slice(0, 120), reward: r9.slice(0, 120), goal: ['any', 'order', 'book', 'appt'].indexOf(args.goal) >= 0 ? args.goal : 'any', until: args.till || null, is_on: !!args.turn_on, first_on: o9.first_on || (args.turn_on ? new Date().toISOString() : null) }; put(gd); return Promise.resolve({ data: null, error: null });
          }
          var inv9 = (gd.people || []).filter(function (x) { return String(x.handle || '').toLowerCase() === String(args.ref || '').trim().toLowerCase(); })[0];
          if (inv9 && (gd.bring_spam || []).filter(function (x) { return x.shop === args.s && x.inviter === inv9.id; }).length >= 3) { return Promise.resolve({ data: '', error: null }); }
          if (!gu || !args.ref || !act9(B9[args.s]) || !inv9 || inv9.id === gu.id || !sh9 || sh9.owner === gu.id || sh9.owner === inv9.id) { return Promise.resolve({ data: '', error: null }); }
          var old9 = R9.filter(function (x) { return x.shop === args.s && x.guest === gu.id; })[0]; if (old9) { var n9 = (gd.people || []).filter(function (x) { return x.id === old9.inviter; })[0]; return Promise.resolve({ data: n9 ? n9.name : '', error: null }); }
          if ((gd.follows || []).some(function (f) { return f.who === gu.id && f.shop === args.s; })) { return Promise.resolve({ data: '', error: null }); }
          R9.push({ shop: args.s, guest: gu.id, inviter: inv9.id, opened_at: new Date().toISOString(), followed_at: null, ordered_at: null }); put(gd); return Promise.resolve({ data: inv9.name, error: null });
        }
        if (name === 'people_maybe') {
          if (localStorage.getItem('fake.no88') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.people_maybe' } }); }
          var pm = db(), pu = me(); return Promise.resolve({ data: pu ? ((pm.maybe || {})[pu.id] || []) : [], error: null });
        }
        if (name === 'my_post_moves') {
          if (localStorage.getItem('fake.no86') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.my_post_moves' } }); }
          var md = db(), mu = me(), mine86 = (md.post_moves || []).filter(function (m) { return mu && m.person === mu.id && !m.seen; }); mine86.forEach(function (m) { m.seen = true; }); if (mine86.length) { put(md); }
          return Promise.resolve({ data: mine86.map(function (m) { return { post: m.post, title: m.title, from_sub: m.from_sub, to_topic: m.to_topic, to_sub: m.to_sub, at: m.at }; }), error: null });
        }
        if (name === 'shop_goods') {
          if (!g84()) { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.shop_goods' } }); }
          var gd = db(), gu = me(); if (!pgRight(gd, args.s, gu.id, 'orders')) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Страница не найдена.' } }); }
          return Promise.resolve({ data: (gd.orders || []).filter(function (o) { return o.shop === args.s; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).map(function (o) { var pe = (gd.people || []).filter(function (x) { return x.id === o.buyer; })[0] || {}, bp = (gd.people || []).filter(function (x) { return x.id === o.by; })[0] || {}; return { id: o.id, created_at: o.created_at, updated_at: o.updated_at || o.created_at, status: o.status, items: o.items, asks: o.asks || [], reply: o.reply || {}, chat_id: o.chat_id, buyer: o.buyer, person: { id: pe.id, name: pe.name, handle: pe.handle, photo: pe.photo || '' }, by_name: bp.name || '' }; }), error: null });
        }
        if (name === 'order_set') {
          if (localStorage.getItem('fake.no45') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.order_set' } }); }
          var sd2 = db(), su2 = me(), so = (sd2.orders || []).filter(function (x) { return x.id === args.pid; })[0], ps = args.pstatus, good = false; var sell84 = !!so && so.buyer !== su2.id && (g84() && so.shop ? pgRight(sd2, so.shop, su2.id, 'orders') : so.seller === su2.id); if (so && so.buyer !== su2.id && !sell84) { so = null; }
          if (!so) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'заказ не найден' } }); }
          if (sell84) { good = (['ok', 'offer', 'no'].indexOf(ps) >= 0 && ['new', 'offer'].indexOf(so.status) >= 0) || (ps === 'done' && so.status === 'ok'); }
          else { good = (ps === 'ok' && so.status === 'offer') || (ps === 'cancel' && ['new', 'offer', 'ok'].indexOf(so.status) >= 0) || (ps === 'done' && so.status === 'ok'); }
          if (!good) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'так изменить заказ нельзя' } }); }
          so.status = ps; so.updated_at = new Date().toISOString(); if (sell84 && args.preply) { so.reply = args.preply; } if (sell84) { so.by = su2.id; } put(sd2);
          return Promise.resolve({ data: ps, error: null });
        }
        if (['call_quiet_set', 'call_family_set'].indexOf(name) >= 0 && localStorage.getItem('fake.no55') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
        if (name === 'call_page_out') { if (localStorage.getItem('fake.no83') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.call_page_out' } }); } var pd = db(), pu = me(); if (!pgTeam(pd, { shop: args.pshop }, pu.id)) { return Promise.resolve({ data: { ok: false, why: 'shop' }, error: null }); } var pch = (pd.chats || []).filter(function (x) { return x.shop === args.pshop && x.client === args.pclient; })[0]; return Promise.resolve({ data: pch ? { ok: true, why: '', chat: pch.id } : { ok: false, why: 'gone' }, error: null }); }
        if (['call_open', 'call_can', 'call_list', 'call_rules_mine', 'call_rule_set', 'shop_chat', 'shop_call_info', 'call_hours_set', 'call_quiet_set', 'call_family_set'].indexOf(name) >= 0) {
          /* fake.no48 = файл 48 ещё не выполнен */
          if (localStorage.getItem('fake.no48') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var kd = db(), ku = me(), KOK = function (v) { return Promise.resolve({ data: v, error: null }); }, KNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          kd.call_rules = kd.call_rules || {}; kd.chats = kd.chats || []; kd.friends = kd.friends || []; kd.follows = kd.follows || []; kd.blocks = kd.blocks || [];
          var kshop = function (id) { return (kd.shops || []).filter(function (x) { return x.id === id; })[0]; }, kman = function (id) { return (kd.people || []).filter(function (x) { return x.id === id; })[0]; };
          /* часы звонков (файл 51): s.callh = { from, to, days, tz }; fake.no51 = файла ещё нет; fake.clock = «чч:мм д» — подставное время */
          var kmin = function (t) { return Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); };
          var khopen = function (s) {
            var h = s.callh; if (!h || localStorage.getItem('fake.no51') === '1') { return true; }
            var fc = localStorage.getItem('fake.clock'), now = new Date(), t, d;
            if (fc) { t = kmin(fc.slice(0, 5)); d = Number(fc.slice(6)); } else { var loc = new Date(now.toLocaleString('en-US', { timeZone: h.tz })); t = loc.getHours() * 60 + loc.getMinutes(); d = loc.getDay() || 7; }
            var f = kmin(h.from), e = kmin(h.to), prev = d === 1 ? 7 : d - 1;
            return f < e ? (h.days.indexOf(d) >= 0 && t >= f && t < e) : ((h.days.indexOf(d) >= 0 && t >= f) || (h.days.indexOf(prev) >= 0 && t < e));
          };
          var khours = function (s) { return s.callh && localStorage.getItem('fake.no51') !== '1' ? { from: s.callh.from, to: s.callh.to, days: s.callh.days, tz: s.callh.tz, open: khopen(s) } : null; };
          /* тихие часы и близкие (файл 55): kd.call_quiet[id] = { from, to, tz }, kd.call_family[id] = [id…]; fake.no55 = файла ещё нет; fake.clock действует и здесь */
          var k55 = localStorage.getItem('fake.no55') !== '1'; kd.call_quiet = kd.call_quiet || {}; kd.call_family = kd.call_family || {};
          var knear = function (to, from) { return kd.friends.some(function (f) { return f.ok && ((f.who === to && f.whom === from) || (f.who === from && f.whom === to)); }) || kd.follows.some(function (f) { return f.who === to && f.person === from; }); };
          var kquiet = function (id) { var h = kd.call_quiet[id]; if (!h || !k55) { return null; } var fc = localStorage.getItem('fake.clock'), t; if (fc) { t = kmin(fc.slice(0, 5)); } else { var loc = new Date(new Date().toLocaleString('en-US', { timeZone: h.tz })); t = loc.getHours() * 60 + loc.getMinutes(); } var f = kmin(h.from), e = kmin(h.to); return { from: h.from, to: h.to, tz: h.tz, now: f < e ? (t >= f && t < e) : (t >= f || t < e) }; };
          var kfam = function (id) { return (kd.call_family[id] || []).map(kman).filter(Boolean); };
          var kwhy = function (from, to, shop) {
            if (!from || !to || from === to) { return 'none'; }
            if (kd.blocks.some(function (b) { return (b.blocker === to && b.blocked === from) || (b.blocker === from && b.blocked === to); })) { return 'block'; }
            if (shop) { var s = kshop(shop); if (!s) { return 'shop'; } var k83 = localStorage.getItem('fake.no83') !== '1' && localStorage.getItem('fake.no81') !== '1'; if (k83 && pgTeam(kd, { shop: shop }, from) && kd.chats.some(function (x) { return x.shop === shop && x.client === to; })) { return ''; } if (k83 ? !pgTeam(kd, { shop: shop }, to) : s.owner !== to) { return 'shop'; } if ((s.calls || 'all') !== 'all') { return 'shop_none'; } return khopen(s) ? '' : 'shop_hours'; }
            var r = kd.call_rules[to] || 'near'; if (r === 'none') { return 'none'; }
            if (k55 && ((kd.call_family || {})[to] || []).indexOf(from) >= 0) { return ''; }
            if (r === 'near' && !knear(to, from)) { return 'near'; }
            return kquiet(to) && kquiet(to).now ? 'quiet' : '';
          };
          var kchat = function (o) { var a = ku.id < o ? ku.id : o, b = ku.id < o ? o : ku.id, c = kd.chats.filter(function (x) { return x.a === a && x.b === b && !x.shop; })[0]; if (!c) { c = { id: uid(), a: a, b: b, created_at: new Date().toISOString(), last_at: new Date().toISOString(), last_text: '', last_sender: null }; kd.chats.push(c); put(kd); } return c.id; };
          if (name === 'call_open') {
            var ko = args.pshop ? (kshop(args.pshop) || {}).owner : args.pperson;
            if (!ko || !kman(ko)) { return KOK({ ok: false, why: 'gone' }); } if (ko === ku.id) { return KOK({ ok: false, why: 'self' }); } if (!kman(ku.id)) { return KOK({ ok: false, why: 'nopage' }); }
            var kw = kwhy(ku.id, ko, args.pshop); if (kw) { return KOK({ ok: false, why: kw, hours: kw === 'shop_hours' ? khours(kshop(args.pshop)) : null, quiet: kw === 'quiet' ? kquiet(ko) : null }); }
            if (args.pshop && localStorage.getItem('fake.no83') !== '1' && localStorage.getItem('fake.no81') !== '1') {
              if (pgTeam(kd, { shop: args.pshop }, ku.id)) { return KOK({ ok: false, why: 'self' }); }
              var kpg = kd.chats.filter(function (x) { return x.shop === args.pshop && x.client === ku.id; })[0];
              if (!kpg) { kpg = { id: uid(), a: ku.id < ko ? ku.id : ko, b: ku.id < ko ? ko : ku.id, shop: args.pshop, client: ku.id, created_at: new Date().toISOString(), last_at: new Date().toISOString(), last_text: '', last_sender: null }; kd.chats.push(kpg); put(kd); }
              var kmute = (kd.shop_staff_mute || {})[args.pshop] || {};
              return KOK({ ok: true, why: '', chat: kpg.id, person: kman(ko), team: [ko].concat(((kd.shop_staff || {})[args.pshop] || []).filter(function (id) { return pgTeam(kd, { shop: args.pshop }, id) && !kmute[id]; })) });
            }
            return KOK({ ok: true, why: '', chat: kchat(ko), person: kman(ko) });
          }
          if (name === 'call_can') { var kc = kwhy(args.pfrom, ku.id, args.pshop); return KOK({ ok: !kc, shop: !kc && args.pshop ? kshop(args.pshop).name : null }); }
          if (name === 'call_list') { return KOK({ people: (args.ppeople || []).filter(function (x) { return !kwhy(ku.id, x, null); }), shops: (args.pshops || []).filter(function (x) { var s = kshop(x); return s && !kwhy(ku.id, s.owner, x); }) }); }
          if (name === 'call_quiet_set') {
            if (!args.pfrom && !args.pto) { delete kd.call_quiet[ku.id]; put(kd); return KOK(null); }
            if (!/^\d\d:\d\d$/.test(args.pfrom) || !/^\d\d:\d\d$/.test(args.pto) || args.pfrom === args.pto || !args.ptz) { return KNO('время — в виде ЧЧ:ММ'); }
            kd.call_quiet[ku.id] = { from: args.pfrom, to: args.pto, tz: args.ptz }; put(kd); return KOK(kquiet(ku.id));
          }
          if (name === 'call_family_set') {
            var kf = kd.call_family[ku.id] = kd.call_family[ku.id] || [], ki = kf.indexOf(args.pperson);
            if (!args.pon) { if (ki >= 0) { kf.splice(ki, 1); } put(kd); return KOK(kfam(ku.id)); }
            if (!kman(args.pperson) || args.pperson === ku.id) { return KNO('человек не найден'); }
            if (!(kd.friends.some(function (f) { return f.ok && ((f.who === ku.id && f.whom === args.pperson) || (f.who === args.pperson && f.whom === ku.id)); }) || kd.follows.some(function (f) { return f.who === ku.id && f.person === args.pperson; }))) { return KNO('сначала добавьте человека в друзья или подпишитесь'); }
            if (ki < 0 && kf.length >= 20) { return KNO('в списке уже 20 человек'); } if (ki < 0) { kf.push(args.pperson); } put(kd); return KOK(kfam(ku.id));
          }
          if (name === 'call_rules_mine') { var krm = { personal: kd.call_rules[ku.id] || 'near', shops: (kd.shops || []).filter(function (x) { return x.owner === ku.id; }).map(function (x) { return { id: x.id, name: x.name, rule: x.calls || 'all', hours: khours(x) }; }) }; if (k55) { krm.quiet = kquiet(ku.id); krm.family = kfam(ku.id); } return KOK(krm); }
          if (name === 'shop_call_info' || name === 'call_hours_set') {
            if (localStorage.getItem('fake.no51') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
            var kh = kshop(args.pshop);
            if (name === 'shop_call_info') { if (!kh) { return KOK({ ok: false, why: 'gone' }); } if (kh.owner === ku.id) { return KOK({ ok: false, why: 'self', hours: khours(kh) }); } var ky = kwhy(ku.id, kh.owner, kh.id); return KOK({ ok: !ky, why: ky, hours: khours(kh) }); }
            if (!kh || kh.owner !== ku.id) { return KNO('страница не найдена'); }
            if (!args.pfrom && !args.pto) { delete kh.callh; put(kd); return KOK(null); }
            if (!/^\d\d:\d\d$/.test(args.pfrom) || !/^\d\d:\d\d$/.test(args.pto) || args.pfrom === args.pto || !(args.pdays || []).length || !args.ptz) { return KNO('время — в виде ЧЧ:ММ'); }
            kh.callh = { from: args.pfrom, to: args.pto, days: args.pdays.slice().sort(), tz: args.ptz }; put(kd); return KOK(khours(kh));
          }
          if (name === 'call_rule_set') {
            if (!args.pshop) { if (['all', 'near', 'none'].indexOf(args.prule) < 0) { return KNO('неверное правило'); } kd.call_rules[ku.id] = args.prule; put(kd); return KOK(args.prule); }
            var ks = kshop(args.pshop); if (!ks || ks.owner !== ku.id || ['all', 'none'].indexOf(args.prule) < 0) { return KNO('страница не найдена'); } ks.calls = args.prule; put(kd); return KOK(args.prule);
          }
          var kq = kshop(args.pshop); if (!kq) { return KNO('страница не найдена'); } if (kq.owner === ku.id) { return KNO('это ваша страница'); }
          if (localStorage.getItem('fake.no81') === '1') { return KOK({ chat: kchat(kq.owner), person: kman(kq.owner) }); }
          if (pgTeam(kd, { shop: kq.id }, ku.id)) { return KNO('вы сотрудник этой страницы: переписка с клиентами — в «Чатах клиентов» на странице'); }
          var kpc = kd.chats.filter(function (x) { return x.shop === kq.id && x.client === ku.id; })[0];
          if (!kpc) { kpc = { id: uid(), a: ku.id < kq.owner ? ku.id : kq.owner, b: ku.id < kq.owner ? kq.owner : ku.id, shop: kq.id, client: ku.id, created_at: new Date().toISOString(), last_at: new Date().toISOString(), last_text: '', last_sender: null }; kd.chats.push(kpc); put(kd); }
          return KOK({ chat: kpc.id, person: kman(kq.owner), page: { id: kq.id, name: kq.name, photo: /^(https?:|data:)/.test(kq.photo || '') ? kq.photo : '' } });
        }
        if (['shop_num_offer', 'shop_num_want'].indexOf(name) >= 0 && localStorage.getItem('fake.no54') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
        if (['num_shop_list', 'num_shop_want', 'num_shop_cancel', 'shop_num_offer', 'shop_num_want'].indexOf(name) >= 0) {
          /* fake.no52 = файл 52 ещё не выполнен. Витрина: num_shop = { sale, contact, tiers, items: [{ num, tier, status, holder, until }] } */
          if (localStorage.getItem('fake.no52') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var vd = db(), vu = me(), VOK = function (v) { return Promise.resolve({ data: v, error: null }); }, VNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          if (!vd.num_shop) {
            var vt = [['top', 'Особые', 10000], ['n5a', '5 цифр, лучшие', 3000], ['n5', '5 цифр', 1200], ['n6', '6 цифр', 600], ['n8', '8 цифр', 250], ['n9', '9 цифр', 120]], vi = [];
            '123456789'.split('').forEach(function (a) { vi.push([a + a + a + a + a, 'top']); vi.push([a + a + a + a + a + a, 'top']); '0123456789'.split('').forEach(function (b) { if (a === b) { return; } vi.push([a + b + a + b + a, 'n5a']); vi.push([a + a + b + a + a, 'n5a']); vi.push([a + b + a + b + a + b, 'n6']); vi.push([a + a + a + a + b + b + b + b, 'n8']); vi.push([a + a + a + b + b + b + a + a + a, 'n9']); }); });
            vi.push(['12321', 'n5']); vi.push(['45654', 'n5']);
            vd.num_shop = { sale: false, contact: null, tiers: vt.map(function (t) { return { id: t[0], title: t[1], price: t[2], cur: 'TMT' }; }), items: vi.map(function (x) { return { num: x[0], tier: x[1], status: 'free', holder: null, until: null }; }), orders: [] };
            put(vd);
          }
          var vs = vd.num_shop, vpos = function (t) { return vs.tiers.map(function (x) { return x.id; }).indexOf(t); }, vtier = function (t) { return vs.tiers.filter(function (x) { return x.id === t; })[0]; };
          vs.items.forEach(function (i) { if (i.status === 'held' && new Date(i.until) < new Date()) { i.status = 'free'; i.holder = null; i.until = null; } });
          vs.orders.forEach(function (o) { if (o.status === 'wait' && new Date(o.until) < new Date()) { o.status = 'expired'; } });
          var vhold = vs.orders.filter(function (o) { return o.buyer === vu.id && o.status === 'wait'; })[0] || null, vmail = !!(vu && vu.email);
          /* номер города для страницы дела (файл 54): заявка kind 'biz' в тех же orders, цена vs.biz_price */
          if (vs.biz_price == null) { vs.biz_price = 80; }
          if (name === 'shop_num_offer' || name === 'shop_num_want') {
            var zs = (vd.shops || []).filter(function (s) { return s.id === args.pshop && s.owner === vu.id; })[0] || null, zn = function (id) { var x = (vd.shops || []).filter(function (s) { return s.id === id; })[0]; return x ? x.name : null; };
            if (name === 'shop_num_offer') {
              return VOK({ sale: vs.sale, price: vs.biz_price, cur: 'TMT', contact: vs.sale && vs.contact ? (vd.people || []).filter(function (p) { return p.id === vs.contact; })[0] || null : null, mine: !!zs, has: !!(zs && zs.num),
                order: vhold ? { kind: vhold.kind || 'gold', num: vhold.num, shop: vhold.shop || null, here: vhold.kind === 'biz' && vhold.shop === args.pshop, shop_name: zn(vhold.shop), price: vhold.price, cur: vhold.cur, until: vhold.until } : null });
            }
            if (!vs.sale) { return VNO('продажа ещё не открыта'); } if (!zs) { return VNO('страница не найдена'); } if (zs.num) { return VNO('у страницы уже есть номер'); } if (vhold) { return VNO('у вас уже есть бронь'); }
            var zu = new Date(Date.now() + 86400000).toISOString(); vs.orders.push({ id: uid(), kind: 'biz', shop: zs.id, num: '', buyer: vu.id, price: vs.biz_price, cur: 'TMT', status: 'wait', until: zu }); put(vd);
            return VOK({ shop: zs.id, price: vs.biz_price, cur: 'TMT', until: zu });
          }
          if (name === 'num_shop_list') {
            var vq = String(args.pq || '').replace(/\D/g, ''), vf = vs.items.filter(function (i) { return i.status === 'free' && (!args.ptier || i.tier === args.ptier) && (!vq || i.num.indexOf(vq) >= 0); })
              .sort(function (a, b) { return ((b.num === vq) - (a.num === vq)) || (vpos(a.tier) - vpos(b.tier)) || (a.num.length - b.num.length) || (a.num < b.num ? -1 : 1); });
            return VOK({ sale: vs.sale, contact: vs.sale && vs.contact ? (vd.people || []).filter(function (p) { return p.id === vs.contact; })[0] || null : null,
              tiers: vs.tiers.map(function (t) { return { id: t.id, title: t.title, price: t.price, cur: t.cur, left: vs.items.filter(function (i) { return i.tier === t.id && i.status === 'free'; }).length }; }),
              total: vf.length, items: vf.slice(args.poff || 0, (args.poff || 0) + 60).map(function (i) { var t = vtier(i.tier); return { num: i.num, tier: i.tier, price: t.price, cur: t.cur }; }),
              hold: vhold && vhold.kind !== 'biz' ? { num: vhold.num, price: vhold.price, cur: vhold.cur, until: vhold.until } : null, other: !!(vhold && vhold.kind === 'biz'), mail: vmail });
          }
          if (name === 'num_shop_cancel') { if (!vhold) { return VOK(false); } vhold.status = 'cancel'; var vc = vs.items.filter(function (i) { return i.num === vhold.num; })[0]; if (vc) { vc.status = 'free'; vc.holder = null; vc.until = null; } put(vd); return VOK(true); }
          if (!vs.sale) { return VNO('продажа ещё не открыта'); } if (!vmail) { return VNO('сначала подтвердите почту'); } if (vhold) { return VNO('у вас уже есть бронь'); }
          var vn = vs.items.filter(function (i) { return i.num === args.pnum; })[0]; if (!vn || vn.status !== 'free') { return VNO('номер уже занят'); }
          var vun = new Date(Date.now() + 86400000).toISOString(), vtt = vtier(vn.tier); vn.status = 'held'; vn.holder = vu.id; vn.until = vun;
          vs.orders.push({ id: uid(), num: vn.num, buyer: vu.id, price: vtt.price, cur: vtt.cur, status: 'wait', until: vun }); put(vd);
          return VOK({ num: vn.num, price: vtt.price, cur: vtt.cur, until: vun });
        }
        if (name === 'number_to_me' || name === 'number_off_me') {
          /* fake.no53 = файл 53 ещё не выполнен. Именной номер на личной странице: обычный ждёт в p.freeNum. */
          if (localStorage.getItem('fake.no53') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var gd = db(), gu = me(), GOK = function (v) { return Promise.resolve({ data: v, error: null }); }, GNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          gd.owned_numbers = gd.owned_numbers || []; var gp = (gd.people || []).filter(function (p) { return p.id === gu.id; })[0], gown = function (n) { return gd.owned_numbers.filter(function (o) { return o.num === n && o.owner === gu.id; })[0]; };
          if (Date.now() - Number(localStorage.getItem('fake.otpAt') || 0) >= 600000) { return GNO('нужен код с почты'); }
          if (name === 'number_to_me') {
            if (!gown(args.pnum)) { return GNO('номер не найден'); } if (!gp) { return GNO('сначала заполните свою страницу'); }
            if ((gd.shops || []).some(function (s) { return s.num === args.pnum; })) { return GNO('сначала снимите номер со страниц дела'); }
            if (gp.num && !gown(gp.num)) { gp.freeNum = gp.num; } gp.num = args.pnum; gp.numk = 'gold'; put(gd); return GOK(args.pnum);
          }
          if (!gp || !gp.num || !gown(gp.num)) { return GNO('на вашей странице нет именного номера'); }
          gp.num = gp.freeNum || '100001234567'; delete gp.freeNum; delete gp.numk; put(gd); return GOK(gp.num);
        }
        if (['my_numbers', 'number_claim', 'number_attach', 'number_detach'].indexOf(name) >= 0) {
          /* fake.no50 = файл 50 ещё не выполнен. Именные номера: owned_numbers = [{ num, owner, mail }]; код свежий 10 минут после входа по коду. */
          if (localStorage.getItem('fake.no50') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var wd = db(), wu = me(), WOK = function (v) { return Promise.resolve({ data: v, error: null }); }, WNO = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); };
          wd.owned_numbers = wd.owned_numbers || []; var wfresh = Date.now() - Number(localStorage.getItem('fake.otpAt') || 0) < 600000, wmail = (wu && wu.email) || '';
          var wshops = (wd.shops || []).filter(function (s) { return s.owner === wu.id; }), wown = function (n) { return wd.owned_numbers.filter(function (o) { return o.num === n; })[0]; };
          if (name === 'my_numbers') {
            var wp = (wd.people || []).filter(function (p) { return p.id === wu.id; })[0];
            var w53 = localStorage.getItem('fake.no53') !== '1', wres = { fresh: wfresh, mail: wmail || null, personal: wp && wp.num ? [wp.num, wp.numk || 'plain'] : null,
              shops: wshops.map(function (s) { return { id: s.id, name: s.name, num: s.num || null, kind: s.num ? (wown(s.num) ? 'gold' : 'biz') : null }; }),
              owned: wd.owned_numbers.filter(function (o) { return o.owner === wu.id || (!o.owner && wmail && o.mail === wmail); }).map(function (o) { return { num: o.num, waiting: !o.owner, me: !!(wp && wp.num === o.num), shops: wshops.filter(function (s) { return s.num === o.num; }).map(function (s) { return s.id; }) }; }) };
            if (w53) { wres.personal_free = (wp && wp.freeNum) || null; } return WOK(wres);
          }
          if (!wfresh) { return WNO('нужен код с почты'); }
          if (name === 'number_claim') { var wc = wown(args.pnum); if (!wc || wc.owner || !wmail || wc.mail !== wmail) { return WNO('номер не найден'); } wc.owner = wu.id; put(wd); return WOK(args.pnum); }
          var ws = wshops.filter(function (s) { return s.id === args.pshop; })[0]; if (!ws) { return WNO('страница не найдена'); }
          if (name === 'number_attach') {
            var wo = wown(args.pnum); if (!wo || wo.owner !== wu.id) { return WNO('номер не найден'); }
            if ((wd.people || []).some(function (p) { return p.num === args.pnum; })) { return WNO('сначала снимите номер с личной страницы'); }
            if (ws.num && wown(ws.num) && ws.num !== args.pnum) { return WNO('сначала снимите с этой страницы прежний именной номер'); }
            if (ws.num && !wown(ws.num)) { ws.freeNum = ws.num; } ws.num = args.pnum; put(wd); return WOK(args.pnum);
          }
          if (!ws.num || !wown(ws.num)) { return WNO('на этой странице нет именного номера'); }
          ws.num = ws.freeNum || null; delete ws.freeNum; put(wd); return WOK(ws.num || '');
        }
        if (['shop_numbers_of', 'shop_numbers_mine', 'shop_number_find'].indexOf(name) >= 0) {
          /* fake.no49 = файл 49 ещё не выполнен. Номер получает первая страница дела каждого человека. */
          if (localStorage.getItem('fake.no49') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } }); }
          var zd = db(), zu = me(), ZOK = function (v) { return Promise.resolve({ data: v, error: null }); }, zch = false, ZP = ['3916284', '6274051', '8140592', '2759310'];
          zd.shop_num_free = zd.shop_num_free || {};
          (zd.shops || []).forEach(function (s) { if (!s.num && !zd.shop_num_free[s.owner]) { var zo = (zd.people || []).filter(function (p) { return p.id === s.owner; })[0], zpre = zo && zo.num && zo.num.length === 12 ? zo.num.slice(0, 5) : '10111'; s.num = zpre + ZP[Object.keys(zd.shop_num_free).length % ZP.length]; zd.shop_num_free[s.owner] = s.num; zch = true; } });
          /* бесплатный номер закреплён за человеком: страницу с ним удалили — он переходит к самой старой странице без номера */
          Object.keys(zd.shop_num_free).forEach(function (o) { var fn = zd.shop_num_free[o], mine = (zd.shops || []).filter(function (s) { return s.owner === o; }); if (mine.length && !mine.some(function (s) { return s.num === fn || s.hadFree; })) { var nx = mine.filter(function (s) { return !s.num; }).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })[0]; if (nx) { nx.num = fn; zch = true; } } });
          if (zch) { put(zd); }
          if (name === 'shop_numbers_of') { var zo2 = {}; (zd.shops || []).forEach(function (s) { if (s.num && (args.pids || []).indexOf(s.id) >= 0) { zo2[s.id] = [s.num, s.num.length === 12 ? 'biz' : 'gold']; } }); return ZOK(zo2); }
          if (name === 'shop_numbers_mine') { return ZOK({ free_used: !!zd.shop_num_free[zu.id], shops: (zd.shops || []).filter(function (s) { return s.owner === zu.id; }).map(function (s) { return { id: s.id, num: s.num || null }; }) }); }
          var zw = String(args.pnum || '').replace(/\D/g, ''), zme = (zd.people || []).filter(function (p) { return p.id === zu.id; })[0];
          if (zw.length === 7) { zw = zme && zme.num && zme.num.length === 12 ? zme.num.slice(0, 5) + zw : ''; }
          return ZOK([5, 6, 8, 9, 12].indexOf(zw.length) < 0 ? [] : (zd.shops || []).filter(function (s) { return s.num === zw || s.freeNum === zw; }).map(function (s) { return { id: s.id, name: s.name, kind: s.kind, city: s.city, num: s.num }; }));
        }
        if (name === 'order_deliver') {
          if (localStorage.getItem('fake.no96') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.order_deliver' } }); }
          var self96 = this, a96 = args.a || {}, E96 = function (m) { return Promise.resolve({ data: null, error: { code: 'P0001', message: m } }); }, cur96 = ((db().shop_delivery || {})[args.pshop] || {}).cur || '';
          var sum96 = (args.pitems || []).reduce(function (s, x) { return s + (typeof x.price === 'number' && x.cur === cur96 ? x.price * (x.q || 1) : 0); }, 0);
          return self96.rpc('delivery_quote', { s: args.pshop, a: a96, t: sum96 }).then(function (r) {
            var q = r.data || {}; if (!q.zone) { return E96(q.why || 'Сюда эта страница не доставляет.'); }
            if (q.zone !== 'out' && (String(a96.street || '').trim().length < 2 || !String(a96.house || '').trim())) { return E96('Укажите улицу и дом: без них курьер вас не найдёт.'); }
            return self96.rpc('order_new', { pseller: null, pshop: args.pshop, pitems: args.pitems, pasks: args.pasks }).then(function (r2) {
              if (r2.error) { return r2; } var d = db(), o = (d.orders || []).filter(function (x) { return x.id === r2.data.id; })[0], ad = {}; ['country', 'city', 'street', 'house', 'flat', 'mark'].forEach(function (k) { var v = String(a96[k] || '').trim(); if (v) { ad[k] = v; } }); if (typeof a96.lat === 'number') { ad.lat = a96.lat; ad.lng = a96.lng; }
              if (o) { o.deliv = ad; o.deliv_price = q.price; o.deliv_zone = q.zone; put(d); } r2.data.deliv = { zone: q.zone, price: q.price, cur: q.cur, km: q.km }; return r2;
            });
          });
        }
        if (name === 'order_new') {
          /* fake.no45 = файл 45 ещё не выполнен */
          if (localStorage.getItem('fake.no45') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.order_new' } }); }
          var od = db(), ou = me(), ow = args.pseller; od.chats = od.chats || []; od.orders = od.orders || [];
          if (args.pshop) { var osh = (od.shops || []).filter(function (x) { return x.id === args.pshop; })[0]; if (!osh) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'страница продавца не найдена' } }); } ow = osh.owner; }
          if (!ow || ow === ou.id) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'это ваше объявление' } }); }
          var oman = (od.people || []).filter(function (x) { return x.id === ow; })[0]; if (!oman) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'человек не найден' } }); }
          if (!(od.people || []).some(function (x) { return x.id === ou.id; })) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'сначала заполните свою страницу' } }); }
          var oa = ou.id < ow ? ou.id : ow, ob = ou.id < ow ? ow : ou.id, opg = !!args.pshop && g84(), oc = od.chats.filter(function (x) { return opg ? (x.shop === args.pshop && x.client === ou.id) : (x.a === oa && x.b === ob && !x.shop); })[0];
          if (opg && (pgRight(od, args.pshop, ou.id, 'orders') || pgRight(od, args.pshop, ou.id, 'chat'))) { return Promise.resolve({ data: null, error: { code: 'P0001', message: 'это страница, где вы работаете' } }); }
          if (!oc && opg) { oc = { id: uid(), a: oa, b: ob, shop: args.pshop, client: ou.id, created_at: new Date().toISOString(), last_at: new Date().toISOString(), last_text: '', last_sender: null }; od.chats.push(oc); }
          if (!oc) { oc = { id: uid(), a: oa, b: ob, created_at: new Date().toISOString(), last_at: new Date().toISOString(), last_text: '', last_sender: null }; od.chats.push(oc); }
          var orow = { id: uid(), created_at: new Date().toISOString(), buyer: ou.id, seller: ow, shop: args.pshop || null, chat_id: oc.id, items: args.pitems, asks: args.pasks || [], status: 'new', reply: {} }; od.orders.push(orow); put(od);
          return Promise.resolve({ data: { id: orow.id, chat: oc.id, person: oman, page: opg ? { id: osh.id, name: osh.name, photo: '' } : null }, error: null });
        }
        if (name === 'my_shops') { if (localStorage.getItem('fake.noshops') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.my_shops' } }); } var sd = db(), su = me(); return Promise.resolve({ data: (sd.shops || []).filter(function (r) { return r.owner === su.id; }).map(function (r) { return r.id; }), error: null }); }
        if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
        var d = db(), u = me(); d.chats = d.chats || []; d.blocks = d.blocks || []; d.people = d.people || [];
        if (!d.people.some(function (p) { return p.id === args.other; })) { return Promise.resolve({ data: null, error: { message: 'человек не найден' } }); }
        if (d.blocks.some(function (b) { return b.blocker === args.other && b.blocked === u.id; })) { return Promise.resolve({ data: null, error: { message: 'этот человек ограничил переписку' } }); }
        var a = u.id < args.other ? u.id : args.other, b = u.id < args.other ? args.other : u.id;
        var c = d.chats.filter(function (x) { return x.a === a && x.b === b && !x.shop; })[0];
        if (!c) { c = { id: uid(), a: a, b: b, created_at: new Date().toISOString(), last_at: new Date().toISOString(), last_text: '', last_sender: null }; d.chats.push(c); put(d); }
        return Promise.resolve({ data: c.id, error: null });
      },
      storage: { from: function (bucket) { return {
        upload: function (path, blob) {
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          if (bucket === 'posts') { if (!/^[0-9a-f]{32}_\d{1,4}x\d{1,4}\.jpg$/.test(path)) { return Promise.resolve({ data: null, error: { message: 'row-level security' } }); } var pf = JSON.parse(localStorage.getItem('fake.files') || '{}'); pf[bucket + ':' + path] = [blob.size, blob.type]; localStorage.setItem('fake.files', JSON.stringify(pf)); return Promise.resolve({ data: { path: path }, error: null }); }
          if (bucket === 'clips' && localStorage.getItem('fake.no38') === '1') { return Promise.resolve({ data: null, error: { message: 'Bucket not found' } }); }
          if (bucket === 'chat-files') {
            if (localStorage.getItem('fake.nomedia') === '1') { return Promise.resolve({ data: null, error: { message: 'Bucket not found' } }); }
            var dd = db(), uu = me(), pp = path.split('/'), cc = (dd.chats || []).filter(function (c) { return c.id === pp[0] && (c.a === uu.id || c.b === uu.id); })[0];
            if (!cc || pp[1] !== uu.id) { return Promise.resolve({ data: null, error: { message: 'new row violates row-level security policy' } }); }
            var ff = JSON.parse(localStorage.getItem('fake.files') || '{}'); ff[bucket + ':' + path] = [blob.size, blob.type]; localStorage.setItem('fake.files', JSON.stringify(ff));
            return Promise.resolve({ data: { path: path }, error: null });
          }
          if (path.split('/')[0] !== me().id) { return Promise.resolve({ data: null, error: { message: 'row-level security' } }); }
          var f = JSON.parse(localStorage.getItem('fake.files') || '{}'); f[bucket + ':' + path] = [blob.size, blob.type]; localStorage.setItem('fake.files', JSON.stringify(f));
          return Promise.resolve({ data: { path: path }, error: null });
        },
        remove: function (paths) { var f = JSON.parse(localStorage.getItem('fake.files') || '{}'); paths.forEach(function (x) { delete f[bucket + ':' + x]; }); localStorage.setItem('fake.files', JSON.stringify(f)); return Promise.resolve({ data: [], error: null }); },
        getPublicUrl: function (path) { if (/\.(mp4|webm|mov)$/.test(path)) { return { data: { publicUrl: 'tests/server/clip.mp4#' + path } }; } return { data: { publicUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + path } }; },
        createSignedUrl: function (path) { var f = JSON.parse(localStorage.getItem('fake.files') || '{}'); if (!f[bucket + ':' + path]) { return Promise.resolve({ data: null, error: { message: 'Object not found' } }); } return Promise.resolve({ data: { signedUrl: /\.jpg$/.test(path) ? 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' : 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=' }, error: null }); },
        createSignedUrls: function (paths) { return Promise.resolve({ data: paths.map(function (x) { return { path: x, signedUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + x }; }), error: null }); }
      }; } },
      /* канал сигналов: через ретранслятор на localhost (адрес в fake.ws); без него — ошибка подключения */
      channel: function (name) {
        var hs = {}, ws = null, ch = {
          on: function (type, f, cb) { hs[f.event] = cb; return ch; },
          subscribe: function (cb) {
            var url = localStorage.getItem('fake.ws'); if (!url) { if (cb) { setTimeout(function () { cb('CHANNEL_ERROR'); }, 10); } return ch; }
            ws = new WebSocket(url); ws.onopen = function () { ws.send(JSON.stringify({ join: name })); if (cb) { cb('SUBSCRIBED'); } };
            ws.onmessage = function (e) { var m = JSON.parse(e.data); if (hs[m.event]) { hs[m.event]({ event: m.event, payload: m.payload }); } };
            ws.onerror = function () { if (cb) { cb('CHANNEL_ERROR'); } };
            return ch;
          },
          send: function (m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify({ room: name, event: m.event, payload: m.payload })); return Promise.resolve('ok'); } return Promise.resolve('error'); },
          _close: function () { if (ws) { try { ws.close(); } catch (e) { /* закрыт */ } } }
        };
        return ch;
      },
      /* серверные функции: notify — ключ и сигналы собеседнику */
      functions: { invoke: function (name, o) {
        var b = (o && o.body) || {}, d = db();
        if (localStorage.getItem('fake.nofn') === '1') { return Promise.resolve({ data: null, error: { message: 'Function not found' } }); }
        if (b.op === 'key') { return Promise.resolve({ data: { key: 'BEVeY3VYd8BL5cvWzKH3U28Pp1MBAIIFqViRwFfEz8dG_8zpnPvRZTRnbpNRqYuH0jtLAZ0D5-GY8-X3qvdNONg' }, error: null }); }
        if (b.op === 'test') {
          if (localStorage.getItem('fake.oldfn') === '1') { return Promise.resolve({ data: { error: 'нет такого чата' }, error: null }); }
          var code = +(localStorage.getItem('fake.pushcode') || 201), subs = +(localStorage.getItem('fake.pushsubs') || 1), res = [];
          for (var q = 0; q < subs; q += 1) { res.push({ host: 'fcm.googleapis.com', code: code }); }
          d.tests = d.tests || []; d.tests.push({ id: b.id, delay: b.delay || 0 }); put(d);
          return Promise.resolve({ data: b.delay ? { test: true, subs: subs, queued: b.delay } : { test: true, subs: subs, results: res }, error: null });
        }
        d.notifies = d.notifies || []; d.notifies.push({ from: me().id, chat: b.chat, room: b.room, ask: b.ask, accepted: b.accepted, person: b.person, kind: b.kind, video: !!b.video }); put(d);
        return Promise.resolve({ data: { sent: 1 }, error: null });
      } },
      removeChannel: function (ch) { if (ch && ch._close) { ch._close(); } return Promise.resolve('ok'); },
      auth: {
        getSession: function () { var u = me(); return Promise.resolve({ data: { session: u ? { user: u } : null }, error: null }); },
        getUser: function () { var u = me(); if (u && localStorage.getItem('fake.gone') === u.id) { return Promise.resolve({ data: { user: null }, error: { status: 403, code: 'user_not_found', message: 'User from sub claim in JWT does not exist' } }); } return Promise.resolve({ data: { user: u }, error: null }); },
        signInAnonymously: function () {
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: {}, error: { message: 'Failed to fetch' } }); }
          var u = { id: uid() }; localStorage.setItem(key, JSON.stringify(u)); return Promise.resolve({ data: { user: u }, error: null });
        },
        signInWithPassword: function (c) {
          var dd = db(), rowp = (dd.auth || []).filter(function (x) { return x.email === c.email && x.pw && x.pw === c.password; })[0];
          if (rowp) { var up = { id: rowp.id, is_anonymous: false, email: rowp.email, user_metadata: { has_pw: true } }; localStorage.setItem(key, JSON.stringify(up)); return Promise.resolve({ data: { user: up }, error: null }); }
          if (c.email !== 'op@test' || c.password !== 'pw') { return Promise.resolve({ data: {}, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } }); }
          var u = { id: 'op' }; localStorage.setItem(key, JSON.stringify(u)); return Promise.resolve({ data: { user: u }, error: null });
        },
        signOut: function () { localStorage.removeItem(key); return Promise.resolve({ error: null }); },
        /* вход по коду: код всегда 123456; fake.sms=off / fake.mail=off — сервис не подключён */
        updateUser: function (a) {
          if (a.password) {
            var d0 = db(), u0 = me(); d0.auth = d0.auth || []; var r0 = d0.auth.filter(function (x) { return x.id === u0.id; })[0];
            if (!r0 || !r0.email) { return Promise.resolve({ data: {}, error: { code: 'validation_failed', message: 'User has no email' } }); }
            if (localStorage.getItem('fake.reauth') === '1') { localStorage.removeItem('fake.reauth'); return Promise.resolve({ data: {}, error: { code: 'reauthentication_needed', message: 'Password update requires reauthentication' } }); }
            if (a.password.length < 6) { return Promise.resolve({ data: {}, error: { code: 'weak_password', message: 'Password should be at least 6 characters' } }); }
            if (r0.pw === a.password) { return Promise.resolve({ data: {}, error: { code: 'same_password', message: 'New password should be different from the old password.' } }); }
            r0.pw = a.password; put(d0); u0.user_metadata = { has_pw: true }; localStorage.setItem(key, JSON.stringify(u0));
            return Promise.resolve({ data: { user: u0 }, error: null });
          }
          var kind = a.phone ? 'phone' : 'email', v = a.phone || a.email, d = db(), u = me(); d.auth = d.auth || [];
          /* fake.gone = id записи, которую удалили на сервере */
          if (u && localStorage.getItem('fake.gone') === u.id) { return Promise.resolve({ data: {}, error: { status: 403, code: 'user_not_found', message: 'User from sub claim in JWT does not exist' } }); }
          if (localStorage.getItem(kind === 'phone' ? 'fake.sms' : 'fake.mail') === 'off') { return Promise.resolve({ data: {}, error: kind === 'phone' ? { code: 'sms_send_failed', message: 'Unsupported phone provider' } : { code: 'email_address_not_authorized', message: 'Email address not authorized' } }); }
          if (d.auth.some(function (x) { return x[kind] === v && x.id !== u.id; })) { return Promise.resolve({ data: {}, error: { code: kind + '_exists', message: 'A user with this ' + kind + ' has already been registered' } }); }
          localStorage.setItem('fake.pending', JSON.stringify({ kind: kind, v: v, mode: 'link' })); return Promise.resolve({ data: { user: u }, error: null });
        },
        signInWithOtp: function (a) {
          var kind = a.phone ? 'phone' : 'email', v = a.phone || a.email, d = db(); d.auth = d.auth || [];
          if (!d.auth.some(function (x) { return x[kind] === v; })) { return Promise.resolve({ data: {}, error: { code: 'otp_disabled', message: 'Signups not allowed for otp' } }); }
          localStorage.setItem('fake.pending', JSON.stringify({ kind: kind, v: v, mode: 'login' })); return Promise.resolve({ data: {}, error: null });
        },
        verifyOtp: function (a) {
          var pend = JSON.parse(localStorage.getItem('fake.pending') || 'null'), d = db(), u = me(); d.auth = d.auth || [];
          if (!pend || a.token !== '123456') { return Promise.resolve({ data: {}, error: { code: 'otp_expired', message: 'Token has expired or is invalid' } }); }
          if (pend.mode === 'link') { u[pend.kind] = pend.v; u.is_anonymous = false; var row = d.auth.filter(function (x) { return x.id === u.id; })[0]; if (!row) { row = { id: u.id }; d.auth.push(row); } row[pend.kind] = pend.v; }
          else { var hit = d.auth.filter(function (x) { return x[pend.kind] === pend.v; })[0]; u = { id: hit.id, is_anonymous: false }; u[pend.kind] = pend.v; if (hit.pw) { u.user_metadata = { has_pw: true }; } }
          localStorage.setItem(key, JSON.stringify(u)); put(d); localStorage.removeItem('fake.pending'); localStorage.setItem('fake.otpAt', String(Date.now()));
          return Promise.resolve({ data: { session: { user: u }, user: u }, error: null });
        },
        refreshSession: function () { var u = me(); return Promise.resolve({ data: { session: u ? { user: u } : null }, error: null }); }
      }
    };
  }
  window.supabase = { createClient: function (url, k, opts) { return client(opts); } };
})();
