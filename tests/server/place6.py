# Раскладка картинок из «папка 6» по подразделам (номер = число в скобках имени файла, 0 = файл без скобок).
import os, json, re
from PIL import Image
src='/mnt/user-data/uploads/МОЙ ЛИЧНЫЙ ПРОЕКТ/картинки/папка 6/'
sam='/home/claude/sam/'
def name(i): return 'Gemini_Generated_Image.jpeg' if i==0 else 'Gemini_Generated_Image (%d).jpeg'%i
sub={3:'home-1-1',0:'home-1-2',1:'home-1-3',2:'home-1-4',
 8:'home-2-0',4:'home-2-1',5:'home-2-2',6:'home-2-3',7:'home-2-4',
 9:'home-3-1',10:'home-3-2',11:'home-3-3',12:'home-3-4',13:'home-3-5',
 18:'home-4-0',14:'home-4-1',15:'home-4-2',16:'home-4-3',17:'home-4-4',
 22:'home-5-0',19:'home-5-1',20:'home-5-2',21:'home-5-3',
 24:'tech-1-1',25:'tech-1-2',26:'tech-1-3',27:'tech-1-4',28:'tech-1-5',
 29:'tech-2-1',30:'tech-2-2',31:'tech-2-3',32:'tech-2-4',34:'tech-2-5',
 38:'tech-3-0',35:'tech-3-1',36:'tech-3-2',37:'tech-3-3',
 44:'tech-4-0',40:'tech-4-1',41:'tech-4-2',42:'tech-4-3',43:'tech-4-4',
 45:'build-1-1',46:'build-1-2',47:'build-1-3',48:'build-1-4',49:'build-1-5',
 53:'build-2-0',50:'build-2-1',51:'build-2-2',52:'build-2-3',54:'build-2-4',55:'build-2-5',
 58:'build-3-0',59:'build-3-1',56:'build-3-2',57:'build-3-3',
 65:'build-4-0',62:'build-4-1',63:'build-4-2',64:'build-4-3',
 68:'masters-1-1',67:'masters-1-2',70:'masters-1-3',71:'masters-1-4',72:'masters-1-5',
 73:'masters-2-1',74:'masters-2-2',75:'masters-2-3',76:'masters-2-4',77:'masters-2-5',69:'masters-2-12',
 78:'masters-3-1',79:'masters-3-2',80:'masters-3-3',81:'masters-3-4',82:'masters-3-5',
 83:'masters-4-1',84:'masters-4-2',85:'masters-4-3',86:'masters-4-4',87:'masters-4-5',
 92:'auto-1-0',88:'auto-1-1',89:'auto-1-2',90:'auto-1-3',91:'auto-1-4',
 93:'auto-2-1',94:'auto-2-2',95:'auto-2-3',
 96:'auto-3-1',97:'auto-3-2',98:'auto-3-3'}
assert len(set(sub.values()))==len(sub)
print('положено:',len(sub),'не использованы:',[i for i in range(99) if i not in sub])
log=open(sam+'img/sub/ИСТОЧНИКИ.txt','a')
for i,n in sorted(sub.items(),key=lambda x:x[1]):
    dst=sam+'img/sub/'+n+'.webp'; assert not os.path.exists(dst),dst
    Image.open(src+name(i)).convert('RGB').resize((400,400),Image.LANCZOS).save(dst,'WEBP',quality=80,method=6)
    log.write(n+'\tпапка 6/'+name(i)+'\n')
log.close()
p=sam+'js/subpics.js'; t=open(p,encoding='utf8').read()
m=re.search(r'window\.APP_SUBPICS = (\{.*\});',t); man=json.loads(m.group(1))
for n in sub.values():
    g,c,k=n.split('-'); man.setdefault(g+'-'+c,[]).append(int(k))
man={k:sorted(set(v)) for k,v in sorted(man.items())}
open(p,'w',encoding='utf8').write(t[:m.start()]+'window.APP_SUBPICS = '+json.dumps(man,ensure_ascii=False)+';'+t[m.end():])
