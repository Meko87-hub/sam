/* Сайт ДайФу: окна дома, вкладки, меню, свежие данные об APK */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  /* дом: коснулись окна — свет зажёгся, под домом видно, что внутри */
  var house = $('#house'), wins = all('.win');
  function pick(b) {
    var d = window.DOM[b.getAttribute('data-g')]; wins.forEach(function (w) { w.classList.toggle('sel', w === b); w.setAttribute('aria-pressed', w === b ? 'true' : 'false'); }); b.classList.add('lit');
    $('#plName').textContent = d[0]; $('#plList').textContent = d[1].join(', ');
  }
  wins.forEach(function (b) { b.addEventListener('click', function () { pick(b); }); b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { pick(b); } }); b.addEventListener('focus', function () { pick(b); }); });
  pick($('.win[data-g=fun]')); house.classList.add('arrive');
  /* вкладки: касание и стрелки */
  var tabs = all('[role=tab]');
  function open(t, focus) { tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', on ? 'true' : 'false'); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; }); if (focus) { t.focus(); } t.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  tabs.forEach(function (t, i) { t.addEventListener('click', function () { open(t); }); t.addEventListener('keydown', function (e) { var k = e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0); if (k) { e.preventDefault(); open(tabs[(i + k + tabs.length) % tabs.length], true); } }); });
  /* меню на телефоне */
  var bg = $('.burger'), nav = $('#menu');
  function menu(on) { nav.classList.toggle('open', on); bg.setAttribute('aria-expanded', on ? 'true' : 'false'); bg.textContent = on ? 'Закрыть' : 'Меню'; }
  bg.addEventListener('click', function () { menu(!nav.classList.contains('open')); }); nav.addEventListener('click', function () { menu(false); }); document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { menu(false); } });
  /* ролик: грузится только по касанию; телефону и экономному режиму — лёгкий файл */
  var vid = $('#vid'), play = $('#play'), fin = $('#fin');
  function roll() {
    if (!vid.getAttribute('src')) { var c = navigator.connection || {}; vid.src = 'video/daifu-' + (window.innerWidth < 800 || c.saveData ? '480' : '720') + '.mp4'; }
    play.hidden = true; fin.hidden = true; vid.controls = true; vid.focus({ preventScroll: true });
    var p = vid.play(); if (p && p.catch) { p.catch(function () { if (vid.paused) { play.hidden = false; vid.controls = false; } }); }
  }
  play.addEventListener('click', roll); $('#watch').addEventListener('click', roll); $('#again').addEventListener('click', function () { vid.currentTime = 0; roll(); });
  vid.addEventListener('ended', function () { if (document.fullscreenElement && document.exitFullscreen) { document.exitFullscreen(); } vid.controls = false; fin.hidden = false; });
  /* размер и дата файла — из сборки, чтобы на сайте всегда была правда */
  fetch('../download/version.txt', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var d = /(\d{4})-(\d\d)-(\d\d)/.exec(t), k = /(\d+)\s*КБ/.exec(t);
    if (d) { $('#fDate').textContent = new Date(+d[1], +d[2] - 1, +d[3]).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', ''); }
    if (k) { $('#fSize').textContent = Math.round(+k[1] / 1024) + ' МБ'; }
  }).catch(function () { /* останутся вписанные значения */ });
}());
