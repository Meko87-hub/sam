"""Ставит метку версии перед каждой отправкой: python3 tools/stamp.py
Телефон хранит старые файлы приложения до 10 минут и дольше. Метка в адресах файлов заставляет его
взять новые сразу, а номер версии на главном экране показывает, какая версия открыта на самом деле."""
import re, datetime, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5)))   # время Ашхабада
tag, shown = now.strftime('%m%d%H%M'), now.strftime('%d.%m %H:%M')
p = root / 'index.html'; s = p.read_text(encoding='utf-8')
s = re.sub(r'((?:href|src)="(?:css|js)/[^"?]+)(?:\?v=\d+)?"', r'\1?v=' + tag + '"', s)
s = re.sub(r'(<small class="ver" id="ver">)[^<]*(</small>)', r'\g<1>версия ' + shown + r'\2', s)
p.write_text(s, encoding='utf-8')
import sys; sys.path.insert(0, str(root / 'tools'))
import precache; precache.make()   # список картинок для памяти устройства всегда свежий
print('версия', shown)
