/* Меню страницы дела: кафе, ресторан, кофейня и другие.
   Гость видит меню вкладкой на странице: разделы, блюда с фото, ценой и порцией.
   Хозяин ведёт меню сам: добавляет блюда, отмечает «закончилось», расставляет разделы. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER, OK = !!(SRV && SRV.shopMenu);
  var page = null, own = false, menu = { cats: [], items: [] }, has = false, ed = null, form = null, sheet = null, cur = null, pic = null, busy = false, lastCat = '';
  var shownDish = null;
  var HINTS = ['Горячие блюда', 'Супы', 'Салаты', 'Шашлык', 'Выпечка', 'Десерты', 'Напитки', 'Завтраки'];
  function OR() { return window.APP_DINE || null; }
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function many(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (m > 10 && m < 20 ? c : (k === 1 ? a : (k > 1 && k < 5 ? b : c))); }
  function money(d) { return d.price ? String(d.price).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (!d.cur || d.cur === 'TMT' ? 'ман.' : d.cur) : ''; }
  function url(path) { return path ? SRV.shopMediaUrl(path) : ''; }
  function byCat() { var map = {}; menu.items.forEach(function (d) { (map[d.cat] = map[d.cat] || []).push(d); }); return menu.cats.filter(function (c) { return map[c]; }).map(function (c) { return { name: c, list: map[c] }; }); }
  function err(e) { return (e && e.message) || 'Не получилось. Проверьте связь и попробуйте ещё раз.'; }

  /* ---------- гость: меню на странице ---------- */
  function drawView() {
    var box = $('bvMenu'); if (!box) { return; } box.textContent = '';
    var groups = byCat(); if (!groups.length) { return; }
    var on = OR() ? OR().note() : ''; if (on) { box.appendChild(el('p', 'dn-have', on)); }
    /* заказы выключены: гость должен понять, почему нет «+», а хозяин — что гости не могут заказать */
    if (OR() && OR().accepting && OR().accepting() === false) {
      var off = el(own ? 'button' : 'p', 'mn-offnote' + (own ? ' own' : '')); off.id = 'mnOff';
      if (own) { off.type = 'button'; off.appendChild(el('b', '', 'Гости видят меню, но заказать не могут')); off.appendChild(el('span', '', 'Приём заказов выключен. Нажмите, чтобы включить.')); off.addEventListener('click', function () { OR().manage(); }); }
      else { off.textContent = 'Это меню для просмотра: заказы через приложение здесь пока не принимают. Позвоните или напишите заведению.'; }
      box.appendChild(off);
    }
    if (groups.length > 1) {
      var nav = el('div', 'mn-nav'); nav.id = 'mnNav';
      groups.forEach(function (g, i) { var c = el('button', 'mn-chip' + (i ? '' : ' on'), g.name); c.type = 'button'; c.addEventListener('click', function () { var h = $('mnCat' + i); if (h) { h.scrollIntoView({ block: 'start', behavior: 'smooth' }); } Array.prototype.forEach.call(nav.children, function (x) { x.classList.toggle('on', x === c); }); }); nav.appendChild(c); });
      box.appendChild(nav);
    }
    groups.forEach(function (g, i) {
      var h = el('h3', 'mn-cat'); h.id = 'mnCat' + i; h.appendChild(el('span', '', g.name)); h.appendChild(el('i', '', String(g.list.length))); box.appendChild(h);
      var grid = el('div', 'mn-grid');
      g.list.forEach(function (d, k) {
        var b = el('div', 'mn-dish' + (d.off ? ' off' : '') + (d.photo ? ' pic' : '')); b.setAttribute('role', 'button'); b.tabIndex = 0; b.setAttribute('data-id', d.id); b.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === b) { openDish(d); } }); b.style.animationDelay = Math.min(k * 0.04, 0.4) + 's';
        var t = el('span', 'mn-txt'); t.appendChild(el('b', '', d.title)); if (d.body) { t.appendChild(el('span', 'mn-body', d.body)); }
        var m = el('span', 'mn-meta'); if (d.off) { m.appendChild(el('em', '', 'Закончилось')); } else if (money(d)) { m.appendChild(el('strong', '', money(d))); } if (d.portion) { m.appendChild(el('i', '', d.portion)); } t.appendChild(m); b.appendChild(t);
        var ctl = OR() ? OR().ctl(d) : null; if (ctl) { b.classList.add('can'); }
        if (d.photo) { var ph = el('span', 'mn-pic'), im = el('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = url(d.photo); im.onerror = function () { b.classList.remove('pic'); if (ph.parentNode) { ph.parentNode.removeChild(ph); } }; ph.appendChild(im); b.appendChild(ph); }
        if (ctl) { b.appendChild(ctl); }
        b.addEventListener('click', function () { openDish(d); }); grid.appendChild(b);
      });
      box.appendChild(grid);
    });
  }
  /* блюдо крупно: фото, описание, цена */
  function openDish(d) {
    if (!sheet) {
      sheet = el('div', 'mn-sheet'); sheet.id = 'mnDish'; sheet.hidden = true;
      var card = el('div', 'mn-card'); card.id = 'mnDishCard'; sheet.appendChild(card); document.body.appendChild(sheet);
      sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheet.hidden = true; } });
    }
    var c = $('mnDishCard'); c.textContent = '';
    var x = el('button', 'mn-x', '×'); x.type = 'button'; x.id = 'mnDishX'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { sheet.hidden = true; }); c.appendChild(x);
    if (d.photo) { var ph = el('div', 'mn-big'), im = el('img'); im.alt = d.title; im.src = url(d.photo); im.onerror = function () { if (ph.parentNode) { ph.parentNode.removeChild(ph); } }; ph.appendChild(im); c.appendChild(ph); }
    var t = el('div', 'mn-info'); t.appendChild(el('h2', '', d.title));
    var m = el('p', 'mn-meta big'); if (d.off) { m.appendChild(el('em', '', 'Сейчас закончилось')); } else if (money(d)) { m.appendChild(el('strong', '', money(d))); } if (d.portion) { m.appendChild(el('i', '', d.portion)); } if (m.children.length) { t.appendChild(m); }
    if (d.body) { t.appendChild(el('p', 'mn-full', d.body)); }
    t.appendChild(el('p', 'mn-from', (page && page.name ? page.name + ' · ' : '') + d.cat)); c.appendChild(t);
    var ctl = OR() ? OR().ctl(d, true) : null; if (ctl) { var row = el('div', 'dn-add'); row.appendChild(el('span', '', (ctl.classList.contains('on') ? 'В заказе' : 'Добавить в заказ'))); row.appendChild(ctl); c.appendChild(row); } shownDish = d;
    sheet.hidden = false;
  }

  /* ---------- загрузка ---------- */
  function sync() {
    has = menu.items.length > 0;
    var tab = $('bvTabMenu'); if (tab) { tab.hidden = !has; } var tabs = $('bvTabs'); if (tabs) { tabs.classList.toggle('four', has); var it = tabs.querySelector('[data-tab="items"]'), md = tabs.querySelector('[data-tab="media"]'); if (it) { it.textContent = isFood ? 'Фирменное' : (has ? 'Услуги' : 'Услуги и цены'); } if (md) { md.textContent = has ? 'Фото' : 'Фото и видео'; } }
    var btn = $('bvMenuBtn'); if (btn) { $('bvMenuV').textContent = has ? many(menu.items.length, 'позиция', 'позиции', 'позиций') : 'Создать'; }
    drawView();
  }
  function load(first) {
    var p = page; if (!p || !p.id || !OK) { return Promise.resolve(); }
    return SRV.shopMenu(p.id).then(function (d) {
      if (page !== p) { return; } menu = { cats: (d && d.cats) || [], items: (d && d.items) || [] }; sync();
      if (window.APP_BIZ && window.APP_BIZ.tab) { window.APP_BIZ.tab(first && has ? 'menu' : null); }
      if (OR()) { if (first) { OR().mount(p, own, real, menu.items, isFood); } else { OR().items(menu.items); } }
      if (ed && !ed.hidden) { drawEd(); }
    }).catch(function (e) { if (e && e.noFn) { OK = false; var b = $('bvMenuBtn'); if (b) { b.hidden = true; } } });
  }
  /* страницу открыли: гостю — вкладка «Меню», если оно есть; хозяину заведения — строка «Меню» в управлении */
  var real = false, isFood = false;
  /* меню правит хозяин или сотрудник с правом «меню» */
  function canEdit() { var B = window.APP_BIZ; if (!B || !B.has || !B.team || !page) { return true; } return !B.team().some(function (x) { return x.id === page.id; }) || B.has(page, 'menu'); }
  function mount(p, isOwn, food, isReal) {
    real = !!isReal; isFood = !!food; if (OR()) { OR().mount(null); }
    page = p; own = !!isOwn; menu = { cats: [], items: [] }; has = false; sync();
    var edit = own && canEdit(); var btn = $('bvMenuBtn'); if (btn) { btn.hidden = !(edit && real && OK && food); }
    if (real && OK) { load(true).then(function () { if (page === p && btn && edit && has) { btn.hidden = false; } }); }
  }

  /* ---------- хозяин: редактор меню ---------- */
  function openEd() {
    if (!page || !own || !canEdit()) { return; }
    if (!ed) {
      ed = el('section', 'ppl pv mn-ed'); ed.id = 'menuEd'; ed.hidden = true;
      var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'meBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', function () { ed.hidden = true; });
      var tt = el('b', 'ppl-title', 'Меню'); tt.id = 'meTitle'; head.appendChild(back); head.appendChild(tt); head.appendChild(el('span', 'ppl-gap')); ed.appendChild(head);
      var body = el('div', 'ppl-body'); body.id = 'meBody'; ed.appendChild(body); document.body.appendChild(ed);
    }
    drawEd(); ed.hidden = false; $('meBody').scrollTop = 0;
  }
  function move(name, step) {
    var c = menu.cats.slice(), i = c.indexOf(name), j = i + step; if (i < 0 || j < 0 || j >= c.length || busy) { return; }
    c.splice(i, 1); c.splice(j, 0, name); busy = true;
    SRV.shopMenuCats(page.id, c).then(function (r) { busy = false; menu.cats = r || c; drawEd(); drawView(); }, function (e) { busy = false; toast(err(e)); });
  }
  function rename(h, name) {
    h.textContent = ''; h.classList.add('edit');
    var inp = el('input'); inp.type = 'text'; inp.maxLength = 40; inp.value = name; inp.setAttribute('aria-label', 'Название раздела'); var ok = el('button', 'me-ok', 'Готово'); ok.type = 'button';
    function done() { var v = inp.value.replace(/\s+/g, ' ').trim(); if (!v || v === name) { drawEd(); return; } ok.disabled = true; SRV.shopMenuCatRename(page.id, name, v).then(function () { return load(); }).then(function () { toast('Раздел переименован'); }, function (e) { ok.disabled = false; toast(err(e)); }); }
    ok.addEventListener('click', done); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { done(); } }); h.appendChild(inp); h.appendChild(ok); inp.focus();
  }
  function drawEd() {
    var body = $('meBody'), y = body.scrollTop, groups = byCat(); body.textContent = '';
    body.appendChild(el('p', 'pv-lead', has ? 'Гости видят меню на вашей странице. Блюдо закончилось — выключите его одним касанием, удалять не нужно.' : 'Соберите меню: гости увидят его на вашей странице с фото и ценами. Начните с самых ходовых блюд — остальное добавите позже.'));
    var add = el('button', 'pf-main mn-add', '+ Добавить блюдо'); add.type = 'button'; add.id = 'meAdd'; add.addEventListener('click', function () { openForm(null, lastCat); }); body.appendChild(add);
    if (has && OR() && OR().qr) { var qb = el('button', 'pf-ghost mn-qr', 'QR-меню на стол'); qb.type = 'button'; qb.id = 'meQr'; qb.addEventListener('click', function () { OR().qr(page); }); body.appendChild(qb); }
    if (has) { var offN = menu.items.filter(function (d) { return d.off; }).length; body.appendChild(el('p', 'me-sum', many(menu.items.length, 'позиция', 'позиции', 'позиций') + ' · ' + many(groups.length, 'раздел', 'раздела', 'разделов') + (offN ? ' · закончилось: ' + offN : ''))); }
    groups.forEach(function (g, gi) {
      var h = el('div', 'me-cat'); h.appendChild(el('b', '', g.name));
      var up = el('button', 'me-mv', '↑'); up.type = 'button'; up.setAttribute('aria-label', 'Раздел «' + g.name + '» выше'); up.disabled = gi === 0; up.addEventListener('click', function () { move(g.name, -1); });
      var dn = el('button', 'me-mv', '↓'); dn.type = 'button'; dn.setAttribute('aria-label', 'Раздел «' + g.name + '» ниже'); dn.disabled = gi === groups.length - 1; dn.addEventListener('click', function () { move(g.name, 1); });
      var rn = el('button', 'me-mv me-rn', '✎'); rn.type = 'button'; rn.setAttribute('aria-label', 'Переименовать раздел «' + g.name + '»'); rn.addEventListener('click', function () { rename(h, g.name); });
      if (groups.length > 1) { h.appendChild(up); h.appendChild(dn); } h.appendChild(rn); body.appendChild(h);
      var card = el('div', 'pv-card');
      g.list.forEach(function (d) {
        var r = el('div', 'me-row' + (d.off ? ' off' : '')); r.setAttribute('data-id', d.id);
        var go = el('button', 'me-go'); go.type = 'button'; var th = el('span', 'me-th'); if (d.photo) { var im = el('img'); im.alt = ''; im.loading = 'lazy'; im.src = url(d.photo); im.onerror = function () { th.textContent = '🍽'; }; th.appendChild(im); } else { th.textContent = '🍽'; } go.appendChild(th);
        var t = el('span', 'pv-txt'); t.appendChild(el('b', '', d.title)); t.appendChild(el('span', '', [money(d) || 'без цены', d.portion].filter(Boolean).join(' · '))); go.appendChild(t);
        go.addEventListener('click', function () { openForm(d); }); r.appendChild(go);
        var sw = el('button', 'me-sw' + (d.off ? '' : ' on')); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', d.off ? 'false' : 'true'); sw.setAttribute('aria-label', d.title + ': в наличии'); sw.appendChild(el('span', '', d.off ? 'Нет' : 'Есть')); sw.appendChild(el('i', 'pv-sw'));
        sw.addEventListener('click', function () { if (sw.disabled) { return; } sw.disabled = true; var want = !d.off; SRV.shopDishOff(d.id, want).then(function () { d.off = want; drawEd(); drawView(); toast(want ? 'Отмечено: закончилось' : 'Снова в меню'); }, function (e) { sw.disabled = false; toast(err(e)); }); });
        r.appendChild(sw); card.appendChild(r);
      });
      body.appendChild(card);
      var more = el('button', 'me-more', '+ Ещё в «' + g.name + '»'); more.type = 'button'; more.addEventListener('click', function () { openForm(null, g.name); }); body.appendChild(more);
    });
    body.scrollTop = y;
  }

  /* ---------- хозяин: окно блюда ---------- */
  function buildForm() {
    form = el('div', 'mn-sheet mn-form'); form.id = 'menuForm'; form.hidden = true;
    var c = el('div', 'mn-card');
    c.innerHTML = '<div class="mf-head"><h2 id="mfH">Новое блюдо</h2><button type="button" class="mn-x in" id="mfX" aria-label="Закрыть">×</button></div>' +
      '<div class="mf-top"><button type="button" class="mf-pic" id="mfPic" aria-label="Фото блюда"><span>Фото</span></button><input type="file" id="mfFile" accept="image/*" hidden>' +
      '<div class="mf-col"><label class="mf-l" for="mfTitle">Название</label><input type="text" id="mfTitle" maxlength="60" placeholder="Плов с бараниной" autocomplete="off">' +
      '<button type="button" class="mf-nopic" id="mfNoPic" hidden>Убрать фото</button></div></div>' +
      '<label class="mf-l" for="mfCat">Раздел меню</label><div class="mf-chips" id="mfCats"></div><input type="text" id="mfCat" maxlength="40" placeholder="Горячие блюда" autocomplete="off">' +
      '<div class="mf-two"><div><label class="mf-l" for="mfPrice">Цена</label><div class="mf-price"><input type="text" id="mfPrice" inputmode="numeric" maxlength="8" placeholder="45" autocomplete="off"><select id="mfCur" aria-label="Валюта"></select></div></div>' +
      '<div><label class="mf-l" for="mfPortion">Порция</label><input type="text" id="mfPortion" maxlength="30" placeholder="350 г" autocomplete="off"></div></div>' +
      '<label class="mf-l" for="mfBody">Состав или описание</label><textarea id="mfBody" maxlength="300" rows="3" placeholder="Рис, баранина, морковь, нут. Подаём с салатом."></textarea>' +
      '<p class="mf-note" id="mfNote" hidden></p>' +
      '<button type="button" class="pf-main" id="mfSave">Сохранить</button><button type="button" class="pf-ghost" id="mfMore">Сохранить и добавить ещё</button><button type="button" class="mf-del" id="mfDel" hidden>Удалить из меню</button>';
    form.appendChild(c); document.body.appendChild(form);
    var list = (window.APP_FORMS && window.APP_FORMS.currencies) || ['TMT', 'USD', 'EUR', 'RUB'];
    list.forEach(function (x) { var o = document.createElement('option'); o.value = x; o.textContent = x; $('mfCur').appendChild(o); });
    $('mfX').addEventListener('click', closeForm);
    $('mfPic').addEventListener('click', function () { $('mfFile').click(); });
    $('mfFile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; if (f) { shrink(f); } });
    $('mfNoPic').addEventListener('click', function () { if (pic && pic.url) { URL.revokeObjectURL(pic.url); } pic = { gone: true }; drawPic(); });
    $('mfPrice').addEventListener('input', function () { var v = this.value.replace(/[^0-9]/g, '').slice(0, 8); if (v !== this.value) { this.value = v; } });
    $('mfCat').addEventListener('input', drawCats);
    $('mfSave').addEventListener('click', function () { save(false); }); $('mfMore').addEventListener('click', function () { save(true); });
    $('mfDel').addEventListener('click', function () {
      var b = this; if (!cur || busy) { return; }
      if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = 'Точно удалить? Нажмите ещё раз'; return; }
      busy = true; b.disabled = true; SRV.shopDishDelete(cur.id).then(function () { busy = false; b.disabled = false; closeForm(); toast('Удалено из меню'); return load(); }, function (e) { busy = false; b.disabled = false; note(err(e)); });
    });
  }
  function note(t) { var n = $('mfNote'); n.textContent = t || ''; n.hidden = !t; }
  function drawCats() {
    var box = $('mfCats'), v = $('mfCat').value.replace(/\s+/g, ' ').trim().toLowerCase(), names = menu.cats.slice(); box.textContent = '';
    HINTS.forEach(function (h) { if (names.length < 8 && names.indexOf(h) < 0) { names.push(h); } });
    names.forEach(function (n) { var b = el('button', 'mf-chip' + (n.toLowerCase() === v ? ' on' : '') + (menu.cats.indexOf(n) >= 0 ? ' mine' : ''), n); b.type = 'button'; b.addEventListener('click', function () { $('mfCat').value = n; drawCats(); }); box.appendChild(b); });
  }
  function drawPic() {
    var b = $('mfPic'), src = pic && pic.url ? pic.url : (pic && pic.gone ? '' : (cur && cur.photo ? url(cur.photo) : '')); b.textContent = '';
    if (src) { var im = el('img'); im.alt = ''; im.src = src; b.appendChild(im); } else { b.appendChild(el('span', '', 'Фото')); }
    $('mfNoPic').hidden = !src;
  }
  /* фото блюда: квадрат 720 пикселей — быстро грузится и ровно стоит в меню */
  function shrink(file) {
    var u = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = Math.min(720, side || 720);
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(function (blob) { if (!blob) { note('Не получилось прочитать фото. Выберите другое.'); return; } if (pic && pic.url) { URL.revokeObjectURL(pic.url); } pic = { blob: blob, url: URL.createObjectURL(blob) }; note(''); drawPic(); }, 'image/jpeg', 0.82);
    };
    img.onerror = function () { URL.revokeObjectURL(u); note('Не получилось прочитать фото. Выберите другое.'); };
    img.src = u;
  }
  function openForm(d, cat) {
    if (!form) { buildForm(); }
    cur = d || null; if (pic && pic.url) { URL.revokeObjectURL(pic.url); } pic = null; note('');
    $('mfH').textContent = d ? 'Изменить блюдо' : 'Новое блюдо'; $('mfTitle').value = d ? d.title : ''; $('mfCat').value = d ? d.cat : (cat || (menu.cats.length === 1 ? menu.cats[0] : ''));
    $('mfPrice').value = d && d.price ? String(d.price) : ''; $('mfPortion').value = d ? d.portion : ''; $('mfBody').value = d ? d.body : '';
    var keep = ''; try { keep = window.localStorage.getItem('biz.cur') || ''; } catch (e) { keep = ''; }
    var last = menu.items[menu.items.length - 1], want = d ? d.cur : ((last && last.cur) || keep || 'TMT'); $('mfCur').value = want; if ($('mfCur').value !== want) { $('mfCur').value = 'TMT'; }
    $('mfDel').hidden = !d; $('mfDel').textContent = 'Удалить из меню'; $('mfDel').removeAttribute('data-sure'); $('mfMore').hidden = !!d; $('mfSave').disabled = false; $('mfMore').disabled = false; $('mfSave').textContent = 'Сохранить';
    drawCats(); drawPic(); form.hidden = false; form.firstChild.scrollTop = 0;
  }
  function closeForm() { if (form) { form.hidden = true; } if (pic && pic.url) { URL.revokeObjectURL(pic.url); } pic = null; }
  function save(again) {
    if (busy) { return; }
    var t = $('mfTitle').value.replace(/\s+/g, ' ').trim(), c = $('mfCat').value.replace(/\s+/g, ' ').trim(), old = cur && cur.photo ? cur.photo : '';
    if (t.length < 2) { note('Напишите название блюда.'); $('mfTitle').focus(); return; }
    if (!c) { note('Выберите раздел меню или напишите свой.'); $('mfCat').focus(); return; }
    /* раздел с тем же названием, но другими буквами — тот же раздел */
    menu.cats.forEach(function (x) { if (x.toLowerCase() === c.toLowerCase()) { c = x; } });
    busy = true; $('mfSave').disabled = true; $('mfMore').disabled = true; $('mfSave').textContent = 'Сохраняю…'; note('');
    var up = pic && pic.blob ? SRV.shopMediaUpload(page.id, pic.blob, 'menu-' + Date.now() + '.jpg', 'image/jpeg') : Promise.resolve(pic && pic.gone ? '' : old);
    up.then(function (path) {
      var d = { id: cur ? cur.id : null, cat: c, title: t, body: $('mfBody').value.trim(), price: parseInt($('mfPrice').value, 10) || 0, cur: $('mfCur').value || 'TMT', portion: $('mfPortion').value.replace(/\s+/g, ' ').trim(), photo: path, off: cur ? cur.off : false };
      return SRV.shopDishSave(page.id, d).then(function () { if (old && old !== path && SRV.shopFileRemove) { SRV.shopFileRemove(old); } try { window.localStorage.setItem('biz.cur', d.cur); window.localStorage.setItem('ads.cur', JSON.stringify(d.cur)); } catch (e) { /* закрыто */ } });
    }).then(function () {
      busy = false; lastCat = c; var was = !!cur; closeForm(); toast(was ? 'Сохранено' : 'Добавлено в меню');
      return load().then(function () { if (again) { openForm(null, c); $('mfTitle').focus(); } });
    }, function (e) { busy = false; $('mfSave').disabled = false; $('mfMore').disabled = false; $('mfSave').textContent = 'Сохранить'; note(err(e)); });
  }

  if ($('bvMenuBtn')) { $('bvMenuBtn').addEventListener('click', openEd); }
  window.APP_MENU = {
    mount: mount, count: function () { return menu.items.length; }, edit: openEd,
    redraw: function () { drawView(); if (sheet && !sheet.hidden && shownDish) { var d = menu.items.filter(function (x) { return x.id === shownDish.id; })[0]; if (d) { openDish(d); } } }, reload: function () { return load(); },
    /* «назад»: сначала окно блюда, потом редактор */
    back: function () { if (sheet && !sheet.hidden) { sheet.hidden = true; return true; } if (form && !form.hidden) { closeForm(); return true; } if (ed && !ed.hidden) { ed.hidden = true; return true; } return false; },
    hide: function () { if (sheet) { sheet.hidden = true; } closeForm(); if (ed) { ed.hidden = true; } }
  };
}());
