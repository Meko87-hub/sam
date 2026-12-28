/* Страница списков человека: Публикации, Подписчики, Подписки, Друзья.
   Открывается на весь экран с четырёх счётчиков страницы «Я» и со страницы другого человека.
   В списке у каждой строки справа кнопка «Подписаться» или «Отписаться»; нажатие на фото или имя открывает страницу человека.
   Владелец страницы решает, что из четырёх разделов видно другим (Настройки → «Кто видит мою страницу»). Сам он видит всё. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER;
  var TABS = [['posts', 'Публикации'], ['followers', 'Подписчики'], ['following', 'Подписки'], ['friends', 'Друзья']];
  var meId = '', box = null, tabsEl = null, noteEl = null, findEl = null, listEl = null, who = null, own = false, tab = 'followers', part = 'people', subEl = null, stats = {}, hide = [], seq = 0, done = null, timer = 0, changed = false;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  function toast(t) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(t); } }
  function num(n) { n = +n || 0; return n >= 1000000 ? (Math.round(n / 100000) / 10) + ' млн' : (n >= 10000 ? Math.round(n / 1000) + ' тыс.' : String(n)); }
  function hidden(k) { return hide.indexOf(k) >= 0; }

  function build() {
    box = el('section', 'ppl'); box.id = 'pplPage'; box.hidden = true;
    var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'pplBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', close);
    var t = el('b', 'ppl-title'); t.id = 'pplTitle'; head.appendChild(back); head.appendChild(t); head.appendChild(el('span', 'ppl-gap')); box.appendChild(head);
    tabsEl = el('div', 'ppl-tabs'); tabsEl.id = 'pplTabs'; tabsEl.setAttribute('role', 'tablist'); box.appendChild(tabsEl);
    var body = el('div', 'ppl-body'); body.id = 'pplBody';
    noteEl = el('p', 'ppl-note'); noteEl.id = 'pplNote'; body.appendChild(noteEl);
    findEl = el('input', 'ppl-find'); findEl.id = 'pplFind'; findEl.type = 'search'; findEl.placeholder = 'Найти по имени или @имени'; findEl.autocomplete = 'off'; findEl.setAttribute('aria-label', 'Поиск в списке');
    findEl.addEventListener('input', function () { window.clearTimeout(timer); timer = window.setTimeout(load, 350); }); body.appendChild(findEl);
    listEl = el('div', 'ppl-list'); listEl.id = 'pplList'; body.appendChild(listEl); box.appendChild(body); document.body.appendChild(box);
  }
  /* «Подписки» делятся на людей и бизнес: списки и числа раздельные (файл базы 82; до него список общий, как раньше) */
  function split() { return tab === 'following' && stats && stats.following_biz !== undefined; }
  function drawSub() {
    if (!subEl) { subEl = el('div', 'ppl-sub'); subEl.id = 'pplSub'; subEl.setAttribute('role', 'tablist'); findEl.parentNode.insertBefore(subEl, findEl); }
    subEl.textContent = ''; subEl.hidden = !split(); if (subEl.hidden) { return; }
    [['people', 'Люди', stats.following], ['biz', 'Бизнес', stats.following_biz]].forEach(function (x) {
      var b = el('button', x[0] === part ? 'on' : ''); b.type = 'button'; b.setAttribute('data-sub', x[0]); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', x[0] === part ? 'true' : 'false');
      b.appendChild(el('span', '', x[1])); b.appendChild(el('strong', '', num(x[2])));
      b.addEventListener('click', function () { if (part === x[0]) { return; } part = x[0]; findEl.value = ''; drawSub(); load(); });
      subEl.appendChild(b);
    });
  }
  function drawTabs() {
    tabsEl.textContent = '';
    TABS.forEach(function (x) {
      var b = el('button', 'ppl-tab' + (x[0] === tab ? ' on' : '')); b.type = 'button'; b.id = 'pplTab-' + x[0]; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', x[0] === tab ? 'true' : 'false');
      b.appendChild(el('span', '', x[1])); b.appendChild(el('strong', '', num(stats[x[0]])));
      if (x[0] === 'friends' && own && stats.asks > 0) { b.appendChild(el('i', 'ppl-ask', String(stats.asks))); }
      b.addEventListener('click', function () { if (tab === x[0]) { return; } tab = x[0]; part = 'people'; findEl.value = ''; drawTabs(); load(); });
      tabsEl.appendChild(b);
    });
    drawSub();
    var on = tabsEl.querySelector('.on'); if (on && on.scrollIntoView) { try { on.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { /* старый браузер */ } }
  }
  function empty(text, lock) { var e = el('div', 'ppl-empty' + (lock ? ' lock' : '')); if (lock) { e.appendChild(el('i', '', '🔒')); } e.appendChild(el('span', '', text)); listEl.appendChild(e); }
  function note() {
    var t = '';
    if (own && hidden(tab)) { t = ({ posts: 'Список ваших публикаций', followers: 'Ваших подписчиков', following: 'Ваши подписки', friends: 'Ваших друзей' })[tab] + (tab === 'posts' ? ' видите только вы.' : ' видите только вы.') + ' Изменить: Настройки → «Кто видит мою страницу».'; }
    noteEl.textContent = t; noteEl.hidden = !t;
  }

  /* ---------- публикации ---------- */
  function loadPosts(my) {
    findEl.hidden = true;
    if (!own && hidden('posts')) { empty((who.name || 'Человек') + ' не показывает список своих публикаций.', true); return; }
    listEl.appendChild(el('div', 'ppl-wait', 'Загружаю…'));
    SRV.posts('', who.id).then(function (d) {
      if (my !== seq) { return; } listEl.textContent = '';
      var list = d ? (d.list || []).filter(function (p) { return p.person === who.id; }) : [];
      if (!list.length) { empty(own ? 'У вас пока нет публикаций. Нажмите «+» в ленте, чтобы добавить первую.' : 'Публикаций пока нет.'); return; }
      var grid = el('div', 'ppl-grid');
      list.forEach(function (p) {
        var c = el('button', 'ppl-post'); c.type = 'button'; c.setAttribute('aria-label', p.title || p.body || 'Публикация');
        if (p.url) { var im = el('img'); im.src = p.url; im.alt = ''; im.loading = 'lazy'; c.appendChild(im); } else { c.appendChild(el('span', 'ppl-ptxt', p.title || p.body || 'Объявление')); }
        if (p.vurl) { c.appendChild(el('i', 'ppl-vid', '▶')); }
        if (p.title) { c.appendChild(el('b', '', p.title)); }
        c.addEventListener('click', function () { if (!window.APP_FEED || !window.APP_FEED.view) { return; } box.hidden = true; window.APP_FEED.view(p, d); });
        grid.appendChild(c);
      });
      listEl.appendChild(grid);
    }).catch(function () { if (my !== seq) { return; } listEl.textContent = ''; empty('Не получилось загрузить. Проверьте связь.'); });
  }

  /* ---------- люди ---------- */
  function avatar(r) {
    var a = el('span', 'ppl-ava' + (r.what === 'shop' ? ' shop' : ''));
    if (r.photo) { var im = el('img'); im.src = r.photo; im.alt = ''; a.appendChild(im); } else { a.textContent = (r.name || '?').charAt(0).toUpperCase(); }
    return a;
  }
  function paint(b, r) {
    if (r.what === 'person' && r.id === meId) { b.hidden = true; return; }
    b.hidden = false; b.disabled = false;
    if (r.friend === 'in' && own && tab === 'friends') { b.textContent = 'Принять'; b.className = 'ppl-btn prime'; return; }
    if (r.i_follow) { b.textContent = 'Отписаться'; b.className = 'ppl-btn'; } else { b.textContent = 'Подписаться'; b.className = 'ppl-btn prime'; }
  }
  function act(b, r) {
    b.disabled = true;
    if (r.friend === 'in' && own && tab === 'friends') {
      SRV.friendAsk(r.id).then(function () { r.friend = 'ok'; stats.friends = (+stats.friends || 0) + 1; stats.asks = Math.max(0, (+stats.asks || 0) - 1); changed = true; drawTabs(); paint(b, r); var s = b.parentNode.querySelector('.ppl-sub'); if (s) { s.textContent = sub(r); } var n0 = b.parentNode.querySelector('.ppl-no'); if (n0) { n0.remove(); } toast('Теперь вы друзья.'); })
        .catch(function (e) { b.disabled = false; toast(e && e.message ? e.message : 'Не получилось. Проверьте связь.'); });
      return;
    }
    var put = !r.i_follow;
    SRV.follow(r.what === 'shop' ? 'shop' : 'person', r.id, put).then(function () {
      r.i_follow = put; changed = true; paint(b, r);
      if (own) { var fk = r.what === 'shop' && stats.following_biz !== undefined ? 'following_biz' : 'following'; stats[fk] = Math.max(0, (+stats[fk] || 0) + (put ? 1 : -1)); drawTabs(); }
    }).catch(function (e) { b.disabled = false; toast(e && e.message ? e.message : 'Не получилось. Проверьте связь.'); });
  }
  function sub(r) {
    var parts = [];
    if (r.what === 'shop') { parts.push('Страница дела'); } else if (r.handle) { parts.push('@' + r.handle); }
    if (r.city) { parts.push(r.city); }
    if (r.friend === 'in' && own && tab === 'friends') { parts.push('зовёт в друзья'); } else if (r.friend === 'out' && own && tab === 'friends') { parts.push('заявка отправлена'); } else if (r.friend === 'ok' && tab !== 'friends') { parts.push('друг'); } else if (r.follows_me && tab !== 'followers') { parts.push('подписан на вас'); }
    return parts.join(' · ');
  }
  function row(r) {
    var x = el('div', 'ppl-row'); x.setAttribute('data-id', r.id);
    var go = el('button', 'ppl-who'); go.type = 'button'; go.appendChild(avatar(r));
    var t = el('span', 'ppl-txt'); t.appendChild(el('b', '', r.name)); t.appendChild(el('span', 'ppl-sub', sub(r))); go.appendChild(t);
    go.addEventListener('click', function () { visit(r); });
    var b = el('button', 'ppl-btn'); b.type = 'button'; paint(b, r); b.addEventListener('click', function () { act(b, r); });
    x.appendChild(go); x.appendChild(b);
    if (r.friend === 'in' && own && tab === 'friends') {   /* заявку в друзья можно и отклонить */
      var no = el('button', 'ppl-no', '✕'); no.type = 'button'; no.setAttribute('aria-label', 'Отклонить заявку');
      no.addEventListener('click', function () {
        if (r.friend !== 'in') { return; } no.disabled = true;
        SRV.friendRemove(r.id).then(function () { x.remove(); stats.asks = Math.max(0, (+stats.asks || 0) - 1); changed = true; drawTabs(); toast('Заявка отклонена.'); if (!listEl.querySelector('.ppl-row')) { empty('Друзей пока нет. Позвать в друзья можно со страницы человека.'); } })
          .catch(function () { no.disabled = false; toast('Не получилось. Проверьте связь.'); });
      });
      x.appendChild(no);
    }
    return x;
  }
  function visit(r) {
    if (r.what === 'shop') {
      if (!SRV.shopById || !window.APP_BIZ) { return; }
      SRV.shopById(r.id).then(function (s) { if (s) { box.hidden = true; window.APP_BIZ.view(s); } else { toast('Этой страницы уже нет.'); } }).catch(function () { toast('Не получилось открыть. Проверьте связь.'); });
      return;
    }
    if (r.id === meId) { box.hidden = true; if (window.APP_ME) { window.APP_ME.open(); } return; }
    box.hidden = true; if (done) { done(changed); } done = null;
    window.APP_ME.show({ id: r.id, name: r.name, handle: r.handle, city: r.city, photo: r.photo, about: '', tags: [] });
  }
  function loadList(my, off) {
    findEl.hidden = false;
    if (!own && hidden(tab)) { findEl.hidden = true; empty((who.name || 'Человек') + ' не показывает ' + (tab === 'followers' ? 'своих подписчиков' : (tab === 'following' ? 'свои подписки' : 'своих друзей')) + '.', true); return; }
    var wait = el('div', 'ppl-wait', 'Загружаю…'); listEl.appendChild(wait);
    var biz = split() && part === 'biz';
    SRV.peopleList(who.id, biz ? 'biz' : tab, findEl.value.trim(), off).then(function (rows) {
      if (my !== seq) { return; } wait.remove();
      var more = listEl.querySelector('.ppl-more'); if (more) { more.remove(); }
      if (!rows.length && !off) {
        var q = findEl.value.trim();
        empty(q ? 'Никого не нашлось по запросу «' + q + '».' : (tab === 'followers' ? (own ? 'На вас пока никто не подписан.' : 'Подписчиков пока нет.') : (tab === 'following' ? (biz ? (own ? 'Вы пока не подписаны ни на одну страницу дела.' : 'Подписок на бизнес пока нет.') : (own ? 'Вы пока ни на кого не подписаны.' : 'Подписок пока нет.')) : (own ? 'Друзей пока нет. Позвать в друзья можно со страницы человека.' : 'Друзей пока нет.'))));
        return;
      }
      rows.forEach(function (r) { listEl.appendChild(row(r)); });
      if (rows.length >= 30) { var m = el('button', 'ppl-more', 'Показать ещё'); m.type = 'button'; m.addEventListener('click', function () { m.disabled = true; loadList(my, listEl.querySelectorAll('.ppl-row').length); }); listEl.appendChild(m); }
    }).catch(function (e) {
      if (my !== seq) { return; } wait.remove();
      if (e && e.noFn) { empty('Чтобы списки заработали, выполните в базе файл «40 — списки страницы».'); return; }
      if (e && /скрыт/.test(String(e.message))) { findEl.hidden = true; empty(e.message, true); return; }
      empty('Не получилось загрузить. Проверьте связь.');
    });
  }
  function load() { seq += 1; listEl.textContent = ''; note(); if (tab === 'posts') { loadPosts(seq); } else { loadList(seq, 0); } }

  function open(person, isOwn, kind, st, onClose) {
    if (!box) { build(); }
    who = person; own = !!isOwn; stats = {}; var k; for (k in (st || {})) { if (Object.prototype.hasOwnProperty.call(st, k)) { stats[k] = st[k]; } }
    hide = (st && st.hide) || []; tab = kind || 'followers'; part = 'people'; done = onClose || null; changed = false;
    document.getElementById('pplTitle').textContent = own ? 'Моя страница' : (person.name || 'Страница');
    findEl.value = ''; listEl.textContent = ''; box.hidden = false; drawTabs();
    SRV.myId().then(function (id) { meId = id; if (own) { who = { id: id, name: person.name, handle: person.handle }; } if (!box.hidden) { load(); } }).catch(function () { listEl.textContent = ''; empty('Не получилось загрузить. Проверьте связь.'); });
  }
  function close() { if (!box || box.hidden) { return; } box.hidden = true; if (done) { done(changed); } done = null; }

  /* ---------- кто видит мою страницу ---------- */
  var pv = null;
  function privacy() {
    if (!pv) {
      pv = el('section', 'ppl pv'); pv.id = 'pplPrivacy'; pv.hidden = true;
      var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'pvBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', function () { pv.hidden = true; });
      head.appendChild(back); head.appendChild(el('b', 'ppl-title', 'Кто видит мою страницу')); head.appendChild(el('span', 'ppl-gap')); pv.appendChild(head);
      var body = el('div', 'ppl-body'); body.id = 'pvBody'; pv.appendChild(body); document.body.appendChild(pv);
    }
    var b = document.getElementById('pvBody'); b.textContent = ''; pv.hidden = false;
    b.appendChild(el('p', 'pv-lead', 'Решите, что на вашей странице могут открыть другие люди. Вы сами видите всё всегда. Числа на странице остаются видны.'));
    var wait = el('div', 'ppl-wait', 'Загружаю…'); b.appendChild(wait);
    SRV.personStats().then(function (s) {
      wait.remove();
      if (!s || !s.hide) { b.appendChild(el('p', 'pv-lead', 'Чтобы эта настройка заработала, выполните в базе файл «40 — списки страницы».')); return; }
      var cur = s.hide.slice(), card = el('div', 'pv-card');
      [['posts', 'Мои публикации', 'Список публикаций на вашей странице'], ['followers', 'Мои подписчики', 'Кто подписан на вас'], ['following', 'Мои подписки', 'На кого подписаны вы'], ['friends', 'Мои друзья', 'Список ваших друзей']].forEach(function (x) {
        var r = el('button', 'pv-row'); r.type = 'button'; r.id = 'pv-' + x[0]; r.setAttribute('role', 'switch');
        var t = el('span', 'pv-txt'); t.appendChild(el('b', '', x[1])); t.appendChild(el('span', '', x[2])); r.appendChild(t); r.appendChild(el('i', 'pv-sw'));
        function show() { var on = cur.indexOf(x[0]) < 0; r.classList.toggle('on', on); r.setAttribute('aria-checked', on ? 'true' : 'false'); r.setAttribute('aria-label', x[1] + ': ' + (on ? 'видят все' : 'вижу только я')); }
        show();
        r.addEventListener('click', function () {
          var was = cur.slice(), i = cur.indexOf(x[0]); if (i >= 0) { cur.splice(i, 1); } else { cur.push(x[0]); } show(); r.disabled = true;
          SRV.socialHide(cur).then(function (h) { cur = h.slice(); r.disabled = false; show(); toast(cur.indexOf(x[0]) < 0 ? x[1] + ': теперь видят все.' : x[1] + ': теперь видите только вы.'); })
            .catch(function () { cur = was; r.disabled = false; show(); toast('Не сохранилось. Проверьте связь.'); });
        });
        card.appendChild(r);
      });
      b.appendChild(card);
    }).catch(function () { wait.remove(); b.appendChild(el('p', 'pv-lead', 'Не получилось загрузить. Проверьте связь.')); });
  }

  window.APP_PEOPLE = { open: open, privacy: privacy,
    back: function () { if (pv && !pv.hidden) { pv.hidden = true; return true; } if (box && !box.hidden) { close(); return true; } return false; },
    hide: function () { if (box) { box.hidden = true; } if (pv) { pv.hidden = true; } } };
}());
