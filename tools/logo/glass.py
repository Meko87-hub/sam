# Логотип DaiFu из стекла. python3 glass.py — все размеры; буквы из открытого шрифта (OFL), стекло считается здесь
import numpy as np,sys
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,label
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
H=lambda s:np.array([int(s[i:i+2],16)/255 for i in (0,2,4)])
def glass(text,font,px=560,track=0,dot=True,bev=.040,deep=False):
    F=ImageFont.truetype(font,px); pad=int(px*.14); xs=[];x=pad
    for c in text: xs.append(x); x+=F.getlength(c)+track*px
    W=int(x-track*px+pad); a,dsc=F.getmetrics(); Hh=int(a+dsc+pad); m=Image.new('L',(W,Hh),0); d=ImageDraw.Draw(m)
    for c,x in zip(text,xs): d.text((x,pad//2),c,font=F,fill=255)
    M=np.asarray(m).astype(float)/255; ball=None
    if dot and 'i' in text:       # точка над i — сфера помощника
        t=Image.new('L',(W,Hh),0); ImageDraw.Draw(t).text((xs[text.index('i')],pad//2),'i',font=F,fill=255); L,n=label(np.asarray(t)>90); 
        k=min(range(1,n+1),key=lambda i:np.where(L==i)[0].mean()); yy,xx=np.where(L==k); cy,cx=yy.mean(),xx.mean(); r=max(np.ptp(yy),np.ptp(xx))/2*1.14; ball=(cx,cy-r*.06,r)
        M=M*(1-gf((L==k).astype(float),0)*1.0); M[L==k]=0
    D=edt(M>.5); B=px*bev; h=np.sqrt(np.clip(1-(1-np.clip(D/B,0,1))**2,0,1))*B; h=gf(h,px*.0045)
    gy,gx=np.gradient(h); nz=1/np.sqrt(1+gx*gx*1.5+gy*gy*1.5); nx,ny=-gx*1.22*nz,-gy*1.22*nz
    Y,X=np.mgrid[0:Hh,0:W]; top=np.where(M.max(1)>.5)[0]; y0,y1=top[0],top[-1]; v=np.clip((Y-y0)/(y1-y0),0,1)[...,None]; u=(X/W)[...,None]
    # тело: прозрачное, светлее сверху, голубее снизу
    up=H('FFFFFF')*(1-S(0,.5,v))+H('CDEBFF')*S(0,.5,v); lo=H('5DB6FF')*(1-S(.5,1,v))+H('D9F6FF')*S(.5,1,v); hz=S(.45,.56,v+.035*np.sin(u*9)); c=up*(1-hz)+lo*hz
    al=np.full((Hh,W,1),.90)-.12*S(.1,.48,v)*(1-hz)
    if deep:   # для светлого фона: то же стекло, но синее
        c=(H('3E8BF0')*(1-S(0,.5,v))+H('1B57C8')*S(0,.5,v))*(1-hz)+(H('0B2F8A')*(1-S(.5,1,v))+H('2A7FE6')*S(.5,1,v))*hz; al=al*0+.97
    # окружение в гранях: свет сверху слева, холодный низ, тонкая радуга
    lit=np.clip(nx*-.55+ny*-.78,-1,1)[...,None]; e=(1-nz)[...,None]; ph=(nx*.9+ny*.6)[...,None]*3.1+u*2.2
    film=.5+.5*np.cos(6.283*(ph*.5+np.array([0,.33,.64]))); film=.55+.45*film*np.array([.85,1,1.05])
    c=c+np.clip(lit,0,1)*.9; c=c*(1-np.clip(-lit,0,1)*.62)+H('2F7FE0')*np.clip(-lit,0,1)*.55; k=np.clip(e*1.5,0,1)*.34; c=c*(1-k)+film*k
    rim=np.exp(-((D-px*.006)/(px*.005))**2)[...,None]; c=c+rim*(.35+.5*np.clip(lit,0,1)); al=np.clip(al+e*.9+rim*.4,0,1)
    spec=np.clip(nx*-.42+ny*-.60+nz*.68,0,1)**42; c=c+spec[...,None]*.7
    A=M[...,None]*al; out=np.dstack([np.clip(c,0,1),A])
    if ball:
        cx,cy,r=ball; dx,dy=(X-cx)/r,(Y-cy)/r; q=np.sqrt(dx*dx+dy*dy); z=np.sqrt(np.clip(1-q*q,0,1)); ba=np.clip((1-q)*r+.5,0,1)
        g=np.clip((dx*.5+dy*.85+1)/2,0,1)[...,None]; b=H('E9FAFF')*(1-S(0,.38,g))+H('63C6FF')*S(0,.38,g); b=b*(1-S(.38,1,g))+H('1B5FD8')*S(.38,1,g); b=b+np.exp(-(((dx+.34)/.26)**2+((dy+.42)/.18)**2))[...,None]*.9+(S(.8,.98,q)*(1-S(.98,1.02,q)))[...,None]*H('BFEBFF')*.5
        ba=ba[...,None]; rgb=out[...,:3]*(1-ba)+np.clip(b,0,1)*ba; out=np.dstack([rgb,np.maximum(out[...,3:],ba)])
    im=Image.fromarray((out*255).astype('uint8'),'RGBA'); 
    # лёгкое свечение позади, чтобы стекло читалось на тёмном
    gl=gf(np.asarray(im.split()[3]).astype(float)/255,px*.022)*(.0 if deep else .30); G=np.dstack([np.full((Hh,W),c_) for c_ in (.36,.70,1.0)]+[gl]); g=Image.fromarray((np.clip(G,0,1)*255).astype('uint8'),'RGBA'); g.alpha_composite(im); bb=Image.fromarray(((np.asarray(g)[...,3]>20)*255).astype('uint8')).getbbox(); return g.crop(bb)
def fit(im,h): return im.resize((round(h*im.width/im.height),h),Image.LANCZOS)
def save(im,h,*paths):
    for p in paths: fit(im,h).save(p,quality=94,alpha_quality=100,method=6)
if __name__=='__main__':
    R='/home/claude/sam/'; f='gloock.ttf'; full=glass('DaiFu',f,560,.034); df=glass('DF',f,560,.03)
    save(full,96,R+'img/daifu.webp',R+'welcome/img/daifu.webp'); save(df,96,R+'img/df.webp')
    m=Image.new('L',(900,700),0); ImageDraw.Draw(m).text((60,20),'DF',font=ImageFont.truetype(f,520),fill=255); w=Image.new('RGBA',m.size,(255,255,255,0)); w.putalpha(m); w=w.crop(m.getbbox()); save(w,120,R+'img/df-white.webp')
    full.save('/home/claude/logo/DaiFu.png'); df.save('/home/claude/logo/DF.png'); d=glass('DaiFu',f,560,.034,deep=True); d.save('/home/claude/logo/DaiFu-light.png'); print(fit(full,96).size,fit(df,96).size)
    s=Image.new('RGB',(1500,640),'#0C1738'); q=fit(full,250); s.paste(q,(20,20),q); q=fit(df,220); s.paste(q,(1020,30),q); b=Image.new('RGB',(1500,310),'#BBD9F2'); s.paste(b,(0,330)); q=fit(d,250); s.paste(q,(20,360),q); s.save('/tmp/w.png')
