/* Логистика: перевозки между городами и странами.
   Здесь — подсказки мест (города, аэропорты, станции), справочник железнодорожных станций с кодами и расстояниями
   (data/rail.json — из Тарифного руководства № 4, книга 1), строка объявления и отбор по маршруту в каталоге.
   Приложение — доска объявлений: оно не перевозчик и не экспедитор, договор и оплата — напрямую между людьми. */
(function () {
  'use strict';
  var SHELF = 'Логистика';
  var TM = 'Туркменистан', CITIES = [
    'Ашхабад', 'Аркадаг', 'Мары', 'Туркменабат', 'Дашогуз', 'Балканабат', 'Туркменбаши', 'Теджен', 'Байрамали', 'Серахс', 'Серхетабат', 'Керки', 'Фарап', 'Этрек', 'Берекет'].map(function (c) { return c + ', ' + TM; }).concat([
    'Ташкент, Узбекистан', 'Самарканд, Узбекистан', 'Бухара, Узбекистан', 'Термез, Узбекистан', 'Ургенч, Узбекистан', 'Нукус, Узбекистан',
    'Алматы, Казахстан', 'Астана, Казахстан', 'Шымкент, Казахстан', 'Актау, Казахстан', 'Атырау, Казахстан', 'Актобе, Казахстан', 'Хоргос, Казахстан',
    'Бишкек, Кыргызстан', 'Ош, Кыргызстан', 'Душанбе, Таджикистан', 'Худжанд, Таджикистан',
    'Москва, Россия', 'Санкт-Петербург, Россия', 'Казань, Россия', 'Астрахань, Россия', 'Новосибирск, Россия', 'Екатеринбург, Россия', 'Самара, Россия', 'Ростов-на-Дону, Россия', 'Краснодар, Россия', 'Новороссийск, Россия', 'Махачкала, Россия', 'Челябинск, Россия', 'Уфа, Россия',
    'Минск, Беларусь', 'Брест, Беларусь', 'Баку, Азербайджан', 'Тбилиси, Грузия', 'Поти, Грузия', 'Батуми, Грузия', 'Ереван, Армения',
    'Стамбул, Турция', 'Анкара, Турция', 'Измир, Турция', 'Мерсин, Турция', 'Бурса, Турция', 'Газиантеп, Турция', 'Трабзон, Турция',
    'Тегеран, Иран', 'Мешхед, Иран', 'Бендер-Аббас, Иран', 'Тебриз, Иран', 'Исфахан, Иран', 'Горган, Иран',
    'Дубай, ОАЭ', 'Шарджа, ОАЭ', 'Абу-Даби, ОАЭ',
    'Урумчи, Китай', 'Гуанчжоу, Китай', 'Иу, Китай', 'Шанхай, Китай', 'Пекин, Китай', 'Шэньчжэнь, Китай', 'Кашгар, Китай', 'Сиань, Китай', 'Циндао, Китай',
    'Кабул, Афганистан', 'Герат, Афганистан', 'Мазари-Шариф, Афганистан', 'Исламабад, Пакистан', 'Карачи, Пакистан', 'Дели, Индия', 'Мумбаи, Индия',
    'Киев, Украина', 'Одесса, Украина', 'Кишинёв, Молдова', 'Рига, Латвия', 'Вильнюс, Литва', 'Клайпеда, Литва', 'Таллин, Эстония',
    'Варшава, Польша', 'Берлин, Германия', 'Гамбург, Германия', 'Прага, Чехия', 'Вена, Австрия', 'Будапешт, Венгрия', 'Бухарест, Румыния', 'София, Болгария', 'Милан, Италия', 'Париж, Франция', 'Роттердам, Нидерланды', 'Сеул, Южная Корея']);
  var AIR = ['Ашхабад (ASB), Туркменистан', 'Туркменабат (CRZ), Туркменистан', 'Мары (MYP), Туркменистан', 'Дашогуз (TAZ), Туркменистан', 'Туркменбаши (KRW), Туркменистан',
    'Стамбул (IST), Турция', 'Дубай (DXB), ОАЭ', 'Шарджа (SHJ), ОАЭ', 'Абу-Даби (AUH), ОАЭ', 'Доха (DOH), Катар', 'Джидда (JED), Саудовская Аравия',
    'Москва (SVO), Россия', 'Москва (DME), Россия', 'Санкт-Петербург (LED), Россия', 'Казань (KZN), Россия',
    'Алматы (ALA), Казахстан', 'Астана (NQZ), Казахстан', 'Ташкент (TAS), Узбекистан', 'Бишкек (FRU), Кыргызстан', 'Душанбе (DYU), Таджикистан',
    'Баку (GYD), Азербайджан', 'Тбилиси (TBS), Грузия', 'Ереван (EVN), Армения', 'Минск (MSQ), Беларусь', 'Тегеран (IKA), Иран', 'Мешхед (MHD), Иран',
    'Урумчи (URC), Китай', 'Пекин (PEK), Китай', 'Гуанчжоу (CAN), Китай', 'Шанхай (PVG), Китай', 'Гонконг (HKG), Китай', 'Дели (DEL), Индия',
    'Франкфурт (FRA), Германия', 'Лондон (LHR), Великобритания', 'Париж (CDG), Франция', 'Милан (MXP), Италия', 'Сеул (ICN), Южная Корея', 'Бангкок (BKK), Таиланд', 'Куала-Лумпур (KUL), Малайзия'];
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim(); }
  /* Ашхабад и Ашгабат, Туркменабат и Туркменабад — человек пишет по-разному, справочник знает одно написание */
  function soft(s) { return norm(s).replace(/ашхабад/g, 'ашгабат').replace(/ашх/g, 'ашг').replace(/туркменабат/g, 'туркменабад').replace(/чарджоу|чарджев/g, 'туркменабад').replace(/красноводск/g, 'туркменбаши').replace(/ташауз/g, 'дашогуз').replace(/кушка/g, 'серхетабат'); }
  function pickFrom(list, text, n) { var q = norm(text); if (!q) { return list.slice(0, n); } var a = [], b = []; list.forEach(function (x) { var i = norm(x).indexOf(q); if (i === 0) { a.push(x); } else if (i > 0) { b.push(x); } }); return a.concat(b).slice(0, n); }

  /* ---------- железная дорога: станции и расстояния ---------- */
  var rail = null, railP = null;
  function loadRail() {
    if (rail) { return Promise.resolve(rail); }
    if (!railP) {
      railP = fetch('data/rail.json').then(function (r) { if (!r.ok) { throw new Error('нет справочника'); } return r.json(); }).then(function (d) {
        var byCode = {}, adj = []; d.st.forEach(function (s, i) { byCode[s[0]] = i; adj.push([]); s[4] = soft(s[1]); });
        d.sec.forEach(function (f) { var i; for (i = 0; i + 3 < f.length; i += 2) { var a = f[i], b = f[i + 2], w = Math.abs(f[i + 3] - f[i + 1]); adj[a].push(b, w); adj[b].push(a, w); } });
        rail = { d: d, byCode: byCode, adj: adj }; return rail;
      }).catch(function (e) { railP = null; throw e; });
    }
    return railP;
  }
  function stLabel(R, s) { var rd = R.d.roads[s[2]] || ['', '']; return s[1] + ' (' + s[0] + ')' + (rd[0] ? ', ' + rd[0] : (rd[1] ? ', ' + rd[1] + ' ж. д.' : '')); }
  function railSuggest(text, n) {
    return loadRail().then(function (R) {
      var q = soft(text), code = /^\d{3,6}$/.test(String(text).trim()) ? String(text).trim() : '', a = [], b = [], i, s, L = R.d.st;
      if (!q && !code) { return ['752800', '751309', '750006', '758101', '754505', '756801'].map(function (c) { return stLabel(R, L[R.byCode[c]]); }); }
      for (i = 0; i < L.length && a.length < n * 3; i += 1) { s = L[i]; if (!s[3]) { continue; } if (code) { if (s[0].indexOf(code) === 0) { a.push(s); } continue; } var k = s[4].indexOf(q); if (k === 0) { a.push(s); } else if (k > 0 && b.length < n) { b.push(s); } }
      /* сначала Туркменистан, потом короткие названия: «Мары» раньше, чем «Марычевка» */
      var tm = -1; R.d.roads.forEach(function (r, j) { if (r[0] === TM) { tm = j; } });
      a.sort(function (x, y) { return ((x[2] === tm ? 0 : 1) - (y[2] === tm ? 0 : 1)) || (x[1].length - y[1].length); });
      return a.concat(b).slice(0, n).map(function (x) { return stLabel(R, x); });
    });
  }
  function codeOf(label) { var m = /\((\d{6})\)/.exec(String(label || '')); return m ? m[1] : ''; }
  /* кратчайший путь по участкам тарифного руководства; null — станции в справочнике не соединены (другая страна) */
  function railKm(a, b) {
    return loadRail().then(function (R) {
      var s = R.byCode[codeOf(a) || a], t = R.byCode[codeOf(b) || b]; if (s === undefined || t === undefined) { return null; } if (s === t) { return 0; }
      var n = R.adj.length, D = new Float64Array(n).fill(Infinity), heap = [[0, s]], x, u, i, v, w, e; D[s] = 0;
      while (heap.length) {
        /* маленькая куча: вытаскиваем минимум */
        var mi = 0; for (i = 1; i < heap.length; i += 1) { if (heap[i][0] < heap[mi][0]) { mi = i; } } x = heap[mi]; heap[mi] = heap[heap.length - 1]; heap.pop();
        u = x[1]; if (u === t) { return x[0]; } if (x[0] > D[u]) { continue; }
        e = R.adj[u]; for (i = 0; i < e.length; i += 2) { v = e[i]; w = x[0] + e[i + 1]; if (w < D[v]) { D[v] = w; heap.push([w, v]); } }
      }
      return null;
    });
  }
  function suggest(set, text, n) { n = n || 6; if (set === 'rail') { return railSuggest(text, n); } return Promise.resolve(pickFrom(set === 'air' ? AIR : CITIES, text, n)); }

  /* ---------- объявление в каталоге ---------- */
  function fact(p, k) { var f = (p.facts || []).filter(function (x) { return x && x[0] === k; })[0]; return f ? String(f[1]) : ''; }
  function isLog(p) { return String(p && p.sub || '').indexOf(SHELF + ' › ') === 0; }
  var RIDE = 'Попутчики';
  function isRide(p) { return String(p && p.sub || '').indexOf(RIDE + ' › ') === 0; }
  function mode(shelf) { return shelf === SHELF ? 'log' : (shelf === RIDE ? 'ride' : ''); }
  /* короткое имя места. «Ашгабат (752800), Туркменистан» → Ашгабат; точка «Туркменистан, Марыйский велаят, Мары» → Мары */
  function shortPlace(v) { var q = String(v || '').replace(/\s*\(\d{6}\)/, '').split(',').map(function (x) { return x.trim(); }).filter(Boolean), cs = window.APP_PLACE ? window.APP_PLACE.countries() : []; return (q.length > 1 && cs.indexOf(q[0]) >= 0 ? q[q.length - 1] : q[0]) || ''; }
  function side(p) { var me = fact(p, 'Я'); return /^(Есть груз|Пассажир|Нужно)/.test(me) ? 'cargo' : (/^(Есть транспорт|Водитель|Еду)/.test(me) ? 'truck' : ''); }
  function owner(p) { return /^Собственник/.test(fact(p, 'Кто вы')); }
  function route(p) { var a = shortPlace(fact(p, 'Откуда')), b = shortPlace(fact(p, 'Куда')); return a || b ? (a || '…') + ' → ' + (b || '…') : ''; }
  function line(p) { if (isRide(p)) { var ms = fact(p, 'Мест'); return [route(p), fact(p, 'Когда'), fact(p, 'Время'), ms ? 'мест: ' + ms : '', fact(p, 'Посылка')].filter(Boolean).join(' · '); } return [route(p), fact(p, 'Вес'), /^Догруз/.test(fact(p, 'Загрузка')) ? 'догруз' : '', fact(p, 'Расстояние'), fact(p, 'Когда')].filter(Boolean).join(' · '); }
  function badges(p) { var out = [], s = side(p); if (isRide(p)) { var me = fact(p, 'Я').split(':')[0]; return s ? [[/посылк/i.test(me) ? (s === 'truck' ? 'Возьму посылку' : 'Передать посылку') : me, s]] : []; } if (s) { out.push([s === 'cargo' ? 'Груз' : 'Транспорт', s]); } if (fact(p, 'Кто вы')) { out.push([owner(p) ? 'Собственник' : 'Экспедитор', owner(p) ? 'own' : 'exp']); } return out; }

  /* ---------- отбор в каталоге: груз или транспорт, откуда, куда, только собственники ---------- */
  var FS = { log: { side: '', from: '', to: '', own: false }, ride: { side: '', from: '', to: '', own: false } }, bars = {}, onCh = null;
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x !== undefined) { e.textContent = x; } return e; }
  function paint(m) {
    var F = FS[m], barEl = bars[m];
    Array.prototype.forEach.call(barEl.querySelectorAll('[data-side]'), function (b) { var on = b.getAttribute('data-side') === F.side; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var ob = barEl.querySelector('.lg-own'); if (ob) { ob.classList.toggle('on', F.own); ob.setAttribute('aria-checked', F.own ? 'true' : 'false'); }
  }
  function bar(onChange, m) {
    m = m || 'log'; onCh = onChange; var F = FS[m], barEl = bars[m];
    if (!barEl) {
      barEl = bars[m] = el('div', 'lg-bar'); barEl.id = 'lgBar';
      var seg = el('div', 'lg-seg'); (m === 'ride' ? [['', 'Все'], ['truck', 'Водители'], ['cargo', 'Пассажиры']] : [['', 'Все'], ['cargo', 'Есть груз'], ['truck', 'Есть транспорт']]).forEach(function (x) { var b = el('button', '', x[1]); b.type = 'button'; b.setAttribute('data-side', x[0]); b.addEventListener('click', function () { F.side = x[0]; paint(m); if (onCh) { onCh(); } }); seg.appendChild(b); }); barEl.appendChild(seg);
      var rt = el('div', 'lg-route'), t0 = null, mk = function (id, ph, key) { var i = el('input'); i.type = 'text'; i.id = id; i.placeholder = ph; i.maxLength = 40; i.setAttribute('aria-label', ph); i.value = F[key]; i.addEventListener('input', function () { F[key] = i.value; window.clearTimeout(t0); t0 = window.setTimeout(function () { if (onCh) { onCh(); } }, 200); }); return i; };
      rt.appendChild(mk('lgFrom', 'Откуда', 'from')); rt.appendChild(el('i', '', '→')); rt.appendChild(mk('lgTo', 'Куда', 'to')); barEl.appendChild(rt);
      if (m === 'ride') { barEl.appendChild(el('small', 'lg-tip', 'Пишите город, регион или страну.')); }
      else { var ow = el('button', 'lg-own'); ow.type = 'button'; ow.id = 'lgOwn'; ow.setAttribute('role', 'switch'); ow.appendChild(el('span', '', 'Только собственники, без посредников')); ow.appendChild(el('i', 'pv-sw')); ow.addEventListener('click', function () { F.own = !F.own; paint(m); if (onCh) { onCh(); } }); barEl.appendChild(ow); }
    }
    paint(m); return barEl;
  }
  function filter(list, m) {
    var F = FS[m || 'log'], a = soft(F.from), b = soft(F.to);
    return (list || []).filter(function (p) {
      if (F.side && side(p) !== F.side) { return false; } if (F.own && !owner(p)) { return false; }
      if (a && soft(fact(p, 'Откуда')).indexOf(a) < 0) { return false; } if (b && soft(fact(p, 'Куда')).indexOf(b) < 0) { return false; }
      return true;
    });
  }
  function active(m) { var F = FS[m || 'log']; return !!(F.side || F.from.trim() || F.to.trim() || F.own); }

  window.APP_LOGIST = { shelf: SHELF, suggest: suggest, km: railKm, code: codeOf, isLog: isLog, isRide: isRide, mode: mode, line: line, badges: badges, route: route, bar: bar, filter: filter, active: active, short: shortPlace };
}());
