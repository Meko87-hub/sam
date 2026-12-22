/* Открытки в чате. Рисунки собственные (SVG), тексты — под то, кем человек приходится отправителю.
   Открытка уходит обычным сообщением: первая строка — название, затем текст, в конце служебная метка ‹card:повод.рисунок›.
   По метке чат рисует её красиво; старые версии приложения покажут просто текст поздравления. */
(function () {
  'use strict';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text !== undefined) { e.textContent = text; } return e; }
  var uid = 0;

  /* ---------- кому ---------- */
  var ROLES = [
    { id: 'any', name: 'Просто поздравить' },
    { id: 'mom', name: 'Мама' }, { id: 'dad', name: 'Папа' },
    { id: 'wife', name: 'Жена' }, { id: 'husband', name: 'Муж' },
    { id: 'girl', name: 'Любимая' }, { id: 'boy', name: 'Любимый' },
    { id: 'daughter', name: 'Дочь' }, { id: 'son', name: 'Сын' },
    { id: 'sister', name: 'Сестра' }, { id: 'brother', name: 'Брат' },
    { id: 'grandma', name: 'Бабушка' }, { id: 'grandpa', name: 'Дедушка' },
    { id: 'friendf', name: 'Подруга' }, { id: 'friendm', name: 'Друг' },
    { id: 'boss', name: 'Руководитель' }, { id: 'coll', name: 'Коллега' }
  ];

  /* ---------- тексты: {n} — имя получателя ---------- */
  var TEXTS = {
    bday: {
      any: ['{n}, с днём рождения! Желаю крепкого здоровья, радости и исполнения всего задуманного. Пусть этот год принесёт много добрых событий.',
        'С днём рождения, {n}! Пусть каждый день приносит хорошие новости, рядом будут близкие люди, а удача не отходит ни на шаг.'],
      mom: ['Мамочка, с днём рождения! Спасибо тебе за тепло, терпение и за то, что ты всегда рядом. Пусть здоровье будет крепким, а каждый день приносит радость. Я тебя очень люблю.',
        'Родная моя мама, с днём рождения! Пусть в доме всегда будет уютно, на душе спокойно, а поводов для улыбки будет больше, чем дней в году. Спасибо, что ты у меня есть.'],
      dad: ['Папа, с днём рождения! Ты мой пример силы, честности и доброты. Крепкого тебе здоровья, долгих лет и чтобы всё задуманное получалось. Горжусь, что ты мой отец.',
        'Дорогой папа, с днём рождения! Спасибо за поддержку и мудрые советы, которые всегда вовремя. Пусть силы не убывают, а дом будет полон радости и близких людей.'],
      wife: ['Любимая, с днём рождения! С тобой в нашем доме светло и тепло. Спасибо за твою заботу, улыбку и терпение. Пусть сбывается всё, о чём ты мечтаешь, а я буду рядом и помогу.',
        'Моя дорогая жена, с днём рождения! Ты моё счастье и моя опора. Желаю тебе здоровья, радости и побольше дней, когда можно просто отдыхать и улыбаться. Люблю тебя.'],
      husband: ['Любимый, с днём рождения! За тобой я как за каменной стеной. Спасибо за заботу, силу и надёжность. Пусть здоровье не подводит, дела идут в гору, а дома тебя всегда ждут с любовью.',
        'Мой дорогой муж, с днём рождения! Ты моя опора и моя радость. Желаю тебе сил, удачи во всём и побольше времени на то, что ты любишь. Я рядом и очень тебя люблю.'],
      girl: ['{n}, с днём рождения, любимая! С тобой каждый день становится особенным. Пусть твои глаза всегда светятся от счастья, а мечты сбываются одна за другой. Я очень тебя люблю.',
        'Любимая, с днём рождения! Ты самое красивое, что случилось в моей жизни. Желаю тебе радости, лёгкости и исполнения самых смелых желаний. Я всегда рядом.'],
      boy: ['{n}, с днём рождения, любимый! С тобой мне спокойно и радостно. Пусть у тебя получается всё, за что ты берёшься, а удача всегда будет на твоей стороне. Я очень тебя люблю.',
        'Любимый, с днём рождения! Ты мой самый близкий человек. Желаю тебе сил, уверенности и исполнения всех планов. А я буду рядом и буду в тебя верить.'],
      daughter: ['Доченька, с днём рождения! Ты наша радость и гордость. Пусть твой путь будет светлым, рядом будут добрые люди, а все мечты сбываются. Мы тебя очень любим.',
        'Родная наша дочка, с днём рождения! Будь счастливой, смелой и уверенной в себе. Пусть в твоей жизни будет много любви, улыбок и добрых событий. Мы всегда рядом.'],
      son: ['Сынок, с днём рождения! Мы гордимся тобой и верим в тебя. Будь здоровым, сильным и добрым. Пусть всё задуманное получается, а рядом будут верные друзья.',
        'Дорогой сын, с днём рождения! Пусть твоя дорога будет ровной, цели большими, а сил хватает на всё. Помни: дома тебя всегда любят и ждут.'],
      sister: ['Сестрёнка, с днём рождения! Ты мой самый родной человек с самого детства. Пусть в твоей жизни будет много радости, любви и добрых перемен. Я всегда за тебя.',
        'Дорогая сестра, с днём рождения! Спасибо за поддержку и за то, что с тобой можно и посмеяться, и поговорить по душам. Будь счастлива и здорова.'],
      brother: ['Брат, с днём рождения! На тебя всегда можно положиться, и я этим горжусь. Крепкого здоровья, удачи в делах и исполнения всех планов. Я всегда рядом.',
        'Дорогой брат, с днём рождения! Пусть сил хватает на всё, дела идут в гору, а в доме будет мир и достаток. Спасибо, что ты у меня есть.'],
      grandma: ['Бабушка, с днём рождения! Спасибо за твою доброту, заботу и самые тёплые воспоминания детства. Крепкого тебе здоровья и долгих лет. Мы тебя очень любим.',
        'Родная бабушка, с днём рождения! Пусть здоровье не подводит, а дети и внуки радуют каждый день. Твой дом всегда самый уютный на свете.'],
      grandpa: ['Дедушка, с днём рождения! Спасибо за мудрость, доброе слово и пример, на который хочется равняться. Крепкого здоровья и долгих лет. Мы тобой гордимся.',
        'Дорогой дедушка, с днём рождения! Пусть силы не убывают, настроение будет бодрым, а рядом всегда будут дети и внуки. Мы тебя очень любим.'],
      friendf: ['{n}, с днём рождения, подруга! Спасибо, что с тобой можно делить и радость, и трудные дни. Пусть сбывается всё задуманное, а счастья будет через край.',
        'Дорогая подруга, с днём рождения! Оставайся такой же светлой и настоящей. Желаю тебе любви, здоровья и побольше поводов для радости. Обнимаю!'],
      friendm: ['{n}, с днём рождения, друг! Спасибо, что на тебя всегда можно положиться. Желаю здоровья, удачи в делах и исполнения всех планов. Обнимаю!',
        'Дружище, с днём рождения! Пусть всё задуманное получается, рядом будут надёжные люди, а поводов для радости становится только больше.'],
      boss: ['{n}, поздравляю Вас с днём рождения! Спасибо за Ваш опыт, поддержку и справедливое отношение. Желаю Вам крепкого здоровья, успехов во всех начинаниях и благополучия Вашей семье.',
        '{n}, с днём рождения! Работать под Вашим руководством — большая удача. Пусть все планы осуществляются, а силы и энергия не убывают. Здоровья Вам и Вашим близким.'],
      coll: ['{n}, поздравляю Вас с днём рождения! С Вами приятно и надёжно работать. Желаю здоровья, успехов в делах и побольше радостных событий.',
        '{n}, с днём рождения! Пусть работа приносит удовольствие, а дома Вас ждут тепло и уют. Здоровья Вам и исполнения задуманного.']
    },
    ny: {
      any: ['{n}, с Новым годом! Желаю здоровья, радости и исполнения всего задуманного. Пусть новый год будет добрым.',
        'С Новым годом, {n}! Пусть год принесёт хорошие новости, удачу в делах и тепло близких людей.'],
      mom: ['Мамочка, с Новым годом! Пусть новый год принесёт тебе здоровье, покой и много радостных дней. Спасибо за твоё тепло. Очень тебя люблю.',
        'Родная мама, с Новым годом! Пусть в доме будет светло и уютно, а все тревоги останутся в старом году. Я всегда рядом.'],
      dad: ['Папа, с Новым годом! Желаю тебе крепкого здоровья, сил и удачи во всех делах. Пусть новый год будет добрым и спокойным.',
        'Дорогой папа, с Новым годом! Пусть всё задуманное получится, а дома всегда будут мир и достаток. Спасибо тебе за всё.'],
      wife: ['Любимая, с Новым годом! Спасибо за этот год рядом с тобой. Пусть в новом у нас будет ещё больше радости, тепла и общих планов. Люблю тебя.',
        'Моя дорогая, с Новым годом! Пусть исполнится то, что ты загадаешь под бой курантов. А я сделаю всё, чтобы так и было.'],
      husband: ['Любимый, с Новым годом! Спасибо за заботу и надёжность в этом году. Пусть новый принесёт тебе силы, удачу и исполнение планов. Люблю тебя.',
        'Мой дорогой, с Новым годом! Пусть у нас будет ещё больше счастливых дней вместе, а всё задуманное получится.'],
      girl: ['{n}, с Новым годом, любимая! Пусть новый год будет таким же красивым, как ты. Хочу встретить с тобой ещё много праздников.',
        'Любимая, с Новым годом! Загадай самое заветное желание, а я помогу ему сбыться.'],
      boy: ['{n}, с Новым годом, любимый! Пусть новый год принесёт тебе удачу и исполнение планов. А я буду рядом.',
        'Любимый, с Новым годом! Спасибо за этот год. Пусть в новом у нас будет ещё больше счастливых дней.'],
      daughter: ['Доченька, с Новым годом! Пусть новый год принесёт тебе радость, новые успехи и исполнение желаний. Мы тебя очень любим.',
        'Родная наша, с Новым годом! Пусть сбудется всё, о чём ты мечтаешь. Мы всегда рядом и верим в тебя.'],
      son: ['Сынок, с Новым годом! Желаем тебе здоровья, новых побед и верных друзей. Мы гордимся тобой.',
        'Дорогой сын, с Новым годом! Пусть новый год откроет новые возможности, а сил хватит на всё задуманное.'],
      sister: ['Сестрёнка, с Новым годом! Пусть новый год принесёт тебе радость, любовь и добрые перемены. Обнимаю!',
        'Дорогая сестра, с Новым годом! Пусть сбудется всё, что ты загадала. Я всегда за тебя.'],
      brother: ['Брат, с Новым годом! Здоровья, удачи в делах и исполнения всех планов. Пусть этот год будет твоим.',
        'Дорогой брат, с Новым годом! Пусть в доме будут мир и достаток, а дела идут в гору.'],
      grandma: ['Бабушка, с Новым годом! Крепкого тебе здоровья, тепла и уюта. Пусть новый год будет добрым. Мы тебя очень любим.',
        'Родная бабушка, с Новым годом! Пусть внуки радуют, а здоровье не подводит. Обнимаем тебя крепко.'],
      grandpa: ['Дедушка, с Новым годом! Желаем крепкого здоровья, бодрости и хорошего настроения. Мы тебя очень любим.',
        'Дорогой дедушка, с Новым годом! Пусть новый год будет спокойным и радостным, а рядом всегда будут близкие.'],
      friendf: ['{n}, с Новым годом, подруга! Пусть новый год будет щедрым на радость, любовь и приятные сюрпризы. Обнимаю!',
        'Дорогая подруга, с Новым годом! Пусть сбудется всё загаданное, а мы с тобой будем видеться чаще.'],
      friendm: ['{n}, с Новым годом, друг! Здоровья, удачи и исполнения всех планов. Пусть год будет отличным.',
        'Дружище, с Новым годом! Пусть всё, что не получилось в старом году, легко получится в новом.'],
      boss: ['{n}, поздравляю Вас с Новым годом! Желаю крепкого здоровья, новых успехов и благополучия Вашей семье. Спасибо за Вашу поддержку в уходящем году.',
        '{n}, с Новым годом! Пусть новый год принесёт интересные проекты, надёжных партнёров и исполнение всех планов. Здоровья Вам и Вашим близким.'],
      coll: ['{n}, с Новым годом! Спасибо за совместную работу в этом году. Желаю Вам здоровья, успехов и побольше радостных событий.',
        '{n}, поздравляю Вас с Новым годом! Пусть работа спорится, а дома будут тепло и уют.']
    }
  };

  /* ---------- рисунки ---------- */
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function svg(inner, id) { return '<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + inner.replace(/#G/g, '#g' + id).replace(/id="G/g, 'id="g' + id) + '</svg>'; }
  function stars(r, n, color) { var o = '', i; for (i = 0; i < n; i += 1) { o += '<circle cx="' + (r() * 400).toFixed(0) + '" cy="' + (r() * 300).toFixed(0) + '" r="' + (0.6 + r() * 1.6).toFixed(1) + '" fill="' + color + '" opacity="' + (0.35 + r() * 0.6).toFixed(2) + '"/>'; } return o; }
  function confetti(r, n) { var c = ['#FBBF24', '#F472B6', '#38BDF8', '#A78BFA', '#34D399', '#FB7185'], o = '', i; for (i = 0; i < n; i += 1) { var x = r() * 400, y = r() * 300, w = 4 + r() * 7; o += '<rect x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + (w * 0.45).toFixed(1) + '" rx="1" fill="' + c[Math.floor(r() * c.length)] + '" opacity="' + (0.55 + r() * 0.45).toFixed(2) + '" transform="rotate(' + (r() * 180).toFixed(0) + ' ' + x.toFixed(0) + ' ' + y.toFixed(0) + ')"/>'; } return o; }
  function burst(cx, cy, rad, color, r) { var o = '', i, n = 18; for (i = 0; i < n; i += 1) { var a = (i / n) * Math.PI * 2, l = rad * (0.75 + r() * 0.3); o += '<line x1="' + (cx + Math.cos(a) * rad * 0.18).toFixed(1) + '" y1="' + (cy + Math.sin(a) * rad * 0.18).toFixed(1) + '" x2="' + (cx + Math.cos(a) * l).toFixed(1) + '" y2="' + (cy + Math.sin(a) * l).toFixed(1) + '" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round" opacity="0.9"/><circle cx="' + (cx + Math.cos(a) * l).toFixed(1) + '" cy="' + (cy + Math.sin(a) * l).toFixed(1) + '" r="2.4" fill="' + color + '"/>'; } return o; }
  function balloon(x, y, c1, c2, k) { return '<path d="M' + x + ' ' + (y + 46) + ' q' + (6 * k) + ' 40 ' + (-4 * k) + ' 90" stroke="rgba(255,255,255,0.55)" stroke-width="1.4" fill="none"/><ellipse cx="' + x + '" cy="' + y + '" rx="34" ry="44" fill="' + c1 + '"/><ellipse cx="' + (x - 11) + '" cy="' + (y - 15) + '" rx="9" ry="14" fill="' + c2 + '" opacity="0.55"/><path d="M' + (x - 6) + ' ' + (y + 43) + ' l6 9 l6 -9 z" fill="' + c1 + '"/>'; }
  function flower(x, y, s, c) { var o = '', i; for (i = 0; i < 6; i += 1) { o += '<ellipse cx="' + x + '" cy="' + (y - s) + '" rx="' + (s * 0.55) + '" ry="' + s + '" fill="' + c + '" opacity="0.92" transform="rotate(' + (i * 60) + ' ' + x + ' ' + y + ')"/>'; } return o + '<circle cx="' + x + '" cy="' + y + '" r="' + (s * 0.5) + '" fill="#FDE68A"/>'; }
  function flake(x, y, s) { var o = '', i; for (i = 0; i < 6; i += 1) { o += '<g transform="rotate(' + (i * 60) + ' ' + x + ' ' + y + ')"><line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y - s) + '" stroke="#E0F2FE" stroke-width="1.6" stroke-linecap="round"/><path d="M' + (x - s * 0.22) + ' ' + (y - s * 0.72) + ' L' + x + ' ' + (y - s * 0.52) + ' L' + (x + s * 0.22) + ' ' + (y - s * 0.72) + '" stroke="#E0F2FE" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>'; } return o; }
  var ART = {
    bday: [
      { name: 'Шары', draw: function (id) { var r = rng(11); return svg('<defs><linearGradient id="G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#312E81"/><stop offset="1" stop-color="#0F172A"/></linearGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 40, '#C7D2FE') + confetti(r, 34) + balloon(120, 120, '#F472B6', '#FBCFE8', 1) + balloon(200, 92, '#FBBF24', '#FEF3C7', -1) + balloon(282, 126, '#38BDF8', '#BAE6FD', 1), id); } },
      { name: 'Торт', draw: function (id) { var r = rng(23), c = '', i; for (i = 0; i < 5; i += 1) { var x = 148 + i * 26; c += '<rect x="' + (x - 3) + '" y="112" width="6" height="34" rx="2" fill="#FDE68A"/><ellipse cx="' + x + '" cy="102" rx="6" ry="11" fill="#FB923C"/><ellipse cx="' + x + '" cy="105" rx="3" ry="6" fill="#FEF3C7"/><circle cx="' + x + '" cy="102" r="20" fill="#FBBF24" opacity="0.16"/>'; } return svg('<defs><radialGradient id="G" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#7C2D12"/><stop offset="0.5" stop-color="#3B0764"/><stop offset="1" stop-color="#0B1026"/></radialGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 30, '#FDE68A') + c + '<rect x="118" y="146" width="164" height="50" rx="12" fill="#F9A8D4"/><path d="M118 162 q14 16 27 0 t27 0 t27 0 t27 0 t27 0 t29 0 v-8 h-164z" fill="#FDF2F8"/><rect x="96" y="196" width="208" height="58" rx="14" fill="#C084FC"/><path d="M96 214 q17 18 35 0 t35 0 t35 0 t35 0 t35 0 t33 0 v-10 h-208z" fill="#F5D0FE"/><rect x="76" y="254" width="248" height="10" rx="5" fill="#E2E8F0"/>', id); } },
      { name: 'Цветы', draw: function (id) { var r = rng(37); return svg('<defs><linearGradient id="G" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#831843"/><stop offset="0.6" stop-color="#4C1D95"/><stop offset="1" stop-color="#0F172A"/></linearGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 26, '#FBCFE8') + '<path d="M200 300 C196 250 190 220 164 176 M200 300 C204 246 214 214 244 170 M200 300 C200 240 200 200 202 140" stroke="#34D399" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="172" cy="236" rx="26" ry="9" fill="#10B981" transform="rotate(-32 172 236)"/><ellipse cx="232" cy="232" rx="26" ry="9" fill="#10B981" transform="rotate(30 232 232)"/>' + flower(160, 166, 26, '#F472B6') + flower(248, 160, 26, '#FB7185') + flower(202, 124, 30, '#FBCFE8') + flower(118, 214, 16, '#FDE68A') + flower(292, 210, 16, '#C4B5FD'), id); } },
      { name: 'Салют', soon: true, draw: function (id) { var r = rng(51); return svg('<defs><linearGradient id="G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020617"/><stop offset="1" stop-color="#1E1B4B"/></linearGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 50, '#E0E7FF') + burst(118, 110, 70, '#FBBF24', r) + burst(286, 92, 58, '#F472B6', r) + burst(214, 196, 50, '#38BDF8', r), id); } }
    ],
    ny: [
      { name: 'Ёлка', draw: function (id) { var r = rng(61), l = '', i, c = ['#FBBF24', '#F472B6', '#38BDF8', '#FB7185', '#A78BFA']; for (i = 0; i < 16; i += 1) { var y = 92 + r() * 150, w = (y - 60) * 0.42; l += '<circle cx="' + (200 + (r() - 0.5) * 2 * w).toFixed(0) + '" cy="' + y.toFixed(0) + '" r="4.5" fill="' + c[i % c.length] + '"/>'; } return svg('<defs><linearGradient id="G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B1026"/><stop offset="1" stop-color="#1E3A8A"/></linearGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 46, '#E0F2FE') + '<rect x="190" y="248" width="20" height="26" fill="#78350F"/><path d="M200 56 L250 130 H226 L268 190 H240 L286 250 H114 L160 190 H132 L174 130 H150 Z" fill="#047857"/><path d="M200 56 L226 130 H200 Z M200 130 L240 190 H200 Z M200 190 L260 250 H200 Z" fill="#065F46" opacity="0.6"/>' + l + '<path d="M200 30 l7 16 17 2 -13 12 4 17 -15 -9 -15 9 4 -17 -13 -12 17 -2z" fill="#FDE68A"/><ellipse cx="200" cy="282" rx="170" ry="16" fill="#E0F2FE" opacity="0.85"/>', id); } },
      { name: 'Снежинки', draw: function (id) { var r = rng(73); return svg('<defs><radialGradient id="G" cx="0.5" cy="0.4" r="0.85"><stop offset="0" stop-color="#1D4ED8"/><stop offset="0.6" stop-color="#1E1B4B"/><stop offset="1" stop-color="#020617"/></radialGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 60, '#E0F2FE') + flake(200, 140, 72) + flake(88, 80, 34) + flake(318, 92, 40) + flake(106, 226, 28) + flake(304, 224, 34), id); } },
      { name: 'Шар', draw: function (id) { var r = rng(89); return svg('<defs><linearGradient id="G" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7F1D1D"/><stop offset="0.55" stop-color="#3B0764"/><stop offset="1" stop-color="#0B1026"/></linearGradient><radialGradient id="Gb" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#FDE68A"/><stop offset="0.45" stop-color="#F59E0B"/><stop offset="1" stop-color="#92400E"/></radialGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 44, '#FDE68A') + '<path d="M40 0 q80 60 160 40 t160 -40" stroke="#065F46" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M200 44 v40" stroke="#FDE68A" stroke-width="2"/><rect x="188" y="80" width="24" height="16" rx="4" fill="#FDE68A"/><circle cx="200" cy="170" r="76" fill="url(#Gb)"/><path d="M128 150 q72 30 144 0 M126 184 q74 30 148 0" stroke="#FEF3C7" stroke-width="3" fill="none" opacity="0.8"/><ellipse cx="172" cy="134" rx="18" ry="26" fill="#FFFBEB" opacity="0.35" transform="rotate(-24 172 134)"/>', id); } },
      { name: 'Полночь', soon: true, draw: function (id) { var r = rng(97), t = '', i; for (i = 0; i < 12; i += 1) { var a = i * 30 * Math.PI / 180; t += '<line x1="' + (200 + Math.sin(a) * 78).toFixed(1) + '" y1="' + (150 - Math.cos(a) * 78).toFixed(1) + '" x2="' + (200 + Math.sin(a) * 88).toFixed(1) + '" y2="' + (150 - Math.cos(a) * 88).toFixed(1) + '" stroke="#FDE68A" stroke-width="3" stroke-linecap="round"/>'; } return svg('<defs><linearGradient id="G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020617"/><stop offset="1" stop-color="#312E81"/></linearGradient></defs><rect width="400" height="300" fill="url(#G)"/>' + stars(r, 50, '#E0E7FF') + burst(70, 70, 44, '#F472B6', r) + burst(336, 78, 48, '#38BDF8', r) + '<circle cx="200" cy="150" r="96" fill="#0B1026" stroke="#FBBF24" stroke-width="4"/>' + t + '<line x1="200" y1="150" x2="200" y2="84" stroke="#FDE68A" stroke-width="5" stroke-linecap="round"/><line x1="200" y1="150" x2="200" y2="98" stroke="#F8FAFC" stroke-width="3" stroke-linecap="round" transform="rotate(-8 200 150)"/><circle cx="200" cy="150" r="6" fill="#FBBF24"/>', id); } }
    ]
  };
  var OCC = [
    { id: 'bday', name: 'День рождения', title: 'С днём рождения!', mark: '🎂' },
    { id: 'ny', name: 'Новый год', title: 'С Новым годом!', mark: '🎄' }
  ];
  function occ(id) { return OCC.filter(function (o) { return o.id === id; })[0] || null; }
  function art(o, i) { var list = ART[o] || []; return list[i] || list[0] || null; }

  /* ---------- сообщение ---------- */
  var TAIL = /\n‹card:([a-z0-9]{2,10})\.(\d{1,2})›\s*$/;
  function pack(o, i, text) { var x = occ(o); return x.mark + ' Открытка «' + x.title.replace(/!$/, '') + '»\n\n' + String(text).trim().slice(0, 600) + '\n‹card:' + o + '.' + i + '›'; }
  function parse(text) {
    var m = TAIL.exec(String(text || '')); if (!m) { return null; }
    var x = occ(m[1]), a = x ? art(m[1], +m[2]) : null; if (!x || !a) { return null; }
    var body = String(text).slice(0, m.index).replace(/^[^\n]*\n\n?/, '').trim();
    return { occ: x, art: a, text: body };
  }
  /* открытка для ленты чата и для предпросмотра */
  function node(c) {
    var box = el('div', 'cd'); uid += 1;
    var pic = el('div', 'cd-art'); pic.innerHTML = c.art.draw(uid); box.appendChild(pic);
    box.appendChild(el('strong', 'cd-title', c.occ.title));
    box.appendChild(el('p', 'cd-text', c.text));
    return box;
  }
  function text(o, role, k, name) {
    var list = (TEXTS[o] || {})[role] || (TEXTS[o] || {}).any || [''], t = list[k % list.length], n = String(name || '').trim().split(/\s+/)[0] || '';
    if (n) { return t.replace(/\{n\}/g, n); }
    t = t.replace(/^\{n\}, /, '').replace(/, \{n\}/g, '').replace(/\{n\}/g, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /* ---------- выбор открытки ---------- */
  var page = null, st = null, onSend = null;
  function season() { var d = new Date(), m = d.getMonth() + 1, day = d.getDate(); return (m === 12 && day >= 15) || (m === 1 && day <= 7) ? 'ny' : 'bday'; }
  function build() {
    if (page) { return; }
    page = el('section', 'cdp'); page.id = 'cdPick'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Отправить открытку');
    var head = el('div', 'cdp-head'), back = el('button', 'icon-btn'); back.type = 'button'; back.id = 'cdBack'; back.setAttribute('aria-label', 'Закрыть');
    back.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.5"></path></svg>';
    back.addEventListener('click', close); head.appendChild(back); var ttl = el('div', 'cdp-ttl'); ttl.appendChild(el('strong', '', 'Открытка')); var sub = el('span', '', ''); sub.id = 'cdFor'; ttl.appendChild(sub); head.appendChild(ttl); page.appendChild(head);
    var body = el('div', 'cdp-body');
    body.appendChild(el('h3', 'cdp-h', 'Повод')); var oc = el('div', 'cdp-chips'); oc.id = 'cdOcc'; body.appendChild(oc);
    body.appendChild(el('h3', 'cdp-h', 'Кто этот человек для вас?')); var rl = el('div', 'cdp-chips'); rl.id = 'cdRole'; body.appendChild(rl);
    body.appendChild(el('h3', 'cdp-h', 'Рисунок')); var ar = el('div', 'cdp-arts'); ar.id = 'cdArts'; body.appendChild(ar);
    var prev = el('div', 'cdp-prev'); prev.id = 'cdPrev'; body.appendChild(prev);
    var row = el('div', 'cdp-row'); row.appendChild(el('h3', 'cdp-h', 'Слова'));
    var other = el('button', 'cdp-other', 'Другие слова'); other.type = 'button'; other.id = 'cdOther'; other.addEventListener('click', function () { st.k += 1; st.edited = false; fillText(); draw(); }); row.appendChild(other); body.appendChild(row);
    var ta = document.createElement('textarea'); ta.id = 'cdText'; ta.className = 'cdp-text'; ta.maxLength = 600; ta.rows = 5; ta.setAttribute('aria-label', 'Слова поздравления, их можно изменить');
    ta.addEventListener('input', function () { st.edited = true; st.text = ta.value; drawPrev(); check(); }); body.appendChild(ta);
    body.appendChild(el('small', 'cdp-note', 'Слова можно изменить под себя. Имя подставляется само.'));
    page.appendChild(body);
    var foot = el('div', 'cdp-foot'), go = el('button', 'big-btn', 'Отправить открытку'); go.type = 'button'; go.id = 'cdSend';
    go.addEventListener('click', function () { var t = (st.text || '').trim(); if (!t || !onSend) { return; } var msg = pack(st.occ, st.art, t), f = onSend; close(); f(msg); });
    foot.appendChild(go); page.appendChild(foot);
    document.body.appendChild(page);
  }
  function chip(label, on, fn, cls) { var b = el('button', 'cdp-chip' + (on ? ' on' : '') + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.addEventListener('click', fn); return b; }
  function fillText() { st.text = text(st.occ, st.role, st.k, st.name); document.getElementById('cdText').value = st.text; }
  function check() { document.getElementById('cdSend').disabled = !(st.text || '').trim(); }
  function drawPrev() { var p = document.getElementById('cdPrev'); p.textContent = ''; p.appendChild(node({ occ: occ(st.occ), art: art(st.occ, st.art), text: (st.text || '').trim() })); }
  function draw() {
    var oc = document.getElementById('cdOcc'), rl = document.getElementById('cdRole'), ar = document.getElementById('cdArts');
    oc.textContent = ''; OCC.forEach(function (o) { oc.appendChild(chip(o.mark + ' ' + o.name, o.id === st.occ, function () { if (st.occ === o.id) { return; } st.occ = o.id; st.art = 0; st.k = 0; if (!st.edited) { fillText(); } draw(); })); });
    rl.textContent = ''; ROLES.forEach(function (r) { rl.appendChild(chip(r.name, r.id === st.role, function () { st.role = r.id; st.k = 0; st.edited = false; fillText(); draw(); })); });
    ar.textContent = ''; (ART[st.occ] || []).forEach(function (a, i) {
      var b = el('button', 'cdp-art' + (i === st.art ? ' on' : '') + (a.soon ? ' soon' : '')); b.type = 'button'; b.setAttribute('aria-label', a.name + (a.soon ? ', появится позже' : '')); uid += 1; b.innerHTML = a.draw(uid);
      if (a.soon) { b.appendChild(el('span', 'cdp-soon', 'Скоро')); b.addEventListener('click', function () { if (window.APP_SAM && window.APP_SAM.toast) { window.APP_SAM.toast('Этот рисунок появится позже.'); } }); }
      else { b.addEventListener('click', function () { st.art = i; draw(); }); }
      ar.appendChild(b);
    });
    drawPrev(); check();
  }
  /* person — кому, born — у него сегодня день рождения, send(text) — отправить сообщение в открытый чат */
  function open(person, born, send) {
    build(); onSend = send;
    st = { occ: born ? 'bday' : season(), role: 'any', art: 0, k: 0, name: (person && person.name) || '', edited: false, text: '' };
    document.getElementById('cdFor').textContent = st.name ? 'для ' + st.name : '';
    fillText(); draw(); page.hidden = false; page.querySelector('.cdp-body').scrollTop = 0;
  }
  function close() { if (page) { page.hidden = true; } onSend = null; }
  window.APP_CARDS = { open: open, back: function () { if (!page || page.hidden) { return false; } close(); return true; }, parse: parse, node: node, pack: pack, text: text, roles: ROLES, occasions: OCC, arts: ART };
}());
