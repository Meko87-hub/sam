/* Проверка базы ответов: формат карточек и отсутствие конфликтов между ними.
   Запуск:  node tests/test_faq.js
   Если проверка не проходит, карточку добавлять нельзя: ДайФу будет путать ответы. */
var faq = require('../js/faq.js'), m = require('../js/matcher.js');
var index = m.build(faq.FAQ, faq.SECTIONS), bad = 0, phrases = 0;
function err(t) { bad++; console.log('ОШИБКА: ' + t); }
function sentences(t) { return (String(t).match(/[.!?…](\s|$)/g) || []).length || 1; }
var secs = {}; faq.SECTIONS.forEach(function (s) { secs[s.id] = 0; });
var ids = {}, seen = {};
faq.FAQ.forEach(function (e) {
  var name = '[' + e.id + '] ';
  if (!/^[a-z_]+$/.test(e.id || '')) { err(name + 'имя должно быть из латинских букв и подчёркиваний'); }
  if (ids[e.id]) { err(name + 'имя повторяется'); } ids[e.id] = 1;
  if (!(e.sec in secs)) { err(name + 'нет такого раздела: ' + e.sec); } else { secs[e.sec]++; }
  if (!e.q || !e.a) { err(name + 'нет вопроса или ответа'); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.checked || '')) { err(name + 'нет даты проверки (checked)'); }
  if (!e.ask || e.ask.length < 3) { err(name + 'нужно не меньше трёх проверочных формулировок (ask)'); }
  if (!e.keys || e.keys.length < 3) { err(name + 'нужно не меньше трёх ключевых слов (keys)'); }
  var voice = e.say || e.a;
  if (sentences(voice) > 2 && e.sec !== 'life') { err(name + 'ответ для голоса длиннее двух предложений: добавьте короткое поле say'); }
  if (voice.length > 230) { err(name + 'ответ для голоса длиннее 230 знаков'); }
  if (/\d+\s*(манат|руб|тенге|сум|сом|драм|\$|€|%)/i.test(e.a + ' ' + (e.say || ''))) { err(name + 'в тексте есть цена или процент: такие цифры устаревают'); }
  (e.ask || []).forEach(function (a) {
    phrases++;
    var n = m.norm(a);
    if (seen[n] && seen[n] !== e.id) { err(name + 'фраза «' + a + '» уже есть в карточке ' + seen[n]); }
    seen[n] = e.id;
    /* проверяем сами ключевые слова, без подсказки точным совпадением */
    var r = m.find(index, faq.CRISIS, a, null, true), got = r.entry ? r.entry.id : (r.clarify ? 'переспросил бы: ' + r.clarify[0].id + ' / ' + r.clarify[1].id : 'нет ответа');
    /* фразы из одних служебных слов («кто ты») узнаются только точным совпадением */
    if (got !== e.id && m.words(a).length) { err(name + 'фраза «' + a + '» ведёт не туда: ' + got + ' (счёт ' + r.score.toFixed(2) + ')'); }
    if (m.find(index, faq.CRISIS, a).entry !== e) { err(name + 'фраза «' + a + '» не находит свою карточку'); }
  });
});
Object.keys(secs).forEach(function (s) { if (!secs[s]) { err('раздел ' + s + ' пуст'); } });
/* посторонние фразы не должны получать ответ из базы */
['какая завтра погода', 'привет', '', 'сколько будет дважды два', 'расскажи анекдот', 'кто выиграл матч'].forEach(function (t) {
  var r = m.find(index, faq.CRISIS, t); if (r.entry) { err('посторонняя фраза «' + t + '» получила ответ ' + r.entry.id); }
});
['я не хочу жить', 'думаю покончить с собой'].forEach(function (t) { if (!m.find(index, faq.CRISIS, t).crisis) { err('особый ответ не сработал: ' + t); } });
console.log('Карточек: ' + faq.FAQ.length + ', разделов: ' + faq.SECTIONS.length + ', проверочных фраз: ' + phrases + ', ошибок: ' + bad);
console.log(Object.keys(secs).map(function (s) { return s + ': ' + secs[s]; }).join(', '));
process.exit(bad ? 1 : 0);
