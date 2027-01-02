/* Память приложения: картинки разделов заранее скачиваются на устройство, чтобы разделы открывались сразу и без трафика.
   Сама, в фоне — только по Wi-Fi или кабелю и без «экономии трафика». По мобильной сети — только по кнопке в настройках.
   Складывает в то же хранилище, откуда фоновый помощник (sw.js) отдаёт файлы: SHELL = 'sam-shell-v1'. */
(function () {
  'use strict';
  var SHELL = 'sam-shell-v1', L = window.APP_PRELIST, box = null, st = { have: 0, all: L ? L.n : 0, run: false, stop: false, fail: 0, err: '' }, subs = [];
  function el(t, c, x) { var n = document.createElement(t); if (c) { n.className = c; } if (x !== undefined) { n.textContent = x; } return n; }
  function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null) { window.localStorage.removeItem(k); } else { window.localStorage.setItem(k, v); } } catch (e) { /* закрыто */ } }
  function ok() { return !!(L && window.caches && window.fetch); }
  function urls() { var o = []; L.groups.forEach(function (g) { g[1].forEach(function (n) { o.push('img/' + g[0] + '/' + n + '.webp'); }); }); return o; }
  function mb(b) { return (Math.round(b / 104857.6) / 10).toString().replace('.', ',') + ' МБ'; }
  function tell() { subs.forEach(function (f) { try { f(st); } catch (e) { /* слушатель закрыт */ } }); }
  /* можно ли качать без спроса: не мобильная сеть и не «экономия трафика» */
  function free() { var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection; if (!c) { return true; } if (c.saveData) { return false; } if (c.type) { return c.type === 'wifi' || c.type === 'ethernet'; } return !/2g|3g/.test(c.effectiveType || ''); }
  function count() { if (!ok()) { return Promise.resolve(0); } return window.caches.open(SHELL).then(function (c) { return c.keys(); }).then(function (keys) { var have = {}; keys.forEach(function (k) { have[new URL(k.url).pathname] = 1; }); var n = 0; urls().forEach(function (u) { if (have[new URL(u, document.baseURI).pathname]) { n += 1; } }); st.have = n; return n; }).catch(function () { return 0; }); }
  function start(force) {
    if (!ok() || st.run) { return Promise.resolve(st); } if (!force && !free()) { return Promise.resolve(st); } if (navigator.onLine === false) { st.err = 'Нет связи.'; tell(); return Promise.resolve(st); }
    st.run = true; st.stop = false; st.fail = 0; st.err = ''; tell();
    return window.caches.open(SHELL).then(function (cache) {
      return cache.keys().then(function (keys) {
        var have = {}; keys.forEach(function (k) { have[new URL(k.url).pathname] = 1; }); var list = urls().filter(function (u) { return !have[new URL(u, document.baseURI).pathname]; }); st.have = st.all - list.length; tell();
        var i = 0, last = 0;
        function one() {
          if (st.stop || i >= list.length || (!force && !free()) || navigator.onLine === false) { return Promise.resolve(); } var u = list[i]; i += 1;
          return window.fetch(u, { cache: 'force-cache' }).then(function (r) { if (r && r.ok && r.type === 'basic') { return cache.put(u, r).then(function () { st.have += 1; }); } st.fail += 1; return null; }).catch(function () { st.fail += 1; }).then(function () { var t = Date.now(); if (t - last > 400) { last = t; tell(); } if (st.fail > 12) { st.stop = true; st.err = 'Связь прерывается. Остальное докачается позже.'; return null; } return one(); });
        }
        return Promise.all([one(), one(), one()]);   // три потока: быстро, но лента и чаты не страдают
      });
    }).catch(function () { st.err = 'Памяти устройства не хватает или она закрыта.'; }).then(function () {
      st.run = false; if (st.have >= st.all) { set('mem.done', String(st.all)); if (navigator.storage && navigator.storage.persist) { navigator.storage.persist().catch(function () { /* устройство решает само */ }); } } tell(); return st;
    });
  }
  function clear() { st.stop = true; if (!window.caches) { return Promise.resolve(); } return window.caches.delete(SHELL).then(function () { set('mem.done', null); set('mem.off', '1'); st.have = 0; st.run = false; tell(); }); }
  function usage() { return navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().then(function (e) { return e && e.usage ? e.usage : 0; }).catch(function () { return 0; }) : Promise.resolve(0); }
  function line(s) { if (!ok()) { return 'На этом устройстве недоступна'; } if (s.run) { return 'Скачиваю: ' + s.have + ' из ' + s.all; } if (s.have >= s.all) { return 'Все картинки разделов на устройстве · ' + mb(L.bytes); } return s.have ? 'Сохранено ' + s.have + ' из ' + s.all + ' картинок' : 'Картинки разделов ещё не скачаны · ' + mb(L.bytes); }
  /* ---------- окно «Память приложения» ---------- */
  function close() { if (box) { box.hidden = true; document.removeEventListener('keydown', key, true); } }
  function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }
  function open() {
    if (!box) { box = el('div', 'hlo mem'); box.id = 'memBox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'memH'); box.addEventListener('click', function (e) { if (e.target === box) { close(); } }); document.body.appendChild(box); }
    box.textContent = ''; var w = el('div', 'hlo-box mem-box'), x = el('button', 'hlo-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', close); w.appendChild(x);
    var h = el('h2', '', 'Память приложения'); h.id = 'memH'; w.appendChild(h);
    w.appendChild(el('p', 'hlo-sub', 'Картинки разделов хранятся на этом устройстве. Разделы открываются сразу и не тратят интернет. Скачать нужно один раз.'));
    var s1 = el('p', 'mem-st'); s1.id = 'memSt'; w.appendChild(s1); var bar = el('i', 'mem-bar'), fill = el('i'); bar.appendChild(fill); w.appendChild(bar); var s2 = el('p', 'mem-note'); s2.id = 'memNote'; w.appendChild(s2);
    var bs = el('div', 'mem-btns'), go = el('button', 'pf-main', ''); go.type = 'button'; go.id = 'memGo'; var del = el('button', 'pf-ghost', 'Очистить память'); del.type = 'button'; del.id = 'memClear'; bs.appendChild(go); bs.appendChild(del); w.appendChild(bs);
    w.appendChild(el('small', 'mem-fine', 'Сама программа скачивает картинки только по Wi-Fi. По мобильной сети — только когда вы нажмёте кнопку. Фото из объявлений сюда не входят: их хранит само устройство, пока хватает места.'));
    var draw = function (s) {
      s1.textContent = line(s); fill.style.width = (s.all ? Math.round(s.have / s.all * 100) : 0) + '%'; var full = s.have >= s.all;
      go.hidden = full && !s.run; go.textContent = s.run ? 'Остановить' : (s.have ? 'Докачать остальное' : 'Скачать сейчас · ' + mb(L.bytes)); go.disabled = !ok();
      del.hidden = !s.have || s.run; if (!del.getAttribute('data-sure')) { del.textContent = 'Очистить память'; }
      s2.textContent = s.err || (full ? 'Готово. Новые картинки будут докачиваться сами.' : (free() ? '' : 'Сейчас мобильная сеть или включена экономия трафика: сама программа не качает.'));
    };
    go.addEventListener('click', function () { if (st.run) { st.stop = true; return; } set('mem.off', null); start(true); });
    del.addEventListener('click', function () { if (!del.getAttribute('data-sure')) { del.setAttribute('data-sure', '1'); del.textContent = 'Точно очистить? Картинки скачаются заново'; return; } del.removeAttribute('data-sure'); clear().then(function () { usage().then(function () { draw(st); }); }); });
    subs = subs.filter(function (f) { return !f.mem; }); draw.mem = true; subs.push(draw);
    box.appendChild(w); box.hidden = false; document.addEventListener('keydown', key, true); count().then(function () { draw(st); });
  }
  /* сама: через 25 секунд после запуска, когда человек уже вошёл. Если память очистили руками — не навязываемся */
  window.addEventListener('load', function () {
    if (!ok() || /^(localhost|127\.)/.test(window.location.hostname) && !get('mem.test')) { return; }
    window.setTimeout(function () { if (get('mem.off') === '1' || get('mem.done') === String(st.all)) { return; } var M = window.APP_ME; if (M && M.ready && !M.ready()) { return; } start(false); }, 25000);
  });
  window.APP_MEM = { open: open, close: close, start: start, clear: clear, count: count, line: function () { return line(st); }, on: function (f) { subs.push(f); }, state: function () { return st; }, free: free, ok: ok };
}());
