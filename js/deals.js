/* Этап 2. Раздел «Дела»: новый запрос с фото и список своих запросов.
   Пробный режим: запросы хранятся только на этом устройстве. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'deals.requests';
  var CATS = ['Сантехника', 'Электрика', 'Бытовая техника', 'Мебель и двери', 'Уборка', 'Другое'];
  var WHEN = ['Сегодня', 'Завтра', 'Не срочно'];
  var MAX_PHOTOS = 3;
  /* По словам в описании сами определяем вид работы и срок: меньше нажатий. */
  var HINTS = [
    ['Сантехника', /(кран|труб|унитаз|смесител|раковин|течет|течь|протека|подтека|засор|канализац|бачок|сантехник|душ|ванн|сифон)/],
    ['Электрика', /(розетк|проводк|выключател|лампочк|лампа|люстр|щиток|выбивает|электрик|замыкан|искрит|нет света|свет не)/],
    ['Бытовая техника', /(стиральн|стиралк|холодильник|морозил|кондиционер|телевизор|плита|плиту|духовк|микроволнов|посудомо|пылесос|бойлер|водонагревател|машинк)/],
    ['Мебель и двери', /(шкаф|диван|кроват|стол|стул|двер|замок|петл|мебел|полк|комод)/],
    ['Уборка', /(уборк|убрать|убраться|помыть|мойка окон|химчистк|генеральн)/]
  ];
  function norm(text) { return String(text || '').toLowerCase().replace(/ё/g, 'е'); }
  function guess(text) {
    var t = norm(text), out = { cat: '', when: '' };
    for (var i = 0; i < HINTS.length; i++) { if (HINTS[i][1].test(t)) { out.cat = HINTS[i][0]; break; } }
    if (/(не срочно|несрочно|на неделе|когда удобно|в любое время)/.test(t)) { out.when = 'Не срочно'; }
    else if (/(послезавтра)/.test(t)) { out.when = 'Не срочно'; }
    else if (/(завтра)/.test(t)) { out.when = 'Завтра'; }
    else if (/(сегодня|срочно|сейчас|прямо сейчас|как можно скорее)/.test(t)) { out.when = 'Сегодня'; }
    return out;
  }
  var deals = $('deals'), req = $('request');
  var draft = null, rec = null, dictating = false;

  function load() { try { return JSON.parse(window.localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function save(list) {
    try { window.localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }
  function when(iso) {
    var d = new Date(iso), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' в ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- список своих запросов ---------- */
  function drawList() {
    var box = $('dList'), list = load();
    box.textContent = '';
    $('dEmpty').hidden = list.length > 0;
    list.slice().reverse().forEach(function (r) {
      var card = el('article', 'd-card');
      var top = el('div', 'd-top');
      top.appendChild(el('strong', '', r.cat));
      top.appendChild(el('span', 'd-status', 'Сохранён'));
      card.appendChild(top);
      card.appendChild(el('p', '', r.text));
      if (r.photos && r.photos.length) {
        var ph = el('div', 'd-photos');
        r.photos.forEach(function (src) { var i = el('img'); i.src = src; i.alt = 'Фото к запросу'; ph.appendChild(i); });
        card.appendChild(ph);
      }
      card.appendChild(el('small', '', 'Когда: ' + r.when + (r.place ? ' · ' + r.place : '') + ' · создан ' + when(r.at)));
      var del = el('button', 'd-del', 'Удалить'); del.type = 'button';
      del.addEventListener('click', function () {
        if (del.getAttribute('data-sure') !== '1') { del.setAttribute('data-sure', '1'); del.textContent = 'Точно удалить?'; return; }
        save(load().filter(function (x) { return x.id !== r.id; }));
        drawList();
      });
      card.appendChild(del);
      box.appendChild(card);
    });
  }
  function openList() { closeRequest(true); deals.hidden = false; drawList(); $('dNew').focus({ preventScroll: true }); }
  function closeList() { deals.hidden = true; }

  /* ---------- новый запрос ---------- */
  function chips(boxId, items, field) {
    var box = $(boxId); box.textContent = '';
    items.forEach(function (name) {
      var b = el('button', draft[field] === name ? 'on' : '', name); b.type = 'button';
      b.setAttribute('aria-pressed', draft[field] === name ? 'true' : 'false');
      b.addEventListener('click', function () { draft[field] = name; draft[field + 'Manual'] = true; chips(boxId, items, field); check(); });
      box.appendChild(b);
    });
  }
  function drawPhotos() {
    var box = $('rPhotos'); box.textContent = '';
    draft.photos.forEach(function (src, i) {
      var w = el('div', 'r-photo'), img = el('img'); img.src = src; img.alt = 'Фото ' + (i + 1);
      var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать фото ' + (i + 1));
      x.addEventListener('click', function () { draft.photos.splice(i, 1); drawPhotos(); });
      w.appendChild(img); w.appendChild(x); box.appendChild(w);
    });
    $('rAddPhoto').hidden = draft.photos.length >= MAX_PHOTOS;
    $('rPhotoHint').textContent = draft.photos.length ? 'Добавлено фото: ' + draft.photos.length + ' из ' + MAX_PHOTOS : 'Фото помогает мастеру назвать точную цену. До ' + MAX_PHOTOS + ' штук.';
  }
  /* Фото уменьшаем до 1024 точек: так оно быстро отправляется и не занимает память. */
  function shrink(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var k = Math.min(1, 1024 / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      done(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(null); };
    img.src = url;
  }
  function note(text, bad) {
    var n = $('rNote'); n.textContent = text || ''; n.hidden = !text; n.classList.toggle('bad', !!bad);
    if (text) { var body = n.parentNode; body.scrollTop = body.scrollHeight; }
  }
  /* Пока человек не выбрал сам, подставляем вид работы и срок по тексту. */
  function autofill() {
    var g = guess($('rText').value), changed = false;
    if (!draft.catManual && g.cat && g.cat !== draft.cat) { draft.cat = g.cat; changed = true; }
    if (!draft.whenManual && g.when && g.when !== draft.when) { draft.when = g.when; changed = true; }
    if (changed) { chips('rCats', CATS, 'cat'); chips('rWhen', WHEN, 'when'); }
  }
  function check() {
    autofill();
    var ok = $('rText').value.trim().length >= 5;
    $('rSend').disabled = !ok;
    return ok;
  }
  function openRequest(prefill) {
    closeList();
    draft = { cat: '', when: 'Сегодня', photos: [], place: '', geo: null, catManual: false, whenManual: false };
    $('rText').value = prefill || '';
    $('rPlace').value = '';
    $('rGeo').textContent = 'Определить место';
    note('');
    chips('rCats', CATS, 'cat'); chips('rWhen', WHEN, 'when'); drawPhotos(); check();
    req.hidden = false;
    $('rText').focus({ preventScroll: true });
  }
  function closeRequest(silent) { stopDictation(); req.hidden = true; if (!silent) { deals.hidden = true; } }
  function send() {
    if (!check()) { note('Опишите задачу хотя бы несколькими словами.', true); return; }
    if (!draft.cat) { draft.cat = 'Другое'; }
    var list = load();
    var item = { id: Date.now().toString(36), at: new Date().toISOString(), cat: draft.cat, text: $('rText').value.trim(), when: draft.when, photos: draft.photos, place: $('rPlace').value.trim(), geo: draft.geo };
    list.push(item);
    if (!save(list)) {
      item.photos = []; list[list.length - 1] = item;
      if (!save(list)) { note('Не получилось сохранить запрос: на устройстве нет места.', true); return; }
    }
    req.hidden = true;
    deals.hidden = false; drawList();
    var done = 'Запрос сохранён. Сейчас идёт пробный режим: мастера начнут получать запросы на следующем этапе.';
    $('dInfo').textContent = done;
    if (window.APP_SAM && window.APP_SAM.speak) { window.APP_SAM.speak('Запрос сохранён.'); }
  }

  /* ---------- диктовка описания ---------- */
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function micDraw() {
    var b = $('rMic');
    b.classList.toggle('listening', dictating);
    b.setAttribute('aria-pressed', dictating ? 'true' : 'false');
    b.querySelector('span').textContent = dictating ? 'Слушаю… нажмите, чтобы закончить' : 'Рассказать голосом';
  }
  function stopDictation() { if (rec && dictating) { try { rec.abort(); } catch (e) { /* уже остановлено */ } } }
  function dictate() {
    if (!Rec) { note('Этот браузер не умеет распознавать речь. Напишите текстом.', true); return; }
    if (dictating) { try { rec.stop(); } catch (e) { /* уже остановлено */ } return; }
    if (window.APP_SAM && window.APP_SAM.stop) { window.APP_SAM.stop(); }
    var base = $('rText').value.trim(), failed = '';
    rec = new Rec(); rec.lang = 'ru-RU'; rec.interimResults = true; rec.continuous = false;
    rec.onstart = function () { dictating = true; micDraw(); note(''); };
    if (window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(true); }
    rec.onresult = function (ev) {
      var all = '';
      for (var i = 0; i < ev.results.length; i++) { all += ev.results[i][0].transcript; }
      $('rText').value = (base ? base + ' ' : '') + all.trim();
      check();
    };
    rec.onerror = function (ev) { failed = ev.error || ''; };
    rec.onend = function () {
      dictating = false; micDraw();
      if (window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(false); }
      if (failed === 'not-allowed' || failed === 'service-not-allowed') { note('Микрофон закрыт. Разрешите доступ в браузере: значок слева от адреса страницы.', true); }
      else if (failed === 'network') { note('Для распознавания речи нужен интернет. Напишите текстом.', true); }
      else if (failed === 'no-speech') { note('Ничего не слышно. Нажмите кнопку и скажите ещё раз.', true); }
      check();
    };
    try { rec.start(); } catch (e) { dictating = false; micDraw(); if (window.APP_SAM && window.APP_SAM.busy) { window.APP_SAM.busy(false); } }
  }

  /* ---------- место: только по нажатию кнопки ---------- */
  function locate() {
    if (!navigator.geolocation) { note('Это устройство не умеет определять место. Напишите район текстом.', true); return; }
    $('rGeo').textContent = 'Определяю…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      draft.geo = { lat: +pos.coords.latitude.toFixed(5), lon: +pos.coords.longitude.toFixed(5) };
      $('rGeo').textContent = 'Место определено';
      note('Точное место увидит только выбранный вами мастер.');
    }, function (err) {
      $('rGeo').textContent = 'Определить место';
      note(err && err.code === 1 ? 'Доступ к месту закрыт. Напишите район текстом или разрешите доступ в браузере.' : 'Не получилось определить место. Напишите район текстом.', true);
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  }

  /* ---------- события ---------- */
  $('dNew').addEventListener('click', function () { openRequest(''); });
  $('dClose').addEventListener('click', closeList);
  $('rClose').addEventListener('click', function () { closeRequest(true); openList(); });
  $('rText').addEventListener('input', check);
  $('rMic').addEventListener('click', dictate);
  $('rGeo').addEventListener('click', locate);
  $('rSend').addEventListener('click', send);
  $('rAddPhoto').addEventListener('click', function () { $('rFile').click(); });
  $('rFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || [], 0, MAX_PHOTOS - draft.photos.length), left = files.length;
    if (!left) { return; }
    files.forEach(function (f) {
      shrink(f, function (data) {
        if (data && draft.photos.length < MAX_PHOTOS) { draft.photos.push(data); } else if (!data) { note('Один из файлов не похож на фото.', true); }
        left -= 1; if (left <= 0) { drawPhotos(); }
      });
    });
    this.value = '';
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') { return; }
    if (!req.hidden) { closeRequest(true); openList(); } else if (!deals.hidden) { closeList(); }
  });

  window.APP_DEALS = { openList: openList, openRequest: openRequest, guess: guess, count: function () { return load().length; } };
})();
