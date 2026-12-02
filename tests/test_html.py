"""Проверка разметки: каждый тег закрыт своим. Запуск: python3 tests/test_html.py
Лишний закрывающий тег браузер молча «чинит» по-своему, и часть экрана оказывается не там, где должна."""
import sys, pathlib
from html.parser import HTMLParser
VOID = {'meta', 'link', 'input', 'br', 'img', 'hr', 'path', 'circle', 'rect', 'line', 'polyline', 'ellipse', 'polygon', 'source', 'area', 'base', 'col', 'embed', 'track', 'wbr'}
class P(HTMLParser):
    def __init__(self): super().__init__(); self.stack = []; self.bad = []
    def handle_starttag(self, tag, attrs):
        if tag not in VOID: self.stack.append((tag, self.getpos()[0]))
    def handle_startendtag(self, tag, attrs): pass
    def handle_endtag(self, tag):
        if tag in VOID: return
        if not self.stack or self.stack[-1][0] != tag:
            self.bad.append('строка %d: </%s>, а открыт <%s> со строки %s' % (self.getpos()[0], tag, self.stack[-1][0] if self.stack else '-', self.stack[-1][1] if self.stack else '-'))
            if any(t == tag for t, _ in self.stack):
                while self.stack and self.stack[-1][0] != tag: self.stack.pop()
                self.stack.pop()
        else: self.stack.pop()
root = pathlib.Path(__file__).resolve().parent.parent; bad = 0
for name in ('index.html', 'operator.html', 'server-test.html', 'lab.html'):
    f = root / name
    if not f.exists(): continue
    p = P(); p.feed(f.read_text(encoding='utf-8'))
    for b in p.bad + ['не закрыт <%s> со строки %d' % x for x in p.stack]: bad += 1; print('ОШИБКА', name, b)
print('ошибок разметки:', bad); sys.exit(1 if bad else 0)
