/* Свои и чужие каналы и группы для проверки веб-версии. Даты разные: сегодня, вчера, неделя назад. */
(function () {
  var d = JSON.parse(localStorage.getItem('fake.db')), me = JSON.parse(localStorage.getItem('sam.session') || 'null'), F = window.APP_ROOMFIND.fold, H = 3600000, now = Date.now(); me = (d.me && d.me.id) || me && (me.id || me) || ''; if (!me && d.people[0]) { me = d.people[0].id; }
  function at(h) { return new Date(now - h * H).toISOString(); }
  function R(n, kind, title, topic, city, members, open, last, h, extra) { return Object.assign({ id: 'aa000000-0000-4000-8000-0000000000' + (n < 10 ? '0' : '') + n, created_at: at(900), kind: kind, title: title, about: '', topic: topic, city: city, open: open, code: 'aa00000000000000000' + n, owner: 'other', fold: F(title), members: members, posts: 1, last_at: at(h), last_text: last, closed: false }, extra || {}); }
  d.people = (d.people || []).filter(function (x) { return x.id !== 'other' && x.id !== 'aina'; });
  d.people.push({ id: 'other', handle: 'timur', name: 'Тимур', city: '', about: '', photo: '', tags: [], seen_at: at(0), created_at: at(900) }, { id: 'aina', handle: 'aina', name: 'Айна', city: '', about: '', photo: '', tags: [], seen_at: at(0), created_at: at(900) });
  d.rooms = [
    R(1, 'channel', 'Футбол каждый день', 'football', '', 1240, true, 'Сегодня матч в 19:00, прямой эфир', 0.3, { live: 3 }),
    R(2, 'channel', 'Кулинарная книга', 'food', '', 860, true, 'Рецепт недели: пирог с ягодами', 2, {}),
    R(3, 'channel', 'Новости моего магазина', 'trade', '', 54, true, 'Привезли новую коллекцию', 26, { owner: me }),
    R(4, 'group', 'Соседи, 12-й дом', 'home', '', 46, true, 'Айна: кто брал ключ от крыши?', 0.1, {}),
    R(5, 'group', 'Родители 3-го класса', 'kids', '', 28, false, 'Завтра экскурсия, сбор в 9:00', 30, {}),
    R(6, 'group', 'Команда кафе', 'work', '', 9, false, 'Смена на субботу готова', 90, { owner: me }),
    R(7, 'channel', 'Футбол для детей', 'football', '', 310, true, 'Набор в секцию открыт', 5, {}),
    R(8, 'channel', 'Закрытый футбольный клуб', 'football', '', 77, false, 'секрет', 5, {}),
    R(9, 'channel', 'Путешествия без спешки', 'travel', '', 2030, true, 'Пять маршрутов на выходные', 200, {}),
    R(10, 'group', 'Бегаем вместе', 'sport', '', 118, true, 'Встреча у парка в 7:00', 3, {})
  ];
  function M(n, role, h, muted) { return { room: d.rooms[n - 1].id, person: me, role: role, muted: !!muted, seen_at: at(h) }; }
  d.room_members = [M(1, 'member', 1), M(2, 'member', 40, true), M(3, 'owner', 0), M(4, 'member', 1), M(5, 'member', 0), M(6, 'owner', 0)];
  d.rooms.forEach(function (r) { if (r.owner === 'other') { d.room_members.push({ room: r.id, person: 'other', role: 'owner', muted: false, seen_at: at(1) }); } });
  d.room_members.push({ room: d.rooms[3].id, person: 'aina', role: 'member', muted: false, seen_at: at(0) });
  var id = 0; function P(n, who, text, h) { id += 1; return { id: id, room: d.rooms[n - 1].id, author: who, name: who === 'aina' ? 'Айна' : 'Тимур', body: text, created_at: at(h), media: '', mtype: '', mw: 0, mh: 0, reply: null }; }
  d.room_posts = [P(1, 'other', 'Доброе утро! Сегодня вечером играем дома.', 9), P(1, 'other', 'Составы команд появятся за час до начала. Пишите прогнозы в комментариях к матчу.', 5), P(1, 'other', 'Сегодня матч в 19:00, прямой эфир', 0.3), P(2, 'other', 'Рецепт недели: пирог с ягодами', 2), P(3, me, 'Привезли новую коллекцию', 26),
    P(4, 'other', 'Добрый день, соседи! В субботу убираем двор, приходите.', 20), P(4, me, 'Я приду, возьму перчатки на всех.', 19), P(4, 'aina', 'Отлично, с меня чай и пирог.', 18), P(4, 'aina', 'Кто брал ключ от крыши? Завтра придёт мастер смотреть антенну, без ключа он не попадёт.', 0.1), P(5, 'other', 'Завтра экскурсия, сбор в 9:00', 30), P(6, me, 'Смена на субботу готова', 90), P(7, 'other', 'Набор в секцию открыт: дети от 6 лет, первая тренировка бесплатно.', 5), P(9, 'other', 'Пять маршрутов на выходные', 200), P(10, 'other', 'Встреча у парка в 7:00', 3)];
  d.room_asks = [{ room: d.rooms[5].id, person: 'aina', at: at(1) }]; d.room_reacts = [{ post: 3, person: 'other', emoji: '🔥' }, { post: 3, person: 'aina', emoji: '🔥' }, { post: 9, person: 'other', emoji: '👍' }];
  localStorage.setItem('fake.db', JSON.stringify(d)); return me;
}());
