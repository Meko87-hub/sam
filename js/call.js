/* Звонок и видеозвонок. Голос и видео идут напрямую между телефонами (WebRTC),
   сервер только передаёт короткие служебные сигналы «звоню / ответил / положил трубку».
   Входящий звонок слышен, пока приложение открыто. Звонить можно тем, с кем уже есть переписка. */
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
    var ch = window.APP_CHAT && window.APP_CHAT.chatWith(m.from.id);
    if (!ch) { if (window.APP_CHAT) { window.APP_CHAT.reload().then(function () { if (window.APP_CHAT.chatWith(m.from.id)) { onInbox(m); } }); } return; }
    if (c) { tell(m.id, { t: 'busy' }); return; }             // уже разговариваем
    incoming(m, ch);
  }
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
    document.documentElement.classList.add('in-call');
  }
  function status(t) { $('callStatus').textContent = t; }
  function hide() { $('call').hidden = true; $('callRemote').srcObject = null; $('callSelf').srcObject = null; $('callAudio').srcObject = null; document.documentElement.classList.remove('in-call'); }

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
    if (m.t === 'hangup' || m.t === 'cancel') { finish(false, c.live ? 'Звонок завершён' : (c.out ? '' : 'Звонок отменён')); return; }
    if (m.t === 'ice' && m.c) { addIce(m.c); return; }
    if (c.out) {
      if (m.t === 'busy') { status('Занято'); finish(true, 'Собеседник сейчас разговаривает.', true); return; }
      if (m.t === 'decline') { status('Отклонено'); finish(true, '', true); return; }
      if (m.t === 'accept' && !c.pc) {
        window.clearInterval(c.ringer); stopTone(); status('Соединяем…'); c.accepted = true; noLink(); peer();
        c.pc.createOffer().then(function (o) { return c.pc.setLocalDescription(o); }).then(function () { send(c.ch, { t: 'offer', sdp: c.pc.localDescription.sdp }); });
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
  function start(chatInfo, video) {
    if (!ONLINE) { toast('В режиме показа звонки выключены.'); return; }
    if (!CAN) { toast('Этот браузер не умеет звонить. Обновите Chrome.'); return; }
    if (c) { toast('Вы уже разговариваете.'); return; }
    if (!chatInfo || !chatInfo.other) { return; }
    if (chatInfo.blocked) { toast('Вы заблокировали этого человека.'); return; }
    var other = chatInfo.other;
    c = { id: rid(), out: true, video: !!video, other: other, chat: chatInfo.id, facing: 'user' };
    show(other, video, false); status(video ? 'Видеозвонок… запрашиваем камеру' : 'Запрашиваем микрофон…');
    media(video).then(function (stream) {
      if (!c) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      c.local = stream; if (video) { $('callSelf').srcObject = stream; }
      status('Звоним…'); tone('out');
      return joinCall(c.id, onCallMsg).then(function (ch) {
        if (!c) { SRV.unchannel(ch); return; }
        c.ch = ch;
        SRV.notify(c.chat, 'call', { video: c.video });   // если у собеседника СЭМ закрыт — телефон зазвонит уведомлением
        var box = SRV.channel('ring-' + other.id); c.box = box;
        return SRV.myId().then(function (me) {
          var card = window.APP_ME ? window.APP_ME.card() : {};
          var ring = { t: 'ring', id: c.id, video: c.video, from: { id: me, name: card.name || '', handle: card.handle || '', photo: card.photo && card.photo.length < 60000 ? card.photo : '' } };
          box.on('broadcast', { event: 'm' }, function () {}).subscribe(function (st) {
            if (st !== 'SUBSCRIBED' || !c) { return; }
            send(box, ring); c.ringer = window.setInterval(function () { if (c && !c.pc) { send(box, ring); } }, 3000);
          });
          c.timeout = window.setTimeout(function () { if (c && !c.live) { status('Не отвечает'); send(c.ch, { t: 'cancel' }); finish(true, 'Не отвечает. Мы оставили в переписке пропущенный звонок.', true); } }, RING_MS);
        });
      });
    }).catch(function (e) {
      finish(false, /denied|NotAllowed|Permission/i.test(String(e && (e.name || e.message))) ? (video ? 'Нет доступа к камере или микрофону. Разрешите их в настройках браузера.' : 'Нет доступа к микрофону. Разрешите его в настройках браузера.') : 'Не получилось позвонить.');
    });
  }
  /* ---------- входящий ---------- */
  function incoming(m, ch) {
    c = { id: m.id, out: false, video: !!m.video, other: Object.assign({}, ch.other, { photo: m.from.photo || ch.other.photo }), chat: ch.id, facing: 'user' };
    show(c.other, c.video, true); status(c.video ? 'Входящий видеозвонок' : 'Входящий звонок'); tone('in');
    c.chReady = joinCall(m.id, onCallMsg).then(function (chn) { if (!c || c.id !== m.id) { SRV.unchannel(chn); return null; } c.ch = chn; return chn; });
    c.timeout = window.setTimeout(function () { if (c && c.id === m.id && !c.local) { finish(false, ''); } }, RING_MS + 4000);
  }
  function answer() {
    if (!c || c.out || c.local) { return; }
    stopTone(); $('callIn').hidden = true; $('callBar').hidden = false; status('Соединяем…');
    media(c.video).then(function (stream) {
      if (!c) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      c.local = stream; if (c.video) { $('callSelf').srcObject = stream; } c.accepted = true; noLink();
      var k = c; k.chReady.then(function () { if (c === k) { send(k.ch, { t: 'accept' }); } });
    }).catch(function () { send(c.ch, { t: 'decline' }); finish(false, 'Нет доступа к микрофону. Разрешите его в настройках браузера.'); });
  }
  function decline() { if (!c) { return; } send(c.ch, { t: 'decline' }); finish(false, ''); }

  /* ---------- конец ---------- */
  function finish(silentSend, text, missed) {
    if (!c) { return; }
    var k = c; c = null;
    if (!silentSend) { send(k.ch, { t: k.live || k.local || k.out ? 'hangup' : 'cancel' }); }
    stopTone(); if (k.live || k.out) { tone('end'); }
    window.clearInterval(k.ringer); window.clearInterval(k.tick); window.clearTimeout(k.timeout); window.cancelAnimationFrame(meterRaf);
    if (k.pc) { try { k.pc.close(); } catch (e) { /* уже закрыт */ } }
    if (k.local) { k.local.getTracks().forEach(function (t) { t.stop(); }); }
    window.setTimeout(function () { SRV.unchannel(k.ch); SRV.unchannel(k.box); }, 600);
    $('call').classList.add('ending');
    /* запись в переписке делает тот, кто звонил: длительность или «пропущенный» */
    if (k.out && window.APP_CHAT) {
      if (k.live) { window.APP_CHAT.logCall(k.chat, { video: k.video, dur: Math.round((Date.now() - k.at) / 1000) }); }
      else if (missed) { window.APP_CHAT.logCall(k.chat, { video: k.video, missed: true }); }
    }
    window.setTimeout(function () { $('call').classList.remove('ending'); hide(); if (text) { toast(text); } }, k.live ? 900 : 500);
  }

  /* ---------- кнопки ---------- */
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
  function btn(id, video) { var b = $(id); if (!b) { return; } b.addEventListener('click', function () { var cur = window.APP_CHAT && window.APP_CHAT.current(); if (cur) { start(cur, video); } }); }
  btn('chCall', false); btn('chVideo', true);
  window.addEventListener('beforeunload', function () { if (c) { send(c.ch, { t: 'hangup' }); } });
  if (!CAN) { ['chCall', 'chVideo'].forEach(function (id) { if ($(id)) { $(id).hidden = true; } }); }
  if (ONLINE && CAN) { window.setTimeout(listen, 1500); window.addEventListener('sam:auth', function () { if (inbox) { SRV.unchannel(inbox); inbox = null; } listen(); }); }
  window.APP_CALL = {
    start: start,
    active: function () { return !!c; },
    back: function () { if ($('call').hidden) { return false; } if (c && !c.out && !c.local) { decline(); } return true; }
  };
}());
