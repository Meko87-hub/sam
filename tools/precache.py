"""Список картинок приложения для загрузки в память устройства: python3 tools/precache.py
Пишет js/prelist.js. Вызывается из tools/stamp.py перед каждой отправкой, руками запускать не нужно.
Порядок папок — порядок загрузки: сначала плитки разделов, потом шапки, подразделы, карточки."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
def make():
    groups, total, n = [], 0, 0
    for d in ('tiles', 'hero', 'sub', 'cards'):
        names = sorted(f.name[:-5] for f in (root / 'img' / d).glob('*.webp'))
        total += sum((root / 'img' / d / (x + '.webp')).stat().st_size for x in names); n += len(names)
        groups.append([d, names])
    (root / 'js' / 'prelist.js').write_text('/* Картинки для памяти устройства. Собирается tools/precache.py — руками не править. */\nwindow.APP_PRELIST = ' + json.dumps({'n': n, 'bytes': total, 'groups': groups}, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    return n, total
if __name__ == '__main__':
    n, t = make(); print('картинок:', n, 'МБ:', round(t / 1048576, 1))
