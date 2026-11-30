/* Подмена библиотеки сервера для проверок: таблицы лежат в localStorage, общем для приложения и страницы оператора. */
(function () {
  function db() { return JSON.parse(localStorage.getItem('fake.db') || '{"requests":[],"offers":[],"profiles":[{"id":"op","role":"operator"}],"professions":[{"name":"Сантехник","price_kind":"fix"},{"name":"Юрист","price_kind":"talk"}]}'); }
  function put(d) { localStorage.setItem('fake.db', JSON.stringify(d)); }
  function uid() { return 'id-' + Math.random().toString(36).slice(2, 10); }
  function client(opts) {
    var key = opts.auth.storageKey;
    function me() { return JSON.parse(localStorage.getItem(key) || 'null'); }
    function Q(t) { this.t = t; this.f = []; this.op = 'select'; }
    Q.prototype.select = function () { return this; };
    Q.prototype.insert = function (o) { this.op = 'insert'; this.p = o; return this; };
    Q.prototype.update = function (o) { this.op = 'update'; this.p = o; return this; };
    Q.prototype.delete = function () { this.op = 'delete'; return this; };
    Q.prototype.eq = function (k, v) { this.f.push(function (r) { return r[k] === v; }); return this; };
    Q.prototype.in = function (k, a) { this.f.push(function (r) { return a.indexOf(r[k]) >= 0; }); return this; };
    Q.prototype.order = function (k, o) { this.ord = [k, o && o.ascending === false ? -1 : 1]; return this; };
    Q.prototype.limit = function () { return this; };
    Q.prototype.run = function () {
      if (localStorage.getItem('fake.offline') === '1') { return { data: null, error: { message: 'Failed to fetch' } }; }
      var d = db(); d[this.t] = d[this.t] || []; var rows = d[this.t], u = me(), self = this, hit = function (r) { return self.f.every(function (f) { return f(r); }); };
      var op = u && u.id === 'op';
      if (this.op === 'insert') {
        if (this.t === 'offers' && !op) { return { data: null, error: { code: '42501', message: 'row-level security' } }; }
        var row = Object.assign({ id: uid(), created_at: new Date().toISOString() }, this.t === 'requests' ? { user_id: u.id, status: 'new', chosen_offer: null, stars: null, tags: [], phone: null, photos: [] } : { jobs: 0, warranty_days: 0 }, this.p);
        rows.push(row); put(d); return { data: [row], error: null };
      }
      if (this.t === 'requests' && !op) { rows = rows.filter(function (r) { return r.user_id === u.id; }); }
      if (this.op === 'update') {
        if ('phone' in this.p && localStorage.getItem('fake.nophone') === '1') { return { data: null, error: { code: 'PGRST204', message: "Could not find the 'phone' column" } }; }
        var out = rows.filter(hit); out.forEach(function (r) { Object.assign(r, self.p); }); put(d); return { data: out, error: null };
      }
      if (this.op === 'delete') { var gone = rows.filter(hit); d[this.t] = d[this.t].filter(function (r) { return gone.indexOf(r) < 0; }); if (this.t === 'requests') { d.offers = d.offers.filter(function (o) { return !gone.some(function (g) { return g.id === o.request_id; }); }); } put(d); return { data: gone, error: null }; }
      var res = rows.filter(hit);
      if (this.ord) { var k = this.ord[0], s = this.ord[1]; res.sort(function (a, b) { return a[k] < b[k] ? -s : (a[k] > b[k] ? s : 0); }); }
      return { data: res, error: null };
    };
    Q.prototype.then = function (a, b) { var self = this; return new Promise(function (ok) { setTimeout(function () { ok(self.run()); }, 20); }).then(a, b); };
    return {
      from: function (t) { return new Q(t); },
      storage: { from: function (bucket) { return {
        upload: function (path, blob) {
          if (localStorage.getItem('fake.offline') === '1') { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); }
          if (path.split('/')[0] !== me().id) { return Promise.resolve({ data: null, error: { message: 'row-level security' } }); }
          var f = JSON.parse(localStorage.getItem('fake.files') || '{}'); f[bucket + ':' + path] = [blob.size, blob.type]; localStorage.setItem('fake.files', JSON.stringify(f));
          return Promise.resolve({ data: { path: path }, error: null });
        },
        remove: function (paths) { var f = JSON.parse(localStorage.getItem('fake.files') || '{}'); paths.forEach(function (x) { delete f[bucket + ':' + x]; }); localStorage.setItem('fake.files', JSON.stringify(f)); return Promise.resolve({ data: [], error: null }); },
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
