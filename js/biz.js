/* «Моё дело»: бизнес-страницы. У человека личная страница и до трёх страниц для работы.
   Владелец страницы другим людям не виден: сервер не отдаёт, чья она. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text !== undefined) { n.textContent = text; } return n; }
  var SRV = window.APP_SERVER, CAT = window.APP_CATALOG;
  var W = window.APP_WORLD || null;
  var ONLINE = !!(SRV && SRV.available && SRV.available()) && !/[?&]demo(?:[=&]|$)/.test(window.location.search);
  var MAX = 3, PHOTO_MAX = 60000, KEY = 'biz.pages';
  /* Виды деятельности: услуги берём из справочника, по которому DaiFu разбирает запросы, и добавляем заведения и товары. */
  var EXTRA = [
    ['Еда и кафе', [['cafe', 'Кафе, ресторан'], ['fastfood', 'Фастфуд, шаурма'], ['kofe', 'Кофейня, чайхана'], ['dostavka_edy', 'Доставка еды'], ['vypechka', 'Выпечка и торты на заказ'], ['banket', 'Банкетный зал, той-мекан'], ['stolovaya', 'Столовая, домашняя кухня'], ['pizza', 'Пиццерия, бургерная'], ['shashlyk', 'Шашлычная']]],
    ['Продукты и базары', [['supermarket', 'Маркет, супермаркет'], ['produkty', 'Продуктовый магазин'], ['bazar', 'Базар, рынок'], ['tc', 'Торговый центр'], ['myaso', 'Мясо и птица'], ['moloko', 'Молочные продукты'], ['hleb', 'Хлеб и лепёшки'], ['ovoshi', 'Овощи и фрукты'], ['suhofrukty', 'Сухофрукты и орехи'], ['sladosti', 'Сладости и кондитерская'], ['chay', 'Чай, кофе, специи'], ['ryba', 'Рыба и морепродукты'], ['voda', 'Вода и напитки, доставка воды'], ['zamorozka', 'Полуфабрикаты и заморозка']]],
    ['Одежда и обувь', [['odezhda', 'Одежда (общий магазин)'], ['zhenskaya', 'Женская одежда'], ['muzhskaya', 'Мужская одежда'], ['detskaya', 'Детская одежда'], ['nacodezhda', 'Национальная одежда'], ['svadebnyy', 'Свадебный салон'], ['obuv_shop', 'Обувь'], ['sumki', 'Сумки и аксессуары'], ['sportodezhda', 'Спортивная одежда и обувь'], ['belye', 'Бельё и домашняя одежда'], ['tkani', 'Ткани и фурнитура'], ['shkolnaya', 'Школьная форма']]],
    ['Красота и здоровье: магазины', [['kosmetika', 'Косметика'], ['parfum', 'Парфюмерия'], ['apteka', 'Аптека'], ['optika', 'Оптика'], ['medtehnika', 'Медтехника и ортопедия'], ['salon', 'Салон красоты'], ['barber', 'Барбершоп'], ['spa', 'Спа, баня, сауна'], ['klinika', 'Клиника, медцентр'], ['laboratoriya', 'Лаборатория, анализы']]],
    ['Дом и быт: магазины', [['hoz', 'Хозтовары'], ['himiya', 'Бытовая химия'], ['posuda', 'Посуда и кухня'], ['tekstil', 'Домашний текстиль, постель'], ['kovry', 'Ковры'], ['mebel_shop', 'Мебель'], ['svet', 'Свет и люстры'], ['shtory', 'Шторы и карнизы'], ['sad', 'Сад, семена, растения'], ['cvety', 'Цветы'], ['podarki', 'Подарки и сувениры'], ['detskoe', 'Детские товары'], ['igrushki', 'Игрушки'], ['kanc', 'Канцтовары и школа'], ['knigi', 'Книги'], ['zoo', 'Зоотовары'], ['yuvelirka', 'Ювелирный магазин'], ['chasy_shop', 'Часы'], ['sporttovary', 'Спортивные товары']]],
    ['Техника: магазины', [['elektronika', 'Электроника (общий магазин)'], ['mobilnye', 'Смартфоны и гаджеты'], ['aksessuary', 'Чехлы, зарядки, аксессуары'], ['kompyutery', 'Компьютеры и ноутбуки'], ['bytteh', 'Бытовая техника'], ['tvaudio', 'Телевизоры и аудио'], ['klimat', 'Кондиционеры и обогреватели'], ['foto_shop', 'Фото- и видеотехника']]],
    ['Стройка: магазины', [['stroymat', 'Стройматериалы (общий магазин)'], ['smesi', 'Цемент и сухие смеси'], ['kirpich', 'Кирпич, блоки, камень'], ['pilomat', 'Дерево и пиломатериалы'], ['metall', 'Металл и арматура'], ['krovlya_shop', 'Кровля и утеплитель'], ['kraski', 'Краски и лаки'], ['plitka_shop', 'Плитка и керамогранит'], ['oboi', 'Обои и декор'], ['poly_shop', 'Ламинат, линолеум, паркет'], ['dveri_shop', 'Двери и окна'], ['santeh_shop', 'Сантехника и трубы'], ['otoplenie', 'Отопление и котлы'], ['elektro_shop', 'Электротовары и кабель'], ['instrument', 'Инструмент'], ['krepezh', 'Крепёж и метизы']]],
    ['Авто: магазины и услуги', [['avtozap', 'Автозапчасти'], ['shiny_shop', 'Шины и диски'], ['masla', 'Масла и автохимия'], ['avtosalon', 'Автосалон'], ['arenda_avto', 'Аренда автомобилей'], ['avtoshkola', 'Автошкола'], ['azs', 'Заправка, газ']]],
    ['Отдых и развлечения', [['kino', 'Кинотеатр, театр'], ['razvlek', 'Развлекательный центр'], ['detcentr', 'Детский центр, игровая'], ['bouling', 'Боулинг, бильярд'], ['karaoke', 'Караоке, клуб'], ['park', 'Парк, аттракционы'], ['bassejn', 'Бассейн, аквапарк'], ['sportzal', 'Спортзал, секции']]],
    ['Услуги рядом', [['himchistka_od', 'Химчистка одежды, прачечная'], ['fotostudio', 'Фотостудия, фото на документы'], ['pechat', 'Печать, копии, полиграфия'], ['svyaz', 'Связь и интернет'], ['detsad', 'Детский сад, развивающий центр'], ['kursy', 'Учебный центр, курсы'], ['ritual', 'Ритуальные услуги'], ['prokat', 'Прокат и аренда вещей'], ['gaz_ballon', 'Газовые баллоны, доставка']]],
    ['Жильё и поездки', [['arenda', 'Аренда жилья'], ['gostinica', 'Гостиница'], ['turizm', 'Туры и поездки']]],
    ['Другое', [['other', 'Другое дело']]]
  ];
  var GROUPS = [], NAME = {};
  EXTRA.slice(0, -1).forEach(function (g) { GROUPS.push({ name: g[0], kinds: g[1].map(function (k) { return { id: k[0], name: k[1] }; }) }); });
  if (CAT && CAT.GROUPS) { CAT.GROUPS.forEach(function (g) { GROUPS.push({ name: g, kinds: CAT.ITEMS.filter(function (i) { return i.group === g; }).map(function (i) { return { id: String(i.id).toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 24), name: i.name }; }) }); }); }
  GROUPS.push({ name: EXTRA[EXTRA.length - 1][0], kinds: EXTRA[EXTRA.length - 1][1].map(function (k) { return { id: k[0], name: k[1] }; }) });
  GROUPS.forEach(function (g) { g.kinds.forEach(function (k) { NAME[k.id] = k.name; }); });
  var MODE = { place: 'Принимаю у себя', visit: 'Выезжаю к клиенту', both: 'У себя и на выезде' };

  var pages = [], loaded = false, off = false, cur = null, draft = null, step = 0, group = null, busy = false;
  try { pages = JSON.parse(window.localStorage.getItem(KEY) || '[]') || []; } catch (e) { pages = []; }
  /* страницы, где человек — сотрудник (staff: 1 — только заказы, 2 — вся страница), и приглашения, на которые он ещё не ответил */
  var staff = [], invites = [];
  function boss(p) { return pages.indexOf(p) >= 0; }
  function can(p) { return boss(p) || staff.indexOf(p) >= 0; }   /* сотрудник всегда видит полную страницу работодателя; что на ней можно делать — решают права */
  /* право сотрудника: orders — заказы, posts — публикации и альбом, menu — меню, услуги и цены, setup — настройки приёма, coupons — купоны */
  function has(p, r) { if (!p) { return false; } if (boss(p) || (p.id && pages.some(function (x) { return x.id === p.id; }))) { return true; } var s = staff.indexOf(p) >= 0 ? p : (p.id ? staff.filter(function (x) { return x.id === p.id; })[0] : null); return !!s && (s.rights || []).indexOf(r) >= 0; }
  /* оператор перенёс объявление на другую полку: автор видит это, пока не нажмёт «Понятно» */
  var MKEY = 'daifu.moves', moves = (function () { try { var l = JSON.parse(window.localStorage.getItem(MKEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }());
  function keepMoves() { try { window.localStorage.setItem(MKEY, JSON.stringify(moves.slice(0, 5))); } catch (e) { /* без хранилища покажем один раз */ } }
  function loadMoves() {
    if (!SRV.myPostMoves) { return Promise.resolve(); }
    return SRV.myPostMoves().then(function (l) { if (!l || !l.length) { return; } moves = l.concat(moves).slice(0, 5); keepMoves(); toast(l.length === 1 ? 'Ваше объявление перенесли на другую полку. Подробности — на вашей странице.' : 'Ваши объявления перенесли на другие полки. Подробности — на вашей странице.'); }, function () { /* базы 86 ещё нет или нет связи */ });
  }
  function leaf(s) { var p = String(s || '').split(' › '); return p[p.length - 1]; }
  function loadStaff() {
    if (!SRV.myStaffShops) { return loadMoves(); }
    return loadStaff0().then(loadMoves);
  }
  function loadStaff0() {
    var inv = SRV.myStaffInvites ? SRV.myStaffInvites().then(function (l) { return l || []; }, function () { return []; }) : Promise.resolve([]);
    return Promise.all([SRV.myStaffShops().then(function (l) { return l || []; }, function () { return []; }), inv]).then(function (r) {
      invites = r[1];
      return Promise.all(r[0].map(function (s) { return SRV.shopById(s.id).then(function (full) { var was = staff.filter(function (x) { return x.id === s.id; })[0], row = full || s; if (was) { for (var k in row) { if (Object.prototype.hasOwnProperty.call(row, k)) { was[k] = row[k]; } } row = was; } row.rights = Array.isArray(s.rights) ? s.rights : (Number(s.lvl) === 2 ? ['orders', 'posts', 'menu', 'setup', 'coupons', 'chat'] : ['orders', 'coupons']); row.staff = ['posts', 'menu', 'setup'].some(function (r) { return row.rights.indexOf(r) >= 0; }) ? 2 : 1; row.mute = !!s.mute; row.fresh = Number(s.fresh) || 0; return row; }, function () { return null; }); }));
    }).then(function (list) { staff = (list || []).filter(Boolean); });
  }
  function keep() { try { window.localStorage.setItem(KEY, JSON.stringify(pages)); } catch (e) { /* память занята: список придёт с сервера */ } }
  function toast(t) { if (window.APP_SAM) { window.APP_SAM.toast(t); } }
  function info(t, warn) { var n = $('bizInfo'); n.textContent = t || ''; n.hidden = !t; n.classList.toggle('warn', !!warn); }
  function missing(e) { return /PGRST20[25]|schema cache|does not exist|42P01|42883/i.test(String((e && e.code) || '') + ' ' + String((e && e.message) || '')); }

  /* ---------- полоска на своей странице: мои дела и кнопка «добавить» ---------- */
  function strip() {
    var box = $('pfBiz'); if (!box) { return; }
    box.textContent = '';
    /* Круглая кнопка у земного шара: пока дела нет — «+ Открой свой бизнес», когда есть — его фото и название. */
    var round = $('pfBizBtn');
    if (round) {
      var first = pages[0] || staff[0], emp = !pages[0] && !!staff[0], pic = $('pfBizPic'), cap = $('pfBizCap');   /* своей страницы нет, но человек — сотрудник: на этом месте страница работодателя */
      round.hidden = !ONLINE || (!first && off); round.classList.toggle('has', !!first);
      pic.textContent = ''; if (first && first.photo) { var ri = el('img'); ri.src = first.photo; ri.alt = ''; pic.appendChild(ri); } else { pic.textContent = first ? (first.name || 'Д').charAt(0).toUpperCase() : '+'; }
      cap.textContent = first ? first.name : 'Открой свой бизнес'; round.setAttribute('aria-label', first ? (emp ? 'Я сотрудник: ' : 'Моё дело: ') + first.name : 'Открой свой бизнес'); round.classList.toggle('emp', emp);
      round.onclick = function () { if (emp) { openWork(first); } else if (first) { openView(first); } else { start(null); } };
    }
    if (!ONLINE) { box.hidden = true; return; }
    box.hidden = !pages.length && !staff.length;   /* полоса под страницей нужна, только когда дел уже несколько или можно добавить ещё */
    /* приглашения в сотрудники: человек сам решает, принять или отказаться */
    var ib = document.getElementById('pfInvBox'); if (!ib) { ib = el('div', 'pf-invbox'); ib.id = 'pfInvBox'; var anchor = $('pfAlbumBtn'); anchor.parentNode.insertBefore(ib, anchor); } ib.textContent = ''; ib.hidden = (!invites.length && !moves.length) || box.getAttribute('data-own') !== '1';
    moves.forEach(function (m) {
      var c = el('div', 'pf-inv moved'), tx = el('span', 'pf-inv-t'), gn = catalog().some(function (x) { return x.id === m.to_topic; }) ? grpName(m.to_topic) : ''; tx.appendChild(el('b', '', 'Объявление перенесено'));
      tx.appendChild(el('span', '', (m.title ? '«' + m.title + '» ' : 'Ваше объявление ') + 'теперь стоит на полке «' + leaf(m.to_sub) + '»' + (gn ? ' (' + gn + ')' : '') + '. Раньше стояло на полке «' + leaf(m.from_sub) + '». Перенёс оператор: текст и фото не менялись.')); c.appendChild(tx);
      var bt = el('div', 'pf-inv-b'), okb = el('button', 'yes', 'Понятно'); okb.type = 'button'; okb.addEventListener('click', function () { moves = moves.filter(function (x) { return x !== m; }); keepMoves(); strip(); }); bt.appendChild(okb); c.appendChild(bt); ib.appendChild(c);
    });
    invites.forEach(function (v) {
      var c = el('div', 'pf-inv'); c.setAttribute('data-shop', v.id); var tx = el('span', 'pf-inv-t'); tx.appendChild(el('b', '', v.name)); tx.appendChild(el('span', '', 'приглашает вас в сотрудники. ' + (Number(v.lvl) === 2 ? 'Вы будете вести страницу и принимать заказы.' : 'Вы будете принимать заказы.'))); c.appendChild(tx); var bt = el('div', 'pf-inv-b');
      var no = el('button', '', 'Отказаться'), yes = el('button', 'yes', 'Принять'); no.type = 'button'; yes.type = 'button';
      var answer = function (ok) { no.disabled = yes.disabled = true; SRV.shopStaffAnswer(v.id, ok).then(function () { invites = invites.filter(function (x) { return x !== v; }); toast(ok ? 'Вы сотрудник страницы «' + v.name + '». Она появилась в ваших страницах.' : 'Вы отказались от приглашения.'); return loadStaff(); }).then(strip, function (e) { no.disabled = yes.disabled = false; toast(e && e.message && !/fetch|network/i.test(e.message) ? e.message : 'Не получилось. Проверьте связь.'); }); };
      no.addEventListener('click', function () { answer(false); }); yes.addEventListener('click', function () { answer(true); }); bt.appendChild(no); bt.appendChild(yes); c.appendChild(bt); ib.appendChild(c);
    });
    if (pages.length || staff.length) { box.appendChild(el('span', 'pf-biz-t', pages.length ? 'Моё дело' : 'Мои страницы')); }
    pages.forEach(function (p) {
      var b = el('button', 'pf-biz-chip'); b.type = 'button';
      var pic = el('span', 'pf-biz-pic'); if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; pic.appendChild(im); } else { pic.textContent = (p.name || 'Д').charAt(0).toUpperCase(); }
      b.appendChild(pic); b.appendChild(el('span', '', p.name));
      b.addEventListener('click', function () { openView(p); }); box.appendChild(b);
    });
    staff.forEach(function (p) {
      var b = el('button', 'pf-biz-chip staff'); b.type = 'button'; b.setAttribute('data-staff', p.id);
      var pic = el('span', 'pf-biz-pic'); if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; pic.appendChild(im); } else { pic.textContent = (p.name || 'Д').charAt(0).toUpperCase(); }
      b.appendChild(pic); b.appendChild(el('span', '', p.name)); b.appendChild(el('em', 'pf-biz-role', 'сотрудник'));
      b.addEventListener('click', function () { openWork(p); }); box.appendChild(b);
    });
    if (pages.length < MAX && !off) {
      var add = el('button', 'pf-biz-chip add', pages.length ? '+ Ещё' : '+ Создать страницу для работы'); add.type = 'button';
      add.addEventListener('click', function () { start(null); }); box.appendChild(add);
    }
    if (!loaded) { refresh(); }
  }
  /* рабочая страница сотрудника: всегда полная страница работодателя */
  function openWork(p) { openView(p); }
  function refresh() {
    if (!ONLINE) { return Promise.resolve(); }
    loaded = true;
    return SRV.myShops().then(function (list) { pages = list; off = false; keep(); if (window.APP_WEB) { window.APP_WEB.paint(); } if ($('pfBiz').getAttribute('data-own') === '1') { strip(); } return loadStaff().then(function () { if ((staff.length || invites.length || moves.length) && $('pfBiz').getAttribute('data-own') === '1') { strip(); } }); })
      .catch(function (e) { if (missing(e)) { off = true; pages = []; if ($('pfBiz').getAttribute('data-own') === '1') { strip(); $('pfBiz').hidden = true; } } else { loaded = false; } });
  }

  /* ---------- мастер из четырёх шагов ---------- */
  /* сотрудник в анкете страницы: блок «Название и фото» (название, логотип, описание, часы) закрыт — это меняет только хозяин */
  function staffLock(on) {
    $('biz').classList.toggle('staff', on); var n = document.getElementById('bizStaffNote');
    if (on && !n) { n = el('p', 'bz-stafflock', 'Вам доступны услуги и цены, фото и видео. Название, описание, часы работы, вид дела, место в каталоге и адрес меняет только хозяин страницы.'); n.id = 'bizStaffNote'; $('bzName').parentNode.insertBefore(n, $('bzName')); }
    if (n) { n.hidden = !on; }
  }
  /* ---------- окно «Настройки» на ноутбуке: та же анкета, но по частям и без ухода со страницы ---------- */
  var inl = null, inlBase = '', inlT = 0;
  function inlSig() { var d = {}, k; for (k in draft) { d[k] = typeof draft[k] === 'string' ? draft[k].trim() : draft[k]; } return JSON.stringify([d, queue.length, gone.length, $('bizItem').value.trim()]); }
  function dirty() { return !!(inl && draft && (inlSig() !== inlBase || (window.APP_VENUE && window.APP_VENUE.changed && window.APP_VENUE.changed()))); }
  function inlCheck() { if (!inl) { return; } window.clearTimeout(inlT); inlT = window.setTimeout(function () { if (!inl) { return; } var on = dirty(); $('biz').classList.toggle('dirty', on); if (!busy) { $('bizNext').textContent = on ? 'Сохранить изменения' : 'Всё сохранено'; } }, 30); }
  ['input', 'change', 'click'].forEach(function (ev) { $('biz').addEventListener(ev, inlCheck); });
  /* открыть анкету внутри окна: done — сохранили, need — чего не хватает и в какой части */
  function inline(p, o) { inl = o; start(p); inlBase = inlSig(); $('biz').classList.add('inl'); inlCheck(); }
  function inlineOff() { if (window.APP_VENUE && window.APP_VENUE.changed && window.APP_VENUE.changed()) { window.APP_VENUE.drop(); } inl = null; window.clearTimeout(inlT); $('biz').classList.remove('inl', 'dirty'); $('biz').removeAttribute('data-part'); $('biz').hidden = true; }
  function start(page) {
    cur = page; step = 0; group = null; info(''); staffLock(!!page && staff.indexOf(page) >= 0); choosing = !page; media = []; queue.forEach(function (x) { URL.revokeObjectURL(x.url); }); queue = []; gone = []; unmark();
    if (page && page.id) { var pid = page.id; SRV.shopMediaList(pid).then(function (l) { if (cur && cur.id === pid) { media = l; drawMedia(); } }, function () { /* до файла 37 блок просто пуст */ }); }
    draft = page ? JSON.parse(JSON.stringify(page)) : { name: '', kind: '', items: [], places: [], country: '', city: '', area: '', street: '', mark: '', lat: null, lng: null, mode: 'place', about: '', hours: '', photo: '' };
    if (!page) { try { draft.city = (JSON.parse(window.localStorage.getItem('me.profile') || '{}') || {}).city || ''; } catch (e) { draft.city = ''; } }
    draft.places = cleanPlaces(draft.places);
    /* страна: из страницы, иначе по городу (город новой страницы берётся из личной) */
    draft.country = W ? W.country(draft.country || '') : (draft.country || '');
    if (!draft.country && W) { draft.country = W.countryOfCity(draft.city) || ''; }
    $('bizCountry').value = draft.country; prevCountry = draft.country; fillCur();
    $('bizFind').value = ''; $('bizItem').value = ''; $('bizPrice').value = '';
    $('bizStreet').value = draft.street || ''; $('bizMark').value = draft.mark || ''; geoDraw('');
    $('bizCity').value = draft.city; $('bizArea').value = draft.area; $('bizName').value = draft.name; $('bizAbout').value = draft.about; $('bizHours').value = draft.hours; drawHours();
    $('bizTitle').textContent = page ? 'Изменить страницу' : 'Моё дело';
    if (!inl) { if (window.APP_ME) { window.APP_ME.hide(); } $('bizView').hidden = true; }
    $('biz').hidden = false; draw(); venueStep(); $('bizBody').scrollTop = 0;
  }
  /* Одна анкета: все блоки на одной странице. Чего не хватает — подсвечивается при нажатии «Опубликовать». */
  var choosing = true, media = [], queue = [], gone = [];
  function lacks() {
    var l = [];
    if (draft.name.trim().length < 2) { l.push(['bzName', 'Напишите название: по нему вас запомнят.', 'bizName']); }
    if (!draft.kind) { l.push(['bzKind', 'Выберите, чем вы занимаетесь.', 'bizFind']); }
    else if (catOn() && !draft.places.length) { l.push(['bzKind', 'Выберите, где показывать страницу в каталоге.', 'bizPlacesBtn']); }
    else if (catOn() && placesMixed() && !(cur && staff.indexOf(cur) >= 0)) { l.push(['bzKind', 'Полки страницы должны быть из одного раздела каталога. Уберите лишние.', 'bizPlacesBtn']); }
    if (!draft.items.length) { l.push(['bzItems', food(draft) ? 'Добавьте хотя бы одно фирменное блюдо.' : 'Добавьте хотя бы одну услугу или товар.', 'bizItem']); }
    if (window.APP_VENUE && draft.kind && window.APP_VENUE.need()) { l.push(['bzVenue', window.APP_VENUE.need(), 'vnSeats']); }
    if (!draft.country) { l.push(['bzWhere', 'Выберите страну из списка.', 'bizCountry']); }
    else if (draft.city.trim().length < 2) { l.push(['bzWhere', 'Укажите город.', 'bizCity']); }
    return l;
  }
  function valid() { return !lacks().length; }
  function unmark() { Array.prototype.slice.call($('biz').querySelectorAll('.bz-step.need')).forEach(function (n) { n.classList.remove('need'); }); }
  function progress() { inlCheck(); if (!busy) { var all = 4 + ($('bzVenue') && !$('bzVenue').hidden ? 1 : 0); $('bizSub').textContent = 'Одна анкета · заполнено ' + (all - lacks().length) + ' из ' + all; $('bizNext').disabled = false; } }
  function draw() {
    $('bizNext').textContent = inl ? 'Сохранить изменения' : cur ? 'Сохранить' : 'Опубликовать страницу'; $('bizNext').disabled = busy;
    drawKinds(); drawPlaces(); drawItems(); drawPic(); drawMedia(); progress();
    offerText();
    Array.prototype.slice.call($('bizMode').children).forEach(function (b) { var on = b.getAttribute('data-mode') === draft.mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  function venueStep() { if (window.APP_VENUE) { window.APP_VENUE.form(!!draft.kind && food(draft), cur ? cur.id : null); } }
  function pickKind(id) { draft.kind = id; choosing = false; group = null; $('bizFind').value = ''; info(''); $('bzKind').classList.remove('need'); drawKinds(); drawPlaces(); venueStep(); progress(); }
  /* ---------- место в каталоге: до пяти подразделов (файл базы 69; до него сервер принимает три) ---------- */
  var PMAX = 5;
  function catalog() { return window.APP_COMM && window.APP_COMM.groups ? window.APP_COMM.groups() : []; }
  function catOn() { return catalog().length > 0 && !!window.APP_COMM.placeKey && (!SRV || !SRV.hasPlaces || SRV.hasPlaces()); }
  function leaves() { var out = []; catalog().forEach(function (g) { g.s.forEach(function (c) { if (!c.u.length) { out.push({ key: window.APP_COMM.placeKey(c), g: g, c: c, u: null, kinds: c.kinds }); } c.u.forEach(function (u) { out.push({ key: window.APP_COMM.placeKey(c, u), g: g, c: c, u: u, kinds: u.kinds }); }); }); }); return out; }
  function cleanPlaces(list) { var ok = {}; if (!catalog().length || !window.APP_COMM.placeKey) { return (list || []).slice(0, PMAX); } leaves().forEach(function (x) { ok[x.key] = 1; }); return (list || []).filter(function (k, i, a) { return ok[k] && a.indexOf(k) === i; }).slice(0, PMAX); }
  function placeName(key) { var p = String(key).split(':'), rest = p.slice(1).join(':').split(' › '), g = catalog().filter(function (x) { return x.id === p[0]; })[0]; return { top: (g ? g.n + ' › ' : '') + rest[0], leaf: rest[1] || rest[0] }; }
  /* порядок в каталоге: все полки страницы — из одного раздела. Для другого дела заводят отдельную страницу */
  function grpOf(k) { return String(k || '').split(':')[0]; }
  function grpName(id) { var g = catalog().filter(function (x) { return x.id === id; })[0]; return g ? g.n : 'этот раздел'; }
  function placesMixed() { var s = {}; (draft.places || []).forEach(function (k) { s[grpOf(k)] = 1; }); return Object.keys(s).length > 1; }
  function lockGrp() { return draft.places.length && !placesMixed() ? grpOf(draft.places[0]) : ''; }
  function togglePlace(key) {
    var i = draft.places.indexOf(key);
    if (i >= 0) { draft.places.splice(i, 1); } else {
      if (draft.places.length >= PMAX) { toast('Не больше пяти мест. Сначала уберите одно.'); return false; }
      if (placesMixed()) { toast('Сначала оставьте полки одного раздела: уберите лишние.'); return false; }
      if (draft.places.length && grpOf(key) !== grpOf(draft.places[0])) { toast('Полки страницы — из одного раздела: «' + grpName(grpOf(draft.places[0])) + '». Для другого дела создайте отдельную страницу.'); return false; }
      draft.places.push(key);
    }
    $('bzKind').classList.remove('need'); info(''); drawPlaces(); progress(); return true;
  }
  /* третий шаг анкеты говорит на языке дела: у кафе — фирменные блюда, у мастера — услуги, у магазина — товары */
  var OFFER = [
    [/стриж|парикмах|барбер|салон|маникюр|космет|красот|визаж|массаж|бров|ресниц/i, 'Ваши услуги', 'стрижка мужская'],
    [/авто|шино|мойк|сто\b|кузов|эвакуатор/i, 'Ваши услуги', 'замена масла'],
    [/сантех|электрик|ремонт|мастер|уборк|клининг|строит|отделк|мебел/i, 'Ваши услуги', 'замена смесителя'],
    [/репетитор|курс|школ|обучен|тренер|секци/i, 'Ваши занятия', 'урок английского, 60 минут'],
    [/врач|клиник|стомат|аптек|мед/i, 'Ваши услуги', 'приём терапевта'],
    [/магазин|товар|одежд|обув|цвет|подар|техник|продукт|маркет|бутик/i, 'Ваши товары', 'букет из 15 роз'],
    [/фото|видео|ведущ|аниматор|музык|декор|праздник/i, 'Ваши услуги', 'фотосъёмка, 1 час']
  ];
  function offerText() {
    if (!draft) { return; } var isF = food(draft), title = 'Что вы предлагаете?', ph = 'консультация', hint = 'Добавьте услуги или товары, хотя бы одну строку. Цену можно не указывать.', k = draft.kind || '', i;
    var kn = ''; GROUPS.forEach(function (g) { g.kinds.forEach(function (x) { if (x.id === k) { kn = g.name + ' ' + x.name; } }); }); kn = kn + ' ' + (draft.places || []).join(' ');
    if (isF) { title = 'Фирменные блюда'; ph = 'плов с бараниной'; hint = 'Назовите 3–5 блюд, ради которых к вам приходят: гость увидит их первыми.' + (inl ? '' : ' Всё меню добавите после публикации кнопкой «Меню».'); }
    else { for (i = 0; i < OFFER.length; i += 1) { if (OFFER[i][0].test(kn)) { title = OFFER[i][1]; ph = OFFER[i][2]; hint = 'Добавьте главное, хотя бы одну строку: по этим словам вас находят в поиске. Цену можно не указывать.'; break; } } }
    $('bizItemsTitle').textContent = title; $('bizItem').placeholder = 'Например: ' + ph; $('bizItemsHint').textContent = hint; $('bizItem').setAttribute('aria-label', isF ? 'Блюдо' : 'Услуга или товар');
  }
  function drawPlaces() {
    offerText(); var box = $('bizPlacesBox'); box.hidden = !catOn() || !draft.kind; if (box.hidden) { return; }
    var list = $('bizPlaces'), sug = $('bizPlacesSug'); list.textContent = ''; sug.textContent = '';
    draft.places.forEach(function (k) {
      var n = placeName(k), r = el('div', 'bz-place'); var t = el('span', 'bz-place-t'); t.appendChild(el('b', '', n.leaf)); t.appendChild(el('span', '', n.top)); r.appendChild(t);
      var x = el('button', 'bz-item-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать: ' + n.leaf); x.addEventListener('click', function () { togglePlace(k); }); r.appendChild(x); list.appendChild(r);
    });
    var mx = document.getElementById('bizPlacesMix'); if (!mx) { mx = el('p', 'bz-places-mix'); mx.id = 'bizPlacesMix'; list.parentNode.insertBefore(mx, list); }
    mx.hidden = !placesMixed(); mx.textContent = 'Полки из разных разделов каталога. Страница должна стоять в одном разделе: уберите лишние полки крестиком. Для другого дела создайте отдельную страницу.';
    /* подсказка: полки, которые подходят выбранному виду деятельности */
    var fit = draft.places.length < PMAX ? leaves().filter(function (x) { return x.kinds.indexOf(draft.kind) >= 0 && draft.places.indexOf(x.key) < 0 && (!lockGrp() || grpOf(x.key) === lockGrp()) && !placesMixed(); }).slice(0, 4) : [];
    sug.hidden = !fit.length;
    if (fit.length) { sug.appendChild(el('span', 'bz-places-sl', 'Подходит:')); fit.forEach(function (x) { var b = el('button', 'bz-place-sug', '+ ' + (x.u ? x.u.n : x.c.n)); b.type = 'button'; b.setAttribute('data-key', x.key); b.title = x.g.n + ' › ' + x.c.n; b.addEventListener('click', function () { togglePlace(x.key); }); sug.appendChild(b); }); }
    $('bizPlacesBtn').textContent = draft.places.length ? (draft.places.length >= PMAX ? 'Изменить выбор в каталоге' : 'Добавить ещё из каталога') : 'Выбрать в каталоге';
  }
  /* окно каталога: раздел → сообщество → подраздел; поиск по названию */
  var cat = null, cg = null, cc = null;
  function catOpen() {
    if (!cat) {
      cat = el('section', 'ppl pv bz-cat'); cat.id = 'bizCat'; cat.hidden = true;
      var head = el('header', 'ppl-head'), back = el('button', 'ppl-back', '‹'); back.type = 'button'; back.id = 'bcBack'; back.setAttribute('aria-label', 'Назад'); back.addEventListener('click', catBack);
      var tt = el('b', 'ppl-title'); tt.id = 'bcTitle'; var done = el('button', 'bz-cat-done', 'Готово'); done.type = 'button'; done.id = 'bcDone'; done.addEventListener('click', function () { cat.hidden = true; });
      head.appendChild(back); head.appendChild(tt); head.appendChild(done); cat.appendChild(head);
      var find = el('label', 'dl-find bz-cat-find'); find.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
      var q = el('input'); q.type = 'text'; q.id = 'bcQ'; q.maxLength = 30; q.placeholder = 'Найти подраздел: шиномонтаж, торты…'; q.setAttribute('aria-label', 'Поиск по каталогу'); q.autocomplete = 'off'; find.appendChild(q); cat.appendChild(find);
      q.addEventListener('input', catDraw);
      var bar = el('div', 'bz-cat-bar'), cnt = el('p', 'bz-cat-cnt'); cnt.id = 'bcCount'; bar.appendChild(cnt); var hint = el('span', 'bz-cat-hint'); hint.id = 'bcHint'; bar.appendChild(hint); cat.appendChild(bar);
      var pk = el('div', 'bz-cat-picked'); pk.id = 'bcPicked'; pk.hidden = true; cat.appendChild(pk);
      var body = el('div', 'ppl-body'); body.id = 'bcBody'; cat.appendChild(body); document.body.appendChild(cat);
    }
    cg = null; cc = null; $('bcQ').value = ''; cat.hidden = false; catDraw();
  }
  function catBack() { if ($('bcQ').value) { $('bcQ').value = ''; catDraw(); return; } if (cc) { cc = null; catDraw(); return; } if (cg) { cg = null; catDraw(); return; } cat.hidden = true; }
  /* плитка каталога, как в объявлениях: картинка, название, подпись; у подраздела — отметка выбора */
  function catRow(title, sub, key, go, g, src, i) {
    var on = key && draft.places.indexOf(key) >= 0, r = el('button', 'cm-tile cm-mini bz-cat-row' + (key ? ' leaf' : '') + (on ? ' on' : '')); r.type = 'button'; r.style.setProperty('--c', g.c); r.style.animationDelay = Math.min((i || 0) * 0.03, 0.4) + 's';
    if (key) { r.setAttribute('data-key', key); r.setAttribute('role', 'checkbox'); r.setAttribute('aria-checked', on ? 'true' : 'false'); }
    var ic = el('span', 'cm-ic'); ic.innerHTML = g.i; r.appendChild(ic); r.appendChild(el('strong', '', title)); if (sub) { r.appendChild(el('span', 'cm-n', sub)); }
    if (src) {
      var ph = el('span', 'cm-ph'), im = el('img'); im.alt = ''; im.decoding = 'async'; im.loading = 'lazy'; im.src = src;
      im.onerror = function () { r.classList.remove('pic'); if (ph.parentNode) { ph.parentNode.removeChild(ph); } };
      ph.appendChild(im); r.insertBefore(ph, r.firstChild); r.classList.add('pic');
    }
    if (key) { r.appendChild(el('i', 'bz-cat-ck')); }
    r.addEventListener('click', function () { if (key) { if (togglePlace(key)) { var y = $('bcBody').scrollTop; catDraw(); $('bcBody').scrollTop = y; } } else { go(); } }); return r;
  }
  function catPicked() {
    var box = $('bcPicked'); box.textContent = ''; box.hidden = !draft.places.length;
    draft.places.forEach(function (k) { var c = el('button', 'bz-cat-chip'); c.type = 'button'; c.setAttribute('aria-label', 'Убрать: ' + placeName(k).leaf); c.appendChild(el('span', '', placeName(k).leaf)); c.appendChild(el('i', '', '×')); c.addEventListener('click', function () { togglePlace(k); catDraw(); }); box.appendChild(c); });
  }
  function catDraw() {
    var body = $('bcBody'), q = $('bcQ').value.trim().toLowerCase().replace(/ё/g, 'е'), card = el('div', 'cm-grid bz-cat-grid'), P = window.APP_COMM.pic || { group: function () { return ''; }, com: function () { return ''; }, sub: function () { return ''; } }; body.textContent = '';
    $('bcCount').textContent = 'Выбрано ' + draft.places.length + ' из ' + PMAX; $('bcTitle').textContent = q ? 'Поиск' : (cc ? cc.n : (cg ? cg.n : 'Каталог')); catPicked();
    $('bcHint').textContent = q.length >= 2 ? 'Коснитесь плитки, чтобы отметить' : (cc ? 'Отметьте подразделы, где вас должны находить' : (cg ? 'Выберите сообщество' : 'Выберите раздел'));
    if (q.length >= 2) {
      var lg = lockGrp(), hit = leaves().filter(function (x) { return (!lg || x.g.id === lg) && ((x.u ? x.u.n : '') + ' ' + x.c.n).toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0; }).slice(0, 40);
      if (!hit.length) { body.appendChild(el('p', 'pv-lead', lg ? 'В разделе «' + grpName(lg) + '» такого подраздела нет. Полки страницы — из одного раздела.' : 'Такого подраздела нет. Попробуйте другое слово или выберите раздел вручную.')); return; }
      hit.forEach(function (x, i) { card.appendChild(catRow(x.u ? x.u.n : x.c.n, x.g.n + (x.u ? ' › ' + x.c.n : ''), x.key, null, x.g, x.u ? P.sub(x.c, x.u) : P.com(x.c), i)); }); body.appendChild(card); return;
    }
    if (!cg) { var lk = lockGrp(); if (lk) { var ln = el('p', 'pv-lead bz-cat-lock', 'Страница стоит в разделе «' + grpName(lk) + '». Все её полки — из этого раздела.'); ln.id = 'bcLock'; body.appendChild(ln); }
      catalog().forEach(function (g, i) { var n = draft.places.filter(function (k) { return k.indexOf(g.id + ':') === 0; }).length, shut = !!lk && g.id !== lk; var row = catRow(g.n, n ? 'Выбрано: ' + n : (shut ? 'другой раздел' : g.s.length + ' ' + (g.s.length === 1 ? 'сообщество' : (g.s.length < 5 ? 'сообщества' : 'сообществ'))), '', function () { if (shut) { toast('Полки страницы — из одного раздела: «' + grpName(lk) + '». Для другого дела создайте отдельную страницу.'); return; } cg = g; catDraw(); body.scrollTop = 0; }, g, P.group(g), i); if (shut) { row.classList.add('shut'); } card.appendChild(row); if (n) { card.lastChild.classList.add('has'); } }); }
    else if (!cc) { cg.s.forEach(function (c, i) { if (!c.u.length) { card.appendChild(catRow(c.n, '', window.APP_COMM.placeKey(c), null, cg, P.com(c), i)); return; } var pre = window.APP_COMM.placeKey(c) + ' › ', n = draft.places.filter(function (k) { return k.indexOf(pre) === 0; }).length; card.appendChild(catRow(c.n, n ? 'Выбрано: ' + n : c.u.length + ' ' + (c.u.length === 1 ? 'подраздел' : (c.u.length < 5 ? 'подраздела' : 'подразделов')), '', function () { cc = c; catDraw(); body.scrollTop = 0; }, cg, P.com(c), i)); if (n) { card.lastChild.classList.add('has'); } }); }
    else { cc.u.forEach(function (u, i) { card.appendChild(catRow(u.n, '', window.APP_COMM.placeKey(cc, u), null, cg, P.sub(cc, u), i)); }); }
    body.appendChild(card);
  }
  /* ---------- фото и видео для рекламы ---------- */
  function drawMedia() {
    inlCheck();
    var box = $('bizMedia'); box.textContent = '';
    function tile(src, video, onX) {
      var t = el('div', 'bz-mt' + (video ? ' video' : '')); if (src) { var im = el('img'); im.alt = ''; im.src = src; t.appendChild(im); }
      if (video) { t.appendChild(el('span', 'bz-mplay', '▶')); }
      var x = el('button', 'bz-mx', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать'); x.addEventListener('click', onX); t.appendChild(x); box.appendChild(t);
    }
    media.forEach(function (m) { tile(SRV.shopMediaUrl(m.thumb || (m.kind === 'photo' ? m.path : '')), m.kind === 'video', function () { gone.push(m.id); media = media.filter(function (q) { return q !== m; }); drawMedia(); }); });
    queue.forEach(function (x) { tile(x.url, x.kind === 'video', function () { URL.revokeObjectURL(x.url); queue = queue.filter(function (q) { return q !== x; }); drawMedia(); }); });
    if (media.length + queue.length < 30) {
      var add = el('button', 'bz-mt add'); add.type = 'button'; add.id = 'bizMediaAdd'; add.appendChild(el('b', '', '+')); add.appendChild(el('small', '', 'Фото и видео'));
      add.addEventListener('click', function () { $('bizMediaFile').click(); }); box.appendChild(add);
    }
  }
  $('bizMediaFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || []), room = 30 - media.length - queue.length, bad = 0; this.value = '';
    if (files.length > room) { toast('На странице может быть до 30 фото и видео. Лишние не добавлены.'); files = files.slice(0, Math.max(0, room)); }
    if (!files.length || !window.APP_ALBUMS) { return; }
    var box = $('bizMedia'), wait = el('p', 'bz-hint', 'Готовлю файлы…'); box.parentNode.insertBefore(wait, box);
    files.reduce(function (chain, f) {
      return chain.then(function () { return window.APP_ALBUMS.prep(f).then(function (x) { x.url = URL.createObjectURL(x.thumb || x.main); if (!x.thumb && x.kind === 'video') { URL.revokeObjectURL(x.url); x.url = ''; } queue.push(x); drawMedia(); }, function (e) { bad += 1; toast((e && e.message) || 'Файл не подошёл.'); }); });
    }, Promise.resolve()).then(function () { if (wait.parentNode) { wait.parentNode.removeChild(wait); } void bad; });
  });
  /* после сохранения страницы: убрать снятые файлы и загрузить новые по одному */
  function sendMedia(id) {
    var todo = queue.slice(), total = todo.length, failed = 0, missing37 = false;
    return Promise.all(gone.map(function (g) { return SRV.shopMediaDelete(g).catch(function () { /* файл уже убран */ }); })).then(function () {
      return todo.reduce(function (chain, x, i) {
        return chain.then(function () {
          if (missing37) { return; }
          $('bizNext').textContent = 'Загружаю фото ' + (i + 1) + ' из ' + total + '…';
          var stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
          return SRV.shopMediaUpload(id, x.main, stamp + '.' + x.ext, x.mime).then(function (path) {
            return (x.thumb ? SRV.shopMediaUpload(id, x.thumb, stamp + '.t.jpg', 'image/jpeg').catch(function () { return ''; }) : Promise.resolve('')).then(function (th) { return SRV.shopMediaAdd(id, path, th, x.kind, x.w, x.h); });
          }).catch(function (e) { failed += 1; if (e && e.noFn || /bucket/i.test(String(e && e.message))) { missing37 = true; } });
        });
      }, Promise.resolve());
    }).then(function () {
      queue.forEach(function (x) { if (x.url) { URL.revokeObjectURL(x.url); } }); queue = []; gone = [];
      if (missing37) { toast('Страница сохранена. Фото и видео включатся после обновления базы: файл 37.'); } else if (failed) { toast('Страница сохранена. Не загрузилось файлов: ' + failed + '. Откройте «Изменить» и добавьте их ещё раз.'); }
    });
  }
  function kindBtn(k) {
    var b = el('button', 'bz-kind-b' + (draft.kind === k.id ? ' on' : ''), k.name); b.type = 'button';
    b.addEventListener('click', function () { pickKind(k.id); });
    return b;
  }
  function drawKinds() {
    var box = $('bizKinds'), q = $('bizFind').value.trim().toLowerCase().replace(/ё/g, 'е'); box.textContent = '';
    var done = !!draft.kind && !choosing; $('bizChosen').hidden = !done; $('bizFind').hidden = done; box.hidden = done; if (done) { $('bizChosenName').textContent = NAME[draft.kind] || 'Своё дело'; return; }
    if (q.length > 1) {
      var hit = []; GROUPS.forEach(function (g) { g.kinds.forEach(function (k) { if (k.name.toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0) { hit.push(k); } }); });
      /* слова человека могут не совпасть с названием: спрашиваем тот же справочник, которым пользуется DaiFu */
      if (!hit.length && CAT && CAT.find) { try { var f = CAT.find(q); if (f && f.id && NAME[String(f.id).toLowerCase()]) { hit.push({ id: String(f.id).toLowerCase(), name: NAME[String(f.id).toLowerCase()] }); } } catch (e) { /* справочник не понял слово */ } }
      if (!hit.length) { box.appendChild(el('p', 'bz-none', 'Такого вида в списке нет. Выберите «Другое дело» и назовите его сами в поле «Название».')); hit = [{ id: 'other', name: 'Другое дело' }]; }
      hit.slice(0, 24).forEach(function (k) { box.appendChild(kindBtn(k)); });
      return;
    }
    if (!group) {
      GROUPS.forEach(function (g) { var b = el('button', 'bz-group' + (g.kinds.some(function (k) { return k.id === draft.kind; }) ? ' on' : ''), g.name); b.type = 'button'; b.appendChild(el('i', '', String(g.kinds.length))); b.addEventListener('click', function () { if (g.kinds.length === 1) { pickKind(g.kinds[0].id); return; } group = g; drawKinds(); }); box.appendChild(b); });
      return;
    }
    var back = el('button', 'bz-group back', '← ' + group.name); back.type = 'button'; back.addEventListener('click', function () { group = null; drawKinds(); }); box.appendChild(back);
    group.kinds.forEach(function (k) { box.appendChild(kindBtn(k)); });
  }
  function drawItems() {
    var box = $('bizItems'); box.textContent = '';
    draft.items.forEach(function (it, i) {
      var row = el('div', 'bz-item'); row.appendChild(el('span', 'bz-item-t', it.t));
      if (it.p) { row.appendChild(el('span', 'bz-item-p', price(it))); }
      var x = el('button', 'bz-item-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Убрать: ' + it.t);
      x.addEventListener('click', function () { draft.items.splice(i, 1); drawItems(); progress(); }); row.appendChild(x); box.appendChild(row);
    });
    $('bizAdd').disabled = draft.items.length >= 12;
  }
  /* ---------- валюта цены ---------- */
  function curName(c) { return window.APP_REGION.sign(c); }
  function price(it) { return 'от ' + String(it.p).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + curName(it.c); }
  function fillCur() {
    var s = $('bizCur'), list, keep = '', R = window.APP_REGION;
    try { keep = window.localStorage.getItem('biz.cur') || ''; } catch (e) { keep = ''; }
    var last = (draft.items || []).filter(function (x) { return x.p; }).slice(-1)[0], here = draft.country ? R.curOf(draft.country) : R.cur();
    /* сначала валюта уже вписанных цен; страница в другой стране — её валюта; иначе то, что человек выбирал раньше */
    var want = (last && (last.c || 'TMT')) || (here !== R.cur() ? here : keep) || here; list = R.curs(want);
    s.textContent = ''; list.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; s.appendChild(o); }); s.value = list.indexOf(want) >= 0 ? want : list[0];
  }
  function addItem() {
    var t = $('bizItem').value.replace(/\s+/g, ' ').trim(), p = $('bizPrice').value.replace(/[^0-9]/g, '').slice(0, 7);
    if (t.length < 2) { $('bizItem').focus(); return false; }
    if (draft.items.length >= 12) { info('Не больше 12 строк: оставьте главное.', true); return false; }
    if (draft.items.some(function (x) { return x.t.toLowerCase() === t.toLowerCase(); })) { info('Такая строка уже есть.', true); return false; }
    var c = $('bizCur').value || window.APP_REGION.cur(); try { window.localStorage.setItem('biz.cur', c); window.localStorage.setItem('ads.cur', JSON.stringify(c)); } catch (e) { /* закрыто */ }
    draft.items.push(p ? (c === 'TMT' ? { t: t, p: p } : { t: t, p: p, c: c }) : { t: t }); $('bizItem').value = ''; $('bizPrice').value = ''; info('');
    drawItems(); $('bzItems').classList.remove('need'); progress(); $('bizItem').focus(); return true;
  }
  function drawPic() {
    inlCheck();
    var n = $('bizPicIn'); n.textContent = '';
    if (draft.photo) { var im = el('img'); im.src = draft.photo; im.alt = ''; n.appendChild(im); } else { n.textContent = 'Фото'; }
  }
  function shrink(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var side = Math.min(img.width, img.height), c = document.createElement('canvas'), q = [0.82, 0.7, 0.6, 0.5, 0.4, 0.3], out = '', i; c.width = c.height = 320;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320); URL.revokeObjectURL(url);
      for (i = 0; i < q.length; i += 1) { out = c.toDataURL('image/jpeg', q[i]); if (out.length <= PHOTO_MAX) { break; } }
      done(out.length <= PHOTO_MAX ? out : '');
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(''); };
    img.src = url;
  }
  function publish() {
    if (busy) { return; }
    busy = true; $('bizNext').disabled = true; $('bizNext').textContent = 'Сохраняю…'; info('');
    var d = { name: draft.name.trim(), kind: draft.kind, items: draft.items, places: (draft.places || []).slice(0, PMAX), country: draft.country || '', city: draft.city.trim(), area: draft.area.trim(), street: (draft.street || '').trim(), mark: (draft.mark || '').trim(), lat: draft.lat, lng: draft.lng, mode: draft.mode, about: draft.about.trim(), hours: draft.hours.trim(), photo: draft.photo };
    SRV.saveShop(cur ? cur.id : null, d).then(function (id) {
      d.id = id; d.created_at = cur ? cur.created_at : new Date().toISOString();
      if (cur && staff.indexOf(cur) >= 0) { ['name', 'photo', 'about', 'hours', 'kind', 'places', 'country', 'city', 'area', 'street', 'mark', 'lat', 'lng', 'mode'].forEach(function (k) { d[k] = cur[k]; }); d.staff = cur.staff; staff[staff.indexOf(cur)] = d; }   /* сотрудник меняет только услуги и цены — остальное сервер оставляет как было */
      else if (cur) { pages[pages.indexOf(cur)] = d; } else { pages.push(d); }
      var lost = SRV.hasAddress && !SRV.hasAddress() && (d.street || d.mark || typeof d.lat === 'number');
      var fresh = !cur; keep(); if (window.APP_COMM && window.APP_COMM.fresh) { window.APP_COMM.fresh(); }
      return (window.APP_VENUE && !d.staff ? window.APP_VENUE.save(id).catch(function () { toast('Страница сохранена, но сведения о заведении не записались. Откройте «Изменить» и сохраните ещё раз.'); }) : Promise.resolve()).then(function () { return sendMedia(id); }).then(function () { busy = false; if (inl) { saved(d); return; } $('biz').hidden = true; openView(d, fresh); if (lost) { toast('Страница сохранена. Улица, ориентир и точка сохранятся после обновления базы.'); } });
    }).catch(function (e) {
      busy = false; draw(); if (inl && inl.fail) { inl.fail(); }
      var why = String((e && e.message) || '') + ' ' + String((e && e.code) || '');
      if (/shops_places_ok/.test(why)) { info('Сервер пока принимает три места в каталоге. Выполните в базе файл «69 — пять мест в каталоге» или уберите лишние места.', true); }
      else if (/shops_limit|P0001/.test(why)) { info('У вас уже три страницы для работы. Удалите одну, чтобы создать новую.', true); }
      else if (missing(e)) { info('Страницы для работы включатся после обновления базы.', true); }
      else if (/23514|22001/.test(why)) { info('Сервер не принял страницу: что-то длиннее допустимого. Сократите описание или строки услуг.', true); }
      else { info('Нет связи с сервером. Ничего не потеряно: нажмите «' + $('bizNext').textContent + '» ещё раз.', true); }
    });
  }
  /* сохранили из окна: остаёмся в той же части, страница под окном обновится, когда его закроют */
  function saved(d) {
    var o = inl, y = $('bizBody').scrollTop; if (viewing && viewing.id === d.id) { viewing = d; } start(d); $('bizBody').scrollTop = y; inlBase = inlSig(); if (window.APP_VENUE && window.APP_VENUE.settle) { window.APP_VENUE.settle(); } inlCheck(); toast('Сохранено.'); if (o.done) { o.done(d); }
  }
  $('bizNext').addEventListener('click', function () {
    if (inl && !dirty()) { return; }
    if ($('bizItem').value.trim().length > 1) { addItem(); }
    var l = lacks(); unmark();
    if (l.length) {
      l.forEach(function (x) { $(x[0]).classList.add('need'); });
      info(l.length === 1 ? l[0][1] : 'Осталось заполнить блоков: ' + l.length + '. Они подсвечены.', true);
      toast(l[0][1]); if (inl && inl.need) { inl.need(l[0][0]); } $(l[0][0]).scrollIntoView({ block: 'start', behavior: 'smooth' }); var f = $(l[0][2]); if (f && !f.hidden) { window.setTimeout(function () { f.focus({ preventScroll: true }); }, 350); }
      return;
    }
    publish();
  });
  $('bizBack').addEventListener('click', function () {
    if (choosing && group && $('bizFind').value.trim().length < 2) { group = null; drawKinds(); return; }
    $('biz').hidden = true; if (cur) { openView(cur); } else if (window.APP_COMM && window.APP_COMM.claim()) { return; } else if (window.APP_FEED && window.APP_FEED.claim()) { return; } else if (window.APP_ME) { window.APP_ME.open(); }
  });
  $('bizChange').addEventListener('click', function () { choosing = true; group = null; drawKinds(); $('bizFind').focus(); });
  $('bizFind').addEventListener('input', drawKinds);
  $('bizAdd').addEventListener('click', addItem);
  $('bizItem').addEventListener('input', function () { progress(); });
  $('bizPlacesBtn').addEventListener('click', catOpen);
  $('bizItem').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addItem(); } });
  $('bizPrice').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addItem(); } });
  $('bizPrice').addEventListener('input', function () { var v = this.value.replace(/[^0-9]/g, '').slice(0, 7); if (v !== this.value) { this.value = v; } });
  /* ---------- страна и город: подсказки на русском и английском ---------- */
  function acList(input, box, items, pick) {
    box.textContent = ''; box.hidden = !items.length; input.setAttribute('aria-expanded', items.length ? 'true' : 'false');
    items.forEach(function (it) {
      var b = el('button', 'bz-ac-row'); b.type = 'button'; b.setAttribute('role', 'option'); b.appendChild(el('b', '', it.ru)); if (it.en) { b.appendChild(el('span', '', it.en)); }
      /* mousedown и touchstart — раньше, чем поле потеряет фокус и список закроется */
      var go = function (e) { e.preventDefault(); pick(it); box.hidden = true; input.setAttribute('aria-expanded', 'false'); };
      b.addEventListener('mousedown', go); b.addEventListener('touchstart', go, { passive: false }); b.addEventListener('click', go);
      box.appendChild(b);
    });
  }
  var prevCountry = '';
  function setCountry(name) {
    var was = prevCountry; prevCountry = name; draft.country = name; $('bizCountry').value = name; $('bizCountry').classList.remove('bad');
    if (was && was !== name && W && !W.city(name, draft.city)) { draft.city = ''; $('bizCity').value = ''; }
    if (was !== name) { fillCur(); }   // сменили страну — прежний город к ней не относится
    $('bzWhere').classList.remove('need'); info(''); progress();
  }
  $('bizCountry').addEventListener('input', function () { prevCountry = draft.country || prevCountry; draft.country = ''; this.classList.remove('bad'); acList(this, $('bizCountryList'), W ? W.countries(this.value, 6) : [], function (it) { setCountry(it.ru); $('bizCity').focus(); }); progress(); });
  $('bizCountry').addEventListener('focus', function () { if (!draft.country) { acList(this, $('bizCountryList'), W ? W.countries(this.value, 6) : [], function (it) { setCountry(it.ru); $('bizCity').focus(); }); } });
  $('bizCountry').addEventListener('blur', function () {
    var inp = this; window.setTimeout(function () {
      $('bizCountryList').hidden = true; inp.setAttribute('aria-expanded', 'false'); if (draft.country) { return; }
      var v = inp.value.trim(), exact = W ? W.country(v) : v, one = W && v.length >= 3 ? W.countries(v, 2) : [];
      if (exact) { setCountry(exact); } else if (one.length === 1) { setCountry(one[0].ru); } else if (v) { inp.classList.add('bad'); info('Такой страны в списке нет. Начните печатать и выберите из подсказки.', true); }
    }, 180);
  });
  function citySug() { var inp = $('bizCity'); acList(inp, $('bizCityList'), W && draft.country ? W.cities(draft.country, inp.value, 6).filter(function (c) { return c.ru !== inp.value; }) : [], function (it) { draft.city = it.ru; inp.value = it.ru; $('bzWhere').classList.remove('need'); progress(); }); }
  $('bizCity').addEventListener('input', function () { draft.city = this.value; $('bzWhere').classList.remove('need'); citySug(); progress(); });
  $('bizCity').addEventListener('focus', function () { if (!draft.country) { info('Сначала выберите страну.', true); $('bizCountry').focus(); return; } citySug(); });
  $('bizCity').addEventListener('blur', function () {
    var inp = this; window.setTimeout(function () {
      $('bizCityList').hidden = true; inp.setAttribute('aria-expanded', 'false');
      var v = inp.value.trim(); if (!v || !W) { return; }
      var known = W.city(draft.country, v), fixed = known || W.tidy(v); inp.value = fixed; draft.city = fixed; progress();   // «ashgabat» → «Ашхабад»; своего города нет в списке — оставляем как написано, аккуратно
    }, 180);
  });
  /* подсказки района: человек набирает пару букв и выбирает готовое название, а не пишет как придётся */
  function sug() {
    var box = $('bizSug'), q = $('bizArea').value.trim(), list = window.APP_PLACES && q ? window.APP_PLACES.suggest(q, 6).filter(function (n) { return n !== q; }) : [];
    box.textContent = ''; box.hidden = !list.length;
    list.forEach(function (n) { var b = el('button', '', n); b.type = 'button'; b.addEventListener('click', function () { $('bizArea').value = n; draft.area = n; box.hidden = true; }); box.appendChild(b); });
  }
  $('bizArea').addEventListener('input', function () { draft.area = this.value; sug(); });
  $('bizArea').addEventListener('blur', function () { var k = window.APP_PLACES && window.APP_PLACES.find(this.value); if (k && this.value.trim().length <= k.name.length + 6) { this.value = k.name; draft.area = k.name; } window.setTimeout(function () { $('bizSug').hidden = true; }, 200); });
  $('bizStreet').addEventListener('input', function () { draft.street = this.value; });
  $('bizMark').addEventListener('input', function () { draft.mark = this.value; });
  /* Точка по GPS: ставится одним касанием, вторым убирается. По сети (IP) место не определяем никогда. */
  function geoDraw(msg, warn) {
    var has = draft && typeof draft.lat === 'number';
    $('bizGeo').classList.toggle('on', has); $('bizGeoT').textContent = has ? 'Точка поставлена. Убрать' : 'Я сейчас здесь: поставить точку';
    if (msg !== undefined && msg !== '') { $('bizGeoNote').textContent = msg; $('bizGeoNote').classList.toggle('warn', !!warn); }
    else { $('bizGeoNote').classList.remove('warn'); $('bizGeoNote').textContent = 'Точка нужна, чтобы людям показывалось расстояние до вас. Адрес и точку видят все, поэтому домашний адрес указывать не нужно: достаточно района.'; }
  }
  $('bizGeo').addEventListener('click', function () {
    if (typeof draft.lat === 'number') { draft.lat = null; draft.lng = null; geoDraw(''); return; }
    if (!navigator.geolocation) { geoDraw('Этот телефон не отдаёт своё место. Укажите район, этого достаточно.', true); return; }
    $('bizGeoT').textContent = 'Определяю место…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      draft.lat = Math.round(pos.coords.latitude * 1e5) / 1e5; draft.lng = Math.round(pos.coords.longitude * 1e5) / 1e5;
      geoDraw(pos.coords.accuracy > 300 ? 'Точка поставлена примерно: телефон определил место неточно. На улице получится точнее.' : 'Точка поставлена там, где вы сейчас стоите. Если вы не на рабочем месте, уберите её и поставьте оттуда.');
    }, function (e) {
      geoDraw(e && e.code === 1 ? 'Вы не разрешили определять место. Это можно включить в настройках браузера для этого сайта, или просто укажите район.' : 'Не получилось определить место. Попробуйте на улице или укажите район.', true);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
  $('bizName').addEventListener('input', function () { draft.name = this.value; $('bzName').classList.remove('need'); progress(); });
  $('bizAbout').addEventListener('input', function () { draft.about = this.value; });
  /* часы работы выбираются кнопками (js/hours.js); в базе остаются строкой */
  function drawHours() {
    var box = $('bizHoursBox'), H = window.APP_HOURS; box.textContent = ''; if (!H || !draft) { return; }
    var set = function (v) { draft.hours = v; $('bizHours').value = v; inlCheck(); };
    if (!draft.hours) {
      var b = el('button', 'bz-hrset'); b.type = 'button'; b.id = 'bizHoursSet'; b.appendChild(el('i', '', '🕘')); b.appendChild(el('span', '', 'Указать часы работы'));
      b.addEventListener('click', function () { set('Каждый день · 09:00–18:00'); drawHours(); }); box.appendChild(b); return;
    }
    var head = el('div', 'bz-hrhead'); head.appendChild(el('b', '', 'Часы работы'));
    var x = el('button', 'bz-hrx', 'Убрать'); x.type = 'button'; x.id = 'bizHoursOff'; x.addEventListener('click', function () { set(''); drawHours(); }); head.appendChild(x); box.appendChild(head);
    if (!H.parse(draft.hours)) { box.appendChild(el('p', 'bz-hrold', 'Раньше было записано: «' + draft.hours + '». Выберите часы кнопками — на странице они станут крупными и понятными.')); }
    box.appendChild(H.picker(draft.hours, set));
  }
  Array.prototype.slice.call($('bizMode').children).forEach(function (b) { b.addEventListener('click', function () { draft.mode = b.getAttribute('data-mode'); draw(); }); });
  $('bizPic').addEventListener('click', function () { $('bizFile').click(); });
  $('bizFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f) { return; }
    shrink(f, function (data) { if (!data) { info('Это фото не открылось. Попробуйте другое.', true); return; } draft.photo = data; drawPic(); });
  });

  /* ---------- бизнес-страница ---------- */
  var viewing = null;
  /* ноутбук, хозяин: список «что осталось настроить». Каждый шаг открывает нужное место в настройках */
  function steps(p, w) {
    var box = $('bvTodo'), W = window.APP_WEBSET; if (!box || !W || !W.on || !W.on() || w.pct >= 100) { return; }
    var left = w.steps.filter(function (x) { return !x.done; }), done = w.steps.filter(function (x) { return x.done; }); if (!left.length) { return; }
    var c = el('div', 'bzs'); c.id = 'bvSteps'; var h = el('div', 'bzs-h'); h.appendChild(el('strong', '', 'Заполнено на ' + w.pct + '%')); h.appendChild(el('span', '', 'Осталось: ' + left.length + ' ' + (left.length === 1 ? 'шаг' : (left.length < 5 ? 'шага' : 'шагов')) + '. Заполненные страницы клиенты выбирают чаще.')); c.appendChild(h);
    var bar = el('i', 'bzs-bar'), fill = el('i'); fill.style.width = w.pct + '%'; bar.appendChild(fill); c.appendChild(bar);
    left.forEach(function (x, i) {
      var b = el('button', 'bzs-row'); b.type = 'button'; b.setAttribute('data-go', x.go); b.appendChild(el('i', '', String(i + 1))); var t = el('span', 'bzs-t'); t.appendChild(el('b', '', x.title)); t.appendChild(el('small', '', x.hint)); b.appendChild(t); b.appendChild(el('em', '', 'Настроить'));
      b.addEventListener('click', function () { if (x.go === 'menu') { W.biz(p.id, 'menu'); return; } if (W.biz(p.id, 'page')) { window.setTimeout(function () { W.part(x.go); }, 80); } }); c.appendChild(b);
    });
    if (done.length) { c.appendChild(el('p', 'bzs-done', 'Уже готово: ' + done.map(function (x) { return x.title.charAt(0).toLowerCase() + x.title.slice(1); }).join(', ') + '.')); }
    box.appendChild(c); box.hidden = false;
  }
  function power(p) {
    var parts = [[!!p.photo, 'Добавьте фото или логотип: страницы с фото открывают чаще.'], [p.items.length >= 3, food(p) ? 'Добавьте три фирменных блюда: гость увидит их первыми.' : 'Добавьте хотя бы три услуги или товара.'], [p.items.some(function (i) { return !!i.p; }), 'Укажите цену «от» хотя бы у одной строки: людям проще решиться.'], [!!p.area, 'Укажите район: так вас найдут те, кто рядом.'], [typeof p.lat === 'number' || p.mode === 'visit' || !SRV.hasAddress || !SRV.hasAddress(), 'Поставьте точку «Я сейчас здесь»: людям покажется расстояние до вас.'], [!!p.about, 'Напишите пару слов о деле.'], [!!p.hours, 'Укажите часы работы.']];
    var done = parts.filter(function (x) { return x[0]; }).length, next = parts.filter(function (x) { return !x[0]; })[0];
    /* короткие названия шагов и место в настройках, где шаг делается: для списка «что осталось настроить» */
    var NAMES = [['Фото или логотип', 'media'], [food(p) ? 'Три фирменных блюда' : 'Три услуги или товара', 'menu'], ['Цена хотя бы у одной строки', 'menu'], ['Район', 'where'], ['Точка на карте', 'where'], ['Пара слов о бизнесе', 'about'], ['Часы работы', 'about']];
    return { pct: Math.round((2 + done) / (2 + parts.length) * 100), tip: next ? next[1] : 'Страница заполнена полностью.', steps: parts.map(function (x, i) { return { done: !!x[0], hint: x[1], title: NAMES[i][0], go: NAMES[i][1] }; }) };
  }
  /* Фото и видео на странице дела: лента маленьких картинок, касание открывает на весь экран. */
  var gal = [], galAt = 0;
  /* ---------- вкладки страницы: услуги, фото и видео, объявления ---------- */
  var vtab = 'items', vads = null, vfollow = null;
  function showTab() {
    Array.prototype.slice.call($('bvTabs').children).forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === vtab ? 'true' : 'false'); });
    var p = viewing || {}, own = can(p), n = { menu: window.APP_MENU ? window.APP_MENU.count() : 0, items: (p.items || []).length, media: gal.length, ads: vads ? vads.list.length : 0 }[vtab];
    $('bvMenu').hidden = vtab !== 'menu' || !n;
    var albOwn = own && !!p.id && vtab === 'media';
    $('bvItems').hidden = vtab !== 'items' || !n; $('bvMedia').hidden = vtab !== 'media' || (!n && !albOwn); $('bvAds').hidden = vtab !== 'ads' || !n;
    Array.prototype.slice.call($('bvTabs').children).forEach(function (b) { var k = b.getAttribute('data-tab'), c = k === 'items' ? (p.items || []).length : (k === 'ads' ? (vads ? vads.list.length : 0) : 0); if (c) { b.setAttribute('data-n', c); } else { b.removeAttribute('data-n'); } });
    var e = $('bvEmpty'); e.hidden = !!n;
    if (!n) { e.textContent = vtab === 'menu' ? 'Меню пока пустое.' : vtab === 'items' ? 'Услуг и товаров пока нет.' : (vtab === 'media' ? (own ? 'Альбом пока пуст. Нажмите «+» и покажите своё дело: зал, работы, товар. Страницы с фото открывают чаще.' : 'Фото и видео пока нет.') : (vads === null && p.id ? 'Загружаю…' : (own ? 'Объявлений от этой страницы пока нет. Подайте объявление в каталоге и выберите эту страницу автором.' : 'Объявлений пока нет.'))); }
  }
  /* заведение с едой: вид из группы «Еда и кафе» или место в разделах еды каталога — таким страницам предлагаем вести меню */
  function food(p) { var g = GROUPS.filter(function (x) { return x.name === 'Еда и кафе'; })[0]; return !!(g && g.kinds.some(function (k) { return k.id === p.kind; })) || (p.places || []).some(function (k) { return /^(food|grocery):/.test(k); }); }
  function showAds(p) {
    if (!p.id || !ONLINE || !SRV.posts) { vads = { list: [] }; return; }
    SRV.posts(null, null, null, p.id).then(function (d) {
      if (viewing !== p) { return; } vads = d && d.list ? d : { list: [] }; $('bvStAds').textContent = String(vads.list.length);
      var box = $('bvAds'); box.textContent = '';
      vads.list.forEach(function (a) {
        var r = el('button', 'bz-adrow'); r.type = 'button'; var pic = el('span', 'bz-adpic'); if (a.url) { var im = el('img'); im.src = a.url; im.alt = ''; im.loading = 'lazy'; pic.appendChild(im); } r.appendChild(pic);
        var t = el('span', 'bz-adtxt'); t.appendChild(el('b', '', a.title || String(a.body || '').slice(0, 60) || 'Объявление')); var pr = window.APP_FEED && window.APP_FEED.price ? window.APP_FEED.price(a) : ''; if (pr) { t.appendChild(el('strong', '', pr)); }
        t.appendChild(el('span', '', [String(a.sub || '').split(' › ').pop(), window.APP_FEED && window.APP_FEED.ago ? window.APP_FEED.ago(a.created_at) : ''].filter(Boolean).join(' · '))); r.appendChild(t);
        r.addEventListener('click', function () { if (window.APP_FEED && window.APP_FEED.view) { var d2 = { people: vads.people || [], shops: [p], mine: vads.mine || [] }; window.APP_FEED.view(a, d2); } });
        box.appendChild(r);
      });
      showTab();
    }).catch(function () { if (viewing === p) { vads = { list: [] }; showTab(); } });
  }
  /* подписка на страницу дела и «Поделиться» */
  function drawFollow(p) {
    var b = $('bvFollow'), paint = function (on) { b._on = on; b.textContent = on ? 'Вы подписаны' : 'Подписаться'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    paint(!!(vfollow && vfollow.indexOf(p.id) >= 0)); b.disabled = false;
    if (!ONLINE || !SRV.myFollows) { return; }
    SRV.myFollows().then(function (f) { if (!f) { b.hidden = true; return; } vfollow = f.shops || []; if (viewing === p) { b.hidden = false; paint(vfollow.indexOf(p.id) >= 0); } }).catch(function () { /* без связи кнопка остаётся как была */ });
  }
  /* альбом страницы: хозяин добавляет фото и видео прямо здесь, без формы; до 30 штук */
  var albBusy = '';
  function showMedia(p) {
    var box = $('bvMedia'); box.textContent = ''; box.hidden = true; gal = []; if (!p.id) { return; }
    SRV.shopMediaList(p.id).then(function (list) { if (viewing !== p) { return; } gal = list; drawAlbum(p); }, function () { /* до файла 37 галереи нет */ });
  }
  function drawAlbum(p) {
    var box = $('bvMedia'), own = has(p, 'posts'); box.textContent = ''; $('bvStMedia').textContent = String(gal.length);
    if (own && (gal.length < 30 || albBusy)) {
      var add = el('button', 'bz-gt add' + (albBusy ? ' busy' : '')); add.type = 'button'; add.id = 'bvAlbAdd'; add.disabled = !!albBusy;
      add.appendChild(el('b', '', albBusy ? '' : '+')); add.appendChild(el('small', '', albBusy || 'Добавить фото или видео'));
      add.addEventListener('click', function () { $('bvAlbFile').click(); }); box.appendChild(add);
      var LG0 = window.APP_LOGO; if (LG0 && p.id && LG0.cached(p.id)) { var tg = LG0.toggle(p.id); tg.id = 'bvAlbMark'; box.insertBefore(tg, add); } else if (LG0 && p.id && LG0.cached(p.id) === undefined) { LG0.get(p.id).then(function (u) { if (u && viewing === p) { drawAlbum(p); } }); }
    }
    gal.forEach(function (m, i) {
      var t = el('button', 'bz-gt' + (m.kind === 'video' ? ' video' : '')); t.type = 'button'; t.setAttribute('aria-label', m.kind === 'video' ? 'Видео' : 'Фото'); t.style.animationDelay = (Math.min(i, 12) * 0.040) + 's';
      var src = SRV.shopMediaUrl(m.thumb || (m.kind === 'photo' ? m.path : '')); if (src) { var im = el('img'); im.loading = 'lazy'; im.alt = ''; im.src = src; t.appendChild(im); }
      if (m.kind === 'video') { t.appendChild(el('span', 'bz-mplay', '▶')); }
      t.addEventListener('click', function () { galAt = i; $('bvZoom').hidden = false; zoom(); }); box.appendChild(t);
    });
    showTab();
  }
  $('bvAlbFile').addEventListener('change', function () {
    var p = viewing, files = Array.prototype.slice.call(this.files || []), room = 30 - gal.length, failed = 0, done = 0; this.value = '';
    if (!p || !p.id || !has(p, 'posts') || albBusy) { return; }
    if (files.length > room) { toast('В альбоме может быть до 30 фото и видео. Лишние не добавлены.'); files = files.slice(0, Math.max(0, room)); }
    if (!files.length || !window.APP_ALBUMS) { return; }
    var total = files.length, say = function (i) { albBusy = 'Загружаю ' + i + ' из ' + total + '…'; if (viewing === p) { drawAlbum(p); } };
    files.reduce(function (chain, f, i) {
      return chain.then(function () {
        say(i + 1);
        return window.APP_ALBUMS.prep(f).then(function (x) {
          /* логотип: на фото впечатывается в картинку; у видео — в обложку, а сам ролик помечается, и логотип рисуется поверх при показе */
          var LG = window.APP_LOGO, mk = LG && LG.cached(p.id) && LG.markOn(p.id);
          if (!mk) { return x; }
          return (x.kind === 'photo' ? LG.stamp(x.main, p.id) : Promise.resolve(x.main)).then(function (m2) { x.main = m2; return x.thumb ? LG.stamp(x.thumb, p.id) : null; }).then(function (t2) { if (t2) { x.thumb = t2; } x.lg = x.kind === 'video'; return x; });
        }).then(function (x) {
          var stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + (x.lg ? '-lg' : '');
          return SRV.shopMediaUpload(p.id, x.main, stamp + '.' + x.ext, x.mime).then(function (path) {
            return (x.thumb ? SRV.shopMediaUpload(p.id, x.thumb, stamp + '.t.jpg', 'image/jpeg').catch(function () { return ''; }) : Promise.resolve('')).then(function (th) { return SRV.shopMediaAdd(p.id, path, th, x.kind, x.w, x.h); });
          });
        }).then(function () { done += 1; }, function (e) { failed += 1; if (e && e.message && !/fetch/i.test(e.message)) { toast(e.message); } });
      });
    }, Promise.resolve()).then(function () {
      albBusy = '';
      return SRV.shopMediaList(p.id).then(function (list) { if (viewing === p) { gal = list; drawAlbum(p); } }, function () { if (viewing === p) { drawAlbum(p); } });
    }).then(function () { if (done) { toast(failed ? 'Добавлено ' + done + ' из ' + total + '. Остальные не загрузились — попробуйте ещё раз.' : (done === 1 ? 'Добавлено в альбом' : 'Добавлено в альбом: ' + done)); } else if (failed) { toast('Не получилось загрузить. Проверьте связь и попробуйте ещё раз.'); } });
  });
  $('bvZoomDel').addEventListener('click', function () {
    var b = this, m = gal[galAt], p = viewing; if (!m || !p) { return; }
    if (!b._sure) { b._sure = true; b.textContent = 'Точно удалить?'; b.classList.add('sure'); setTimeout(function () { b._sure = false; b.textContent = 'Удалить'; b.classList.remove('sure'); }, 3500); return; }
    b.disabled = true;
    SRV.shopMediaDelete(m.id).then(function () { b.disabled = false; gal = gal.filter(function (x) { return x !== m; }); if (galAt >= gal.length) { galAt = gal.length - 1; } if (viewing === p) { drawAlbum(p); } if (gal.length) { zoom(); } else { $('bvZoom').hidden = true; $('bvStage').textContent = ''; } toast('Удалено из альбома'); }, function (e) { b.disabled = false; toast((e && e.message) || 'Не получилось удалить.'); });
  });
  /* ---------- подписчики и рейтинг ---------- */
  var soc = null, socS = null;
  function many(n, a, b, c) { var d = n % 10, h = n % 100; return n + ' ' + (d === 1 && h !== 11 ? a : (d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c)); }
  function short(n) { return n >= 10000 ? (Math.round(n / 100) / 10 + ' тыс.').replace('.', ',').replace(',0 ', ' ') : String(n); }
  function paintSocial() {
    var f = soc ? Number(soc.followers) || 0 : 0, n = soc ? Number(soc.n) || 0 : 0;
    $('bvStFol').textContent = short(f); $('bvStFolL').textContent = many(f, 'подписчик', 'подписчика', 'подписчиков').replace(/^\d+ /, '').replace(/^./, function (c) { return c.toUpperCase(); });
    $('bvStRate').textContent = n ? '★ ' + Number(soc.avg).toFixed(1).replace('.', ',') : '★ —'; $('bvStRateL').textContent = n ? many(n, 'оценка', 'оценки', 'оценок') : 'Оценок пока нет';
    $('bvRateBtn').classList.toggle('has', !!n);
  }
  function drawSocial(p) {
    soc = null; paintSocial(); if (!p.id || p.demo || !ONLINE || !SRV.shopSocial) { return; }
    SRV.shopSocial(p.id).then(function (r) { if (viewing !== p || !r) { return; } soc = r; paintSocial(); }, function () {
      /* до файла 67: рейтинг берём по-старому, подписчиков не знаем */
      if (SRV.ratingsFor) { SRV.ratingsFor([], [p.id]).then(function (r) { var x = r && r.shops && r.shops[p.id]; if (viewing === p && x) { soc = { followers: 0, avg: x[0], n: x[1], dist: null, old: true }; paintSocial(); $('bvStFol').textContent = '—'; } }, function () {}); }
    });
  }
  function socSheet() { if (!socS) { socS = el('div', 'mn-sheet dn-sheet bz-soc'); socS.id = 'bvSoc'; socS.hidden = true; socS.appendChild(el('div', 'mn-card')); document.body.appendChild(socS); socS.addEventListener('click', function (e) { if (e.target === socS) { socS.hidden = true; } }); } var c = socS.firstChild; c.textContent = ''; socS.hidden = false; return c; }
  function socHead(c, title, sub) { var h = el('div', 'mf-head'), t = el('div', 'dn-h'); t.appendChild(el('h2', '', title)); if (sub) { t.appendChild(el('span', '', sub)); } h.appendChild(t); var x = el('button', 'mn-x in', '×'); x.type = 'button'; x.id = 'bvSocX'; x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { socS.hidden = true; }); h.appendChild(x); c.appendChild(h); }
  function starRow(n) { var s = el('span', 'bz-stars'); s.setAttribute('aria-label', n + ' из 5'); s.appendChild(el('b', '', '★★★★★'.slice(0, n))); s.appendChild(el('i', '', '★★★★★'.slice(n))); return s; }
  function ava(r) { var a = el('span', 'bz-rava'); if (r.photo) { var im = el('img'); im.alt = ''; im.loading = 'lazy'; im.src = r.photo; a.appendChild(im); } else { a.textContent = String(r.name || '•').charAt(0).toUpperCase(); } return a; }
  function day(s) { var d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); }
  function openReviews() {
    var p = viewing; if (!p) { return; } var own = can(p), c = socSheet(), n = soc ? Number(soc.n) || 0 : 0; socHead(c, 'Рейтинг', p.name);
    if (n) {
      var top = el('div', 'bz-rtop'), big = el('div', 'bz-rbig'); big.appendChild(el('b', '', Number(soc.avg).toFixed(1).replace('.', ','))); big.appendChild(starRow(Math.round(Number(soc.avg)))); big.appendChild(el('span', '', many(n, 'оценка', 'оценки', 'оценок'))); top.appendChild(big);
      if (soc.dist) { var bars = el('div', 'bz-rbars'), k; for (k = 5; k >= 1; k -= 1) { var row = el('div', 'bz-rbar'), cnt = Number(soc.dist[k - 1]) || 0; row.appendChild(el('span', '', String(k))); var tr = el('i'), fl = el('i'); fl.style.width = Math.round(cnt / n * 100) + '%'; tr.appendChild(fl); row.appendChild(tr); row.appendChild(el('em', '', String(cnt))); bars.appendChild(row); } top.appendChild(bars); }
      c.appendChild(top);
    } else { c.appendChild(el('p', 'bz-rnone', own ? 'Оценок пока нет. Первая появится, когда клиент получит заказ, придёт по брони или по записи и оценит визит.' : 'Оценок пока нет. Оценить страницу можно после заказа, брони или записи.')); }
    c.appendChild(el('p', 'dn-hint bz-rfair', 'Честный рейтинг: оценку ставит только тот, кто сделал заказ, бронь или запись через приложение. От одного клиента считается последняя оценка. Купить или удалить оценку нельзя.'));
    var list = el('div', 'bz-rlist'); list.id = 'bvRevList'; c.appendChild(list);
    if (!n || !SRV.shopReviews || soc.old) { return; }
    var load = function (off) {
      SRV.shopReviews(p.id, off).then(function (rows) {
        if (viewing !== p || socS.hidden) { return; } var more = list.querySelector('.ppl-more'); if (more) { more.remove(); }
        rows.forEach(function (r) { var it = el('div', 'bz-rev'), hd = el('div', 'bz-revh'); hd.appendChild(ava(r)); var nm = el('div', 'bz-revn'); nm.appendChild(el('b', '', (r.name || 'Клиент') + (r.mine ? ' · вы' : ''))); nm.appendChild(el('span', '', day(r.at))); hd.appendChild(nm); hd.appendChild(starRow(Number(r.stars) || 0)); it.appendChild(hd); if (r.note) { it.appendChild(el('p', '', r.note)); } list.appendChild(it); });
        if (rows.length >= 30) { var m = el('button', 'ppl-more', 'Показать ещё'); m.type = 'button'; m.addEventListener('click', function () { m.disabled = true; load(list.querySelectorAll('.bz-rev').length); }); list.appendChild(m); }
      }, function () { /* без связи остаётся сводка */ });
    };
    load(0);
  }
  function openFollowers() {
    var p = viewing; if (!p) { return; } var own = pages.indexOf(p) >= 0, f = soc ? Number(soc.followers) || 0 : 0;
    if (!own) { toast(f ? 'На страницу ' + (f === 1 ? 'подписан ' : 'подписано ') + many(f, 'человек', 'человека', 'человек') + '. Список видит только хозяин страницы.' : 'Подписчиков пока нет. Станьте первым!'); return; }
    var c = socSheet(); socHead(c, 'Подписчики', many(f, 'человек', 'человека', 'человек'));
    c.appendChild(el('p', 'dn-hint', 'Список видите только вы. Подписчики получают ваши новые объявления в ленте.'));
    var find = el('input', 'bz-ffind'); find.type = 'search'; find.id = 'bvFolFind'; find.placeholder = 'Найти по имени'; find.setAttribute('aria-label', 'Найти подписчика'); find.maxLength = 40; c.appendChild(find);
    var list = el('div', 'bz-rlist'); list.id = 'bvFolList'; c.appendChild(list); var seq = 0, tm;
    var load = function (off) {
      var my = seq; SRV.shopFollowers(p.id, find.value.trim(), off).then(function (rows) {
        if (my !== seq || socS.hidden) { return; } var more = list.querySelector('.ppl-more'); if (more) { more.remove(); }
        if (!rows.length && !off) { list.appendChild(el('p', 'bz-rnone', find.value.trim() ? 'Никого не нашлось.' : 'Подписчиков пока нет. Нажмите «Поделиться» и отправьте ссылку на страницу клиентам — с этого всё начинается.')); return; }
        rows.forEach(function (r) { var b = el('button', 'bz-frow'); b.type = 'button'; b.appendChild(ava(r)); var nm = el('span', 'bz-revn'); nm.appendChild(el('b', '', r.name)); nm.appendChild(el('span', '', [r.handle ? '@' + r.handle : '', r.city, 'с ' + day(r.since)].filter(Boolean).join(' · '))); b.appendChild(nm); b.appendChild(el('em', '', '›'));
          b.addEventListener('click', function () { if (window.APP_ME && window.APP_ME.show) { socS.hidden = true; window.APP_ME.show({ id: r.id, name: r.name, handle: r.handle, city: r.city, photo: r.photo, about: '', tags: [] }); } }); list.appendChild(b); });
        if (rows.length >= 30) { var m = el('button', 'ppl-more', 'Показать ещё'); m.type = 'button'; m.addEventListener('click', function () { m.disabled = true; load(list.querySelectorAll('.bz-frow').length); }); list.appendChild(m); }
      }, function (e) { if (my === seq) { list.appendChild(el('p', 'bz-rnone', e && e.noFn ? 'Чтобы список заработал, выполните в базе файл «67 — подписчики и рейтинг».' : 'Не получилось загрузить. Проверьте связь.')); } });
    };
    find.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { seq += 1; list.textContent = ''; load(0); }, 300); });
    load(0);
  }
  $('bvRateBtn').addEventListener('click', openReviews);
  $('bvFolBtn').addEventListener('click', openFollowers);
  function zoom() {
    var m = gal[galAt], st = $('bvStage'); if (!m) { $('bvZoom').hidden = true; return; } st.textContent = '';
    $('bvZoomDel').hidden = !has(viewing, 'posts');
    $('bvZoomN').textContent = (galAt + 1) + ' из ' + gal.length; $('bvPrev').hidden = galAt === 0; $('bvNext').hidden = galAt >= gal.length - 1;
    var n; if (m.kind === 'video') { n = el('video'); n.controls = true; n.playsInline = true; n.setAttribute('playsinline', ''); n.autoplay = true; n.preload = 'auto'; if (m.thumb) { n.poster = SRV.shopMediaUrl(m.thumb); } } else { n = el('img'); n.alt = ''; }
    n.src = SRV.shopMediaUrl(m.path); st.appendChild(n);
    if (m.kind === 'video' && /-lg\.[a-z0-9]+$/i.test(m.path) && window.APP_LOGO && viewing && viewing.id) { window.APP_LOGO.overlay(st, viewing.id); }
  }
  $('bvZoomX').addEventListener('click', function () { $('bvZoom').hidden = true; $('bvStage').textContent = ''; });
  $('bvPrev').addEventListener('click', function () { if (galAt > 0) { galAt -= 1; zoom(); } });
  $('bvNext').addEventListener('click', function () { if (galAt < gal.length - 1) { galAt += 1; zoom(); } });
  function openView(p, fresh) {
    viewing = p; var own = can(p), top = boss(p), pic = $('bvPic');
    pic.textContent = ''; if (p.photo) { var im = el('img'); im.src = p.photo; im.alt = ''; pic.appendChild(im); } else { pic.textContent = (p.name || 'Д').charAt(0).toUpperCase(); }
    $('bvName').textContent = p.name; if (window.APP_LOGO) { window.APP_LOGO.hero(p, boss(p)); } if (window.APP_RATING) { window.APP_RATING.place($('bvName').parentNode, 'bv', 'shop', p && p.id && !fresh ? p.id : '', $('bvName')); } $('bvKind').textContent = NAME[p.kind] || 'Своё дело';
    $('bvWhere').textContent = [[p.country, p.city].filter(Boolean).join(', '), p.area, MODE[p.mode]].filter(Boolean).join(' · ');
    var ad = [p.street, p.mark].filter(Boolean).join(' · '), far = window.APP_GEO && typeof p.lat === 'number' ? window.APP_GEO.far(p) : '';
    $('bvAddr').textContent = [ad, far].filter(Boolean).join(' · '); $('bvAddr').hidden = !ad && !far;
    $('bvAbout').textContent = p.about; $('bvAbout').hidden = !p.about;
    if (window.APP_DELIVERY) { window.APP_DELIVERY.paint(fresh ? null : p, top); }   /* доставка: куда и за сколько */
    if (window.APP_BRING) { window.APP_BRING.paint(fresh ? null : p, top); }   /* акция «Приведи друга»: хозяину — настройка, гостю — своя ссылка */
    var hv = window.APP_HOURS ? window.APP_HOURS.chip(p.hours) : null; $('bvHours').textContent = ''; if (hv) { $('bvHours').appendChild(hv); } else if (p.hours) { $('bvHours').textContent = 'Часы работы: ' + p.hours; } $('bvHours').hidden = !p.hours;
    var box = $('bvItems'); box.textContent = '';
    (p.items || []).forEach(function (it, i) { var r = el('div', 'bz-line'); r.style.animationDelay = (i * 0.05) + 's'; r.appendChild(el('span', '', it.t)); if (it.p) { r.appendChild(el('strong', '', price(it))); } box.appendChild(r); });
    /* вкладки и счётчики, как на личной странице */
    vtab = 'items'; vads = null; $('bvStItems').textContent = String((p.items || []).length); $('bvStMedia').textContent = '0'; $('bvStAds').textContent = '0'; $('bvAds').textContent = '';
    albBusy = ''; showMedia(p); showAds(p); showTab(); drawSocial(p);
    if (window.APP_MENU) { window.APP_MENU.mount(p, own, food(p), !!p.id && !fresh && !p.demo); }
    if (window.APP_VENUE) { window.APP_VENUE.view(p, food(p), !!p.id && !p.demo); }
    $('bvOwner').hidden = !top; $('bvSecret').hidden = !top; $('bvPower').hidden = !top; $('bvSet').classList.toggle('staff', own && !top); staffBar(p, own && !top); $('bvManage').hidden = !own; $('bvSetBtn').hidden = !own; $('bvShareC').hidden = !own; $('bvEditP').hidden = !has(p, 'menu'); $('bvEdit').hidden = !has(p, 'menu'); $('bvSet').hidden = true; $('bvSetBtn').classList.remove('news'); drawSetList(p, own);
    /* тот же шар Земли, что на личной странице */
    var gl = $('bvGlobe'); if (window.APP_GLOBE) { if (!window.APP_GLOBE.mount(gl)) { gl.classList.add('flat'); } } else { gl.classList.add('flat'); }
    /* хозяину: что обязательно нужно исправить, чтобы страницу находили */
    var todo = $('bvTodo'); todo.textContent = ''; todo.hidden = true;
    if (top) {
      var need = []; if (catOn() && !cleanPlaces(p.places).length) { need.push('Не выбрано место в каталоге — страницу трудно найти.'); } if (SRV.hasCountry && SRV.hasCountry() && !p.country) { need.push('Не указана страна.'); }
      need.forEach(function (x) { var r = el('button', 'bz-todo-row'); r.type = 'button'; r.appendChild(el('span', '', x)); r.appendChild(el('b', '', 'Исправить')); r.addEventListener('click', function () { if (window.APP_WEBSET && window.APP_WEBSET.biz(p.id)) { return; } start(p); }); todo.appendChild(r); }); todo.hidden = !need.length;
    }
    /* гость: позвонить и написать; хозяин: кто может звонить по странице */
    var CL = window.APP_CALL, real = !!p.id && !fresh && !p.demo;
    $('bvAct').hidden = own || !real || !CL; $('bvCall').hidden = !CL || !CL.able || !CL.able(); $('bizView').classList.toggle('has-side', !$('bvAct').hidden);
    /* гость: подписаться на страницу и поделиться ею */
    $('bvMain').hidden = own || !real; if (!own && real) { drawFollow(p); }
    $('bvCalls').hidden = !top || !real || !CL || !CL.rules; $('bvNumBtn').hidden = !top; $('bvCallsV').textContent = '';
    /* часы звонков: гостю — строка под кнопками и честная подпись на кнопке; хозяину — справа в строке настройки */
    var cb = $('bvCall'), cbt = cb.querySelector('.pf-rl'); cbt.textContent = 'Позвонить'; cb.setAttribute('aria-label', 'Позвонить'); cb.classList.remove('off'); cb._no = null; $('bvCallHours').hidden = true;
    if (real && CL && SRV.callInfo) {
      SRV.callInfo(p.id).then(function (r) {
        if (viewing !== p || !r) { return; }
        if (top) { $('bvCallsV').textContent = r.hours ? CL.hoursText(r.hours) : ''; return; }
        if (r.hours) { $('bvCallHours').textContent = 'Звонки: ' + CL.hoursText(r.hours); $('bvCallHours').hidden = false; }
        if (r.why === 'shop_none') { cb.hidden = true; }
        if (r.why === 'shop_hours') { cb.classList.add('off'); cbt.textContent = 'Звонки с ' + String(r.hours.from).replace(/^0/, ''); cb.setAttribute('aria-label', cbt.textContent); cb._no = r; }
      }).catch(function () { /* базы 51 ещё нет — кнопка работает как раньше */ });
    }
    /* рабочий номер страницы; хозяину страницы без номера — честная подсказка */
    if (window.APP_INBOX) { window.APP_INBOX.button(p, real && has(p, 'chat') && can(p)); }
    $('bvNoNum').hidden = true;
    if (window.APP_NUM && window.APP_NUM.placeShop) { window.APP_NUM.placeShop($('bvWhere').parentNode, real ? p.id : '', $('bvAddr'), function (has) { if (viewing === p && top && has === false) { $('bvNoNum').hidden = false; $('bvSetBtn').classList.add('news'); } }, { shop: { id: p.id, name: p.name, photo: /^https?:/.test(p.photo || '') ? p.photo : '' }, own: top }); }
    if (top) { var w = power(p); $('bvBar').style.width = w.pct + '%'; $('bvPct').textContent = 'Заполнено на ' + w.pct + '%'; $('bvTip').textContent = w.tip; $('bvPower').hidden = w.pct >= 100; steps(p, w); }
    $('bvDel').textContent = 'Удалить страницу'; $('bvDel').removeAttribute('data-sure');
    if (window.APP_ME) { window.APP_ME.hide(); }
    $('biz').hidden = true; $('bizView').hidden = false; $('bizViewBody').scrollTop = 0; $('bvSpace').style.setProperty('--sy', '0px'); $('bvAct').classList.remove('dim');
    if (fresh) { toast('Страница создана. Заполните её до конца, чтобы вас выбирали чаще.'); }
  }
  $('bizViewClose').addEventListener('click', function () { $('bizView').hidden = true; $('bvSet').hidden = true; if (socS) { socS.hidden = true; } $('bvZoom').hidden = true; globeBack(); if (window.APP_MENU) { window.APP_MENU.hide(); } if (window.APP_DINE) { window.APP_DINE.hide(); } if (window.APP_ROOMS && window.APP_ROOMS.claim && window.APP_ROOMS.claim()) { return; } if (window.APP_COMM && window.APP_COMM.claim()) { return; } if (window.APP_FEED && window.APP_FEED.claim()) { return; } if (window.APP_ME) { window.APP_ME.open(); } });
  ['bvEdit', 'bvEditP', 'bvPower'].forEach(function (id) { $(id).addEventListener('click', function () { if (viewing) { if (window.APP_WEBSET && window.APP_WEBSET.biz(viewing.id)) { return; } start(viewing); } }); });
  /* сотруднику — честная строка: чья это страница и что он на ней делает */
  function staffBar(p, on) {
    var b = document.getElementById('bvStaffBar'); if (!on) { if (b) { b.hidden = true; } return; }
    if (!b) { b = el('p', 'bz-staffbar'); b.id = 'bvStaffBar'; $('bvManage').parentNode.insertBefore(b, $('bvManage')); }
    var W = { orders: 'заказы', chat: 'переписка', posts: 'публикации', menu: 'меню и цены', setup: 'настройки приёма', coupons: 'купоны' }, mine = Object.keys(W).filter(function (k) { return has(p, k); }).map(function (k) { return W[k]; });
    b.textContent = 'Вы сотрудник этой страницы. Ваши права: ' + mine.join(', ') + '.'; b.hidden = false;
  }
  /* шестерёнка хозяина: всё, что настраивают один раз, — в одном месте; работа с заказами — на «Пульте» */
  function drawSetList(p, own) {
    var box = $('bvSetList'); box.textContent = ''; box.hidden = true; if (!own || !p || !p.id) { return; } var top = boss(p);
    var row = function (id, ic, title, sub, fn) { var b = el('button', 'bz-setrow'); b.type = 'button'; b.id = id; b.appendChild(el('i', '', ic)); var s = el('span'); s.appendChild(el('b', '', title)); s.appendChild(el('small', '', sub)); b.appendChild(s); b.appendChild(el('em', '', '›')); b.addEventListener('click', function () { $('bvSet').hidden = true; fn(); }); box.appendChild(b); };
    var D = window.APP_DINE;
    if (D && D.settings && has(p, 'setup')) { row('bvSetDine', '⚙️', 'Приём заказов', 'Что принимаете, расписание, зоны зала', function () { D.settings(p); }); }
    if (D && D.link) { row('bvSetLink', '🔗', 'Ссылка и QR для Instagram', 'Клиенты приходят к вам без звонка', function () { D.link(p); }); }
    if (top && window.APP_STAFF) { row('bvSetStaff', '👥', 'Сотрудники', 'Кто ещё принимает заказы и ведёт страницу', function () { window.APP_STAFF.open(p); }); }
    if (top && window.APP_LOGO) { row('bvSetLogo', '🏷️', 'Логотип', 'Знак рядом с названием и на ваших фото', function () { window.APP_LOGO.open(p, true); }); }
    if (!top && SRV.shopStaffMute && has(p, 'orders')) { row('bvSetMute', p.mute ? '🔕' : '🔔', 'Уведомления этой страницы', p.mute ? 'Выключены: о новых заказах не сообщаем' : 'Включены: новые заказы приходят вам', function () {
      $('bvSet').hidden = false; SRV.shopStaffMute(p.id, !p.mute).then(function (v) { p.mute = !!v; drawSetList(p, true); toast(p.mute ? 'Уведомления страницы «' + p.name + '» выключены.' : 'Уведомления страницы «' + p.name + '» включены.'); }, function () { toast('Не получилось. Проверьте связь.'); });
    }); }
    if (!top && SRV.shopStaffDel && SRV.myId) { row('bvSetLeave', '🚪', 'Перестать быть сотрудником', 'Страница пропадёт из ваших, доступ закроется', function () {
      var b = document.getElementById('bvSetLeave'); $('bvSet').hidden = false; if (b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.querySelector('b').textContent = 'Точно уйти? Нажмите ещё раз'; return; }
      quit(p).then(null, function () { toast('Не получилось. Проверьте связь.'); });
    }); }
    box.hidden = !box.children.length;
  }
  function quit(p) { return SRV.myId().then(function (me) { return SRV.shopStaffDel(p.id, me); }).then(function () { staff = staff.filter(function (x) { return x.id !== p.id; }); $('bvSet').hidden = true; $('bizView').hidden = true; if (window.APP_ME) { window.APP_ME.open(); } toast('Вы больше не сотрудник страницы «' + p.name + '».'); }); }
  $('bvSetBtn').addEventListener('click', function () { $('bvSet').hidden = false; });
  $('bvSetX').addEventListener('click', function () { $('bvSet').hidden = true; });
  $('bvSet').addEventListener('click', function (e) { if (e.target === this || (e.target.closest && e.target.closest('#bvGetNum, #bvMyNums'))) { this.hidden = true; } });
  $('bvShareC').addEventListener('click', function () { $('bvShare').click(); });
  $('bvNumBtn').addEventListener('click', function () { var m = document.getElementById('bvMyNums'); if (m) { m.click(); } });
  /* шар Земли один на всё приложение: закрыли страницу дела — возвращаем его личной странице */
  function globeBack() { var g = document.getElementById('pfGlobe'); if (g && window.APP_GLOBE && $('bvGlobe').querySelector('canvas')) { window.APP_GLOBE.mount(g); } }
  var shopOf = function (p) { return { id: p.id, name: p.name, photo: /^https?:/.test(p.photo || '') ? p.photo : '' }; };
  $('bvCall').addEventListener('click', function () { if (!viewing || !window.APP_CALL) { return; } var no = $('bvCall')._no; if (no) { window.APP_CALL.refuse('shop_hours', null, shopOf(viewing), false, no.hours); return; } window.APP_CALL.to({ shop: shopOf(viewing) }, false); });
  Array.prototype.slice.call($('bvTabs').children).concat(Array.prototype.slice.call($('bvStats').querySelectorAll('[data-tab]'))).forEach(function (b) {
    b.addEventListener('click', function () { vtab = b.getAttribute('data-tab'); showTab(); if (b.parentNode.id === 'bvStats') { $('bvTabs').scrollIntoView({ block: 'start', behavior: 'smooth' }); } });
  });
  $('bvFollow').addEventListener('click', function () {
    var b = this, p = viewing, on = !b._on; if (!p || !p.id || b.disabled) { return; } b.disabled = true;
    SRV.follow('shop', p.id, on).then(function () { b.disabled = false; if (soc && viewing === p && !soc.old) { soc.followers = Math.max(0, (Number(soc.followers) || 0) + (on ? 1 : -1)); paintSocial(); } vfollow = (vfollow || []).filter(function (x) { return x !== p.id; }); if (on) { vfollow.push(p.id); } if (viewing === p) { b._on = on; b.textContent = on ? 'Вы подписаны' : 'Подписаться'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } toast(on ? 'Вы подписаны: новости страницы «' + p.name + '» будут в ленте.' : 'Подписка снята.'); },
      function () { b.disabled = false; toast('Не получилось. Проверьте связь.'); });
  });
  $('bvShare').addEventListener('click', function () {
    var p = viewing; if (!p) { return; }
    var send = function (num) {
      var url = window.location.origin + window.location.pathname + (num ? '?n=' + num : ''), text = 'Страница «' + p.name + '» в приложении DaiFu' + (num && window.APP_NUM ? '. Номер: ' + window.APP_NUM.fmt(num) : '');
      if (navigator.share) { navigator.share({ title: p.name, text: text, url: url }).catch(function () { /* закрыли окно */ }); }
      else if (navigator.clipboard) { navigator.clipboard.writeText(text + ' ' + url).then(function () { toast('Ссылка скопирована.'); }, function () { toast('Не получилось скопировать.'); }); }
    };
    if (window.APP_NUM && window.APP_NUM.get && p.id) { window.APP_NUM.get('shop', p.id).then(function (v) { send(v ? v[0] : ''); }, function () { send(''); }); } else { send(''); }
  });
  /* Земля уходит вверх медленнее страницы; стеклянные кнопки бледнеют, пока палец ведёт экран */
  var dimT = 0;
  $('bizViewBody').addEventListener('scroll', function () {
    $('bvSpace').style.setProperty('--sy', Math.round(this.scrollTop * 0.55) + 'px');
    var r = $('bvAct'); r.classList.add('dim'); window.clearTimeout(dimT); dimT = window.setTimeout(function () { r.classList.remove('dim'); }, 350);
  }, { passive: true });
  $('bvWrite').addEventListener('click', function () { if (viewing && window.APP_CALL) { window.APP_CALL.write(null, shopOf(viewing)); } });
  $('bvGetNum').addEventListener('click', function () { var p = viewing; if (p && window.APP_NUMSHOP && window.APP_NUMSHOP.forShop) { window.APP_NUMSHOP.forShop({ id: p.id, name: p.name }, function () { if (viewing === p && window.APP_BIZ && window.APP_BIZ.view) { window.APP_BIZ.view(p); } }); } });
  $('bvMyNums').addEventListener('click', function () { if (window.APP_NUM && window.APP_NUM.mine) { window.APP_NUM.mine(); } });
  $('bvCalls').addEventListener('click', function () { if (window.APP_CALL) { window.APP_CALL.rules(); } });
  function removePage(p) { return SRV.removeShop(p.id).then(function () { pages = pages.filter(function (x) { return x.id !== p.id; }); keep(); $('bizView').hidden = true; if (window.APP_ME) { window.APP_ME.open(); } toast('Страница удалена.'); }); }
  /* удаление в два касания: первое спрашивает, второе удаляет */
  $('bvDel').addEventListener('click', function () {
    var b = this, p = viewing; if (!p) { return; }
    if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = 'Удалить навсегда?'; window.setTimeout(function () { b.removeAttribute('data-sure'); b.textContent = 'Удалить'; }, 4000); return; }
    b.disabled = true;
    removePage(p).then(function () { b.disabled = false; })
      .catch(function () { b.disabled = false; toast('Не получилось удалить: нет связи.'); });
  });

  /* Моё место и расстояния. Место спрашиваем только по касанию человека и только у GPS телефона. */
  var here = null;
  function km(a, b) { var R = 6371, r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * R; }
  window.APP_GEO = {
    here: function () { return here; },
    ask: function () { return new Promise(function (ok, no) { if (!navigator.geolocation) { no(new Error('нет')); return; } navigator.geolocation.getCurrentPosition(function (p) { here = { lat: p.coords.latitude, lng: p.coords.longitude }; ok(here); }, no, { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 }); }); },
    km: function (p) { return here && typeof p.lat === 'number' ? km(here, p) : null; },
    far: function (p) { var d = this.km(p); if (d === null) { return ''; } return d < 1 ? Math.max(50, Math.round(d * 20) * 50) + ' м от вас' : (d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)) + ' км от вас'; }
  };
  /* свои дела нужны и ленте (акции, погашение купонов), поэтому подгружаем их вскоре после запуска */
  window.setTimeout(function () { if (!loaded) { refresh(); } }, 1200);
  window.APP_BIZ = { inline: inline, inlineOff: inlineOff, dirty: dirty, save: function () { $('bizNext').click(); }, food: food, power: power, top: boss, remove: removePage, quit: quit,
    mute: function (p) { return SRV.shopStaffMute(p.id, !p.mute).then(function (v) { p.mute = !!v; return p.mute; }); },
    /* страница дела не открыта, а настройки нужны: меню и приём заказов узнают, с какой страницей работают */
    prep: function (p) { if (window.APP_MENU) { window.APP_MENU.mount(p, true, food(p), !!p.id && !p.demo); } },
    unprep: function () { if (window.APP_MENU) { window.APP_MENU.hide(); } if (window.APP_DINE) { window.APP_DINE.hide(); } },
    price: price, viewing: function () { return $('bizView').hidden ? null : viewing; }, mine: function (p) { return can(p); }, progress: function () { if (draft) { progress(); } }, tab: function (name) { if (name) { vtab = name; } else if (vtab === 'menu' && !(window.APP_MENU && window.APP_MENU.count())) { vtab = 'items'; } showTab(); }, catBack: function () { if (!$('bvSet').hidden) { $('bvSet').hidden = true; return true; } if (!cat || cat.hidden) { return false; } catBack(); return true; }, hide: function () { $('bizView').hidden = true; $('bvSet').hidden = true; globeBack(); if (window.APP_MENU) { window.APP_MENU.hide(); } if (window.APP_DINE) { window.APP_DINE.hide(); } }, view: function (p) { openView(p); }, start: function () { if (window.APP_ME) { window.APP_ME.hide(); } start(null); }, strip: strip, refresh: refresh, logoChanged: function (p) { if (viewing === p) { drawAlbum(p); } }, pages: function () { return pages.slice(); }, work: function (any) { return pages.concat(staff.filter(function (p) { return has(p, any ? 'coupons' : 'posts'); })); }, has: has, team: function () { return staff.slice(); }, openWork: openWork, reload: function () { return refresh(); }, staffOf: function (p) { return p && staff.indexOf(p) >= 0 ? p.staff : 0; }, kinds: function () { return GROUPS; }, kindName: function (id) { return NAME[id] || ''; } };
}());
