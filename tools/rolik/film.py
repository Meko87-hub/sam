# Ролик ДайФу «Одна цепочка», версия 1. python3 film.py still t1 t2… | python3 film.py part A B out.mp4
import cv2,numpy as np,subprocess,sys,os,functools
from fontTools.ttLib import TTFont
from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1)
W,H,FPS=1920,1080,30
FD='../sam/welcome/fonts/'
def tt(n):
    o='f_'+n+'.ttf'
    if not os.path.exists(o):
        f=TTFont(FD+n+'.woff2'); f.flavor=None; f.save(o)
    return o
FN=[x[:-6] for x in os.listdir(FD) if x.endswith('.woff2')]
def pair(k): return [tt([n for n in FN if k in n and 'cyr' in n][0]),tt([n for n in FN if k in n and 'latin' in n][0])]
FO,GO=pair('forum'),pair('golos')
@functools.lru_cache(None)
def fnt(k,s,w=0):
    r=[ImageFont.truetype(p,s) for p in (FO if k=='F' else GO)]
    if k=='G':
        for f in r:
            try: f.set_variation_by_axes([w or 500])
            except Exception: pass
    return r
def runs(t,F): return [(c,F[0] if ('а'<=c.lower()<='я' or c in 'ёЁ') else F[1]) for c in t]
def wid(t,F): return sum(f.getlength(c) for c,f in runs(t,F))
def put(d,x,y,t,F,fill):
    for c,f in runs(t,F): d.text((x,y),c,font=f,fill=fill,anchor='ls'); x+=f.getlength(c)
def wrap(t,F,m):
    L=[''];
    for w in t.split(' '):
        q=(L[-1]+' '+w).strip()
        if wid(q,F)<=m or not L[-1]: L[-1]=q
        else: L.append(w)
    return L
# ---------- кадры: файл, секунды, зум от-до, центр от-до (доли кадра)
S=[]
def s(n,d,z=(1.02,1.09),a=(.5,.5),b=None): S.append(dict(n=n,d=d,z=z,a=a,b=b or a))
s(1,5); s(3,3,(1.12,1.02),(.55,.55),(.5,.5))
s(4,3,(1.03,1.12),(.47,.5)); s(5,3.5,(1.14,1.16),(.56,.5),(.57,.5)); s(6,2.5,(1.04,1.12),(.5,.45)); s(7,3,(1.12,1.04),(.5,.5))
for n in (41,42,43,44,45,46): s(n,1,(1.04,1.10) if n%2 else (1.10,1.04))
s(8,4,(1.14,1.17),(.57,.45)); s(9,2,(1.02,1.12)); s(10,2,(1.14,1.04),(.5,.45)); s(12,1.5,(1.05,1.10)); s(11,2.5,(1.04,1.14),(.5,.5))
s(13,4,(1.13,1.16),(.56,.48)); s(14,2,(1.12,1.03)); s(15,1.5,(1.05,1.12),(.5,.5)); s(16,4,(1.13,1.16),(.57,.5)); s(17,2.5,(1.03,1.10))
s(18,2,(1.12,1.04)); s(19,2,(1.04,1.12),(.5,.45)); s(20,2.5,(1.04,1.12),(.5,.5)); s(21,1.5,(1.03,1.14)); s(22,2,(1.12,1.10),(.46,.5),(.54,.5)); s(23,2,(1.12,1.12),(.45,.5),(.55,.5))
for n in range(24,32): s(n,1,(1.12,1.15) if n%2 else (1.15,1.12),(.56,.5))
for n in (32,33,34,35,36,37): s(n,1,(1.03,1.10) if n%2 else (1.10,1.03))
for n in (47,48,49,50,51): s(n,.5,(1.05,1.10))
s(52,3.5,(1.15,1.17),(.57,.52))
s(38,3,(1.10,1.02),(.5,.5)); s(39,3,(1.10,1.02),(.5,.55)); s(40,6,(1.10,1.02),(.5,.5))
t=0
for x in S: x['t']=t; t+=x['d']
T=t; ARCH=[8,20,26,38,52,64,72,84]; DIS=[5,87,90]          # арка в начале главы; мягкое растворение
# ---------- надписи: от, до, заголовок, вторая строка
C=[(1.4,4.8,'Откройте дверь, за которой есть всё',''),(5.4,7.8,'DaiFu','Покупатели и продавцы встречаются напрямую'),
(8.4,10.8,'Лея печёт торты дома',''),(11.2,14.3,'Фото, и торт уже в ДайФу','Объявление собирается касаниями'),(14.7,16.8,'Первый заказ!',''),(17.3,19.7,'Напрямую, без посредников',''),
(20.4,25.7,'Начать своё дело может каждый','С нуля: нужны телефон и ваше умение'),
(26.5,29.8,'Праздник одной заявкой','Дата, гости, ответ заведения'),(30.3,35.3,'Зал, ведущий, музыка, цветы',''),(35.7,37.7,'И тот самый торт',''),
(38.5,41.8,'Уже есть своё дело?','Все заказы на одном экране'),(42.3,45.3,'Меню, брони, оценки гостей',''),(45.8,49.3,'Запись в пару касаний','Клиент сам выбирает день и время'),(49.7,51.7,'Команда работает вместе',''),
(52.5,55.8,'Крупным компаниям','Прямой контакт с клиентами'),(56.3,59.8,'Надёжные партнёры','Оборудование, опт, поставки'),(60.2,63.7,'Грузы и перевозчики','Найдите машину под свой груз'),
(64.5,71.7,'Больше 250 профессий','Ищу работу и ищу сотрудников'),
(72.5,77.8,'Всё для жизни','Авто, жильё, техника, ремонт, питомцы, поездки'),(78.1,80.3,'Красота, одежда, украшения',''),(80.8,83.7,'Будьте на связи','Чаты, звонки с видео, открытки'),
(84.5,86.8,'У Леи теперь своя кондитерская',''),(87.4,89.7,'Эта дверь открыта и для вас','')]
P=[(11.3,14.5,'prodat'),(26.6,30,'prazdnik'),(38.6,42,'pult'),(45.7,49.5,'master'),(66,72,'rabota'),(80.8,84,'chat')]
NAVY=np.array([51,24,11],np.float32)
@functools.lru_cache(6)
def img(n):
    a=cv2.imread('src/%02d.jpeg'%n); b=cv2.resize(a,(2304,1296),interpolation=cv2.INTER_LANCZOS4)
    return cv2.addWeighted(b,1.5,cv2.GaussianBlur(b,(0,0),1.7),-.5,0)
