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
  var HIDE = ['chat', 'meEdit', 'biz', 'request', 'flow', 'voiceSheet', 'assistant', 'post', 'adView'];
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
    var sb = sideBtn('Звезда', STAR, function () { star(c, p, !sb.classList.contains('on')); }); sb.classList.add('fd-star'); sb.appendChild(el('span', 'fd-n', '')); side.insertBefore(sb, side.firstChild);
    if (starsOff) { sb.hidden = true; }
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
      return { el: c, topic: x.topic, city: !x.sub, t: new Date(x.created_at).getTime() + Math.min(liked[x.topic] || 0, 5) * H6 };
    }).filter(Boolean).sort(function (a, b) { return b.t - a.t; });
    data.shops.filter(function (x) { return !seen[x.id]; }).forEach(function (x) { pool.push({ el: shopCard(x), topic: '', city: true, shop: true }); });
    people = data.people.length ? peopleCard(data.people) : null;
    cats(); render();
    loadStars(pool.filter(function (x) { return x.el.getAttribute('data-post'); }).map(function (x) { return x.el.getAttribute('data-post'); }));
  }
  /* ---------- категории наверху ленты ---------- */
  var SHORT = { food: 'Еда', grocery: 'Продукты', malls: 'Торговые центры', clothes: 'Одежда', beauty: 'Красота', health: 'Здоровье', home: 'Дом', tech: 'Техника', build: 'Стройка', masters: 'Мастера', auto: 'Авто', realty: 'Недвижимость', gifts: 'Подарки', services: 'Услуги', sport: 'Спорт', fun: 'Развлечения', kids: 'Дети', jobs: 'Работа', travel: 'Путешествия', biz: 'Для дела', pets: 'Животные', neighbors: 'Соседи', life: 'Город' };
  var pool = [], people = null, cat = load('feed.cat', 'all');
  function inCat(x, c) { return c === 'all' || (c === 'city' ? x.city : x.topic === c); }
  function cats() {
    var bar = $('fdCats'), have = {}, order = [];
    pool.forEach(function (x) { if (x.topic && x.topic !== 'life' && !have[x.topic]) { have[x.topic] = 0; order.push(x.topic); } if (x.topic) { have[x.topic] = (have[x.topic] || 0) + 1; } });
    order.sort(function (a, b) { return have[b] - have[a]; });
    var list0 = [{ id: 'all', n: 'Для вас' }];
    if (pool.some(function (x) { return x.city; })) { list0.push({ id: 'city', n: 'Город' }); }
    order.forEach(function (id) { list0.push({ id: id, n: SHORT[id] || topic(id).name || id }); });
    if (!list0.some(function (x) { return x.id === cat; })) { cat = 'all'; }
    bar.textContent = '';
    list0.forEach(function (x) {
      var b = el('button', 'fd-cat' + (x.id === cat ? ' on' : ''), x.n); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', x.id === cat ? 'true' : 'false'); b.setAttribute('data-cat', x.id);
      b.addEventListener('click', function () { cat = x.id; save('feed.cat', cat); cats(); render(); list.scrollTop = 0; }); bar.appendChild(b);
    });
    var on = bar.querySelector('.on'); if (on && on.scrollIntoView && cat !== 'all') { on.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  }
  function render() {
    list.textContent = '';
    var items = pool.filter(function (x) { return inCat(x, cat); }).map(function (x) { return x.el; });
    if (cat === 'all' && people) { items.splice(Math.min(2, items.length), 0, people); }
    if (!items.length) { list.appendChild(cat === 'all' ? emptyCard() : emptyCat()); return; }
    items.forEach(function (c) { list.appendChild(c); });
    list.appendChild(endCard());
  }
  function emptyCat() {
    var name = (($('fdCats').querySelector('.on') || {}).textContent) || '';
    return card({ key: 'empty-' + cat, title: 'В «' + name + '» пока пусто', body: 'Станьте первым: ваша публикация будет здесь наверху.', buttons: canPost ? [action('Опубликовать', function () { close(); window.APP_ADS.open(); }, true)] : [] });
  }
  /* Честный конец ленты: показали всё новое — так и говорим, без бесконечной прокрутки. */
  function endCard() {
    var c = card({ key: 'end', title: 'Вы посмотрели всё новое', body: 'Загляните позже — здесь появится свежее. А пока можно поделиться своим.',
      buttons: canPost ? [action('Опубликовать', function () { close(); window.APP_ADS.open(); }, true), action('Сообщества', function () { go('comm'); })] : [action('Сообщества', function () { go('comm'); }, true)] });
    c.classList.add('fd-endcard'); var s = c.querySelector('.fd-side'); if (s) { s.remove(); } return c;
  }
  /* ---------- звёзды: касание по звезде или двойное касание по публикации ---------- */
  var STAR = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.2 6-.8z"></path></svg>';
  var starsOff = false, stars = {};
  function paintStar(c, s) { var b = c.querySelector('.fd-star'); if (!b) { return; } b.classList.toggle('on', !!(s && s.mine)); b.querySelector('.fd-n').textContent = s && s.n ? String(s.n) : ''; b.setAttribute('aria-pressed', s && s.mine ? 'true' : 'false'); }
  function loadStars(ids) {
    if (!ONLINE || !ids.length || !SRV.postStars) { return; }
    SRV.postStars(ids).then(function (r) {
      if (r === null) { starsOff = true; Array.prototype.forEach.call(document.querySelectorAll('.fd-star'), function (b) { b.hidden = true; }); return; }
      stars = r; pool.forEach(function (x) { var id = x.el.getAttribute('data-post'); if (id) { paintStar(x.el, stars[id]); } });
    }).catch(function () { /* без связи звёзды просто не видны */ });
  }
  function burst(c) { var b = el('span', 'fd-burst'); b.innerHTML = STAR; c.appendChild(b); window.setTimeout(function () { b.remove(); }, 900); }
  function star(c, p, put) {
    if (starsOff) { if (window.APP_SAM) { window.APP_SAM.toast('Звёзды включатся после обновления базы.'); } return; }
    var was = stars[p.id] || { n: 0, mine: false }; if (was.mine === put) { if (put) { burst(c); } return; }
    var now = { n: Math.max(0, was.n + (put ? 1 : -1)), mine: put }; stars[p.id] = now; paintStar(c, now); if (put) { burst(c); }
    var lk = load('feed.likes', {}); lk[p.topic] = Math.max(0, (lk[p.topic] || 0) + (put ? 1 : -1)); save('feed.likes', lk);
    SRV.starPost(p.id, put).then(function (n) { if (typeof n === 'number') { stars[p.id].n = n; paintStar(c, stars[p.id]); } }).catch(function (e) {
      stars[p.id] = was; paintStar(c, was);
      if (e && e.noFn) { starsOff = true; Array.prototype.forEach.call(document.querySelectorAll('.fd-star'), function (b) { b.hidden = true; }); }
      if (window.APP_SAM) { window.APP_SAM.toast(e && e.noFn ? 'Звёзды включатся после обновления базы.' : 'Звезда не сохранилась: нет связи.'); }
    });
  }
  /* двойное касание по публикации — звезда, как в привычных лентах; по кнопкам не срабатывает */
  var lastTap = { t: 0, c: null };
  list.addEventListener('pointerup', function (e) {
    var c = e.target.closest('.fd-post'); if (!c || e.target.closest('button, a, input')) { lastTap.t = 0; return; }
    var now = Date.now();
    if (lastTap.c === c && now - lastTap.t < 320) { lastTap.t = 0; var id = c.getAttribute('data-post'), p = postsById[id]; if (p) { star(c, p, true); } return; }
    lastTap = { t: now, c: c };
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
