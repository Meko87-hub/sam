# Раскладка картинок из «папка 8» (41 шт., старый список промптов) по подразделам. Номер = число в скобках в имени файла (без скобок = 0).
import os, json, re
from PIL import Image
src='/mnt/user-data/uploads/МОЙ ЛИЧНЫЙ ПРОЕКТ/картинки/папка 8/'
sam='/home/claude/sam/'
fn=lambda i:'Gemini_Generated_Image.jpeg' if i==0 else 'Gemini_Generated_Image (%d).jpeg'%i
M={0:['jobs-1-4','jobs-2-4'],1:'jobs-1-5',5:'jobs-2-5',
 2:'jobs-2-1',3:'jobs-2-2',4:'jobs-2-3',            # у «Ищу сотрудников» теперь свои картинки, а не общие с «Ищу работу»
 6:'travel-1-1',7:'travel-1-2',8:'travel-1-3',9:'travel-1-4',10:'travel-1-0',
 11:'travel-2-1',12:'travel-2-2',13:'travel-2-3',14:'travel-2-0',
 16:'biz-1-1',17:'biz-1-2',18:'biz-1-3',19:'biz-1-4',20:'biz-1-5',
 21:'biz-2-1',22:'biz-2-2',23:'biz-2-3',24:'biz-2-4',25:'biz-2-5',
 26:'pets-1-1',27:'pets-1-2',28:'pets-1-3',29:'pets-1-4',30:'pets-1-5',
 31:'neighbors-1-1',32:'neighbors-1-2',33:'neighbors-1-3',34:'neighbors-1-4',35:'neighbors-1-5',
 36:'neighbors-2-1',37:'neighbors-2-2',38:'neighbors-2-3',39:'neighbors-2-4',40:'neighbors-2-5'}
REPLACE={'jobs-2-1','jobs-2-2','jobs-2-3'}
slots=[s for v in M.values() for s in (v if isinstance(v,list) else [v])]
assert len(set(slots))==len(slots)
print('картинок положено:',len(M),'мест занято:',len(slots),'не использованы:',[i for i in range(41) if i not in M])
log=open(sam+'img/sub/ИСТОЧНИКИ.txt','a')
for i,v in sorted(M.items()):
    for n in (v if isinstance(v,list) else [v]):
        dst=sam+'img/sub/'+n+'.webp'; assert n in REPLACE or not os.path.exists(dst),dst
        Image.open(src+fn(i)).convert('RGB').resize((400,400),Image.LANCZOS).save(dst,'WEBP',quality=80,method=6)
        log.write(n+'\tпапка 8/'+fn(i)+'\n')
log.close()
# список готовых картинок для приложения
have={}
for f in os.listdir(sam+'img/sub'):
    m=re.match(r'([a-z]+-\d+)-(\d+)\.webp$',f)
    if m: have.setdefault(m.group(1),[]).append(int(m.group(2)))
order=[]
t=open(sam+'js/subpics.js',encoding='utf8').read(); head=t[:t.index('window.APP_SUBPICS')]
old=json.loads(t[t.index('{',t.index('window.APP_SUBPICS')):t.rindex('}')+1])
keys=list(old.keys())+sorted(k for k in have if k not in old)
new={k:sorted(have[k]) for k in keys if k in have}
open(sam+'js/subpics.js','w',encoding='utf8').write(head+'window.APP_SUBPICS = '+json.dumps(new,ensure_ascii=False)+';\n')
print('сообществ с картинками:',len(new),'картинок:',sum(len(v) for v in new.values()))
