/* Чёткое звёздное небо. Рисуется один раз под размер экрана и дальше лежит обычной картинкой:
   звёзды остаются точками на любом экране (снимок-фото при растяжении мутнел), а телефон ничего не считает. */
(function () {
  'use strict';
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var TINT = ['255,255,255', '255,255,255', '255,255,255', '214,232,255', '190,220,255', '255,238,214', '255,222,190'];
  var url = '', key = '', tall = 0;
  function paint() {
    /* Высоту берём полную, а не текущую: клавиатура уменьшает окно, но небо при этом не должно ни пересчитываться, ни сжиматься. */
    var w = Math.max(window.innerWidth, 320), h = Math.max(window.innerHeight, tall, 480); tall = h;
    var k = Math.min(window.devicePixelRatio || 1, 2), id = Math.round(w / 40) + 'x' + Math.round(h / 40) + '@' + k;
    if (id === key) { return; } key = id;
    var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var g = c.getContext('2d'); if (!g) { return; }
    var R = rnd(8703), W = c.width, H = c.height;
    var bg = g.createLinearGradient(0, 0, W * 0.3, H); bg.addColorStop(0, '#02040D'); bg.addColorStop(0.55, '#040818'); bg.addColorStop(1, '#01020A');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    /* Млечный Путь: мягкая полоса наискосок, в ней звёзд больше */
    var ax = W * 0.05, ay = H * 0.95, bx = W * 0.95, by = H * 0.1, len = Math.hypot(bx - ax, by - ay), band = Math.min(W, H) * 0.2;
    g.save(); g.translate((ax + bx) / 2, (ay + by) / 2); g.rotate(Math.atan2(by - ay, bx - ax));
    var mw = g.createLinearGradient(0, -band * 1.6, 0, band * 1.6); mw.addColorStop(0, 'rgba(70,90,170,0)'); mw.addColorStop(0.5, 'rgba(96,110,190,0.14)'); mw.addColorStop(1, 'rgba(70,90,170,0)');
    g.fillStyle = mw; g.fillRect(-len, -band * 1.6, len * 2, band * 3.2); g.restore();
    function star(x, y, r, a, tint) { g.fillStyle = 'rgba(' + tint + ',' + a.toFixed(3) + ')'; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }
    var n = Math.round(w * h / 330), i, x, y;
    for (i = 0; i < n; i++) {
      if (i % 3 === 0) {                                            // треть звёзд — вдоль Млечного Пути
        var t = R(), off = (R() + R() + R() - 1.5) * band; x = ax + (bx - ax) * t - (by - ay) / len * off; y = ay + (by - ay) * t + (bx - ax) / len * off;
      } else { x = R() * W; y = R() * H; }
      var m = R(), tint = TINT[Math.floor(R() * TINT.length)];
      if (m < 0.72) { star(x, y, (0.45 + R() * 0.3) * k, 0.5 + R() * 0.4, tint); }          // мелкая звёздная пыль
      else if (m < 0.965) { star(x, y, (0.75 + R() * 0.45) * k, 0.8 + R() * 0.2, tint); }          // обычные
      else {                                                                                    // яркие: с ореолом
        var r = (1.1 + R() * 0.8) * k, halo = g.createRadialGradient(x, y, 0, x, y, r * 5);
        halo.addColorStop(0, 'rgba(' + tint + ',0.42)'); halo.addColorStop(1, 'rgba(' + tint + ',0)');
        g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 5, 0, 6.2832); g.fill(); star(x, y, r, 1, '255,255,255');
      }
    }
    c.toBlob(function (b) {
      if (!b) { return; }
      var old = url; url = URL.createObjectURL(b);
      document.documentElement.style.setProperty('--stars', 'url(' + url + ')'); document.documentElement.setAttribute('data-stars', '1');
      if (old) { window.setTimeout(function () { URL.revokeObjectURL(old); }, 2000); }
    }, 'image/png');
  }
  try { paint(); } catch (e) { /* останется обычный снимок */ }
  var timer = 0; window.addEventListener('resize', function () { window.clearTimeout(timer); timer = window.setTimeout(function () { try { paint(); } catch (e) { /* как было */ } }, 400); });
}());
