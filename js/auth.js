/* Вход и регистрация, «Пригласить друга», QR-код и сканер.
   Человек может пользоваться приложением гостем. Вход по номеру или почте привязывает к этой же учётной записи
   номер или почту: страница, чаты и купоны остаются, а на новом телефоне по тому же номеру открывается та же запись.
   Страну берём из кода номера, город человек выбирает сам. По адресу в интернете место не определяем никогда:
   приложение должно одинаково работать и через VPN. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function get(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function put(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* нет места */ } }

  /* ---------- страны и коды ---------- */
  /* n — как в справочнике мест; len — сколько цифр после кода; trunk — местная цифра в начале, которую убираем (8, 0); reg — валюта и цены */
  var CC = [
    { n: 'Туркменистан', f: '🇹🇲', c: '993', len: [8], trunk: '8', reg: 'tm', ex: '65 12 34 56' },
    { n: 'Россия', f: '🇷🇺', c: '7', len: [10], trunk: '8', reg: 'ru', ex: '912 345 67 89' },
    { n: 'Казахстан', f: '🇰🇿', c: '7', len: [10], trunk: '8', reg: 'kz', ex: '701 234 56 78', kz: true },
    { n: 'Узбекистан', f: '🇺🇿', c: '998', len: [9], trunk: '', reg: 'uz', ex: '90 123 45 67' },
    { n: 'Азербайджан', f: '🇦🇿', c: '994', len: [9], trunk: '0', reg: 'az', ex: '50 123 45 67' },
    { n: 'Турция', f: '🇹🇷', c: '90', len: [10], trunk: '0', reg: '', ex: '532 123 45 67' },
    { n: 'Кыргызстан', f: '🇰🇬', c: '996', len: [9], trunk: '0', reg: 'kg', ex: '700 123 456' },
    { n: 'Таджикистан', f: '🇹🇯', c: '992', len: [9], trunk: '', reg: 'tj', ex: '90 123 45 67' },
    { n: 'Беларусь', f: '🇧🇾', c: '375', len: [9], trunk: '80', reg: 'by', ex: '29 123 45 67' },
    { n: 'Армения', f: '🇦🇲', c: '374', len: [8], trunk: '0', reg: 'am', ex: '77 123 456' },
    { n: 'Грузия', f: '🇬🇪', c: '995', len: [9], trunk: '0', reg: '', ex: '555 12 34 56' },
    { n: 'ОАЭ', f: '🇦🇪', c: '971', len: [9], trunk: '0', reg: '', ex: '50 123 4567' },
    { n: 'Другая страна', f: '🌍', c: '', len: [6, 7, 8, 9, 10, 11, 12, 13, 14], trunk: '', reg: '', ex: '+44 7700 900123', other: true }
  ];
  function byName(n) { return CC.filter(function (x) { return x.n === n; })[0] || null; }
  /* По номеру с плюсом находит страну: самый длинный подходящий код; +7 с 6 или 7 дальше — Казахстан. */
  function detect(digits) {
    var best = null;
    CC.forEach(function (x) { if (x.c && digits.indexOf(x.c) === 0 && (!best || x.c.length > best.c.length)) { best = x; } });
    if (best && best.c === '7') { best = /^7[67]/.test(digits) ? byName('Казахстан') : byName('Россия'); }
    return best;
  }
  /* Полный номер в виде +99365123456 или '' если номер неполный. */
  function fullPhone() {
    var raw = $('auPhone').value.trim(), d = raw.replace(/\D/g, '');
    if (raw.charAt(0) === '+' || cc.other) { return /^[1-9]\d{6,14}$/.test(d) ? '+' + d : ''; }
    if (cc.trunk && d.indexOf(cc.trunk) === 0 && d.length === cc.len[0] + cc.trunk.length) { d = d.slice(cc.trunk.length); }
    if (d.indexOf(cc.c) === 0 && d.length === cc.c.length + cc.len[0]) { d = d.slice(cc.c.length); }
    return cc.len.indexOf(d.length) >= 0 ? '+' + cc.c + d : '';
  }
  /* Причина отказа словами сервера: по ней видно, что чинить. Нет ответа совсем — значит, нет связи. */
  function why(e) {
    var m = String((e && e.message) || ''), c = String((e && e.code) || '');
    if (!m || /failed to fetch|networkerror|load failed|network request/i.test(m)) { return ' Нет связи с сервером.'; }
    return ' Сервер ответил: ' + (c ? c + ' — ' : '') + m.slice(0, 140);
  }
  function pretty(ph) { var c = detect(ph.slice(1)), rest = c ? ph.slice(1 + c.c.length) : ph.slice(1); return (c ? '+' + c.c + ' ' : '+') + rest.replace(/(\d{2,3})(?=(\d{2})+$)/g, '$1 ').trim(); }

  /* ---------- состояние ---------- */
  var reg = false, method = 'phone', cc = CC[0], sent = null, againTimer = null, place = { country: '', region: '', city: '', otherCountry: false, otherCity: false }, pendingOk = null;
  function refresh() { if (!ONLINE) { return Promise.resolve(false); } return SRV.registered().then(function (r) { reg = r; if (r) { recall(); } return r; }); }
  /* Страна сменилась — цены по умолчанию считаем в новой валюте: прежний выбор относился к прежней стране. */
  function setLand(country, was) {
    var R = window.APP_REGION; if (!R || !country) { return; } R.land(country);
    if (was && was !== country) { try { window.localStorage.removeItem('ads.cur'); window.localStorage.removeItem('biz.cur'); } catch (e) { /* закрыто */ } }
  }
  /* Вошли на новом устройстве: страна и город берутся из учётной записи, заново их не спрашиваем. */
  var asked = false;
  function recall() {
    if (asked || get('me.place', null) || !SRV.accountPlace) { return; } asked = true;
    SRV.accountPlace().then(function (p) { if (!p || !p.country || get('me.place', null)) { return; } put('me.place', p); setLand(p.country, ''); }).catch(function () { asked = false; });
  }

  /* ---------- окно входа ---------- */
  function step(id) { ['auStart', 'auLogin', 'auPass', 'auCode', 'auPlace', 'auPerm'].forEach(function (s) { $(s).hidden = s !== id; }); $('auth').scrollTop = 0; }
  function drawCc() { $('auCc').textContent = cc.f + (cc.c ? ' +' + cc.c : ' +'); $('auPhone').placeholder = cc.other ? cc.ex : cc.ex; check(); }
  function setMethod(m) {
    method = m; Array.prototype.forEach.call($('auTabs').children, function (b) { var on = b.getAttribute('data-m') === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('auPhoneBox').hidden = m !== 'phone'; $('auEmail').hidden = m !== 'email'; note(''); check();
    window.setTimeout(function () { (m === 'phone' ? $('auPhone') : $('auEmail')).focus(); }, 60);
  }
  function emailOk() { return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test($('auEmail').value.trim()); }
  function value() { return method === 'phone' ? fullPhone() : (emailOk() ? $('auEmail').value.trim().toLowerCase() : ''); }
  function check() { $('auGo').disabled = !value() || !$('auTerms').checked; }
  function note(t, bad) { $('auNote').textContent = t || ''; $('auNote').classList.toggle('warn', !!bad); }
  function open(opts) {
    if (!ONLINE) { toast('В режиме показа вход выключен.'); return; }
    opts = opts || {}; put('auth.seen', true);
    var inv = get('invite.from', null);
    $('auInv').hidden = !inv; if (inv) { $('auInv').textContent = 'Вас пригласил(а) @' + inv.h + '. Зарегистрируйтесь — и вы будете на связи.'; }
    $('auTitle').textContent = reg ? 'Номер и место' : 'Добро пожаловать в ДайФу';
    /* Повседневный экран — вход по почте и паролю. Регистрация: по кнопке «Создать страницу», по приглашению друга,
       и когда человек уже вошёл и добавляет номер. */
    var join = !!opts.join || reg || (!!inv && !get('auth.mail', ''));
    $('auth').classList.toggle('now', document.documentElement.classList.contains('au-wait'));
    $('auth').hidden = false; document.documentElement.classList.add('au-open'); unwait();
    if (opts.place) { step('auPlace'); drawPlace(); }
    else if (join) {
      step('auStart'); setMethod(reg ? method : 'email');
      /* с сайта: там обещано «хватит почты», поэтому вкладку «Телефон» не показываем (СМС пока не подключены) */
      $('auTabs').hidden = JOIN && !reg; if (JOIN && !reg) { $('auLead').textContent = 'Укажите почту. Пришлём код, потом придумаете пароль.'; }
    }
    else { showLogin(); }
  }
  function unwait() { document.documentElement.classList.remove('au-wait'); }
  function close() { unwait(); $('auth').hidden = true; $('auCcList').hidden = true; window.clearInterval(againTimer); document.documentElement.classList.remove('au-open'); }
  /* Список стран для кода номера */
  function openCc() {
    var box = $('auCcList'); box.textContent = '';
    CC.forEach(function (x) {
      var b = el('button', 'au-ccrow' + (x === cc ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'option');
      b.appendChild(el('span', 'au-flag', x.f)); b.appendChild(el('span', 'au-ccn', x.n)); b.appendChild(el('span', 'au-ccc', x.c ? '+' + x.c : 'свой код'));
      b.addEventListener('click', function () { cc = x; box.hidden = true; if (x.other && $('auPhone').value.charAt(0) !== '+') { $('auPhone').value = '+'; } drawCc(); $('auPhone').focus(); });
      box.appendChild(b);
    });
    box.hidden = false;
  }
  /* Номер вставили целиком с плюсом: страна выбирается сама */
  function onPhone() {
    var raw = $('auPhone').value, d = raw.replace(/\D/g, '');
    if (raw.trim().charAt(0) === '+' && d.length >= 3) { var c = detect(d); if (c && c !== cc && !(cc.c === c.c && c.c !== '7')) { cc = c; drawCc(); } }
    note(''); check();
  }
  function startCode() {
    var v = value(); if (!v) { return; }
    $('auGo').disabled = true; note('Отправляем код…');
    accept().then(function () { return SRV.authStart(method, v); }).then(function (r) {
      if (r.mode === 'exists') {
        /* такая почта уже есть: ведём на вход по паролю */
        check(); note(''); $('auLEmail').value = v; showLogin();
        lnote('Страница с этой почтой уже есть. Введите пароль или нажмите «Забыли пароль?».'); return;
      }
      sent = { kind: method, value: v, mode: r.mode };
      $('auSent').textContent = (method === 'phone' ? 'Код отправлен в СМС на ' + pretty(v) : 'Код отправлен на почту ' + v) + (r.mode === 'login' ? '. Этот ' + (method === 'phone' ? 'номер' : 'адрес') + ' уже зарегистрирован: войдём в ту же страницу.' : '.');
      $('auBack').textContent = method === 'phone' ? 'Изменить номер' : 'Изменить почту';
      $('auOtp').value = ''; $('auCodeNote').textContent = ''; $('auCheck').disabled = true; step('auCode'); timer(); window.setTimeout(function () { $('auOtp').focus(); }, 80);
    }).catch(function (e) {
      check();
      if (e.noProvider) {
        /* SMS или почта ещё не подключены к серверу: запоминаем контакт и идём дальше, подтвердим позже */
        pendingOk = { kind: method, value: v }; put('auth.pending', pendingOk);
        place.country = place.country || (method === 'phone' && !cc.other ? cc.n : '');
        step('auPlace'); drawPlace();
        $('auOk').hidden = false; $('auOk').textContent = (method === 'phone' ? 'Номер сохранён' : 'Почта сохранена') + '. Подтверждение кодом включится чуть позже.';
        return;
      }
      note(e.wait ? 'Слишком часто. Подождите минуту и попробуйте снова.' : (/invalid|format/i.test(e.message) ? (method === 'phone' ? 'Проверьте номер.' : 'Проверьте адрес почты.') : 'Не получилось отправить код.' + why(e)), true);
    });
  }
  function timer() {
    var left = 60, b = $('auAgain'); b.disabled = true; window.clearInterval(againTimer);
    function tick() { b.textContent = left > 0 ? 'Отправить ещё раз через ' + left + ' с' : 'Отправить код ещё раз'; b.disabled = left > 0; left -= 1; if (left < -1) { window.clearInterval(againTimer); } }
    tick(); againTimer = window.setInterval(tick, 1000);
  }
  function verify() {
    var code = $('auOtp').value.replace(/\D/g, ''); if (code.length !== 6 || !sent) { return; }
    $('auCheck').disabled = true; $('auCodeNote').textContent = 'Проверяем…'; $('auCodeNote').classList.remove('warn');
    SRV.authVerify(sent.kind, sent.value, code, sent.mode).then(function (r) {
      reg = true; put('auth.pending', null); pendingOk = null;
      if (r.mode === 'login') {
        /* просили новый пароль: сначала он, потом своя страница */
        if (sent.reset) { askPass(true, function () { $('auPNote').textContent = 'Пароль сохранён. Открываем вашу страницу…'; restart(); }); return; }
        /* вошли в уже существующую запись: перезапускаем приложение с её данными */
        $('auCodeNote').textContent = 'Готово! Открываем вашу страницу…';
        restart(); return;
      }
      place.country = place.country || (sent.kind === 'phone' ? ((detect(sent.value.slice(1)) || {}).n || '') : '');
      if (place.country === 'Другая страна') { place.country = ''; }
      $('auOk').hidden = false; $('auOk').textContent = sent.kind === 'phone' ? 'Номер подтверждён ✓' : 'Почта подтверждена ✓';
      /* почта подтверждена: придумываем пароль, потом место. По номеру пароль появится вместе с СМС. */
      if (sent.kind === 'email') { askPass(false, function () { step('auPlace'); drawPlace(); }); return; }
      step('auPlace'); drawPlace();
    }).catch(function (e) {
      $('auCheck').disabled = false; $('auCodeNote').classList.add('warn');
      $('auCodeNote').textContent = /expired|invalid|token/i.test(e.message) ? 'Код не подошёл или устарел. Проверьте цифры или отправьте новый.' : 'Не получилось проверить.' + why(e);
    });
  }
  /* ---------- пароль ---------- */
  var passNext = null, passMail = '';
  /* вошли в существующую страницу: убираем чужие данные с устройства и открываем приложение заново */
  function restart() {
    try { ['me.profile', 'me.saved', 'feed.likes'].forEach(function (k) { window.localStorage.removeItem(k); }); } catch (e) { /* не важно */ }
    window.setTimeout(function () { window.location.reload(); }, 700);
  }
  function passOk(v) { return v.length >= 8 && /[A-Za-zА-Яа-яЁё]/.test(v) && /\d/.test(v); }
  function askPass(fresh, next) {
    passNext = next;
    $('auPTitle').textContent = fresh ? 'Новый пароль' : 'Придумайте пароль';
    $('auPUser').value = (sent && sent.kind === 'email' && sent.value) || ''; $('auPNew').value = ''; $('auPNew').type = 'password'; $('auPNote').textContent = ''; $('auPNote').classList.remove('warn'); $('auPGo').disabled = true;
    step('auPass'); window.setTimeout(function () { $('auPNew').focus(); }, 80);
  }
  function savePass() {
    var v = $('auPNew').value; if (!passOk(v)) { return; }
    $('auPGo').disabled = true; $('auPNote').classList.remove('warn'); $('auPNote').textContent = 'Сохраняем…';
    SRV.passSet(v).then(function () {
      var m = $('auPUser').value; if (m) { put('auth.mail', m); if (CAN_KEEP) { try { navigator.credentials.store(new window.PasswordCredential({ id: m, password: v, name: m })).catch(function () {}); } catch (e) { /* не важно */ } } }
      $('auPNote').textContent = ''; var n = passNext; passNext = null; if (n) { n(); }
    }).catch(function (e) {
      /* тот же пароль, что и был: он уже действует, идём дальше */
      if (e.same) { $('auPNote').textContent = ''; var n = passNext; passNext = null; if (n) { n(); } return; }
      $('auPGo').disabled = false; $('auPNote').classList.add('warn');
      $('auPNote').textContent = e.weak ? 'Пароль слишком простой. Сделайте его длиннее или добавьте знаки.' : (e.again ? 'Сервер просит подтвердить почту ещё раз. Выйдите на шаг назад и запросите новый код.' : 'Пароль не сохранился.' + why(e));
    });
  }
  /* вход по почте и паролю */
  function mailOk(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v); }
  function lmail() { return $('auLEmail').value.trim().toLowerCase(); }
  function lnote(t, bad) { $('auLNote').textContent = t || ''; $('auLNote').classList.toggle('warn', !!bad); }
  function lcheck() { $('auLGo').disabled = !mailOk(lmail()) || $('auLPass').value.length < 6; }
  /* «Запомнить пароль»: почту помним сами, пароль отдаём на хранение телефону (его хранилище паролей под замком),
     в самом приложении пароль не лежит. Где такого хранилища нет, телефон предложит сохранить пароль сам. */
  var CAN_KEEP = !!(window.PasswordCredential && navigator.credentials && navigator.credentials.store);
  function keepSave(m, pw) {
    if (!$('auKeep').checked) { put('auth.mail', null); return Promise.resolve(); }
    put('auth.mail', m);
    if (!CAN_KEEP) { return Promise.resolve(); }
    try { return navigator.credentials.store(new window.PasswordCredential({ id: m, password: pw, name: m })).catch(function () {}); } catch (e) { return Promise.resolve(); }
  }
  function showLogin() {
    if (!$('auLEmail').value) { $('auLEmail').value = emailOk() ? $('auEmail').value.trim() : get('auth.mail', ''); }
    $('auLPass').value = ''; $('auLPass').type = 'password'; lnote(''); lcheck(); step('auLogin');
  }
  function doLogin() {
    var m = lmail(), pw = $('auLPass').value; if (!mailOk(m) || pw.length < 6) { return; }
    $('auLGo').disabled = true; lnote('Входим…');
    SRV.passLogin(m, pw).then(function () {
      reg = true; put('auth.pending', null); lnote('Готово! Открываем вашу страницу…');
      keepSave(m, pw).then(restart, restart);
    }).catch(function (e) {
      lcheck();
      lnote(e.bad ? 'Почта или пароль не подошли. Проверьте их или нажмите «Забыли пароль?».' : (e.wait ? 'Слишком много попыток. Подождите минуту.' : 'Войти не получилось.' + why(e)), true);
    });
  }
  /* код на почту, потом новый пароль. mail — своя почта (из настроек) или та, что в поле входа */
  function forgot(mail) {
    var m = mail || lmail();
    if (!mailOk(m)) { lnote('Сначала введите почту своей страницы.', true); $('auLEmail').focus(); return; }
    $('auForgot').disabled = true; lnote('Отправляем код…');
    SRV.passCode(m).then(function () {
      $('auForgot').disabled = false; lnote('');
      sent = { kind: 'email', value: m, mode: 'login', reset: true }; passMail = m;
      $('auSent').textContent = 'Код отправлен на почту ' + m + '. После него вы зададите новый пароль.';
      $('auBack').textContent = 'Назад';
      $('auOtp').value = ''; $('auCodeNote').textContent = ''; $('auCheck').disabled = true; step('auCode'); timer(); window.setTimeout(function () { $('auOtp').focus(); }, 80);
    }).catch(function (e) {
      $('auForgot').disabled = false;
      lnote(e.none ? 'Страницы с такой почтой нет. Проверьте адрес или создайте страницу.' : (e.wait ? 'Слишком часто. Подождите минуту и попробуйте снова.' : 'Не получилось отправить код.' + why(e)), true);
    });
  }
  /* из настроек: задать или сменить пароль своей страницы */
  function password() {
    if (!ONLINE) { toast('В режиме показа вход выключен.'); return; }
    SRV.myLogin().then(function (me) {
      if (!me.email) { toast('Пароль доступен для страницы с почтой.'); return; }
      $('auLEmail').value = me.email; $('auLPass').value = ''; lnote(''); step('auLogin');
      $('auth').hidden = false; document.documentElement.classList.add('au-open');
      forgot(me.email);
    });
  }
  /* ---------- место ---------- */
  function chips(box, list, cur, pick) {
    box.textContent = '';
    list.forEach(function (n) { var b = el('button', 'au-chip' + (n === cur ? ' on' : ''), n); b.type = 'button'; b.addEventListener('click', function () { pick(n); }); box.appendChild(b); });
  }
  function drawPlace() {
    var P = window.APP_PLACE, list = P.countries().concat(['Другая страна']);
    if (place.country && list.indexOf(place.country) < 0) { place.otherCountry = true; $('auCountryOther').value = place.country; place.country = ''; }
    chips($('auCountry'), list, place.otherCountry ? 'Другая страна' : place.country, function (n) {
      place.otherCountry = n === 'Другая страна'; place.country = place.otherCountry ? '' : n; place.region = ''; place.city = ''; place.otherCity = false;
      drawPlace(); if (place.otherCountry) { $('auCountryOther').focus(); }
    });
    $('auCountryOther').hidden = !place.otherCountry;
    var regs = !place.otherCountry && place.country ? P.regions(place.country) : [];
    $('auRegL').hidden = !regs.length; $('auRegion').hidden = !regs.length;
    chips($('auRegion'), regs, place.region, function (n) { place.region = n; place.city = ''; place.otherCity = false; drawPlace(); });
    var showCity = place.otherCountry || (!!place.country && (!regs.length || !!place.region));
    var cities = showCity && !place.otherCountry ? P.cities(place.country, place.region) : [];
    $('auCityL').hidden = !showCity; $('auCity').hidden = !cities.length;
    chips($('auCity'), cities.length ? cities.concat(['Другой']) : [], place.otherCity ? 'Другой' : place.city, function (n) {
      place.otherCity = n === 'Другой'; place.city = place.otherCity ? '' : n; drawPlace(); if (place.otherCity) { $('auCityOther').focus(); }
    });
    $('auCityOther').hidden = !(showCity && (place.otherCity || !cities.length));
    doneCheck();
  }
  function chosen() {
    var country = place.otherCountry ? $('auCountryOther').value.trim() : place.country;
    var city = $('auCityOther').hidden ? place.city : $('auCityOther').value.trim();
    return { country: country, city: city };
  }
  function doneCheck() { var c = chosen(); $('auDone').disabled = !(c.city && c.country); }
  function done() {
    var ch = chosen(), city = ch.city, country = ch.country;
    if (!city || !country) { return; }
    var p = { country: country, region: place.region, city: city };
    var was = (get('me.place', null) || {}).country || ''; put('me.place', p);
    setLand(country, was);
    if (window.APP_ME && window.APP_ME.setCity) { window.APP_ME.setCity(city); }
    var contact = sent || pendingOk || {};
    $('auDone').disabled = true;
    SRV.accountSave({ country: country, region: place.region, city: city, phone: contact.kind === 'phone' ? contact.value : '', email: contact.kind === 'email' ? contact.value : '' })
      .catch(function (e) { if (e && e.noFn) { return null; } throw e; })
      .then(function () { return permOpen(); }).then(function (open) { if (open) { askPerm(finish); } else { finish(); } })
      .catch(function () { $('auDone').disabled = false; toast('Нет связи с сервером. Место не сохранено — попробуйте ещё раз.'); });
  }
  function finish() {
        close(); claim(); window.dispatchEvent(new Event('sam:auth'));
        if (window.APP_ME && !window.APP_ME.ready()) { toast('Последний шаг: имя и @имя, по которому вас найдут друзья.'); window.APP_ME.edit(); }
        else { toast(reg ? 'Готово! Ваша страница защищена.' : 'Готово! Место сохранено.'); }
  }

  /* ---------- разрешения устройства: один раз после регистрации ----------
     Каждое разрешение даёт сам телефон. Отказ ничего не ломает: функция попросит снова, когда понадобится. */
  function needPerm() { return !get('perm.asked', false) && (!navigator.webdriver || get('auth.test', false)); }
  /* Спрашивать ли вообще: если телефон уже знает ответ по каждому пункту (разрешено или запрещено), окно не показываем.
     Так человек видит его один раз на устройстве, а не после каждого входа. */
  function permOpen() {
    if (!needPerm()) { return Promise.resolve(false); }
    var q = function (name) { return navigator.permissions && navigator.permissions.query ? navigator.permissions.query({ name: name }).then(function (r) { return r.state; }, function () { return 'prompt'; }) : Promise.resolve('prompt'); };
    return Promise.all([q('microphone'), q('camera')]).then(function (r) {
      var push = window.Notification ? Notification.permission : 'denied';
      var open = r[0] === 'prompt' || r[1] === 'prompt' || push === 'default';
      if (!open) { put('perm.asked', true); }
      return open;
    });
  }
  var permNext = null, PERM_ON = { granted: 1 }, PST = {};
  function pmark(k, st) {
    PST[k] = st; var row = document.querySelector('.au-pm[data-p="' + k + '"]'); if (!row) { return; }
    row.className = 'au-pm ' + (st || ''); row.querySelector('em').textContent = st === 'granted' ? 'Разрешено' : (st === 'denied' ? 'Выключено' : (st === 'wait' ? 'Спрашиваем…' : (st === 'none' ? 'Нет на устройстве' : '')));
  }
  function pquery(name, k) {
    if (!navigator.permissions || !navigator.permissions.query) { return; }
    navigator.permissions.query({ name: name }).then(function (r) { if (r.state !== 'prompt') { pmark(k, r.state); } }).catch(function () { /* браузер не сообщает */ });
  }
  function askPerm(next) {
    permNext = next || null; PST = {}; ['mic', 'cam', 'push'].forEach(function (k) { pmark(k, ''); });
    pquery('microphone', 'mic'); pquery('camera', 'cam'); if (window.Notification) { pmark('push', Notification.permission === 'granted' ? 'granted' : (Notification.permission === 'denied' ? 'denied' : '')); } else { pmark('push', 'none'); }
    $('auPermNote').textContent = ''; $('auPermGo').disabled = false; $('auPermGo').textContent = 'Разрешить'; $('auPermSkip').hidden = false;
    if ($('auth').hidden) { $('auth').hidden = false; document.documentElement.classList.add('au-open'); }
    step('auPerm');
  }
  /* Микрофон и камеру спрашиваем вместе: телефон показывает один вопрос на оба. Место — позже, когда понадобится. */
  function media() {
    var needMic = PST.mic !== 'granted', needCam = PST.cam !== 'granted';
    if (!needMic && !needCam) { return Promise.resolve(); }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { if (needMic) { pmark('mic', 'none'); } if (needCam) { pmark('cam', 'none'); } return Promise.resolve(); }
    var stop = function (st) { st.getTracks().forEach(function (t) { t.stop(); }); };
    var one = function (k, c) { pmark(k, 'wait'); return navigator.mediaDevices.getUserMedia(c).then(function (st) { stop(st); pmark(k, 'granted'); }, function (e) { pmark(k, e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') ? 'none' : 'denied'); }); };
    if (needMic && needCam) {
      pmark('mic', 'wait'); pmark('cam', 'wait');
      return navigator.mediaDevices.getUserMedia({ audio: true, video: true }).then(function (st) { stop(st); pmark('mic', 'granted'); pmark('cam', 'granted'); },
        function () { return one('mic', { audio: true }).then(function () { return one('cam', { video: true }); }); });   // нет камеры или отказ: спрашиваем по одному
    }
    return needMic ? one('mic', { audio: true }) : one('cam', { video: true });
  }
  function notif() {
    if (PST.push === 'granted' || PST.push === 'none' || !window.APP_PUSH) { return Promise.resolve(); }
    pmark('push', 'wait');
    return window.APP_PUSH.enable().then(function (on) { pmark('push', on ? 'granted' : (window.Notification && Notification.permission === 'denied' ? 'denied' : '')); }).catch(function () { pmark('push', ''); });
  }
  function permDone() { put('perm.asked', true); var n = permNext; permNext = null; if (n) { n(); } else { close(); } }
  $('auPermGo').addEventListener('click', function () {
    if ($('auPermGo').textContent === 'Готово') { permDone(); return; }
    $('auPermGo').disabled = true; $('auPermSkip').hidden = true; $('auPermNote').textContent = 'Отвечайте на вопросы телефона…';
    media().then(notif).then(function () {
      var off = ['mic', 'cam', 'push'].filter(function (k) { return PST[k] === 'denied'; }).length;
      $('auPermNote').textContent = off ? 'Часть разрешений выключена. Включить их можно в настройках телефона: Приложения → ДайФу → Разрешения.' : 'Всё готово.';
      $('auPermGo').disabled = false; $('auPermGo').textContent = 'Готово';
    });
  });
  $('auPermSkip').addEventListener('click', permDone);

  /* ---------- приглашения ---------- */
  /* Ссылка ?invite=имя запоминается на неделю и засчитывается, когда у новичка появится учётная запись со страницей */
  (function catchInvite() {
    var m = /[?&]invite=([a-z0-9_]{4,20})/i.exec(window.location.search); if (!m) { return; }
    var via = (/[?&]via=(qr|sms|share)/.exec(window.location.search) || [])[1] || 'link';
    put('invite.from', { h: m[1].toLowerCase(), via: via, at: Date.now() });
    try { var u = new URL(window.location.href); u.searchParams.delete('invite'); u.searchParams.delete('via'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } catch (e) { /* адрес остался как был */ }
  }());
  function claim() {
    var inv = get('invite.from', null); if (!inv || inv.done || !ONLINE) { return; }
    if (Date.now() - inv.at > 7 * 86400000) { put('invite.from', null); return; }
    if (!(window.APP_ME && window.APP_ME.ready())) { return; }
    SRV.inviteAccept(inv.h, inv.via).then(function () { inv.done = true; put('invite.from', inv); }).catch(function (e) { if (e && e.noFn) { /* база ещё не обновлена: попробуем позже */ } });
  }
  function link(via) {
    var me = window.APP_ME ? window.APP_ME.card() : {}; var base = window.location.origin + window.location.pathname;
    return base + '?invite=' + encodeURIComponent(me.handle || '') + (via ? '&via=' + via : '');
  }
  function inviteText() { var me = window.APP_ME ? window.APP_ME.card() : {}; return 'Привет! Я в ДайФу — тут всё, что есть в городе, и мы на связи. Заходи по моей ссылке: '; }
  var qrLib = null;
  function loadScript(src) { return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); }
  function needQr() { return window.qrcode ? Promise.resolve() : (qrLib || (qrLib = loadScript('js/vendor/qrcode.js'))); }
  /* QR-код: светлая карточка, точки со скруглением, буква «Д» в центре. Уровень H выдерживает значок в середине. */
  function drawQr(text) {
    var cv = $('invQr'), g = cv.getContext('2d'), W = cv.width;
    return needQr().then(function () {
      var q = window.qrcode(0, 'H'); q.addData(text); q.make();
      var n = q.getModuleCount(), s = W / (n + 8), pad = s * 4;
      g.clearRect(0, 0, W, W);
      g.fillStyle = '#F8FBFF'; round(g, 0, 0, W, W, 46); g.fill();
      var grad = g.createLinearGradient(0, 0, W, W); grad.addColorStop(0, '#0A1640'); grad.addColorStop(0.55, '#16306F'); grad.addColorStop(1, '#3B1578');
      g.fillStyle = grad;
      function eye(r, c) { return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7); }
      for (var r = 0; r < n; r += 1) { for (var c = 0; c < n; c += 1) { if (q.isDark(r, c) && !eye(r, c)) { round(g, pad + c * s + s * 0.04, pad + r * s + s * 0.04, s * 0.92, s * 0.92, s * 0.3); g.fill(); } } }
      [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
        var x = pad + p[1] * s, y = pad + p[0] * s;
        g.fillStyle = grad; round(g, x, y, 7 * s, 7 * s, s * 2); g.fill();
        g.fillStyle = '#F8FBFF'; round(g, x + s, y + s, 5 * s, 5 * s, s * 1.5); g.fill();
        g.fillStyle = grad; round(g, x + 2 * s, y + 2 * s, 3 * s, 3 * s, s); g.fill();
      });
      var m = W * 0.15, cx = W / 2 - m / 2;
      g.fillStyle = '#F8FBFF'; round(g, cx - 8, cx - 8, m + 16, m + 16, 22); g.fill();
      var orb = g.createRadialGradient(W / 2 - m * 0.18, W / 2 - m * 0.2, 2, W / 2, W / 2, m / 2);
      orb.addColorStop(0, '#E0F2FE'); orb.addColorStop(0.45, '#38BDF8'); orb.addColorStop(1, '#1E3A8A');
      g.fillStyle = orb; g.beginPath(); g.arc(W / 2, W / 2, m / 2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = '700 ' + Math.round(m * 0.42) + 'px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DF', W / 2, W / 2 + 2);
    });
  }
  function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function invite() {
    if (!ONLINE) { toast('В режиме показа приглашения выключены.'); return; }
    var me = window.APP_ME ? window.APP_ME.card() : {};
    if (!(window.APP_ME && window.APP_ME.ready())) { toast('Сначала заполните страницу: имя и @имя. По ним друг вас найдёт.'); if (window.APP_ME) { window.APP_ME.edit(); } return; }
    $('invH').textContent = '@' + me.handle;
    $('invite').hidden = false; document.documentElement.classList.add('au-open');
    drawQr(link('qr')).catch(function () { $('invLead').textContent = 'QR-код не загрузился. Отправьте другу ссылку.'; });
    $('invCount').textContent = ''; $('invPeople').textContent = '';
    SRV.myInvites().then(function (list) {
      list = list || [];
      $('invCount').textContent = list.length ? 'Вы пригласили: ' + list.length + ' ' + plural(list.length, 'друга', 'друзей', 'друзей') : 'Пока никого. Первый приглашённый друг появится здесь.';
      list.slice(0, 12).forEach(function (p) {
        var a = el('button', 'inv-p'); a.type = 'button'; var av = el('span', 'inv-av'); if (p.photo) { var im = el('img'); im.alt = ''; im.src = p.photo; av.appendChild(im); } else { av.textContent = (p.name || '?').charAt(0).toUpperCase(); }
        a.appendChild(av); a.appendChild(el('span', '', p.name || '@' + p.handle));
        a.addEventListener('click', function () { closeInvite(); window.APP_ME.show({ id: p.id, handle: p.handle, name: p.name, photo: p.photo, remote: true }); });
        $('invPeople').appendChild(a);
      });
    }).catch(function () { $('invCount').textContent = ''; });
  }
  function plural(n, a, b, c) { var m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c)); }
  function closeInvite() { $('invite').hidden = true; if ($('auth').hidden) { document.documentElement.classList.remove('au-open'); } }
  function copy(text, okText) {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function () { toast(okText); }, function () { toast(text); }); } else { toast(text); }
  }

  /* ---------- сканер QR ---------- */
  var stream = null, scanTimer = null, detector = null, jsqrLib = null;
  function scan() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Этот браузер не даёт доступ к камере.'); return; }
    $('scan').hidden = false; $('scText').textContent = 'Наведите камеру на QR-код друга';
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(function (s) {
      stream = s; var v = $('scVideo'); v.srcObject = s; v.play().catch(function () {});
      try { if ('BarcodeDetector' in window) { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } } catch (e) { detector = null; }
      var ready = detector ? Promise.resolve() : (jsqrLib || (jsqrLib = loadScript('js/vendor/jsqr.js')));
      ready.then(function () { loop(); }, function () { $('scText').textContent = 'Сканер не загрузился. Попросите друга прислать ссылку.'; });
    }).catch(function () { $('scText').textContent = 'Нет доступа к камере. Разрешите камеру в настройках браузера.'; });
  }
  var cvs = null;
  function loop() {
    window.clearTimeout(scanTimer); if ($('scan').hidden) { return; }
    var v = $('scVideo');
    function next() { scanTimer = window.setTimeout(loop, 220); }
    if (!v.videoWidth) { next(); return; }
    if (detector) { detector.detect(v).then(function (r) { if (r && r[0] && r[0].rawValue) { found(r[0].rawValue); } else { next(); } }, next); return; }
    if (!window.jsQR) { next(); return; }
    cvs = cvs || document.createElement('canvas'); var w = 480, h = Math.round(480 * v.videoHeight / v.videoWidth); cvs.width = w; cvs.height = h;
    var g = cvs.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, w, h);
    var res = window.jsQR(g.getImageData(0, 0, w, h).data, w, h); if (res && res.data) { found(res.data); } else { next(); }
  }
  function stopScan() { window.clearTimeout(scanTimer); if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } $('scVideo').srcObject = null; $('scan').hidden = true; }
  function found(text) {
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) { /* без вибрации */ } }
    var m = /[?&]invite=([a-z0-9_]{4,20})/i.exec(text);
    stopScan();
    if (!m) { if (/^https?:\/\//i.test(text)) { toast('Это не код ДайФу. Ссылка: ' + text.slice(0, 80)); } else { toast('Код прочитан: ' + text.slice(0, 80)); } return; }
    var h = m[1].toLowerCase();
    SRV.findPeople(h).then(function (list) {
      var p = (list || []).filter(function (x) { return x.handle === h; })[0];
      if (!p) { toast('Человек @' + h + ' не найден.'); return; }
      closeInvite(); p.remote = true; window.APP_ME.show(p); toast('Это ' + (p.name || '@' + h) + '. Можно написать или закрепить.');
    }).catch(function () { toast('Нет связи с сервером.'); });
  }

  /* ---------- условия использования ---------- */
  /* Номер редакции = дата. Новая редакция: поменять здесь и в terms.html — при входе все примут её заново. */
  var TERMS = '2026-12-31';
  function device() { return String(navigator.userAgent || '').replace(/\s+/g, ' ').slice(0, 200); }
  /* согласие записывается на сервере (кто, редакция, когда, устройство); без записи дальше не идём */
  function accept() {
    return SRV.termsAccept(TERMS, device()).then(function () { put('terms.ver', TERMS); })
      .catch(function (e) { if (e && e.noFn) { put('terms.ver', TERMS); return; } throw e; });
  }
  function showTerms(part) { var f = $('tvFrame'), want = 'terms.html' + (typeof part === 'string' && part ? '#' + part : ''); if (f.getAttribute('src') !== want) { f.setAttribute('src', want); } $('termsView').hidden = false; }
  function hideTerms() { $('termsView').hidden = true; }
  var termsNext = null;
  function askTerms(next) { termsNext = next || null; $('taCheck').checked = false; $('taOk').disabled = true; $('taNote').textContent = ''; $('termsAsk').hidden = false; document.documentElement.classList.add('au-open'); }
  /* Вход обязателен. Без SMS и почты на сервере (ещё не подключены) пускаем с сохранённым, но не подтверждённым контактом. */
  /* С сайта по кнопке «Зарегистрироваться» (?join=1) новый человек попадает сразу на регистрацию, а не на вход. Кто уже вошёл, метку не заметит. */
  var JOIN = /[?&]join=1(?:&|$)/.test(window.location.search);
  if (JOIN) { try { var ju = new URL(window.location.href); ju.searchParams.delete('join'); window.history.replaceState(null, '', ju.pathname + ju.search + ju.hash); } catch (e) { /* адрес остался как был */ } }
  function gate(r) {
    /* Главное слово — за сервером: он знает, есть ли у человека учётная запись и согласие с условиями. */
    SRV.isRegistered().then(function (v) {
      if (v === false) { repair(r); return; }
      if (r || v === true) {
        unwait();   // человек вошёл: показываем приложение
        if (get('terms.ver', '') === TERMS) { permOpen().then(function (open) { if (open) { askPerm(null); } }); return; }
        SRV.termsMine().then(function (t) { if (t === TERMS) { put('terms.ver', TERMS); } else if (t !== undefined) { askTerms(); } }).catch(function () {});
        return;
      }
      /* база ещё без проверки (до файла 22): верим отметкам на устройстве */
      if (get('auth.pending', null) && get('terms.ver', '') === TERMS) { unwait(); return; }
      open({ join: JOIN });
    });
  }
  /* Сервер не считает человека зарегистрированным: доводим регистрацию до конца */
  function repair(r) {
    if (!r) { put('auth.pending', null); pendingOk = null; open(); return; }
    /* номер или почта уже подтверждены: не хватает согласия с условиями или места */
    SRV.contact().then(function (c) {
      if (c && c.phone) { pendingOk = { kind: 'phone', value: (c.phone.charAt(0) === '+' ? '' : '+') + c.phone }; } else if (c && c.email) { pendingOk = { kind: 'email', value: c.email }; }
      if (pendingOk && pendingOk.kind === 'phone' && !place.country) { var dc = (detect(pendingOk.value.slice(1)) || {}).n || ''; place.country = dc === 'Другая страна' ? '' : dc; }
      return SRV.termsMine();
    }).then(function (t) {
      function toPlace() { open({ place: true }); }
      if (t === TERMS) { put('terms.ver', TERMS); toPlace(); } else { askTerms(toPlace); }
    }).catch(function () { open(); });
  }
  var needAt = 0;
  window.addEventListener('sam:needreg', function () {
    var now = Date.now(); if (now - needAt < 4000 || !$('auth').hidden || !$('termsAsk').hidden) { return; } needAt = now;
    toast('Сначала завершите регистрацию.'); refresh().then(repair);
  });

  /* ---------- выход ---------- */
  /* На телефоне остаются только настройки устройства; всё личное уходит вместе со входом. */
  var KEEP = /^(app\.|orb\.|fake\.|auth\.seen$|auth\.mail$|perm\.asked$|push\.later$|chat\.(emoji|reacthint|starhint)$|sam\.(voice|wake)$|feed\.tab$)/;
  function mask(ct) {
    if (ct && ct.phone) { var d = String(ct.phone).replace(/\D/g, ''); return 'номеру +' + d.slice(0, Math.max(3, d.length - 6)) + '••••' + d.slice(-2); }
    if (ct && ct.email) { var m = String(ct.email).split('@'); return 'почте ' + m[0].slice(0, 2) + '•••@' + (m[1] || ''); }
    return 'номеру или почте';
  }
  function logout() {
    if (!ONLINE) { toast('В режиме показа выход не нужен.'); return; }
    SRV.contact().then(function (ct) {
      var known = reg && ct && (ct.phone || ct.email);
      $('outTitle').textContent = known ? 'Выйти из ДайФу?' : 'Сначала сохраните страницу';
      $('outText').textContent = known ? 'Чтобы вернуться, войдите снова по ' + mask(ct) + '. Страница, переписки и купоны сохранятся.'
        : 'Вы вошли без номера и почты. После выхода эту страницу, переписки и купоны вернуть будет нельзя. Привяжите номер — это минута.';
      $('outLink').hidden = !!known; $('outYes').textContent = known ? 'Выйти' : 'Всё равно выйти';
      $('outAsk').hidden = false; (known ? $('outNo') : $('outLink')).focus();
    });
  }
  function doLogout() {
    $('outYes').disabled = true; $('outYes').textContent = 'Выходим…';
    (window.APP_PUSH ? window.APP_PUSH.off() : Promise.resolve()).then(function () { return SRV.signOut(); }).then(function () {
      try {
        var drop = []; for (var i = 0; i < window.localStorage.length; i += 1) { var k = window.localStorage.key(i); if (!KEEP.test(k)) { drop.push(k); } }
        drop.forEach(function (k) { window.localStorage.removeItem(k); });
      } catch (e) { /* хранилище закрыто */ }
      put('auth.force', true);
      /* приложение не закрывается: перезапуск открывает первый экран входа */
      window.location.replace(window.location.pathname);
    });
  }
  $('outNo').addEventListener('click', function () { $('outAsk').hidden = true; });
  /* ---------- удаление учётной записи ---------- */
  function del() {
    $('outAsk').hidden = true; $('delSure').checked = false; $('delYes').disabled = true; $('delYes').textContent = 'Удалить навсегда'; $('delNote').textContent = '';
    $('delAsk').hidden = false; $('delNo').focus();
  }
  $('delSure').addEventListener('change', function () { $('delYes').disabled = !this.checked; });
  $('delNo').addEventListener('click', function () { $('delAsk').hidden = true; });
  $('delAsk').addEventListener('click', function (e) { if (e.target === $('delAsk')) { $('delAsk').hidden = true; } });
  $('delYes').addEventListener('click', function () {
    $('delYes').disabled = true; $('delYes').textContent = 'Удаляем…'; $('delNote').classList.remove('warn'); $('delNote').textContent = '';
    (window.APP_PUSH ? window.APP_PUSH.off() : Promise.resolve()).then(function () { return SRV.accountDelete(); }).then(function () {
      try { var drop = []; for (var i = 0; i < window.localStorage.length; i += 1) { var k = window.localStorage.key(i); if (!KEEP.test(k)) { drop.push(k); } } drop.forEach(function (k) { window.localStorage.removeItem(k); }); } catch (e) { /* хранилище закрыто */ }
      return SRV.signOut();
    }).then(function () { put('auth.force', true); put('auth.deleted', true); window.location.replace(window.location.pathname); })
      .catch(function (e) {
        $('delYes').disabled = !$('delSure').checked; $('delYes').textContent = 'Удалить навсегда'; $('delNote').classList.add('warn');
        var m = String((e && e.message) || '');
        $('delNote').textContent = e && e.noFn ? 'Удаление включится после обновления базы (файл 24).' : (/кошельке|оператора/.test(m) ? m : 'Нет связи с сервером. Ничего не удалено — попробуйте ещё раз.');
      });
  });
  $('outAsk').addEventListener('click', function (e) { if (e.target === $('outAsk')) { $('outAsk').hidden = true; } });
  $('outLink').addEventListener('click', function () { $('outAsk').hidden = true; open(); });
  $('outYes').addEventListener('click', doLogout);

  /* ---------- кнопки ---------- */
  $('auTerms').addEventListener('change', function () { note(''); check(); });
  $('auTermsOpen').addEventListener('click', function (e) { e.preventDefault(); showTerms(''); });
  $('taOpen').addEventListener('click', function (e) { e.preventDefault(); showTerms(''); });
  $('taCheck').addEventListener('change', function () { $('taOk').disabled = !this.checked; });
  $('taOk').addEventListener('click', function () {
    $('taOk').disabled = true; $('taNote').textContent = 'Сохраняем…';
    accept().then(function () { $('termsAsk').hidden = true; document.documentElement.classList.remove('au-open'); var n = termsNext; termsNext = null; if (n) { n(); } })
      .catch(function () { $('taOk').disabled = false; $('taNote').textContent = 'Нет связи с сервером. Попробуйте ещё раз.'; });
  });
  $('tvBack').addEventListener('click', hideTerms);
  $('auTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-m]'); if (b) { setMethod(b.getAttribute('data-m')); } });
  $('auCc').addEventListener('click', openCc);
  $('auCcList').addEventListener('click', function (e) { if (e.target === $('auCcList')) { $('auCcList').hidden = true; } });
  $('auPhone').addEventListener('input', onPhone);
  $('auEmail').addEventListener('input', function () { note(''); check(); });
  [$('auPhone'), $('auEmail')].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !$('auGo').disabled) { startCode(); } }); });
  $('auGo').addEventListener('click', startCode);
  $('auOtp').addEventListener('input', function () { var d = this.value.replace(/\D/g, '').slice(0, 6); this.value = d; $('auCheck').disabled = d.length !== 6; if (d.length === 6) { verify(); } });
  $('auCheck').addEventListener('click', verify);
  $('auAgain').addEventListener('click', function () { if (!sent) { return; } if (sent.reset) { forgot(sent.value); return; } method = sent.kind; startCode(); });
  $('auBack').addEventListener('click', function () { window.clearInterval(againTimer); if (sent && sent.reset) { if (reg) { close(); } else { step('auLogin'); } return; } step('auStart'); });
  $('auHave').addEventListener('click', function () { showLogin(); });
  $('auNew').addEventListener('click', function () { step('auStart'); if (mailOk(lmail()) && !$('auEmail').value) { $('auEmail').value = lmail(); } setMethod('email'); });
  $('auLEmail').addEventListener('input', function () { lnote(''); lcheck(); });
  $('auLPass').addEventListener('input', function () { lnote(''); lcheck(); });
  $('auLForm').addEventListener('submit', function (e) { e.preventDefault(); if (!$('auLGo').disabled) { doLogin(); } });
  $('auForgot').addEventListener('click', function () { forgot(''); });
  $('auPNew').addEventListener('input', function () {
    var v = this.value, ok = passOk(v); $('auPGo').disabled = !ok; $('auPNote').classList.remove('warn');
    $('auPNote').textContent = !v || ok ? '' : (v.length < 8 ? 'Ещё ' + (8 - v.length) + ' зн.' : 'Добавьте ' + (/\d/.test(v) ? 'букву' : 'цифру') + '.');
  });
  $('auPNew').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !$('auPGo').disabled) { savePass(); } });
  $('auPGo').addEventListener('click', savePass);
  Array.prototype.forEach.call(document.querySelectorAll('.au-eye'), function (b) {
    b.addEventListener('click', function () { var i = $(b.getAttribute('data-for')), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', show ? 'true' : 'false'); b.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль'); i.focus(); });
  });
  $('auCountryOther').addEventListener('input', doneCheck);
  $('auCityOther').addEventListener('input', doneCheck);
  $('auDone').addEventListener('click', done);
  $('invX').addEventListener('click', closeInvite);
  $('invShare').addEventListener('click', function () {
    var url = link('share'), text = inviteText();
    if (navigator.share) { navigator.share({ title: 'DaiFu', text: text, url: url }).catch(function () { /* передумал */ }); } else { copy(text + url, 'Приглашение скопировано. Вставьте его другу.'); }
  });
  $('invCopy').addEventListener('click', function () { copy(link('share'), 'Ссылка скопирована.'); });
  $('invSms').addEventListener('click', function () { window.location.href = 'sms:?body=' + encodeURIComponent(inviteText() + link('sms')); });
  /* Позвать из контактов: телефон сам показывает список, человек отмечает знакомых, и открывается СМС с готовым приглашением.
     Номера не попадают ни в приложение, ни на сервер. Работает там, где браузер умеет выбирать контакты (Chrome на Android). */
  var canPick = !!(navigator.contacts && navigator.contacts.select && window.isSecureContext !== false);
  $('invPick').hidden = !canPick; $('invPickNote').hidden = !canPick;
  $('invPick').addEventListener('click', function () {
    if (!canPick) { return; }
    navigator.contacts.select(['tel'], { multiple: true }).then(function (list) {
      var nums = []; (list || []).forEach(function (c) { var t = String(((c && c.tel) || [])[0] || '').replace(/[^+\d]/g, ''); if (t.length >= 5 && nums.indexOf(t) < 0) { nums.push(t); } });
      if (!nums.length) { toast('Никто не выбран.'); return; }
      window.location.href = 'sms:' + nums.slice(0, 20).join(',') + '?body=' + encodeURIComponent(inviteText() + link('sms'));
    }).catch(function () { toast('Контакты не открылись. Отправьте ссылку кнопкой «Поделиться».'); });
  });
  $('invScan').addEventListener('click', scan);
  $('scX').addEventListener('click', stopScan);

  /* ---------- запуск ---------- */
  drawCc();
  if (!ONLINE) { unwait(); }
  if (ONLINE) {
    refresh().then(function (r) {
      claim();
      var p = get('auth.pending', null);
      /* Первое открытие: предлагаем войти. Автотесты окно сами не видят — у них свой вызов. */
      /* Без входа приложением пользоваться нельзя. Автотесты проверяют это отдельно (auth.test). */
      if (get('auth.force', false)) { put('auth.force', null); open(); if (get('auth.deleted', false)) { put('auth.deleted', null); toast('Учётная запись удалена. Спасибо, что были с ДайФу.'); } }
      else if (!navigator.webdriver || get('auth.test', false)) { gate(r); }
      else { unwait(); }
      /* пришли по ссылке друга: сразу показываем его страницу (один раз) */
      var inv = get('invite.from', null);
      if (inv && !inv.shown && window.APP_ME) {
        inv.shown = true; put('invite.from', inv);
        SRV.findPeople(inv.h).then(function (list) {
          var p = (list || []).filter(function (x) { return x.handle === inv.h; })[0], mine = window.APP_ME.card();
          if (p && p.handle !== mine.handle && $('auth').hidden) { p.remote = true; window.APP_ME.show(p); }
        }).catch(function () {});
      }
      else if (!r && p && Date.now() % 3 === 0) { /* изредка напоминаем подтвердить номер, когда сервис уже подключён */ }
    }).catch(function () {});
  }
  window.APP_AUTH = {
    open: open, close: close, terms: showTerms, del: del, invite: invite, claim: claim, scan: scan, logout: logout, password: password,
    registered: function () { return reg; },
    place: function () { return get('me.place', null); },
    back: function () {
      if (!$('delAsk').hidden) { $('delAsk').hidden = true; return true; }
      if (!$('outAsk').hidden) { $('outAsk').hidden = true; return true; }
      if (!$('scan').hidden) { stopScan(); return true; }
      if (!$('auCcList').hidden) { $('auCcList').hidden = true; return true; }
      if (!$('invite').hidden) { closeInvite(); return true; }
      if (!$('termsView').hidden) { hideTerms(); return true; }
      if (!$('termsAsk').hidden) { return true; }
      if (!$('auth').hidden) { if (!$('auPerm').hidden || !$('auPass').hidden) { return true; } if (!$('auLogin').hidden) { if (reg || (navigator.webdriver && !get('auth.test', false))) { close(); } return true; } if (!$('auStart').hidden && !reg) { showLogin(); return true; } if (!$('auCode').hidden) { if (sent && sent.reset) { if (reg) { close(); } else { step('auLogin'); } return true; } step('auStart'); return true; } if (!$('auPlace').hidden && reg) { return true; } if (reg || (navigator.webdriver && !get('auth.test', false))) { close(); } return true; }
      return false;
    }
  };
}());
