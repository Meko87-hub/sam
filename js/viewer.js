/* Просмотр фото и видео на весь экран: объявления и публикации.
   Листать — вбок; увеличить — двумя пальцами или двойным касанием; закрыть — потянуть вниз, крестик или «назад».
   Одно касание прячет и возвращает подписи, чтобы ничего не закрывало фото. */
(function () {
  'use strict';
  var box = null, track = null, items = [], at = 0, onClose = null, z = null;
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text != null) { n.textContent = text; } return n; }
  function build() {
    box = el('section', 'fv'); box.id = 'fullView'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Просмотр на весь экран');
    track = el('div', 'fv-track'); track.id = 'fvTrack'; box.appendChild(track);
    var top = el('div', 'fv-top'), cnt = el('span', 'fv-count'); cnt.id = 'fvCount';
    var x = el('button', 'fv-x'); x.type = 'button'; x.id = 'fvClose'; x.setAttribute('aria-label', 'Закрыть');
    x.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    top.appendChild(cnt); top.appendChild(x); box.appendChild(top);
    var dots = el('div', 'fv-dots'); dots.id = 'fvDots'; box.appendChild(dots);
    var hint = el('div', 'fv-hint'); hint.id = 'fvHint'; hint.hidden = true; box.appendChild(hint);
    document.body.appendChild(box);
    x.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    track.addEventListener('scroll', function () { var k = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (k !== at && k >= 0 && k < items.length) { go(k); } }, { passive: true });
    document.addEventListener('keydown', function (e) {
      if (!box || box.hidden) { return; }
      if (e.key === 'Escape') { close(); } else if (e.key === 'ArrowRight') { jump(at + 1); } else if (e.key === 'ArrowLeft') { jump(at - 1); }
    });
    gestures();
  }
  function paint() {
    document.getElementById('fvCount').textContent = items.length > 1 ? (at + 1) + ' из ' + items.length : '';
    Array.prototype.forEach.call(document.getElementById('fvDots').children, function (d, i) { d.classList.toggle('on', i === at); });
  }
  function slideAt(i) { return track.children[i] || null; }
  function go(k) {
    var old = slideAt(at); if (old) { var ov = old.querySelector('video'); if (ov) { ov.pause(); } reset(old); }
    at = k; paint();
    var v = slideAt(at) && slideAt(at).querySelector('video'); if (v) { v.play().catch(function () { /* начнёт по нажатию */ }); }
  }
  function jump(k) { if (k < 0 || k >= items.length) { return; } track.scrollTo({ left: k * track.clientWidth, behavior: 'smooth' }); }
  /* ---------- увеличение ---------- */
  function reset(sl) { var im = sl && sl.querySelector('img'); if (im) { im.style.transform = ''; im.classList.remove('zoomed'); } if (z && z.sl === sl) { z = null; } track.classList.remove('lock'); }
  function apply() { if (!z) { return; } z.im.style.transform = 'translate(' + z.x + 'px,' + z.y + 'px) scale(' + z.s + ')'; z.im.classList.toggle('zoomed', z.s > 1.01); track.classList.toggle('lock', z.s > 1.01); }
  function clamp() {
    if (!z) { return; } var w = z.sl.clientWidth, h = z.sl.clientHeight, mx = Math.max(0, (w * z.s - w) / 2), my = Math.max(0, (h * z.s - h) / 2);
    z.x = Math.max(-mx, Math.min(mx, z.x)); z.y = Math.max(-my, Math.min(my, z.y));
  }
  function zoomOf(sl) { var im = sl.querySelector('img'); if (!im) { return null; } if (!z || z.sl !== sl) { z = { sl: sl, im: im, s: 1, x: 0, y: 0 }; } return z; }
  function gestures() {
    var pts = {}, start = null, lastTap = 0, tapTimer = 0, drag = null;
    function count() { return Object.keys(pts).length; }
    function dist() { var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    track.addEventListener('pointerdown', function (e) {
      if (e.target.closest('video')) { return; }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var sl = slideAt(at); if (!sl) { return; }
      if (count() === 2) { var zz = zoomOf(sl); if (zz) { start = { d: dist(), s: zz.s }; drag = null; } }
      else if (count() === 1) { drag = { x: e.clientX, y: e.clientY, zx: z && z.sl === sl ? z.x : 0, zy: z && z.sl === sl ? z.y : 0, moved: false, down: 0, t: Date.now() }; }
    });
    track.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) { return; } pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var sl = slideAt(at); if (!sl) { return; }
      if (count() === 2 && start) { var zz = zoomOf(sl); zz.s = Math.max(1, Math.min(5, start.s * dist() / Math.max(1, start.d))); clamp(); apply(); return; }
      if (count() !== 1 || !drag) { return; }
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 8) { drag.moved = true; }
      if (z && z.sl === sl && z.s > 1.01) { z.x = drag.zx + dx; z.y = drag.zy + dy; clamp(); apply(); return; }
      /* не увеличено: тянем вниз — закрываем */
      if (dy > 12 && dy > Math.abs(dx) * 1.3) { drag.down = dy; box.classList.add('pull'); track.style.transform = 'translateY(' + dy + 'px) scale(' + Math.max(0.82, 1 - dy / 1400) + ')'; box.style.background = 'rgba(0,0,0,' + Math.max(0.25, 1 - dy / 420) + ')'; }
    });
    function up(e) {
      if (!pts[e.pointerId]) { return; } delete pts[e.pointerId];
      if (count() < 2) { start = null; }
      if (count() > 0) { return; }
      if (z && z.s <= 1.01) { reset(z.sl); }
      var d = drag; drag = null; if (!d) { return; }
      if (d.down) {
        box.classList.remove('pull');
        if (d.down > 110) { close(); return; }
        track.style.transform = ''; box.style.background = ''; return;
      }
      if (d.moved || Date.now() - d.t > 450) { return; }
      var now = Date.now(), sl = slideAt(at);
      if (now - lastTap < 300) {   // двойное касание: увеличить в этой точке или вернуть
        window.clearTimeout(tapTimer); lastTap = 0; var zz = sl && zoomOf(sl); if (!zz) { return; }
        if (zz.s > 1.01) { reset(sl); return; }
        var r = sl.getBoundingClientRect(); zz.s = 2.5; zz.x = (r.left + r.width / 2 - e.clientX) * 1.5; zz.y = (r.top + r.height / 2 - e.clientY) * 1.5; clamp(); zz.im.classList.add('smooth'); apply(); window.setTimeout(function () { zz.im.classList.remove('smooth'); }, 260);
        return;
      }
      lastTap = now; tapTimer = window.setTimeout(function () { if (box && !box.hidden) { box.classList.toggle('bare'); } }, 310);
    }
    track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
    track.addEventListener('wheel', function (e) { if (!e.ctrlKey) { return; } e.preventDefault(); var sl = slideAt(at), zz = sl && zoomOf(sl); if (!zz) { return; } zz.s = Math.max(1, Math.min(5, zz.s * (e.deltaY < 0 ? 1.15 : 0.87))); clamp(); apply(); if (zz.s <= 1.01) { reset(sl); } }, { passive: false });
  }
  /* list: [{ url, video }] — url картинки (или обложки ролика), video — адрес ролика; index — с чего начать */
  function open(list, index, opt) {
    list = (list || []).filter(function (x) { return x && (x.url || x.video); }); if (!list.length) { return; }
    if (!box) { build(); }
    items = list; at = Math.max(0, Math.min(items.length - 1, index || 0)); onClose = (opt && opt.onClose) || null; z = null;
    track.textContent = ''; track.style.transform = ''; box.style.background = ''; box.classList.remove('bare', 'pull'); track.classList.remove('lock');
    var dots = document.getElementById('fvDots'); dots.textContent = ''; dots.hidden = items.length < 2 || items.length > 12;
    items.forEach(function (it) {
      var sl = el('div', 'fv-slide');
      if (it.video) { var v = el('video'); v.src = it.video; v.controls = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.loop = true; v.preload = 'metadata'; if (it.url) { v.poster = it.url; } sl.appendChild(v); }
      else { var im = el('img'); im.alt = ''; im.decoding = 'async'; im.draggable = false; im.src = it.url; sl.appendChild(im); }
      track.appendChild(sl); dots.appendChild(el('i'));
    });
    box.hidden = false; document.documentElement.classList.add('fv-on');
    track.scrollLeft = at * track.clientWidth; paint();
    var v0 = slideAt(at).querySelector('video'); if (v0) { v0.play().catch(function () { /* начнёт по нажатию */ }); }
    /* подсказка про жесты — первые три раза */
    var seen = 0; try { seen = Number(window.localStorage.getItem('fv.hint') || 0); } catch (e) { seen = 3; }
    var hint = document.getElementById('fvHint');
    if (seen < 3) {
      hint.textContent = (items.length > 1 ? 'Листайте вбок · ' : '') + (v0 && items.length === 1 ? '' : 'Двойное касание — увеличить · ') + 'Потяните вниз — закрыть';
      hint.hidden = false; try { window.localStorage.setItem('fv.hint', String(seen + 1)); } catch (e2) { /* хранилище закрыто */ }
      window.setTimeout(function () { hint.hidden = true; }, 3200);
    } else { hint.hidden = true; }
  }
  function close() {
    if (!box || box.hidden) { return; }
    Array.prototype.forEach.call(track.querySelectorAll('video'), function (v) { v.pause(); v.removeAttribute('src'); v.load(); });
    box.hidden = true; track.textContent = ''; track.style.transform = ''; box.style.background = ''; document.documentElement.classList.remove('fv-on');
    var f = onClose, k = at; onClose = null; items = []; z = null; if (f) { f(k); }
  }
  window.APP_VIEW = { open: open, close: close, back: function () { if (!box || box.hidden) { return false; } close(); return true; }, shown: function () { return !!box && !box.hidden; } };
}());
