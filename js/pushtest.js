/* Проверка уведомлений: по шагам показывает, где обрывается путь уведомления от сервера до телефона.
   Путь такой: разрешение → фоновый помощник → подписка телефона → запись подписки на сервере →
   сервис доставки (у Android это серверы Google) → телефон.
   Вторая проверка — с выключенным экраном: сервер шлёт уведомление через 40 секунд, человек успевает заблокировать телефон.
   Так видно, доходит ли уведомление до спящего телефона или только после того, как его включили. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, WAIT = 40, box = null, list = null, foot = null, steps = [], busy = false, report = {};
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function get(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function put(k, v) { try { if (v === null) { window.localStorage.removeItem(k); } else { window.localStorage.setItem(k, JSON.stringify(v)); } } catch (e) { /* нет места */ } }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function later(ms) { return new Promise(function (r) { window.setTimeout(r, ms); }); }

  /* Всё, что зависит от телефона, собрано здесь: в проверках эти функции подменяются. */
  var probe = {
    sup: function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
    perm: function () { return window.Notification ? Notification.permission : 'denied'; },
    reg: function () { return navigator.serviceWorker.getRegistration().then(function (r) { return r || null; }); },
    sub: function (r) { return r.pushManager.getSubscription(); },
    send: function (id, delay) { return SRV.pushTest(id, delay); },
    log: function () { return window.caches ? window.caches.open('sam-diag').then(function (c) { return c.match('/__pushlog'); }).then(function (r) { return r ? r.json() : []; }).catch(function () { return []; }) : Promise.resolve([]); },
    now: function () { return Date.now(); },
    poll: 20000
  };

  /* Откуда запущено: из установленного APK, со значка, который сделал Chrome, или просто в браузере.
     Android передаёт это только при первом открытии, поэтому запоминаем на время работы приложения. */
  try { if (/^android-app:\/\//.test(document.referrer || '')) { window.sessionStorage.setItem('sam.apk', '1'); } } catch (e) { /* закрытое хранилище */ }
  function place() {
    var apk = false; try { apk = window.sessionStorage.getItem('sam.apk') === '1'; } catch (e) { apk = false; }
    if (probe.place) { return probe.place(); }
    return apk ? 'apk' : (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches ? 'icon' : 'browser');
  }
  var PLACE = { apk: 'приложение из APK', icon: 'значок на экране от Chrome', browser: 'браузер' };
  function showHow() {
    return place() === 'apk'
      ? 'В приложении из APK уведомления показывает само приложение DaiFu, а не Chrome. Настройки телефона → Приложения → DaiFu → Уведомления: включите «Показывать уведомления», внутри все категории, «Всплывающие уведомления» и «На экране блокировки». На Xiaomi у приложений, установленных не из магазина, это часто выключено.'
      : 'Настройки телефона → Приложения → Chrome → Уведомления: включите «Показывать уведомления», «Всплывающие уведомления» и «На экране блокировки». Проверьте, что в списке сайтов у DaiFu уведомления разрешены.';
  }
  var HOW = 'Настройки телефона → Приложения → DaiFu (или Chrome) → Уведомления → разрешить.';
  var SLEEP = [
    'Настройки телефона → Приложения → Chrome → Батарея (или «Контроль активности») → «Нет ограничений».',
    'То же самое для приложения DaiFu и для вашего VPN.',
    'Настройки → Приложения → Автозапуск: включите для Chrome, DaiFu и VPN (на Xiaomi это отдельный список).',
    'Настройки → Сеть → VPN → значок шестерёнки у вашего VPN → «Постоянная VPN», если такой пункт есть.',
    'Выключите режим экономии батареи и повторите проверку.'
  ];

  function draw() {
    list.textContent = '';
    steps.forEach(function (s, i) {
      var r = el('div', 'pt-step ' + s.st); r.id = 'ptStep' + (i + 1);
      r.appendChild(el('span', 'pt-mark', s.st === 'ok' ? '✓' : (s.st === 'bad' ? '!' : (s.st === 'run' ? '…' : String(i + 1)))));
      var t = el('div', 'pt-txt'); t.appendChild(el('b', '', s.title)); if (s.note) { t.appendChild(el('span', '', s.note)); }
      if (s.fix) { var b = el('button', 'pt-fix', s.fix.title); b.type = 'button'; b.addEventListener('click', s.fix.go); t.appendChild(b); }
      if (s.ask) {
        var q = el('div', 'pt-ask'), y = el('button', 'pt-fix', 'Да, увидел'), nn = el('button', 'pt-fix no', 'Нет, не было'); y.type = 'button'; nn.type = 'button'; y.id = 'ptSeenYes'; nn.id = 'ptSeenNo';
        y.addEventListener('click', function () { seen(true); }); nn.addEventListener('click', function () { seen(false); }); q.appendChild(y); q.appendChild(nn); t.appendChild(q);
      }
      r.appendChild(t); list.appendChild(r);
    });
  }
  function set(i, st, note, fix) { steps[i].st = st; steps[i].note = note || ''; steps[i].fix = fix || null; draw(); }
  function stop(i, note, fix) { set(i, 'bad', note, fix); for (var k = i + 1; k < steps.length; k += 1) { steps[k].st = 'skip'; } draw(); busy = false; tail(false); }
  function uid() { return 't' + probe.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function found(id) { return probe.log().then(function (log) { for (var i = log.length - 1; i >= 0; i -= 1) { if (log[i].id === id) { return log[i]; } } return null; }); }
  function waitFor(id, ms) { var end = probe.now() + ms; function tick() { return found(id).then(function (hit) { if (hit || probe.now() >= end) { return hit; } return later(700).then(tick); }); } return tick(); }
  function enableFix(title) { return { title: title || 'Включить уведомления', go: function () { if (!window.APP_PUSH) { return; } window.APP_PUSH.enable().then(function () { run(); }); } }; }
  function resubFix() { return { title: 'Подписать телефон заново', go: function () { if (!window.APP_PUSH) { return; } window.APP_PUSH.off().then(function () { return window.APP_PUSH.enable(); }).then(function () { run(); }); } }; }

  /* ---------- первая проверка: приложение открыто ---------- */
  function run() {
    if (busy) { return; } busy = true; report = { at: new Date().toISOString(), ua: navigator.userAgent };
    steps = ['Телефон умеет уведомления', 'Разрешение дано', 'Фоновый помощник работает', 'Телефон подписан', 'Подписка записана на сервере', 'Сервис доставки принял сигнал', 'Сигнал дошёл до телефона', 'Уведомление показалось на экране']
      .map(function (t) { return { title: t, st: 'wait', note: '' }; });
    report.place = place(); draw(); tail(false);
    if (!probe.sup()) { report.fail = 1; stop(0, 'Этот браузер не присылает уведомления. Установите приложение DaiFu или откройте его в Chrome.'); return; }
    set(0, 'ok');
    var p = probe.perm(); report.perm = p;
    if (p !== 'granted') { report.fail = 2; stop(1, p === 'denied' ? 'Уведомления запрещены. ' + (place() === 'apk' ? 'Настройки телефона → Приложения → DaiFu → Уведомления → разрешить.' : HOW) : 'Вы ещё не разрешили уведомления.', p === 'denied' ? null : enableFix('Разрешить уведомления')); return; }
    set(1, 'ok'); set(2, 'run');
    var id = uid(), t0 = 0;
    probe.reg().then(function (reg) {
      if (!reg) { report.fail = 3; stop(2, 'Фоновый помощник не запущен. Закройте приложение полностью и откройте снова.'); return null; }
      set(2, 'ok'); set(3, 'run');
      return probe.sub(reg).then(function (sub) {
        if (!sub) { report.fail = 4; stop(3, 'Телефон не подписан на уведомления.', enableFix()); return null; }
        var host = ''; try { host = new URL(sub.endpoint).host; } catch (e) { host = '?'; }
        report.host = host; set(3, 'ok', 'Сервис доставки: ' + host); set(4, 'run');
        t0 = probe.now();
        return probe.send(id, 0).then(function (d) {
          report.subs = d.subs; report.codes = (d.results || []).map(function (r) { return r.code; });
          if (!d.subs) { report.fail = 5; stop(4, 'На сервере нет подписки этого телефона.', resubFix()); return null; }
          set(4, 'ok', d.subs > 1 ? 'Подписано устройств: ' + d.subs : '');
          var good = (d.results || []).some(function (r) { return r.code >= 200 && r.code < 300; });
          if (!good) {
            report.fail = 6; var c = report.codes.join(', ');
            stop(5, /404|410/.test(c) ? 'Подписка устарела (ответ ' + c + ').' : 'Сервис доставки отказал (ответ ' + c + ').', resubFix()); return null;
          }
          set(5, 'ok'); set(6, 'run', 'Ждём до ' + Math.round(probe.poll / 1000) + ' секунд…');
          return waitFor(id, probe.poll).then(function (hit) {
            if (!hit) {
              report.fail = 7;
              stop(6, 'Сигнал отправлен, но телефон его не получил. Обычно это значит, что телефон сейчас не может связаться с сервисом доставки. Повторите проверку с включённым VPN и с выключенным: так станет ясно, мешает ли блокировка.');
              return null;
            }
            report.lag = Math.max(0, Math.round((hit.at - t0) / 100) / 10);
            set(6, 'ok', 'Дошло за ' + report.lag + ' с.'); busy = false; askSeen(); tail(true); return null;
          });
        });
      });
    }).catch(function (e) {
      var i = steps.findIndex(function (s) { return s.st === 'run'; }); if (i < 0) { i = 4; }
      report.fail = i + 1; report.err = String(e && e.message || e);
      stop(i, e && e.old ? 'На сервере стоит старая функция notify. Её нужно обновить: файл я прислал в чат.' : (e && e.noFn ? 'Сервер не ответил. Проверьте связь и повторите.' : 'Не получилось: ' + report.err));
    });
  }

  /* Сигнал до телефона дошёл. Показал ли его Android на экране, знает только человек: спрашиваем. */
  function askSeen() {
    steps[7].st = 'run'; steps[7].note = 'Только что должно было появиться уведомление «DaiFu: проверка уведомлений». Вы его увидели?'; steps[7].fix = null; steps[7].ask = true; draw();
  }
  function seen(yes) {
    steps[7].ask = false; report.seen = yes ? 'да' : 'нет';
    if (yes) { set(7, 'ok', 'Телефон показывает уведомления.'); } else { set(7, 'bad', 'Сигнал до телефона дошёл, но Android его не показал. ' + showHow() + ' Потом нажмите «Проверить ещё раз».'); }
  }
  /* ---------- вторая проверка: экран выключен ---------- */
  var hiddenAt = 0, shownAt = 0;
  document.addEventListener('visibilitychange', function () {
    var s = get('push.sleep', null); if (!s) { return; }
    if (document.hidden) { if (!s.hid) { s.hid = probe.now(); put('push.sleep', s); } hiddenAt = s.hid; } else { if (s.hid && !s.shown) { s.shown = probe.now(); put('push.sleep', s); } shownAt = s.shown || 0; if (box && !box.hidden) { judge(); } }
  });
  /* приложение выгружалось из памяти, пока экран был выключен: моментом возврата считаем запуск приложения */
  (function () { var s = get('push.sleep', null); if (s && s.hid && !s.shown) { s.shown = Date.now(); put('push.sleep', s); } }());
  function sleepStart() {
    var id = uid(), s = { id: id, t0: probe.now(), delay: WAIT, hid: 0, shown: 0 }; put('push.sleep', s); report.sleep = 'идёт';
    probe.send(id, WAIT).catch(function () { put('push.sleep', null); toast('Сервер не ответил. Повторите.'); tail(true); });
    tail(true);
  }
  function judge() {
    var s = get('push.sleep', null); if (!s) { return; }
    var due = s.t0 + s.delay * 1000, now = probe.now();
    if (!s.hid) { if (now > due + probe.poll) { verdict('none', 'Вы не выключали экран. Нажмите кнопку ещё раз и сразу заблокируйте телефон.'); } else { tail(true); } return; }
    if (!s.shown) { s.shown = now; put('push.sleep', s); }
    if (s.shown < due) { verdict('none', 'Вы вернулись раньше, чем сервер отправил уведомление. Повторите и подождите ' + s.delay + ' секунд с выключенным экраном.'); return; }
    tail(true);
    waitFor(s.id, Math.max(0, s.shown + probe.poll - now)).then(function (hit) {
      if (!hit) { report.sleep = 'не дошло'; verdict('bad', 'Уведомление не дошло: ни при выключенном экране, ни после включения.'); return; }
      var lag = Math.max(0, Math.round((hit.at - due) / 1000));
      if (hit.at <= s.shown - 1500) {
        report.sleep = 'дошло при выключенном экране, задержка ' + lag + ' с';
        verdict(lag <= 20 ? 'ok' : 'slow', lag <= 20 ? 'Уведомление дошло при выключенном экране. Задержка ' + lag + ' с.' : 'Уведомление дошло при выключенном экране, но с опозданием ' + lag + ' с.');
      } else if (s.shown - due < 12000) {
        /* экран включили почти в ту же секунду, когда сервер отправил уведомление: по такой попытке ничего сказать нельзя */
        report.sleep = 'неясно: экран включили слишком рано (через ' + Math.max(0, Math.round((s.shown - due) / 1000)) + ' с после отправки)';
        verdict('none', 'Вы включили экран почти в тот же миг, когда сервер отправил уведомление, поэтому понять, дошло ли оно при выключенном экране, нельзя. Повторите и подождите целую минуту: если всё в порядке, вы услышите звук уведомления ещё при тёмном экране.');
      } else {
        report.sleep = 'дошло только после включения экрана, опоздание ' + lag + ' с';
        verdict('bad', 'Уведомление пришло только после того, как вы включили экран (опоздание ' + lag + ' с). Телефон усыпляет связь, пока экран выключен.');
      }
    });
  }
  function verdict(kind, text) { put('push.sleep', null); tail(true, { kind: kind, text: text }); }

  /* низ окна: проверка с выключенным экраном, её итог, советы и отчёт */
  function tail(ready, res) {
    foot.textContent = '';
    if (!ready) { return; }
    var s = get('push.sleep', null);
    foot.appendChild(el('h3', '', 'Проверка с выключенным экраном'));
    if (s) {
      var left = Math.max(0, Math.round((s.t0 + s.delay * 1000 - probe.now()) / 1000));
      var w = el('p', 'pt-wait', left > 0 ? 'Заблокируйте телефон сейчас. Через ' + left + ' с сервер отправит уведомление. Когда услышите его или пройдёт минута, вернитесь сюда.' : 'Ждём уведомление…'); w.id = 'ptWait'; foot.appendChild(w);
    } else {
      foot.appendChild(el('p', '', 'Нажмите кнопку, сразу выключите экран и не трогайте телефон целую минуту. Сервер отправит уведомление через ' + WAIT + ' секунд: если всё в порядке, вы услышите его звук при тёмном экране. Включайте экран только после этого.'));
      var b = el('button', 'pt-btn', res ? 'Повторить' : 'Начать'); b.type = 'button'; b.id = 'ptSleep'; b.addEventListener('click', sleepStart); foot.appendChild(b);
    }
    if (res) {
      var v = el('p', 'pt-res ' + res.kind, res.text); v.id = 'ptRes'; foot.insertBefore(v, foot.children[1]);
      if (res.kind === 'bad' || res.kind === 'slow') {
        var tips = el('div', 'pt-tips'); tips.id = 'ptTips'; tips.appendChild(el('b', '', 'Что сделать в телефоне'));
        var ol = el('ol'); SLEEP.forEach(function (t) { ol.appendChild(el('li', '', t)); }); tips.appendChild(ol);
        tips.appendChild(el('span', '', 'После этого повторите проверку. Если не помогло, пришлите отчёт.')); foot.appendChild(tips);
      }
    }
    var c = el('button', 'pt-copy', 'Скопировать отчёт'); c.type = 'button'; c.id = 'ptCopy';
    c.addEventListener('click', function () { var t = text(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Отчёт скопирован. Вставьте его в чат.'); }, function () { window.prompt('Скопируйте отчёт', t); }); });
    foot.appendChild(c);
  }
  function text() {
    var L = ['DaiFu, проверка уведомлений', 'Время: ' + (report.at || ''), 'Шаги: ' + steps.map(function (s, i) { return (i + 1) + (s.st === 'ok' ? '+' : (s.st === 'bad' ? '!' : '-')); }).join(' ')];
    L.push('Запущено: ' + (PLACE[report.place || place()] || '?'));
    if (report.seen) { L.push('Показалось на экране: ' + report.seen); }
    if (report.host) { L.push('Сервис доставки: ' + report.host); }
    if (report.subs !== undefined) { L.push('Подписок на сервере: ' + report.subs + ', ответы: ' + (report.codes || []).join(',')); }
    if (report.lag !== undefined) { L.push('При открытом приложении дошло за ' + report.lag + ' с'); }
    if (report.sleep) { L.push('С выключенным экраном: ' + report.sleep); }
    if (report.err) { L.push('Ошибка: ' + report.err); }
    L.push('Телефон: ' + (report.ua || navigator.userAgent));
    return L.join('\n');
  }

  function build() {
    box = el('section', 'pt'); box.id = 'pushTest'; box.hidden = true;
    var head = el('header', 'pt-head'), back = el('button', 'pt-back', '‹'); back.type = 'button'; back.id = 'ptBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', close);
    var tt = el('div'); tt.appendChild(el('b', '', 'Проверка уведомлений')); tt.appendChild(el('span', '', 'Где обрывается путь от сервера до телефона'));
    head.appendChild(back); head.appendChild(tt); box.appendChild(head);
    var body = el('div', 'pt-body'); list = el('div', 'pt-list'); foot = el('div', 'pt-foot');
    var again = el('button', 'pt-again', 'Проверить ещё раз'); again.type = 'button'; again.id = 'ptAgain'; again.addEventListener('click', run);
    body.appendChild(list); body.appendChild(again); body.appendChild(foot); box.appendChild(body); document.body.appendChild(box);
  }
  function open() { if (!box) { build(); } box.hidden = false; if (get('push.sleep', null)) { if (!steps.length) { steps = []; draw(); } judge(); } else { run(); } }
  function close() { if (box) { box.hidden = true; } }
  window.APP_PUSHTEST = { open: open, back: function () { if (box && !box.hidden) { close(); return true; } return false; }, _probe: probe, _report: function () { return text(); } };
}());
