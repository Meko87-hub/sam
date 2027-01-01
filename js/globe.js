/* Живая Земля: настоящий шар, который крутится пальцем. Один холст на всё приложение.
   Рисует видеочип (WebGL): один прямоугольник и короткая программа, поэтому телефон не греется.
   Когда шар не виден (другой экран, свёрнуто), рисование полностью останавливается. */
(function () {
  'use strict';
  var VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0.0, 1.0); }';
  var FRAG = [
    'precision mediump float;',
    'varying vec2 v;',
    'uniform sampler2D day, night, clouds;',
    'uniform float yaw, tilt, drift, px;',
    'const float R = 0.84;',                                   // шар занимает 84% холста, остальное — свечение воздуха
    'const float PI = 3.14159265;',
    'void main(){',
    '  float r = length(v);',
    '  vec3 sun = normalize(vec3(-0.62, 0.36, 0.70));',
    '  float side = clamp(dot(normalize(vec3(v, 0.35)), sun) * 0.9 + 0.45, 0.0, 1.0);',
    '  if (r > R) {',                                          // воздух вокруг шара: ярче со стороны солнца
    '    float g = clamp(1.0 - (r - R) / (1.0 - R), 0.0, 1.0);',
    '    float a = pow(g, 3.2) * (0.16 + 0.74 * side);',
    '    gl_FragColor = vec4(vec3(0.36, 0.72, 1.0) * a, a);',
    '    return;',
    '  }',
    '  vec3 n = vec3(v / R, sqrt(max(0.0, 1.0 - r * r / (R * R))));',
    '  float ct = cos(tilt), st = sin(tilt);',
    '  float wy = n.y * ct + n.z * st, wz = -n.y * st + n.z * ct;',
    '  float lon = atan(n.x, wz) + yaw;',
    '  vec2 uv = vec2(lon / (2.0 * PI) + 0.5, 0.5 - asin(clamp(wy, -1.0, 1.0)) / PI);',
    '  vec3 d = texture2D(day, uv).rgb;',
    '  vec3 nt = texture2D(night, uv).rgb;',
    '  float c = texture2D(clouds, vec2(uv.x + drift, uv.y)).r;',
    '  float l = dot(n, sun);',
    '  float lit = smoothstep(-0.12, 0.32, l);',
    '  float sea = clamp((d.b - max(d.r, d.g)) * 5.0, 0.0, 1.0);',
    '  vec3 col = d * (0.10 + 1.18 * max(l, 0.0)) * 1.16;',
    '  col += vec3(1.0, 0.95, 0.82) * pow(max(dot(reflect(-sun, n), vec3(0.0, 0.0, 1.0)), 0.0), 36.0) * sea * 0.55;',
    '  col = mix(col, vec3(1.0), c * 0.82 * (0.14 + 0.86 * lit));',
    '  vec3 dark = nt * 1.5 * (1.0 - c * 0.6) + d * 0.035;',   // ночная сторона: огни городов
    '  col = mix(dark, col, lit);',
    '  float rim = pow(1.0 - n.z, 2.6);',                      // голубая кромка воздуха
    '  col += vec3(0.30, 0.62, 1.0) * rim * (0.22 + 0.95 * side);',
    '  float edge = smoothstep(R, R - px * 1.5, r);',
    '  vec3 halo = vec3(0.36, 0.72, 1.0) * (0.16 + 0.74 * side);',
    '  gl_FragColor = vec4(mix(halo, col, edge), 1.0);',
    '}'
  ].join('\n');

  var AUTO = 2 * Math.PI / 150;                 // сам делает оборот за две с половиной минуты
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv = null, gl = null, prog = null, U = {}, tex = [], ready = 0, broken = false;
  var host = null, seen = false, raf = 0, last = 0, skip = false;
  /* Шар крутится сам 12 секунд после открытия или касания, потом плавно останавливается и перестаёт рисоваться: телефон не греется, пока страница просто открыта. */
  var REST = 12000, awakeTill = 0;
  function stir() { awakeTill = (window.performance ? window.performance.now() : Date.now()) + REST; }
  var yaw = 0, tilt = 0.5, vel = -AUTO, drift = 0, drag = null, dirty = true;
  var io = null;

  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { throw new Error(gl.getShaderInfoLog(s) || 'shader'); } return s; }
  function texture(i, url) {
    var t = gl.createTexture(); tex[i] = t;
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([3, 10, 34, 255]));
    var im = new Image();
    im.onload = function () {
      if (!gl || tex[i] !== t) { return; }
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ready += 1; dirty = true; if (ready >= 3 && host) { host.classList.add('live'); } wake();
    };
    im.src = url;
  }
  function setup() {
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) { throw new Error('no webgl'); }
    prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { throw new Error('link'); }
    gl.useProgram(prog);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['yaw', 'tilt', 'drift', 'px', 'day', 'night', 'clouds'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    gl.uniform1i(U.day, 0); gl.uniform1i(U.night, 1); gl.uniform1i(U.clouds, 2);
    ready = 0; texture(0, 'assets/earth-day.jpg'); texture(1, 'assets/earth-night-gold.jpg'); texture(2, 'assets/clouds.jpg');
  }
  function size() {
    if (!host || !gl) { return; }
    var box = host.clientWidth; if (!box) { return; }
    var weak = navigator.deviceMemory && navigator.deviceMemory <= 2;
    var s = Math.round(Math.min(box * Math.min(window.devicePixelRatio || 1, weak ? 1 : 1.5), 900));
    if (cv.width !== s) { cv.width = cv.height = s; gl.viewport(0, 0, s, s); dirty = true; }
  }
  function draw() {
    gl.uniform1f(U.yaw, yaw); gl.uniform1f(U.tilt, tilt); gl.uniform1f(U.drift, drift); gl.uniform1f(U.px, 2 / cv.width);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    dirty = false;
  }
  /* Шар работает, только когда его экран сверху: под другим экраном и в свёрнутом приложении он стоит. */
  function onTop() { var root = document.documentElement; if (root.hasAttribute('data-over')) { return false; } var pg = host.closest('.page'); return pg ? root.getAttribute('data-top') === pg.id : !root.hasAttribute('data-cover'); }
  function active() { return !!host && seen && !document.hidden && !broken && onTop(); }
  function frame(now) {
    raf = 0;
    if (!active()) { last = 0; return; }
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    if (!drag) {
      var target = calm || now > awakeTill ? 0 : -AUTO; vel += (target - vel) * Math.min(1, dt * 1.6);   // после броска плавно возвращается к своему ходу
      yaw += vel * dt; if (!calm && now <= awakeTill) { drift -= dt * 0.0022; }
    }
    var moving = drag || Math.abs(vel) > 0.0005;
    /* в покое хватает 30 кадров в секунду: шар идёт медленно, а батарея целее */
    skip = !skip; if (dirty || drag || Math.abs(vel) > AUTO * 2 || !skip) { draw(); }
    if (moving || dirty) { raf = window.requestAnimationFrame(frame); }
  }
  function wake() { if (!raf && active()) { raf = window.requestAnimationFrame(frame); } }

  function down(e) {
    stir();
    if (e.button) { return; }
    drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp, v: 0 };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* не страшно */ }
    host.classList.add('grab'); wake();
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    var dx = e.clientX - drag.x, dt = Math.max(1, e.timeStamp - drag.t) / 1000;
    var k = 1 / (host.clientWidth * 0.42);                       // палец ведёт точку на поверхности
    yaw -= dx * k; drag.v = drag.v * 0.6 + (-dx * k / dt) * 0.4; drag.x = e.clientX; drag.t = e.timeStamp; dirty = true;
  }
  function up(e) {
    stir();
    if (!drag || e.pointerId !== drag.id) { return; }
    vel = Math.max(-6, Math.min(6, e.timeStamp - drag.t > 120 ? 0 : drag.v)); drag = null; host.classList.remove('grab'); wake();
  }

  function create() {
    cv = document.createElement('canvas'); cv.className = 'globe3d-cv'; cv.setAttribute('aria-hidden', 'true');
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); broken = true; if (host) { host.classList.remove('live'); } });
    cv.addEventListener('webglcontextrestored', function () { try { setup(); broken = false; size(); wake(); } catch (err) { broken = true; } });
    setup();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('resize', function () { size(); wake(); });
    new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ['data-cover', 'data-top', 'data-over'] });
    if (window.IntersectionObserver) { io = new IntersectionObserver(function (list) { list.forEach(function (x) { if (x.target === host) { seen = x.isIntersecting; if (seen) { size(); wake(); } } }); }, { threshold: 0.05 }); }
  }
  /* Поставить шар в блок. lon, lat — что показать по центру (градусы). Если WebGL нет, остаётся обычная картинка из CSS. */
  function mount(box, lon, lat) {
    if (!box) { return false; }
    try { if (!cv) { create(); } } catch (err) { cv = null; gl = null; box.classList.add('flat'); return false; }
    if (host && host !== box && io) { io.unobserve(host); host.classList.remove('live'); }
    host = box; box.appendChild(cv); if (ready >= 3) { box.classList.add('live'); }
    yaw = (typeof lon === 'number' ? lon : 58) * Math.PI / 180 + 0.3;      // чуть в стороне от нужного места: оно выплывает к центру (Земля идёт с запада на восток)
    tilt = (typeof lat === 'number' ? lat : 38) * Math.PI / 180 * 0.75; vel = calm ? 0 : -AUTO; dirty = true; stir();
    if (io) { io.observe(box); } else { seen = true; }
    size(); wake(); return true;
  }
  window.APP_GLOBE = { mount: mount, _state: function () { return { yaw: yaw, vel: vel, ready: ready, live: !!(host && host.classList.contains('live')), running: !!raf, w: cv ? cv.width : 0 }; } };
}());
