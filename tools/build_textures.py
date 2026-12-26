#!/usr/bin/env python3
"""Procedural-noise PBR texture sets (albedo / normal / AO-roughness-metal), all seamless."""
import numpy as np,sys,os
from PIL import Image
from scipy import ndimage as nd
OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True);only=sys.argv[2:]
N=1024
rng=np.random.default_rng(7)
Y,X=np.mgrid[0:N,0:N]/N
def noise(scale,oct=5,gain=.5,ax=1,ay=1,seed=0):
    """periodic gradient noise fbm -> 0..1"""
    r=np.random.default_rng(1000+seed);out=np.zeros((N,N));amp=1
    for o in range(oct):
        fx=max(1,int(scale*ax*2**o));fy=max(1,int(scale*ay*2**o))
        if fx>N//2 or fy>N//2:break
        a=r.random((fy,fx))*2*np.pi;gx,gy=np.cos(a),np.sin(a)
        x,y=X*fx,Y*fy;xi,yi=x.astype(int),y.astype(int);u,v=x-xi,y-yi
        f=lambda t:t*t*t*(t*(t*6-15)+10)
        def d(ix,iy,uu,vv):
            ix%=fx;iy%=fy;return gx[iy,ix]*uu+gy[iy,ix]*vv
        su,sv=f(u),f(v)
        out+=amp*((d(xi,yi,u,v)*(1-su)+d(xi+1,yi,u-1,v)*su)*(1-sv)+(d(xi,yi+1,u,v-1)*(1-su)+d(xi+1,yi+1,u-1,v-1)*su)*sv)
        amp*=gain
    return norm(out)
def norm(a):return (a-a.min())/(a.max()-a.min()+1e-9)
def voro(n,seed=0,jit=1):
    r=np.random.default_rng(seed);p=(np.stack(np.meshgrid(np.arange(n),np.arange(n)),-1).reshape(-1,2)+.5+(r.random((n*n,2))-.5)*jit)/n
    from scipy.spatial import cKDTree
    t=cKDTree(p%1,boxsize=1);d,i=t.query(np.stack([X,Y],-1).reshape(-1,2),k=2)
    return d[:,0].reshape(N,N)*n,d[:,1].reshape(N,N)*n,i[:,0].reshape(N,N),r.random(n*n)
