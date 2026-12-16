/* Подмена библиотеки сервера для проверок: таблицы лежат в localStorage, общем для приложения и страницы оператора. */
(function () {
  function db() { return JSON.parse(localStorage.getItem('fake.db') || '{"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],"professions":[{"name":"Сантехник","price_kind":"fix"},{"name":"Юрист","price_kind":"talk"}]}'); }
  function put(d) { localStorage.setItem('fake.db', JSON.stringify(d)); }
  function uid() { return 'id-' + Math.random().toString(36).slice(2, 10); }
  function client(opts) {
    var key = opts.auth.storageKey;
    function me() { return JSON.parse(localStorage.getItem(key) || 'null'); }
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
      if (localStorage.getItem('fake.offline') === '1') { return { data: null, error: { message: 'Failed to fetch' } }; }
      var d = db(); d[this.t] = d[this.t] || []; var rows = d[this.t], u = me(), self = this, hit = function (r) { return self.f.every(function (f) { return f(r); }); };
      var op = u && u.id === 'op';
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
          if (localStorage.getItem('fake.noads') === '1' && 'sub' in this.p) { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'sub' column of 'posts' in the schema cache" } }; }
          if ((this.p.photo ? !/^[0-9a-f]{32}_\d{1,4}x\d{1,4}\.jpg$/.test(this.p.photo) : !this.p.sub) || !this.p.topic || ((this.p.person ? 1 : 0) + (this.p.shop ? 1 : 0)) !== 1) { return { data: null, error: { code: '23514', message: 'check constraint' } }; }
          if (this.p.person && this.p.person !== u.id) { return { data: null, error: { code: '42501', message: 'row-level security' } }; }
          if (this.p.shop && !(d.shops || []).some(function (x) { return x.id === self.p.shop && x.owner === u.id; })) { return { data: null, error: { code: '42501', message: 'row-level security' } }; }
          var post = Object.assign({ id: 'p' + Date.now() + Math.floor(Math.random() * 1000), author: u.id, created_at: new Date().toISOString(), hidden: false, person: null, shop: null }, this.p); rows.push(post); put(d); return { data: [{ id: post.id }], error: null };
        }
        if (this.op === 'delete') { rows = rows.filter(function (r) { return r.author === u.id; }); }
        if (this.op === 'select' && localStorage.getItem('fake.noads') === '1' && /\bfacts\b/.test(this.cols || '')) { return { data: null, error: { code: '42703', message: 'column posts.facts does not exist' } }; }
        if (this.op === 'select') { rows = rows.filter(function (r) { return !r.hidden || r.author === u.id; }); }
      }
      if (this.t === 'shops') {
        if (localStorage.getItem('fake.noaddr') === '1' && (/\blat\b/.test(this.cols || '') || (this.p && 'lat' in this.p))) { return { data: null, error: { code: '42703', message: 'column shops.lat does not exist' } }; }
        if (localStorage.getItem('fake.noshops') === '1') { return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.shops' in the schema cache" } }; }
        if (this.op === 'insert') { if (rows.filter(function (r) { return r.owner === u.id; }).length >= 3) { return { data: null, error: { code: 'P0001', message: 'shops_limit' } }; } var shop = Object.assign({ id: 's' + Date.now() + Math.floor(Math.random() * 1000), owner: u.id, created_at: new Date().toISOString() }, this.p); rows.push(shop); put(d); return { data: [{ id: shop.id }], error: null }; }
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
          var chat = (d.chats || []).filter(function (c) { return c.id === self.p.chat_id && (c.a === u.id || c.b === u.id); })[0];
          var other = chat && (chat.a === u.id ? chat.b : chat.a);
          if (!chat || (d.blocks || []).some(function (b) { return b.blocker === other && b.blocked === u.id; })) { return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } }; }
          var seq = Number(localStorage.getItem('fake.seq') || '0') + 1; localStorage.setItem('fake.seq', String(seq));
          var msg = { id: seq, chat_id: chat.id, sender: u.id, created_at: new Date().toISOString(), text: this.p.text, read_at: null, kind: this.p.kind || 'text', file: this.p.file || null, dur: this.p.dur || null };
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
      if (this.t === 'chats') { rows = rows.filter(function (c) { return c.a === u.id || c.b === u.id; }); }
      if (this.t === 'blocks') { rows = rows.filter(function (b) { return b.blocker === u.id; }); }
      if (this.t === 'messages') { var mine = (d.chats || []).filter(function (c) { return c.a === u.id || c.b === u.id; }).map(function (c) { return c.id; }); rows = rows.filter(function (m) { return mine.indexOf(m.chat_id) >= 0; }); }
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
        if (name === 'my_posts') { if (localStorage.getItem('fake.noposts') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'no function' } }); } var pd = db(), pu = me(); return Promise.resolve({ data: (pd.posts || []).filter(function (r) { return r.author === pu.id; }).map(function (r) { return r.id; }), error: null }); }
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
        if (name === 'my_shops') { if (localStorage.getItem('fake.noshops') === '1') { return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.my_shops' } }); } var sd = db(), su = me(); return Promise.resolve({ data: (sd.shops || []).filter(function (r) { return r.owner === su.id; }).map(function (r) { return r.id; }), error: null }); }
        if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
        var d = db(), u = me(); d.chats = d.chats || []; d.blocks = d.blocks || []; d.people = d.people || [];
        if (!d.people.some(function (p) { return p.id === args.other; })) { return Promise.resolve({ data: null, error: { message: 'человек не найден' } }); }
        if (d.blocks.some(function (b) { return b.blocker === args.other && b.blocked === u.id; })) { return Promise.resolve({ data: null, error: { message: 'этот человек ограничил переписку' } }); }
        var a = u.id < args.other ? u.id : args.other, b = u.id < args.other ? args.other : u.id;
        var c = d.chats.filter(function (x) { return x.a === a && x.b === b; })[0];
        if (!c) { c = { id: uid(), a: a, b: b, created_at: new Date().toISOString(), last_at: new Date().toISOString(), last_text: '', last_sender: null }; d.chats.push(c); put(d); }
        return Promise.resolve({ data: c.id, error: null });
      },
      storage: { from: function (bucket) { return {
        upload: function (path, blob) {
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          if (bucket === 'posts') { if (!/^[0-9a-f]{32}_\d{1,4}x\d{1,4}\.jpg$/.test(path)) { return Promise.resolve({ data: null, error: { message: 'row-level security' } }); } var pf = JSON.parse(localStorage.getItem('fake.files') || '{}'); pf[bucket + ':' + path] = [blob.size, blob.type]; localStorage.setItem('fake.files', JSON.stringify(pf)); return Promise.resolve({ data: { path: path }, error: null }); }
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
        getPublicUrl: function (path) { return { data: { publicUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + path } }; },
        createSignedUrl: function (path) { var f = JSON.parse(localStorage.getItem('fake.files') || '{}'); if (!f[bucket + ':' + path]) { return Promise.resolve({ data: null, error: { message: 'Object not found' } }); } return Promise.resolve({ data: { signedUrl: /\.jpg$/.test(path) ? 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' : 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=' }, error: null }); },
        createSignedUrls: function (paths) { return Promise.resolve({ data: paths.map(function (x) { return { path: x, signedUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + x }; }), error: null }); }
      }; } },
      auth: {
        getSession: function () { var u = me(); return Promise.resolve({ data: { session: u ? { user: u } : null }, error: null }); },
        signInAnonymously: function () {
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: {}, error: { message: 'Failed to fetch' } }); }
          var u = { id: uid() }; localStorage.setItem(key, JSON.stringify(u)); return Promise.resolve({ data: { user: u }, error: null });
        },
        signInWithPassword: function (c) {
          if (c.email !== 'op@test' || c.password !== 'pw') { return Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }); }
          var u = { id: 'op' }; localStorage.setItem(key, JSON.stringify(u)); return Promise.resolve({ data: { user: u }, error: null });
        },
        signOut: function () { localStorage.removeItem(key); return Promise.resolve({ error: null }); }
      }
    };
  }
  window.supabase = { createClient: function (url, k, opts) { return client(opts); } };
})();
