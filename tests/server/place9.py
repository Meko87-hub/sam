# Раскладка «папка 9» (100 файлов по новому списку). Файл i → промпт n. Файл 38 — повтор файла 37; промпты 39 (Обувь) и 80 (Мангалы и тамдыры) не нарисованы; 77 и 78 сохранены в обратном порядке.
import os, json, re
from PIL import Image
src='/mnt/user-data/uploads/МОЙ ЛИЧНЫЙ ПРОЕКТ/картинки/папка 9/'; sam='/home/claude/sam/'
fn=lambda i:'Gemini_Generated_Image.jpeg' if i==0 else 'Gemini_Generated_Image (%d).jpeg'%i
M={}
for i in range(0,38): M[i]=i+1
for i in range(39,77): M[i]=i+1
M[77]=79; M[78]=78
for i in range(79,100): M[i]=i+2
assert len(set(M.values()))==99 and 38 not in M
order={x['n']:x for x in json.load(open(sam+'tools/sub_order_9.json'))}
log=open(sam+'img/sub/ИСТОЧНИКИ.txt','a'); done=[]
for i,n in sorted(M.items()):
    o=order[n]; name='%s-%d'%(o['key'],o['k']); dst=sam+'img/sub/'+name+'.webp'; assert not os.path.exists(dst),dst
    Image.open(src+fn(i)).convert('RGB').resize((400,400),Image.LANCZOS).save(dst,'WEBP',quality=80,method=6)
    log.write(name+'\tпапка 9/'+fn(i)+'\n'); done.append(n)
log.close()
have={}
for f in os.listdir(sam+'img/sub'):
    m=re.match(r'([a-z]+-\d+)-(\d+)\.webp$',f)
    if m: have.setdefault(m.group(1),[]).append(int(m.group(2)))
t=open(sam+'js/subpics.js',encoding='utf8').read(); head=t[:t.index('window.APP_SUBPICS')]
old=json.loads(t[t.index('{',t.index('window.APP_SUBPICS')):t.rindex('}')+1])
keys=list(old.keys())+sorted(k for k in have if k not in old)
new={k:sorted(have[k]) for k in keys if k in have}
open(sam+'js/subpics.js','w',encoding='utf8').write(head+'window.APP_SUBPICS = '+json.dumps(new,ensure_ascii=False)+';\n')
print('положено',len(done),'; всего картинок',sum(len(v) for v in new.values()),'; не нарисованы:',[(n,order[n]['name']) for n in range(1,102) if n not in done])
