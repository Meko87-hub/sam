import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
d=sys.argv[1]; per=int(sys.argv[2]) if len(sys.argv)>2 else 6; start=int(sys.argv[3]) if len(sys.argv)>3 else 0; cnt=int(sys.argv[4]) if len(sys.argv)>4 else 12
fs=sorted(glob.glob(d+'/*.png'))[start:start+cnt]
ims=[Image.open(f).convert('RGB') for f in fs]
w=max(i.width for i in ims)//2; h=max(i.height for i in ims)//2
rows=(len(ims)+per-1)//per
o=Image.new('RGB',(w*per,(h+22)*rows),(40,40,40)); dr=ImageDraw.Draw(o)
font=ImageFont.truetype([f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'DejaVuSans.ttf' in f][0],15)
for k,(im,f) in enumerate(zip(ims,fs)):
    x=(k%per)*w; y=(k//per)*(h+22)
    o.paste(im.resize((w,h)),(x,y+22)); dr.text((x+4,y+3),os.path.basename(f)[:-4],fill=(255,255,0),font=font)
o.save(sys.argv[5] if len(sys.argv)>5 else '/tmp/sheet.png')
print(o.size)
