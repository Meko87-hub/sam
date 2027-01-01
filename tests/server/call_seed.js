/* Контакты и журнал звонков для проверки веб-версии */
(function () {
  var d = JSON.parse(localStorage.getItem('fake.db')), me = (JSON.parse(localStorage.getItem('sam.session') || 'null') || {}).id, M = 60000, at = function (m) { return new Date(Date.now() - m * M).toISOString(); }, n = 0;
  d.friends = []; d.follows = []; [['p2'], ['p3'], ['p4']].forEach(function (x) { d.friends.push({ who: me, whom: x[0], ok: true, created_at: at(9000) }); }); d.follows.push({ who: me, person: 'p5', created_at: at(9000) }, { who: me, shop: 'shA', created_at: at(9000) });
  d.people.forEach(function (p, i) { if (!p.num) { p.num = '1000041' + (20000 + i * 137); p.numk = 'plain'; } });
  d.chats = d.chats || []; d.messages = d.messages || [];
  function chat(o) { var c = d.chats.filter(function (x) { return (x.a === me && x.b === o) || (x.b === me && x.a === o); })[0]; if (!c) { c = { id: 'cl-' + o, a: me, b: o, last_at: at(1), last_text: 'Звонок', last_sender: me }; d.chats.push(c); } return c.id; }
  function call(o, out, missed, dur, min, video) { n += 1; d.messages.push({ id: 9000 + n, chat_id: chat(o), sender: out ? me : o, text: 'Звонок', kind: 'call', created_at: at(min), meta: { missed: !!missed, dur: dur, video: !!video } }); }
  call('p5', true, false, 184, 60 * 30); call('p2', false, false, 312, 60 * 26, true); call('p3', true, true, 0, 60 * 5); call('p2', true, false, 65, 60 * 3); call('p4', false, true, 0, 42); call('p4', false, true, 0, 12);
  localStorage.setItem('fake.db', JSON.stringify(d)); return [me, d.chats.length];
}())
