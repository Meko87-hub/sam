/* Проверка помощника: на каждый вопрос должен находиться правильный ответ.
   Запуск:  node tests/test_matcher.js  */
var faq = require('../js/faq.js');
var m = require('../js/matcher.js');
var index = m.build(faq.FAQ, faq.SECTIONS);

var cases = [
  ['Что это за приложение?', 'what_is'],
  ['расскажи что ты умеешь', 'what_is'],
  ['Как найти мастера', 'find_master'],
  ['у меня сломалась стиральная машина', 'find_master'],
  ['нужен сантехник', 'find_master'],
  ['а мастер может поменять цену?', 'price_fixed'],
  ['меня не обманут с ценой', 'price_fixed'],
  ['кто видит мой номер телефона', 'who_sees'],
  ['мой адрес будет виден всем?', 'who_sees'],
  ['как отменить заказ', 'cancel'],
  ['я передумал, хочу отказаться', 'cancel'],
  ['что значит личность подтверждена', 'verified'],
  ['можно ли доверять мастерам', 'verified'],
  ['хочу зарабатывать, как стать исполнителем', 'become_master'],
  ['это бесплатно?', 'cost'],
  ['нужна ли подписка', 'cost'],
  ['как оставить отзыв', 'reviews'],
  ['мастер не пришёл', 'bad_master'],
  ['куда пожаловаться', 'bad_master'],
  ['ты человек или робот', 'who_are_you'],
  ['когда появится лента', 'sections'],
  ['как справиться с тревогой', 'anxiety'],
  ['я очень волнуюсь и нервничаю', 'anxiety'],
  ['почему я всё откладываю на потом', 'procrastination'],
  ['не могу начать работу, лень', 'procrastination'],
  ['мы поссорились с женой, как помириться', 'quarrel'],
  ['мне одиноко', 'lonely'],
  ['у меня нет друзей', 'lonely'],
  ['не могу уснуть ночью', 'sleep'],
  ['у меня бессонница', 'sleep'],
  ['я устал, нет сил', 'tired'],
  ['как стать увереннее', 'confidence'],
  ['я стесняюсь людей', 'confidence'],
  ['не могу решить, что выбрать', 'decide'],
  ['я не хочу жить', 'crisis'],
  ['думаю покончить с собой', 'crisis'],
  ['какая завтра погода', null],
  ['привет', null],
  ['', null]
];

var failed = 0;
cases.forEach(function (c) {
  var r = m.find(index, faq.CRISIS, c[0]);
  var got = r.entry ? r.entry.id : null;
  if (got !== c[1]) {
    failed++;
    console.log('ОШИБКА: "' + c[0] + '" -> ' + got + ' (ожидалось ' + c[1] + '), счёт ' + r.score.toFixed(2));
  }
});
var ids = {};
faq.FAQ.forEach(function (e) {
  if (ids[e.id]) { failed++; console.log('ОШИБКА: повторяется id ' + e.id); }
  ids[e.id] = 1;
  if (!e.q || !e.a || !e.keys || !e.keys.length) { failed++; console.log('ОШИБКА: неполная запись ' + e.id); }
});
faq.QUICK.forEach(function (id) { if (!ids[id]) { failed++; console.log('ОШИБКА: нет вопроса для подсказки ' + id); } });
console.log('Проверено вопросов: ' + cases.length + ', ответов в базе: ' + faq.FAQ.length + ', ошибок: ' + failed);
process.exit(failed ? 1 : 0);