def blur(a,s):return nd.gaussian_filter(a,s,mode='wrap')
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def lerp(a,b,t):return a+(b-a)*t
def col(c):return np.array(c,float).reshape(1,1,3)
def mix(c1,c2,t):return col(c1)+(col(c2)-col(c1))*t[...,None]
def save(name,alb,h,rough,metal=0.,strength=4,size=1024,ao=None):
    if only and name not in only:return
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*N/128*strength;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*N/128*strength
    n=np.stack([-dx,dy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    if ao is None: ao=np.clip(1-3.0*np.clip(blur(h,12)-h,0,1)-1.5*np.clip(blur(h,4)-h,0,1),.25,1)
    orm=np.stack([ao,np.broadcast_to(np.clip(rough,.03,1),h.shape),np.broadcast_to(metal,h.shape)],-1)
    for k,a,q in(('a',alb,84),('n',n*.5+.5,88),('r',orm,82)):
        im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'))
        if size!=N:im=im.resize((size,size),Image.LANCZOS)
        im.save(f'{OUT}/{name}_{k}.webp',quality=q,method=4)
    print(name,flush=True)
fine=noise(64,4,seed=1);med=noise(12,6,seed=2);big=noise(3,6,seed=3);stain=ss(.5,.8,noise(4,6,.6,seed=4))
def grid(nx,ny,gap,offset=0,round_=.0):
    row=np.floor(Y*ny).astype(int);x=X*nx+(row%2)*offset;cx=np.floor(x).astype(int)%nx;u,v=x%1,Y*ny%1
    d=np.minimum(np.minimum(u,1-u)/nx,np.minimum(v,1-v)/ny)*N
    r=np.random.default_rng(5).random((ny,nx));return ss(gap*.5,gap*.5+6,d),r[row%ny,cx],cx,row,d
# --- bathhouse tile
m,r,_,_,d=grid(8,8,7);h=m*.5+m*(fine*.015)+r*.03*m
wear=ss(.55,.9,med)
a=mix((.80,.86,.84),(.55,.77,.78),(r>.62)*1.)*(0.9+.12*r)[...,None];a=a*m[...,None]+mix((.36,.33,.28),(.55,.52,.46),fine)*(1-m[...,None]);a*=(1-.22*stain*(1-m*.6))[...,None]
save('tile',a,h,lerp(.85,.12+.18*wear+.1*fine,m),strength=5)
# blue mosaic pool
m,r,_,_,d=grid(32,32,5);h=m*.35+r*.06*m
pal=np.array([(.03,.27,.42),(.05,.42,.55),(.12,.58,.66),(.75,.86,.84),(.02,.18,.34)]);a=pal[(r*4.999).astype(int)]*(0.85+.3*fine[...,None]);a=a*m[...,None]+.62*(1-m[...,None])*col((1,.97,.9))
save('mosaic',a,h,lerp(.8,.15+.1*fine,m),strength=4)
# plaster
cr=ss(.02,.0,np.abs(noise(5,6,.6,seed=9)-.5))*ss(.5,.7,noise(3,3,seed=10))
h=med*.25+fine*.12-cr*.25;a=mix((.72,.60,.46),(.86,.76,.60),med)*(1-.25*stain-.4*cr)[...,None]
save('plaster',a,h,.82+.12*fine,strength=2.2)
# brick
m,r,_,row,d=grid(8,16,9,.5);e=ss(.35,.6,noise(20,4,seed=11));h=m*(.55+.12*r+.15*fine+.08*e)+.12*fine
a=mix((.36,.13,.09),(.62,.27,.17),r)*(.7+.5*med)[...,None];a=a*m[...,None]+mix((.45,.42,.38),(.62,.59,.54),fine)*(1-m[...,None]);a*=(1-.3*stain)[...,None]
save('brick',a,h,.78+.15*fine,strength=5)
# wood planks
m,r,cx,row,d=grid(8,2,6,0);g=noise(5,6,.55,ax=8,ay=1,seed=12);ring=np.sin((g*9+X*8*6+r*20+noise(2,3,ax=2,seed=13)*7)*2*np.pi)*.5+.5
ring=ring if True else g;h=m*(.4+.1*r)+m*(.06*ring+.1*noise(8,5,ax=12,ay=1,seed=14))
a=mix((.28,.15,.07),(.60,.38,.20),.55*ring+.45*g)*(.75+.45*r)[...,None]*lerp(.25,1,m)[...,None]*(1-.2*stain)[...,None]
save('wood',a,h,.5+.3*g,strength=5)
# concrete
v1,v2,vi,vr=voro(24,3);pits=ss(.16,.05,v1)*(vr[vi]>.75);h=med*.2+fine*.12-pits*.3
a=mix((.38,.38,.37),(.60,.59,.56),.6*med+.4*fine)*(1-.35*stain-.4*pits)[...,None]
save('concrete',a,h,.75+.2*fine-.15*stain,strength=2.5)
# painted metal w/ chips
scr=ss(.75,.9,noise(3,5,.7,ax=1,ay=22,seed=15));chip=ss(.72,.76,noise(9,6,.6,seed=16))
h=.4-.18*chip+fine*.02-.03*scr+.03*med;a=np.ones((N,N,3))*.8*(.92+.12*med)[...,None];a=lerp(a,mix((.24,.13,.08),(.45,.26,.16),fine),chip[...,None]);a*=(1-.18*stain)[...,None]
save('metal',a,h,lerp(.33+.2*med+.2*scr,.8,chip),lerp(.75,.35,chip),strength=3)
# gun metal brushed
b=noise(4,6,.7,ax=1,ay=40,seed=17);h=b*.05+fine*.05;save('gunmetal',mix((.52,.53,.55),(.70,.70,.72),b),h,.28+.25*b+.12*med,.95,strength=2,size=512)
# polymer (stippled)
v1,_,_,_=voro(90,5);h=ss(.5,.1,v1)*.12;save('polymer',np.ones((N,N,3))*(.82+.15*med)[...,None],h,.55+.2*med,0.,strength=3,size=512)
# grass ground
b1=noise(60,3,ax=1,ay=.35,seed=18);b2=noise(60,3,ax=.35,ay=1,seed=19);bl=np.maximum(b1,b2);h=bl*.4+med*.2
a=mix((.09,.16,.03),(.34,.46,.12),ss(.35,.8,bl))*(.7+.55*med)[...,None];a=lerp(a,mix((.40,.36,.14),(.50,.44,.2),bl),(ss(.62,.85,big)*.5)[...,None])
save('grass',a,h,.9,strength=5)
# dirt path w/ pebbles
v1,v2,vi,vr=voro(26,8);peb=ss(.42,.2,v1)*(vr[vi]>.45);h=med*.2+fine*.12+peb*.3
a=mix((.30,.20,.12),(.50,.37,.24),med)*(.8+.3*fine)[...,None];a=lerp(a,mix((.42,.39,.35),(.66,.62,.56),vr[vi]),(peb*.9)[...,None]);save('dirt',a,h,.9-.2*peb,strength=5)
# flagstone
v1,v2,vi,vr=voro(7,21);e=v2-v1;m=ss(.05,.14,e);h=m*(.45+.12*vr[vi]+.12*med+.06*fine);a=mix((.40,.39,.36),(.62,.58,.50),vr[vi])*(.72+.45*med)[...,None];moss=ss(.5,.75,noise(6,5,seed=22))*(1-m*.7)
a=a*lerp(.42,1,m)[...,None];a=lerp(a,mix((.10,.17,.05),(.22,.30,.10),fine),moss[...,None]*.9);save('stone',a,h,.72+.2*fine,strength=5)
# asphalt, with a puddle mask living in roughness
v1,_,vi,vr=voro(110,31);ag=ss(.6,.2,v1)*vr[vi];pud=ss(.56,.66,noise(4,4,.45,seed=32));h=(ag*.2+fine*.08)*(1-pud*.96)+.06*(1-pud)
a=mix((.05,.05,.055),(.17,.17,.18),ag*.7+fine*.3)*(1-.45*pud)[...,None];save('asphalt',a,h,lerp(.82,.04,pud),strength=5)
# checker diner floor
cx=(np.floor(X*8)+np.floor(Y*8))%2;m,_,_,_,_=grid(8,8,3);a=mix((.06,.05,.06),(.86,.82,.74),cx)*(.88+.16*med)[...,None]*lerp(.4,1,m)[...,None];save('checker',a,m*.2+fine*.01,.14+.25*ss(.5,.9,med)+.1*stain,strength=3)
# hedge leaves
lay=np.zeros((N,N));ca=np.zeros((N,N))
for k in range(4):
    v1,v2,vi,vr=voro(22+6*k,40+k);l=ss(.0,.5,v2-v1)*(.4+.6*vr[vi]);t=l>lay;lay=np.where(t,l,lay);ca=np.where(t,vr[vi],ca)
a=mix((.03,.09,.02),(.26,.42,.10),lay)*(.7+.6*ca)[...,None];save('hedge',a,lay*.7,.6+.25*(1-lay),strength=6)
# carpet / fabric
w=(np.sin(X*2*np.pi*128)*np.sin(Y*2*np.pi*128))*.5+.5;h=w*.15+fine*.15;save('fabric',np.ones((N,N,3))*(.72+.2*w+.12*med)[...,None],h,.95,strength=3,size=512)
# roof shingle
m,r,_,row,d=grid(8,12,5,.5);v=(Y*12)%1;h=m*(.2+.5*v)+.08*fine;a=mix((.30,.10,.07),(.52,.22,.14),r)*(.65+.45*med)[...,None]*lerp(.4,1,m)[...,None];save('roof',a,h,.8,strength=4)
# goober hide: pores + soft wrinkles (neutral, tinted in game)
v1,v2,vi,vr=voro(48,51);pore=ss(.0,.22,v2-v1);wr=noise(7,5,.5,ax=1,ay=3,seed=52);h=pore*.16+wr*.12+fine*.04;sp=ss(.62,.7,noise(9,3,seed=53))
a=np.ones((N,N,3))*(.84+.12*med-.10*(1-pore))[...,None];save('hide',a,h,.42+.25*wr+.1*(1-pore),strength=3)
# cardboard
f=np.sin(Y*2*np.pi*80)*.5+.5;h=f*.05+med*.1+fine*.05;save('cardboard',mix((.48,.33,.19),(.64,.47,.29),.6*med+.4*fine)*(1-.2*stain)[...,None],h,.88,strength=2,size=512)
# masks shipped raw: caustics + ripples normal + fog noise
if not only:
    def caus(s):
        a=0
        for k in range(3):
            v1,v2,_,_=voro(7+k*3,60+s+k);a=a+np.exp(-(v2-v1)*9)*(1/(1+k*.6))
        return norm(a)**1.6
    Image.fromarray((caus(0)*255).astype('uint8')).resize((512,512),3).save(OUT+'/caustics.webp',quality=85)
    h=noise(5,5,.5,seed=70);dx=(np.roll(h,-1,1)-np.roll(h,1,1))*N/6;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*N/6;n=np.stack([-dx,-dy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    Image.fromarray(((n*.5+.5)*255).astype('uint8')).resize((512,512),3).save(OUT+'/ripple_n.webp',quality=90)
    Image.fromarray(np.stack([(noise(4,5,seed=80+i)*255).astype('uint8') for i in range(3)],-1)).resize((256,256),3).save(OUT+'/noise.webp',quality=90)
