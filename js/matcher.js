/* Подбор ответа: сравнивает слова вопроса с ключевыми словами базы.
   Работает на устройстве, без интернета. Используется и в браузере, и в тестах. */
(function (root) {
  var STOP = { 'и': 1, 'в': 1, 'во': 1, 'на': 1, 'с': 1, 'со': 1, 'а': 1, 'но': 1, 'я': 1, 'мне': 1, 'меня': 1, 'мой': 1, 'моя': 1, 'мои': 1, 'ты': 1, 'вы': 1, 'он': 1, 'она': 1, 'это': 1, 'то': 1, 'как': 1, 'что': 1, 'где': 1, 'ли': 1, 'же': 1, 'бы': 1, 'у': 1, 'к': 1, 'по': 1, 'за': 1, 'из': 1, 'от': 1, 'до': 1, 'для': 1, 'о': 1, 'об': 1, 'не': 0, 'да': 1, 'очень': 1, 'если': 1, 'или': 1, 'так': 1, 'вот': 1, 'все': 1, 'всё': 1, 'есть': 1, 'был': 1, 'была': 1, 'быть': 1, 'можно': 1, 'нужно': 1, 'надо': 1, 'пожалуйста': 1, 'скажи': 1, 'подскажи': 1, 'делать': 1, 'будет': 1, 'будут': 1, 'всем': 1, 'всех': 1, 'мое': 1, 'моё': 1, 'хочу': 1, 'этот': 1, 'эта': 1, 'там': 1, 'тут': 1 };
  var ENDINGS = ['иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ешь', 'ишь', 'ется', 'ится', 'ются', 'ятся', 'ать', 'ять', 'ить', 'еть', 'уть', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ой', 'ий', 'ый', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ей', 'ть', 'ся', 'сь', 'юсь', 'усь', 'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь'];

  function norm(text) {
    return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function stem(word) {
    for (var i = 0; i < ENDINGS.length; i++) {
      var e = ENDINGS[i];
      if (word.length - e.length >= 3 && word.slice(-e.length) === e) { return word.slice(0, -e.length); }
    }
    return word;
  }
  function words(text) {
    var out = [], parts = norm(text).split(' ');
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (!w || STOP[w] === 1) { continue; }
      out.push(stem(w));
    }
    return out;
  }
  function same(a, b) {
    if (a === b) { return true; }
    var short = a.length < b.length ? a : b, long = a.length < b.length ? b : a;
    return short.length >= 4 && long.indexOf(short) === 0 && long.length - short.length <= 3;
  }
  function has(list, w) {
    for (var i = 0; i < list.length; i++) { if (same(list[i], w)) { return true; } }
    return false;
  }

  function build(entries) {
    var df = {}, prepared = [];
    entries.forEach(function (e) {
      var seen = {}, keys = [];
      (e.keys || []).concat([e.q]).forEach(function (k, idx) {
        var ws = words(k);
        if (!ws.length) { return; }
        keys.push({ ws: ws, title: idx === (e.keys || []).length });
        ws.forEach(function (w) { if (!seen[w]) { seen[w] = 1; df[w] = (df[w] || 0) + 1; } });
      });
      prepared.push({ entry: e, keys: keys });
    });
    return { prepared: prepared, df: df, n: entries.length };
  }

  function scoreEntry(index, item, q) {
    var best = {}, phrase = 0;
    item.keys.forEach(function (k) {
      var hit = 0;
      k.ws.forEach(function (w) {
        if (has(q, w)) {
          hit++;
          var idf = Math.log(1 + index.n / (index.df[w] || 1));
          if (!best[w] || best[w] < idf) { best[w] = idf; }
        }
      });
      if (!k.title && k.ws.length > 1 && hit === k.ws.length) { phrase += 1.5 * k.ws.length; }
    });
    var s = phrase;
    for (var w in best) { s += best[w]; }
    return s;
  }

  /* Возвращает { entry, score, crisis, suggestions } . entry = null, если подходящего ответа нет. */
  function find(index, crisis, text, limit) {
    var q = words(text);
    var joined = ' ' + norm(text) + ' ';
    if (crisis) {
      for (var i = 0; i < crisis.keys.length; i++) {
        if (joined.indexOf(' ' + norm(crisis.keys[i]) + ' ') !== -1 || joined.indexOf(norm(crisis.keys[i])) !== -1) {
          return { entry: crisis, score: 99, crisis: true, suggestions: [] };
        }
      }
    }
    var ranked = index.prepared.map(function (item) {
      return { entry: item.entry, score: scoreEntry(index, item, q) };
    }).sort(function (a, b) { return b.score - a.score; });
    var top = ranked[0];
    var threshold = limit || 2.0;
    var ok = top && top.score >= threshold && (!ranked[1] || top.score - ranked[1].score >= 0.15 || top.score >= threshold * 1.6);
    var rest = ranked.filter(function (r) { return !ok || r.entry !== top.entry; }).filter(function (r) { return r.score > 0; }).slice(0, 3).map(function (r) { return r.entry; });
    return { entry: ok ? top.entry : null, score: top ? top.score : 0, crisis: false, suggestions: rest };
  }

  var api = { norm: norm, stem: stem, words: words, build: build, find: find };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  root.APP_MATCHER = api;
})(typeof window !== 'undefined' ? window : globalThis);
