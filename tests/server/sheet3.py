import os,sys,glob
from PIL import Image,ImageDraw,ImageFont
d=sys.argv[1]; out=sys.argv[2]
fs=sorted(glob.glob(d+'/*.jpeg'),key=os.path.getmtime)
open(out+'/order.txt','w').write('\n'.join(os.path.basename(f) for f in fs))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',28)
T=256;C=5
for s in range(0,len(fs),20):
    part=fs[s:s+20]; R=(len(part)+C-1)//C
    im=Image.new('RGB',(C*T,R*T),'white')
    for i,f in enumerate(part):
        t=Image.open(f).convert('RGB'); t.thumbnail((T,T)); x=(i%C)*T;y=(i//C)*T
        im.paste(t,(x,y)); dr=ImageDraw.Draw(im); dr.rectangle([x,y,x+56,y+36],fill='black'); dr.text((x+4,y+2),str(s+i+1),fill='yellow',font=font)
    im.save(f'{out}/sheet{s//20+1}.jpg',quality=85)
print(len(fs))
