# Открытки: «открытки» = № 001–012, «открытки 2» = № 013–057 (файлы 19 и 20 стоят в обратном порядке: венок = 033, салют = 032).
import os, json
from PIL import Image
base='/mnt/user-data/uploads/МОЙ ЛИЧНЫЙ ПРОЕКТ/картинки/'; sam='/home/claude/sam/'
os.makedirs(sam+'img/cards',exist_ok=True)
fn=lambda i:'Gemini_Generated_Image.jpeg' if i==0 else 'Gemini_Generated_Image (%d).jpeg'%i
src={}
for i in range(1,13): src[i]=base+'открытки/%03d.jpeg'%i
for i in range(45):
    n=13+i
    if i==19: n=33
    if i==20: n=32
    src[n]=base+'открытки 2/'+fn(i)
assert sorted(src)==list(range(1,58))
log=open(sam+'img/cards/ИСТОЧНИКИ.txt','w')
for n,p in sorted(src.items()):
    Image.open(p).convert('RGB').resize((800,600),Image.LANCZOS).save(sam+'img/cards/%03d.webp'%n,'WEBP',quality=80,method=6)
    log.write('%03d\t%s\n'%(n,p.replace(base,'')))
log.close()
R=['any','mom','dad','wife','husband','girl','boy','daughter','son','sister','brother','grandma','grandpa','friendf','friendm','boss','coll']
OC=[('bday',R),('ny',R),('xmas',R),('mar8',['any','mom','wife','girl','daughter','sister','grandma','friendf','boss','coll']),('nowruz',R),('kurban',R),('oraza',R)]
man={};n=0
for o,rs in OC:
    for r in rs:
        n+=1
        if n in src: man.setdefault(o,{})[r]=n
assert n==112
open(sam+'js/cardpics.js','w',encoding='utf8').write('/* Какие открытки-картинки уже есть: праздник → адресат → номер файла img/cards/NNN.webp (номер = номер промпта). Заполняется, когда приходят новые картинки. */\nwindow.APP_CARDPICS = '+json.dumps(man)+';\n')
print({k:len(v) for k,v in man.items()}); print(sum(os.path.getsize(sam+'img/cards/'+f) for f in os.listdir(sam+'img/cards'))//1024,'KB')
