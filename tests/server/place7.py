# Раскладка картинок из «папка 7» по подразделам. Номер = место файла в порядке создания (см. order.json: без скобок, (1)…(100), затем файлы с датой).
import os, json, re
from PIL import Image
src='/mnt/user-data/uploads/МОЙ ЛИЧНЫЙ ПРОЕКТ/картинки/папка 7/'
sam='/home/claude/sam/'
fs=json.load(open('/home/claude/p7/order.json'))
M={0:'auto-3-4',1:'auto-3-5',2:'auto-4-1',3:'auto-4-2',4:'auto-4-3',5:'auto-4-4',6:'auto-4-5',
 11:'auto-5-0',7:'auto-5-1',8:'auto-5-2',9:'auto-5-3',10:'auto-5-4',
 15:'auto-6-0',12:'auto-6-1',13:'auto-6-2',14:'auto-6-3',
 21:'auto-7-0',17:'auto-7-1',18:'auto-7-2',19:'auto-7-3',20:'auto-7-4',
 26:'auto-8-0',22:'auto-8-1',23:'auto-8-2',
 31:['realty-1-0','realty-1-5'],27:'realty-1-1',28:'realty-1-2',29:'realty-1-3',30:'realty-1-4',
 40:'realty-2-0',32:'realty-2-1',33:'realty-2-2',34:'realty-2-3',35:'realty-2-4',36:'realty-2-5',
 39:'realty-3-0',37:'realty-3-1',38:'realty-3-2',
 44:'realty-4-0',41:'realty-4-1',42:'realty-4-2',43:'realty-4-3',
 50:'gifts-1-0',46:'gifts-1-1',47:'gifts-1-2',48:'gifts-1-3',49:'gifts-1-4',
 55:'gifts-2-0',51:'gifts-2-1',52:'gifts-2-2',53:'gifts-2-3',54:'gifts-2-4',
 60:'gifts-3-0',56:'gifts-3-1',57:'gifts-3-2',58:'gifts-3-3',59:'gifts-3-4',
 61:'services-1-1',62:'services-1-2',63:'services-1-3',64:'services-1-4',65:'services-1-5',
 68:'services-2-0',66:'services-2-1',67:'services-2-2',
 70:'services-3-0',71:'services-3-1',73:'services-3-2',
 74:'sport-1-1',75:'sport-1-2',76:'sport-1-3',77:'sport-1-4',78:'sport-1-5',
 83:'sport-2-0',79:'sport-2-1',80:'sport-2-2',81:'sport-2-3',82:'sport-2-4',
 87:'sport-3-0',84:'sport-3-1',85:'sport-3-2',86:'sport-3-3',
 89:'fun-1-1',90:'fun-1-2',91:'fun-1-3',92:'fun-1-4',93:'fun-1-5',
 94:'fun-2-1',95:'fun-2-2',96:'fun-2-3',97:'fun-2-4',98:'fun-2-5',
 102:'fun-3-0',99:'fun-3-1',100:'fun-3-2',101:'fun-3-3',
 104:'kids-1-1',105:'kids-1-2',106:'kids-1-3',107:'kids-1-4',108:'kids-1-5',
 109:'kids-2-1',110:'kids-2-2',111:'kids-2-3',112:'kids-2-4',113:'kids-2-5',
 114:['jobs-1-1','jobs-2-1'],115:['jobs-1-2','jobs-2-2'],116:['jobs-1-3','jobs-2-3']}
slots=[s for v in M.values() for s in (v if isinstance(v,list) else [v])]
assert len(set(slots))==len(slots)
print('картинок положено:',len(M),'мест занято:',len(slots),'не использованы:',[i for i in range(len(fs)) if i not in M])
log=open(sam+'img/sub/ИСТОЧНИКИ.txt','a')
for i,v in sorted(M.items()):
    for n in (v if isinstance(v,list) else [v]):
        dst=sam+'img/sub/'+n+'.webp'; assert not os.path.exists(dst),dst
        Image.open(src+fs[i]).convert('RGB').resize((400,400),Image.LANCZOS).save(dst,'WEBP',quality=80,method=6)
        log.write(n+'\tпапка 7/'+fs[i]+'\n')
log.close()
p=sam+'js/subpics.js'; t=open(p,encoding='utf8').read()
m=re.search(r'window\.APP_SUBPICS = (\{.*\});',t); man=json.loads(m.group(1))
for n in slots:
    g,c,k=n.split('-'); man.setdefault(g+'-'+c,[]).append(int(k))
man={k:sorted(set(v)) for k,v in sorted(man.items())}
open(p,'w',encoding='utf8').write(t[:m.start()]+'window.APP_SUBPICS = '+json.dumps(man,ensure_ascii=False)+';'+t[m.end():])
