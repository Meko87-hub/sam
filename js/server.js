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
  function fail(error) { var e = new Error(error && error.message ? error.message : String(error)); e.code = error && error.code; throw e; }
  /* Вход: если устройство уже знакомо серверу, берём прежнюю учётную запись; иначе заводим новую без регистрации. */
  function ready() {
    if (!make()) { return Promise.reject(new Error('Сервер не настроен')); }
    if (!userPromise) {
      userPromise = client.auth.getSession().then(function (r) {
        if (r.error) { fail(r.error); }
        if (r.data && r.data.session) { return r.data.session.user; }
        return client.auth.signInAnonymously().then(function (s) { if (s.error) { fail(s.error); } return s.data.user; });
      }).catch(function (e) { userPromise = null; throw e; });
    }
    return userPromise;
  }
  function rows(q) { return q.then(function (r) { if (r.error) { fail(r.error); } return r.data || []; }); }
  function one(q) { return rows(q).then(function (list) { return list[0] || null; }); }

  window.APP_SERVER = {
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
