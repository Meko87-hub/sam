/* Главный экран: спутники на орбите показывают, что у человека сейчас в работе.
   Голубой спутник: запрос мастерам. Золотой: непрочитанный чат. Строка под заголовком ведёт туда одним касанием. */
(function () {
  'use strict';
  var orbit = document.getElementById('orbit'), line = document.getElementById('homeLine'), last = '';
  if (!orbit || !line) { return; }
  function plural(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function btn(text, cls, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.addEventListener('click', fn); return b; }
  function draw() {
    var req = window.APP_DEALS && window.APP_DEALS.active ? window.APP_DEALS.active() : 0;
    var msg = window.APP_CHAT && window.APP_CHAT.unread ? window.APP_CHAT.unread() : 0;
    var key = req + ':' + msg; if (key === last) { return; } last = key;
    Array.prototype.slice.call(orbit.querySelectorAll('.sat-arm')).forEach(function (n) { n.remove(); });
    var list = [], i;
    for (i = 0; i < Math.min(req, 3); i += 1) { list.push('req'); }
    for (i = 0; i < Math.min(msg, 3); i += 1) { list.push('msg'); }
    list.forEach(function (kind, n) {
      var arm = document.createElement('span'); arm.className = 'sat-arm';
      arm.style.transform = 'rotate(' + Math.round(360 / (list.length + 1) * (n + 1)) + 'deg)';
      var s = document.createElement('span'); s.className = 'sat ' + kind; arm.appendChild(s); orbit.appendChild(arm);
    });
    line.textContent = '';
    if (req) { line.appendChild(btn(plural(req, 'запрос', 'запроса', 'запросов') + ' в работе', 'hl req', function () { window.APP_DEALS.openList(); })); }
    if (msg) { line.appendChild(btn(plural(msg, 'новое сообщение', 'новых сообщения', 'новых сообщений'), 'hl msg', function () { window.APP_CHAT.open(); })); }
    line.hidden = !(req || msg);
  }
  draw();
  /* старый главный экран спрятан под лентой: перерисовываем его, только когда он виден */
  window.setInterval(function () { var h = document.querySelector('.globe-wrap'); if (!document.hidden && h && h.getClientRects().length && getComputedStyle(h).visibility !== 'hidden' && document.getElementById('feed').hidden) { draw(); } }, 2000);
  window.APP_HOME = { draw: draw };
}());
