/* Замок приложения: вход по отпечатку пальца или лицу.
   Человек включает его в настройках. Телефон сам проверяет палец или лицо (его встроенная защита),
   приложение получает только ответ «это владелец». Отпечаток и лицо в приложение не попадают и на сервер не уходят.
   Замок привязан к этому устройству и к этой странице. Запасной путь всегда один — выйти и войти по паролю. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, IDLE = 5 * 60 * 1000;   // ушли из приложения дольше 5 минут — замок снова закрыт
  function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { if (v === null) { window.localStorage.removeItem(k); } else { window.localStorage.setItem(k, v); } } catch (e) { /* хранилище закрыто */ } }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function toast(t) { if (window.APP && window.APP.toast) { window.APP.toast(t); } }
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i += 1) { s += String.fromCharCode(a[i]); } return window.btoa(s); }
  function bytes(s) { var b = window.atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i += 1) { a[i] = b.charCodeAt(i); } return a; }
  function rnd(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return a; }

  var page = null, busy = false, away = 0, opened = false;
  function on() { return !!(get('lock.on') && get('lock.id')); }
  function can() {
    if (!window.PublicKeyCredential || !navigator.credentials || !navigator.credentials.create || !window.isSecureContext) { return Promise.resolve(false); }
    try { return window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(function () { return false; }); } catch (e) { return Promise.resolve(false); }
  }

  /* ---------- экран замка ---------- */
  function build() {
    if (page) { return; }
    page = el('section', 'lock-page'); page.id = 'lockPage'; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Приложение закрыто замком');
    var orb = el('div', 'lock-orb'); orb.setAttribute('aria-hidden', 'true');
    orb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M7.5 4.6A8 8 0 0 1 20 11v2.5"/><path d="M4 13v-2a8 8 0 0 1 1.3-4.3"/><path d="M8 20.2c-.6-1.6-1-3.6-1-5.7V11a5 5 0 0 1 10 0v3c0 1.2.1 2.3.4 3.4"/><path d="M12 11v3.5c0 2.2.5 4.3 1.5 6"/><path d="M10 15.5c0 1.8.3 3.6 1 5.2"/></svg>';
    page.appendChild(orb);
    page.appendChild(el('h2', 'lock-title', 'Это вы?'));
    var lead = el('p', 'lock-lead', 'Приложите палец или посмотрите в камеру — и страница откроется.'); lead.id = 'lockLead'; page.appendChild(lead);
    var note = el('p', 'lock-note', ''); note.id = 'lockNote'; note.setAttribute('aria-live', 'polite'); page.appendChild(note);
    var go = el('button', 'big-btn', 'Открыть'); go.type = 'button'; go.id = 'lockGo'; go.addEventListener('click', function () { unlock(); }); page.appendChild(go);
    var pw = el('button', 'lock-link', 'Войти по паролю'); pw.type = 'button'; pw.id = 'lockPass'; pw.addEventListener('click', byPassword); page.appendChild(pw);
    document.body.appendChild(page);
  }
  function show() {
    build(); opened = true; document.documentElement.classList.add('locked');
    page.hidden = false; document.getElementById('lockNote').textContent = '';
  }
  function hide() {
    opened = false; document.documentElement.classList.remove('locked');
    if (page) { page.hidden = true; }
  }
  function note(t) { var n = document.getElementById('lockNote'); if (n) { n.textContent = t || ''; } }

  /* телефон проверяет владельца; здесь только вопрос и ответ */
  function ask() {
    return navigator.credentials.get({ publicKey: {
      challenge: rnd(32), timeout: 60000, userVerification: 'required',
      allowCredentials: [{ type: 'public-key', id: bytes(get('lock.id')), transports: ['internal'] }]
    } });
  }
  function unlock() {
    if (busy) { return; }
    busy = true; note(''); var go = document.getElementById('lockGo'); go.disabled = true;
    var p; try { p = ask(); } catch (e) { p = Promise.reject(e); }
    p.then(function (c) {
      busy = false; go.disabled = false;
      if (!c) { note('Не получилось. Попробуйте ещё раз.'); return; }
      away = 0; hide();
    }).catch(function (e) {
      busy = false; go.disabled = false;
      var n = String((e && e.name) || '');
      /* ключа на устройстве больше нет (сбросили замок экрана, почистили данные): остаётся пароль */
      note(n === 'NotAllowedError' ? 'Проверка отменена. Нажмите «Открыть» и попробуйте ещё раз.' : 'Телефон не смог проверить. Нажмите «Открыть» ещё раз или войдите по паролю.');
    });
  }
  /* запасной путь: выходим со страницы, дальше обычный вход по почте и паролю */
  function byPassword() {
    var b = document.getElementById('lockPass'); b.disabled = true; b.textContent = 'Выходим…';
    var done = function () { put('lock.on', null); put('lock.id', null); try { window.localStorage.setItem('auth.force', 'true'); } catch (e) { /* не важно */ } window.location.replace(window.location.pathname); };
    (window.APP_PUSH && window.APP_PUSH.off ? window.APP_PUSH.off() : Promise.resolve()).then(function () { return SRV.signOut(); }).then(done, done);
  }

  /* ---------- включить и выключить ---------- */
  function enable() {
    return can().then(function (ok) {
      if (!ok) { var x = new Error('На этом устройстве нет отпечатка или распознавания лица, либо они не настроены в телефоне.'); x.none = true; throw x; }
      return Promise.all([SRV.myId(), SRV.myLogin ? SRV.myLogin() : Promise.resolve({ email: '' })]);
    }).then(function (r) {
      var uid = r[0], mail = (r[1] && r[1].email) || 'Моя страница';
      if (!uid) { throw new Error('Сначала войдите на свою страницу.'); }
      return navigator.credentials.create({ publicKey: {
        challenge: rnd(32), rp: { name: 'DaiFu' },
        user: { id: rnd(16), name: mail, displayName: mail },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60000, attestation: 'none'
      } }).then(function (c) {
        if (!c || !c.rawId) { throw new Error('Телефон не создал ключ.'); }
        put('lock.id', b64(c.rawId)); put('lock.on', uid); return true;
      });
    });
  }
  function disable() { put('lock.on', null); put('lock.id', null); }

  /* ---------- когда закрывать ---------- */
  function start() {
    if (!on()) { return; }
    show();
    /* замок чужой страницы или гостя ничего не охраняет — снимаем */
    if (SRV && SRV.myId) {
      SRV.myId().then(function (uid) {
        if (!on()) { return; }
        if (!uid || uid !== get('lock.on')) { disable(); hide(); return; }
        window.setTimeout(function () { if (opened && !busy) { unlock(); } }, 350);   // сразу спрашиваем; не вышло — есть кнопка
      }).catch(function () { /* нет связи: замок остаётся, откроют кнопкой */ });
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { away = Date.now(); return; }
    if (!on() || opened || !away) { return; }
    if (window.APP_CALL && window.APP_CALL.active && window.APP_CALL.active()) { return; }   // разговор не прерываем
    if (Date.now() - away >= IDLE) { show(); window.setTimeout(function () { if (opened && !busy) { unlock(); } }, 350); }
  });

  window.APP_LOCK = { on: on, can: can, enable: enable, disable: disable, open: function () { return opened; }, _show: show, _idle: function (ms) { IDLE = ms; } };
  start();
}());
