/* Каналы и Группы. В канале пишет владелец, остальные читают; в группе пишут все участники.
   Общего списка нет: человек видит свои и то, что нашёл поиском. Поиск понимает любой язык и раскладку (js/roomfind.js).
   База: db/25-rooms.txt. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var page = $('groups'), view = $('room'); if (!page || !view) { return; }
  var SRV = window.APP_SERVER, F = window.APP_ROOMFIND;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function city() { return window.APP_ME && window.APP_ME.city ? window.APP_ME.city() : ''; }
  function words(kind) { return kind === 'group' ? { one: 'группа', acc: 'группу', many: 'Группы', mine: 'Мои группы', make: 'Создать группу', fresh: 'Новая группа', find: 'Поиск групп' } : { one: 'канал', acc: 'канал', many: 'Каналы', mine: 'Мои каналы', make: 'Создать канал', fresh: 'Новый канал', find: 'Поиск каналов' }; }
  /* В канале подписчики, в группе участники. Число и слово не разрываются переносом. */
  function people(n, kind) { n = n || 0; var a = n % 10, b = n % 100, f = a === 1 && b !== 11 ? 0 : (a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2); return n + '\u00A0' + (kind === 'group' ? ['участник', 'участника', 'участников'] : ['подписчик', 'подписчика', 'подписчиков'])[f]; }
  function she(kind, he, her) { return kind === 'group' ? her : he; }   // канал — он, группа — она
  function place(r) { return r.city || she(r.kind || tab, 'Международный', 'Международная'); }
  function why(e) { return e && e.noFn ? 'Каналы и группы включатся после обновления базы: файл 25.' : (/fetch|network|Failed/i.test(String(e && e.message)) ? 'Нет связи с сервером.' : String((e && e.message) || 'Не получилось.')); }
  var HUES = [200, 262, 158, 28, 330, 46, 184, 286];
  function ava(node, r) {
    if (r.photo) { node.style.background = '#0A1030 url("' + r.photo + '") center / cover no-repeat'; node.textContent = ''; return; }
    var s = String(r.id || r.title || ''), h = 0; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 997; } var hue = HUES[h % HUES.length];
    node.style.background = 'linear-gradient(135deg, hsl(' + hue + ' 80% 56%), hsl(' + ((hue + 40) % 360) + ' 70% 38%))'; node.textContent = (String(r.title || '?').trim().charAt(0) || '?').toUpperCase();
  }
  function when(iso) { if (!iso) { return ''; } var d = new Date(iso), n = new Date(), hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); return d.toDateString() === n.toDateString() ? hm : ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + hm; }

  /* ================= список: вкладки, поиск, свои ================= */
  var tab = 'channel', q = '', mine = { channel: null, group: null }, found = null, busy = false, token = 0, timer = 0, lastPlan = null;
  var finding = false, sel = [], topicsOpen = false;   /* открыт ли поиск; отмеченные темы; раскрыт ли список тем */
  var body = $('rmBody'), input = $('rmQ');
  function setTab(t) {
    tab = t; $('rmTabC').classList.toggle('on', t === 'channel'); $('rmTabG').classList.toggle('on', t === 'group'); page.setAttribute('data-tab', t);
    var w = words(t); input.placeholder = (t === 'group' ? 'Название группы' : 'Название канала') + ': первые буквы'; $('rmNew').setAttribute('aria-label', w.make); $('rmSearch').setAttribute('aria-label', finding ? 'Закрыть поиск' : w.find);
    found = null; draw(); if (finding && (q || sel.length)) { search(true); } loadMine();
  }
  function loadMine() {
    if (!ONLINE) { mine[tab] = []; draw(); return; }
    if (web()) { webLoad(); return; }
    var t = tab; SRV.roomMine(t).then(function (list) { mine[t] = list; mine.err = ''; if (t === tab && !q) { draw(); } }).catch(function (e) { mine[t] = []; mine.err = why(e); if (t === tab && !q) { draw(); } });
  }
  function mark(node, title) {                       // подсветка набранных букв в названии
    var i = q ? title.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (i < 0) { node.textContent = title; return; }
    node.appendChild(document.createTextNode(title.slice(0, i))); node.appendChild(el('mark', '', title.slice(i, i + q.length))); node.appendChild(document.createTextNode(title.slice(i + q.length)));
  }
  /* Карточка одного размера для всех: слева треть — фото, справа название, тема и город, число подписчиков, последняя запись;
     внизу слева пометки, в правом нижнем углу кнопка. */
  function card(r, i, isMine) {
    var c = el('button', 'rm-card'); c.type = 'button'; c.style.setProperty('--i', Math.min(i, 10));
    var a = el('span', 'rm-pic'); ava(a, r); c.appendChild(a);
    var mid = el('span', 'rm-mid'), name = el('strong'); mark(name, r.title || ''); mid.appendChild(name);
    var bits = []; if (r.topic && F.topicName(r.topic)) { bits.push(F.topicName(r.topic)); } bits.push(place(r));
    var near = !isMine && r.city && city() && r.city.toLowerCase() === city().toLowerCase(), sub = el('span', 'rm-sub');
    if (near) { bits.pop(); sub.appendChild(document.createTextNode(bits.length ? bits.join(' · ') + ' · ' : '')); sub.appendChild(el('b', 'rm-mycity', r.city + ' — ваш город')); } else { sub.textContent = bits.join(' · '); }
    mid.appendChild(sub);
    mid.appendChild(el('span', 'rm-cnt', people(r.members, r.kind || tab)));
    mid.appendChild(el('span', 'rm-last', r.last_text || ''));
    var bot = el('span', 'rm-bot'), tags = el('span', 'rm-tags');
    if (!isMine && r.live > 0) { var live = el('span', 'rm-live'); live.appendChild(el('i')); live.appendChild(document.createTextNode('сейчас ' + r.live)); tags.appendChild(live); }
    var shut = r.open === false, kindWord = (r.kind || tab) === 'group' ? 'закрытая группа' : 'закрытый канал';
    if (shut) { tags.appendChild(el('span', 'rm-lock', isMine ? she(r.kind || tab, 'закрытый', 'закрытая') : kindWord)); }
    if (isMine && r.asks > 0) { tags.appendChild(el('span', 'rm-asks', 'заявки: ' + r.asks)); }
    if (isMine && r.muted) { tags.appendChild(el('span', 'rm-lock', 'без звука')); }
    bot.appendChild(tags);
    if (isMine) { if (r.unread > 0) { bot.appendChild(el('span', 'rm-badge' + (r.muted ? ' quiet' : ''), r.unread > 99 ? '99+' : String(r.unread))); } }
    else { bot.appendChild(el('span', 'rm-go' + (r.mine || (shut && r.asked) ? ' in' : ''), r.mine ? 'Открыть' : (shut ? (r.asked ? 'Заявка отправлена' : 'Подать заявку') : 'Вступить'))); }
    mid.appendChild(bot); c.appendChild(mid);
    c.addEventListener('click', function () { openRoom(r.id); });
    return c;
  }
  function draw() {
    if (web()) { webDraw(); return; } drawnAs = '';
    var w = words(tab); body.textContent = ''; $('rmClear').hidden = !q; page.classList.toggle('busy', busy);
    if (!ONLINE) { body.appendChild(el('p', 'rm-note', 'Каналы и группы работают с интернетом. Откройте приложение без режима показа.')); return; }
    if (finding && !q && !sel.length) { body.appendChild(el('p', 'rm-note rm-find-tip', 'Напишите первые буквы названия или отметьте темы — ' + (tab === 'group' ? 'группы' : 'каналы') + ' появятся здесь.')); return; }
    if (finding) {
      if (q && lastPlan && lastPlan.topicName) { var th = el('div', 'rm-hint'); th.appendChild(el('span', '', 'Ищу и по смыслу:')); th.appendChild(el('b', '', lastPlan.topicName)); body.appendChild(th); }
      if (found === null) { for (var s = 0; s < 3; s++) { body.appendChild(el('div', 'rm-skel')); } return; }
      if (typeof found === 'string') { body.appendChild(el('p', 'rm-note', found)); return; }
      found.forEach(function (r, i) { body.appendChild(card(r, i, false)); });
      var none = el('div', 'rm-none');
      none.appendChild(el('p', '', found.length ? 'Не нашли нужное?' : 'Пока ничего не нашлось.'));
      var mk = el('button', 'rm-make'); mk.type = 'button'; mk.textContent = '+ ' + w.make + (q ? ' «' + q.slice(0, 30) + '»' : ''); mk.addEventListener('click', function () { create(q); }); none.appendChild(mk);
      body.appendChild(none); return;
    }
    var list = mine[tab];
    if (list && list.length) { body.appendChild(el('h3', 'rm-h', w.mine)); list.forEach(function (r, i) { body.appendChild(card(r, i, true)); }); }
    else if (list === null) { body.appendChild(el('div', 'rm-skel')); }
    else if (mine.err) { body.appendChild(el('p', 'rm-note', mine.err)); }
    if (list && !list.length && !mine.err) { body.appendChild(el('p', 'rm-note', (tab === 'group' ? 'У вас пока нет групп.' : 'У вас пока нет каналов.') + (document.documentElement.classList.contains('web') ? ' Напишите название в строке поиска сверху или создайте ' : ' Нажмите лупу слева вверху, чтобы найти, или создайте ') + (tab === 'group' ? 'свою' : 'свой') + '.')); }
    var mk2 = el('button', 'rm-make big'); mk2.type = 'button'; mk2.id = 'rmMake'; mk2.textContent = '+ ' + w.make; mk2.addEventListener('click', function () { create(''); }); body.appendChild(mk2);
    body.appendChild(el('p', 'rm-foot-note', tab === 'channel' ? 'В канале пишете вы, подписчики читают. Подходит для новостей, магазина, мастера.' : 'В группе пишут все участники. Подходит для соседей, класса, команды.'));
  }
  /* ================= ноутбук: слева список (свои или найденные), справа переписка; пока она не выбрана, справа темы ================= */
  function web() { return document.documentElement.classList.contains('web'); }
  var drafts = {};                                   // недописанное в каждом канале и группе: переключился и вернулся, текст на месте
  var drawnAs = '', themes = null, tiles = {};
  var TILE = { football: 'sport-2', sport: 'sport-1', auto: 'auto-2', work: 'jobs-1', realty: 'realty-1', trade: 'jobs-6', food: 'food-5', kids: 'kids-3', study: 'kids-1', health: 'health-2', beauty: 'beauty-3', tech: 'tech-1', games: 'tech-8', music: 'tech-2', movies: 'fun-1', travel: 'travel-2', news: 'biz-4', biz: 'biz-3', home: 'neighbors-5', pets: 'pets-1', fashion: 'clothes-1', humor: 'fun-6' };
  function webLoad() {
    return Promise.all([SRV.roomMine('channel'), SRV.roomMine('group')]).then(function (r) { mine.channel = r[0]; mine.group = r[1]; mine.err = ''; draw(); }).catch(function (e) { if (!mine.channel && !mine.group) { mine.channel = []; mine.group = []; mine.err = why(e); draw(); } });
  }
  function fresh(k) { return (mine[k] || []).reduce(function (n, r) { return n + (r.muted || (cur && cur.id === r.id) ? 0 : r.unread || 0); }, 0); }
  /* сегодня — время, вчера — словом, раньше — день недели или дата */
  function short(iso) {
    if (!iso) { return ''; } var d = new Date(iso), n = new Date(), day = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    return day <= 0 ? ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) : (day === 1 ? 'вчера' : (day < 7 ? ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][d.getDay()] : ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2)));
  }
  function webRow(r, isMine) {
    var on = !!cur && cur.id === r.id, b = el('button', 'rw' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('data-room', r.id); if (on) { b.setAttribute('aria-current', 'true'); }
    var a = el('span', 'rm-ava'); ava(a, r); b.appendChild(a);
    var m = el('span', 'rw-m'), t = el('span', 'rw-t'), nm = el('strong'), d = el('span', 'rw-d'), dr = drafts[r.id];
    mark(nm, r.title || ''); t.appendChild(nm);
    if (isMine && r.muted) { var z = el('i', 'rw-off'); z.innerHTML = BELL_OFF; z.title = 'Без звука'; t.appendChild(z); }
    if (isMine && r.last_at) { t.appendChild(el('time', '', short(r.last_at))); }
    if (!isMine && r.mine) { t.appendChild(el('em', 'rw-in', 'Вы здесь')); }
    if (isMine && dr && !on) { var x = el('span', 'rw-l'); x.appendChild(el('b', '', 'Черновик: ')); x.appendChild(document.createTextNode(dr.slice(0, 80))); d.appendChild(x); }
    else if (isMine) { d.appendChild(el('span', 'rw-l', r.last_text || people(r.members, r.kind || tab))); }
    else { d.appendChild(el('span', 'rw-l', [people(r.members, r.kind || tab)].concat(r.open === false ? ['вход по заявке'] : [], r.city ? [r.city] : []).join(' · '))); }
    if (isMine && r.asks > 0) { d.appendChild(el('em', 'rw-ask', 'Заявки: ' + r.asks)); }
    if (!isMine && r.live > 0) { d.appendChild(el('em', 'rw-live', 'сейчас ' + r.live)); }
    if (isMine && r.unread > 0 && !on) { d.appendChild(el('span', 'rm-badge' + (r.muted ? ' quiet' : ''), r.unread > 99 ? '99+' : String(r.unread))); }
    m.appendChild(t); m.appendChild(d); b.appendChild(m);
    b.addEventListener('click', function () { openRoom(r.id); });
    return b;
  }
  function sigOf(l) { return Array.isArray(l) ? l.map(function (r) { return [r.id, r.title, r.last_text, r.last_at, r.unread, r.muted, r.members, r.asks, r.live, r.mine, (r.photo || '').length, drafts[r.id] || ''].join('~'); }).join('|') : String(l); }
  /* Список перерисовывается, только когда в нём что-то изменилось: он не дёргается при каждом опросе сервера. */
  function webDraw() {
    page.classList.toggle('busy', busy); webTabs(); webThemes();
    var by = finding && !!(q || sel.length), list = mine[tab], sign = [tab, by, q, sel.join(), cur && cur.id, mine.err || '', new Date().toDateString(), sigOf(by ? found : list)].join('#');
    if (sign === drawnAs) { return; } drawnAs = sign;
    var w = words(tab), top = body.scrollTop; body.textContent = '';
    if (!ONLINE) { body.appendChild(el('p', 'rw-note', 'Каналы и группы работают с интернетом.')); return; }
    if (by) {
      var h = el('div', 'rw-by');
      if (q) { h.appendChild(off('«' + q + '»', function () { var f = $('webFind'); if (f) { f.value = ''; } webQuery('', true); })); }
      sel.forEach(function (id) { h.appendChild(off(F.topicName(id), function () { pickTopic(id); })); });
      body.appendChild(h);
      if (found === null) { for (var s = 0; s < 4; s++) { body.appendChild(el('div', 'rm-skel')); } return; }
      if (typeof found === 'string') { body.appendChild(el('p', 'rw-note', found)); return; }
      found.forEach(function (r) { body.appendChild(webRow(r, false)); });
      if (!found.length) {
        body.appendChild(el('p', 'rw-note', 'Пока ничего не нашлось. Создайте ' + w.acc + ' первым: люди найдут вас по названию и теме.'));
        var other = tab === 'group' ? 'channel' : 'group', go = el('button', 'rm-make', 'Искать в разделе «' + words(other).many + '»'); go.type = 'button'; go.id = 'rwOther'; go.addEventListener('click', function () { setTab(other); }); body.appendChild(go);
      }
      return;
    }
    if (!list) { for (var k = 0; k < 4; k++) { body.appendChild(el('div', 'rm-skel')); } return; }
    if (mine.err) { body.appendChild(el('p', 'rw-note', mine.err)); return; }
    list.forEach(function (r) { body.appendChild(webRow(r, true)); });
    if (!list.length) {
      var n = el('div', 'rw-zero'); n.appendChild(el('strong', '', tab === 'group' ? 'У вас пока нет групп' : 'У вас пока нет каналов'));
      n.appendChild(el('p', '', (cur ? 'Напишите название в строке поиска сверху' : 'Выберите тему справа') + ' или создайте ' + (tab === 'group' ? 'свою группу. В ней пишут все: соседи, класс, команда.' : 'свой канал. В нём пишете вы, остальные читают: новости, магазин, мастер.'))); body.appendChild(n);
    }
    body.scrollTop = top;
  }
  function off(t, fn) { var b = el('button', 'rw-chip', t); b.type = 'button'; b.title = 'Убрать'; b.setAttribute('aria-label', 'Убрать: ' + t); b.appendChild(el('i', '', '×')); b.addEventListener('click', fn); return b; }
  function webTabs() {
    [['rmTabC', 'channel'], ['rmTabG', 'group']].forEach(function (x) { var b = $(x[0]), e = b.querySelector('.rw-n'), n = fresh(x[1]); if (!e) { e = el('em', 'rw-n'); b.appendChild(e); } var t = n > 99 ? '99+' : String(n || ''); if (e.textContent !== t) { e.textContent = t; } if (e.hidden !== !n) { e.hidden = !n; } });
  }
  /* Темы: плитки с картинками справа. Можно отметить несколько, найденное появляется слева. */
  function pickTopic(id) { sel = sel.indexOf(id) >= 0 ? sel.filter(function (x) { return x !== id; }) : sel.concat([id]); webQuery(input.value, true); }
  function webQuery(v, now) { input.value = v || ''; q = input.value.trim(); finding = !!(q || sel.length); page.classList.toggle('finding', finding); body.scrollTop = 0; found = finding && now ? null : found; search(!!now); }
  function webReset() { sel = []; finding = false; found = null; page.classList.remove('finding'); }
  function webThemes() {
    if (!themes) {
      themes = el('section', 'rw-th'); themes.id = 'rmThemes'; themes.setAttribute('aria-label', 'Темы каналов и групп');
      var h = el('div', 'rw-th-h'), tx = el('div'); tx.appendChild(el('strong', '', 'Что вам интересно?')); tx.appendChild(el('p')); h.appendChild(tx);
      var c = el('button', 'rw-th-x', 'Снять выбор'); c.type = 'button'; c.id = 'rmThemesX'; c.addEventListener('click', function () { sel = []; webQuery(input.value, true); }); h.appendChild(c); themes.appendChild(h);
      var g = el('div', 'rw-th-g'); F.topics.forEach(function (t) {
        var b = el('button', 'rw-tile'), im = el('img'); b.type = 'button'; b.setAttribute('data-topic', t.id); im.src = 'img/tiles/' + (TILE[t.id] || 'biz-6') + '.webp'; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.width = im.height = 200;
        b.appendChild(im); b.appendChild(el('span', '', t.name)); b.appendChild(el('i')); b.addEventListener('click', function () { pickTopic(t.id); }); tiles[t.id] = b; g.appendChild(b);
      }); themes.appendChild(g); view.parentNode.insertBefore(themes, view.nextSibling);
    }
    var many = tab === 'group' ? 'Группы' : 'Каналы', p = themes.querySelector('p'), say = sel.length ? many + ' по выбранным темам — слева. Нажмите на название, чтобы посмотреть.' : 'Выберите одну или несколько тем. ' + many + ' появятся слева.';
    if (p.textContent !== say) { p.textContent = say; } if ($('rmThemesX').hidden !== !sel.length) { $('rmThemesX').hidden = !sel.length; }
    F.topics.forEach(function (t) { var on = String(sel.indexOf(t.id) >= 0), b = tiles[t.id]; if (b.getAttribute('aria-pressed') !== on) { b.setAttribute('aria-pressed', on); b.classList.toggle('on', on === 'true'); } });
  }
  /* Новое в каналах и группах видно в меню и без захода в раздел; открытый список обновляется сам. */
  var beat = 0;
  window.setInterval(function () {
    if (!ONLINE || !web() || document.hidden || !view.hidden) { return; } beat += 1;
    if (!page.hidden || (beat % 5 === 1 && window.APP_ME && window.APP_ME.ready && window.APP_ME.ready())) { webLoad(); }
  }, 20000);
  /* окно браузера сузили или расширили: раздел перерисовывается под новый вид */
  window.addEventListener('resize', function () { window.setTimeout(function () { if (page.hidden || web() === !!drawnAs) { return; } sel = []; setFind(!!q, true); sideDraw(); sideLoad(); }, 60); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || !web() || page.hidden || document.documentElement.classList.contains('ws-open') || !$('assistant').hidden || !$('voiceSheet').hidden || document.activeElement === $('webFind')) { return; }
    if (back()) { e.preventDefault(); }
  });

  /* Живой поиск: с первой буквы. Ответ на устаревший запрос отбрасывается. */
  function inSel(r) { return !sel.length || sel.indexOf(r.topic) >= 0; }
  function search(now) {
    window.clearTimeout(timer); q = input.value.trim();
    if (!q && !sel.length) { found = null; busy = false; lastPlan = null; token += 1; draw(); return; }
    lastPlan = q ? F.plan(q) : null; if (q && !lastPlan.qs.length) { found = []; draw(); return; }
    if (found === null || typeof found === 'string') { found = null; draw(); } else { $('rmClear').hidden = !q; }
    busy = true; page.classList.add('busy');
    var my = ++token, t = tab, plan = lastPlan, topics = sel.slice();
    timer = window.setTimeout(function () {
      /* есть текст — ищем по буквам и оставляем отмеченные темы; текста нет — берём каналы каждой отмеченной темы */
      var ask = plan ? SRV.roomSearch(t, plan.qs, plan.topic, city()).then(function (l) { return (l || []).filter(inSel); })
        : Promise.all(topics.map(function (id) { var p = F.plan(F.topicName(id) || id); return SRV.roomSearch(t, p.qs, id, city()).then(function (l) { return (l || []).filter(function (r) { return r.topic === id; }); }); }))
          .then(function (parts) { var seen = {}, out = []; parts.forEach(function (l) { l.forEach(function (r) { if (!seen[r.id]) { seen[r.id] = 1; out.push(r); } }); }); return out; });
      ask.then(function (list) { if (my !== token) { return; } busy = false; found = list; draw(); })
        .catch(function (e) { if (my !== token) { return; } busy = false; found = why(e); draw(); });
    }, now ? 0 : 200);
  }
  /* поиск открывается и закрывается лупой; темы — раскрывающийся список с галочками */
  function topicsDraw() {
    var host = $('rmTopics'); host.textContent = ''; host.hidden = !topicsOpen; $('rmTopicsBtn').setAttribute('aria-expanded', topicsOpen ? 'true' : 'false'); $('rmTopicsBtn').classList.toggle('open', topicsOpen);
    $('rmTopicsT').textContent = sel.length ? 'Темы: ' + sel.length + ' выбрано' : 'Выберите по теме';
    if (!topicsOpen) { return; }
    F.topics.forEach(function (t) {
      var on = sel.indexOf(t.id) >= 0, b = el('button', 'rm-topic' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.setAttribute('data-topic', t.id);
      b.appendChild(el('i', 'rm-check')); b.appendChild(el('span', '', t.name));
      b.addEventListener('click', function () { sel = on ? sel.filter(function (x) { return x !== t.id; }) : sel.concat([t.id]); topicsDraw(); found = null; search(true); });
      host.appendChild(b);
    });
    if (sel.length) { var cl = el('button', 'rm-topic-clear', 'Снять все галочки'); cl.type = 'button'; cl.addEventListener('click', function () { sel = []; topicsDraw(); found = null; search(true); }); host.appendChild(cl); }
  }
  function setFind(on, keep) {
    finding = !!on; $('rmFind').hidden = !finding; $('rmSearch').classList.toggle('on', finding); $('rmSearch').setAttribute('aria-expanded', finding ? 'true' : 'false'); $('rmSearch').setAttribute('aria-label', finding ? 'Закрыть поиск' : words(tab).find); page.classList.toggle('finding', finding);
    if (!finding) { input.value = ''; q = ''; sel = []; topicsOpen = false; found = null; lastPlan = null; busy = false; token += 1; }
    topicsDraw(); draw(); if (finding && !keep) { window.setTimeout(function () { input.focus(); }, 60); }
  }
  $('rmSearch').addEventListener('click', function () { if (web()) { if (!view.hidden) { closeRoom(); } return; } setFind(!finding); });
  $('rmTopicsBtn').addEventListener('click', function () { topicsOpen = !topicsOpen; topicsDraw(); });
  input.addEventListener('input', function () { search(false); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); input.blur(); search(true); } });
  $('rmClear').addEventListener('click', function () { input.value = ''; search(true); input.focus(); });
  $('rmTabC').addEventListener('click', function () { setTab('channel'); });
  $('rmTabG').addEventListener('click', function () { setTab('group'); });
  $('rmNew').addEventListener('click', function () { create(q); });
  function open(kind, query) {
    window.clearInterval(poll); cur = null;
    page.hidden = false; view.hidden = true; sheet.hidden = true; body.scrollTop = 0;
    if (web()) { sel = []; input.value = q = query || ''; finding = !!q; found = null; }
    if (query !== undefined) { input.value = query || ''; q = query || ''; if (q) { finding = true; } }
    $('rmFind').hidden = !finding; $('rmSearch').classList.toggle('on', finding); page.classList.toggle('finding', finding); topicsDraw();
    setTab(kind || tab);
  }

  /* ================= шторка: создание, изменение, меню ================= */
  var sheet = $('rmSheet'), box = $('rmSheetBox');
  function sheetOpen(title) { box.textContent = ''; box.classList.remove('pf', 'mk'); var h = el('div', 'rm-sh-head'); h.appendChild(el('strong', '', title)); var x = el('button', 'rm-sh-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', sheetClose); h.appendChild(x); box.appendChild(h); sheet.hidden = false; return box; }
  function sheetClose() { sheet.hidden = true; box.textContent = ''; }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheetClose(); } });
  function row(label, cls, fn) { var b = el('button', 'rm-row' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.addEventListener('click', fn); return b; }

  /* Создать или изменить. room — что меняем; без него создаём новое на текущей вкладке. */
  function create(title, room) {
    var kind = room ? room.kind : tab, w = words(kind), st = { topic: room ? room.topic : (lastPlan && q ? lastPlan.topic : ''), open: room ? room.open !== false : true };
    var b = sheetOpen(room ? 'Изменить' : w.fresh);
    st.photo = room ? room.photo || '' : ''; st.photoNew = false; st.world = room ? !room.city : false;
    var ph = el('div', 'rm-photo'), pv = el('span', 'rm-pic'), pb = el('button', 'rm-photo-btn', 'Выбрать фото'), px = el('button', 'rm-photo-x', 'Убрать'), file = el('input');
    pb.type = px.type = 'button'; pb.id = 'rmPhotoBtn'; file.type = 'file'; file.accept = 'image/*'; file.id = 'rmPhotoFile'; file.hidden = true;
    function phDraw() { ava(pv, { id: room ? room.id : 'new', title: name ? name.value || '?' : '?', photo: st.photo }); px.hidden = !st.photo; pb.textContent = st.photo ? 'Другое фото' : 'Выбрать фото'; }
    pb.addEventListener('click', function () { file.click(); });
    px.addEventListener('click', function () { st.photo = ''; st.photoNew = true; phDraw(); });
    file.addEventListener('change', function () { var f = file.files && file.files[0]; file.value = ''; if (!f) { return; } shrink(f).then(function (d) { st.photo = d; st.photoNew = true; phDraw(); }).catch(function () { msg.textContent = 'Это фото не открылось. Выберите другое.'; }); });
    var pcol = el('div', 'rm-photo-col'); pcol.appendChild(pb); pcol.appendChild(px); pcol.appendChild(el('small', '', 'Фото видно в поиске: с ним вас заметят быстрее.'));
    ph.appendChild(pv); ph.appendChild(pcol); ph.appendChild(file); b.appendChild(ph);
    var name = el('input', 'rm-in'); name.id = 'rmTitle'; name.maxLength = 60; name.placeholder = 'Название'; name.value = room ? room.title : (title || ''); name.autocomplete = 'off'; b.appendChild(name);
    var about = el('textarea', 'rm-in'); about.id = 'rmAbout'; about.maxLength = 300; about.rows = 2; about.placeholder = 'О чём ' + w.one + ' (необязательно)'; about.value = room ? room.about || '' : ''; b.appendChild(about);
    b.appendChild(el('span', 'rm-lab', 'Тема: по ней вас найдут'));
    var chips = el('div', 'rm-chips pick');
    F.topics.forEach(function (t) { var c = el('button', 'rm-chip' + (st.topic === t.id ? ' on' : ''), t.name); c.type = 'button'; c.addEventListener('click', function () { st.topic = st.topic === t.id ? '' : t.id; Array.prototype.forEach.call(chips.children, function (x) { x.classList.remove('on'); }); if (st.topic) { c.classList.add('on'); } }); chips.appendChild(c); });
    b.appendChild(chips);
    b.appendChild(el('span', 'rm-lab', 'Кто может войти'));
    var seg = el('div', 'rm-seg'), o1 = el('button', '', she(kind, 'Открытый', 'Открытая')), o2 = el('button', '', she(kind, 'Закрытый', 'Закрытая')), note = el('p', 'rm-seg-note');
    function segDraw() { o1.classList.toggle('on', st.open); o2.classList.toggle('on', !st.open); note.textContent = st.open ? she(kind, 'Виден', 'Видна') + ' в поиске, войти может любой.' : she(kind, 'Виден в поиске с пометкой «закрытый».', 'Видна в поиске с пометкой «закрытая».') + ' Вступают по заявке, которую вы одобряете, или по вашей ссылке-приглашению.'; }
    o1.type = o2.type = 'button'; o1.id = 'rmOpen'; o2.id = 'rmShut'; o1.addEventListener('click', function () { st.open = true; segDraw(); }); o2.addEventListener('click', function () { st.open = false; segDraw(); });
    seg.appendChild(o1); seg.appendChild(o2); b.appendChild(seg); b.appendChild(note); segDraw();
    var myPages = window.APP_BIZ && window.APP_BIZ.pages ? window.APP_BIZ.pages() : []; var nowAs = !room && window.APP_WEB && window.APP_WEB.as ? window.APP_WEB.as() : ''; st.shop = room ? room.shop || '' : (myPages.some(function (x) { return x.id === nowAs; }) ? nowAs : '');
    if (myPages.length) {
      b.appendChild(el('span', 'rm-lab', 'От чьего имени'));
      var who = el('div', 'rm-chips pick who'), opts = [{ id: '', name: 'Моя личная страница' }].concat(myPages.map(function (x) { return { id: x.id, name: 'Бизнес: ' + x.name }; }));
      opts.forEach(function (o) { var c = el('button', 'rm-chip' + (st.shop === o.id ? ' on' : ''), o.name); c.type = 'button'; c.addEventListener('click', function () { st.shop = o.id; Array.prototype.forEach.call(who.children, function (x) { x.classList.remove('on'); }); c.classList.add('on'); }); who.appendChild(c); });
      b.appendChild(who); b.appendChild(el('p', 'rm-seg-note', she(kind, 'Подписчики', 'Участники') + ' откроют эту страницу кнопкой «Автор».'));
    }
    b.appendChild(el('span', 'rm-lab', 'Для кого'));
    var seg2 = el('div', 'rm-seg'), c1 = el('button', '', 'Мой город'), c2 = el('button', '', she(kind, 'Международный', 'Международная')), cin = el('input', 'rm-in'), cnote = el('p', 'rm-seg-note');
    c1.type = c2.type = 'button'; c1.id = 'rmLocal'; c2.id = 'rmWorld'; cin.id = 'rmCity'; cin.maxLength = 40; cin.placeholder = 'Город'; cin.autocomplete = 'off'; cin.value = room ? room.city || city() : city();
    function cDraw() { c1.classList.toggle('on', !st.world); c2.classList.toggle('on', st.world); cin.hidden = st.world; cnote.textContent = st.world ? 'Для людей из любых городов и стран.' : 'Жителям этого города ' + she(kind, 'он', 'она') + ' покажется в поиске ' + she(kind, 'первым.', 'первой.'); }
    c1.addEventListener('click', function () { st.world = false; cDraw(); }); c2.addEventListener('click', function () { st.world = true; cDraw(); });
    seg2.appendChild(c1); seg2.appendChild(c2); b.appendChild(seg2); b.appendChild(cin); b.appendChild(cnote); cDraw();
    var msg = el('p', 'rm-msg'); msg.setAttribute('aria-live', 'polite'); b.appendChild(msg);
    var go = el('button', 'big-btn', room ? 'Сохранить' : 'Создать'); go.type = 'button'; go.id = 'rmCreate'; b.appendChild(go);
    go.addEventListener('click', function () {
      var t = name.value.trim(); if (t.length < 2) { msg.textContent = 'Название: не короче 2 букв.'; name.focus(); return; }
      go.disabled = true; msg.textContent = '';
      var cty = st.world ? '' : cin.value.trim();
      if (!st.world && !cty) { go.disabled = false; msg.textContent = 'Напишите город или выберите «' + she(kind, 'Международный', 'Международная') + '».'; cin.focus(); return; }
      var d = { kind: kind, title: t, about: about.value.trim(), topic: st.topic, city: cty, open: st.open };
      (room ? SRV.roomUpdate(room.id, d).then(function () { return room.id; }) : SRV.roomCreate(d)).then(function (id) {
        if (!st.photoNew) { return id; }
        return SRV.roomPhoto(id, st.photo).then(function () { return id; }, function (e) { toast(e && e.noFn ? 'Фото включится после обновления базы: файл 26.' : why(e)); return id; });
      }).then(function (id) {
        if ((room ? room.shop || '' : '') === st.shop) { return id; }
        return SRV.roomShop(id, st.shop).then(function () { return id; }, function (e) { toast(e && e.noFn ? 'Страница автора включится после обновления базы: файл 31.' : why(e)); return id; });
      }).then(function (id) {
        sheetClose(); mine[kind] = null; if (!room) { input.value = ''; q = ''; found = null; if (web()) { var wf = $('webFind'); if (wf) { wf.value = ''; } webReset(); } }
        openRoom(id, !room && !st.open);
      }).catch(function (e) { go.disabled = false; msg.textContent = why(e); });
    });
    name.addEventListener('input', function () { if (!st.photo) { phDraw(); } });
    phDraw();
    /* на ноутбуке форма в две колонки: видна целиком, без прокрутки; справа темы и от чьего имени */
    if (web()) {
      b.classList.add('mk'); var L = el('div', 'mk-c'), R = el('div', 'mk-c'), ft = el('div', 'mk-f'), side2 = false;
      Array.prototype.slice.call(b.children, 1).forEach(function (n) {
        if (n === msg || n === go) { ft.appendChild(n); return; }
        if (n.classList.contains('rm-lab')) { side2 = /^(Тема|От чьего)/.test(n.textContent); }
        (side2 ? R : L).appendChild(n);
      });
      b.appendChild(L); b.appendChild(R); b.appendChild(ft);
    }
    window.setTimeout(function () { if (!name.value) { name.focus(); } }, 120);
  }
  /* Фото канала: квадрат 192 точки, обрезка по центру. Маленькое, чтобы поиск оставался быстрым. */
  function shrink(f) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var S = 192, cv = document.createElement('canvas'), g = cv.getContext('2d'), m = Math.min(im.width, im.height); cv.width = cv.height = S;
        if (!m || !g) { bad(new Error('пусто')); return; }
        g.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, S, S);
        var q = 0.78, d = cv.toDataURL('image/jpeg', q); while (d.length > 29000 && q > 0.35) { q -= 0.1; d = cv.toDataURL('image/jpeg', q); }
        if (d.length > 29000) { bad(new Error('велико')); } else { ok(d); }
      };
      im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('не картинка')); };
      im.src = url;
    });
  }

  /* ================= внутри канала или группы ================= */
  var cur = null, posts = [], poll = 0, feed = $('rrFeed'), foot = $('rrFoot'), replyTo = null, replyDraw = function () {};
  var SMILES = ('😀 😁 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😎 🤩 🥳 🤗 🤔 🤨 😐 😴 😌 😢 😭 😡 🤯 😱 🥶 🤒 🤝 👍 👎 👏 🙏 💪 👌 ✌️ 🤞 👋 🙌 🫶 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ⭐ ✨ 🎉 🎁 🎂 🌹 🌷 🌞 🌙 ☔ ❄️ ⚽ 🏀 🏆 🎮 🎵 🎬 📷 📱 💻 📚 ✏️ 📌 📍 ⏰ 💰 💳 🛒 🚗 🚕 🚚 ✈️ 🏠 🏢 🍕 🍔 🍟 🌯 🍗 🍰 🍉 🍎 ☕ 🍵 ✅ ❌ ❗ ❓ 💯 🆗 🔔 🔒').split(' ');
  function isAdmin() { return !!cur && (cur.role === 'owner' || cur.role === 'admin'); }
  function canPost() { return cur && (cur.kind === 'group' ? !!cur.role && (isAdmin() || cur.write_all !== false) : isAdmin()); }
  function canMedia() { return isAdmin() || cur.media_all !== false; }
  /* Колокольчик в шапке: уведомления этого канала или группы включаются и выключаются отдельно от остальных. */
  var BELL_ON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0112 0v5l1.500 2h-15zM10 20a2 2 0 004 0"/></svg>';
  var BELL_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.300 6.200A6 6 0 0118 11v3.500M19.500 18H4.500L6 16v-5c0-.700.100-1.400.300-2M10 20a2 2 0 004 0M3.500 3.500l17 17"/></svg>';
  function bell() {
    var b = $('rrBell'); b.hidden = !(cur && cur.role); if (b.hidden) { return; }
    b.innerHTML = cur.muted ? BELL_OFF : BELL_ON; b.classList.toggle('off', !!cur.muted);
    b.setAttribute('aria-label', cur.muted ? 'Уведомления выключены. Включить' : 'Уведомления включены. Выключить');
  }
  function head() {
    bell();
    ava($('rrAva'), cur); $('rrTitle').textContent = cur.title;
    $('rrSub').textContent = (cur.kind === 'channel' ? 'канал' : 'группа') + ' · ' + people(cur.members, cur.kind) + (cur.open === false ? she(cur.kind, ' · закрытый', ' · закрытая') : '') + (cur.asks > 0 ? ' · заявок: ' + cur.asks : '');
  }
  var EMO = ['❤️', '😂', '👍', '🙏', '🔥', '😮'];
  /* Ссылки в тексте становятся нажимаемыми; всё остальное остаётся текстом (никакой разметки из чужого сообщения). */
  function rich(node, text) {
    var re = /((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi, at = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > at) { node.appendChild(document.createTextNode(text.slice(at, m.index))); }
      var a = el('a', '', m[1]); a.href = /^www\./i.test(m[1]) ? 'https://' + m[1] : m[1]; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow'; node.appendChild(a);
      at = m.index + m[1].length;
    }
    if (at < text.length) { node.appendChild(document.createTextNode(text.slice(at))); }
  }
  function mediaBox(p) {
    var url = SRV.roomFileUrl(p.media), box = el('div', 'rm-media ' + p.mtype);
    if (p.mw > 0 && p.mh > 0) { box.style.aspectRatio = p.mw + ' / ' + Math.max(p.mh, Math.round(p.mw * 0.4)); }   // место занято заранее: лента не прыгает
    if (p.mtype === 'video') {
      var v = el('video'); v.src = url; v.controls = true; v.preload = 'metadata'; v.playsInline = true; v.setAttribute('playsinline', ''); box.appendChild(v);
    } else {
      var im = el('img'); im.src = url; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
      im.addEventListener('click', function (e) { e.stopPropagation(); $('rmZoomImg').src = url; $('rmZoom').hidden = false; });
      box.appendChild(im); if (p.mtype === 'gif') { box.appendChild(el('span', 'rm-gif', 'GIF')); }
    }
    return box;
  }
  function react(p, e) {
    if (!cur.role) { toast('Оценки ставят участники. Сначала вступите.'); return; }
    SRV.roomReact(p.id, e).then(function () { return loadFeed(false); }).catch(function (x) { toast(x && x.noFn ? 'Оценки включатся после обновления базы: файл 27.' : why(x)); });
  }
  function reacts(p) {
    var row = el('div', 'rm-reacts'), has = p.reacts || {};
    EMO.forEach(function (e) { if (has[e] > 0) { var b = el('button', 'rm-re' + (p.my === e ? ' on' : '')); b.type = 'button'; b.appendChild(el('span', '', e)); b.appendChild(el('b', '', String(has[e]))); b.addEventListener('click', function (ev) { ev.stopPropagation(); react(p, e); }); row.appendChild(b); } });
    if (p.reacts !== undefined && cur.reacts !== false) {
      var add = el('button', 'rm-re add'); add.type = 'button'; add.setAttribute('aria-label', 'Оценить'); add.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.500-.6 3.500-1.8M9 10h.01M15 10h.01"/></svg>';
      add.addEventListener('click', function (ev) {
        ev.stopPropagation(); var post = row.closest('.rm-post'), next = post.nextElementSibling, had = next && next.classList.contains('rm-pick');
        Array.prototype.forEach.call(feed.querySelectorAll('.rm-pick'), function (x) { x.parentNode.removeChild(x); });
        if (had) { return; }
        /* панель встаёт отдельной строкой под сообщением, с той же стороны: не закрывает его и не раздвигает экран */
        var pick = el('div', 'rm-pick' + (post.classList.contains('me') ? ' me' : '') + (post.classList.contains('talk') ? '' : ' wide'));
        EMO.forEach(function (e) { var b = el('button', p.my === e ? 'on' : '', e); b.type = 'button'; b.addEventListener('click', function (x) { x.stopPropagation(); react(p, e); }); pick.appendChild(b); });
        post.parentNode.insertBefore(pick, post.nextSibling);
        if (!post.nextElementSibling.nextElementSibling) { feed.scrollTop = feed.scrollHeight; }
      });
      row.appendChild(add);
    }
    return row;
  }
  function bubble(p) {
    var me = p.author === cur.me, b = el('div', 'rm-post' + (cur.kind === 'group' ? ' talk' : '') + (me ? ' me' : '') + (p.media ? ' has-media' : ''));
    if ((cur.kind === 'group' && !me) || (cur.kind === 'channel' && cur.sign && p.name)) { b.appendChild(el('span', 'rm-who', p.name || 'Участник')); }
    b.setAttribute('data-id', p.id);
    if (p.fwd) { b.appendChild(el('span', 'rm-fwd', 'Переслано из «' + p.fwd + '»')); }
    if (p.reply) {
      var qt = el('button', 'rm-quote'); qt.type = 'button'; qt.appendChild(el('b', '', p.reply_name || 'Сообщение')); qt.appendChild(el('span', '', p.reply_text || ''));
      qt.addEventListener('click', function (e) { e.stopPropagation(); var o = feed.querySelector('.rm-post[data-id="' + p.reply + '"]'); if (!o) { toast('Это сообщение выше в ленте.'); return; } o.scrollIntoView({ block: 'center', behavior: 'smooth' }); o.classList.add('flash'); window.setTimeout(function () { o.classList.remove('flash'); }, 1400); });
      b.appendChild(qt);
    }
    if (p.media) { b.appendChild(mediaBox(p)); }
    if (p.body) { var t = el('p'); rich(t, p.body); b.appendChild(t); }
    var foot = el('div', 'rm-pfoot'); foot.appendChild(reacts(p)); var tm = el('time', '', when(p.created_at)); if (p.pinned) { tm.classList.add('pin'); tm.setAttribute('aria-label', 'Закреплено у вас'); } foot.appendChild(tm); b.appendChild(foot);
    b.addEventListener('click', function (e) { if (e.target.closest('a, video, button, img') || (web() && String(window.getSelection()))) { return; } if (web()) { postMenu(p, b, e.clientX, e.clientY); } else { postMenu(p, b); } });
    b.addEventListener('contextmenu', function (e) { if (!web() || e.target.closest('a')) { return; } e.preventDefault(); postMenu(p, b, e.clientX, e.clientY); });
    return b;
  }
  function drawFeed(stick) {
    var atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
    feed.textContent = '';
    if (!posts.length) { feed.appendChild(el('p', 'rm-empty', canPost() ? 'Напишите первое сообщение.' : 'Здесь пока пусто.')); }
    posts.slice().reverse().forEach(function (p) { feed.appendChild(bubble(p)); });
    if (stick || atEnd) { feed.scrollTop = feed.scrollHeight; }
  }
  function drawFoot() {
    foot.textContent = '';
    if (!cur.role && cur.open === false) {
      var a = el('button', cur.asked ? 'rm-mute' : 'big-btn', cur.asked ? 'Заявка отправлена. Отозвать' : 'Подать заявку'); a.type = 'button'; a.id = 'rrAsk';
      a.addEventListener('click', function () {
        a.disabled = true;
        (cur.asked ? SRV.roomAskCancel(cur.id).then(function () { cur.asked = false; toast('Заявка отозвана.'); }) : SRV.roomAsk(cur.id).then(function (st) { if (st === 'member') { mine[cur.kind] = null; return reload(true); } cur.asked = true; SRV.roomNotifyAsk(cur.id); toast('Заявка отправлена. Владелец увидит её и ответит.'); }))
          .then(function () { drawFoot(); if (!cur.role) { closedNote(); } }).catch(function (e) { a.disabled = false; toast(e && e.noFn ? 'Заявки включатся после обновления базы: файл 29.' : why(e)); });
      });
      foot.appendChild(a); return;
    }
    var rid0 = cur.id;
    if (!cur.role) { var j = el('button', 'big-btn', 'Вступить'); j.type = 'button'; j.id = 'rrJoin'; j.addEventListener('click', function () { j.disabled = true; SRV.roomJoin(cur.id).then(function () { mine[cur.kind] = null; (Array.isArray(found) ? found : []).forEach(function (x) { if (x.id === rid0) { x.mine = true; } }); toast('Вы вступили.'); sideLoad(); return reload(true); }).catch(function (e) { j.disabled = false; toast(why(e)); }); }); foot.appendChild(j); return; }
    if (!canPost() && cur.kind === 'group') { foot.appendChild(el('p', 'rm-lock', 'Писать здесь могут только администраторы.')); }
    if (!canPost()) { var m = el('button', 'rm-mute', cur.muted ? 'Включить уведомления' : 'Выключить уведомления'); m.type = 'button'; m.id = 'rrMute'; m.addEventListener('click', mute); foot.appendChild(m); return; }
    var rid = cur.id, wrap = el('div', 'rm-write'), ta = el('textarea'); ta.id = 'rrText'; ta.rows = 1; ta.maxLength = 4000; ta.placeholder = cur.kind === 'channel' ? 'Новость для подписчиков' : 'Сообщение';
    ta.setAttribute('autocorrect', 'on'); ta.setAttribute('autocapitalize', 'sentences'); ta.spellcheck = true;   // подсказки и исправление слов даёт клавиатура телефона
    var clip = el('button', 'rm-clip'); clip.type = 'button'; clip.id = 'rrClip'; clip.setAttribute('aria-label', 'Фото или видео');
    clip.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.500l-8.200 8.200a5 5 0 01-7.100-7.100l8.600-8.600a3.300 3.300 0 014.700 4.700l-8.500 8.500a1.700 1.700 0 01-2.400-2.400l7.800-7.800"/></svg>';
    var file = el('input'); file.type = 'file'; file.accept = 'image/*,video/*'; file.hidden = true; file.id = 'rrFile';
    if (!canMedia()) { clip.hidden = true; }
    var prev = el('div', 'rm-prev'); prev.hidden = true; var pick = null;
    function prevDraw() {
      prev.textContent = ''; prev.hidden = !pick; if (!pick) { return; }
      var th = el(pick.type === 'video' ? 'video' : 'img'); th.src = pick.url; if (pick.type === 'video') { th.muted = true; th.preload = 'metadata'; } prev.appendChild(th);
      prev.appendChild(el('span', '', (pick.type === 'video' ? 'Видео' : (pick.type === 'gif' ? 'GIF' : 'Фото')) + ' · ' + (pick.blob.size / 1048576 < 0.1 ? Math.round(pick.blob.size / 1024) + ' КБ' : (pick.blob.size / 1048576).toFixed(1) + ' МБ')));
      var x = el('button', 'rm-prev-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать файл'); x.addEventListener('click', function () { URL.revokeObjectURL(pick.url); pick = null; prevDraw(); }); prev.appendChild(x);
    }
    clip.addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0]; file.value = ''; if (!f) { return; }
      prepare(f).then(function (m) { if (pick) { URL.revokeObjectURL(pick.url); } pick = m; prevDraw(); ta.placeholder = 'Подпись (необязательно)'; }).catch(function (e) { toast(String(e.message || 'Этот файл не открылся. Выберите другой.')); });
    });
    /* ответ на сообщение: полоска над полем */
    var rbar = el('div', 'rm-reply'); rbar.hidden = true;
    replyDraw = function () {
      rbar.textContent = ''; rbar.hidden = !replyTo; if (!replyTo) { return; }
      var t = el('span', 'rm-reply-t'); t.appendChild(el('b', '', 'Ответ: ' + (replyTo.author === cur.me ? 'себе' : (replyTo.name || 'сообщение')))); t.appendChild(el('span', '', replyTo.body || (replyTo.mtype === 'video' ? 'Видео' : 'Фото'))); rbar.appendChild(t);
      var x = el('button', 'rm-prev-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Не отвечать'); x.addEventListener('click', function () { replyTo = null; replyDraw(); }); rbar.appendChild(x);
    };
    /* смайлики: панель над полем; клавиатура при этом не поднимается */
    var emoBtn = el('button', 'rm-emo-btn'); emoBtn.type = 'button'; emoBtn.id = 'rrEmo'; emoBtn.setAttribute('aria-label', 'Смайлики');
    emoBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.500 14.500c1 1.200 2.200 1.800 3.500 1.800s2.500-.600 3.500-1.800M9 10h.010M15 10h.010"/></svg>';
    var emo = el('div', 'rm-emo'); emo.hidden = true;
    SMILES.forEach(function (e) { var b = el('button', '', e); b.type = 'button'; b.addEventListener('click', function () { var a = ta.selectionStart === null ? ta.value.length : ta.selectionStart, z = ta.selectionEnd === null ? a : ta.selectionEnd; ta.value = ta.value.slice(0, a) + e + ta.value.slice(z); try { ta.setSelectionRange(a + e.length, a + e.length); } catch (x) { /* не страшно */ } fit(); }); emo.appendChild(b); });
    emoBtn.addEventListener('click', function () { emo.hidden = !emo.hidden; emoBtn.classList.toggle('on', !emo.hidden); if (!emo.hidden) { ta.blur(); feed.scrollTop = feed.scrollHeight; } });
    ta.addEventListener('focus', function () { emo.hidden = true; emoBtn.classList.remove('on'); });
    var send = el('button', 'rm-send'); send.type = 'button'; send.id = 'rrSend'; send.setAttribute('aria-label', 'Отправить');
    send.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M12 5l7 7-7 7"/></svg>';
    function fit() { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; if (ta.value.trim()) { drafts[rid] = ta.value; } else { delete drafts[rid]; } }
    ta.addEventListener('input', fit);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && web()) { e.preventDefault(); fire(); } });
    function fire() {
      var t = ta.value.trim(), m = pick; if ((!t && !m) || send.disabled) { return; }
      send.disabled = true; var id = rid; ta.value = ''; fit();   // поле сразу свободно: следующее сообщение можно набирать, не дожидаясь отправки
      var up = m ? (prev.classList.add('busy'), SRV.roomUpload(m.blob, m.ext, m.mime).then(function (path) { return { path: path, type: m.type, w: m.w, h: m.h }; })) : Promise.resolve(null);
      up.then(function (att) {
        var re = replyTo ? replyTo.id : null;
        return SRV.roomPost(id, t, att, re).catch(function (e) { if (re && (e.noFn || /function|argument/i.test(String(e.message)))) { return SRV.roomPost(id, t, att); } throw e; }).catch(function (e) { if (att) { SRV.roomFileRemove(att.path); } if (att && (e.noFn || /function|argument/i.test(String(e.message)))) { throw new Error('Фото и видео включатся после обновления базы: файл 27.'); } throw e; });
      }).then(function () {
        SRV.roomNotify(id); replyTo = null; replyDraw(); emo.hidden = true; emoBtn.classList.remove('on');
        ta.placeholder = cur && cur.kind === 'channel' ? 'Новость для подписчиков' : 'Сообщение'; if (m) { URL.revokeObjectURL(m.url); pick = null; prevDraw(); }
        prev.classList.remove('busy'); send.disabled = false; if (web()) { webLoad(); } return loadFeed(true);
      }).catch(function (e) { prev.classList.remove('busy'); send.disabled = false; if (t && !ta.value) { ta.value = t; fit(); } toast(/row-level|policy|Bucket not found|bucket/i.test(String(e.message)) ? 'Фото и видео включатся после обновления базы: файл 27.' : why(e)); });
    }
    send.addEventListener('click', fire);
    wrap.appendChild(clip); wrap.appendChild(ta); wrap.appendChild(emoBtn); wrap.appendChild(send); foot.appendChild(rbar); foot.appendChild(prev); foot.appendChild(emo); foot.appendChild(wrap); foot.appendChild(file); replyDraw(); if (drafts[rid]) { ta.value = drafts[rid]; fit(); }
    wrap.addEventListener('rm:reply', function () { ta.focus(); });
  }
  /* Готовим файл на телефоне, чтобы не грузить сервер: фото уменьшаем до 1600 точек, гифку и видео берём как есть, но с пределом размера. */
  var MAX_VIDEO = 25, MAX_GIF = 8;
  function prepare(f) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(f), mb = f.size / 1048576;
      if (/^video\//.test(f.type)) {
        var ext = /webm/.test(f.type) ? 'webm' : (/quicktime/.test(f.type) ? 'mov' : (/mp4/.test(f.type) ? 'mp4' : ''));
        if (!ext) { URL.revokeObjectURL(url); bad(new Error('Такое видео не подходит. Нужен обычный файл MP4.')); return; }
        if (mb > MAX_VIDEO) { URL.revokeObjectURL(url); bad(new Error('Видео больше ' + MAX_VIDEO + ' МБ. Обрежьте его или снимите короче.')); return; }
        var v = document.createElement('video'), done = false, fin = function (w, h) { if (done) { return; } done = true; ok({ blob: f, ext: ext, mime: f.type, type: 'video', w: w, h: h, url: url }); };
        v.preload = 'metadata'; v.onloadedmetadata = function () { fin(v.videoWidth || 0, v.videoHeight || 0); }; v.onerror = function () { fin(0, 0); }; window.setTimeout(function () { fin(0, 0); }, 4000); v.src = url; return;
      }
      if (!/^image\//.test(f.type)) { URL.revokeObjectURL(url); bad(new Error('Можно приложить фото, гифку или видео.')); return; }
      var im = new Image();
      im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('Это фото не открылось. Выберите другое.')); };
      im.onload = function () {
        if (f.type === 'image/gif') { if (mb > MAX_GIF) { URL.revokeObjectURL(url); bad(new Error('Гифка больше ' + MAX_GIF + ' МБ.')); return; } ok({ blob: f, ext: 'gif', mime: 'image/gif', type: 'gif', w: im.width, h: im.height, url: url }); return; }
        var k = Math.min(1, 1600 / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d'); g.drawImage(im, 0, 0, w, h);
        cv.toBlob(function (b) { URL.revokeObjectURL(url); if (!b) { bad(new Error('Это фото не открылось. Выберите другое.')); return; } ok({ blob: b, ext: 'jpg', mime: 'image/jpeg', type: 'photo', w: w, h: h, url: URL.createObjectURL(b) }); }, 'image/jpeg', 0.82);
      };
      im.src = url;
    });
  }
  function closedNote() {
    feed.textContent = ''; var box = el('div', 'rm-shut');
    box.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V8a4 4 0 018 0v2.500"/></svg>';
    box.appendChild(el('strong', '', cur.kind === 'group' ? 'Закрытая группа' : 'Закрытый канал'));
    if (cur.about) { box.appendChild(el('p', '', cur.about)); }
    box.appendChild(el('p', '', cur.asked ? 'Заявка отправлена. Когда владелец одобрит её, записи откроются.' : 'Записи видны участникам. Подайте заявку: владелец увидит её и ответит.'));
    feed.appendChild(box);
  }
  function loadFeed(stick) {
    if (!cur) { return Promise.resolve(); }
    if (!cur.role && cur.open === false) { closedNote(); return Promise.resolve(); }
    var id = cur.id;
    return SRV.roomFeed(id).then(function (list) {
      if (!cur || cur.id !== id) { return; }
      var sig = function (l) { return l.map(function (p) { return p.id + ':' + (p.my || '') + (p.pinned ? 'P' : '') + JSON.stringify(p.reacts || 0); }).join('|'); }, changed = sig(list) !== sig(posts);
      if (changed || stick) { posts = list; drawFeed(stick); if (cur.role && !document.hidden) { SRV.roomSeen(id).catch(function () { /* не страшно */ }); } }
    });
  }
  function reload(stick) {
    var id = cur.id;
    return SRV.roomGet(id).then(function (r) { if (!r) { throw new Error('Не найдено или закрыто.'); } cur = r; head(); drawFoot(); loadPins(); return loadFeed(stick); });
  }
  /* На планшете слева остаются все мои группы и каналы, как в Telegram: переход в один тап. На телефоне колонки нет. */
  var side = $('rrSide'), wide = window.matchMedia ? window.matchMedia('(min-width: 700px)') : { matches: false };
  function sideItem(r) {
    var b = el('button', 'rm-si' + (cur && cur.id === r.id ? ' on' : '')); b.type = 'button';
    var a = el('span', 'rm-ava'); ava(a, r); b.appendChild(a);
    var t = el('span', 'rm-si-t'); t.appendChild(el('strong', '', r.title)); t.appendChild(el('small', '', r.last_text || people(r.members, r.kind))); b.appendChild(t);
    if (r.unread > 0 && !(cur && cur.id === r.id)) { b.appendChild(el('span', 'rm-badge' + (r.muted ? ' quiet' : ''), r.unread > 99 ? '99+' : String(r.unread))); }
    b.addEventListener('click', function () { if (!cur || cur.id !== r.id) { openRoom(r.id); } });
    return b;
  }
  /* Панель можно скрыть, если она мешает переписке; выбор запоминается на этом устройстве. */
  var sideOff = false; try { sideOff = window.localStorage.getItem('rooms.sideOff') === '1'; } catch (e) { /* без памяти */ }
  function sideSet(off) {
    sideOff = off; try { window.localStorage.setItem('rooms.sideOff', off ? '1' : '0'); } catch (e) { /* без памяти */ }
    sideDraw(); if (!off) { sideLoad(); }
  }
  function sideDraw() {
    if (web()) { side.textContent = ''; view.classList.remove('side-off'); $('rrSideShow').hidden = true; if (!page.hidden) { draw(); } return; }
    side.textContent = ''; var can = wide.matches && !!cur;
    view.classList.toggle('side-off', can && sideOff); $('rrSideShow').hidden = !(can && sideOff);
    if (!can || sideOff) { return; }
    var first = cur.kind === 'channel' ? 'channel' : 'group', order = [first, first === 'group' ? 'channel' : 'group'], n = 0;
    order.forEach(function (k) {
      var list = mine[k] || []; if (!list.length) { return; }
      var top = el('div', 'rm-side-top'); top.appendChild(el('h3', 'rm-h', words(k).mine));
      if (!n) {
        var hide = el('button', 'rm-side-hide'); hide.type = 'button'; hide.id = 'rrSideHide';
        hide.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.500" width="18" height="15" rx="3"/><path d="M9 4.500v15M15.500 10L13 12l2.500 2"/></svg><span>Скрыть панель</span>';
        hide.addEventListener('click', function () { sideSet(true); }); top.appendChild(hide);
      }
      n += 1; side.appendChild(top); list.forEach(function (r) { side.appendChild(sideItem(r)); });
    });
  }
  $('rrSideShow').addEventListener('click', function () { sideSet(false); });
  function sideLoad() {
    if (web() && ONLINE) { webLoad(); return; }
    if (!wide.matches || !ONLINE || sideOff) { return; }
    Promise.all([SRV.roomMine('group'), SRV.roomMine('channel')]).then(function (r) { mine.group = r[0]; mine.channel = r[1]; sideDraw(); }).catch(function () { /* колонка необязательна */ });
  }
  if (wide.addEventListener) { wide.addEventListener('change', function () { sideDraw(); if (cur) { sideLoad(); } }); }
  $('rmZoom').addEventListener('click', function () { $('rmZoom').hidden = true; $('rmZoomImg').removeAttribute('src'); });
  var sideTick = 0;
  function openRoom(id, invite) {
    if (!ONLINE) { return; }
    if (web() && !invite && cur && cur.id === id && !view.hidden) { if ($('rrText')) { $('rrText').focus(); } return; }
    window.clearInterval(poll); var known = (mine.channel || []).concat(mine.group || [], Array.isArray(found) ? found : []).filter(function (r) { return r.id === id; })[0]; cur = { id: id, title: '…', kind: tab, members: 0, role: '' }; posts = []; replyTo = null; pins = []; pinAt = 0; pinDraw(); popClose();
    view.hidden = false; feed.textContent = ''; foot.textContent = ''; $('rrTitle').textContent = '…'; $('rrSub').textContent = ''; $('rrAva').textContent = ''; $('rrBell').hidden = true;
    if (known) { $('rrTitle').textContent = known.title; ava($('rrAva'), known); }
    sideDraw(); sideLoad();
    reload(true).then(function () {
      if (web() && cur && cur.id === id) { if (!finding && cur.kind !== tab) { setTab(cur.kind); } if ($('rrText')) { $('rrText').focus({ preventScroll: true }); } }
      sideDraw(); if (invite) { share(); }
    }).catch(function (e) { feed.textContent = ''; feed.appendChild(el('p', 'rm-empty', why(e))); });
    poll = window.setInterval(function () { if (!view.hidden && !document.hidden && cur && sheet.hidden) { loadFeed(false).catch(function () { /* следующая попытка */ }); sideTick += 1; if (sideTick % 4 === 0) { sideLoad(); } } }, 5000);
  }
  function closeRoom() { window.clearInterval(poll); view.hidden = true; cur = null; if (!page.hidden) { if (web()) { draw(); } loadMine(); if (q) { search(true); } } }
  function mute() { var on = !cur.muted; SRV.roomMute(cur.id, on).then(function () { cur.muted = on; mine[cur.kind] = null; bell(); drawFoot(); sideLoad(); toast(on ? 'Уведомления этого ' + (cur.kind === 'channel' ? 'канала' : 'чата группы') + ' выключены. Счётчик новых останется.' : 'Уведомления включены.'); }).catch(function (e) { toast(why(e)); }); }
  /* Приглашение: у владельца ссылка с кодом (по ней входят и в закрытый), у остальных — ссылка на открытый канал. */
  function share() {
    var base = window.location.href.split('?')[0].split('#')[0], admin = cur.role === 'owner' || cur.role === 'admin';
    if (!admin && cur.open === false) { toast('Приглашать в закрытый может владелец.'); return; }
    (admin ? SRV.roomCode(cur.id) : Promise.resolve('')).then(function (code) {
      var url = base + (code ? '?room=' + code : '?r=' + cur.id), text = '«' + cur.title + '» в приложении DaiFu';
      if (navigator.share && !web()) { navigator.share({ title: cur.title, text: text, url: url }).catch(function () { /* передумал */ }); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { toast('Ссылка-приглашение скопирована.'); }, function () { toast(url); }); } else { toast(url); }
    }).catch(function (e) { toast(why(e)); });
  }
  function report(post) {
    var b = sheetOpen('Пожаловаться');
    ['Обман или мошенничество', 'Оскорбления, ненависть', 'Запрещённые товары', 'Спам', 'Другое'].forEach(function (r) {
      b.appendChild(row(r, '', function () { SRV.roomReport(cur.id, post ? post.id : null, r).then(function () { sheetClose(); toast('Жалоба отправлена оператору.'); }).catch(function (e) { toast(why(e)); }); }));
    });
  }
  function sure(label, text, fn) {            // опасное действие: второе касание подтверждает
    var b = row(label, 'danger', function () { if (b.getAttribute('data-sure')) { fn(); return; } b.setAttribute('data-sure', '1'); b.textContent = text; });
    return b;
  }
  /* ===== Страница канала или группы: фото, название, быстрые действия, разделы и настройки автора ===== */
  var RI = {
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.500 2h-15zM10 20a2 2 0 004 0"/>', belloff: '<path d="M8.300 6.200A6 6 0 0118 11v3.500M19.500 18H4.500L6 16v-5c0-.700.100-1.400.300-2M10 20a2 2 0 004 0M3.500 3.500l17 17"/>',
    link: '<path d="M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20a7.500 7.500 0 0115 0"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/>', out: '<path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 8l-4 4 4 4M6 12h10"/>',
    people: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500a6.500 6.500 0 0113 0M16 5.200a3.500 3.500 0 010 6.600M18 14.300a6.500 6.500 0 013.500 5.200"/>',
    shield: '<path d="M12 3l7.500 3v5.500c0 4.500-3.200 8-7.500 9.500-4.300-1.500-7.500-5-7.500-9.500V6z"/><path d="M12 8.500l1.100 2.200 2.400.300-1.800 1.700.500 2.400-2.200-1.200-2.200 1.200.500-2.400-1.800-1.700 2.400-.300z"/>',
    ban: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>', ask: '<path d="M4 5h16v11H9l-5 4z"/><path d="M12 8v3M12 13.500h.010"/>',
    heart: '<path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0112 7.500 4.300 4.300 0 0119.500 10c0 5.400-7.500 10-7.500 10z"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19zM4 20h16"/>',
    pic: '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.700"/><path d="M5 17l4.500-4.500 3.500 3.500 2.500-2.500L20 17"/>', sign: '<path d="M4 17c2-5 4-8 5.500-8s.500 6 2 6 2-3 3-3 1 2 2.500 2H20M4 20h16"/>',
    flag: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500v5.500M12 16.500h.010"/>', del: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.500-8.500M16 7l2.500 2.500"/>'
  };
  function svg(k, size) { return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + RI[k] + '</svg>'; }
  function group(b) { var g = el('div', 'rm-grp'); b.appendChild(g); return g; }
  /* строка раздела: значок, название, справа число или значение */
  function line(g, icon, label, value, fn, cls) {
    var r = el('button', 'rm-line' + (cls ? ' ' + cls : '')); r.type = 'button'; r.innerHTML = svg(icon); r.appendChild(el('span', 'rm-line-t', label));
    if (value !== '' && value !== undefined && value !== null) { r.appendChild(el('b', '', String(value))); }
    r.addEventListener('click', fn); g.appendChild(r); return r;
  }
  function lineSure(g, icon, label, text, fn) {
    var r = line(g, icon, label, '', function () { if (r.getAttribute('data-sure')) { fn(); return; } r.setAttribute('data-sure', '1'); r.querySelector('.rm-line-t').textContent = text; }, 'danger'); return r;
  }
  /* переключатель настройки: сохраняется сразу; при отказе возвращается назад */
  function toggle(g, icon, label, hint, key) {
    var r = el('button', 'rm-line sw'); r.type = 'button'; r.setAttribute('role', 'switch'); r.innerHTML = svg(icon);
    var t = el('span', 'rm-line-t'); t.appendChild(document.createTextNode(label)); if (hint) { t.appendChild(el('small', '', hint)); } r.appendChild(t); r.appendChild(el('i', 'rm-sw'));
    function draw() { r.setAttribute('aria-checked', cur[key] ? 'true' : 'false'); } draw();
    r.addEventListener('click', function () {
      var d = {}, was = cur[key]; d[key] = !was; cur[key] = !was; draw(); r.disabled = true;
      SRV.roomSet(cur.id, d).then(function () { r.disabled = false; drawFoot(); drawFeed(false); }).catch(function (e) { cur[key] = was; draw(); r.disabled = false; toast(e && e.noFn ? 'Настройки включатся после обновления базы: файл 34.' : why(e)); });
    });
    g.appendChild(r); return r;
  }
  function menu() {
    if (!cur || !cur.kind) { return; }
    var b = sheetOpen(''), admin = isAdmin(), owner = cur.role === 'owner', w = words(cur.kind), chan = cur.kind === 'channel';
    b.classList.add('pf');
    var top = el('div', 'rm-pf'), a = el('span', 'rm-ava'); ava(a, cur); top.appendChild(a); top.appendChild(el('strong', '', cur.title));
    var meta = [w.one, people(cur.members, cur.kind)]; if (cur.topic && F.topicName(cur.topic)) { meta.push(F.topicName(cur.topic)); } meta.push(place(cur)); meta.push(cur.open === false ? she(cur.kind, 'закрытый', 'закрытая') : she(cur.kind, 'открытый', 'открытая'));
    top.appendChild(el('p', 'rm-meta', meta.join(' · '))); b.appendChild(top);
    if (cur.about) { b.appendChild(el('p', 'rm-about', cur.about)); }
    /* быстрые действия */
    var acts = el('div', 'rm-acts');
    function act(icon, label, fn, id, cls) { var t = el('button', 'rm-act' + (cls ? ' ' + cls : '')); t.type = 'button'; if (id) { t.id = id; } t.innerHTML = svg(icon, 24); t.appendChild(el('span', '', label)); t.addEventListener('click', fn); acts.appendChild(t); return t; }
    if (cur.role) { act(cur.muted ? 'belloff' : 'bell', cur.muted ? 'Звук выкл.' : 'Звук вкл.', function () { sheetClose(); mute(); }, 'rrSound', cur.muted ? 'off' : ''); }
    if (admin || cur.open !== false) { act('link', 'Пригласить', function () { sheetClose(); share(); }, 'rrInvite'); }
    if (cur.role && !owner && cur.owner) { act('user', 'Автор', author, 'rrAuthor'); }
    if (admin) { act('edit', 'Изменить', function () { var r = cur; sheetClose(); create('', r); }, 'rrEdit'); }
    if (cur.role && !owner) {
      var lv = act('out', 'Выйти', function () {
        if (!lv.getAttribute('data-sure')) { lv.setAttribute('data-sure', '1'); lv.querySelector('span').textContent = 'Точно выйти?'; return; }
        SRV.roomLeave(cur.id).then(function () { sheetClose(); mine[cur.kind] = null; closeRoom(); toast('Вы вышли.'); }).catch(function (e) { toast(why(e)); });
      }, 'rrLeave', 'danger');
    }
    if (acts.firstChild) { b.appendChild(acts); }
    /* люди */
    var seeAll = cur.manage && cur.role && (!chan || admin), g = null;
    if (admin && cur.open === false) { g = g || group(b); line(g, 'ask', 'Заявки на вступление', cur.asks > 0 ? cur.asks : '', asks, cur.asks > 0 ? 'accent' : '').id = 'rrAsks'; }
    if (seeAll) { g = g || group(b); line(g, 'people', chan ? 'Подписчики' : 'Участники', cur.members, function () { peopleSheet('all'); }).id = 'rrPeople'; }
    if (cur.manage && admin) { line(g, 'shield', 'Администраторы', cur.admins + 1, function () { peopleSheet('admins'); }).id = 'rrAdmins'; line(g, 'ban', 'Чёрный список', cur.bans, bansSheet).id = 'rrBans'; }
    /* настройки автора */
    if (owner && cur.manage) {
      b.appendChild(el('p', 'rm-cap', 'Настройки ' + (chan ? 'канала' : 'группы')));
      var st = group(b);
      toggle(st, 'heart', 'Оценки', chan ? 'Подписчики ставят оценки записям' : 'Участники ставят оценки сообщениям', 'reacts').id = 'rrSetReacts';
      if (chan) { toggle(st, 'sign', 'Подписывать записи', 'Над записью видно имя того, кто её написал', 'sign').id = 'rrSetSign'; }
      else {
        toggle(st, 'pen', 'Участники пишут', 'Если выключить, писать смогут только администраторы', 'write_all').id = 'rrSetWrite';
        toggle(st, 'pic', 'Фото и видео от участников', 'Если выключить, их отправляют только администраторы', 'media_all').id = 'rrSetMedia';
      }
    }
    if (admin) {
      var lk = group(b);
      lineSure(lk, 'key', 'Новая ссылка-приглашение', 'Старая перестанет работать. Нажмите ещё раз', function () { SRV.roomCode(cur.id, true).then(function () { sheetClose(); toast('Готово: старая ссылка больше не действует.'); }).catch(function (e) { toast(why(e)); }); }).classList.remove('danger');
    }
    var last = group(b);
    if (!owner) { line(last, 'flag', 'Пожаловаться', '', function () { report(null); }).id = 'rrReport'; }
    if (owner) { lineSure(last, 'del', 'Удалить ' + w.acc, 'Удалится всё, вернуть нельзя. Нажмите ещё раз', function () { SRV.roomDelete(cur.id).then(function () { sheetClose(); mine[cur.kind] = null; closeRoom(); toast('Удалено.'); }).catch(function (e) { toast(why(e)); }); }).id = 'rrDelete'; }
  }
  /* Кружок с первой буквой имени: цвет постоянный для каждого человека. */
  var TONES = ['#38BDF8', '#A78BFA', '#34D399', '#F59E0B', '#F472B6', '#F87171', '#22D3EE'];
  function initial(x) { var a = el('span', 'rm-ini', (x.name || '?').trim().charAt(0).toUpperCase()), n = 0, id = String(x.person || ''); for (var i = 0; i < id.length; i += 1) { n = (n + id.charCodeAt(i)) % 997; } a.style.background = TONES[n % TONES.length]; return a; }
  function personRow(x) {
    var r = el('button', 'rm-man'); r.type = 'button'; r.appendChild(initial(x));
    var t = el('span', 'rm-si-t'); t.appendChild(el('strong', '', x.name + (x.person === cur.me ? ' (вы)' : ''))); if (x.handle) { t.appendChild(el('small', '', '@' + x.handle)); } r.appendChild(t);
    if (x.role === 'owner') { r.appendChild(el('em', 'rm-badge own', 'Владелец')); } else if (x.role === 'admin') { r.appendChild(el('em', 'rm-badge adm', 'Админ')); }
    return r;
  }
  function showPerson(id) {
    var c = cur;
    SRV.person(id).then(function (p) { if (!p) { toast('Страница не найдена.'); return; } if (!cur || cur.id !== c.id) { return; } hold = { list: !page.hidden }; sheetClose(); view.hidden = true; page.hidden = true; window.APP_ME.show(p); }).catch(function (e) { toast(why(e)); });
  }
  /* Участники, подписчики или администраторы. Поиск по имени; владелец и администратор управляют касанием строки. */
  function peopleSheet(what) {
    var chan = cur.kind === 'channel', id = cur.id, b = sheetOpen(what === 'admins' ? 'Администраторы' : (chan ? 'Подписчики' : 'Участники')), token = 0, timer = 0;
    var q = el('input', 'rm-find'); q.type = 'search'; q.id = 'rmPeopleQ'; q.placeholder = 'Поиск по имени'; q.setAttribute('aria-label', 'Поиск по имени'); if (what === 'all') { b.appendChild(q); }
    if (what === 'admins') { b.appendChild(el('p', 'rm-meta', cur.role === 'owner' ? 'Администратор пишет, удаляет сообщения и участников, принимает заявки. Назначить можно из списка ' + (chan ? 'подписчиков' : 'участников') + '.' : 'Администраторов назначает владелец.')); }
    var list = el('div', 'rm-grp people'), note = el('p', 'rm-meta', 'Загружаю…'); b.appendChild(note); b.appendChild(list);
    function load() {
      var my = token += 1;
      SRV.roomPeople(id, what, q.value.trim(), 0).then(function (rows) {
        if (my !== token) { return; } list.textContent = ''; note.textContent = rows.length ? (rows.length === 60 ? 'Показаны первые 60. Остальных найдёт поиск.' : '') : 'Никого не нашлось.'; note.hidden = !note.textContent;
        rows.forEach(function (x) { var r = personRow(x); r.addEventListener('click', function () { manage(x, load); }); list.appendChild(r); });
      }).catch(function (e) { note.hidden = false; note.textContent = e && e.noFn ? 'Список включится после обновления базы: файл 34.' : why(e); });
    }
    q.addEventListener('input', function () { window.clearTimeout(timer); timer = window.setTimeout(load, 250); });
    load();
  }
  /* Действия с человеком из списка */
  function manage(x, again) {
    var owner = cur.role === 'owner', admin = isAdmin(), self = x.person === cur.me, id = cur.id, chan = cur.kind === 'channel';
    var can = !self && x.role !== 'owner' && (owner || (admin && x.role === 'member'));
    if (!can) { if (!self) { showPerson(x.person); } return; }
    var b = sheetOpen(x.name), g = group(b);
    function done(text) { toast(text); SRV.roomGet(id).then(function (r) { if (r && cur && cur.id === id) { cur = r; head(); } }); mine[cur.kind] = null; peopleSheet('all'); }
    line(g, 'user', 'Открыть страницу', '', function () { showPerson(x.person); });
    if (owner) {
      line(g, 'shield', x.role === 'admin' ? 'Снять с администраторов' : 'Назначить администратором', '', function () {
        SRV.roomAdmin(id, x.person, x.role !== 'admin').then(function () { done(x.role === 'admin' ? x.name + ' больше не администратор.' : x.name + ' теперь администратор.'); }).catch(function (e) { toast(why(e)); });
      }).id = 'rmMakeAdmin';
    }
    var g2 = group(b);
    lineSure(g2, 'out', chan ? 'Удалить из подписчиков' : 'Удалить из группы', 'Нажмите ещё раз, чтобы удалить', function () { SRV.roomKick(id, x.person, false).then(function () { done(x.name + ': удалён.'); }).catch(function (e) { toast(why(e)); }); }).id = 'rmKick';
    lineSure(g2, 'ban', 'Удалить и закрыть доступ', 'Не сможет вернуться. Нажмите ещё раз', function () { SRV.roomKick(id, x.person, true).then(function () { done(x.name + ': в чёрном списке.'); }).catch(function (e) { toast(why(e)); }); }).id = 'rmBan';
    void again;
  }
  function bansSheet() {
    var id = cur.id, b = sheetOpen('Чёрный список'), note = el('p', 'rm-meta', 'Загружаю…'), list = el('div', 'rm-grp people'); b.appendChild(note); b.appendChild(list);
    SRV.roomBans(id).then(function (rows) {
      note.textContent = rows.length ? 'Эти люди не могут вступить и подать заявку.' : 'Чёрный список пуст. Сюда попадают те, кого удалили с закрытием доступа.';
      rows.forEach(function (x) {
        var r = el('div', 'rm-man'); r.appendChild(initial(x)); var t = el('span', 'rm-si-t'); t.appendChild(el('strong', '', x.name)); if (x.handle) { t.appendChild(el('small', '', '@' + x.handle)); } r.appendChild(t);
        var back = el('button', 'rm-ask-yes', 'Вернуть'); back.type = 'button';
        back.addEventListener('click', function () { back.disabled = true; SRV.roomUnban(id, x.person).then(function () { list.removeChild(r); if (cur && cur.id === id) { cur.bans = Math.max(0, cur.bans - 1); } toast(x.name + ' снова может вступить.'); }).catch(function (e) { back.disabled = false; toast(why(e)); }); });
        r.appendChild(back); list.appendChild(r);
      });
    }).catch(function (e) { note.textContent = e && e.noFn ? 'Чёрный список включится после обновления базы: файл 34.' : why(e); });
  }
  /* Заявки: имя человека, «Принять» и «Отклонить». Принятый сразу становится участником. */
  function asks() {
    var b = sheetOpen('Заявки на вступление'), id = cur.id, note = el('p', 'rm-meta', 'Загружаю…'); b.appendChild(note);
    SRV.roomAsks(id).then(function (list) {
      note.textContent = list.length ? 'Принятый сразу становится участником.' : 'Новых заявок нет.';
      list.forEach(function (x) {
        var r = el('div', 'rm-ask'), t = el('span', 'rm-ask-t'); t.appendChild(el('strong', '', x.name)); t.appendChild(el('small', '', [x.handle ? '@' + x.handle : '', x.city].filter(Boolean).join(' · '))); r.appendChild(t);
        var yes = el('button', 'rm-ask-yes', 'Принять'), no = el('button', 'rm-ask-no', 'Отклонить'); yes.type = no.type = 'button';
        function answer(ok) {
          yes.disabled = no.disabled = true;
          SRV.roomAskAnswer(id, x.person, ok).then(function () { if (ok) { SRV.roomNotifyAccepted(id, x.person); } b.removeChild(r); if (cur && cur.id === id) { cur.asks = Math.max(0, (cur.asks || 1) - 1); if (ok) { cur.members += 1; } head(); mine[cur.kind] = null; } toast(ok ? x.name + ' теперь участник.' : 'Заявка отклонена.'); if (!b.querySelector('.rm-ask')) { note.textContent = 'Новых заявок нет.'; } })
            .catch(function (e) { yes.disabled = no.disabled = false; toast(why(e)); });
        }
        yes.addEventListener('click', function () { answer(true); }); no.addEventListener('click', function () { answer(false); });
        r.appendChild(no); r.appendChild(yes); b.appendChild(r);
      });
    }).catch(function (e) { note.textContent = e && e.noFn ? 'Заявки включатся после обновления базы: файл 29.' : why(e); });
  }
  /* Меню сообщения: небольшое окно рядом с самим сообщением. Сверху оценки, ниже действия со значками. */
  var pop = $('rmPop'), popBox = $('rmPopBox');
  var ICON = {
    reply: '<path d="M9 7L4 12l5 5M4 12h9a7 7 0 017 7"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6.500A2.500 2.500 0 0013.500 4h-7A2.500 2.500 0 004 6.500v7A2.500 2.500 0 006.500 16H8"/>',
    fwd: '<path d="M15 7l5 5-5 5M20 12h-9a7 7 0 00-7 7"/>', pin: '<path d="M14.500 4l5.500 5.500-3 1-3.500 3.500.500 4L12 20l-3.500-4.500L4 20l4.500-4.500L4 12l2-2 4 .500L13.500 7z"/>',
    flag: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500v5.500M12 16.500h.010"/>', del: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>'
  };
  function popClose() { pop.hidden = true; popBox.textContent = ''; }
  pop.addEventListener('click', function (e) { if (e.target === pop) { popClose(); } });
  function item(key, label, fn, cls) {
    var b = el('button', 'rm-mi' + (cls ? ' ' + cls : '')); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.id = { reply: 'rrReply', copy: 'rrCopy', fwd: 'rrFwd', pin: 'rrPin', flag: 'rrFlag', del: 'rrDel' }[key];
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[key] + '</svg>';
    b.appendChild(el('span', '', label)); b.addEventListener('click', fn); return b;
  }
  function postMenu(p, bubble, x, y) {
    var admin = cur.role === 'owner' || cur.role === 'admin'; popBox.textContent = '';
    if (cur.role && p.reacts !== undefined && cur.reacts !== false) {
      var strip = el('div', 'rm-pop-re'); EMO.forEach(function (e) { var b = el('button', p.my === e ? 'on' : '', e); b.type = 'button'; b.addEventListener('click', function () { popClose(); react(p, e); }); strip.appendChild(b); }); popBox.appendChild(strip);
    }
    var list = el('div', 'rm-pop-list');
    if (canPost()) { list.appendChild(item('reply', 'Ответить', function () { replyTo = p; popClose(); replyDraw(); var w = foot.querySelector('.rm-write'); if (w) { w.dispatchEvent(new CustomEvent('rm:reply')); } })); }
    if (p.body) { list.appendChild(item('copy', 'Копировать', function () { popClose(); if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(p.body).then(function () { toast('Скопировано.'); }, function () { /* нет доступа */ }); } })); }
    list.appendChild(item('fwd', 'Переслать', function () { popClose(); forward(p); }));
    list.appendChild(item('pin', p.pinned ? 'Открепить' : 'Закрепить у себя', function () {
      popClose(); SRV.roomPin(p.id, !p.pinned).then(function () { toast(p.pinned ? 'Откреплено.' : 'Закреплено. Это видите только вы.'); loadPins(); return loadFeed(false); }).catch(function (e) { toast(e && e.noFn ? 'Закрепление включится после обновления базы: файл 33.' : why(e)); });
    }));
    if (p.author !== cur.me) { list.appendChild(item('flag', 'Пожаловаться', function () { popClose(); report(p); })); }
    if (p.author === cur.me || admin) {
      var d = item('del', 'Удалить', function () {
        if (!d.getAttribute('data-sure')) { d.setAttribute('data-sure', '1'); d.querySelector('span').textContent = 'Точно удалить?'; return; }
        popClose(); SRV.roomPostDelete(p.id).then(function () { if (p.media && !p.fwd && p.media.indexOf(cur.me + '/') === 0) { SRV.roomFileRemove(p.media); } loadPins(); return loadFeed(false); }).catch(function (e) { toast(why(e)); });
      }, 'danger'); list.appendChild(d);
    }
    popBox.appendChild(list); pop.hidden = false;
    /* место: под сообщением, если хватает высоты, иначе над ним; по ширине — у того же края, но всегда целиком на экране */
    var r = (bubble || feed).getBoundingClientRect(), host = pop.getBoundingClientRect(), w = popBox.offsetWidth, h = popBox.offsetHeight, gap = 8;
    var left = bubble && bubble.classList.contains('me') ? r.right - w : r.left; left = Math.max(host.left + gap, Math.min(left, host.right - w - gap));
    if (x !== undefined) { left = Math.max(host.left + gap, Math.min(x, host.right - w - gap)); r = { top: y, bottom: y - gap }; }
    var top = r.bottom + gap; if (top + h > host.bottom - gap) { top = r.top - h - gap; } top = Math.max(host.top + gap, Math.min(top, host.bottom - h - gap));
    popBox.style.left = (left - host.left) + 'px'; popBox.style.top = (top - host.top) + 'px';
  }
  /* Переслать: выбрать свой канал или группу, где я вправе писать. */
  function forward(p) {
    var b = sheetOpen('Переслать'), note = el('p', 'rm-meta', 'Загружаю…'); b.appendChild(note);
    Promise.all([SRV.roomMine('group'), SRV.roomMine('channel')]).then(function (r) {
      var list = r[0].concat(r[1].filter(function (x) { return x.role === 'owner' || x.role === 'admin'; }));
      note.textContent = list.length ? 'Куда переслать:' : 'Пересылать можно в свои группы и в каналы, которые вы ведёте. Пока таких нет.';
      list.forEach(function (x) {
        var row2 = el('button', 'rm-si'); row2.type = 'button'; var a = el('span', 'rm-ava'); ava(a, x); row2.appendChild(a);
        var t = el('span', 'rm-si-t'); t.appendChild(el('strong', '', x.title)); t.appendChild(el('small', '', (x.kind === 'channel' ? 'канал' : 'группа') + ' · ' + people(x.members, x.kind))); row2.appendChild(t);
        row2.addEventListener('click', function () {
          row2.disabled = true;
          SRV.roomForward(p.id, x.id).then(function () { sheetClose(); SRV.roomNotify(x.id); toast('Переслано: ' + x.title); if (cur && x.id === cur.id) { return loadFeed(true); } })
            .catch(function (e) { row2.disabled = false; toast(e && e.noFn ? 'Пересылка включится после обновления базы: файл 33.' : why(e)); });
        });
        b.appendChild(row2);
      });
    }).catch(function (e) { note.textContent = why(e); });
  }
  /* Личные закрепления: полоска под шапкой. Касание ведёт к сообщению, повторное — к следующему закреплённому. */
  var pins = [], pinAt = 0, pinBar = $('rrPins');
  function pinDraw() {
    pinBar.textContent = ''; pinBar.hidden = !pins.length; if (!pins.length) { return; }
    if (pinAt >= pins.length) { pinAt = 0; } var k = pins[pinAt];
    var t = el('span', 'rm-pin-t'); t.appendChild(el('b', '', 'Закреплено у вас' + (pins.length > 1 ? ' · ' + (pinAt + 1) + ' из ' + pins.length : '')));
    t.appendChild(el('span', '', k.body || (k.mtype === 'video' ? 'Видео' : 'Фото'))); pinBar.appendChild(t);
  }
  function loadPins() {
    if (!cur) { return; } var id = cur.id;
    SRV.roomPins(id).then(function (list) { if (cur && cur.id === id) { pins = list; pinDraw(); } }).catch(function () { pins = []; pinDraw(); });
  }
  pinBar.addEventListener('click', function () {
    var k = pins[pinAt]; if (!k) { return; }
    var o = feed.querySelector('.rm-post[data-id="' + k.id + '"]');
    if (o) { o.scrollIntoView({ block: 'center', behavior: 'smooth' }); o.classList.add('flash'); window.setTimeout(function () { o.classList.remove('flash'); }, 1400); } else { toast('Это сообщение выше в ленте: прокрутите вверх.'); }
    pinAt = (pinAt + 1) % pins.length; window.setTimeout(pinDraw, 600);
  });
  /* Страница автора: рабочая, если канал ведётся от страницы для работы, иначе личная. Видна только участникам.
     Со страницы автора возвращаемся в тот же канал. */
  var hold = null;
  function author() {
    var c = cur; if (!c) { return; }
    var open = function (fn) { if (!cur || cur.id !== c.id) { return; } hold = { list: !page.hidden }; sheetClose(); view.hidden = true; page.hidden = true; fn(); };
    (c.shop ? SRV.shopById(c.shop).then(function (p) { if (p && window.APP_BIZ) { open(function () { window.APP_BIZ.view(p); }); return true; } return false; }) : Promise.resolve(false))
      .then(function (done) { if (done) { return null; } return SRV.person(c.owner).then(function (p) { if (!p) { toast('Страница автора не найдена.'); return; } open(function () { window.APP_ME.show(p); }); }); })
      .catch(function (e) { toast(why(e)); });
  }
  function claim() { if (!hold || !cur) { hold = null; return false; } var h = hold; hold = null; if (h.list) { page.hidden = false; } view.hidden = false; return true; }
  $('rrBack').addEventListener('click', closeRoom);
  $('rrMenu').addEventListener('click', menu);
  $('rrBell').addEventListener('click', mute);
  $('rrInfo').addEventListener('click', menu);

  /* Ссылка-приглашение: ?room=код (вступить сразу) или ?r=номер (открыть и посмотреть). */
  (function invited() {
    var m = /[?&]room=([a-f0-9]{16,40})/.exec(window.location.search), r = /[?&]r=([a-f0-9-]{36})/.exec(window.location.search);
    if (!ONLINE || (!m && !r)) { return; }
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { /* адрес останется */ }
    window.setTimeout(function () {
      if (window.APP_FEED) { window.APP_FEED.go('comm'); } else { open(); }
      if (r) { openRoom(r[1]); return; }
      SRV.roomJoinCode(m[1]).then(function (id) { mine.channel = mine.group = null; openRoom(id); toast('Вы вступили по приглашению.'); }).catch(function (e) { toast(why(e)); });
    }, 1500);
  }());

  /* Для DaiFu: «найди канал про футбол» и «подпиши». */
  function joinTop() {
    var r = Array.isArray(found) ? found[0] : null; if (!r) { return Promise.resolve(null); }
    if (r.mine) { openRoom(r.id); return Promise.resolve(r); }
    return SRV.roomJoin(r.id).then(function () { mine[tab] = null; openRoom(r.id); return r; });
  }
  function back() {
    if (hold) { return false; }                      // поверх открыта страница владельца: её закроет общий «назад»
    if (!$('rmZoom').hidden) { $('rmZoom').hidden = true; return true; }
    if (!pop.hidden) { popClose(); return true; }
    if (!sheet.hidden) { sheetClose(); return true; }
    if (!view.hidden) { closeRoom(); return true; }
    return false;
  }
  window.APP_ROOMS = { unread: function () { return fresh('channel') + fresh('group'); }, media: function () { return !view.hidden && !!$('rrClip') && !$('rrClip').hidden; }, query: function (v, now) { if (web()) { webQuery(v, now); return; } if (!view.hidden) { open(tab); } if (v && !finding) { setFind(true, true); } input.value = v; if (!v && !sel.length) { setFind(false, true); } else { search(!!now); } }, topics: function () { if (finding && !topicsOpen) { topicsOpen = true; topicsDraw(); } }, open: open, back: back, claim: claim, find: function (kind, text) { open(kind, text); search(true); }, joinTop: joinTop, room: openRoom,
    _state: function () { return { tab: tab, q: q, found: Array.isArray(found) ? found.length : found, cur: cur && cur.id, role: cur && cur.role }; } };
}());
