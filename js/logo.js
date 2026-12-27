/* Логотип страницы дела: стоит рядом с названием, и хозяин может ставить его на свои фото и видео.
   На фото логотип впечатывается в саму картинку. На видео файл не меняется: логотип впечатан в обложку,
   а во время показа приложение рисует его поверх ролика. Логотип — только знак: без номеров и ссылок. */
(function () {
  'use strict';
  var SRV = window.APP_SERVER, OK = !!(SRV && SRV.shopLogos && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var cache = {}, at = {}, wait = {}, imgs = {}, off = false, sheet = null;
  function $(id) { return document.getElementById(id); }
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x !== undefined) { e.textContent = x; } return e; }
  function toast(x) { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast(x); } }
  /* адрес логотипа страницы: '' — логотипа нет. Ответ запоминается, пока приложение открыто */
  function get(id) {
    if (!OK || off || !id) { return Promise.resolve(''); } if (cache[id] !== undefined && Date.now() - (at[id] || 0) < 120000) { return Promise.resolve(cache[id]); }
    if (!wait[id]) { wait[id] = SRV.shopLogos([id]).then(function (m) { cache[id] = m && m[id] ? SRV.shopMediaUrl(m[id]) : ''; at[id] = Date.now(); delete wait[id]; return cache[id]; }, function (e) { delete wait[id]; if (e && e.noFn) { off = true; } return ''; }); }
    return wait[id];
  }
  function cached(id) { return cache[id]; }
  function image(id) {
    return get(id).then(function (url) {
      if (!url) { return null; } if (imgs[url]) { return imgs[url]; }
      return new Promise(function (done) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { imgs[url] = im; done(im); }; im.onerror = function () { done(null); }; im.src = url; });
    });
  }
  /* сжать выбранную картинку до 320 точек; прозрачный фон сохраняется */
  function prepare(file) {
    return new Promise(function (done, fail) {
      if (!file || !/^image\//.test(file.type || '')) { fail(new Error('Выберите картинку: PNG или JPG.')); return; }
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, 320 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        if (c.width < 48 || c.height < 48) { fail(new Error('Картинка слишком маленькая. Нужна не меньше 48 точек.')); return; }
        c.toBlob(function (b) { if (b) { done(b); } else { fail(new Error('Картинка не открылась. Выберите другую.')); } }, 'image/png'); };
      im.onerror = function () { URL.revokeObjectURL(url); fail(new Error('Картинка не открылась. Выберите другую.')); };
      im.src = url;
    });
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* впечатать логотип в правый нижний угол картинки. Не получилось — возвращаем картинку как была */
  function stamp(blob, id) {
    return image(id).then(function (lg) {
      if (!lg || !blob) { return blob; }
      return new Promise(function (done) {
        var url = URL.createObjectURL(blob), im = new Image();
        im.onload = function () {
          try {
            var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var g = c.getContext('2d'); g.drawImage(im, 0, 0);
            var side = Math.round(Math.min(im.width, im.height) * 0.17), k = Math.min(side / lg.width, side / lg.height), w = Math.round(lg.width * k), h = Math.round(lg.height * k), pad = Math.round(side * 0.1), m = Math.round(Math.min(im.width, im.height) * 0.03);
            var x = im.width - m - w - pad * 2, y = im.height - m - h - pad * 2;
            g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = Math.round(side * 0.15); g.fillStyle = 'rgba(255,255,255,0.9)'; rr(g, x, y, w + pad * 2, h + pad * 2, Math.round(side * 0.16)); g.fill(); g.restore();
            g.drawImage(lg, x + pad, y + pad, w, h);
            c.toBlob(function (b) { URL.revokeObjectURL(url); done(b || blob); }, 'image/jpeg', 0.9);
          } catch (e) { URL.revokeObjectURL(url); done(blob); }
        };
        im.onerror = function () { URL.revokeObjectURL(url); done(blob); };
        im.src = url;
      });
    }, function () { return blob; });
  }
  /* логотип поверх ролика во время показа */
  function overlay(box, id) { if (!box) { return; } get(id).then(function (url) { if (!url || !box.isConnected || box.querySelector('.lgo-mark')) { return; } var s = el('span', 'lgo-mark'), im = el('img'); im.alt = ''; im.src = url; s.appendChild(im); box.appendChild(s); }); }
  /* ставить ли логотип на новые фото и видео этой страницы: по умолчанию да */
  function markOn(id) { try { return window.localStorage.getItem('logo.mark.' + id) !== '0'; } catch (e) { return true; } }
  function markSet(id, v) { try { window.localStorage.setItem('logo.mark.' + id, v ? '1' : '0'); } catch (e) { /* закрыто */ } }
  /* маленький переключатель «Логотип на фото и видео» — для альбома и для объявления */
  function toggle(id, onChange) {
    var b = el('button', 'lgo-tg' + (markOn(id) ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', markOn(id) ? 'true' : 'false');
    var im = el('img'); im.alt = ''; im.src = cache[id] || ''; b.appendChild(im); b.appendChild(el('span', '', 'Логотип на фото и видео')); b.appendChild(el('i', 'lgo-ck', '✓'));
    b.addEventListener('click', function () { var v = !markOn(id); markSet(id, v); b.classList.toggle('on', v); b.setAttribute('aria-checked', v ? 'true' : 'false'); if (onChange) { onChange(v); } });
    return b;
  }

  /* ---------- рядом с названием на странице ---------- */
  function hero(p, own) {
    var name = $('bvName'); if (!name) { return; } var old = $('bvLogo'); if (old) { old.parentNode.removeChild(old); }
    if (!OK || !p || !p.id) { return; }
    get(p.id).then(function (url) {
      var cur = $('bvLogo'); if (cur) { cur.parentNode.removeChild(cur); }
      if (off || name.textContent !== p.name || (!url && !own)) { return; }
      var b = el(own ? 'button' : 'span', 'lgo-hero' + (url ? '' : ' add')); b.id = 'bvLogo';
      if (own) { b.type = 'button'; b.setAttribute('aria-label', url ? 'Логотип. Нажмите, чтобы изменить' : 'Добавить логотип'); b.addEventListener('click', function () { open(p, own); }); }
      if (url) { var im = el('img'); im.alt = 'Логотип'; im.src = url; b.appendChild(im); } else { b.appendChild(el('b', '', '+')); b.appendChild(el('small', '', 'лого')); }
      name.parentNode.insertBefore(b, name);
    });
  }
  /* ---------- окно хозяина: выбрать, заменить, убрать ---------- */
  function open(p, own) {
    if (!own || !p || !p.id) { return; }
    if (!sheet) { sheet = el('div', 'mn-sheet dn-sheet lgo-sheet'); sheet.id = 'lgoSheet'; sheet.hidden = true; sheet.appendChild(el('div', 'mn-card')); document.body.appendChild(sheet); sheet.addEventListener('click', function (e) { if (e.target === sheet) { sheet.hidden = true; } }); }
    var c = sheet.firstChild, url = cache[p.id] || '', busy = false; c.textContent = '';
    var h = el('div', 'mf-head'), t = el('div', 'dn-h'); t.appendChild(el('h2', '', 'Логотип')); t.appendChild(el('span', '', p.name)); h.appendChild(t); var x = el('button', 'mn-x in', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { sheet.hidden = true; }); h.appendChild(x); c.appendChild(h);
    var row = el('div', 'lgo-row'), pv = el('span', 'lgo-pv' + (url ? '' : ' none')); pv.id = 'lgoPrev'; if (url) { var im = el('img'); im.alt = ''; im.src = url; pv.appendChild(im); } else { pv.textContent = '?'; } row.appendChild(pv);
    var tx = el('div', 'lgo-tx'); tx.appendChild(el('b', '', url ? 'Логотип стоит рядом с названием' : 'Добавьте знак вашей компании')); tx.appendChild(el('span', '', 'Его можно ставить на ваши фото и видео — так вашу рекламу узнают.')); row.appendChild(tx); c.appendChild(row);
    var warn = el('p', 'lgo-warn', 'Только знак, без номеров телефонов и ссылок. Иначе логотип могут убрать без предупреждения.'); warn.id = 'lgoWarn'; c.appendChild(warn);
    var nt = el('p', 'mf-note'); nt.id = 'lgoErr'; nt.hidden = true; c.appendChild(nt);
    var fi = el('input'); fi.type = 'file'; fi.accept = 'image/png,image/jpeg,image/webp'; fi.hidden = true; fi.id = 'lgoFile'; c.appendChild(fi);
    var pick = el('button', 'pf-main', url ? 'Заменить логотип' : 'Выбрать картинку'); pick.type = 'button'; pick.id = 'lgoPick'; pick.addEventListener('click', function () { if (!busy) { fi.click(); } }); c.appendChild(pick);
    var done = function (path) { cache[p.id] = path ? SRV.shopMediaUrl(path) : ''; at[p.id] = Date.now(); busy = false; hero(p, own); open(p, own); if (window.APP_BIZ && window.APP_BIZ.logoChanged) { window.APP_BIZ.logoChanged(p); } };
    fi.addEventListener('change', function () {
      var f = fi.files && fi.files[0]; fi.value = ''; if (!f || busy) { return; } busy = true; pick.disabled = true; pick.textContent = 'Загружаю…'; nt.hidden = true;
      prepare(f).then(function (b) { return SRV.shopMediaUpload(p.id, b, 'logo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.png', 'image/png'); })
        .then(function (path) { return SRV.shopLogoSet(p.id, path).then(function (oldPath) { if (oldPath && SRV.shopFileRemove) { SRV.shopFileRemove(oldPath); } toast('Логотип сохранён.'); done(path); }); })
        .catch(function (e) { busy = false; pick.disabled = false; pick.textContent = url ? 'Заменить логотип' : 'Выбрать картинку'; nt.textContent = e && e.noFn ? 'Логотип появится после обновления базы: нужен файл «75 - логотип страницы».' : ((e && e.message && !/fetch/i.test(e.message)) ? e.message : 'Не получилось загрузить. Проверьте связь.'); nt.hidden = false; });
    });
    if (url) { var rm = el('button', 'pf-ghost', 'Убрать логотип'); rm.type = 'button'; rm.id = 'lgoDel'; rm.addEventListener('click', function () { if (rm.getAttribute('data-sure') !== '1') { rm.setAttribute('data-sure', '1'); rm.textContent = 'Нажмите ещё раз, чтобы убрать'; return; } rm.disabled = true; SRV.shopLogoSet(p.id, '').then(function (oldPath) { if (oldPath && SRV.shopFileRemove) { SRV.shopFileRemove(oldPath); } toast('Логотип убран.'); done(''); }, function () { rm.disabled = false; toast('Не получилось. Проверьте связь.'); }); }); c.appendChild(rm); }
    sheet.hidden = false;
  }
  window.APP_LOGO = { get: get, cached: cached, stamp: stamp, overlay: overlay, hero: hero, open: open, markOn: markOn, markSet: markSet, toggle: toggle, back: function () { if (sheet && !sheet.hidden) { sheet.hidden = true; return true; } return false; } };
}());
