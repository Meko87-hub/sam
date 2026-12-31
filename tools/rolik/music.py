# Музыка ролика: написана кодом, поэтому права полностью ваши. 120 ударов в минуту, ре мажор
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=44100;T=96.0;N=int(SR*(T+1));rng=np.random.default_rng(7);dry=np.zeros((N,2));wet=np.zeros((N,2))
hz=lambda m:440*2**((m-69)/12)
def add(x,t,g=1,pan=0,w=0.):
    i=int(t*SR); x=x[:max(0,N-i)]; lr=np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*g; y=x[:,None]*lr; dry[i:i+len(x)]+=y*(1-w*.4); wet[i:i+len(x)]+=y*w
def filt(x,f,k='low',o=2): return sosfilt(butter(o,f,k,fs=SR,output='sos'),x)
def piano(m,d,v=1):
    t=np.arange(int(SR*(d+1.4)))/SR; f=hz(m); x=np.zeros_like(t)
    for n in range(1,9):
        fn=f*n*np.sqrt(1+.0004*n*n)
        if fn>9000: break
        x+=np.sin(2*np.pi*fn*t+n)*np.exp(-t*(1.1+.55*n+f/900))/n**1.35
    x+=filt(rng.normal(size=len(t)),2500)*np.exp(-t*90)*.12
    e=np.minimum(1,t/.004)*np.where(t>d,np.exp(-(t-d)*5),1); return x*e*v
def pluck(m,d=.5,v=1):
    f=hz(m);t=np.arange(int(SR*d))/SR; return (np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)*np.exp(-t*12)+.15*np.sin(2*np.pi*f*4*t)*np.exp(-t*30))*np.exp(-t*8)*np.minimum(1,t/.003)*v
def pad(ms,d,cut):
    t=np.arange(int(SR*(d+.8)))/SR; o=np.zeros((len(t),2))
    for m in ms:
        for k,dt in enumerate((-.07,-.025,.03,.075)):
            ph=(hz(m+dt)*t+rng.random())%1; o[:,k%2]+=2*ph-1
    o=np.stack([filt(o[:,c],cut,o=3) for c in(0,1)],1); e=np.minimum(1,t/.5)*np.minimum(1,np.maximum(0,(d+.8-t)/.8)); return o*e[:,None]/len(ms)
def kick():
    t=np.arange(int(SR*.32))/SR; return np.sin(2*np.pi*(48*t+(130/38)*(1-np.exp(-38*t))))*np.exp(-t*11)
def clap():
    t=np.arange(int(SR*.22))/SR; e=sum(np.where(t>=d,np.exp(-(t-d)*(120 if d<.02 else 22)),0) for d in(0,.01,.021)); return filt(filt(rng.normal(size=len(t)),900,'high'),6500)*e*.5
def hat(d=.05): t=np.arange(int(SR*.12))/SR; return filt(rng.normal(size=len(t)),7500,'high')*np.exp(-t/d*2.2)*.5
def riser(d): 
    t=np.arange(int(SR*d))/SR; x=rng.normal(size=len(t)); return (filt(x,1200,'high')*(t/d)**3)*.35
