/* Небо по времени суток на телефоне: утро, день, вечер, ночь. Ночью — Млечный Путь или северное сияние, по очереди от входа к входу.
   Меняется раз в 10 минут, только если сменилось время суток; между сменами телефон ничего не делает. */
(function () {
  'use strict';
  /* для просмотра: адрес с ?sky=day (morning, day, evening, night, aurora) показывает нужное небо */
  var force = (location.search.match(/[?&]sky=(morning|day|evening|night|aurora)/) || [])[1];
  function pick() {
    if (force) { return force; }
    var h = new Date().getHours();
    if (h >= 5 && h < 10) { return 'morning'; }
    if (h >= 10 && h < 17) { return 'day'; }
    if (h >= 17 && h < 21) { return 'evening'; }
    var n = 0; try { n = (+localStorage.getItem('sky.n') || 0); } catch (e) {}
    return n % 2 ? 'aurora' : 'night';
  }
  try { localStorage.setItem('sky.n', String((+localStorage.getItem('sky.n') || 0) + 1)); } catch (e) {}
  function set() { var s = pick(); if (document.documentElement.getAttribute('data-sky') !== s) { document.documentElement.setAttribute('data-sky', s); } }
  set(); window.setInterval(function () { if (!document.hidden) { set(); } }, 600000);
  window.APP_SKY = { set: set };
}());
