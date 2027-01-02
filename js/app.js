/* Этап 1. Экран и голосовой помощник DaiFu. */
(function () {
  'use strict';
  var data = window.APP_FAQ, matcher = window.APP_MATCHER;
  var index = matcher.build(data.FAQ, data.SECTIONS);
  var byId = {};
  data.FAQ.forEach(function (e) { byId[e.id] = e; });

  var $ = function (id) { return document.getElementById(id); };
  var panel = $('assistant'), log = $('log'), suggest = $('suggest'), form = $('form'), input = $('q');
  var miniEarth = $('miniEarth'), status = $('aStatus'), toast = $('toast');
  var eq = document.querySelector('.eq');
  var greeted = false, toastTimer = null, listening = false, lastAnswer = '', speakingNow = false;

  /* ---------- настройки на этом устройстве ---------- */
  function load(key, fallback) {
    try { var v = window.localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* хранилище недоступно: работаем без него */ }
  }
  var soundOn = load('assistant.sound', true);

  /* ---------- голос DaiFu ----------
     Голоса берём у самого устройства. Пользователь выбирает женский или мужской,
     скорость речи и при желании конкретный голос из списка. */
  var synth = window.speechSynthesis || null;
  var voices = [];                                   // русские голоса устройства
  var prefs = load('sam.voice', { kind: '', uri: '', rate: 'normal' });
  var RATES = { calm: 0.86, normal: 0.96, fast: 1.1 };
  var RATE_NAMES = { calm: 'Спокойно', normal: 'Обычно', fast: 'Быстро' };
  var SAMPLE = 'Здравствуйте. Я DaiFu. Скажите, что вам нужно, и я помогу это найти.';
  var FEMALE = /(irina|svetlana|milena|dariya|daria|darya|katya|ekaterina|elena|alena|alyona|anna|tatyana|tatiana|oksana|marina|natalia|polina|yelena|female|женск|x-ruc|x-rue|x-dfc)/i;
  var MALE = /(pavel|dmitry|dmitri|dmitrii|yuri|yury|maxim|maksim|aleksandr|alexander|mikhail|ivan|sergey|sergei|anton|nikolai|\bmale|мужск|x-rud|x-ruf)/i;
  var GOOD = /(natural|neural|online|premium|enhanced|siri|google|wavenet)/i;

  function kindOf(v) {
    var n = v.name + ' ' + v.voiceURI;
    if (FEMALE.test(n)) { return 'f'; }
    if (MALE.test(n)) { return 'm'; }
    return '';
  }
  function quality(v) { return (GOOD.test(v.name + ' ' + v.voiceURI) ? 2 : 0) + (v.localService ? 0 : 1); }
  function loadVoices() {
    if (!synth) { voices = []; return; }
    var all = synth.getVoices() || [];
    voices = [];
    for (var i = 0; i < all.length; i++) { if (/^ru/i.test(all[i].lang)) { voices.push(all[i]); } }
    voices.sort(function (a, b) { return quality(b) - quality(a); });
    if (!sheet.hidden) { drawSheet(); }
    drawSwitch();
  }
  function bestOf(kind) {
    for (var i = 0; i < voices.length; i++) { if (kindOf(voices[i]) === kind) { return voices[i]; } }
    return null;
  }
  function byUri(uri) {
    for (var i = 0; i < voices.length; i++) { if (voices[i].voiceURI === uri) { return voices[i]; } }
    return null;
  }
  /* Какой голос звучит сейчас: выбранный вручную, иначе лучший нужного типа, иначе любой русский. */
  function currentVoice() {
    return (prefs.uri && byUri(prefs.uri)) || (prefs.kind && bestOf(prefs.kind)) || voices[0] || null;
  }
  /* Волна в шапке помощника: голубая, пока DaiFu слушает, золотая, пока говорит. */
  function voiceMark() {
    var v = speakingNow ? 'speak' : (listening ? 'listen' : '');
    if (v) { document.documentElement.setAttribute('data-voice', v); } else { document.documentElement.removeAttribute('data-voice'); }
  }
  function talking(on) {
    speakingNow = on; if (typeof wakeSync === 'function') { wakeSync(); } voiceMark();
    miniEarth.classList.toggle('talk', on);
    if (eq) { eq.classList.toggle('live', on); }
    status.textContent = on ? 'Говорю…' : (listening ? 'Слушаю вас…' : 'Отвечаю на ваши вопросы');
  }
  function stopSpeaking() {
    if (synth) { try { synth.cancel(); } catch (e) { /* нечего останавливать */ } }
    talking(false);
  }
  /* Длинный ответ делим на фразы: речь звучит ровнее и не обрывается на долгих текстах. */
  function phrases(text) {
    var parts = String(text).replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]*/g) || [text];
    var out = [];
    parts.forEach(function (p) {
      p = p.trim();
      if (!p) { return; }
      if (out.length && (out[out.length - 1].length + p.length) < 90) { out[out.length - 1] += ' ' + p; } else { out.push(p); }
    });
    return out;
  }
  function say(text, v, rateKey) {
    stopSpeaking();
    if (!synth || !text) { return; }
    text = String(text).replace(/DaiFu/g, 'Дайфу');   // так голос читает имя одним словом
    var list = phrases(text), left = list.length;
    list.forEach(function (p, i) {
      var u = new window.SpeechSynthesisUtterance(p);
      u.lang = 'ru-RU';
      if (v) { u.voice = v; }
      u.rate = RATES[rateKey] || RATES.normal;
      u.pitch = 1;
      if (i === 0) { u.onstart = function () { talking(true); }; }
      u.onend = u.onerror = function () { left -= 1; if (left <= 0) { talking(false); } };
      try { synth.speak(u); } catch (e) { talking(false); }
    });
  }
  function speak(text) {
    if (!soundOn) { stopSpeaking(); return; }
    if (!voices.length) { loadVoices(); }
    say(text, currentVoice(), prefs.rate);
  }

  /* ---------- окно выбора голоса ---------- */
  var sheet = $('voiceSheet'), afterSheet = null;
  function choose(kind, uri) {
    prefs.kind = kind; prefs.uri = uri || '';
    save('sam.voice', prefs);
    drawSheet();
    drawSwitch();
  }
  /* Переключатель под шапкой: одно касание меняет голос. */
  function drawSwitch() {
    var box = $('vSwitch'), cur = currentVoice(), k = cur ? kindOf(cur) : '';
    var hasF = !!bestOf('f'), hasM = !!bestOf('m');
    box.hidden = !(hasF || hasM);
    [['vsF', 'f', hasF], ['vsM', 'm', hasM]].forEach(function (x) {
      var b = $(x[0]), on = k === x[1];
      b.disabled = !x[2];
      b.className = on ? 'on' : '';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function switchTo(kind) {
    var v = bestOf(kind);
    if (!v) { return; }
    choose(kind, '');
    if (soundOn) { say(kind === 'f' ? 'Теперь с вами говорит женский голос.' : 'Теперь с вами говорит мужской голос.', v, prefs.rate); }
  }
  function kindCard(kind, title) {
    var v = bestOf(kind), cur = currentVoice();
    var on = !!v && !!cur && kindOf(cur) === kind && (prefs.kind === kind || !!prefs.uri);
    var card = el('div', 'vs-kind' + (on ? ' on' : '') + (v ? '' : ' off'));
    card.appendChild(el('strong', '', title));
    card.appendChild(el('small', '', v ? v.name.replace(/\s*\(.*$/, '') : 'На этом устройстве такого голоса нет'));
    var row = el('div', 'vs-row');
    var listen = el('button', '', 'Послушать'); listen.type = 'button'; listen.disabled = !v;
    listen.addEventListener('click', function () { say(SAMPLE, v, prefs.rate); });
    var pick = el('button', 'pick', on ? 'Выбран' : 'Выбрать'); pick.type = 'button'; pick.disabled = !v;
    pick.setAttribute('aria-pressed', on ? 'true' : 'false');
    pick.addEventListener('click', function () { choose(kind, ''); say(SAMPLE, v, prefs.rate); });
    row.appendChild(listen); row.appendChild(pick);
    card.appendChild(row);
    return card;
  }
  function drawSheet() {
    var kinds = $('vsKinds'), note = $('vsNote'), rate = $('vsRate'), all = $('vsAll');
    kinds.textContent = ''; rate.textContent = ''; all.textContent = '';
    var hasF = !!bestOf('f'), hasM = !!bestOf('m'), msg = '';
    if (hasF || hasM) {
      kinds.appendChild(kindCard('f', 'Женский'));
      kinds.appendChild(kindCard('m', 'Мужской'));
    } else if (voices.length) {
      /* Устройство не сообщает тип голоса (так бывает на Android): показываем один голос устройства. */
      var one = currentVoice(), card = el('div', 'vs-kind on wide');
      card.appendChild(el('strong', '', 'Голос этого устройства'));
      card.appendChild(el('small', '', 'Женский он или мужской, задаётся в настройках самого устройства.'));
      var row = el('div', 'vs-row'), listen = el('button', 'pick', 'Послушать'); listen.type = 'button';
      listen.addEventListener('click', function () { say(SAMPLE, one, prefs.rate); });
      row.appendChild(listen); card.appendChild(row); kinds.appendChild(card);
    }
    if (!synth) { msg = 'На этом устройстве нет встроенного голоса. DaiFu отвечает текстом.'; }
    else if (!voices.length) { msg = 'На устройстве не найден русский голос. Установите его в настройках устройства: раздел «Язык и речь» или «Синтез речи».'; }
    else if (!hasF && !hasM && voices.length === 1) { msg = 'Чтобы поменять голос: Настройки устройства, поиск по словам «Синтез речи», затем значок настроек рядом с синтезатором и выбор голоса для русского языка.'; }
    else if (!hasF && !hasM) { msg = 'Устройство не сообщает, какой голос женский, а какой мужской. Откройте список ниже, послушайте и выберите тот, что нравится.'; }
    else if (!hasF || !hasM) { msg = 'На этом устройстве есть только ' + (hasF ? 'женский' : 'мужской') + ' русский голос. Второй можно добавить в настройках устройства, раздел «Язык и речь».'; }
    note.textContent = msg; note.hidden = !msg;
    Object.keys(RATES).forEach(function (key) {
      var b = el('button', prefs.rate === key ? 'on' : '', RATE_NAMES[key]); b.type = 'button';
      b.setAttribute('aria-pressed', prefs.rate === key ? 'true' : 'false');
      b.addEventListener('click', function () { prefs.rate = key; save('sam.voice', prefs); drawSheet(); say(SAMPLE, currentVoice(), key); });
      rate.appendChild(b);
    });
    var cur = currentVoice();
    $('vsAllBox').hidden = voices.length < 2;
    if (!hasF && !hasM && voices.length > 1) { $('vsAllBox').open = true; }
    voices.forEach(function (v) {
      var k = kindOf(v), item = el('div', 'vs-item' + (cur === v ? ' on' : ''));
      var name = el('span', '', v.name);
      name.appendChild(el('b', '', (k === 'f' ? 'женский' : k === 'm' ? 'мужской' : 'тип не указан') + (v.localService ? ', работает без интернета' : ', нужен интернет')));
      var listen = el('button', '', 'Послушать'); listen.type = 'button';
      listen.addEventListener('click', function () { say(SAMPLE, v, prefs.rate); });
      var pick = el('button', '', cur === v ? 'Выбран' : 'Выбрать'); pick.type = 'button';
      pick.addEventListener('click', function () { choose(k, v.voiceURI); say(SAMPLE, v, prefs.rate); });
      item.appendChild(name); item.appendChild(listen); item.appendChild(pick);
      all.appendChild(item);
    });
  }
  function openSheet(then) {
    afterSheet = then || null;
    stopSpeaking();
    loadVoices();
    sheet.hidden = false;
    drawSheet();
    $('vsDone').focus();
  }
  function closeSheet() {
    stopSpeaking();
    sheet.hidden = true;
    if (!prefs.kind && !prefs.uri) { var c = currentVoice(); prefs.kind = c ? (kindOf(c) || 'any') : 'any'; }
    save('sam.voice', prefs);
    drawSwitch();
    var then = afterSheet; afterSheet = null;
    if (then) { then(); } else { $('voiceBtn').focus(); }
  }
  if (synth) {
    loadVoices();
    if (typeof synth.addEventListener === 'function') { synth.addEventListener('voiceschanged', loadVoices); }
  }
  function drawSound() {
    var btn = $('soundBtn');
    btn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    btn.setAttribute('aria-label', soundOn ? 'Голос включён. Выключить голос' : 'Голос выключен. Включить голос');
    $('soundOn').hidden = !soundOn;
    $('soundOff').hidden = soundOn;
  }

  /* ---------- сообщения ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }
  function scrollDown() { log.scrollTop = log.scrollHeight; }
  function addUser(text) { log.appendChild(el('div', 'msg me', text)); scrollDown(); }
  function addBot(text, title, note, canRepeat) {
    var m = el('div', 'msg bot');
    if (title) { m.appendChild(el('span', 'q', title)); }
    m.appendChild(document.createTextNode(text));
    if (note) { m.appendChild(el('span', 'note', note)); }
    if (canRepeat && synth) {
      var b = el('button', 'again', 'Повторить вслух');
      b.type = 'button';
      b.addEventListener('click', function () {
        say(text, currentVoice(), prefs.rate);
      });
      m.appendChild(document.createElement('br'));
      m.appendChild(b);
    }
    log.appendChild(m);
    scrollDown();
  }
  function setSuggestions(entries) {
    suggest.textContent = '';
    entries.forEach(function (e) {
      var b = el('button', '', e.q);
      b.type = 'button';
      b.addEventListener('click', function () { ask(e.q, e); });
      suggest.appendChild(b);
    });
  }
  function defaultSuggestions(skipId) {
    var app = [], life = [];
    data.FAQ.forEach(function (e) { if (e.id !== skipId) { (e.sec !== 'life' ? app : life).push(e); } });
    var pick = function (list, n) {
      var copy = list.slice(), out = [];
      while (copy.length && out.length < n) { out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]); }
      return out;
    };
    return pick(app, 3).concat(pick(life, 3));
  }
  /* Вопрос, на который DaiFu не ответил, уходит в общий журнал: только текст, без привязки к человеку.
     По этому журналу решается, какие ответы писать следующими. Длинные числа (телефоны) вырезаются. */
  function remember(text, kind) {
    var list = load('assistant.unanswered', []);
    if (list.length < 300) { list.push({ q: text, at: new Date().toISOString() }); save('assistant.unanswered', list); }
    var clean = String(text || '').replace(/\d[\d\s()+-]{5,}\d/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    var S = window.APP_SERVER;
    if (clean.length < 3 || !S || !S.available || !S.available() || !S.logMiss || /[?&]demo(?:[=&]|$)/.test(window.location.search)) { return; }
    S.logMiss(clean, kind || 'none', window.APP_REGION.id()).catch(function () { /* журнал не важнее разговора */ });
  }

  /* ---------- команды: работают и голосом, и с клавиатуры ---------- */
  function plain(text) {
    return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function reply(text, aloud) { addBot(text, '', '', false); if (aloud) { speak(text); } }
  function setRate(step) {
    var order = ['calm', 'normal', 'fast'], i = order.indexOf(prefs.rate);
    if (i < 0) { i = 1; }
    var next = Math.max(0, Math.min(2, i + step));
    if (next === i) { reply(step < 0 ? 'Медленнее уже не получится.' : 'Быстрее уже не получится.', true); return; }
    prefs.rate = order[next]; save('sam.voice', prefs);
    reply(step < 0 ? 'Хорошо, говорю медленнее.' : 'Хорошо, говорю быстрее.', true);
  }
  function setSound(on) {
    soundOn = on; save('assistant.sound', soundOn); drawSound();
    if (!on) { stopSpeaking(); }
  }
  /* Возвращает true, если фраза была командой и уже выполнена. */
  function command(t) {
    if (/^(стоп|хватит|замолчи|помолчи|тихо|тише|остановись)$/.test(t)) { stopSpeaking(); reply('Молчу.', false); return true; }
    if (/^(повтори|повтори еще раз|еще раз|скажи еще раз|повтори ответ)$/.test(t)) {
      if (lastAnswer) { addBot('Повторяю последний ответ.', '', '', false); say(lastAnswer, currentVoice(), prefs.rate); }
      else { reply('Пока нечего повторять. Задайте вопрос.', true); }
      return true;
    }
    if (/женск\S* голос|голос\S* женск|женским голосом/.test(t)) {
      if (bestOf('f')) { addBot('Теперь с вами говорит женский голос.', '', '', false); switchTo('f'); } else { reply('На этом устройстве нет женского голоса.', true); }
      return true;
    }
    if (/мужск\S* голос|голос\S* мужск|мужским голосом/.test(t)) {
      if (bestOf('m')) { addBot('Теперь с вами говорит мужской голос.', '', '', false); switchTo('m'); } else { reply('На этом устройстве нет мужского голоса.', true); }
      return true;
    }
    if (/^(говори |давай |можно )?(помедленнее|медленнее|не так быстро)( пожалуйста)?$/.test(t)) { setRate(-1); return true; }
    if (/^(говори |давай |можно )?(побыстрее|быстрее)( пожалуйста)?$/.test(t)) { setRate(1); return true; }
    if (/^(выключи|отключи|убери) (звук|голос)$/.test(t)) { setSound(false); reply('Голос выключен. Отвечаю текстом.', false); return true; }
    if (/^(включи|верни) (звук|голос)$/.test(t)) { setSound(true); reply('Голос включён.', true); return true; }
    if (/^(закрой|закрыть|закройся|выход|выйти|пока|до свидания)$/.test(t)) { closePanel(); return true; }
    if (/^(новый запрос|создай запрос|создать запрос|сделай запрос|оформи запрос|вызови мастера|вызвать мастера|нужен мастер|мне нужен мастер)$/.test(t)) {
      startRequest(); return true;
    }
    if (/^(моя страница|мой профиль|открой мою страницу|открой мой профиль|покажи мою страницу|покажи мой профиль|открой профиль|профиль)$/.test(t) && window.APP_ME) {
      reply('Открываю вашу страницу.', true); panel.hidden = true; window.APP_ME.open(); return true;
    }
    if (/^(мои дела|покажи мои дела|мои запросы|покажи мои запросы|открой дела|дела)$/.test(t)) {
      reply('Открываю ваши запросы.', true); panel.hidden = true; window.APP_DEALS.openList(); return true;
    }
    if (/^(что ты умеешь|какие команды|команды|помощь|список команд)$/.test(t)) {
      reply('Меня можно спросить о приложении или о том, что вас беспокоит. Ещё я понимаю команды: «повтори», «стоп», «говори медленнее», «говори быстрее», «женский голос», «мужской голос», «новый запрос», «мои дела», «выключи звук», «закрой».', true);
      return true;
    }
    return false;
  }

  /* ---------- контрольные вопросы ----------
     DaiFu сам доспрашивает то, чего не хватает для запроса: что сделать, когда, где.
     Спрашивает только недостающее и не больше одного вопроса за раз. */
  var dlg = null, viaVoice = false, afterSave = 0;
  /* Новый запрос всегда начинается с разговора: голосом или текстом, без формы. */
  function startRequest() {
    if (window.APP_ME) { window.APP_ME.hide(); } if (window.APP_CHAT) { window.APP_CHAT.hide(); }
    stopSpeaking(); panel.hidden = false; greet(null, false, true);
    viaVoice = !!Rec;
    dlg = { cat: '', text: '', when: '', time: '', wish: '', place: null, geo: null, step: 'what', tries: 0, full: false };
    options(['Отмена']);
    sayAndListen('Что нужно сделать? Скажите одной фразой: кто нужен, когда и где.');
    if (!Rec) { input.focus(); }
  }
  var YES = /^(да|ага|угу|да сохранить|сохрани|сохранить|сохраняй|верно|все верно|правильно|подтверждаю|ок|окей|хорошо|давай|конечно)( |$)/;
  var NO = /^(нет|не надо|не нужно|отмена|отмени|отменить|передумал|передумала|стоп)( |$)/;
  function options(list) {
    suggest.textContent = '';
    list.forEach(function (label) {
      var b = el('button', '', label); b.type = 'button';
      b.addEventListener('click', function () { viaVoice = false; ask(label); });
      suggest.appendChild(b);
    });
  }
  function sayAndListen(text, free) {
    reply(text, true);
    if (!viaVoice || !Rec) { return; }
    /* Ждём, пока DaiFu договорит и пока закроется прошлое прослушивание: на части устройств оно закрывается с задержкой. */
    var tries = 0;
    window.setTimeout(function wait() {
      if ((!dlg && !free) || panel.hidden) { return; }
      if (speakingNow || listening) { tries += 1; if (tries < 60) { window.setTimeout(wait, 250); } return; }
      listen(true);
    }, 700);
  }
  function whenOf(t) {
    if (/(не срочно|несрочно|на неделе|когда удобно|в любое время|послезавтра|не спешу|не важно|неважно)/.test(t)) { return 'Не срочно'; }
    if (/завтра/.test(t)) { return 'Завтра'; }
    if (/(сегодня|срочно|сейчас|как можно скорее|побыстрее|немедленно)/.test(t)) { return 'Сегодня'; }
    return '';
  }
  /* Место заканчивается там, где человек перешёл к времени или пожеланиям: «в районе Мир 2 | с хорошим рейтингом». */
  var PLACE_END = /\s+(?:с\s+(?:хорош|высок|отличн|лучш|гарант|опыт|рейтинг|отзыв)|завтра|сегодня|послезавтра|срочно|не\s*срочно|недорог|подешевле|дешевле|подешевле|(?:в|к|на|до|после|часов\s+в)\s+\d{1,2}(?:[:.]\d{2}|\s*(?:час|утра|дня|вечера))).*$/i;
  function placeOf(raw) {
    /* сначала справочник: он узнаёт место в любой записи и без слова «район» */
    var known = window.APP_PLACES ? window.APP_PLACES.find(raw) : null;
    if (known) { return known.name; }
    var m = /(?:^|[\s,])(в районе|район|на улице|улица|ул\.?|микрорайон|мкр\.?|проспект|пр\.?|по адресу|адрес)\s+([^,.;!?]{2,40})/i.exec(raw);
    if (!m) { return ''; }
    var name = m[2].replace(PLACE_END, '').trim();
    return name.length >= 2 ? (m[1] + ' ' + name).trim() : '';
  }
  /* Точное время: «в 16:00», «к 9 утра», «в 4 часа дня», «после 18». */
  function timeOf(raw) {
    var m = /(?:^|\s)(в|к|на|до|после|с)\s+(\d{1,2})(?:[:.\s](\d{2}))?\s*(часов|часа|час|ч)?\.?\s*(утра|дня|вечера|ночи)?(?=[\s,.;!?]|$)/i.exec(raw);
    if (!m || (!m[3] && !m[4] && !m[5])) { return ''; }
    var h = +m[2], min = m[3] || '00', part = (m[5] || '').toLowerCase(), word = m[1].toLowerCase();
    if ((part === 'дня' || part === 'вечера') && h < 12) { h += 12; }
    if (h > 23 || +min > 59) { return ''; }
    return (word === 'на' ? 'в' : word) + ' ' + h + ':' + min;
  }
  /* Пожелания к мастеру: по ним DaiFu выбирает, кого советовать. */
  function wishOf(t) {
    if (/(хорош\S* рейтинг|высок\S* рейтинг|лучш\S* рейтинг|отличн\S* рейтинг|с рейтингом|хорош\S* отзыв|лучш\S* мастер|самого лучшего|самый лучший|проверенн)/.test(t)) { return 'rating'; }
    if (/(недорог|подешевле|дешевле|дешев|бюджетн|эконом)/.test(t)) { return 'cheap'; }
    return '';
  }
  var WISH = { rating: 'Подберу мастеров с лучшим рейтингом.', cheap: 'Подберу тех, кто дешевле.' };
  function dlgNext() {
    if (!dlg) { return; }
    if (!dlg.text) { dlg.step = 'what'; options(['Отмена']); sayAndListen(dlg.cat + ': понятно. Коротко опишите, что нужно сделать.'); return; }
    if (!dlg.when) { dlg.step = 'when'; options(['Сегодня', 'Завтра', 'Не срочно']); sayAndListen('Когда нужно: сегодня, завтра или не срочно?'); return; }
    if (dlg.place === null) { dlg.step = 'place'; options(['Определить место', 'Пропустить']); sayAndListen('В каком районе или на какой улице? Точный адрес не нужен.'); return; }
    dlg.step = 'confirm';
    options(['Да, сохранить', 'Добавить фото', 'Изменить', 'Отмена']);
    /* Если человек сказал всё одной фразой, не пересказываем её целиком: только суть. */
    var whenText = dlg.when + (dlg.time ? ' ' + dlg.time : '') + (dlg.place ? ', ' + dlg.place : '');
    sayAndListen(dlg.full ? dlg.cat + '. ' + whenText + '. ' + (dlg.wish ? WISH[dlg.wish] + ' ' : '') + 'Сохранить?'
      : 'Запрос готов. ' + dlg.cat + ': ' + dlg.text + '. ' + whenText + '. ' + (dlg.wish ? WISH[dlg.wish] + ' ' : '') + 'Сохранить?');
  }
  function dlgStart(t, raw) {
    var CAT = window.APP_CATALOG, top = CAT.find(t, 1)[0];
    /* Если человек назвал только профессию («парикмахер»), описания задачи ещё нет. */
    var onlyName = top && top.byName && t.split(' ').length <= 3 && top.score <= 5;
    dlg = { cat: top ? top.item.name : 'Другое', text: onlyName ? '' : raw, when: whenOf(t), time: timeOf(raw), wish: wishOf(t), place: placeOf(raw) || null, geo: null, step: '', tries: 0 };
    dlg.full = !!(top && dlg.text && dlg.when && dlg.place);
    dlgNext();
  }
  function dlgEnd(text) { dlg = null; setSuggestions(defaultSuggestions('')); if (text) { reply(text, true); } }
  function dlgOpenForm() {
    var d = dlg; dlg = null; stopSpeaking(); panel.hidden = true; setSuggestions(defaultSuggestions(''));
    window.APP_DEALS.openRequest(d.text, { cat: d.cat, when: d.when, time: d.time, wish: d.wish, place: d.place || '', geo: d.geo });
  }
  /* Ответ человека на вопрос DaiFu. */
  function dlgAnswer(t, raw) {
    if (/^(закрой|закрыть|закройся|выход|выйти)$/.test(t)) { closePanel(); return; }
    if (NO.test(t)) { dlgEnd('Хорошо, запрос отменён.'); return; }
    if (dlg.step === 'what') {
      if (t.length < 4) { sayAndListen('Опишите задачу несколькими словами.'); return; }
      if (!dlg.cat) { var found = window.APP_CATALOG.find(t, 1)[0]; dlg.cat = found ? found.item.name : 'Другое'; dlg.full = !!found; }
      dlg.text = raw; if (!dlg.when) { dlg.when = whenOf(t); } if (dlg.place === null) { dlg.place = placeOf(raw) || null; }
      if (!dlg.time) { dlg.time = timeOf(raw); } if (!dlg.wish) { dlg.wish = wishOf(t); }
      dlg.full = dlg.full && !!(dlg.when && dlg.place); dlgNext(); return;
    }
    if (dlg.step === 'when') {
      var w = whenOf(t);
      if (!w && dlg.tries < 1) { dlg.tries += 1; sayAndListen('Скажите одно из трёх: сегодня, завтра или не срочно.'); return; }
      dlg.when = w || 'Не срочно'; dlg.tries = 0; dlgNext(); return;
    }
    if (dlg.step === 'place') {
      if (/^(пропустить|пропусти|не знаю|не важно|неважно|без адреса|потом)( |$)/.test(t)) { dlg.place = ''; dlgNext(); return; }
      if (/^(определить место|определи место|определи|где я|мое место|по геолокации|здесь|тут)( |$)/.test(t)) {
        if (!navigator.geolocation) { sayAndListen('Это устройство не умеет определять место. Назовите район словами.'); return; }
        reply('Определяю место…', false);
        navigator.geolocation.getCurrentPosition(function (pos) {
          if (!dlg) { return; }
          dlg.geo = { lat: +pos.coords.latitude.toFixed(5), lon: +pos.coords.longitude.toFixed(5) }; dlg.place = 'место определено'; dlgNext();
        }, function () { if (dlg) { sayAndListen('Место определить не получилось. Назовите район или улицу словами.'); } }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
        return;
      }
      dlg.place = raw.slice(0, 80); dlgNext(); return;
    }
    if (dlg.step === 'confirm') {
      if (YES.test(t)) {
        var d = dlg; dlg = null;
        if (!window.APP_DEALS.create({ cat: d.cat, text: d.text, when: d.when, time: d.time, wish: d.wish, place: d.place === 'место определено' ? '' : d.place, geo: d.geo }, true)) { setSuggestions(defaultSuggestions('')); reply('Не получилось сохранить запрос: на устройстве нет места.', true); return; }
        /* Запрос ушёл, человек остаётся в разговоре: возможно, ему нужно что-то ещё. */
        afterSave = Date.now();
        options(['Нет, спасибо', 'Мои дела']);
        sayAndListen('Запрос сохранён. Ищу мастеров и скажу, когда появятся предложения. Нужно что-нибудь ещё?', true);
        return;
      }
      if (/(фото|изменить|измени|исправить|исправь|поправить|открой форму|форму)/.test(t)) { dlgOpenForm(); return; }
      sayAndListen('Скажите «да», чтобы сохранить, или «отмена».');
    }
  }

  /* Каналы и группы голосом: «найди канал про футбол», «открой группы», «подпиши». */
  function roomsVoice(text) {
    var R = window.APP_ROOMS; if (!R) { return false; }
    var t = plain(text), go = window.APP_FEED;
    function show(fn) { window.setTimeout(function () { panel.hidden = true; if (go) { go.go('comm'); } fn(); }, 350); }
    if (/^(подпиши|подпишись|подписаться|подпиши меня|вступи|вступить|присоединись|присоединиться)( .*)?$/.test(t) && (!$('groups').hidden || R._state().found > 0)) {
      if (!(R._state().found > 0)) { reply('Сначала найдите канал или группу: скажите, например, «найди канал про футбол».', true); return true; }
      reply('Вступаю.', true);
      window.setTimeout(function () { panel.hidden = true; R.joinTop().then(function (r) { if (r && window.APP_SAM) { window.APP_SAM.toast(r.mine ? 'Вы уже здесь: ' + r.title : 'Вы вступили: ' + r.title); } }).catch(function (e) { if (window.APP_SAM) { window.APP_SAM.toast(String(e.message || 'Не получилось.')); } }); }, 350);
      return true;
    }
    var m = /^(?:найди|найти|найдите|покажи|открой|ищу|поищи|хочу|нужен|нужна|нужны|есть ли)?\s*(каналы|канала|канал|группу|группы|группа)(?=\s|$)(?:\s+(?:про|о|об|по|для|на тему|с названием|где))?\s*(.*)$/.exec(t);
    if (!m) { return false; }
    var kind = /^канал/.test(m[1]) ? 'channel' : 'group', query = m[2].trim(), word = kind === 'channel' ? 'каналы' : 'группы';
    if (!query) { reply('Открываю ' + word + '.', true); show(function () { R.open(kind, ''); }); return true; }
    reply('Ищу ' + word + ': ' + query + '.', true); show(function () { R.find(kind, query); });
    return true;
  }

  /* Найденная полка: «Открываю: Кроссовки». Кто продаёт («продам кроссовки»), тому сразу подача объявления с уже разобранной фразой. */
  function openShelf(p, said, selling) {
    var F = window.APP_FIND, name = F.label(p), go = window.APP_FEED, C = window.APP_COMM;
    if (selling && window.APP_ADS) {
      reply('Помогу подать объявление: ' + name + '.', true);
      window.setTimeout(function () { panel.hidden = true; if (go) { go.go('new'); } window.APP_ADS.open({ topic: p.g.id, comm: p.c ? p.c.n : '', sub: p.u ? p.u.n : '', voice: said }); }, 350);
      return;
    }
    reply('Открываю: ' + name + '.', true);
    window.setTimeout(function () { panel.hidden = true; if (go) { go.go('new'); } if (C) { C.mode(true); C.shelf(p.g.id, p.c ? p.c.n : '', p.u ? p.u.n : ''); } }, 350);   /* «найди…» — это поиск: без кнопок подачи */
  }

  /* Фраза похожа на задачу для мастера («течёт кран», «сломалась стиральная машина»), а не на вопрос. */
  function isTask(t) {
    if (/^(как|что|кто|где|когда|почему|зачем|сколько|можно|можно ли|а если|если|есть ли|какой|какая|какие)(?=\s|$)/.test(t)) { return false; }
    if (/(^|\s)ли(\s|$)/.test(t)) { return false; }          // «безопасно ли…», «можно ли…»: это вопрос, а не задача
    var top = window.APP_CATALOG.find(t, 1)[0];
    if (!top) { return false; }
    return top.byName || t.split(' ').length >= 2;
  }

  /* ---------- вопрос и ответ ---------- */
  function ask(text, known) {
    text = String(text || '').trim();
    if (!text) { return; }
    var said = text;
    addUser(text);
    if (!known) {
      /* Обращение по имени убираем: «DaiFu, найди мастера» и «найди мастера» равны.
         Распознавание часто пишет имя как «сам» или «сем», поэтому в начале и в конце фразы считаем это именем. */
      var NAME = '(?:дай ?фу|дайву|тайфу|дайфуу|daifu)';
      var t = plain(text);
      var HELLO = /^(привет|приветик|здравствуйте|здравствуй|здрасте|добрый день|добрый вечер|доброе утро|салам алейкум|салам|хай|хей|хэй|окей|океи|о кей|ок|алло|эй)(?=\s|$)\s*/;
      var hello = HELLO.test(t);
      t = t.replace(HELLO, '');
      t = t.replace(new RegExp('^' + NAME + '(?=\\s|$)\\s*'), '').replace(new RegExp('(^|\\s)' + NAME + '$'), '').trim();
      if (!t) { reply(hello ? 'Здравствуйте. Чем помочь?' : 'Слушаю вас.', true); return; }
      if (afterSave && !dlg) {
        var fresh = Date.now() - afterSave < 90000; afterSave = 0;
        if (fresh && /^(нет|неа|не|не надо|не нужно|ничего|больше ничего|ничего не нужно|это все|все|на этом все|пока нет|пока все)( спасибо)?$|^спасибо( нет| больше ничего)?$/.test(t.replace(/ё/g, 'е'))) {
          setSuggestions(defaultSuggestions('')); reply('Хорошо. Скажу, когда появятся предложения.', true); return;
        }
        setSuggestions(defaultSuggestions(''));
      }
      if (dlg) { dlgAnswer(t, said.replace(/^\s*((дай\s?фу|дайву|тайфу)[\s,!.]+)?/i, '').trim()); return; }
      if (/^(помоги|помоги мне|помоги пожалуйста|найди|найди мне|мне нужна помощь|нужна помощь)$/.test(t)) { reply('Скажите, что нужно. Например: «течёт кран на кухне» или «как найти мастера».', true); return; }
      if (/^(ты меня слышишь|слышишь меня|ты здесь|ты тут|ты слышишь)$/.test(t)) { reply('Да, слушаю вас.', true); return; }
      if (/^(как дела|как ты|как поживаешь|как жизнь|что нового)$/.test(t)) { reply('Всё хорошо, спасибо. Расскажите, что вам нужно.', true); return; }
      if (/^(спасибо|благодарю|спасибо большое|большое спасибо|спс)$/.test(t)) { reply('Пожалуйста. Обращайтесь.', true); return; }
      if (command(t)) { return; }
      text = t;
    }
    var r = known ? { entry: known, suggestions: [], crisis: false } : matcher.find(index, data.CRISIS, text);
    if (!known && !r.crisis) {
      var CAT = window.APP_CATALOG, prof = CAT.find(text, 1)[0];
      if (CAT.isGasAlarm(text)) {
        reply('Если пахнет газом: откройте окна, не включайте свет и электроприборы, выйдите из помещения и сразу звоните в аварийную газовую службу. Мастера ищите только после этого.', true);
        return;
      }
      if (roomsVoice(text)) { return; }
      /* «ресторан на 200 мест для свадьбы с парковкой»: сразу подбор заведения с готовыми условиями */
      var vq = !(r.entry && r.score >= 99) && window.APP_VENUE && window.APP_VENUE.voice && CAT.direction(text) !== 'offer' ? window.APP_VENUE.voice(text) : null;
      if (vq) { reply(vq.say, true); window.setTimeout(function () { panel.hidden = true; window.APP_VENUE.find(vq); }, 350); return; }
      /* Товар, еда, место: DaiFu открывает нужную полку. Точный ответ из справки важнее («как подать объявление»). */
      var shelfHit = !(r.entry && r.score >= 99) && window.APP_FIND ? window.APP_FIND.find(text, prof) : null;
      if (shelfHit) { openShelf(shelfHit, said, CAT.direction(text) === 'offer'); return; }
      if (CAT.direction(text) === 'offer') {
        var mine = load('sam.offers', []);
        if (mine.length < 50) { mine.push({ text: said, prof: prof ? prof.item.name : '', at: new Date().toISOString() }); save('sam.offers', mine); }
        reply(prof ? 'Понятно: вы предлагаете услугу «' + prof.item.name + '». Профиль исполнителя появится на следующем этапе, ваше предложение записано и попадёт в него первым.'
                   : 'Понятно: вы что-то предлагаете. Объявления и профиль исполнителя появятся на следующих этапах, ваше предложение записано.', true);
        return;
      }
      if (CAT.isJob(text)) { reply('Вакансии и поиск сотрудников появятся на одном из следующих этапов. Сейчас я помогаю найти мастера или специалиста для разовой работы.', true); return; }
      if (!prof && CAT.isBuy(text)) { remember(text, 'buy'); reply('Такой полки я не нашёл. Открываю Объявления: там поиск по всем разделам.', true); window.setTimeout(function () { if (window.APP_FEED) { window.APP_FEED.go('find'); } }, 400); return; }
    }
    /* Если фраза дословно совпала с известным вопросом, это вопрос, даже когда в ней есть слово из справочника профессий. */
    if (!known && !r.crisis && !(r.entry && r.score >= 99) && isTask(text)) {
      var raw = said.replace(/^\s*((привет|здравствуйте|здравствуй|эй|хей|окей|ок)[\s,!.]+)?((дай\s?фу|дайву|тайфу)[\s,!.]+)?/i, '').trim() || text;
      dlgStart(text, raw.charAt(0).toUpperCase() + raw.slice(1));
      return;
    }
    if (r.entry) {
      /* На экране полный ответ, голосом короткий: длинный текст на слух не воспринимается. */
      lastAnswer = r.entry.say || r.entry.a;
      addBot(r.entry.a, r.crisis ? '' : r.entry.q, r.entry.note || '', true);
      speak(lastAnswer);
      setSuggestions(r.crisis ? [] : defaultSuggestions(r.entry.id));
      if (r.entry.id === 'find_master') {
        var go = el('button', 'again', 'Создать запрос'); go.type = 'button';
        go.addEventListener('click', startRequest);
        log.lastChild.appendChild(document.createTextNode(' ')); log.lastChild.appendChild(go); scrollDown();
      }
    } else if (r.clarify) {
      /* Подходят две карточки: честнее переспросить, чем угадать. */
      remember(text, 'clarify');
      addBot('Уточните, пожалуйста, о чём вопрос.', '', '', false);
      speak('Уточните, пожалуйста: ' + r.clarify[0].q.replace(/[?.!]+$/, '') + ' или ' + r.clarify[1].q.replace(/[?.!]+$/, '').toLowerCase() + '?');
      setSuggestions(r.clarify);
    } else {
      remember(text, 'none');
      var hint = r.suggestions.length ? 'На это у меня пока нет ответа. Возможно, вы имели в виду один из вопросов ниже.' : 'На это у меня пока нет ответа. Выберите один из вопросов ниже или спросите иначе.';
      addBot(hint, '', '', false);
      speak(hint);
      setSuggestions(r.suggestions.length ? r.suggestions : defaultSuggestions(''));
    }
  }

  /* ---------- микрофон: DaiFu слушает ----------
     Нажали кнопку, сказали, отпускать не нужно: запись сама закончится на паузе.
     Доступ к микрофону браузер спрашивает при первом нажатии. */
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null, rec = null;
  var MIC_ERRORS = {
    'not-allowed': 'Микрофон закрыт. Разрешите доступ: нажмите значок слева от адреса страницы и включите микрофон.',
    'service-not-allowed': 'Микрофон закрыт. Разрешите доступ: нажмите значок слева от адреса страницы и включите микрофон.',
    'audio-capture': 'Микрофон не найден. Проверьте, что он подключён.',
    'network': 'Чтобы распознать речь, нужен интернет. Сейчас связи нет. Напишите вопрос текстом.',
    'no-speech': 'Ничего не слышно. Нажмите микрофон и скажите ещё раз.',
    'language-not-supported': 'Этот браузер не распознаёт русскую речь. Напишите вопрос текстом.'
  };
  function micDraw() {
    var b = $('micBtn');
    b.classList.toggle('listening', listening); voiceMark();
    b.setAttribute('aria-pressed', listening ? 'true' : 'false');
    b.setAttribute('aria-label', listening ? 'Идёт запись. Нажмите, чтобы закончить' : 'Сказать вопрос голосом');
    status.textContent = listening ? 'Слушаю вас…' : 'Отвечаю на ваши вопросы';
    input.placeholder = listening ? 'Говорите…' : 'Напишите или скажите';
  }
  function stopListening() { if (rec && listening) { try { rec.abort(); } catch (e) { /* уже остановлено */ } } }
  function listen(auto) {
    auto = auto === true;
    if (!Rec) { reply('Этот браузер не умеет распознавать речь. Откройте приложение в Edge или Chrome, либо напишите вопрос текстом.', false); return; }
    if (listening) { try { rec.stop(); } catch (e) { /* уже остановлено */ } return; }
    wakeHold = true; wakeSync();          // дежурное прослушивание уступает место вопросу
    stopSpeaking();                       // чтобы DaiFu не услышал сам себя
    var heard = '', failed = '';
    rec = new Rec();
    rec.lang = 'ru-RU'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onstart = function () { listening = true; listenSince = Date.now(); wakeHold = false; micDraw(); wakeSync(); };
    rec.onresult = function (ev) {
      var fin = '', tmp = '';
      for (var i = 0; i < ev.results.length; i++) {
        var piece = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) { fin += piece; } else { tmp += piece; }
      }
      heard = fin.trim();
      input.value = (fin + tmp).trim();
    };
    rec.onerror = function (ev) { failed = ev.error || 'unknown'; };
    rec.onend = function () {
      listening = false; wakeHold = false; micDraw(); window.setTimeout(wakeSync, 400);
      var text = heard || input.value.trim();
      input.value = '';
      if (failed === 'aborted') { return; }
      if (failed && failed !== 'no-speech') { reply(MIC_ERRORS[failed] || 'Не получилось распознать речь. Попробуйте ещё раз или напишите вопрос текстом.', false); return; }
      /* Обрывок в одну-две буквы — это шум или хвост слова, а не вопрос. */
      if (text && plain(text).length < 3 && !/^(да|не|ок)$/.test(plain(text))) { text = ''; if (auto) { return; } }
      if (text) { viaVoice = true; ask(text); } else if (!auto) { reply(MIC_ERRORS['no-speech'], false); }
    };
    try { rec.start(); } catch (e) { listening = false; wakeHold = false; micDraw(); reply('Не получилось включить микрофон. Попробуйте ещё раз.', false); }
  }

  /* ---------- режим «Привет, DaiFu» ----------
     Работает только пока приложение открыто на экране и только если человек сам включил режим.
     Пока DaiFu говорит или уже слушает вопрос, дежурное прослушивание стоит на паузе. */
  var wakeOn = load('sam.wake', false), wakeRec = null, wakeRunning = false, wakeHold = false, wakeBusy = 0, wakeTimer = null;
  /* Распознавание часто пишет «DaiFu» иначе: «дай фу», «дайву», «тайфу», «тайфун». Чёткие варианты зовут DaiFu и без приветствия,
     похожие — только после «привет», «эй», «окей». Плюс слова, которым DaiFu научился под голос этого человека. */
  var HELLO_W = ['привет', 'приветик', 'хей', 'хэй', 'эй', 'окей', 'океи', 'ок', 'ok', 'okay', 'hey', 'hi', 'здравствуй', 'здравствуйте', 'салам', 'алло'];
  var NAME_STRONG = ['дайфу', 'дайфуу', 'дайву', 'дайпу', 'дайху', 'дайфо', 'дайфук', 'дайфуку', 'тайфу', 'байфу', 'найфу', 'daifu', 'daifuku', 'dyfu'];
  var NAME_WEAK = ['тайфун', 'дайв', 'дайвер', 'дафу', 'дайфи', 'дайф', 'тайф', 'дайсу', 'дайфун', 'тофу', 'дайку', 'typhoon', 'tofu'];   // без «дай» и «давай»: это обычные слова
  /* имя часто слышится двумя словами: «дай фу», «дай ву» — склеиваем */
  var NAME_TAIL = ['фу', 'фуу', 'ву', 'пу', 'ху', 'фо', 'фук', 'фью', 'фуф', 'fu', 'foo'];
  var wakeLearn = load('daifu.wakeLearn', []);
  if (!Array.isArray(wakeLearn)) { wakeLearn = []; }
  function wakeMatch(text) {
    var t = plain(text), w = t.split(' '), i = 0, hello = '';
    for (var k = 0; k < wakeLearn.length; k++) {
      var L = wakeLearn[k]; if (L && (t === L || t.indexOf(L + ' ') === 0)) { return { hello: 'learned', name: L, rest: t.slice(L.length).trim() }; }
    }
    if (HELLO_W.indexOf(w[0]) >= 0) { hello = w[0]; i = 1; } else if (w[0] === 'о' && w[1] === 'кей') { hello = 'окей'; i = 2; }
    var name = w[i] || '';
    if ((name === 'дай' || name === 'тай' || name === 'dai') && NAME_TAIL.indexOf(w[i + 1] || '') >= 0) { name = 'дайфу'; i += 1; }
    if (NAME_STRONG.indexOf(name) >= 0 || (hello && NAME_WEAK.indexOf(name) >= 0)) { return { hello: hello, name: name, rest: w.slice(i + 1).join(' ') }; }
    /* «сам» без приветствия считаем именем только перед явной просьбой: иначе будут ложные срабатывания. */
    if (name === 'сам' && /^(ты меня слыш|найди|помоги|открой|покажи|скажи|повтори|новый запрос|мои дела)/.test(w.slice(i + 1).join(' '))) { return { hello: '', name: name, rest: w.slice(i + 1).join(' ') }; }
    return null;
  }
  var wakeBlocked = false, wakeTried = false, wakeMsg = '', wakeMsgTimer = null, wakeNet = false;
  function wakeSay(text, ms) {
    wakeMsg = text; window.clearTimeout(wakeMsgTimer);
    if (ms) { wakeMsgTimer = window.setTimeout(function () { wakeMsg = ''; wakeDraw(); }, ms); }
    wakeDraw();
  }
  function wakeDraw() {
    var line = $('wakeLine');
    line.hidden = !wakeOn;
    var text = wakeMsg, warn = false;
    if (!text) {
      if (wakeBlocked) { text = 'Коснитесь экрана, чтобы DaiFu начал слушать.'; warn = true; }
      else if (wakeNet) { text = 'Нет связи с распознаванием речи: DaiFu сейчас не слышит.'; warn = true; }
      else if (wakeRunning) { text = 'Скажите: «Привет, DaiFu»'; }
      else { text = 'DaiFu сейчас не слушает.'; }
    }
    line.textContent = text; line.classList.toggle('warn', warn); line.classList.toggle('mic', !wakeMsg && !warn && wakeRunning);   /* значок микрофона — только пока помощник слушает */
    var b = $('wakeBtn');
    b.setAttribute('aria-checked', wakeOn ? 'true' : 'false');
    b.disabled = !Rec;
    $('dockMic').classList.toggle('armed', wakeOn && wakeRunning);
    if (!Rec) { $('wakeNote').textContent = 'Этот браузер не умеет распознавать речь, поэтому режим недоступен.'; }
  }
  /* alts — все варианты, которые предложило распознавание: часто «DaiFu» есть во втором или третьем. */
  function wakeHeard(text, alts) {
    var m = null, list = [text].concat(alts || []);
    for (var a = 0; a < list.length && !m; a++) { m = wakeMatch(list[a]); if (m) { text = list[a]; } }
    wakeNet = false;
    if (!m) { wakeSay('Слышу: «' + String(list[0]).trim().slice(0, 60) + '». Чтобы позвать меня, скажите: «Привет, DaiFu».', 5000); return; }
    var rest = m.rest;
    /* DaiFu отзывается из любого раздела. Не трогаем только форму: в ней человек может править текст. */
    if (panel.hidden && !$('request').hidden) { wakeSay('Закройте форму запроса, и я отвечу.', 5000); return; }
    if (panel.hidden) { $('deals').hidden = true; $('flow').hidden = true; if (window.APP_ME) { window.APP_ME.hide(); } if (window.APP_CHAT) { window.APP_CHAT.hide(); } panel.hidden = false; greet(null, true, true); }
    if (!rest || /^(ты меня слышишь|ты здесь|ты тут|слышишь меня|ты слышишь)$/.test(rest)) {
      addUser('Привет, DaiFu'); reply('Да, слушаю вас.', true);
      window.setTimeout(function waitThenListen() { if (speakingNow) { window.setTimeout(waitThenListen, 250); } else if (!listening) { listen(true); } }, 600);
    } else { viaVoice = true; ask(rest); }
  }
  /* Подсказка распознаванию, что «DaiFu» — ожидаемое слово (новые версии Chrome это умеют; старые просто пропустят). */
  function wakeBias(r) {
    try { if (window.SpeechRecognitionPhrase) { r.phrases = [new window.SpeechRecognitionPhrase('Дайфу', 10), new window.SpeechRecognitionPhrase('привет Дайфу', 10), new window.SpeechRecognitionPhrase('DaiFu', 6)]; } } catch (e) { /* не поддерживается */ }
  }
  /* ---------- «Научить DaiFu своему голосу»: три раза «Привет, DaiFu», и DaiFu запоминает, как его слышит этот телефон ---------- */
  var teach = null;
  function teachDraw() {
    var box = $('wakeLearned'); if (!box) { return; }
    box.textContent = wakeLearn.length ? 'DaiFu отзывается и на: ' + wakeLearn.map(function (x) { return '«' + x + '»'; }).join(', ') : '';
    $('wakeForget').hidden = !wakeLearn.length;
  }
  function teachSay(text, warn) { var n = $('wakeTeachMsg'); n.hidden = !text; n.textContent = text || ''; n.classList.toggle('warn', !!warn); }
  function teachStep() {
    if (!teach) { return; }
    if (teach.round >= 3) {
      var added = teach.got.filter(function (x) { return wakeLearn.indexOf(x) < 0; });
      wakeLearn = added.concat(wakeLearn).slice(0, 12); save('daifu.wakeLearn', wakeLearn);
      teachSay(added.length ? 'Готово. Теперь DaiFu узнаёт ваш голос лучше.' : 'Готово. Ваш телефон слышит «DaiFu» правильно.');
      teach = null; $('wakeTeach').disabled = false; wakeHold = false; teachDraw(); window.setTimeout(wakeSync, 300); return;
    }
    teachSay('Скажите: «Привет, DaiFu» (' + (teach.round + 1) + ' из 3)');
    var r = new Rec(); r.lang = 'ru-RU'; r.continuous = false; r.interimResults = false; r.maxAlternatives = 5; wakeBias(r);
    var heard = false;
    r.onresult = function (ev) {
      heard = true;
      var res = ev.results[0], alts = []; for (var j = 0; j < res.length; j++) { alts.push(plain(res[j].transcript)); }
      /* запоминаем то, как телефон услышал: первые слова («привет дайку»), если «DaiFu» там ещё не узнать */
      var known = alts.some(function (x) { var m = wakeMatch(x); return m && m.hello !== 'learned' && NAME_STRONG.indexOf(m.name) >= 0; });
      /* «DaiFu» телефон может услышать двумя словами («привет дай ку») — тогда берём три слова, а не «привет дай» */
      var fw = alts[0].split(' '), first = fw.slice(0, (['дай', 'тай', 'да', 'дои', 'dai'].indexOf(fw[1]) >= 0 && fw[2]) ? 3 : 2).join(' ');
      if (['дай', 'тай', 'да', 'дои', 'dai'].indexOf(fw[1]) >= 0 && !fw[2]) { first = ''; }
      if (!known && first.split(' ').length >= 2 && HELLO_W.indexOf(first.split(' ')[0]) >= 0 && teach.got.indexOf(first) < 0) { teach.got.push(first); }
      teachSay('Услышал: «' + alts[0] + '»');
    };
    r.onerror = function (ev) { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { teachSay('Нет доступа к микрофону.', true); teach = null; $('wakeTeach').disabled = false; wakeHold = false; wakeSync(); } };
    r.onend = function () { if (!teach) { return; } if (heard) { teach.round += 1; } window.setTimeout(teachStep, heard ? 900 : 300); };
    try { r.start(); } catch (e) { teachSay('Не получилось включить микрофон.', true); teach = null; $('wakeTeach').disabled = false; wakeHold = false; wakeSync(); }
  }
  function wakeStart() {
    if (wakeRunning || !Rec) { return; }
    wakeRec = new Rec(); wakeRec.lang = 'ru-RU'; wakeRec.continuous = true; wakeRec.interimResults = false; wakeRec.maxAlternatives = 5; wakeBias(wakeRec);
    var mine = wakeRec;
    mine.onstart = function () { wakeRunning = true; wakeDraw(); };
    mine.onresult = function (ev) {
      wakeIdle = 0; wakeAlive = Date.now();
      for (var i = ev.resultIndex || 0; i < ev.results.length; i++) {
        var res = ev.results[i]; if (!res.isFinal) { continue; }
        var alts = []; for (var j = 1; j < res.length; j++) { alts.push(res[j].transcript); }
        wakeHeard(res[0].transcript, alts);
      }
    };
    mine.onerror = function (ev) {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        /* Браузер мог отказать только потому, что человек ещё не коснулся экрана: ждём касания и пробуем снова. */
        if (!wakeTried) { wakeBlocked = true; }
        else {
          wakeOn = false; save('sam.wake', false);
          showToast('Режим «Привет, DaiFu» выключился: браузер закрыл микрофон. Включите его снова в настройках голоса.');
          $('wakeNote').textContent = 'Микрофон закрыт, поэтому режим выключен. Разрешите доступ к микрофону и включите снова.';
        }
      } else if (ev.error === 'audio-capture') { wakeSay('Микрофон занят другим приложением.', 6000); }
      else if (ev.error === 'network') { wakeNet = true; }
    };
    /* Телефон сам завершает слушание после паузы и издаёт звук при каждом включении микрофона.
       Поэтому без дела включаем его всё реже (1, 3, 8, 20, 40 секунд), а через 3 минуты тишины DaiFu засыпает до касания экрана. */
    mine.onend = function () {
      wakeRunning = false; wakeDraw(); window.clearTimeout(wakeTimer);
      if (Date.now() - wakeAlive > 180000) { wakeAsleep = true; wakeSay('DaiFu уснул, чтобы не шуметь микрофоном. Коснитесь экрана, и он снова услышит «Привет, DaiFu».', 6000); return; }
      var steps = [1000, 3000, 8000, 20000, 40000]; wakeTimer = window.setTimeout(wakeSync, steps[Math.min(wakeIdle, steps.length - 1)]); wakeIdle += 1;
    };
    try { mine.start(); } catch (e) { wakeRunning = false; window.clearTimeout(wakeTimer); wakeTimer = window.setTimeout(wakeSync, 1200); }
  }
  var wakeIdle = 0, wakeAlive = Date.now(), wakeAsleep = false;
  /* любое касание будит DaiFu и возвращает быстрый отклик */
  window.addEventListener('pointerdown', function () { wakeAlive = Date.now(); wakeIdle = 0; if (wakeAsleep) { wakeAsleep = false; window.clearTimeout(wakeTimer); wakeTimer = window.setTimeout(wakeSync, 300); } }, { capture: true, passive: true });
  /* приложение свернули или закрыли: микрофон выключаем сразу и ничего не перезапускаем */
  function wakeQuiet() { window.clearTimeout(wakeTimer); if (wakeRec) { try { wakeRec.abort(); } catch (e) { /* уже остановлено */ } } }
  window.addEventListener('pagehide', wakeQuiet); window.addEventListener('blur', function () { if (document.hidden) { wakeQuiet(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { wakeQuiet(); } else { wakeAlive = Date.now(); wakeIdle = 0; wakeAsleep = false; } });
  function wakeSync() {
    var should = wakeOn && !wakeBlocked && !wakeAsleep && !!Rec && !document.hidden && !listening && !speakingNow && !wakeHold && wakeBusy === 0;
    if (should && !wakeRunning) { wakeStart(); }
    else if (!should && wakeRunning && wakeRec) { try { wakeRec.abort(); } catch (e) { /* уже остановлено */ } }
    wakeDraw();
  }

  /* ---------- открыть и закрыть ---------- */
  function openPanel(firstQuestion, byVoice) {
    if (window.APP_ME) { window.APP_ME.hide(); } if (window.APP_CHAT) { window.APP_CHAT.hide(); }
    panel.hidden = false;
    /* Голос подбирается сам; поменять его можно кнопкой настроек. */
    greet(firstQuestion, byVoice);
  }
  function greet(firstQuestion, byVoice, quiet) {
    if (!greeted) {
      greeted = true;
      var hello = 'Здравствуйте. Я DaiFu. Отвечаю на вопросы о приложении и о том, что вас беспокоит. Выберите вопрос или напишите свой.';
      addBot(hello, '', synth ? '' : 'На этом устройстве нет встроенного голоса, поэтому я отвечаю текстом.', false);
      setSuggestions(defaultSuggestions(''));
      if (!firstQuestion && !byVoice) { speak(hello); }
    }
    if (quiet) { return; }
    if (firstQuestion) { ask(firstQuestion.q, firstQuestion); } else if (byVoice) { listen(false); } else { input.focus(); }
  }
  function closePanel() { dlg = null; stopListening(); stopSpeaking(); panel.hidden = true; $('openAssistant').focus(); }
  /* Сообщение о событии, которое случилось само (пришли предложения): строка сверху, по нажатию открывается нужное. */
  function notify(text, onTap) {
    toast.textContent = text + ' Нажмите, чтобы открыть.';
    toast.className = 'toast tap'; toast.hidden = false;
    toast.onclick = function () { toast.hidden = true; toast.className = 'toast'; toast.onclick = null; dlg = null; stopListening(); stopSpeaking(); panel.hidden = true; onTap(); };
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.hidden = true; toast.className = 'toast'; toast.onclick = null; }, 20000);
    $('dockDeals').classList.add('news');
    if (!panel.hidden) { addBot(text, '', '', false); }
    if (!speakingNow && !listening) { speak(text); }
  }
  function showToast(text) {
    toast.className = 'toast'; toast.onclick = null;
    toast.textContent = text;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.hidden = true; }, 2600);
  }

  /* ---------- запуск ---------- */
  var quick = $('quick');
  data.QUICK.forEach(function (id) {
    var e = byId[id];
    if (!e) { return; }
    var b = el('button', 'chip', e.q);
    b.type = 'button';
    b.addEventListener('click', function () { openPanel(e); });
    quick.appendChild(b);
  });
  $('openAssistant').addEventListener('click', function () { openPanel(null, false); });
  $('dockMic').addEventListener('click', function () { openPanel(null, !!Rec); });
  $('closeAssistant').addEventListener('click', closePanel);
  $('soundBtn').addEventListener('click', function () {
    soundOn = !soundOn;
    save('assistant.sound', soundOn);
    if (!soundOn) { stopSpeaking(); }
    drawSound();
  });
  $('micBtn').addEventListener('click', function () { listen(false); });
  $('voiceBtn').addEventListener('click', function () { stopListening(); openSheet(null); });
  $('vsDone').addEventListener('click', closeSheet);
  $('vsF').addEventListener('click', function () { switchTo('f'); });
  $('vsM').addEventListener('click', function () { switchTo('m'); });
  sheet.addEventListener('click', function (ev) { if (ev.target === sheet) { closeSheet(); } });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var text = input.value;
    input.value = '';
    viaVoice = false;
    ask(text);
  });
  document.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') { return; } if (!sheet.hidden) { closeSheet(); } else if (!panel.hidden) { closePanel(); } });
  Array.prototype.forEach.call(document.querySelectorAll('.dock [data-soon]'), function (b) {
    b.addEventListener('click', function () { showToast('Раздел «' + b.getAttribute('data-soon') + '» появится на следующих этапах.'); });
  });
  /* Страховка. На телефонах браузер иногда не сообщает, что речь закончилась или что микрофон освободился,
     и дежурное прослушивание могло не вернуться после разговора. Раз в секунду сверяем состояние сами. */
  var quietTicks = 0, holdTicks = 0, listenSince = 0, busySince = 0;
  window.setInterval(function () {
    if (speakingNow && synth) {
      quietTicks = (!synth.speaking && !synth.pending) ? quietTicks + 1 : 0;
      if (quietTicks >= 2) { quietTicks = 0; talking(false); }
    } else { quietTicks = 0; }
    if (wakeHold && !listening) { holdTicks += 1; if (holdTicks >= 6) { holdTicks = 0; wakeHold = false; } } else { holdTicks = 0; }
    /* Прослушивание вопроса не длится дольше 25 секунд: если браузер не сообщил о конце, закрываем сами. */
    if (listening && listenSince && Date.now() - listenSince > 25000) {
      try { rec.abort(); } catch (e) { /* уже остановлено */ }
      listening = false; listenSince = 0; micDraw();
    }
    /* Диктовка в форме тоже не может держать микрофон бесконечно. */
    if (wakeBusy > 0) { if (!busySince) { busySince = Date.now(); } else if (Date.now() - busySince > 90000) { wakeBusy = 0; busySince = 0; } } else { busySince = 0; }
    if (wakeOn && !wakeRunning) { wakeSync(); }
  }, 1000);
  $('wakeBtn').addEventListener('click', function () {
    wakeOn = !wakeOn; save('sam.wake', wakeOn); wakeTried = true; wakeBlocked = false; wakeNet = false;
    if (wakeOn) { $('wakeNote').textContent = 'Включено. Скажите «Привет, DaiFu», когда приложение открыто на экране.'; }
    wakeSync();
  });
  $('wakeTeach').addEventListener('click', function () {
    if (!Rec) { teachSay('Этот браузер не умеет распознавать речь.', true); return; }
    teach = { round: 0, got: [] }; $('wakeTeach').disabled = true; wakeHold = true; wakeSync(); window.setTimeout(teachStep, 350);
  });
  $('wakeForget').addEventListener('click', function () { wakeLearn = []; save('daifu.wakeLearn', wakeLearn); teachSay('Выученные варианты удалены.'); teachDraw(); });
  teachDraw();
  document.addEventListener('visibilitychange', wakeSync);
  document.addEventListener('pointerdown', function () { if (wakeBlocked) { wakeBlocked = false; wakeTried = true; window.setTimeout(wakeSync, 50); } }, true);
  $('dockDeals').addEventListener('click', function () { window.APP_DEALS.openList(); });
  /* Экономия батареи: пока поверх главного экрана открыт другой, его анимации (Земля, звёзды, кометы) стоят на паузе.
     Их всё равно не видно, а телефон тратил на них силы и грелся. */
  (function () {
    var layers = Array.prototype.slice.call(document.querySelectorAll('.page, .assistant'));
    function sync() {
      var open = layers.filter(function (n) { return !n.hidden; }), top = open[open.length - 1];
      if (open.length) { document.documentElement.setAttribute('data-cover', '1'); } else { document.documentElement.removeAttribute('data-cover'); }
      /* верхний экран: если у него своё небо, общее под ним не рисуем */
      if (top && top.id) { document.documentElement.setAttribute('data-top', top.id); } else { document.documentElement.removeAttribute('data-top'); }
    }
    if (window.MutationObserver) { var mo = new MutationObserver(sync); layers.forEach(function (n) { mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }); }); }
    sync();
  })();

  /* Страховка: экраны листаются только вниз. Если что-то всё же сдвинуло экран вбок, возвращаем его на место. */
  document.addEventListener('scroll', function (ev) {
    var t = ev.target;
    /* сам экран (не его содержимое) не должен сдвигаться никуда: ни вбок, ни вверх */
    if (t && t.scrollTop && t.classList && (t.classList.contains('page') || t.classList.contains('app'))) { t.scrollTop = 0; }
    if (t && t.scrollLeft && t.classList && (t.classList.contains('page-body') || t.classList.contains('ch-log') || t.classList.contains('log') || t.classList.contains('page'))) { t.scrollLeft = 0; }
  }, true);

  /* ---------- «назад»: кнопка телефона и жесты ---------- */
  /* Правило одно для всего приложения: «назад» возвращает на один шаг, а не выбрасывает из приложения.
     Чат → список чатов → главный экран. С главного экрана «назад» закрывает приложение, как принято на телефоне. */
  (function () {
    var layers = Array.prototype.slice.call(document.querySelectorAll('.page, .assistant, .sheet'));
    function covered() { return document.documentElement.classList.contains('ws-open') || layers.some(function (n) { return !n.hidden; }); }
    function shown(id) { var n = $(id); return n && !n.hidden; }
    function tap(id) { var n = $(id); if (n) { n.click(); } }
    /* Закрывает то, что сейчас сверху. Возвращает false, если закрывать нечего (мы на главном экране). */
    function back() {
      if (window.APP_VIEW && window.APP_VIEW.back()) { return true; }
      if (window.APP_WEBSET && window.APP_WEBSET.back()) { return true; }
      if (window.APP_STAFF && window.APP_STAFF.back()) { return true; }
      if (window.APP_INBOX && window.APP_INBOX.back()) { return true; }
      if (window.APP_LOGO && window.APP_LOGO.back()) { return true; }
      if (window.APP_DINE && window.APP_DINE.back()) { return true; }
      if (window.APP_MENU && window.APP_MENU.back()) { return true; }
      if (window.APP_VENUE && window.APP_VENUE.back && window.APP_VENUE.back()) { return true; }
      if (window.APP_BIZ && window.APP_BIZ.catBack && window.APP_BIZ.catBack()) { return true; }
      if (window.APP_DIAL && window.APP_DIAL.back()) { return true; }
      if (window.APP_AUTH && window.APP_AUTH.back()) { return true; }
      if (window.APP_CALL && window.APP_CALL.back()) { return true; }
      if (window.APP_NUMSHOP && window.APP_NUMSHOP.back()) { return true; }
      if (window.APP_NUM && window.APP_NUM.back && window.APP_NUM.back()) { return true; }
      if (window.APP_ORDERS && window.APP_ORDERS.back()) { return true; }
      if (window.APP_CART && window.APP_CART.back()) { return true; }
      if (window.APP_CARDS && window.APP_CARDS.back()) { return true; }
      if (window.APP_PUSHTEST && window.APP_PUSHTEST.back()) { return true; }
      if (window.APP_PEOPLE && window.APP_PEOPLE.back()) { return true; }
      if (window.APP_SETTINGS && window.APP_SETTINGS.back()) { return true; }
      if (window.APP_INTRO && window.APP_INTRO.back()) { return true; }
      if (window.APP_ALBUMS && window.APP_ALBUMS.back()) { return true; }
      if (window.APP_ROOMS && window.APP_ROOMS.back()) { return true; }
      if (shown('diag')) { $('diag').parentNode.removeChild($('diag')); return true; }
      if (shown('voiceSheet')) { tap('vsDone'); return true; }
      /* шторки ленты: кошелёк, пополнение, купоны, продвижение */
      if (shown('fdPop')) { $('fdPop').hidden = true; return true; }
      if (shown('chat')) {
        if (shown('chAsk')) { tap('chAskNo'); return true; }
        if (shown('chContacts')) { tap('chContactsX'); return true; }
        if (shown('chListNew')) { tap('chLX'); return true; }
        if (shown('chAtt')) { tap('chPic'); return true; }
        if (shown('chSel')) { tap('chSelX'); return true; }
        if (shown('chReact')) { tap('chReact'); return true; }
        if (shown('chView')) { tap('chViewClose'); return true; }
        if (shown('chRec')) { tap('chRecCancel'); return true; }
        if (shown('chSky')) { tap('chSkyClose'); return true; }
        if (shown('chMenuBox')) { tap('chMenu'); return true; }
        if (shown('chEmoji')) { tap('chEbtn'); if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); } return true; }
        tap('chBack'); return true;
      }
      if (shown('peAsk')) { tap('peAskNo'); return true; }
      if (shown('fdSheet')) { tap('fdSheetClose'); return true; }
      if (shown('fdSend')) { document.getElementById('fdSend').hidden = true; return true; }
      if (shown('adView')) { tap('adClose'); return true; }
      if (shown('post')) { tap('poBack'); return true; }
      if (shown('biz')) { tap('bizBack'); return true; }
      if (shown('bizView')) { tap('bizViewClose'); return true; }
      if (shown('meEdit')) { tap('meEditClose'); return true; }
      if (shown('me')) { tap('meClose'); return true; }
      if (shown('people')) { tap('peClose'); return true; }
      if (shown('groups')) { $('groups').hidden = true; return true; }
      if (shown('comm')) { if (!window.APP_COMM || !window.APP_COMM.back()) { $('comm').hidden = true; } return true; }
      if (shown('flow')) { tap('fClose'); return true; }
      if (shown('request')) { tap('rClose'); return true; }
      if (shown('deals')) { tap('dClose'); return true; }
      if (shown('assistant')) { tap('closeAssistant'); return true; }
      return false;
    }
    /* Кнопка «назад» телефона. Пока открыт любой экран поверх главного, в истории браузера лежит одна наша запись:
       кнопка снимает её, а мы закрываем верхний экран и, если под ним остался ещё один, кладём запись снова. */
    /* Шаг назад браузер делает не сразу. Пока он не закончен, историю не трогаем: иначе экран, открытый в эту же долю секунды,
       сбивал счёт, и следующий шаг уводил с сайта. Где мы на самом деле, смотрим в самой истории, а не помним. */
    var stepAt = 0, isWeb = function () { return document.documentElement.classList.contains('web'); };
    function ours() { var s = window.history.state; return !!(s && s.sam); }
    function stepping() { return stepAt > 0 && Date.now() - stepAt < 1000; }
    function hold() {
      if (stepping()) { return; } stepAt = 0;
      var c = covered();
      if (c && !ours()) { try { window.history.pushState({ sam: 1 }, ''); } catch (e) { /* история недоступна */ } }
      else if (!c && ours() && !isWeb()) { stepAt = Date.now(); window.history.back(); window.setTimeout(hold, 1050); }
    }
    window.addEventListener('popstate', function () {
      if (stepping()) { stepAt = 0; window.setTimeout(hold, 0); return; }
      /* на ноутбуке запись остаётся и на главном: закрывать нечего — уходим по-настоящему */
      if (!back() && isWeb()) { window.history.back(); return; }
      window.setTimeout(hold, 0);
    });
    if (window.MutationObserver) { var mo = new MutationObserver(function () { window.setTimeout(hold, 0); }); layers.forEach(function (n) { mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }); }); }
    hold();

    /* Жесты. Вправо — назад, где бы ни был палец. Влево в чате — страница собеседника.
       Жест не срабатывает на рядах, которые сами листаются вбок, в полях ввода и при выделении текста. */
    var hint = document.createElement('div'); hint.className = 'swipe-hint'; hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.5"></path></svg>';
    document.querySelector('.app').appendChild(hint);
    var g = null, NEED = 72;
    function blocked(t) {
      for (var n = t; n && n !== document.body; n = n.parentNode) {
        if (!n.tagName) { continue; }
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || n.isContentEditable) { return true; }
        if (n.classList && (n.classList.contains('pf-albums') || n.classList.contains('pe-pins') || n.classList.contains('r-chips') || n.classList.contains('me-pins') || n.classList.contains('chips'))) { return n.scrollWidth > n.clientWidth + 4; }
        /* любая полоса, которая листается вбок (панель скрепки, смайлики, подборки), — палец листает её, а не уходит назад */
        if (n.scrollWidth > n.clientWidth + 4) { var ox = window.getComputedStyle(n).overflowX; if (ox === 'auto' || ox === 'scroll') { return true; } }
      }
      return false;
    }
    function leftOk() { return shown('chat') && !shown('chEmoji'); }
    function draw(dx) {
      var dir = dx > 0 ? 1 : -1, a = Math.abs(dx), on = (dir > 0 && covered()) || (dir < 0 && leftOk());
      if (!on || a < 14) { hint.className = 'swipe-hint'; return; }
      var k = Math.min(a / NEED, 1);
      hint.className = 'swipe-hint show' + (dir < 0 ? ' fwd' : '') + (k >= 1 ? ' go' : '');
      hint.style.top = Math.max(70, Math.min(g.y, window.innerHeight - 90)) + 'px';
      hint.style.setProperty('--k', k.toFixed(2));
    }
    document.addEventListener('touchstart', function (ev) {
      g = null; if (ev.touches.length !== 1 || blocked(ev.target)) { return; }
      g = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, t: Date.now(), dx: 0, side: false };
    }, { passive: true });
    document.addEventListener('touchmove', function (ev) {
      if (!g || ev.touches.length !== 1) { return; }
      var dx = ev.touches[0].clientX - g.x, dy = ev.touches[0].clientY - g.y;
      /* палец пошёл вверх или вниз: это прокрутка, жест отменяется до конца касания */
      if (!g.side && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { g = null; hint.className = 'swipe-hint'; return; }
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6) { g.side = true; }
      g.dx = dx; if (g.side) { draw(dx); }
    }, { passive: true });
    function end() {
      var s = g; g = null; hint.className = 'swipe-hint';
      if (!s || !s.side || Date.now() - s.t > 900 || (window.getSelection && String(window.getSelection()).length)) { return; }
      if (s.dx >= NEED && covered()) { back(); }
      else if (s.dx <= -NEED && leftOk()) { tap('chWho'); }
    }
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', function () { g = null; hint.className = 'swipe-hint'; }, { passive: true });

    /* Один раз подсказываем, что так можно: жест невидим, пока о нём не скажешь. */
    if (window.MutationObserver && !load('nav.told', false)) {
      var once = new MutationObserver(function () {
        if (!shown('chat') || document.documentElement.classList.contains('web')) { return; }
        once.disconnect(); save('nav.told', true);
        window.setTimeout(function () { showToast('Проведите пальцем вправо, чтобы вернуться назад. Влево — страница собеседника.'); }, 900);
      });
      once.observe($('chat'), { attributes: true, attributeFilter: ['hidden'] });
    }
    window.APP_NAV = { back: back };
  })();

  /* Высота приложения всегда равна видимой части экрана. Когда открывается клавиатура или панель браузера,
     приложение сжимается вместе с экраном: шапка остаётся наверху, поле ввода стоит над клавиатурой, ничего не уезжает. */
  (function () {
    var root = document.documentElement, vv = window.visualViewport;
    function fit() {
      root.style.setProperty('--vvh', Math.round(vv ? vv.height : window.innerHeight) + 'px');
      root.style.setProperty('--vvt', Math.round(vv ? vv.offsetTop : 0) + 'px');
      if (window.scrollY || window.scrollX) { window.scrollTo(0, 0); }
    }
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    window.addEventListener('resize', fit); window.addEventListener('orientationchange', fit);
    window.addEventListener('scroll', function () { if (window.scrollY || window.scrollX) { window.scrollTo(0, 0); } }, { passive: true });
    fit();
  })();

  /* Сведения об экране для поиска ошибок вёрстки: пять быстрых нажатий на номер версии. */
  (function () {
    var v = $('ver'), taps = 0, t0 = 0; if (!v) { return; }
    function box(e) { if (!e) { return 'нет'; } var r = e.getBoundingClientRect(); return (e.hidden ? 'скрыт ' : '') + Math.round(r.top) + '..' + Math.round(r.bottom) + ' выс ' + Math.round(r.height) + ' прокр ' + Math.round(e.scrollTop) + '/' + Math.round(e.scrollHeight - e.clientHeight); }
    function report() {
      var vv = window.visualViewport, probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:0;height:100vh;width:0'; document.body.appendChild(probe);
      var vh = probe.getBoundingClientRect().height; document.body.removeChild(probe);
      var lines = [v.textContent, 'экран ' + window.innerWidth + 'x' + window.innerHeight + ' плотность ' + window.devicePixelRatio, 'видимая часть ' + (vv ? Math.round(vv.width) + 'x' + Math.round(vv.height) + ' сдвиг ' + Math.round(vv.offsetTop) + ' масштаб ' + vv.scale : 'нет данных'), '100vh=' + Math.round(vh) + ' прокрутка окна ' + Math.round(window.scrollY),
        'режим ' + (window.matchMedia('(display-mode: standalone)').matches ? 'значок на рабочем столе' : 'браузер') + ', движение ' + (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'выключено' : 'включено'),
        'приложение ' + box(document.querySelector('.app')), 'чат ' + box($('chat')), 'шапка ' + box(document.querySelector('.ch-head')), 'переписка ' + box($('chLog')), 'смайлики ' + box($('chEmoji')), 'поле ' + box($('chForm')), navigator.userAgent];
      return lines.join('\n');
    }
    window.APP_DIAG = report;
    v.addEventListener('click', function () {
      var now = Date.now(); if (now - t0 > 3000) { taps = 0; } t0 = now; taps += 1;
      if (taps < 5) { return; } taps = 0;
      var old = document.getElementById('diag'); if (old) { old.parentNode.removeChild(old); return; }
      var d = document.createElement('div'); d.id = 'diag'; d.className = 'diag';
      var ta = document.createElement('textarea'); ta.readOnly = true; ta.value = report(); d.appendChild(ta);
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Скопировать и закрыть';
      b.addEventListener('click', function () { ta.value = report(); ta.select(); try { if (navigator.clipboard) { navigator.clipboard.writeText(ta.value); } else { document.execCommand('copy'); } } catch (e) { /* выделено, можно скопировать вручную */ } d.parentNode.removeChild(d); showToast('Сведения скопированы. Вставьте их в сообщение.'); });
      d.appendChild(b); document.querySelector('.app').appendChild(d);
    });
  })();

  /* Если телефон сам выключил анимации (режим экономии энергии или настройка «Удалить анимацию»), пишем это рядом
     с номером версии: иначе неподвижный фон выглядит как ошибка приложения. */
  (function () {
    var v = $('ver'); if (!v || !window.matchMedia) { return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { v.textContent += ' · движение выключено телефоном'; }
  })();

  window.APP_SAM = { _wake: wakeMatch, voice: function () { openSheet(null); }, speak: speak, stop: stopSpeaking, toast: showToast, notify: notify, newRequest: startRequest, busy: function (on) { wakeBusy = Math.max(0, wakeBusy + (on ? 1 : -1)); window.setTimeout(wakeSync, on ? 0 : 400); } };
  wakeSync();
  /* Экран не должен сдвигаться: фон шире окна, и фокус на кнопке мог прокрутить его. */
  var appBox = $('app');
  appBox.addEventListener('scroll', function () { if (appBox.scrollTop || appBox.scrollLeft) { appBox.scrollTop = 0; appBox.scrollLeft = 0; } });
  window.addEventListener('pagehide', function () { stopListening(); stopSpeaking(); });
  drawSound();
})();

/* Приложение не увеличивается щипком и двойным касанием — как обычная программа на телефоне.
   Увеличение остаётся только в просмотре фото (js/viewer.js): там свои жесты. */
(function () {
  'use strict';
  function inViewer(e) { return !!(e.target && e.target.closest && e.target.closest('.fv')); }
  document.addEventListener('gesturestart', function (e) { if (!inViewer(e)) { e.preventDefault(); } }, { passive: false });
  document.addEventListener('gesturechange', function (e) { if (!inViewer(e)) { e.preventDefault(); } }, { passive: false });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1 && !inViewer(e)) { e.preventDefault(); } }, { passive: false });
  document.addEventListener('wheel', function (e) { if (e.ctrlKey) { e.preventDefault(); } }, { passive: false });
}());
