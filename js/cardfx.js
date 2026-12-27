/* Живые открытки: лёгкий слой движения поверх рисунка — конфетти, снег, лепестки, мерцающие звёзды.
   Это не ГИФ и не видео: частицы рисует само приложение, поэтому эффект ничего не весит и ложится на любую картинку.
   Бережём батарею: движется только то, что видно на экране; при свёрнутом приложении всё стоит; ~30 кадров в секунду.
   Если в телефоне выключены анимации («уменьшить движение»), слой не создаётся вовсе. */
(function () {
  'use strict';
  var KIND = { bday: 'confetti', ny: 'snow', xmas: 'snowstar', easter: 'blossom', mar8: 'petals', nowruz: 'blossom', kurban: 'stars', oraza: 'stars' };
  var COUNT = { confetti: 26, snow: 30, snowstar: 22, petals: 14, blossom: 14, stars: 16 };
  var CONF = ['#FBBF24', '#F472B6', '#38BDF8', '#A78BFA', '#34D399', '#FB7185', '#FDE68A'];
  var PET = { petals: ['#F9A8D4', '#F472B6', '#FBCFE8', '#FDA4AF'], blossom: ['#FFFFFF', '#FCE7F3', '#FBCFE8', '#FEF3C7'] };
  var items = [], raf = 0, last = 0, io = null;
  var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* одна частица; x, y — доли ширины и высоты (0…1), чтобы открытка любого размера выглядела одинаково */
  function born(kind, first) {
    var p = { x: Math.random(), y: first ? Math.random() : -0.06, ph: rnd(0, 6.28), life: 0 };
    if (kind === 'confetti') { p.vy = rnd(0.10, 0.22); p.sw = rnd(0.01, 0.035); p.s = rnd(0.012, 0.022); p.r = rnd(0, 6.28); p.vr = rnd(-4, 4); p.c = pick(CONF); p.t = Math.random() < 0.25 ? 'dot' : 'rect'; }
    else if (kind === 'snow' || kind === 'snowstar') { p.vy = rnd(0.05, 0.13); p.sw = rnd(0.008, 0.03); p.s = rnd(0.004, 0.011); p.a = rnd(0.55, 0.95); p.t = 'snow'; }
    else if (kind === 'petals' || kind === 'blossom') { p.vy = rnd(0.06, 0.12); p.vx = rnd(0.01, 0.05); p.sw = rnd(0.015, 0.04); p.s = rnd(0.014, 0.024); p.r = rnd(0, 6.28); p.vr = rnd(-1.6, 1.6); p.c = pick(PET[kind]); p.t = 'petal'; }
    if (kind === 'stars' || (kind === 'snowstar' && Math.random() < 0.3)) { p.t = 'star'; p.x = rnd(0.04, 0.96); p.y = rnd(0.04, kind === 'stars' ? 0.7 : 0.45); p.s = rnd(0.012, 0.028); p.len = rnd(1.6, 3.4); p.life = first ? rnd(0, p.len) : 0; p.c = kind === 'stars' ? pick(['#FDE68A', '#FBBF24', '#FFFFFF']) : '#FFFFFF'; }
    return p;
  }
  function step(it, dt) {
    var c = it.cv, w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) { return; }
    var k = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w * k), H = Math.round(h * k);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    var g = it.g; g.clearRect(0, 0, W, H);
    for (var i = 0; i < it.ps.length; i += 1) {
      var p = it.ps[i]; p.ph += dt * 1.6; p.life += dt;
      if (p.t === 'star') {
        var q = p.life / p.len; if (q >= 1) { it.ps[i] = born(it.kind, false); if (it.ps[i].t !== 'star') { it.ps[i].y = -0.06; } continue; }
        var a = Math.sin(q * Math.PI), r = p.s * W * (0.55 + 0.45 * a);
        g.globalAlpha = a * 0.95; g.fillStyle = p.c; g.beginPath();
        g.moveTo(p.x * W, p.y * H - r); g.quadraticCurveTo(p.x * W, p.y * H, p.x * W + r, p.y * H); g.quadraticCurveTo(p.x * W, p.y * H, p.x * W, p.y * H + r);
        g.quadraticCurveTo(p.x * W, p.y * H, p.x * W - r, p.y * H); g.quadraticCurveTo(p.x * W, p.y * H, p.x * W, p.y * H - r); g.fill();
        continue;
      }
      p.y += p.vy * dt; p.x += (Math.sin(p.ph) * p.sw + (p.vx || 0)) * dt;
      if (p.y > 1.06 || p.x > 1.08 || p.x < -0.08) { it.ps[i] = born(it.kind, false); continue; }
      var x = p.x * W, y = p.y * H, s = p.s * W;
      if (p.t === 'snow') { g.globalAlpha = p.a; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x, y, s, 0, 6.2832); g.fill(); continue; }
      p.r += p.vr * dt; g.globalAlpha = 0.92; g.fillStyle = p.c; g.save(); g.translate(x, y); g.rotate(p.r);
      if (p.t === 'rect') { g.scale(1, Math.cos(p.ph * 1.7)); g.fillRect(-s, -s * 0.45, s * 2, s * 0.9); }
      else if (p.t === 'dot') { g.beginPath(); g.arc(0, 0, s * 0.6, 0, 6.2832); g.fill(); }
      else { g.scale(1, 0.55 + 0.4 * Math.cos(p.ph)); g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.7, s * 0.7, 0, s); g.bezierCurveTo(-s * 0.7, s * 0.7, -s * 0.9, -s * 0.6, 0, -s); g.fill(); }
      g.restore();
    }
    g.globalAlpha = 1; it.n += 1;
  }
  function tick(t) {
    raf = 0;
    var dt = Math.min((t - last) / 1000, 0.1); if (t - last < 30) { plan(); return; }
    last = t;
    items = items.filter(function (it) {
      if (it.cv.isConnected) { it.seen = true; } else if (it.seen || t - it.t0 > 15000) { if (io) { io.unobserve(it.cv); } return false; }
      return true;
    });
    items.forEach(function (it) { if (it.vis && it.cv.isConnected) { step(it, dt); } });
    plan();
  }
  function plan() { if (!raf && items.length && !document.hidden) { raf = window.requestAnimationFrame(tick); } }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { last = window.performance.now(); plan(); } });
  if (window.IntersectionObserver) {
    io = new window.IntersectionObserver(function (list) { list.forEach(function (e) { items.forEach(function (it) { if (it.cv === e.target) { it.vis = e.isIntersecting; } }); }); });
  }

  /* box — блок рисунка открытки (.cd-art), occ — повод: 'bday', 'ny'… */
  function attach(box, occ) {
    var kind = KIND[occ];
    if (still || !kind || !box || !document.createElement('canvas').getContext) { return null; }
    var cv = document.createElement('canvas'); cv.className = 'cd-fx'; cv.setAttribute('aria-hidden', 'true'); cv.setAttribute('data-fx', kind);
    var it = { cv: cv, g: cv.getContext('2d'), kind: kind, ps: [], vis: !io, n: 0, seen: false, t0: window.performance.now() };
    for (var i = 0; i < COUNT[kind]; i += 1) { it.ps.push(born(kind, true)); }
    box.appendChild(cv); items.push(it); if (io) { io.observe(cv); }
    last = window.performance.now(); plan();
    return cv;
  }
  window.APP_CARDFX = { attach: attach, kinds: KIND, count: function () { return items.length; }, frames: function (cv) { var it = items.filter(function (x) { return x.cv === cv; })[0]; return it ? it.n : -1; } };
}());