ez=lambda p:p*p*(3-2*p)
out3=lambda p:1-(1-p)**3
def cl(v): return min(1.,max(0.,v))
@functools.lru_cache(1)
def door():
    im=img(1); h0,w0=im.shape[:2]; k=w0/1344; yy,xx=np.mgrid[0:h0,0:w0].astype(np.float32); X,Y=xx/k,yy/k
    a=((np.abs(X-671.5)/205.5)**2.7+(np.clip(272-Y,0,None)/171)**2.7)<1
    return im,cv2.GaussianBlur((a&(Y<653)).astype(np.float32),(0,0),1.2*k),k
def warp(src,z,vx,vy,tx,ty): return cv2.warpAffine(src,np.float32([[z,0,tx-z*vx],[0,z,ty-z*vy]]),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def fly(t):
    im,ho,k=door(); p=t/5.6; e=.35*p+.65*ez(cl(p)); b=W/im.shape[1]; so=b*2.7**e; si=so*(1.15-.13*e); vx,vy=671.5*k,345*k; oy=H/2+so*(vy-378*k); y=oy*(1-e)+H*.46*e
    o=warp(im,so,vx,vy,W/2,y); i=warp(im,si,vx,vy,W/2,y); m=warp(ho,so,vx,vy,W/2,y)[...,None]
    return (o*(1-m)+i*m).astype(np.uint8)
def shot(i,t):
    x=S[i]; 
    if i==0: return fly(max(0,t))
    p=(t-x['t'])/x['d']; im=img(x['n']); b=W/im.shape[1]; z=b*(x['z'][0]+(x['z'][1]-x['z'][0])*p)
    c=[x['a'][j]+(x['b'][j]-x['a'][j])*p for j in(0,1)]; hw,hh=W/2/z,H/2/z; cx=min(max(c[0]*im.shape[1],hw),im.shape[1]-hw); cy=min(max(c[1]*im.shape[0],hh),im.shape[0]-hh)
    return warp(im,z,cx,cy,W/2,H/2)
GY,GX=np.mgrid[0:H,0:W].astype(np.float32)
def arch(p):
    e=p**1.6; w=60+1500*e; top=H-(150+2000*e); sp=top+w*.95
    d=((np.abs(GX-W/2)/w)**2.3+(np.clip(sp-GY,0,None)/(w*.95))**2.3)
    return np.clip((1-d)*w/4,0,1)[...,None],np.clip(1-np.abs(d-1)*w/16,0,1)[...,None]*(1-p)
G=(np.clip((np.arange(H)-H*.56)/(H*.44),0,1)**1.15*.84)[:,None,None].astype(np.float32)
@functools.lru_cache(4)
def cap(k):
    a,b,h,u=C[k]; ph=any(p[0]<b and p[1]>a for p in P); m=1190 if ph else 1700
    L=Image.new('RGBA',(W,H),(248,242,228,0)); d=ImageDraw.Draw(L); F=fnt('F',104); Q=fnt('G',50,500); y=H-92; x=110
    if u:
        q=wrap(u,Q,m)
        for l in q[::-1]: put(d,x,y,l,Q,(240,205,140,255)); y-=62
        y-=18
    if h=='DaiFu': g=Image.open('../logo/DaiFu.png'); g=g.resize((round(112*g.width/g.height),112),Image.LANCZOS); L.paste(g,(x,y-112),g); h=''
    for l in (wrap(h,F,m)[::-1] if h else []): put(d,x,y,l,F,(250,245,233,255)); y-=108
    A=np.array(L).astype(np.float32); al=A[...,3]/255; sh=np.clip(cv2.GaussianBlur(al,(0,0),14)*1.5,0,.62); tot=al+sh*(1-al)
    return (A[...,2::-1]*al[...,None]+NAVY*(sh*(1-al))[...,None])/np.maximum(tot,1e-4)[...,None],tot[...,None]
@functools.lru_cache(3)
def phone(k):
    w,h,b,R=424,918,12,58; q=3; sc=Image.open('../sam/welcome/img/%s.webp'%k).convert('RGB').resize((w,h),Image.LANCZOS)
    def rr(a,c,r): 
        m=Image.new('L',(a*q,c*q),0); ImageDraw.Draw(m).rounded_rectangle((0,0,a*q-1,c*q-1),r*q,fill=255); return m.resize((a,c),Image.LANCZOS)
    pw,ph=w+2*b,h+2*b; pad=70; B=Image.new('RGBA',(pw+2*pad,ph+2*pad),(8,14,30,0)); sh=Image.new('L',B.size,0); sh.paste(rr(pw,ph,R+b),(pad,pad+16)); sh=Image.fromarray(cv2.GaussianBlur(np.array(sh),(0,0),26)); B.putalpha(sh.point(lambda v:int(v*.6)))
    B.paste(Image.new('RGB',(pw,ph),(216,184,122)),(pad,pad),rr(pw,ph,R+b)); B.paste(Image.new('RGB',(pw-4,ph-4),(10,14,26)),(pad+2,pad+2),rr(pw-4,ph-4,R+b-2)); B.paste(sc,(pad+b,pad+b),rr(w,h,R))
    A=np.array(B).astype(np.float32); return A[...,2::-1],A[...,3:]/255
def over(f,rgb,al,x,y):
    h,w=al.shape[:2]; x0,y0=max(0,x),max(0,y); x1,y1=min(W,x+w),min(H,y+h)
    if x1<=x0 or y1<=y0: return
    a=al[y0-y:y1-y,x0-x:x1-x]; f[y0:y1,x0:x1]=f[y0:y1,x0:x1]*(1-a)+rgb[y0-y:y1-y,x0-x:x1-x]*a
@functools.lru_cache(1)
def fin():
    L=Image.new('RGBA',(W,H),(13,26,51,0)); d=ImageDraw.Draw(L); ink=(13,26,51,255); c=lambda y,t,F,fl:put(d,(W-wid(t,F))/2,y,t,F,fl)
    mk=Image.open('../sam/welcome/img/mark.webp').convert('RGBA').resize((132,132),Image.LANCZOS); n=fnt('F',150); g=Image.open('../logo/DaiFu-light.png'); g=g.resize((round(122*g.width/g.height),122),Image.LANCZOS); w=g.width+132+34; x=(W-w)/2; cm=Image.new('L',(528,528),0); ImageDraw.Draw(cm).ellipse((6,6,521,521),fill=255); mk.putalpha(cm.resize((132,132),Image.LANCZOS)); L.alpha_composite(mk,(int(x),48)); L.alpha_composite(g,(int(x)+166,52))
    c(258,'Напрямую к нужному человеку',fnt('F',74),ink)
    A=np.array(L).astype(np.float32); one=(A[...,2::-1],A[...,3:]/255)
    L=Image.new('RGBA',(W,H),(250,245,233,0)); d=ImageDraw.Draw(L); Q=fnt('G',56,600); w=wid('Зарегистрируйтесь бесплатно',Q)+110; d.rounded_rectangle(((W-w)/2,828,(W+w)/2,932),52,fill=(178,48,36,255)); put(d,(W-w)/2+55,899,'Зарегистрируйтесь бесплатно',Q,(255,250,240,255))
    put(d,(W-wid('daifu.one',fnt('F',84)))/2,1012,'daifu.one',fnt('F',84),(250,245,233,255)); q=fnt('G',28,400); put(d,(W-wid('Люди и истории в ролике вымышлены',q))/2,1058,'Люди и истории в ролике вымышлены',q,(225,228,236,255))
    A=np.array(L).astype(np.float32); return one,(A[...,2::-1],A[...,3:]/255)
def frame(t):
    i=max(j for j,x in enumerate(S) if x['t']<=t+1e-6); f=shot(i,t); t0=S[i]['t']
    if t0 in ARCH and t<t0+.7 and i:
        m,g=arch((t-t0)/.7); f=shot(i-1,t)*(1-m)+f*m; f=f*(1-g*.85)+np.array([150,215,255],np.float32)*g*.85
    elif t0==5 and t<5.7:                      # свет из двери заливает кадр
        q=1-ez(cl((t-5)/.7)); f=cv2.addWeighted(f,1-q,np.full_like(f,(226,246,255)),q,0)
    elif t0 in DIS and t<t0+.6 and i:
        q=ez((t-t0)/.6); f=cv2.addWeighted(shot(i-1,t),1-q,f,q,0)
    f=f.astype(np.float32); g=0
    for k,(a,b,h,u) in enumerate(C):
        if a<=t<=b: q=min(ez(cl((t-a)/.35)),ez(cl((b-t)/.25))); g=(k,q,t-a)
    if g:
        k,q,dt=g; f=f*(1-G*q)+NAVY*(G*q)
    for a,b,sn in P:
        if a<=t<b:
            r,al=phone(sn); q=out3(cl((t-a)/.6)); o=ez(cl((b-t)/.3)); x=int(1390-70-0+ (1-q)*760+(1-o)*760); over(f,r,al,x,int(H/2-al.shape[0]/2-10+6*np.sin((t-a)*1.6)))
    if g:
        r,al=cap(k); y=int((1-out3(cl(dt/.5)))*34); over(f,r,al*q,0,y)
    if t>=90:
        one,two=fin(); q=ez(cl((t-90.6)/.6)); w=np.clip((H*.42-GY)/(H*.3),0,1)[...,None]*.45*q; f=f*(1-w)+np.array([255,247,236],np.float32)*w; over(f,one[0],one[1]*q,0,0)
        q=ez(cl((t-91.6)/.6)); f=f*(1-G*q)+NAVY*(G*q); over(f,two[0],two[1]*q,0,int((1-q)*26))
        z=ez(cl((T-t)/.5)); f*=z
    if 4.6<t<5: q=ez((t-4.6)/.4); f=f*(1-q)+np.array([226,246,255],np.float32)*q
    if t<.4: f=f*ez(t/.4)+255*(1-ez(t/.4))
    return np.clip(f,0,255).astype(np.uint8)
if sys.argv[1]=='still':
    for v in sys.argv[2:]: cv2.imwrite('/tmp/f_%06.2f.jpg'%float(v),cv2.resize(frame(float(v)),(960,540),interpolation=cv2.INTER_AREA))
elif sys.argv[1]=='part':
    a,b,o=int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','%dx%d'%(W,H),'-r','30','-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','tmp_'+o],stdin=subprocess.PIPE)
    for i in range(a,b): p.stdin.write(frame(i/FPS).tobytes())
    p.stdin.close(); assert p.wait()==0; os.replace('tmp_'+o,o)
else: print(T,len(S))