K,CL,HT=kick(),clap(),hat()
CH=[[50,57,62,66],[45,57,61,64],[47,59,62,66],[43,55,59,62]] # D A Bm G
MEL=[[(0,78),(1,81),(2.5,78),(3,76)],[(0,76),(1.5,73),(2,69),(3,73)],[(0,74),(1,78),(2.5,81),(3,83)],[(0,81),(1.5,78),(2,74),(3,76)]]
MEL2=[[(0,86),(.5,85),(1,81),(2,78),(3,81)],[(0,85),(1,81),(1.5,76),(2.5,81),(3,85)],[(0,86),(1,83),(2,78),(3,83)],[(0,83),(.5,81),(1,78),(2,81),(3,85)]]
side=np.ones(N)
def lev(t): return 0 if t<8 else 1 if t<20 else 2 if t<38 else 3 if t<52 else 4 if t<64 else 5 if t<84 else 1 if t<90 else 4 if t<94 else 0
for b in range(48):
    t=b*2.0;L=lev(t);c=CH[b%4]
    if t>=94: c=CH[0]
    p=pad([c[1],c[2],c[3],c[1]+12],2.0,[700,900,1300,1600,2100,2600][L]); i=int(t*SR); p=p[:N-i]; g=[.10,.08,.09,.10,.12,.13][L]; dry[i:i+len(p)]+=p*g*.7; wet[i:i+len(p)]+=p*g*.6
    if t>=94:
        for m in(50,57,62,66,69,74): add(piano(m,2.6,.30),t,1,(m-62)/20,.5)
        add(K,t,.7); continue
    ar=[c[1],c[2],c[3],c[2]+12,c[3],c[2],c[1]+12,c[3]]
    for k,m in enumerate(ar):
        if L<=1: add(piano(m+12 if L==0 else m,.4,.17 if k%2 else .23),t+k*.25+rng.normal()*.004,1,(-.35 if k%2 else .3),.45)
        else: add(pluck(m+12,.5,.10+.015*L),t+k*.25,1,(-.5 if k%2 else .5),.4)
    if L>=2 or (L==1 and t>=8):
        for h,m in MEL[b%4] if L<5 else MEL2[b%4]: add(piano(m,.45,.24 if L<4 else .27),t+h*.5,1,.05,.5)
    if L>=1:
        tt=np.arange(int(SR*1.0))/SR; f=hz(c[0]-12 if c[0]>45 else c[0])
        for h,d in ((0,.9),(1.5,.4),(2,.9),(3.5,.4)) if L>=2 else ((0,1.0),(2,1.0)):
            q=tt[:int(SR*d*.95)]; add(np.tanh(1.6*(np.sin(2*np.pi*f*q)+.3*np.sin(4*np.pi*f*q)))*np.minimum(1,q/.01)*np.minimum(1,(q[-1]-q)/.05),t+h*.5,.17 if L>=2 else .12)
    if L>=2 or (L==1 and 14<=t<84):
        for h in range(4):
            if L==1 and h%2: continue
            add(K,t+h*.5,.5 if L>=2 else .3); j=int((t+h*.5)*SR); n=int(.22*SR); side[j:j+n]=np.minimum(side[j:j+n],.62+.38*np.linspace(0,1,n)**.7)
    if L>=2:
        for h in(1,3): add(CL,t+h*.5,.20 if L<4 else .26,0,.35)
    if L>=3:
        for k in range(8 if L<5 else 16): 
            st=.25 if L<5 else .125; add(HT,t+k*st,(.10 if k%2 else .06)*(1 if L<5 else .8),.3,.1)
for t in(8,20,26,38,52,64,72,90): add(riser(1.0),t-1,.32,0,.4)
x=hat(.9)
for t in(5,8,20,26,38,52,64,72,84,90): 
    q=np.arange(int(SR*1.8))/SR; add(filt(rng.normal(size=len(q)),4500,'high')*np.exp(-q*2.6),t,.10,0,.5)
n=int(SR*2.0);q=np.arange(n)/SR; ir=np.stack([filt(rng.normal(size=n),6000)*np.exp(-q*3.2) for _ in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1)
m=dry*(.5+.5*side[:,None])+rev*.55*side[:,None]; m=np.stack([filt(m[:,c],32,'high') for c in(0,1)],1)
tt=np.arange(N)/SR; m*=np.minimum(1,tt/.3)[:,None]*np.clip((T-tt)/1.2,0,1)[:,None]
env=np.interp(tt,[0,7.6,8,19.6,20,37.6,38,63.6,64,83.4,84,89.6,90,96],[-8,-5,-6,-4,-3,-3,-2,-1,0,0,-6,-4,0,0]); m*=10**(env/20)[:,None]
m=m/np.percentile(np.abs(m),99.9)*.62; m=np.tanh(m*1.02); m=m[:int(SR*T)]
S=np.abs(np.fft.rfft(m[64*SR:84*SR,0]))**2; f=np.fft.rfftfreq(20*SR,1/SR); print('басы/середина/верх, %:',[round(100*S[(f>=a)&(f<b)].sum()/S.sum(),1) for a,b in((30,150),(150,2000),(2000,16000))])
wavfile.write('music.wav',SR,(m*32767).astype(np.int16))
for a,b in((0,8),(8,20),(20,38),(38,64),(64,84),(84,90),(90,96)): print(a,b,'%.1f dB'%(20*np.log10(np.sqrt((m[a*SR:b*SR]**2).mean()))))
