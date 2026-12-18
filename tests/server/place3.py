import os
from PIL import Image
src='/mnt/user-data/uploads/МОЙ ЛИЧНЫЙ ПРОЕКТ/картинки/папка 3/'
order=open('/home/claude/p3/order.txt').read().split('\n')
sam='/home/claude/sam/'
tiles={1:'biz-1',4:'biz-2',6:'biz-3',7:'biz-4',9:'biz-5',8:'biz-6',10:'biz-7',11:'biz-8',
 13:'pets-1',12:'pets-2',14:'pets-3',15:'pets-4',16:'pets-5',17:'pets-6',18:'pets-7',19:'pets-8',
 21:'neighbors-1',20:'neighbors-2',22:'neighbors-3',23:'neighbors-4',24:'neighbors-5',25:'neighbors-6',26:'neighbors-7',28:'neighbors-8',
 2:'travel-8',3:'travel-9',
 37:'food-9',41:'food-10',42:'food-11',46:'food-12',47:'food-13',
 52:'grocery-9',53:'grocery-10',56:'grocery-11',57:'grocery-12',70:'grocery-13',71:'grocery-14',78:'grocery-15',79:'grocery-16',80:'grocery-17',
 72:'malls-9',74:'malls-10', 89:'clothes-9',94:'clothes-10',99:'clothes-11'}
sub={27:'food-1-1',29:'food-1-2',31:'food-1-3',30:'food-1-4',32:'food-1-5',
 33:'food-2-1',34:'food-2-2',35:'food-2-3',36:'food-2-4',38:'food-3-1',40:'food-3-2',39:'food-3-3',43:'food-4-1',44:'food-4-2',45:'food-4-3',
 48:'grocery-1-1',49:'grocery-1-2',50:'grocery-1-3',51:'grocery-2-1',54:'grocery-2-2',55:'grocery-2-3',
 59:'grocery-3-1',58:'grocery-3-2',60:'grocery-3-3',62:'grocery-3-4',61:'grocery-3-5',
 63:'grocery-4-1',64:'grocery-4-2',65:'grocery-4-3',66:'grocery-4-4',67:'grocery-4-5',68:'grocery-5-1',69:'grocery-5-2',
 75:'malls-1-1',73:'malls-1-2',76:'malls-1-3',77:'malls-2-1',
 81:'clothes-1-1',82:'clothes-1-2',83:'clothes-1-3',84:'clothes-1-5',85:'clothes-2-1',86:'clothes-2-2',87:'clothes-2-3',88:'clothes-2-4',
 90:'clothes-3-1',91:'clothes-3-2',92:'clothes-3-3',93:'clothes-3-4',95:'clothes-4-1',96:'clothes-4-2',97:'clothes-4-3',98:'clothes-4-4',100:'clothes-5-1'}
used=set(tiles)|set(sub); print('не использованы:',[i for i in range(1,101) if i not in used])
os.makedirs(sam+'img/sub',exist_ok=True)
log=open(sam+'img/tiles/ИСТОЧНИКИ.txt','a')
def conv(i,dst,px):
    im=Image.open(src+order[i-1]).convert('RGB'); im=im.resize((px,px),Image.LANCZOS); im.save(dst,'WEBP',quality=80,method=6)
for i,n in tiles.items(): conv(i,sam+'img/tiles/'+n+'.webp',480); log.write(n+'\tпапка 3/'+order[i-1]+'\n')
slog=open(sam+'img/sub/ИСТОЧНИКИ.txt','w')
for i,n in sorted(sub.items(),key=lambda x:x[1]): conv(i,sam+'img/sub/'+n+'.webp',400); slog.write(n+'\tпапка 3/'+order[i-1]+'\n')
man={}
for n in sub.values():
    g,c,k=n.split('-'); man.setdefault(g+'-'+c,[]).append(int(k))
import json
js='window.APP_SUBPICS = '+json.dumps({k:sorted(v) for k,v in sorted(man.items())},ensure_ascii=False)+';'
print(js)
open('/home/claude/p3/man.js','w').write(js)
