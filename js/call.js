/* Звонок и видеозвонок. Голос и видео идут напрямую между телефонами (WebRTC),
   сервер только передаёт короткие служебные сигналы «звоню / ответил / положил трубку».
   Входящий звонок слышен, пока приложение открыто.
   Кто может звонить, решает хозяин страницы (файл базы 48): лично — все, друзья и те, на кого он подписан, или никто;
   по странице дела — все или никто. Сервер проверяет правило у звонящего, а телефон хозяина — ещё раз перед тем, как зазвонить. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SRV = window.APP_SERVER, cfg = window.APP_CONFIG || {};
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var CAN = !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var RING_MS = 40000;
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function ice() { return cfg.ice || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function mmss(s) { s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + x).slice(-2); }

  var myId = null, inbox = null, c = null;   // c — текущий звонок
  /* ---------- входящие: свой канал, слушаем всё время, пока приложение открыто ---------- */
  function listen() {
    if (!ONLINE || !CAN || inbox) { return; }
    SRV.myId().then(function (id) {
      myId = id; inbox = SRV.channel('ring-' + id); if (!inbox) { return; }
      inbox.on('broadcast', { event: 'm' }, function (e) { onInbox(e.payload || {}); }).subscribe(function (st) { if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { var old = inbox; inbox = null; SRV.unchannel(old); window.setTimeout(listen, 15000); } });
    }).catch(function () { window.setTimeout(listen, 20000); });
  }
  function onInbox(m) {
    if (m.t !== 'ring' || !m.id || !m.from || !m.from.id) { return; }
    if (c && c.id === m.id) { return; }                       // повтор того же звонка
    var ch = null;
    if (m.team && m.shop && m.chat) { ch = { id: m.chat, other: { id: m.from.id, name: m.from.name || 'Клиент', handle: m.from.handle || '', photo: m.from.photo || '' } }; }   // клиент звонит странице: я в её команде
    else if (m.page && m.shop && m.chat) { ch = { id: m.chat, other: { id: m.from.id, name: (m.page.name || 'Страница дела') + (m.from.name ? ' · ' + m.from.name : ''), handle: '', photo: m.page.photo || '' } }; }   // страница звонит мне, клиенту
    else {
      ch = window.APP_CHAT && window.APP_CHAT.chatWith(m.from.id);
      if (!ch) { if (window.APP_CHAT) { window.APP_CHAT.reload().then(function () { if (window.APP_CHAT.chatWith(m.from.id)) { onInbox(m); } }); } return; }
    }
    if (c) { tell(m.id, { t: 'busy', from: myId }); return; }             // уже разговариваем
    if (asked[m.id]) { return; }                              // по этому звонку сервер уже спрошен
    asked[m.id] = 1; window.setTimeout(function () { delete asked[m.id]; }, 90000);
    var go = function (shopName) { if (c) { tell(m.id, { t: 'busy', from: myId }); return; } incoming(m, ch, m.page ? '' : shopName); };
    if (!SRV.callCan) { if (m.team || m.page) { return; } go(''); return; }
    SRV.callCan(m.from.id, m.shop || null).then(function (r) { if (r && r.ok === false) { tell(m.id, { t: 'closed', from: myId }); return; } go((r && r.shop) || ''); }, function () { if (m.team || m.page) { return; } go(''); });   // базы 48 ещё нет — как раньше
  }
  var asked = {};
  /* сигнал в канал конкретного звонка: и звонящий, и отвечающий подключаются к нему */
  function joinCall(id, onMsg) {
    return new Promise(function (ok) {
      var ch = SRV.channel('call-' + id); if (!ch) { ok(null); return; }
      var done = false;
      ch.on('broadcast', { event: 'm' }, function (e) { onMsg(e.payload || {}); }).subscribe(function (st) { if (!done && st === 'SUBSCRIBED') { done = true; ok(ch); } if (!done && (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT')) { done = true; ok(null); } });
      window.setTimeout(function () { if (!done) { done = true; ok(ch); } }, 6000);
    });
  }
  function send(ch, payload) { if (ch) { ch.send({ type: 'broadcast', event: 'm', payload: payload }); } }
  /* короткое сообщение в канал звонка, к которому мы ещё не подключены (например, «занят») */
  function tell(id, payload) { joinCall(id, function () {}).then(function (ch) { send(ch, payload); window.setTimeout(function () { SRV.unchannel(ch); }, 1500); }); }

  /* ---------- звук: гудки и мелодия звонка из WebAudio, без файлов ---------- */
  var ac = null, toneTimer = null;
  function actx() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') { ac.resume(); } } catch (e) { ac = null; } return ac; }
  function beep(freqs, len, vol) {
    var a = actx(); if (!a) { return; } var t = a.currentTime;
    freqs.forEach(function (f, i) {
      var o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * len); g.gain.linearRampToValueAtTime(vol, t + i * len + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + (i + 1) * len);
      o.connect(g); g.connect(a.destination); o.start(t + i * len); o.stop(t + (i + 1) * len + 0.05);
    });
  }
  function tone(kind) {
    stopTone();
    if (kind === 'out') { var f = function () { beep([440, 480], 0.9, 0.06); }; f(); toneTimer = window.setInterval(f, 3200); }
    if (kind === 'in') { var g = function () { beep([660, 880, 990, 1320], 0.16, 0.12); if (navigator.vibrate) { try { navigator.vibrate([400, 200, 400]); } catch (e) { /* без вибрации */ } } }; g(); toneTimer = window.setInterval(g, 2200); }
    if (kind === 'end') { beep([480, 360], 0.18, 0.08); }
  }
  function stopTone() { window.clearInterval(toneTimer); toneTimer = null; if (navigator.vibrate) { try { navigator.vibrate(0); } catch (e) { /* без вибрации */ } } }

  /* ---------- экран ---------- */
  function avatar(box, p) {
    box.textContent = ''; if (p.photo) { var im = document.createElement('img'); im.alt = ''; im.src = p.photo; box.appendChild(im); } else { box.textContent = (p.name || p.handle || '?').charAt(0).toUpperCase(); }
  }
  function show(other, video, incomingMode) {
    var sec = $('call'); sec.hidden = false; sec.className = 'call' + (video ? ' video' : '') + (incomingMode ? ' ringing in' : ' ringing');
    avatar($('callPic'), other); $('callName').textContent = other.name || '@' + (other.handle || '');
    $('callIn').hidden = !incomingMode; $('callBar').hidden = !!incomingMode;
    $('callYesT').textContent = video ? 'Ответить с видео' : 'Ответить';
    $('callCam').hidden = !video; $('callFlip').hidden = !video; $('callSelf').hidden = !video;
    $('callMic').classList.remove('off'); $('callCam').classList.remove('off');
    document.documentElement.classList.add('in-call'); mini(false); tabTitle(incomingMode ? 'Звонит ' + (other.name || '@' + (other.handle || '')) : '');
    /* номер того, с кем говорим: видно, что номер настоящий и по нему дозваниваются */
    var nb = $('callNum'); if (nb) { nb.hidden = true; nb.textContent = ''; nb.className = 'call-num'; }
  }
  function showNum(kind, id) {
    var nb = $('callNum'), my = c; if (!nb || !id || !window.APP_NUM || !window.APP_NUM.get) { return; }
    window.APP_NUM.get(kind, id).then(function (v) {
      if (!v || c !== my) { return; } var f = window.APP_NUM.fmt(v[0]);
      nb.textContent = ''; if (v[0].length === 12) { var s = document.createElement('small'); s.textContent = f.slice(0, 6); nb.appendChild(s); nb.appendChild(document.createTextNode(' ' + f.slice(7))); } else { nb.textContent = f; }
      nb.classList.toggle('gold', v[1] === 'gold' || v[1] === 'founder'); nb.classList.toggle('biz', kind === 'shop' && v[1] !== 'gold'); nb.hidden = false;
    }).catch(function () {});
  }
  function status(t) { $('callStatus').textContent = t; }
  /* на ноутбуке разговор сворачивается в угол меню: можно смотреть переписку или объявления и говорить */
  function mini(on) { var b = $('callMini'); $('call').classList.toggle('mini', on); b.lastChild.textContent = on ? 'Развернуть' : 'Свернуть'; b.title = on ? 'Развернуть разговор' : 'Свернуть разговор'; b.setAttribute('aria-label', b.title); document.documentElement.classList.toggle('call-mini', on); }
  /* вкладка в фоне: на её ярлыке видно, кто звонит */
  var title0 = '';
  function tabTitle(t) { if (!document.documentElement.classList.contains('web')) { return; } if (t) { if (!title0) { title0 = document.title; } document.title = t; } else if (title0) { document.title = title0; title0 = ''; } }
  function hide() { mini(false); tabTitle(''); $('call').hidden = true; $('callRemote').srcObject = null; $('callSelf').srcObject = null; $('callAudio').srcObject = null; document.documentElement.classList.remove('in-call'); }

  /* ---------- уровень голоса: кольца вокруг аватара дышат в такт ---------- */
  var meterRaf = 0;
  function meter(stream) {
    var a = actx(); if (!a || !stream.getAudioTracks().length) { return; }
    try {
      var src = a.createMediaStreamSource(stream), an = a.createAnalyser(); an.fftSize = 256; src.connect(an);
      var buf = new Uint8Array(an.frequencyBinCount), ava = document.querySelector('.call-ava'), last = 0;
      var loop = function (t) {
        if (!c || !c.live) { return; }
        if (t - last > 66) { last = t; an.getByteFrequencyData(buf); var sum = 0; for (var i = 0; i < 40; i += 1) { sum += buf[i]; } var lv = Math.min(1, sum / 40 / 120); ava.style.setProperty('--lv', lv.toFixed(2)); }
        meterRaf = window.requestAnimationFrame(loop);
      };
      meterRaf = window.requestAnimationFrame(loop);
    } catch (e) { /* без колец */ }
  }

  /* ---------- соединение ---------- */
  /* камеру телефон спрашивает при первом видеозвонке: заранее объясняем зачем */
  function camHint() { try { navigator.permissions.query({ name: 'camera' }).then(function (r) { if (r.state === 'prompt') { toast('Телефон спросит доступ к камере — чтобы собеседник вас видел. Выключить можно в настройках.'); } }).catch(function () {}); } catch (e) { /* браузер не сообщает */ } }
  function media(video) {
    if (video) { camHint(); }
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: video ? { facingMode: c && c.facing || 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false });
  }
  function peer() {
    var pc = new window.RTCPeerConnection({ iceServers: ice() });
    c.pc = pc; c.queue = c.queue || [];
    c.local.getTracks().forEach(function (t) { pc.addTrack(t, c.local); });
    pc.onicecandidate = function (e) { if (e.candidate) { send(c.ch, { t: 'ice', c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); } };
    pc.ontrack = function (e) {
      var s = e.streams && e.streams[0]; if (!s || !c) { return; }
      $('callAudio').srcObject = s; if (c.video || s.getVideoTracks().length) { $('callRemote').srcObject = s; }
      if (!c.metered) { c.metered = true; meter(s); }
    };
    pc.onconnectionstatechange = function () {
      if (!c || c.pc !== pc) { return; }
      var st = pc.connectionState;
      if (st === 'connected') { live(); }
      if (st === 'disconnected') { status('Связь прерывается…'); }
      if (st === 'failed') { status('Не удалось соединиться'); finish(true, 'Соединение не получилось. Попробуйте ещё раз или включите Wi-Fi.'); }
    };
    return pc;
  }
  function addIce(cand) { if (!c) { return; } c.queue = c.queue || []; if (!c.pc || !c.pc.remoteDescription) { c.queue.push(cand); return; } c.pc.addIceCandidate(cand).catch(function () {}); }
  function flushIce() { var q = c.queue || []; c.queue = []; q.forEach(addIce); }
  function live() {
    if (!c || c.live) { return; }
    c.live = true; c.at = Date.now(); stopTone(); window.clearTimeout(c.timeout);
    $('call').classList.remove('ringing', 'in'); $('call').classList.add('live');
    status('00:00'); c.tick = window.setInterval(function () { status(mmss((Date.now() - c.at) / 1000)); }, 1000);
    if (navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { /* без вибрации */ } }
  }
  /* общие сигналы для обеих сторон */
  function onCallMsg(m) {
    if (!c) { return; }
    /* звонок странице принял другой сотрудник: у остальных он гаснет с подписью, кто ответил */
    if (m.t === 'taken' && !c.out) { if (c.team && m.by && m.by.id !== myId) { finish(true, 'Этому клиенту ответил' + (m.by.handle ? ' @' + m.by.handle : (m.by.name ? ' ' + m.by.name : ' другой сотрудник')) + '.'); } return; }
    if (m.t === 'taken') { return; }
    if (m.to && m.to !== myId) { return; }   // сигнал адресован тому, кто принял звонок
    if (m.t === 'hangup' || m.t === 'cancel') { finish(false, c.live ? 'Звонок завершён' : (c.out ? '' : 'Звонок отменён')); return; }
    if (m.t === 'ice' && m.c) { addIce(m.c); return; }
    if (c.out) {
      if (c.team && (m.t === 'busy' || m.t === 'decline' || m.t === 'closed')) {
        c.no = c.no || {}; c.no[m.from || ('x' + Object.keys(c.no).length)] = m.t; if (Object.keys(c.no).length < c.team.length || c.taker) { return; }
        /* ответили все: если у всех звонки закрыты (например, вне часов работы) — обычный отказ с объяснением; иначе — «никто не может ответить» */
        if (!Object.keys(c.no).every(function (k) { return c.no[k] === 'closed'; })) { status('Не отвечают'); finish(false, 'Сейчас никто не может ответить. Мы оставили в переписке пропущенный звонок.', true); return; }
        m = { t: 'closed' };
      }
      if (m.t === 'busy') { status('Занято'); finish(true, 'Собеседник сейчас разговаривает.', true); return; }
      if (m.t === 'decline') { status('Отклонено'); finish(true, '', true); return; }
      if (m.t === 'closed') { var o = c.other, s = c.shop; status('Звонки закрыты'); finish(true, ''); refuse(s ? 'shop_none' : 'near', o, s); return; }
      if (m.t === 'accept' && !c.pc) {
        if (c.team) { c.taker = (m.by && m.by.id) || null; send(c.ch, { t: 'taken', by: m.by || null }); }   // первый, кто ответил; остальным — «ответил такой-то»
        window.clearInterval(c.ringer); stopTone(); status('Соединяем…'); c.accepted = true; noLink(); peer();
        c.pc.createOffer().then(function (o) { return c.pc.setLocalDescription(o); }).then(function () { var of = { t: 'offer', sdp: c.pc.localDescription.sdp }; if (c.taker) { of.to = c.taker; } send(c.ch, of); });
        return;
      }
      if (m.t === 'answer' && c.pc && !c.pc.remoteDescription) { c.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).then(flushIce).catch(function () {}); }
    } else if (m.t === 'offer' && c.local && !c.pc) {
      peer();
      c.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }).then(function () { flushIce(); return c.pc.createAnswer(); }).then(function (a) { return c.pc.setLocalDescription(a); })
        .then(function () { send(c.ch, { t: 'answer', sdp: c.pc.localDescription.sdp }); }).catch(function () { finish(true, 'Не получилось соединиться.'); });
    }
  }

  /* Ответили, но голос не пошёл за 25 секунд: прямое соединение между телефонами закрыто (VPN, мобильный оператор). Это не «пропущенный». */
  function noLink() {
    window.clearTimeout(c.timeout); var k = c;
    k.timeout = window.setTimeout(function () { if (c === k && !k.live) { status('Не удалось соединиться'); finish(false, (cfg.ice && cfg.ice.some(function (x) { return x.username; }) ? 'Звонок не соединился: слабая связь у одного из вас. Попробуйте ещё раз или перейдите на Wi‑Fi.' : 'Звонок не соединился: телефоны не смогли связаться напрямую. Так бывает через VPN или мобильный интернет — нужен сервер-посредник (TURN).')); } }, 25000);
  }
  /* ---------- исходящий ---------- */
  function start(chatInfo, video, opt) {
    if (!ONLINE) { toast('В режиме показа звонки выключены.'); return; }
    if (!CAN) { toast('Этот браузер не умеет звонить. Обновите Chrome.'); return; }
    if (c) { toast('Вы уже разговариваете.'); return; }
    if (!chatInfo || !chatInfo.other) { return; }
    if (chatInfo.blocked) { toast('Вы заблокировали этого человека.'); return; }
    var other = chatInfo.other; opt = opt || {};
    /* звонок из переписки: сначала спрашиваем сервер, принимает ли человек звонки от меня */
    if (!opt.checked && SRV.callOpen) {
      if (asking) { return; } asking = true;
      SRV.callOpen(other.id, null).then(function (r) { asking = false; if (r && r.ok === false) { refuse(r.why, other, null, true, r.quiet); return; } start(chatInfo, video, { checked: true }); },
        function () { asking = false; start(chatInfo, video, { checked: true }); });   // базы 48 ещё нет или нет связи — как раньше
      return;
    }
    var shop = opt.shop || null;
    c = { id: rid(), out: true, video: !!video, other: other, chat: chatInfo.id, facing: 'user', shop: shop, team: opt.team && opt.team.length ? opt.team.slice(0, 12) : null, page: opt.page || null };
    show(shop ? { name: shop.name, photo: shop.photo || '' } : other, video, false); status(video ? 'Видеозвонок… запрашиваем камеру' : 'Запрашиваем микрофон…');
    if (shop) { showNum('shop', shop.id); } else { showNum('man', other.id); }
    media(video).then(function (stream) {
      if (!c) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      c.local = stream; if (video) { $('callSelf').srcObject = stream; }
      status('Звоним…'); tone('out');
      return joinCall(c.id, onCallMsg).then(function (ch) {
        if (!c) { SRV.unchannel(ch); return; }
        c.ch = ch;
        SRV.notify(c.chat, 'call', { video: c.video });   // если у собеседника DaiFu закрыт — телефон зазвонит уведомлением
        var targets = c.team || [other.id], boxes = targets.map(function (id) { return SRV.channel('ring-' + id); }); c.boxes = boxes;
        return SRV.myId().then(function (me) { myId = myId || me;
          var card = window.APP_ME ? window.APP_ME.card() : {};
          var ring = { t: 'ring', id: c.id, video: c.video, shop: c.shop ? c.shop.id : (c.page ? c.page.id : null), chat: c.team || c.page ? c.chat : null, team: !!c.team, page: c.page ? { id: c.page.id, name: c.page.name || '', photo: c.page.photo || '' } : null, from: { id: me, name: card.name || '', handle: card.handle || '', photo: card.photo && card.photo.length < 60000 ? card.photo : '' } };
          boxes.forEach(function (box) { if (!box) { return; } box.on('broadcast', { event: 'm' }, function () {}).subscribe(function (st) { if (st === 'SUBSCRIBED' && c) { box.ready = true; send(box, ring); } }); });
          c.ringer = window.setInterval(function () { if (c && !c.pc) { boxes.forEach(function (box) { if (box && box.ready) { send(box, ring); } }); } }, 3000);
          c.timeout = window.setTimeout(function () { if (c && !c.live) { status('Не отвечает'); send(c.ch, { t: 'cancel' }); finish(true, 'Не отвечает. Мы оставили в переписке пропущенный звонок.', true); } }, RING_MS);
        });
      });
    }).catch(function (e) {
      finish(false, /denied|NotAllowed|Permission/i.test(String(e && (e.name || e.message))) ? (video ? 'Нет доступа к камере или микрофону. Разрешите их в настройках браузера.' : 'Нет доступа к микрофону. Разрешите его в настройках браузера.') : 'Не получилось позвонить.');
    });
  }
  /* ---------- входящий ---------- */
  function incoming(m, ch, shopName) {
    c = { id: m.id, out: false, video: !!m.video, other: Object.assign({}, ch.other, { photo: m.page ? ch.other.photo : (m.from.photo || ch.other.photo) }), chat: ch.id, facing: 'user', team: !!m.team };
    show(c.other, c.video, true); status((c.video ? 'Входящий видеозвонок' : 'Входящий звонок') + (shopName ? ' · по странице «' + shopName + '»' : '')); tone('in');
    if (!m.page) { showNum('man', c.other.id); }
    c.chReady = joinCall(m.id, onCallMsg).then(function (chn) { if (!c || c.id !== m.id) { SRV.unchannel(chn); return null; } c.ch = chn; return chn; });
    c.timeout = window.setTimeout(function () { if (c && c.id === m.id && !c.local) { finish(!!c.team, ''); } }, RING_MS + 4000);
  }
  function answer() {
    if (!c || c.out || c.local) { return; }
    stopTone(); tabTitle(''); $('callIn').hidden = true; $('callBar').hidden = false; status('Соединяем…');
    media(c.video).then(function (stream) {
      if (!c) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      c.local = stream; if (c.video) { $('callSelf').srcObject = stream; } c.accepted = true; noLink();
      var k = c, card = window.APP_ME ? window.APP_ME.card() : {}; k.chReady.then(function () { if (c === k) { send(k.ch, { t: 'accept', by: { id: myId, name: card.name || '', handle: card.handle || '' } }); } });
    }).catch(function () { send(c.ch, { t: 'decline', from: myId }); finish(!!c.team, 'Нет доступа к микрофону. Разрешите его в настройках браузера.'); });
  }
  function decline() { if (!c) { return; } send(c.ch, { t: 'decline', from: myId }); finish(!!c.team, ''); }   /* звонок странице: мой отказ не обрывает его у остальных сотрудников */

  /* ---------- конец ---------- */
  function finish(silentSend, text, missed) {
    if (!c) { return; }
    var k = c; c = null;
    if (!silentSend) { send(k.ch, { t: k.live || k.local || k.out ? 'hangup' : 'cancel' }); }
    stopTone(); if (k.live || k.out) { tone('end'); }
    window.clearInterval(k.ringer); window.clearInterval(k.tick); window.clearTimeout(k.timeout); window.cancelAnimationFrame(meterRaf);
    if (k.pc) { try { k.pc.close(); } catch (e) { /* уже закрыт */ } }
    if (k.local) { k.local.getTracks().forEach(function (t) { t.stop(); }); }
    window.setTimeout(function () { SRV.unchannel(k.ch); (k.boxes || []).forEach(function (b) { SRV.unchannel(b); }); }, 600);
    $('call').classList.add('ending');
    /* запись в переписке делает тот, кто звонил: длительность или «пропущенный» */
    if (k.out && window.APP_CHAT) {
      var meta = { video: k.video }; if (k.shop) { meta.shop = k.shop.id; meta.shopName = String(k.shop.name || '').slice(0, 60); }
      if (k.live) { meta.dur = Math.round((Date.now() - k.at) / 1000); window.APP_CHAT.logCall(k.chat, meta); }
      else if (missed) { meta.missed = true; window.APP_CHAT.logCall(k.chat, meta); }
    }
    window.setTimeout(function () { $('call').classList.remove('ending'); hide(); if (text) { toast(text); } }, k.live ? 900 : 500);
  }

  /* ---------- кнопки ---------- */
  $('callMini').addEventListener('click', function () { mini(!$('call').classList.contains('mini')); });
  $('callWho').addEventListener('click', function () { if ($('call').classList.contains('mini')) { mini(false); } });
  $('callEnd').addEventListener('click', function () { finish(false, c && c.live ? 'Звонок завершён · ' + mmss((Date.now() - c.at) / 1000) : ''); });
  $('callYes').addEventListener('click', answer);
  $('callNo').addEventListener('click', decline);
  $('callMic').addEventListener('click', function () { if (!c || !c.local) { return; } var on = !this.classList.toggle('off'); c.local.getAudioTracks().forEach(function (t) { t.enabled = on; }); this.setAttribute('aria-label', on ? 'Выключить микрофон' : 'Включить микрофон'); toast(on ? 'Микрофон включён' : 'Микрофон выключен'); });
  $('callCam').addEventListener('click', function () { if (!c || !c.local) { return; } var on = !this.classList.toggle('off'); c.local.getVideoTracks().forEach(function (t) { t.enabled = on; }); $('callSelf').classList.toggle('off', !on); });
  $('callFlip').addEventListener('click', function () {
    if (!c || !c.local || !c.video) { return; }
    c.facing = c.facing === 'user' ? 'environment' : 'user';
    navigator.mediaDevices.getUserMedia({ video: { facingMode: c.facing } }).then(function (s) {
      var nt = s.getVideoTracks()[0], old = c.local.getVideoTracks()[0];
      if (c.pc) { c.pc.getSenders().forEach(function (sd) { if (sd.track && sd.track.kind === 'video') { sd.replaceTrack(nt); } }); }
      if (old) { c.local.removeTrack(old); old.stop(); } c.local.addTrack(nt); $('callSelf').srcObject = c.local; $('callSelf').classList.toggle('back', c.facing === 'environment');
    }).catch(function () { toast('Вторая камера недоступна.'); });
  });
  /* своё окошко видео можно утащить в любой угол */
  (function drag() {
    var v = $('callSelf'), sx = 0, sy = 0, ox = 0, oy = 0, on = false;
    v.addEventListener('pointerdown', function (e) { on = true; sx = e.clientX; sy = e.clientY; var r = v.getBoundingClientRect(); ox = r.left; oy = r.top; v.setPointerCapture(e.pointerId); v.style.transition = 'none'; });
    v.addEventListener('pointermove', function (e) { if (!on) { return; } v.style.left = (ox + e.clientX - sx) + 'px'; v.style.top = (oy + e.clientY - sy) + 'px'; v.style.right = 'auto'; });
    v.addEventListener('pointerup', function () {
      on = false; v.style.transition = ''; var r = v.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
      v.style.left = (r.left + r.width / 2 < W / 2 ? 12 : W - r.width - 12) + 'px'; v.style.top = Math.max(70, Math.min(H - r.height - 150, r.top)) + 'px';
    });
  }());
  function btn(id, video) { var b = $(id); if (!b) { return; } b.addEventListener('click', function () {
    var cur = window.APP_CHAT && window.APP_CHAT.current(); if (!cur) { return; }
    if (cur.mode === 'shop') { to({ shop: { id: cur.other.shop, name: cur.other.name, photo: cur.other.photo || '' } }, video); return; }   // клиент звонит странице из её чата
    if (cur.mode === 'team') {   // команда звонит клиенту от имени страницы
      if (asking || c) { return; } if (!SRV.callPageOut) { return; } asking = true; var pg = cur.other.teamOf, who = cur.other;
      SRV.callPageOut(pg.id, who.id).then(function (r) { asking = false; if (!r || !r.ok) { toast(r && r.why === 'block' ? 'Клиент ограничил общение.' : 'Позвонить этому клиенту нельзя.'); return; }
        var B = window.APP_BIZ, full = B && B.pages ? B.pages().concat(B.team ? B.team() : []).filter(function (x) { return x.id === pg.id; })[0] : null;
        start({ id: r.chat, other: who }, video, { checked: true, page: { id: pg.id, name: pg.name, photo: full && /^https?:/.test(full.photo || '') ? full.photo : '' } }); },
        function (e) { asking = false; toast(e && e.noFn ? 'Звонки клиентам от имени страницы включатся после обновления базы (файл 83).' : 'Не получилось позвонить. Проверьте связь.'); });
      return;
    }
    start(cur, video);
  }); }
  btn('chCall', false); btn('chVideo', true);
  window.addEventListener('beforeunload', function () { if (c) { send(c.ch, { t: 'hangup' }); } });
  if (!CAN) { ['chCall', 'chVideo'].forEach(function (id) { if ($(id)) { $(id).hidden = true; } }); }
  if (ONLINE && CAN) { window.setTimeout(listen, 1500); window.addEventListener('sam:auth', function () { if (inbox) { SRV.unchannel(inbox); inbox = null; } listen(); }); }
  var asking = false;
  /* экран звонка — поверх любого открытого окна: переносим его из общей рамки прямо в документ */
  if ($('call') && $('call').parentNode !== document.body) { document.body.appendChild($('call')); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text != null) { n.textContent = text; } return n; }
  var PHONE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M6.6 3.5h3l1.5 4.2-2.2 1.5a11 11 0 005.9 5.9l1.5-2.2 4.2 1.5v3a2 2 0 01-2.2 2A17 17 0 014.6 5.7a2 2 0 012-2.2z"/></svg>';
  /* ---------- позвонить человеку или по странице дела: t = { person } или { shop: { id, name, photo } } ---------- */
  function to(t, video) {
    if (!ONLINE) { toast('В режиме показа звонки выключены.'); return; }
    if (!CAN) { toast('Этот браузер не умеет звонить. Обновите Chrome.'); return; }
    if (c) { toast('Вы уже разговариваете.'); return; }
    if (asking || !t || (!t.person && !t.shop)) { return; }
    asking = true;
    var team = null;
    var begin = function (chatId, person) {
      var go = function () { asking = false; start({ id: chatId, other: person }, video, { checked: true, shop: t.shop || null, team: team }); };
      if (team) { go(); } else if (window.APP_CHAT && !window.APP_CHAT.chatWith(person.id)) { window.APP_CHAT.reload().then(go, go); } else { go(); }
    };
    SRV.callOpen(t.person ? t.person.id : null, t.shop ? t.shop.id : null).then(function (r) {
      if (!r || !r.ok) { asking = false; refuse(r && r.why, t.person || null, t.shop || null, false, r && (r.hours || r.quiet)); return; }
      team = t.shop && Array.isArray(r.team) && r.team.length ? r.team : null;   // с файла 83 звонок странице идёт всей её команде
      begin(r.chat, r.person);
    }).catch(function (e) {
      if (e && e.noFn && t.person) { SRV.openChat(t.person.id).then(function (id) { begin(id, t.person); }, function () { asking = false; toast('Не получилось позвонить. Проверьте связь.'); }); return; }
      asking = false; toast(e && e.noFn ? 'Звонки по страницам дел включатся после обновления базы (файл 48).' : 'Не получилось позвонить. Проверьте связь.');
    });
  }
  /* «Написать» вместо звонка: человеку — сразу, по странице дела — через сервер, он знает, кто её ведёт */
  function write(person, shop) {
    if (!window.APP_CHAT) { return; }
    if (window.APP_FEED && window.APP_FEED.leave) { window.APP_FEED.leave(); }
    if (person) { window.APP_CHAT.openWith(person); return; }
    SRV.shopChat(shop.id).then(function (r) { if (window.APP_BIZ && window.APP_BIZ.hide) { window.APP_BIZ.hide(); }
      /* с файла 81 переписка идёт со страницей, а не с человеком, который её ведёт */
      if (r && r.page && r.chat && window.APP_CHAT.openPage) { window.APP_CHAT.openPage(r.chat, r.page); } else { window.APP_CHAT.openWith(r.person); } })
      .catch(function (e) { toast(e && e.noFn ? 'Переписка со страницей дела включится после обновления базы (файл 48).' : (/ваша страница/.test(String(e && e.message)) ? 'Это ваша страница.' : /вы сотрудник/.test(String(e && e.message)) ? 'Вы сотрудник этой страницы: переписка с клиентами — в «Чатах клиентов» на странице.' : 'Не получилось открыть переписку. Проверьте связь.')); });
  }
  /* ---------- отказ: объясняем почему и сразу предлагаем написать ---------- */
  var WHY = {
    near: ['Звонки только от близких', 'Этот человек принимает звонки от друзей и от тех, на кого подписан сам. Напишите ему — сообщение дойдёт сразу.'],
    none: ['Звонки отключены', 'Этот человек отключил звонки. Напишите ему — сообщение дойдёт сразу.'],
    shop_none: ['Страница не принимает звонки', 'Напишите сообщение — вам ответят в переписке.'],
    shop_hours: ['Сейчас не время звонков', 'Напишите сообщение — вам ответят в переписке.'],
    quiet: ['Сейчас тихие часы', 'Этот человек сейчас не принимает звонки. Напишите ему — сообщение дойдёт сразу.'],
    block: ['Позвонить нельзя', 'Позвонить этому человеку не получится.'],
    nopage: ['Сначала заполните страницу', 'Чтобы звонить, укажите на своей странице имя и @имя.'],
    gone: ['Позвонить нельзя', 'Эта страница больше не существует.'], self: ['Это ваша страница', 'Себе позвонить нельзя.']
  };
  /* ---------- часы звонков страницы дела: как их назвать человеку ---------- */
  var DAY = ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  function daysText(d) {
    d = (d || []).slice().sort(function (a, b) { return a - b; }); var k = d.join('');
    if (k === '1234567') { return 'каждый день'; } if (k === '12345') { return 'по будням'; } if (k === '67') { return 'по выходным'; }
    var run = d.length > 2 && d.every(function (x, i) { return i === 0 || x === d[i - 1] + 1; });
    return run ? DAY[d[0]] + '–' + DAY[d[d.length - 1]] : d.map(function (x) { return DAY[x]; }).join(', ');
  }
  function clock(t) { return String(t || '').replace(/^0/, ''); }
  function hoursText(h) { return h ? daysText(h.days) + ' с ' + clock(h.from) + ' до ' + clock(h.to) : 'круглосуточно'; }
  function myTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } }
  function tzNote(h) { return h && h.tz && h.tz !== myTz() ? ' Время указано местное для страницы.' : ''; }
  var noBox = null;
  function refuse(why, person, shop, inChat, hours) {
    var w = WHY[why] || WHY.gone, canWrite = !inChat && (why === 'near' || why === 'none' || why === 'quiet' || why === 'shop_none' || why === 'shop_hours') && (person || shop);
    if (why === 'quiet' && hours && hours.from) { w = [w[0], 'Этот человек не принимает звонки с ' + clock(hours.from) + ' до ' + clock(hours.to) + '.' + tzNote(hours).replace('для страницы', 'для него') + ' Напишите ему — сообщение дойдёт сразу.']; }
    if (why === 'shop_hours' && hours) { w = [w[0], 'Страница принимает звонки ' + hoursText(hours) + '.' + tzNote(hours) + ' Напишите сообщение — вам ответят в переписке.']; }
    if (!noBox) {
      noBox = el('section', 'cl-no'); noBox.id = 'callNoBox'; noBox.hidden = true; noBox.setAttribute('role', 'dialog'); noBox.setAttribute('aria-modal', 'true');
      var card = el('div', 'cl-no-card'); card.innerHTML = '<span class="cl-no-ic">' + PHONE + '</span><h3 id="callNoH"></h3><p id="callNoP"></p>';
      var w1 = el('button', 'cl-no-main', 'Написать'); w1.type = 'button'; w1.id = 'callNoWrite'; var x = el('button', 'cl-no-x', 'Понятно'); x.type = 'button'; x.id = 'callNoOk';
      card.appendChild(w1); card.appendChild(x); noBox.appendChild(card); document.body.appendChild(noBox);
      x.addEventListener('click', function () { noBox.hidden = true; });
      noBox.addEventListener('click', function (e) { if (e.target === noBox) { noBox.hidden = true; } });
    }
    $('callNoH').textContent = w[0]; $('callNoP').textContent = inChat && (why === 'near' || why === 'none' || why === 'quiet') ? w[1].replace(/ Напишите ему.*$/, ' Напишите ему здесь, в переписке.') : w[1];
    var wb = $('callNoWrite'); wb.hidden = !canWrite; wb.onclick = function () { noBox.hidden = true; write(person, shop); };
    $('callNoOk').className = canWrite ? 'cl-no-x' : 'cl-no-main';
    noBox.hidden = false;
  }
  /* ---------- кнопка «Позвонить» на объявлении: видна только там, где звонок примут ---------- */
  var can = { man: {}, shop: {} }, canAt = 0, queue = [], timer = 0;
  function flush() {
    timer = 0; var q = queue; queue = [];
    var need = { man: {}, shop: {} }; q.forEach(function (x) { if (can[x.kind][x.id] === undefined) { need[x.kind][x.id] = 1; } });
    var paint = function () { q.forEach(function (x) { x.btn.hidden = !can[x.kind][x.id]; }); };
    var mp = Object.keys(need.man), sp = Object.keys(need.shop);
    if (!mp.length && !sp.length) { paint(); return; }
    SRV.callList(mp, sp).then(function (r) {
      mp.forEach(function (id) { can.man[id] = (r.people || []).indexOf(id) >= 0; }); sp.forEach(function (id) { can.shop[id] = (r.shops || []).indexOf(id) >= 0; }); canAt = canAt || Date.now(); paint();
    }).catch(function () { /* базы 48 ещё нет — кнопки на объявлениях не показываем */ });
  }
  function button(kind, target) {
    var b = el('button', 'fd-btn cl-btn'); b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', 'Позвонить'); b.innerHTML = PHONE; b.appendChild(el('span', '', 'Позвонить'));
    b.addEventListener('click', function (e) { e.stopPropagation(); to(kind === 'shop' ? { shop: target } : { person: target }, false); });
    if (!ONLINE || !CAN || !target || !target.id || !SRV.callList) { return b; }
    if (canAt && Date.now() - canAt > 120000) { can = { man: {}, shop: {} }; canAt = 0; }
    queue.push({ kind: kind, id: target.id, btn: b }); if (!timer) { timer = window.setTimeout(flush, 180); }
    return b;
  }
  /* ---------- настройка «Кто может мне звонить» ---------- */
  var rl = null;
  function rules(part) {
    if (!rl) {
      rl = el('section', 'ppl pv'); rl.id = 'callRules'; rl.hidden = true;
      var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'crBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', function () { rl.hidden = true; });
      head.appendChild(back); head.appendChild(el('b', 'ppl-title', 'Кто может мне звонить')); head.appendChild(el('span', 'ppl-gap')); rl.appendChild(head);
      var body = el('div', 'ppl-body'); body.id = 'crBody'; rl.appendChild(body); document.body.appendChild(rl);
    }
    var b = $('crBody'); b.textContent = ''; rl.hidden = false;
    b.appendChild(el('p', 'pv-lead', 'Звонок идёт внутри приложения: ваш номер телефона никто не видит. Написать вам можно всегда.'));
    var wait = el('div', 'ppl-wait', 'Загружаю…'); b.appendChild(wait);
    if (!ONLINE) { wait.remove(); b.appendChild(el('p', 'pv-lead', 'В режиме показа настройка недоступна.')); return; }
    SRV.callRules().then(function (s) {
      wait.remove(); s = s || {}; var cur = s.personal || 'near';
      /* окно настроек бизнеса: только звонки этой страницы */
      var out = b, only = part && part !== 'me' ? part : ''; if (only) { b = el('div'); s.shops = (s.shops || []).filter(function (x) { return x.id === only; }); }
      b.appendChild(el('h4', 'cr-h', 'Личная страница'));
      var card = el('div', 'pv-card'); card.setAttribute('role', 'radiogroup'); var rows = {};
      var paint = function () { Object.keys(rows).forEach(function (k) { rows[k].classList.toggle('on', k === cur); rows[k].setAttribute('aria-checked', k === cur ? 'true' : 'false'); }); };
      [['all', 'Все', 'Любой человек в приложении'], ['near', 'Друзья и те, на кого я подписан', 'Незнакомые смогут только написать'], ['none', 'Никто', 'Звонки отключены, переписка работает']].forEach(function (x) {
        var r = el('button', 'pv-row cr-pick'); r.type = 'button'; r.id = 'cr-' + x[0]; r.setAttribute('role', 'radio');
        var t = el('span', 'pv-txt'); t.appendChild(el('b', '', x[1])); t.appendChild(el('span', '', x[2])); r.appendChild(t); r.appendChild(el('i', 'cr-dot'));
        r.addEventListener('click', function () {
          if (cur === x[0]) { return; } var was = cur; cur = x[0]; paint();
          SRV.callRuleSet(null, x[0]).then(function () { toast('Звонить вам могут: ' + x[1].charAt(0).toLowerCase() + x[1].slice(1) + '.'); }, function () { cur = was; paint(); toast('Не сохранилось. Проверьте связь.'); });
        });
        rows[x[0]] = r; card.appendChild(r);
      });
      paint(); b.appendChild(card);
      /* тихие часы и «Семья и близкие» — когда в базе есть файл 55 */
      if (Object.prototype.hasOwnProperty.call(s, 'quiet')) {
        var qc = el('div', 'pv-card cr-extra');
        var qr = el('button', 'pv-row cr-hours'); qr.type = 'button'; qr.id = 'crQuiet'; var qt = el('span', 'pv-txt'), qv = el('span', ''); qt.appendChild(el('b', '', 'Тихие часы')); qt.appendChild(qv); qr.appendChild(qt); qr.appendChild(el('i', 'cr-go', '›'));
        var qshow = function () { qv.textContent = s.quiet ? 'Не звонить с ' + clock(s.quiet.from) + ' до ' + clock(s.quiet.to) : 'Выключены: звонить можно в любое время'; };
        qshow(); qr.addEventListener('click', function () { editQuiet(s, qshow); }); qc.appendChild(qr);
        var fr = el('button', 'pv-row cr-hours'); fr.type = 'button'; fr.id = 'crFamily'; var ft = el('span', 'pv-txt'), fv = el('span', ''); ft.appendChild(el('b', '', 'Семья и близкие')); ft.appendChild(fv); fr.appendChild(ft); fr.appendChild(el('i', 'cr-go', '›'));
        var fshow = function () { var f = s.family || []; fv.textContent = f.length ? f.slice(0, 3).map(function (p) { return p.name || '@' + p.handle; }).join(', ') + (f.length > 3 ? ' и ещё ' + (f.length - 3) : '') : 'Никого: добавьте тех, кто дозвонится всегда'; };
        fshow(); fr.addEventListener('click', function () { family(s, fshow); }); qc.appendChild(fr);
        b.appendChild(qc);
        b.appendChild(el('p', 'cr-note', 'Близкие дозваниваются и в тихие часы. Если выбрано «Никто», не дозвонится никто.'));
      }
      /* в окне настроек на ноутбуке у бизнеса свои звонки, здесь только личные */
      if (part === 'me') { var lg = el('button', 'pv-row cr-hours cr-log'); lg.type = 'button'; lg.id = 'crLog'; var lt = el('span', 'pv-txt'); lt.appendChild(el('b', '', 'Журнал звонков')); lt.appendChild(el('span', '', 'Кто звонил вам и кому звонили вы')); lg.appendChild(lt); lg.appendChild(el('i', 'cr-go', '›')); lg.addEventListener('click', function () { if (window.APP_WEBSET) { window.APP_WEBSET.close(); } window.APP_DIAL.log(); }); var lc = el('div', 'pv-card'); lc.appendChild(lg); b.appendChild(lc); return; }
      b = out; if (only && !s.shops.length) { b.appendChild(el('p', 'pv-lead', 'Звонки этой страницы пока не настраиваются. Проверьте связь и откройте снова.')); }
      if ((s.shops || []).length) {
        if (!only) { b.appendChild(el('h4', 'cr-h', s.shops.length > 1 ? 'Страницы дел' : 'Страница дела')); }
        var sc = el('div', 'pv-card');
        s.shops.forEach(function (sh) {
          var on = sh.rule !== 'none', r = el('button', 'pv-row'); r.type = 'button'; r.id = 'cr-shop-' + sh.id; r.setAttribute('role', 'switch');
          var t = el('span', 'pv-txt'), sub = el('span', ''); t.appendChild(el('b', '', sh.name)); t.appendChild(sub); r.appendChild(t); r.appendChild(el('i', 'pv-sw'));
          var show = function () { r.classList.toggle('on', on); r.setAttribute('aria-checked', on ? 'true' : 'false'); sub.textContent = on ? 'Клиенты могут звонить' : 'Клиенты могут только написать'; };
          show();
          r.addEventListener('click', function () {
            on = !on; show(); r.disabled = true;
            SRV.callRuleSet(sh.id, on ? 'all' : 'none').then(function () { r.disabled = false; toast(on ? 'Клиенты могут звонить по странице «' + sh.name + '».' : 'Звонки по странице «' + sh.name + '» отключены.'); }, function () { on = !on; show(); r.disabled = false; toast('Не сохранилось. Проверьте связь.'); });
          });
          sc.appendChild(r);
          var hr = el('button', 'pv-row cr-hours'); hr.type = 'button'; hr.id = 'cr-hours-' + sh.id;
          var ht = el('span', 'pv-txt'), hv = el('span', ''); ht.appendChild(el('b', '', 'Часы звонков')); ht.appendChild(hv); hr.appendChild(ht); hr.appendChild(el('i', 'cr-go', '›'));
          var hshow = function () { hv.textContent = sh.hours ? hoursText(sh.hours).replace(/^./, function (x) { return x.toUpperCase(); }) : 'Круглосуточно'; hr.hidden = !on; };
          hshow(); r.addEventListener('click', function () { window.setTimeout(hshow, 0); });
          hr.addEventListener('click', function () { editHours(sh, hshow); });
          sc.appendChild(hr);
        });
        b.appendChild(sc);
        b.appendChild(el('p', 'cr-note', 'Звонок по странице дела приходит вам с пометкой, по какой странице звонят.'));
      }
    }).catch(function (e) { wait.remove(); b.appendChild(el('p', 'pv-lead', e && e.noFn ? 'Чтобы эта настройка заработала, выполните в базе файл «48 — кто может звонить».' : 'Не получилось загрузить. Проверьте связь.')); });
  }
  /* ---------- окно «Тихие часы» ---------- */
  function editQuiet(s, done) {
    var a = $('crQuietBox'); if (!a) { a = el('div', 'mn-ask'); a.id = 'crQuietBox'; rl.appendChild(a); }
    a.textContent = ''; a.hidden = false; var card = el('div', 'mn-ask-card cr-hcard'); a.appendChild(card); a.onclick = function (e) { if (e.target === a) { a.hidden = true; } };
    var h = s.quiet, off = !h;
    card.appendChild(el('h3', '', 'Тихие часы')); card.appendChild(el('p', '', 'В это время вам не дозвонятся — только напишут. Сообщения приходят как обычно. Близкие дозваниваются всегда.'));
    var modes = el('div', 'cr-modes'), mOff = el('button', 'cr-mode', 'Выключены'), mOn = el('button', 'cr-mode', 'По часам'); mOff.type = 'button'; mOn.type = 'button'; mOff.id = 'qtOff'; mOn.id = 'qtOn'; modes.appendChild(mOff); modes.appendChild(mOn); card.appendChild(modes);
    var box = el('div', 'cr-hbox'), times = el('div', 'cr-times'), tf = el('input', 'cr-time'), tt = el('input', 'cr-time'); tf.type = 'time'; tt.type = 'time'; tf.id = 'qtFrom'; tt.id = 'qtTo'; tf.value = h ? h.from : '22:00'; tt.value = h ? h.to : '08:00'; tf.setAttribute('aria-label', 'Не звонить с'); tt.setAttribute('aria-label', 'Не звонить до');
    times.appendChild(el('span', '', 'с')); times.appendChild(tf); times.appendChild(el('span', '', 'до')); times.appendChild(tt); box.appendChild(times);
    var quick = el('div', 'cr-quick'); [['22:00', '07:00'], ['23:00', '08:00'], ['00:00', '09:00']].forEach(function (x) { var q = el('button', 'cr-chip', clock(x[0]) + '–' + clock(x[1])); q.type = 'button'; q.addEventListener('click', function () { tf.value = x[0]; tt.value = x[1]; paint(); }); quick.appendChild(q); }); box.appendChild(quick);
    var note = el('p', 'cr-hnote'); note.id = 'qtNote'; box.appendChild(note); card.appendChild(box);
    var save = el('button', 'cl-no-main', 'Сохранить'); save.type = 'button'; save.id = 'qtSave'; var no = el('button', 'cl-no-x', 'Отмена'); no.type = 'button'; no.addEventListener('click', function () { a.hidden = true; }); card.appendChild(save); card.appendChild(no);
    function paint() {
      mOff.classList.toggle('on', off); mOn.classList.toggle('on', !off); box.hidden = off;
      var bad = !off && (!tf.value || !tt.value || tf.value === tt.value);
      note.textContent = off ? '' : (bad ? 'Начало и конец не должны совпадать.' : 'Не звонить с ' + clock(tf.value) + ' до ' + clock(tt.value) + (tf.value > tt.value ? ' следующего дня' : '') + ', каждый день. Время — как на этом устройстве.');
      note.classList.toggle('bad', bad); save.disabled = bad;
    }
    mOff.addEventListener('click', function () { off = true; paint(); }); mOn.addEventListener('click', function () { off = false; paint(); }); tf.addEventListener('input', paint); tt.addEventListener('input', paint);
    save.addEventListener('click', function () {
      if (save.disabled) { return; } save.disabled = true;
      SRV.callQuietSet(off ? '' : tf.value, off ? '' : tt.value, off ? null : myTz()).then(function (r) { s.quiet = r || null; a.hidden = true; done(); toast(s.quiet ? 'Тихие часы: с ' + clock(s.quiet.from) + ' до ' + clock(s.quiet.to) + '.' : 'Тихие часы выключены.'); },
        function () { save.disabled = false; toast('Не сохранилось. Проверьте связь.'); });
    });
    paint();
  }
  /* ---------- страница «Семья и близкие» ---------- */
  var fam = null;
  function family(s, done) {
    if (!fam) {
      fam = el('section', 'ppl pv'); fam.id = 'callFam'; fam.hidden = true;
      var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'cfBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', function () { fam.hidden = true; });
      head.appendChild(back); head.appendChild(el('b', 'ppl-title', 'Семья и близкие')); head.appendChild(el('span', 'ppl-gap')); fam.appendChild(head);
      var body = el('div', 'ppl-body'); body.id = 'cfBody'; fam.appendChild(body); document.body.appendChild(fam);
    }
    var b = $('cfBody'); b.textContent = ''; fam.hidden = false;
    b.appendChild(el('p', 'pv-lead', 'Эти люди дозвонятся вам всегда: и в тихие часы, и ночью. Добавить можно друга или того, на кого вы подписаны. Не больше 20 человек. Сами они об этом не узнают.'));
    var find = el('label', 'dl-find cf-find'); find.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
    var q = el('input'); q.type = 'text'; q.id = 'cfQ'; q.maxLength = 30; q.placeholder = 'Имя или @имя'; q.setAttribute('aria-label', 'Поиск среди друзей и подписок'); q.autocomplete = 'off'; find.appendChild(q); b.appendChild(find);
    var list = el('div', 'cf-list'); list.id = 'cfList'; b.appendChild(list); list.appendChild(el('div', 'ppl-wait', 'Загружаю…'));
    var all = [], isIn = function (id) { return (s.family || []).some(function (p) { return p.id === id; }); };
    var draw = function () {
      list.textContent = ''; var t = (q.value || '').trim().toLowerCase().replace(/^@/, '');
      var rows = all.filter(function (p) { return !t || String(p.name || '').toLowerCase().indexOf(t) >= 0 || String(p.handle || '').toLowerCase().indexOf(t) >= 0; })
        .sort(function (x, y) { return (isIn(y.id) - isIn(x.id)) || String(x.name).localeCompare(String(y.name), 'ru', { sensitivity: 'base' }); });
      if (!all.length) { list.appendChild(el('p', 'pv-lead', 'Пока некого добавить. Сначала найдите близких в приложении и добавьте их в друзья.')); return; }
      if (!rows.length) { list.appendChild(el('p', 'pv-lead', 'Среди друзей и подписок такого нет.')); return; }
      var card = el('div', 'pv-card');
      rows.forEach(function (p) {
        var on = isIn(p.id), r = el('button', 'pv-row cf-row' + (on ? ' on' : '')); r.type = 'button'; r.setAttribute('role', 'switch'); r.setAttribute('aria-checked', on ? 'true' : 'false'); r.setAttribute('data-id', p.id);
        var av = el('span', 'cf-ava'); if (/^https?:/.test(p.photo || '')) { var im = document.createElement('img'); im.src = p.photo; im.alt = ''; av.appendChild(im); } else { av.textContent = String(p.name || p.handle || '?').trim().charAt(0).toUpperCase(); } r.appendChild(av);
        var tx = el('span', 'pv-txt'); tx.appendChild(el('b', '', p.name || '@' + p.handle)); tx.appendChild(el('span', '', on ? 'Дозвонится всегда' : (p.handle ? '@' + p.handle : ''))); r.appendChild(tx); r.appendChild(el('i', 'pv-sw'));
        r.addEventListener('click', function () {
          r.disabled = true;
          SRV.callFamilySet(p.id, !on).then(function (f) { s.family = f || []; done(); draw(); toast(on ? (p.name || 'Человек') + ' — больше не в близких.' : (p.name || 'Человек') + ' дозвонится вам всегда.'); },
            function (e) { r.disabled = false; toast(/20 человек/.test(String(e && e.message)) ? 'В списке уже 20 человек. Сначала уберите кого-нибудь.' : 'Не сохранилось. Проверьте связь.'); });
        });
        card.appendChild(r);
      });
      list.appendChild(card);
    };
    q.addEventListener('input', draw);
    var pageAll = function (id, kind) { var out = [], step = function (off) { return SRV.peopleList(id, kind, '', off).then(function (rows) { out = out.concat(rows || []); return rows && rows.length >= 30 && off < 570 ? step(off + 30) : out; }); }; return step(0); };
    SRV.myId().then(function (id) { return Promise.all([pageAll(id, 'friends'), pageAll(id, 'following')]); }).then(function (r) {
      var by = {}; (s.family || []).forEach(function (p) { by[p.id] = p; });
      r[0].forEach(function (x) { if (x.friend === 'ok') { by[x.id] = by[x.id] || { id: x.id, name: x.name, handle: x.handle, photo: x.photo }; } });
      r[1].forEach(function (x) { if (x.what !== 'shop') { by[x.id] = by[x.id] || { id: x.id, name: x.name, handle: x.handle, photo: x.photo }; } });
      all = Object.keys(by).map(function (k) { return by[k]; }); draw();
    }).catch(function () { list.textContent = ''; list.appendChild(el('p', 'pv-lead', 'Не получилось загрузить. Проверьте связь.')); });
  }
  /* ---------- окно «Часы звонков» ---------- */
  function editHours(sh, done) {
    var a = $('crHours'); if (!a) { a = el('div', 'mn-ask'); a.id = 'crHours'; rl.appendChild(a); }
    a.textContent = ''; a.hidden = false; var card = el('div', 'mn-ask-card cr-hcard'); a.appendChild(card);
    a.onclick = function (e) { if (e.target === a) { a.hidden = true; } };
    var h = sh.hours, all = !h, from = h ? h.from : '09:00', to = h ? h.to : '20:00', days = h ? h.days.slice() : [1, 2, 3, 4, 5, 6, 7];
    card.appendChild(el('h3', '', 'Часы звонков')); card.appendChild(el('p', '', 'Когда клиенты могут звонить по странице «' + sh.name + '». В остальное время они смогут только написать.'));
    var modes = el('div', 'cr-modes'), mAll = el('button', 'cr-mode', 'Круглосуточно'), mSet = el('button', 'cr-mode', 'По часам'); mAll.type = 'button'; mSet.type = 'button'; mAll.id = 'hrAll'; mSet.id = 'hrSet';
    modes.appendChild(mAll); modes.appendChild(mSet); card.appendChild(modes);
    var box = el('div', 'cr-hbox'), times = el('div', 'cr-times');
    var tf = el('input', 'cr-time'), tt = el('input', 'cr-time'); tf.type = 'time'; tt.type = 'time'; tf.id = 'hrFrom'; tt.id = 'hrTo'; tf.value = from; tt.value = to; tf.setAttribute('aria-label', 'Звонки с'); tt.setAttribute('aria-label', 'Звонки до');
    times.appendChild(el('span', '', 'с')); times.appendChild(tf); times.appendChild(el('span', '', 'до')); times.appendChild(tt); box.appendChild(times);
    var quick = el('div', 'cr-quick'); [['09:00', '18:00'], ['09:00', '21:00'], ['10:00', '22:00']].forEach(function (x) { var q = el('button', 'cr-chip', clock(x[0]) + '–' + clock(x[1])); q.type = 'button'; q.addEventListener('click', function () { tf.value = x[0]; tt.value = x[1]; paint(); }); quick.appendChild(q); }); box.appendChild(quick);
    var dw = el('div', 'cr-days'); dw.setAttribute('role', 'group'); dw.setAttribute('aria-label', 'Дни недели'); var db = {};
    [1, 2, 3, 4, 5, 6, 7].forEach(function (d) { var x = el('button', 'cr-day', DAY[d]); x.type = 'button'; x.setAttribute('data-day', d); x.addEventListener('click', function () { var i = days.indexOf(d); if (i >= 0) { days.splice(i, 1); } else { days.push(d); } paint(); }); db[d] = x; dw.appendChild(x); }); box.appendChild(dw);
    var note = el('p', 'cr-hnote'); note.id = 'hrNote'; box.appendChild(note); card.appendChild(box);
    var save = el('button', 'cl-no-main', 'Сохранить'); save.type = 'button'; save.id = 'hrSave'; var no = el('button', 'cl-no-x', 'Отмена'); no.type = 'button'; no.addEventListener('click', function () { a.hidden = true; });
    card.appendChild(save); card.appendChild(no);
    function paint() {
      mAll.classList.toggle('on', all); mSet.classList.toggle('on', !all); box.hidden = all;
      [1, 2, 3, 4, 5, 6, 7].forEach(function (d) { db[d].classList.toggle('on', days.indexOf(d) >= 0); db[d].setAttribute('aria-pressed', days.indexOf(d) >= 0 ? 'true' : 'false'); });
      var bad = !all && (!tf.value || !tt.value || tf.value === tt.value || !days.length);
      note.textContent = all ? '' : (!days.length ? 'Выберите хотя бы один день.' : (tf.value === tt.value ? 'Начало и конец не должны совпадать.' : ('Звонки ' + hoursText({ from: tf.value, to: tt.value, days: days }) + (tf.value > tt.value ? ' следующего дня' : '') + '. Время — как на этом устройстве.')));
      note.classList.toggle('bad', bad); save.disabled = bad;
    }
    mAll.addEventListener('click', function () { all = true; paint(); }); mSet.addEventListener('click', function () { all = false; paint(); });
    tf.addEventListener('input', paint); tt.addEventListener('input', paint);
    save.addEventListener('click', function () {
      if (save.disabled) { return; } save.disabled = true;
      SRV.callHoursSet(sh.id, all ? '' : tf.value, all ? '' : tt.value, all ? [] : days, all ? null : myTz()).then(function (r) {
        sh.hours = r || null; a.hidden = true; done(); can = { man: {}, shop: {} }; canAt = 0;
        toast(sh.hours ? 'Звонки по странице «' + sh.name + '»: ' + hoursText(sh.hours) + '.' : 'Звонки по странице «' + sh.name + '» — круглосуточно.');
      }, function (e) { save.disabled = false; toast(e && e.noFn ? 'Чтобы часы заработали, выполните в базе файл «51 — часы звонков».' : 'Не сохранилось. Проверьте связь.'); });
    });
    paint();
  }
  window.APP_CALL = {
    start: start, to: to, write: write, button: button, rules: rules, hoursText: hoursText, refuse: refuse, able: function () { return ONLINE && CAN; },
    active: function () { return !!c; },
    back: function () { if (noBox && !noBox.hidden) { noBox.hidden = true; return true; } if (fam && !fam.hidden) { fam.hidden = true; return true; } if (rl && !rl.hidden) { var qb = $('crQuietBox'); if (qb && !qb.hidden) { qb.hidden = true; return true; } var hb = $('crHours'); if (hb && !hb.hidden) { hb.hidden = true; return true; } rl.hidden = true; return true; } if ($('call').hidden) { return false; } if (c && !c.out && !c.local) { decline(); } return true; }
  };
}());
