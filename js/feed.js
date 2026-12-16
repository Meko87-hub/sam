/* Главный экран: лента «Рядом» и сфера СЭМа с разделами на орбите.
   Первое касание сферы раскрывает разделы, второе включает микрофон. Нижней панели больше нет. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var orb = $('orb'), sphere = $('orbSphere'), veil = $('orbVeil'), hint = $('orbHint'), list = $('fdList');
  var planets = Array.prototype.slice.call(orb.querySelectorAll('.orb-pl'));
  var fromFeed = false, loadedAt = 0, cur = 'feed';
  function load(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* память занята */ } }

  /* ---------- орбита ---------- */
  function isOpen() { return orb.classList.contains('open'); }
  function say(t) { hint.textContent = t || ''; hint.hidden = !t; }
  function open() {
    orb.classList.add('open'); sphere.setAttribute('aria-expanded', 'true'); sphere.setAttribute('aria-label', 'Сказать СЭМу');
    /* Разделы встают дугой над сферой, от каждого к сфере идёт тонкий луч. Радиус подстраивается под ширину экрана. */
    var R = Math.max(118, Math.min(168, window.innerWidth / 2 - 46)), n = planets.length, NS = 'http://www.w3.org/2000/svg', svg = $('orbLines'); svg.textContent = '';
    var arc = document.createElementNS(NS, 'path'); arc.setAttribute('d', 'M' + (-R) + ' 0A' + R + ' ' + R + ' 0 0 1 ' + R + ' 0'); arc.setAttribute('class', 'orb-arc'); svg.appendChild(arc);
    planets.forEach(function (p, i) {
      var a = Math.PI - Math.PI * i / (n - 1), cx = Math.cos(a), cy = -Math.sin(a), x = Math.round(cx * R), y = Math.round(cy * R);
      p.style.transitionDelay = (i * 0.04) + 's'; p.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(1)'; p.classList.toggle('cur', p.getAttribute('data-go') === cur);
      var l = document.createElementNS(NS, 'line'), len = R - 29 - 40; l.setAttribute('x1', cx * 40); l.setAttribute('y1', cy * 40); l.setAttribute('x2', cx * (R - 29)); l.setAttribute('y2', cy * (R - 29));
      l.style.strokeDasharray = len; l.style.strokeDashoffset = len; l.style.transitionDelay = (0.1 + i * 0.04) + 's'; svg.appendChild(l);
    });
    svg.getBoundingClientRect(); Array.prototype.forEach.call(svg.querySelectorAll('line'), function (l) { l.style.strokeDashoffset = 0; });
    say('Ещё раз на сферу — сказать СЭМу');
  }
  function close() {
    orb.classList.remove('open'); sphere.setAttribute('aria-expanded', 'false'); sphere.setAttribute('aria-label', 'СЭМ: открыть разделы');
    planets.forEach(function (p) { p.style.transitionDelay = '0s'; p.style.transform = ''; }); say('');
  }
  sphere.addEventListener('click', function () {
    if (!isOpen()) { open(); return; }
    close(); $('dockMic').click();
  });
  veil.addEventListener('click', close);
  function hideAll() {
    if (window.APP_ME) { window.APP_ME.hide(); }
    if (window.APP_CHAT) { window.APP_CHAT.hide(); }
    ['deals', 'request', 'flow', 'comm', 'biz', 'bizView', 'assistant', 'post', 'adView'].forEach(function (id) { var n = $(id); if (n) { n.hidden = true; } });
  }
  function go(where) {
    if (where === 'new') { close(); if ($('fdNew').hidden) { say('Объявления включатся после обновления базы.'); window.setTimeout(function () { say(''); }, 2600); } else { var onShelf = !$('comm').hidden; hideAll(); $('comm').hidden = !onShelf; cur = onShelf ? 'comm' : 'feed'; window.APP_ADS.open(); } return; }
    close(); cur = where; fromFeed = false; hideAll();
    if (where === 'feed') { if (Date.now() - loadedAt > 60000) { refresh(); } return; }
    if (where === 'comm') { window.APP_COMM.open(); return; }
    if (where === 'find') { window.APP_COMM.open(); cur = 'comm'; window.setTimeout(function () { $('cmFind').focus(); }, 80); return; }
    if (where === 'chats') { $('dockPeople').click(); return; }
    if (where === 'me') { $('meBtn').click(); }
  }
  planets.forEach(function (p) { p.addEventListener('click', function () { go(p.getAttribute('data-go')); }); });

  /* Сфера прячется там, где внизу своё поле или своя кнопка: чат, формы, разговор со СЭМом. */
  var HIDE = ['chat', 'meEdit', 'biz', 'request', 'flow', 'voiceSheet', 'assistant', 'post', 'adView', 'fdSheet'];
  function sync() {
    var hide = HIDE.some(function (id) { var n = $(id); return n && !n.hidden; });
    orb.hidden = hide; if (hide) { close(); }
    document.documentElement.toggleAttribute('data-orb', !hide);
    var top = ['people', 'me', 'comm', 'deals'].filter(function (id) { var n = $(id); return n && !n.hidden; })[0];
    cur = top === 'people' ? 'chats' : (top || 'feed');
    sphere.classList.toggle('armed', $('dockMic').classList.contains('armed'));
    var news = $('dockPeople').classList.contains('news');
    planets.forEach(function (p) { if (p.getAttribute('data-go') === 'chats') { p.classList.toggle('news', news); } });
    sphere.classList.toggle('news', news || $('dockDeals').classList.contains('news'));
    var dl = document.querySelector('#pfRail [data-act=deals]'); if (dl) { dl.classList.toggle('news', $('dockDeals').classList.contains('news')); }
    var pic = $('meBtnPic'), me = $('orbMe'); if (pic && me) { me.innerHTML = pic.innerHTML; }
  }
  if (window.MutationObserver) {
    var mo = new MutationObserver(sync);
    HIDE.concat(['people', 'me', 'comm', 'deals']).forEach(function (id) { var n = $(id); if (n) { mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }); } });
    ['dockMic', 'dockPeople', 'dockDeals'].forEach(function (id) { mo.observe($(id), { attributes: true, attributeFilter: ['class'] }); });
    mo.observe($('meBtnPic'), { childList: true, subtree: true, characterData: true });
  }
  sync();

  /* ---------- лента ---------- */
  var TINTS = [['#0B2340', '#1F5C8C'], ['#2B1840', '#7A3E8C'], ['#3B1F0E', '#8A4A1C'], ['#0F2A26', '#1D7A66'], ['#2A1020', '#8C2F4F'], ['#14213D', '#3F51B5']];
  function tint(key) { var h = 0, s = String(key || ''); for (var i = 0; i < s.length; i += 1) { h = (h * 31 + s.charCodeAt(i)) % 997; } var t = TINTS[h % TINTS.length]; return 'linear-gradient(165deg,' + t[0] + ' 0%,' + t[1] + ' 55%,#05070F 100%)'; }
  function action(text, fn, main) { var b = el('button', 'fd-btn' + (main ? ' main' : ''), text); b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); fn(); }); return b; }
  function share(title) {
    var url = window.location.href.split('?')[0].split('#')[0];
    if (navigator.share) { navigator.share({ title: title, text: title + ' — в приложении СЭМ', url: url }).catch(function () { /* человек передумал */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { if (window.APP_SAM) { window.APP_SAM.toast('Ссылка на приложение скопирована.'); } }); }
  }
  function card(o) {
    var c = el('article', 'fd-card'); c.style.background = tint(o.key);
    if (o.photo) { var bg = el('div', 'fd-photo'); var im = el('img'); im.src = o.photo; im.alt = ''; im.decoding = 'async'; bg.appendChild(im); c.appendChild(bg); }
    var side = el('div', 'fd-side');
    var sh = el('button', 'fd-act'); sh.type = 'button'; sh.setAttribute('aria-label', 'Поделиться');
    sh.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5"></path></svg>';
    sh.addEventListener('click', function (e) { e.stopPropagation(); share(o.title); }); side.appendChild(sh); c.appendChild(side);
    var t = el('div', 'fd-text');
    var who = el('div', 'fd-who'); who.appendChild(el('span', '', o.title)); if (o.tag) { who.appendChild(el('span', 'fd-tag' + (o.gold ? ' gold' : ''), o.tag)); } t.appendChild(who);
    if (o.sub) { t.appendChild(el('div', 'fd-sub', o.sub)); }
    if (o.body) { t.appendChild(el('p', 'fd-body', o.body)); }
    if (o.price) { t.appendChild(el('div', 'fd-price', o.price)); }
    if (o.facts && o.facts.length) { var fl = el('div', 'fd-facts'); o.facts.forEach(function (x) { var r = el('span', 'fd-fact'); r.appendChild(el('i', '', x[0])); r.appendChild(document.createTextNode(' ' + x[1])); fl.appendChild(r); }); t.appendChild(fl); }
    if (o.lines && o.lines.length) { var ul = el('div', 'fd-lines'); o.lines.forEach(function (x) { var r = el('div', 'fd-line'); r.appendChild(el('span', '', x.t)); if (x.p) { r.appendChild(el('strong', '', 'от ' + x.p + ' ман.')); } ul.appendChild(r); }); t.appendChild(ul); }
    if (o.buttons && o.buttons.length) { var bs = el('div', 'fd-btns'); o.buttons.forEach(function (b) { bs.appendChild(b); }); t.appendChild(bs); }
    c.appendChild(t);
    return c;
  }
  function shopCard(p) {
    var kind = window.APP_BIZ ? window.APP_BIZ.kindName(p.kind) : '';
    return card({ key: p.kind + p.name, photo: p.photo, title: p.name, tag: 'Дело', gold: true, sub: [kind, p.city, p.area].filter(Boolean).join(' · '), body: p.about, lines: (p.items || []).slice(0, 3),
      buttons: [action('Открыть', function () { fromFeed = true; window.APP_BIZ.view(p); }, true)] });
  }
  /* Люди в ленте не занимают весь экран своим фото: личное фото — не публикация. Новые люди стоят одной скромной карточкой. */
  function peopleCard(list) {
    var c = el('article', 'fd-card fd-people'); c.style.background = tint('люди');
    var t = el('div', 'fd-text'); t.appendChild(el('div', 'fd-who', 'Новые люди в городе')); t.appendChild(el('div', 'fd-sub', 'Коснитесь, чтобы открыть страницу или написать'));
    var row = el('div', 'fd-faces');
    list.slice(0, 8).forEach(function (p) {
      var b = el('button', 'fd-face'); b.type = 'button';
      var pic = el('span', 'fd-face-pic'); if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; im.decoding = 'async'; pic.appendChild(im); } else { pic.textContent = (p.name || 'Я').charAt(0).toUpperCase(); }
      b.appendChild(pic); b.appendChild(el('span', '', p.name)); if (p.city) { b.appendChild(el('i', '', p.city)); }
      b.addEventListener('click', function () { fromFeed = true; window.APP_ME.show(p); }); row.appendChild(b);
    });
    t.appendChild(row); c.appendChild(t); return c;
  }
  function emptyCard() {
    return card({ key: 'empty', title: 'Здесь будет лента вашего города', sub: 'Дела, люди и новости рядом с вами',
      body: 'Пока здесь тихо. Станьте первым: расскажите о себе или о своём деле, и вас увидят все, кто откроет приложение.',
      buttons: [action('Страница для работы', function () { fromFeed = true; window.APP_BIZ.start(); }, true), action('Моя страница', function () { $('meBtn').click(); })] });
  }
  /* ---------- публикации ---------- */
  var mine = [], shopsById = {}, peopleById = {}, canPost = false;
  function topic(id) { var t = window.APP_COMM ? window.APP_COMM.topics().filter(function (x) { return x.id === id; })[0] : null; return t || { name: '', color: '#CBD5E1' }; }
  function ago(iso) { var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); if (m < 2) { return 'только что'; } if (m < 60) { return m + ' мин назад'; } if (m < 1440) { return Math.round(m / 60) + ' ч назад'; } var d = Math.round(m / 1440); return d < 30 ? d + ' дн назад' : new Date(iso).toLocaleDateString('ru-RU'); }
  function sideBtn(label, svg, fn) { var b = el('button', 'fd-act'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = svg; b.addEventListener('click', function (e) { e.stopPropagation(); fn(b); }); return b; }
  /* опасные действия в два касания: первое спрашивает, второе выполняет */
  function twice(b, ask, run) { if (b.getAttribute('data-sure')) { b.removeAttribute('data-sure'); b.classList.remove('sure'); run(); return; } b.setAttribute('data-sure', '1'); b.classList.add('sure'); if (window.APP_SAM) { window.APP_SAM.toast(ask); } window.setTimeout(function () { b.removeAttribute('data-sure'); b.classList.remove('sure'); }, 4000); }
  function postCard(p) {
    var shop = p.shop ? shopsById[p.shop] : null, man = p.person ? peopleById[p.person] : null; if (!shop && !man) { return null; }
    var size = /_(\d+)x(\d+)\./.exec(p.photo || '') || [0, 3, 4], tp = topic(p.topic), btns = [], isAd = !!p.sub, name = shop ? shop.name : man.name;
    var facts = (p.facts || []).filter(function (x) { return x && x[0] && x[0].charAt(0) !== '_' && x[1]; }), unit = ((p.facts || []).filter(function (x) { return x && x[0] === '_unit'; })[0] || [])[1] || '';
    var price = typeof p.price === 'number' ? ((unit === 'от' ? 'от ' : '') + String(p.price).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (p.cur || '') + (unit && unit !== 'от' ? ' ' + unit : '')) : '';
    if (shop) { btns.push(action('Открыть страницу', function () { fromFeed = true; window.APP_BIZ.view(shop); }, true)); }
    else if (mine.indexOf(p.id) < 0) { btns.push(action('Написать', function () { fromFeed = true; window.APP_CHAT.openWith(man); }, true)); btns.push(action('Страница', function () { fromFeed = true; window.APP_ME.show(man); })); }
    var c = card({ key: p.id, photo: p.url, title: isAd ? (p.title || tp.name) : name, tag: shop ? 'Дело' : '', gold: !!shop,
      sub: [isAd ? name : '', isAd ? String(p.sub).split(' › ').pop() : tp.name, placeOf(p), ago(p.created_at)].filter(Boolean).join(' · '), price: price, facts: isAd ? facts.slice(0, 8) : null, body: p.body, buttons: btns });
    if (isAd) { c.classList.add('fd-ad'); }
    c.classList.add('fd-post'); if (+size[1] > +size[2] * 1.15) { c.classList.add('wide'); }
    var side = c.querySelector('.fd-side');
    c.setAttribute('data-post', p.id); c.setAttribute('data-topic', p.topic || '');
    /* колонка как в TikTok: автор с «+», лайк, комментарии, избранное, поделиться */
    side.textContent = ''; side.classList.add('fd-tt');
    side.appendChild(author(p));
    side.appendChild(sideNum('Нравится', HEART, 'fd-like', function (b) { like(c, p, !b.classList.contains('on')); }));
    side.appendChild(sideNum('Комментарии', BUBBLE, 'fd-cmt', function () { openComments(c, p); }));
    side.appendChild(sideNum('В избранное', FLAG, 'fd-save', function () { keep(c, p); }));
    var sh2 = sideNum('Поделиться', ARROW, 'fd-share', function () { spread(c, p, isAd ? (p.title || tp.name) : name); }); side.appendChild(sh2);
    if (starsOff) { side.querySelector('.fd-like').hidden = true; } if (feedOff) { ['.fd-cmt', '.fd-save', '.fd-follow'].forEach(function (q) { var n = side.querySelector(q); if (n) { n.hidden = true; } }); }
    paintCounts(c); paintFollow(c);
    if (mine.indexOf(p.id) >= 0) {
      side.appendChild(sideBtn('Удалить публикацию', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"></path></svg>', function (b) {
        twice(b, 'Коснитесь ещё раз, чтобы удалить публикацию.', function () { SRV.removePost(p).then(function () { c.remove(); if (window.APP_SAM) { window.APP_SAM.toast('Публикация удалена.'); } }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Не получилось удалить: нет связи.'); } }); });
      }));
    } else {
      side.appendChild(sideBtn('Пожаловаться', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4M6 5h10l-1.500 3.500L16 12H6"></path></svg>', function (b) {
        twice(b, 'Коснитесь ещё раз, чтобы пожаловаться на публикацию.', function () { SRV.reportPost(p.id, '').then(function () { c.remove(); if (window.APP_SAM) { window.APP_SAM.toast('Спасибо. Вы больше не увидите эту публикацию, мы её проверим.'); } hide(p.id); }).catch(function () { if (window.APP_SAM) { window.APP_SAM.toast('Жалоба не отправилась: нет связи.'); } }); });
      }));
    }
    return c;
  }
  function hidden() { return load('feed.hidden', []); }
  function hide(id) { var h = hidden(); h.push(id); save('feed.hidden', h.slice(-200)); }

  /* дела и люди идут вперемешку, чтобы лента не была одним списком */
  function mix(a, b) { var out = [], i = 0; while (i < a.length || i < b.length) { if (i < a.length) { out.push(a[i]); } if (i < b.length) { out.push(b[i]); } i += 1; } return out; }
  function draw(data) {
    list.textContent = '';
    shopsById = {}; peopleById = {}; data.shops.forEach(function (x) { shopsById[x.id] = x; }); data.people.concat(data.postPeople || []).forEach(function (x) { peopleById[x.id] = x; });
    if (data.me) { peopleById[data.me.id] = data.me; }
    mine = data.mine || []; canPost = !!data.posts; $('fdNew').hidden = !canPost;
    var gone = hidden(); postsById = {}; (data.posts || []).forEach(function (x) { postsById[x.id] = x; });
    /* сначала публикации, потом страницы для работы, у которых публикаций в ленте нет */
    var seen = {}; (data.posts || []).forEach(function (x) { if (x.shop) { seen[x.shop] = 1; } });
    var liked = load('feed.likes', {}), H6 = 6 * 3600000;
    pool = (data.posts || []).filter(function (x) { return gone.indexOf(x.id) < 0; }).map(function (x) {
      var c = postCard(x); if (!c) { return null; }
      var promo = (x.facts || []).some(function (f) { return f && (f[0] === '_promo' || f[0] === '_old'); });
      return { el: c, id: x.id, topic: x.topic, person: x.person, shopId: x.shop, promo: promo, t: new Date(x.created_at).getTime() + Math.min(liked[x.topic] || 0, 5) * H6 };
    }).filter(Boolean).sort(function (a, b) { return b.t - a.t; });
    data.shops.filter(function (x) { return !seen[x.id]; }).forEach(function (x) { pool.push({ el: shopCard(x), topic: '', shopId: x.id }); });
    people = data.people.length ? peopleCard(data.people) : null;
    tabs(); render(); loadCounts(); loadMine(); if (tab === 'friends') { loadFriends(); }
  }
  /* ---------- вкладки: Друзья · Подписки · Для вас · Акции, флажок «Избранное» ---------- */
  var pool = [], people = null, tab = load('feed.tab', 'all'), savedMode = false, follows = { people: [], shops: [] }, friends = [], saves = [], feedOff = false;
  if (['friends', 'subs', 'all', 'promo'].indexOf(tab) < 0) { tab = 'all'; }
  var SHORT = { food: 'Еда', grocery: 'Продукты', malls: 'Торговые центры', clothes: 'Одежда', beauty: 'Красота', health: 'Здоровье', home: 'Дом', tech: 'Техника', build: 'Стройка', masters: 'Мастера', auto: 'Авто', realty: 'Недвижимость', gifts: 'Подарки', services: 'Услуги', sport: 'Спорт', fun: 'Развлечения', kids: 'Дети', jobs: 'Работа', travel: 'Путешествия', biz: 'Для дела', pets: 'Животные', neighbors: 'Соседи', life: 'Город' };
  /* интересы из страницы человека («спорт», «машины») превращаются в темы ленты */
  var WORDS = { auto: /маш|авто|car|руль/i, sport: /спорт|футбол|бег|фитнес|тенн|бокс/i, food: /еда|кух|готов|плов|ресторан|кафе/i, beauty: /красот|макияж|ногт|маник|бьюти/i, clothes: /одежд|мод|стил/i, travel: /путеш|туризм|поезд/i, realty: /недвиж|квартир|дом/i, tech: /техн|гаджет|телефон|комп/i, kids: /дет|учёб|учеб|школ/i, pets: /живот|собак|кош|кот/i, fun: /развлеч|кино|музык|игр/i, jobs: /работ|ваканс/i };
  function interests() {
    var tags = ((load('me.profile', {}) || {}).tags || []).join(' '), out = [];
    Object.keys(WORDS).forEach(function (k) { if (WORDS[k].test(tags)) { out.push(k); } });
    var lk = load('feed.likes', {}); Object.keys(lk).sort(function (a, b) { return lk[b] - lk[a]; }).slice(0, 3).forEach(function (k) { if (lk[k] > 0 && out.indexOf(k) < 0) { out.push(k); } });
    return out;
  }
  function inTab(x) {
    if (savedMode) { return !!x.id && saves.indexOf(x.id) >= 0; }
    if (tab === 'all') { return true; }
    if (tab === 'promo') { return !!x.promo; }
    if (tab === 'friends') { return !!x.person && friends.indexOf(x.person) >= 0; }
    if (tab === 'subs') { var t = interests(); return (!!x.person && follows.people.indexOf(x.person) >= 0) || (!!x.shopId && follows.shops.indexOf(x.shopId) >= 0) || (!!x.id && t.indexOf(x.topic) >= 0); }
    return true;
  }
  function tabs() {
    Array.prototype.forEach.call($('fdTabs').children, function (b) { var on = !savedMode && b.getAttribute('data-tab') === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('fdTabs').classList.toggle('dim', savedMode); $('fdSaved').classList.toggle('on', savedMode); $('fdSaved').setAttribute('aria-pressed', savedMode ? 'true' : 'false');
  }
  Array.prototype.forEach.call($('fdTabs').children, function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); save('feed.tab', tab); savedMode = false; tabs(); render(); list.scrollTop = 0; if (tab === 'friends') { loadFriends(); } }); });
  $('fdSaved').addEventListener('click', function () { savedMode = !savedMode; tabs(); render(); list.scrollTop = 0; });
  $('fdFind').addEventListener('click', function () { go('find'); });
  function render() {
    list.textContent = '';
    var items = pool.filter(inTab).map(function (x) { return x.el; });
    if (tab === 'all' && !savedMode && people) { items.splice(Math.min(2, items.length), 0, people); }
    if (!items.length) { list.appendChild(pool.length || tab !== 'all' || savedMode ? emptyTab() : emptyCard()); return; }
    items.forEach(function (c) { list.appendChild(c); });
    list.appendChild(endCard());
  }
  function emptyTab() {
    var T = savedMode ? ['Избранное пока пусто', 'Нажмите на флажок справа у публикации — она сохранится здесь.']
      : tab === 'friends' ? ['Здесь публикации друзей', 'Друзья — это люди, с которыми вы переписывались или которых закрепили. Найдите знакомых в разделе «Чаты».']
      : tab === 'subs' ? ['Здесь ваши подписки и интересы', 'Нажмите «+» на фото автора, чтобы подписаться. А интересы — спорт, машины — укажите на своей странице.']
      : tab === 'promo' ? ['Акций пока нет', 'Здесь будут скидки и распродажи от магазинов и мастеров города.'] : ['Здесь пока пусто', 'Станьте первым: ваша публикация будет здесь наверху.'];
    var btns = [];
    if (tab === 'friends' && !savedMode) { btns.push(action('Чаты', function () { go('chats'); }, true)); }
    if (tab === 'subs' && !savedMode) { btns.push(action('Указать интересы', function () { fromFeed = true; go('me'); if (window.APP_ME && window.APP_ME.edit) { window.APP_ME.edit(); } }, true)); }
    if (savedMode || tab === 'all') { if (canPost) { btns.push(action('Опубликовать', function () { close(); window.APP_ADS.open(); }, true)); } }
    var c = card({ key: 'empty-' + tab + savedMode, title: T[0], body: T[1], buttons: btns }); c.classList.add('fd-emptytab'); var sd = c.querySelector('.fd-side'); if (sd) { sd.remove(); } return c;
  }
  /* Честный конец ленты: показали всё новое — так и говорим, без бесконечной прокрутки. */
  function endCard() {
    var c = card({ key: 'end', title: 'Вы посмотрели всё новое', body: 'Загляните позже — здесь появится свежее. А пока можно поделиться своим.',
      buttons: canPost ? [action('Опубликовать', function () { close(); window.APP_ADS.open(); }, true), action('Сообщества', function () { go('comm'); })] : [action('Сообщества', function () { go('comm'); }, true)] });
    c.classList.add('fd-endcard'); var s = c.querySelector('.fd-side'); if (s) { s.remove(); } return c;
  }
  function loadFriends() {
    if (!ONLINE || !SRV.chats) { return; }
    SRV.chats().then(function (l) {
      var ids = l.map(function (c) { return c.other && c.other.id; }).filter(Boolean);
      (load('me.saved', []) || []).forEach(function (x) { if (x.id && ids.indexOf(x.id) < 0) { ids.push(x.id); } });
      var ch = ids.join() !== friends.join(); friends = ids; if (ch && tab === 'friends' && !savedMode) { render(); }
    }).catch(function () { /* без связи друзей не видно */ });
  }
  function loadMine() {
    if (!ONLINE || !SRV.myFollows) { return; }
    Promise.all([SRV.myFollows().catch(function () { return null; }), SRV.mySaves().catch(function () { return null; })]).then(function (r) {
      if (r[0]) { follows = r[0]; } if (r[1]) { saves = r[1]; }
      pool.forEach(function (x) { paintFollow(x.el); });
      if (tab !== 'all' || savedMode) { render(); }
    });
  }
  /* ---------- правая колонка: автор, лайк, комментарии, избранное, поделиться ---------- */
  var HEART = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.700 7.900 3.800 4.500 7.200 4.500c2 0 3.500 1.100 4.800 2.800 1.300-1.700 2.800-2.800 4.800-2.800 3.400 0 5.500 3.400 4.400 6.600C19.500 15.900 12 20.500 12 20.500z"></path></svg>';
  var BUBBLE = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500c4.900 0 8.500 3.300 8.500 7.400s-3.600 7.400-8.500 7.400c-1 0-2-.1-2.900-.4L4.500 20l1.200-3.700C4.300 15 3.500 13.100 3.500 10.900 3.500 6.800 7.100 3.500 12 3.500z"></path><path d="M8.500 11h.01M12 11h.01M15.500 11h.01" stroke-width="2.600" stroke-linecap="round"></path></svg>';
  var FLAG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.500h12v17.500l-6-4-6 4z"></path></svg>';
  var ARROW = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M13.500 5v4C7 9 4 13 3.500 19c2-3 5-4.500 10-4.500V19l7-7z"></path></svg>';
  var counts = {}, stars = {};
  function num(n) { n = +n || 0; return n >= 1000 ? (Math.round(n / 100) / 10 + ' тыс.').replace('.', ',') : (n ? String(n) : ''); }
  function sideNum(label, svg, cls, fn) { var b = sideBtn(label, svg, fn); b.classList.add('fd-k', cls); b.appendChild(el('span', 'fd-n', '')); return b; }
  function author(p) {
    var shop = p.shop ? shopsById[p.shop] : null, man = p.person ? peopleById[p.person] : null, who = shop || man || {};
    var b = el('button', 'fd-ava'); b.type = 'button'; b.setAttribute('aria-label', 'Страница автора: ' + (who.name || ''));
    if (who.photo) { var im = el('img'); im.src = who.photo; im.alt = ''; b.appendChild(im); } else { b.appendChild(el('span', '', String(who.name || '?').charAt(0).toUpperCase())); }
    b.addEventListener('click', function (e) { e.stopPropagation(); fromFeed = true; if (shop) { window.APP_BIZ.view(shop); } else if (man) { window.APP_ME.show(man); } });
    var plus = el('button', 'fd-follow'); plus.type = 'button'; plus.setAttribute('aria-label', 'Подписаться'); plus.textContent = '+';
    plus.addEventListener('click', function (e) { e.stopPropagation(); doFollow(p, true); });
    var w = el('div', 'fd-avawrap'); w.appendChild(b); w.appendChild(plus); return w;
  }
  function isMineAuthor(p) { var me = load('me.profile', {}) || {}; return mine.indexOf(p.id) >= 0 || (p.person && me.id && p.person === me.id); }
  function followed(p) { return p.shop ? follows.shops.indexOf(p.shop) >= 0 : follows.people.indexOf(p.person) >= 0; }
  function paintFollow(c) { var id = c.getAttribute('data-post'), p = id ? postsById[id] : null, f = c.querySelector('.fd-follow'); if (!p || !f) { return; } f.hidden = feedOff || isMineAuthor(p) || followed(p); }
  function doFollow(p, put) {
    if (feedOff) { toast('Подписки включатся после обновления базы.'); return; }
    var kind = p.shop ? 'shop' : 'person', id = p.shop || p.person, key = p.shop ? 'shops' : 'people';
    follows[key] = follows[key].filter(function (x) { return x !== id; }); if (put) { follows[key].push(id); }
    pool.forEach(function (x) { paintFollow(x.el); }); if (put) { toast('Вы подписались. Новые публикации — во вкладке «Подписки».'); }
    SRV.follow(kind, id, put).catch(function (e) { follows[key] = follows[key].filter(function (x) { return x !== id; }); pool.forEach(function (x) { paintFollow(x.el); }); toast(e && e.noFn ? 'Подписки включатся после обновления базы.' : 'Не получилось: нет связи.'); });
  }
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function paintCounts(c) {
    var id = c.getAttribute('data-post'), k = counts[id] || {}, s = stars[id] || {};
    var likes = k.likes !== undefined ? k.likes : (s.n || 0), liked = k.likes !== undefined ? k.liked : !!s.mine;
    var set = function (cls, n, on) { var b = c.querySelector('.' + cls); if (!b) { return; } b.querySelector('.fd-n').textContent = num(n); if (on !== undefined) { b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } };
    set('fd-like', likes, liked); set('fd-cmt', k.comments || 0); set('fd-save', k.saves || 0, k.saved !== undefined ? k.saved : saves.indexOf(id) >= 0); set('fd-share', k.shares || 0);
  }
  function hideExtra(hideLike) { Array.prototype.forEach.call(document.querySelectorAll('.fd-cmt, .fd-save, .fd-share-n, .fd-follow'), function (b) { b.hidden = true; }); if (hideLike) { Array.prototype.forEach.call(document.querySelectorAll('.fd-like'), function (b) { b.hidden = true; }); } }
  function loadCounts() {
    var ids = pool.map(function (x) { return x.id; }).filter(Boolean); if (!ONLINE || !ids.length || !SRV.postCounts) { return; }
    SRV.postCounts(ids).then(function (r) {
      if (r !== null) { counts = r; pool.forEach(function (x) { if (x.id) { paintCounts(x.el); } }); return; }
      /* 14-feed.txt ещё не выполнен: лайки берём из 13-post-stars.txt, остальное прячем */
      feedOff = true; hideExtra(false);
      return SRV.postStars(ids).then(function (st) { if (st === null) { starsOff = true; hideExtra(true); return; } stars = st; pool.forEach(function (x) { if (x.id) { paintCounts(x.el); } }); });
    }).catch(function () { /* без связи числа просто не видны */ });
  }
  var starsOff = false;
  function burst(c) { var b = el('span', 'fd-burst'); b.innerHTML = HEART; c.appendChild(b); window.setTimeout(function () { b.remove(); }, 900); }
  function bump(id, field, flag, put) { var k = counts[id] = counts[id] || { likes: (stars[id] || {}).n || 0, liked: !!(stars[id] || {}).mine, saves: 0, saved: false, shares: 0, comments: 0 }; k[field] = Math.max(0, (k[field] || 0) + (put ? 1 : -1)); if (flag) { k[flag] = put; } return k; }
  function like(c, p, put) {
    if (starsOff) { toast('Лайки включатся после обновления базы.'); return; }
    var k = counts[p.id] || { liked: !!(stars[p.id] || {}).mine }; if (!!k.liked === put) { if (put) { burst(c); } return; }
    bump(p.id, 'likes', 'liked', put); paintCounts(c); if (put) { burst(c); }
    var lk = load('feed.likes', {}); lk[p.topic] = Math.max(0, (lk[p.topic] || 0) + (put ? 1 : -1)); save('feed.likes', lk);
    SRV.starPost(p.id, put).then(function (n) { if (typeof n === 'number') { counts[p.id].likes = n; paintCounts(c); } }).catch(function (e) {
      bump(p.id, 'likes', 'liked', !put); paintCounts(c); if (e && e.noFn) { starsOff = true; hideExtra(true); } toast(e && e.noFn ? 'Лайки включатся после обновления базы.' : 'Лайк не сохранился: нет связи.');
    });
  }
  function keep(c, p) {
    if (feedOff) { toast('Избранное включится после обновления базы.'); return; }
    var put = saves.indexOf(p.id) < 0; saves = put ? [p.id].concat(saves) : saves.filter(function (x) { return x !== p.id; });
    bump(p.id, 'saves', 'saved', put); paintCounts(c); toast(put ? 'Сохранено в избранное — флажок вверху справа.' : 'Убрано из избранного.');
    SRV.savePost(p.id, put).then(function (n) { if (typeof n === 'number') { counts[p.id].saves = n; paintCounts(c); } }).catch(function (e) {
      saves = !put ? [p.id].concat(saves) : saves.filter(function (x) { return x !== p.id; }); bump(p.id, 'saves', 'saved', !put); paintCounts(c); toast(e && e.noFn ? 'Избранное включится после обновления базы.' : 'Не сохранилось: нет связи.');
    });
  }
  function spread(c, p, title) {
    share(title);
    if (feedOff || !SRV.sharePost) { return; }
    bump(p.id, 'shares', null, true); paintCounts(c);
    SRV.sharePost(p.id).then(function (n) { if (typeof n === 'number') { counts[p.id].shares = n; paintCounts(c); } }).catch(function () { /* счётчик не главное */ });
  }
  /* двойное касание по публикации — лайк, как в TikTok; по кнопкам не срабатывает */
  var lastTap = { t: 0, c: null };
  list.addEventListener('pointerup', function (e) {
    var c = e.target.closest('.fd-post'); if (!c || e.target.closest('button, a, input')) { lastTap.t = 0; return; }
    var now = Date.now();
    if (lastTap.c === c && now - lastTap.t < 320) { lastTap.t = 0; var id = c.getAttribute('data-post'), p = postsById[id]; if (p) { like(c, p, true); } return; }
    lastTap = { t: now, c: c };
  });
  /* ---------- комментарии: шторка снизу ---------- */
  var sheetPost = null, sheetCard = null;
  function ago2(iso) { return ago(iso); }
  function openComments(c, p) {
    if (feedOff) { toast('Комментарии включатся после обновления базы.'); return; }
    sheetPost = p; sheetCard = c; $('fdSheetList').textContent = ''; $('fdSheetList').appendChild(el('p', 'fd-sheet-empty', 'Загружаю…'));
    $('fdSheetTitle').textContent = 'Комментарии'; $('fdSheet').hidden = false; $('fdSheetIn').value = '';
    SRV.comments(p.id).then(function (l) { if (sheetPost !== p) { return; } if (l === null) { feedOff = true; $('fdSheet').hidden = true; toast('Комментарии включатся после обновления базы.'); return; } drawComments(l); })
      .catch(function () { $('fdSheetList').textContent = ''; $('fdSheetList').appendChild(el('p', 'fd-sheet-empty', 'Нет связи. Комментарии появятся, когда связь вернётся.')); });
  }
  function closeComments() { $('fdSheet').hidden = true; sheetPost = null; sheetCard = null; }
  function drawComments(l) {
    var box = $('fdSheetList'), me = load('me.profile', {}) || {}, myPost = sheetPost && mine.indexOf(sheetPost.id) >= 0; box.textContent = '';
    $('fdSheetTitle').textContent = 'Комментарии' + (l.length ? ' · ' + l.length : '');
    if (!l.length) { box.appendChild(el('p', 'fd-sheet-empty', 'Пока никто не написал. Будьте первым — по-доброму.')); return; }
    l.forEach(function (k) {
      var r = el('div', 'fd-cm'), who = k.who || { name: 'Человек', photo: '' }, ava = el('span', 'fd-cm-ava');
      if (who.photo) { var im = el('img'); im.src = who.photo; im.alt = ''; ava.appendChild(im); } else { ava.textContent = String(who.name || '?').charAt(0).toUpperCase(); }
      var t = el('div', 'fd-cm-t'); var h = el('div', 'fd-cm-h'); h.appendChild(el('strong', '', who.name || 'Человек')); h.appendChild(el('span', '', ago2(k.created_at))); t.appendChild(h); t.appendChild(el('p', '', k.body));
      var mineC = me.id && k.person === me.id, act = el('button', 'fd-cm-act', mineC || myPost ? 'Удалить' : 'Пожаловаться'); act.type = 'button';
      act.addEventListener('click', function () {
        if (mineC || myPost) { twice(act, 'Коснитесь ещё раз, чтобы удалить комментарий.', function () { SRV.removeComment(k.id).then(function (okk) { if (okk) { r.remove(); bumpC(-1); } }).catch(function () { toast('Не удалилось: нет связи.'); }); }); }
        else { twice(act, 'Коснитесь ещё раз, чтобы пожаловаться на комментарий.', function () { SRV.reportComment(k.id).then(function () { r.remove(); toast('Спасибо. Вы больше не увидите этот комментарий.'); }).catch(function () { toast('Не отправилось: нет связи.'); }); }); }
      });
      t.appendChild(act); r.appendChild(ava); r.appendChild(t); box.appendChild(r);
    });
    box.scrollTop = box.scrollHeight;
  }
  function bumpC(d) { if (!sheetPost) { return; } var k = counts[sheetPost.id] = counts[sheetPost.id] || { likes: 0, saves: 0, shares: 0, comments: 0 }; k.comments = Math.max(0, (k.comments || 0) + d); if (sheetCard) { paintCounts(sheetCard); } }
  $('fdSheetVeil').addEventListener('click', closeComments); $('fdSheetClose').addEventListener('click', closeComments);
  $('fdSheetForm').addEventListener('submit', function (e) {
    e.preventDefault(); var v = $('fdSheetIn').value.trim(); if (!v || !sheetPost) { return; }
    var me = load('me.profile', {}) || {}; if (!me.handle) { closeComments(); toast('Чтобы писать комментарии, заполните свою страницу.'); fromFeed = true; go('me'); if (window.APP_ME && window.APP_ME.edit) { window.APP_ME.edit(); } return; }
    $('fdSheetSend').disabled = true; var post = sheetPost;
    SRV.addComment(post.id, v).then(function () { $('fdSheetIn').value = ''; bumpC(1); return SRV.comments(post.id); }).then(function (l) { if (l && sheetPost === post) { drawComments(l); } })
      .catch(function (err) { toast(err && /грубые|Слишком много/.test(err.message) ? err.message : 'Не отправилось: нет связи.'); })
      .then(function () { $('fdSheetSend').disabled = false; });
  });
  var postsById = {};
  var DEMO = { shops: [{ id: 'd1', name: 'Кафе «Айна»', kind: 'cafe', city: 'Ашхабад', area: 'Мир 2', about: 'Сегодня плов на углях. Столики до 21:00.', items: [{ t: 'Плов', p: '30' }, { t: 'Манты', p: '25' }], photo: '' }],
    people: [{ id: 'd2', handle: 'selbi', name: 'Сельби', city: 'Ашхабад', about: 'Закат над Копетдагом сегодня.', tags: [], photo: '' }] };
  function refresh() {
    loadedAt = Date.now();
    if (!ONLINE) { draw(DEMO); Array.prototype.slice.call(list.querySelectorAll('.fd-who')).forEach(function (w) { w.appendChild(el('span', 'fd-tag', 'Пример')); }); return; }
    if (!list.children.length) { list.appendChild(el('p', 'fd-wait', 'Загружаю ленту…')); }
    Promise.all([SRV.feed(), SRV.posts().catch(function () { return null; }), SRV.shops().catch(function () { return []; }), SRV.myCard ? SRV.myCard().catch(function () { return null; }) : null]).then(function (x) {
      var d = x[0]; if (x[1]) { d.posts = x[1].list; d.mine = x[1].mine; d.postPeople = x[1].people; } if (x[2].length) { d.shops = x[2].slice(0, 30); x[2].forEach(function (q) { shopsById[q.id] = q; }); d.allShops = x[2]; } d.me = x[3]; return d;
    }).then(function (d) { draw(d); (d.allShops || []).forEach(function (q) { shopsById[q.id] = q; }); }).catch(function () { loadedAt = 0; if (!list.querySelector('.fd-card')) { list.textContent = ''; list.appendChild(el('p', 'fd-wait', 'Нет связи с сервером. Лента появится, когда связь вернётся.')); } });
  }
  refresh();
  window.setInterval(function () { if (document.visibilityState === 'visible' && cur === 'feed' && Date.now() - loadedAt > 120000) { refresh(); } }, 30000);

  $('fdNew').addEventListener('click', function () { close(); window.APP_ADS.open(); });
  $('adClose').addEventListener('click', function () { $('adView').hidden = true; $('adBody').textContent = ''; });

  /* Первое знакомство: сфера один раз сама раскрывает разделы. */
  /* в автоматических проверках знакомство не мешает нажатиям, если проверка не просит его явно */
  if (!load('orb.told', false) && (!navigator.webdriver || load('orb.force', false))) {
    window.setTimeout(function () { if (orb.hidden || isOpen()) { return; } save('orb.told', true); open(); say('Это разделы. Коснитесь сферы ещё раз, чтобы сказать СЭМу.'); }, 1400);
  }

  /* Город объявления; страна добавляется, только если она не та, где живёт читатель. */
  function placeOf(p) { var c = ((p.facts || []).filter(function (x) { return x && x[0] === '_country'; })[0] || [])[1] || ''; return c && p.city && c !== window.APP_REGION.name() ? c + ', ' + p.city : (p.city || ''); }
  window.APP_FEED = { place: placeOf, refresh: refresh, go: go, open: open, close: close,
    /* после публикации: лента сверху и свежая */
    fresh: function () { hideAll(); cur = 'feed'; loadedAt = 0; refresh(); list.scrollTop = 0; },
    /* объявление, открытое с полки сообщества */
    view: function (p, data) { (data.people || []).forEach(function (x) { peopleById[x.id] = x; }); (data.shops || []).forEach(function (x) { shopsById[x.id] = x; }); if (data.me) { peopleById[data.me.id] = data.me; } mine = data.mine || mine; var c = postCard(p); if (!c) { return; } var b = $('adBody'); b.textContent = ''; b.appendChild(c); $('adView').hidden = false; },
    price: function (p) { var u = ((p.facts || []).filter(function (x) { return x && x[0] === '_unit'; })[0] || [])[1] || ''; return typeof p.price === 'number' ? ((u === 'от' ? 'от ' : '') + String(p.price).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (p.cur || '') + (u && u !== 'от' ? ' ' + u : '')) : ''; },
    ago: ago,
    /* экран, открытый из ленты, при закрытии возвращает в ленту */
    claim: function () { var f = fromFeed; fromFeed = false; return f; } };
}());
