"""Three arenas. Each is 180-degree symmetric so both teams get the same deal.
Writes <map>.glb (merged by material, UV0 = world-scale box map, UV1 = lightmap),
<map>_lm.webp (baked sky + bounce light) and <map>.json (colliders, spawns, props...)."""
import sys,os,json;sys.path.insert(0,os.path.dirname(__file__))
from bl import *
import weapons_lib as wl, numpy as np
from PIL import Image
OUT,SHOT,NAME=sys.argv[-3:];TEX=os.path.join(OUT,'../tex');pi=math.pi
SC=dict(tile=2,mosaic=2,plaster=4,brick=2.2,wood=2.2,concrete=4,metal=2.5,grass=3,dirt=4,stone=3.2,asphalt=7,checker=2,hedge=1.6,roof=2.4,fabric=1.2,cardboard=1,rubber=1,polymer=1,chrome=1,glow=1,ceramic=1,candy=1,gunmetal=1,leaf=1,glass=1,bark=1.5)
class Map:
    def __init__(s,**k):s.o=[];s.col=[];s.d=dict(k,spawns=[],props=[],tramps=[],pickups=[],flags={},lights=[],shafts=[]);s.sg=1
    def tr(s,p):return (p[0]*s.sg,p[1]*s.sg,p[2])
    def rz(s,r):return r+(pi if s.sg<0 else 0)
    def add(s,o):s.o.append(o);return o
    def j3(s,p):p=s.tr(p);return [round(p[0],3),round(p[2],3),round(-p[1],3)]
    def collide(s,t,p,rot,**k):
        q=Euler(rot).to_quaternion();P=s.tr(p);s.col.append(dict(t=t,p=[round(P[0],4),round(P[2],4),round(-P[1],4)],q=[round(v,5) for v in(q.x,q.z,-q.y,q.w)],**k))
    def box(s,size,loc,m,rot=(0,0,0),bevel=.03,col=True,vis=True,seg=2):
        rot=(rot[0],rot[1],s.rz(rot[2]))
        if col:s.collide('box',loc,rot,h=[size[0]/2,size[2]/2,size[1]/2])
        if vis:return s.add(box('b',size,s.tr(loc),m,rot,bevel=min(bevel,min(size)*.3),seg=seg))
    def cyl(s,r,h,loc,m,r2=None,col=True,n=28,bevel=.03,axis='z'):
        if col:s.collide('cyl',loc,(0,0,0) if axis=='z' else ((0,pi/2,0) if axis=='x' else(pi/2,0,0)),r=r if r2 is None else max(r,r2),h=h/2)
        return s.add(cyl('c',r,h,s.tr(loc),m,axis=axis,r2=r2,n=n,bevel=bevel))
    def lathe(s,prof,loc,m,n=28,axis='z'):
        L=s.tr(loc);return s.add(lathe('l',prof,L,m,axis,n))
    def ball(s,r,loc,m,scale=(1,1,1),col=True,rot=(0,0,0)):
        if col:s.collide('ball',loc,(0,0,0),r=r*min(scale))
        return s.add(sph('s',r,s.tr(loc),m,scale,(rot[0],rot[1],s.rz(rot[2])),u=24 if r>.6 else (16 if r>.25 else 10),v=14 if r>.6 else (10 if r>.25 else 6)))
    def ramp(s,a,b,w,m,steps=0,t=.25,side=None):
        """slope from a (low) to b (high), points on the walking surface, along x or y"""
        A,B=V(a),V(b);d=B-A;run=math.hypot(d.x,d.y);yaw=math.atan2(d.y,d.x);pitch=math.atan2(d.z,run);L=d.length;up=V((-math.sin(pitch)*math.cos(yaw),-math.sin(pitch)*math.sin(yaw),math.cos(pitch)));c=(A+B)/2-up*t/2
        s.collide('box',c,(0,-pitch,s.rz(yaw)),h=[L/2,t/2,w/2])
        if steps:
            for i in range(steps):
                f=(i+.5)/steps;p=A+d*f;z=A.z+d.z*(i+1)/steps;h=max(.18,z-A.z+.0) if side=='solid' else d.z/steps+.12;s.box((run/steps+.03,w,h),(p.x,p.y,z-h/2-.02),m,(0,0,yaw),bevel=.02,col=False)
        else:s.add(box('r',(L,w,t),s.tr(c),m,(0,-pitch,s.rz(yaw)),bevel=.03))
    def text(s,t,size,loc,m,rz=0,depth=.03):s.add(text('t',t,size,s.tr(loc),m,rot=(pi/2,0,s.rz(rz)),depth=depth))
    def tube(s,pts,r,m,n=10):s.add(tube('u',[s.tr(p) for p in pts],r,m,n=n))
    def torus(s,R,r,loc,m,axis='z'):s.add(torus('o',R,r,s.tr(loc),m,axis=axis))
    def duck(s,loc,sz,yaw=0):
        r=wl.duck(None,s.tr(loc),sz);r.rotation_euler=(0,0,s.rz(yaw));bpy.context.view_layer.update()
        for o in tree(r):
            if o.type=='MESH':o.data.transform(o.matrix_world);o.parent=None;o.matrix_world=Matrix();s.add(o)
        c=V(loc);R=Matrix.Rotation(yaw,3,'Z');s.collide('ball',c+V((0,0,-.05*sz)),(0,0,0),r=.40*sz);h=c+R@V((0,.34*sz,.42*sz));s.collide('ball',h,(0,0,0),r=.30*sz);b=c+R@V((0,-.3*sz,-.05*sz));s.collide('ball',b,(0,0,0),r=.3*sz)
    def spawn(s,p,yaw):s.d['spawns'].append(dict(p=s.j3(p),yaw=round(yaw+(pi if s.sg<0 else 0),3),team=0 if s.sg>0 else 1))
    def prop(s,t,p,yaw=0):s.d['props'].append(dict(t=t,p=s.j3(p),yaw=round(s.rz(yaw),2)))
    def tramp(s,p,v):v=(v[0]*s.sg,v[1]*s.sg,v[2]);s.d['tramps'].append(dict(p=s.j3(p),v=[v[0],v[2],-v[1]]))
    def food(s,p):s.d['pickups'].append(s.j3(p))
    def flag(s,p):s.d['flags'][0 if s.sg>0 else 1]=s.j3(p)
    def light(s,p,c,i,r):s.d['lights'].append(dict(p=s.j3(p),c=c,i=i,r=r))
    def both(s,f):
        for g in(1,-1):s.sg=g;f()
        s.sg=1
# yaw convention for spawns: 0 looks toward +Y in Blender (three: -Z); positive = counter-clockwise
E_=pi/2*-1   # face +X
def baths():
    m=Map(title='Soggy Bottom Baths',blurb='Est. 74 AD. Last cleaned 74 AD.',sun=dict(dir=[-.42,.80,.34],c='#ffe2b0',i=4.6),sky=['#7db4dd','#e9dcc0','#8a7a66'],skyI=1.15,fog=dict(c='#b9c8c2',d=.012,h=.10,base=0,sun=.55),exposure=1.0,music='round1',surface='stone',water=dict(y=-.32,rect=[-9,9,-6,6],c='#1a8f96'),bounds=[23,16],kill=-6)
    HX,HY,H=22,15,8.6
    # floor around pool
    for a in((( -HX,-9),(-HY,HY)),((9,HX),(-HY,HY)),((-9,9),(6,HY)),((-9,9),(-HY,-6))):
        (x0,x1),(y0,y1)=a;m.box((x1-x0,y1-y0,1.6),((x0+x1)/2,(y0+y1)/2,-.8),'tile#f4efe4',bevel=0)
    m.box((18.4,12.4,.4),(0,0,-1.5),'mosaic#ffffff',bevel=0)                                   # pool bed at -1.3
    for x in(-1,1):m.box((.06,12,1.32),(x*8.99,0,-.68),'mosaic#ffffff',bevel=0,col=False)
    for y in(-1,1):m.box((18,.06,1.32),(0,y*5.99,-.68),'mosaic#ffffff',bevel=0,col=False)
    for x in(-1,1):m.box((.5,12.9,.14),(x*9.15,0,.04),'stone#e8dcc4',bevel=.05,col=False)
    for y in(-1,1):m.box((18.4,.5,.14),(0,y*6.2,.047),'stone#e8dcc4',bevel=.05,col=False)
    # outer walls + roof ring with a big skylight
    for x in(-1,1):m.box((.8,2*HY+1.6,H),(x*(HX+.4),0,H/2),'plaster#f1dcb8',bevel=0)
    for y in(-1,1):m.box((2*HX,.8,H),(0,y*(HY+.4),H/2),'plaster#f1dcb8',bevel=0)
    for x in(-1,1):m.box((9.5,2*HY,.5),(x*17.25,0,H+.25),'plaster#e2c79c',bevel=0)
    for y in(-1,1):m.box((25,7,.5),(0,y*11.5,H+.25),'plaster#e2c79c',bevel=0)
    for x in range(-10,11,5):m.box((.45,16.6,.6),(x,0,H-.15),'wood#8a5a34',col=False)
    for y in(-1,1):m.box((25,.5,.7),(0,y*8.1,H-.2),'stone#e6d8bd',col=False)
    def side():
        # dado of tiles + cornice on this half's walls
        m.box((.10,30,1.5),(-21.95,0,.75),'mosaic#ffffff',col=False,bevel=0);m.box((44,.10,1.5),(0,-14.95,.75),'mosaic#ffffff',col=False,bevel=0)
        # changing-room wall with three doors
        for y0,y1 in((-15,-11.4),(-8.6,-1.9),(1.9,8.6),(11.4,15)):m.box((.7,y1-y0,4.2),(-15.5,(y0+y1)/2,2.1),'plaster#f6e6c6')
        m.box((.72,30,1.0),(-15.5,0,4.7),'plaster#f6e6c6')
        m.box((1.0,30,.25),(-15.5,0,5.3),'stone#e8dcc4');
        for y in(-10,0,10):
            w=2.8 if y else 3.8;m.box((.9,w+.3,.22),(-15.5,y,4.12),'wood#8a5a34',col=False)
        # galleries (z 3.4) along the long wall, stairs at each end
        m.box((22,3.4,.35),(0,-13.3,3.22),'stone#d8c7a6');m.box((22.2,.35,.5),(0,-11.55,3.2),'stone#efe4cd',col=False)
        for x in(-9.5,-5.7,-1.9,1.9,5.7,9.5):column(m,(x,-11.75,0),3.05,.30)
        for x in(-7.6,-3.8,3.8,7.6):m.box((3.0,.16,.9),(x,-11.68,3.85),'plaster#f6e6c6',bevel=.04)
        m.ramp((-14.9,-13.3,0),(-10.9,-13.3,3.4),2.6,'stone#d8c7a6',steps=11,side='solid');m.box((4.0,.25,1.2),(-12.9,-11.9,.6),'plaster#f6e6c6')
        # pool steps + corner columns to the roof
        m.ramp((-6.2,3.6,-1.3),(-9.0,3.6,0),3.0,'tile#e8f2f0',steps=6,side='solid')
        for y in(-7.4,7.4):column(m,(-10.6,y,0),H-.4,.52)
        # cover: bath tub, benches, planters, towel shelves
        tub(m,(-12.6,3.4,0),0);m.box((2.6,.7,.45),(-12.8,-4.6,.225),'stone#e8dcc4');m.box((1.0,3.4,1.15),(-12.2,8.6,.575),'tile#9fd6d2');m.box((.9,3.3,.35),(-12.2,8.6,1.28),'hedge#ffffff',bevel=.12,col=False)
        m.box((3.4,.8,1.1),(-4.5,-8.6,.55),'tile#9fd6d2');m.box((3.3,.7,.3),(-4.5,-8.6,1.2),'hedge#ffffff',bevel=.1,col=False)
        m.box((1.2,2.6,1.9),(-18.0,4.8,.95),'wood#c79a68');m.box((1.2,2.6,1.9),(-18.0,-4.8,.95),'wood#c79a68')
        for i in range(3):m.box((.9,.6,.13),(-18,4.1+i*.7,1.97+.0*i),('fabric#e86a5c','fabric#f2efe6','fabric#57b7b0')[i],bevel=.05,col=False)
        for y in(-13,13):m.box((2.4,1.0,.45),(-20,y*1.0,.225),'wood#c79a68')
        for i,y in enumerate((-8.4,8.4)):lamp(m,(-15.05,y,3.2),'#ffb45c');m.light((-14.6,y,3.1),'#ff9d42',9,8)
        m.light((-19,0,3.6),'#ffb870',12,10);m.ball(.28,(-19,0,3.9),'glow#ffd9a0',col=False);m.tube([(-19,0,8.6),(-19,0,4.1)],.02,'chrome#b98a3c')
        # wall art: suspicious bathing rules
        m.text('NO RUNNING',.62,(-21.88,0,4.2),'mosaic#1d5e78',rz=pi/2);m.text('(SPRINTING OK)',.30,(-21.88,0,3.6),'mosaic#1d5e78',rz=pi/2)
        for y in(-6,6):m.torus(.9,.12,(-21.9,y,4),'chrome#b98a3c',axis='x')
        for i,(x,y,yw) in enumerate(((-20,-9,0),(-20,9,0),(-20.4,-2,0),(-20.4,2,0),(-17.2,-12,0),(-17.2,12,0))):m.spawn((x,y,.02),E_)
        m.flag((-19.2,0,0));m.food((-13,-13.6,0));m.food((-6,13.6,3.45));m.tramp((-10.8,0,0),(5.0,0,12.0))
        for t,x,y in(('p_crate',-13.2,10.9),('p_crate',-13.1,-9.0),('p_barrel',-9.9,-9.4),('p_duck',-3.5,3.0),('p_ball',-6,8.8),('p_gnome',-16.6,3.0),('p_barrel',-19,-13),('p_duck',-6,-3.2),('p_melon',-2.4,-13.4),('p_stool',-13.6,6.4)):m.prop(t,(x,y,.6 if t!='p_melon' else 3.8))
        m.d['shafts'].append(dict(p=m.j3((-4,0,8.4)),w=5,l=13))
    m.both(side)
    # central bridge and the holy duck
    m.box((3.0,23.3,.3),(0,0,3.24),'wood#b98652');[m.box((.12,23.2,.12),(x,0,4.25),'chrome#b98a3c',col=False) for x in(-1.42,1.42)]
    for y in(-9.6,-4.8,4.8,9.6):
        for x in(-1.42,1.42):m.box((.12,.12,1.0),(x,y,3.8),'chrome#b98a3c',col=False)
    for x in(-1.42,1.42):
        for y in(-7,7):m.box((.08,4.6,.75),(x,y,3.8),'wood#8a5a34',bevel=.02)
    m.cyl(1.5,1.5,(0,0,-.75),'stone#e8dcc4');m.duck((0,0,.75),1.9,.6)
    m.food((0,0,3.45));return m
def column(m,p,h,r,mt='stone#f0e6d2'):
    m.collide('cyl',(p[0],p[1],p[2]+h/2),(0,0,0),r=r*1.05,h=h/2)
    m.lathe([(0,0),(r*1.45,0),(r*1.45,r*.35),(r*1.25,r*.42),(r*1.3,r*.62),(r*1.05,r*.8),(r,r*1.1),(r*.88,h-r*1.2),(r*.95,h-r*1.1),(r*1.2,h-r*.7),(r*1.4,h-r*.5),(r*1.4,h),(0,h)],p,mt,n=20)
def tub(m,p,yaw):
    x,y,z=p;m.collide('box',(x,y,z+.45),(0,0,0),h=[.65,.45,1.25])
    m.lathe([(0,.12),(.62,.12),(.78,.3),(.86,.8),(.92,.86),(.86,.90),(.80,.84),(.70,.35),(.0,.28)],p,'ceramic#f7f4ec');o=m.o[-1]
    c=V(m.tr(p))
    for v in o.data.vertices:v.co.y=c.y+(v.co.y-c.y)*1.45
    for a in(-1,1):
        for b in(-1,1):m.ball(.11,(x+a*.45,y+b*.7,.10),'chrome#b98a3c',col=False)
    o=m.lathe([(0,.70),(.80,.70)],p,'glow#d8f6ff',n=24)
    for v in o.data.vertices:v.co.y=c.y+(v.co.y-c.y)*1.45
    for i in range(7):m.ball(.12+.05*(i%3),(x-.4+.13*i,y-.7+.24*((i*3)%6),.74),'candy#ffffff',col=False)
def lamp(m,p,c):m.ball(.16,p,'glow'+c,col=False);m.box((.10,.12,.4),(p[0]-.15*1,p[1],p[2]-.15),'chrome#b98a3c',col=False)
def garden():
    m=Map(title="Gnome Man's Land",blurb='The gnomes were here first. They are taking notes.',sun=dict(dir=[-.62,.46,.42],c='#fff0d6',i=4.6),sky=['#4a8fdc','#e4ecee','#5c6b3a'],skyI=1.05,fog=dict(c='#cfdbe0',d=.008,h=.12,base=0,sun=.6),exposure=1.0,music='round2',surface='grass',bounds=[25,18],kill=-6,grass=True)
    m.box((50,36,1),(0,0,-.5),'grass#ffffff',bevel=0)
    def path(x0,y0,x1,y1,w=2.6):
        m.k=getattr(m,'k',0)+1;L=math.hypot(x1-x0,y1-y0);m.box((L,w,.05),((x0+x1)/2,(y0+y1)/2,.008+.003*(m.k%6)),'stone#e9dcc3',(0,0,math.atan2(y1-y0,x1-x0)),bevel=.01,col=False)
    m.cyl(5.2,.05,(0,0,.032),'stone#e9dcc3',col=False,n=40)
    def side():
        m.box((1.4,37.4,5.2),(-25.2,0,2.6),'hedge#ffffff',bevel=.25);m.box((52,1.4,5.2),(0,-18.2,2.57),'hedge#ffffff',bevel=.25)
        for i in range(9):m.ball(1.0,(-25.2,-16+i*4,5.2),'hedge#ffffff',(1,1.4,.7),col=False)
        for i in range(12):m.ball(1.0,(-22+i*4,-18.2,5.2),'hedge#ffffff',(1.4,1,.65),col=False)
        path(-20,0,-5,0,3.0);path(-14,0,-14,-12,2.4);path(-14,-12,2,-12,2.4)
        # shed base: deck, walls, pitched roof
        m.box((7.5,9,.5),(-20.2,0,.25),'wood#c08a55');m.ramp((-15.2,0,0),(-16.45,0,.5),3.2,'wood#c08a55')
        m.box((.25,9,3.6),(-23.8,0,2.3),'wood#a35a45')
        for y in(-1,1):m.box((5.2,.25,3.6),(-21.2,y*4.4,2.3),'wood#a35a45')
        for y in(-4.4,-2.1,2.1,4.4):m.box((.3,.3,3.6),(-18.6,y,2.3),'wood#f1e6d2')
        m.box((.2,2.2,1.0),(-18.6,-3.25,1.0),'wood#a35a45');m.box((.2,2.2,1.0),(-18.6,3.25,1.0),'wood#a35a45')
        for y in(-1,1):
            a=.52;m.box((6.4,5.9,.22),(-21,y*2.45,5.05),'roof#ffffff',(-y*a,0,0),bevel=.03)
        m.box((6.5,.4,.3),(-21,0,6.5),'wood#f1e6d2',col=False);m.text('GNOME HQ' if m.sg>0 else 'ALSO GNOME HQ',.55 if m.sg>0 else .42,(-18.42,0,4.35),'wood#f1e6d2',rz=pi/2)
        m.box((.16,8.6,.8),(-18.55,0,4.35),'wood#8d4a38',col=False)
        m.box((2.2,.9,1.1),(-22.4,3.2,1.05),'wood#c79a68');m.cyl(.35,.7,(-22.4,-3.2,.85),'ceramic#c4673c',r2=.45)
        # giant flower pots as cover / climbing
        pot(m,(-10.4,4.2,0),1.35,1.5,'#ff5fa8');pot(m,(-8.6,-7.2,0),1.1,1.25,'#f6c916');pot(m,(-16,12.8,0),1.5,1.8,'#7a6cff')
        # hedge maze chunks
        for (x,y,sx,sy) in((-10,-3.6,.9,3.6),(-6.6,8.0,4.6,.9),(-12.4,9.0,.9,3.4),(-4.2,-9.2,.9,3.0),(-17.2,-8.4,3.6,.9),(-6.6,13.6,.9,4.4),(-1.5,-5.6,2.8,.9)):m.box((sx,sy,2.1),(x,y,1.05),'hedge#ffffff',bevel=.14,seg=3)
        # colossal picnic table: the high ground, with a bench step and a plank ramp
        tx,ty=-3.0,14.0
        m.box((8.0,3.6,.22),(tx,ty,2.7),'wood#c98f58')
        for x in(-3.2,3.2):
            for y in(-1.2,1.2):m.box((.3,.3,2.6),(tx+x,ty+y,1.3),'wood#a87546')
        m.box((8.0,.9,.2),(tx,ty-2.7,1.3),'wood#c98f58');[m.box((.25,.7,1.2),(tx+x,ty-2.7,.6),'wood#a87546') for x in(-3,3)]
        m.ramp((tx+8.3,ty,0),(tx+4.0,ty,2.8),1.6,'wood#c98f58');m.ramp((tx-4.6,ty-6.2,0),(tx-3.0,ty-3.1,1.4),1.3,'wood#c98f58')
        m.lathe([(0,0),(.55,0),(.6,.1),(.6,.9),(.56,.95),(.5,.9),(.5,.15),(0,.15)],(tx-1.8,ty+.4,2.81),'ceramic#f7f4ec');m.collide('cyl',(tx-1.8,ty+.4,3.28),(0,0,0),r=.6,h=.475);m.torus(.32,.08,(tx-1.8+.72,ty+.4,3.3),'ceramic#f7f4ec',axis='y')
        m.lathe([(0,.72),(.52,.72)],(tx-1.8,ty+.4,2.81),'glow#5a2c10',n=20)
        m.lathe([(0,0),(.7,0),(1.0,.08),(1.02,.12),(.7,.08),(0,.06)],(tx+1.6,ty-.2,2.81),'ceramic#9fd6d2');m.box((.9,.9,.34),(tx+1.6,ty-.2,3.05),'bread#d99a4e',(0,0,.4),bevel=.1);
        # mushrooms: trampolines with a cap
        m.lathe([(0,0),(.34,0),(.28,.5),(.30,.9),(0,.9)],(-13.2,-14.6,0),'ceramic#f3e6cf',n=20);m.lathe([(0,1.55),(.5,1.48),(.95,1.2),(1.15,.85),(1.05,.78),(0,.86)],(-13.2,-14.6,0),'ceramic#d8322c');m.collide('cyl',(-13.2,-14.6,.6),(0,0,0),r=1.0,h=.6)
        for i in range(6):a=i*1.05;m.ball(.17,(-13.2+.72*math.cos(a),-14.6+.72*math.sin(a),1.36),'ceramic#fff6e6',(1,1,.4),col=False)
        m.tramp((-9.4,-13.6,0),(0,0,12.5));m.tramp((-9.0,1.1,0),(3.6,0,11.6))
        # monument to a gnome
        gnome(m,(-20.5,-13.6,0),2.2,-.8)
        # log tunnel
        m.box((3.8,.35,1.9),(3.4,-9.1,.95),'wood#7a4d2a');m.box((3.8,.35,1.9),(3.4,-11.3,.95),'wood#7a4d2a');m.box((3.8,2.6,.35),(3.4,-10.2,2.05),'wood#7a4d2a',bevel=.14)
        for i,(x,y) in enumerate(((-22,-1.5),(-22,1.5),(-20,-2.6),(-20,2.6),(-17,-13),(-17,8))):m.spawn((x,y,.52 if abs(y)<4 else .02),E_)
        m.flag((-20.6,0,.5));m.food((tx,ty,2.85));m.food((-15,-10.2,0));
        for t,x,y,z in(('p_crate',-12,-9.8,.6),('p_gnome',-8,-2,.5),('p_gnome',-11,12.6,.5),('p_barrel',-14.6,5.2,.6),('p_ball',-3.8,4.8,.6),('p_melon',-5,14.4,3.2),('p_melon',-15.6,-5.4,.4),('p_crate',-18.8,9.6,.6),('p_cone',-7.4,-10.8,.6),('p_barrel',-22,-9,.6),('p_duck',-2.4,8.8,.6)):m.prop(t,(x,y,z))
        rocks(m,[(-23,14,1.0),(-22,15.4,.7),(-23,-7,.7),(-9,16.4,.6),(11,-16.2,.7)])
        fence(m,-7.5,-15.6,2.4,0)
    m.both(side)
    # fountain of poor taste
    m.lathe([(0,0),(3.0,0),(3.05,.55),(2.9,.62),(2.7,.55),(2.65,.2),(0,.2)],(0,0,0),'stone#efe4cd',n=40);m.collide('cyl',(0,0,.3),(0,0,0),r=3.0,h=.3)
    m.d['water']=dict(y=.48,rect=[-2.7,2.7,-2.7,2.7],round=2.68,c='#2f8f8a',decor=True)
    column(m,(0,0,.2),1.5,.42);gnome(m,(0,0,1.7),2.4,0);m.food((0,-4.2,0));return m
def pot(m,p,r,h,fc):
    x,y,z=p;m.lathe([(0,0),(r*.72,0),(r*.95,h*.78),(r*1.08,h*.78),(r*1.1,h),(r*.95,h),(r*.92,h*.88),(0,h*.88)],p,'ceramic#c4673c',n=32);m.collide('cyl',(x,y,h/2),(0,0,0),r=r*.98,h=h/2);m.lathe([(0,h*.885),(r*.93,h*.885)],p,'dirt#ffffff',n=24)
    for i in range(3):
        a=i*2.1+x;bx,by=x+r*.45*math.cos(a),y+r*.45*math.sin(a);H=h+1.2+.5*i;m.tube([(bx,by,h*.85),(bx+.08,by,h+.6),(bx+.25*math.cos(a),by+.25*math.sin(a),H)],.045,'leaf#3f7d2c',n=6);c=(bx+.25*math.cos(a),by+.25*math.sin(a),H)
        for k in range(7):b=k*2*pi/7;m.ball(.17,(c[0]+.21*math.cos(b),c[1]+.21*math.sin(b),H),'leaf'+fc,(1,1,.35),col=False)
        m.ball(.14,c,'leaf#5a3416',(1,1,.7),col=False);m.ball(.28,(bx+.2,by+.1,h+.35),'leaf#4f9434',(1.2,.6,.12),col=False,rot=(.3,.5,a))
def gnome(m,p,s,yaw):
    x,y,z=p;q=lambda *a:(x+(a[0]*math.cos(yaw)-a[1]*math.sin(yaw))*s,y+(a[0]*math.sin(yaw)+a[1]*math.cos(yaw))*s,z+a[2]*s)
    m.collide('cyl',(x,y,z+.45*s),(0,0,0),r=.19*s,h=.45*s);S='stone#cfc5b2'
    m.lathe([(0,0),(.17*s,0),(.18*s,.05*s),(.15*s,.30*s),(.10*s,.41*s),(0,.43*s)],p,S,n=24);m.ball(.115*s,q(0,0,.46),S,col=False);m.ball(.12*s,q(0,.05,.38),S,(1,.8,1.25),col=False);m.ball(.034*s,q(0,.13,.465),S,col=False);m.lathe([(.128*s,.52*s),(.135*s,.53*s),(.10*s,.63*s),(.05*s,.77*s),(0,.87*s)],p,S,n=24)
    for a in(-1,1):m.ball(.07*s,q(a*.075,.05,.01),S,(.85,1.4,.6),col=False,rot=(0,0,yaw));m.ball(.04*s,q(a*.15,.09,.25),S,col=False);m.tube([q(a*.1,0,.37),q(a*.17,.02,.31),q(a*.155,.08,.26)],.038*s,S,n=8)
def rocks(m,L):
    for x,y,r in L:
        o=m.ball(r,(x,y,r*.35),'stone#bdb29c',(1.2,1,.8));random.seed(int(x*7+y))
        for v in o.data.vertices:v.co+=v.co.normalized()*0+V((math.sin(v.co.y*4),math.sin(v.co.z*5),math.sin(v.co.x*4)))*.07*r
def fence(m,x,y,L,yaw):
    for i in range(int(L/.3)):m.box((.22,.08,1.0),(x+i*.3,y,.5),'wood#f1e6d2',(0,0,yaw),bevel=.02,col=False)
    m.box((L,.1,.12),(x+L/2-.15,y-.06,.7),'wood#f1e6d2',col=False);m.collide('box',(x+L/2-.15,y,.5),(0,0,0),h=[L/2,.5,.08])
def diner():
    m=Map(title='Greasy Spoon Street',blurb='Health inspection pending since 1987.',sun=dict(dir=[-.35,.75,-.5],c='#7d97d8',i=.85),sky=['#0b1026','#3a2450','#1a1420'],skyI=.62,fog=dict(c='#3a2a52',d=.017,h=.13,base=0,sun=.15),exposure=1.18,music='round3',surface='stone',bounds=[25,18],kill=-6,night=True,wet=True)
    m.box((52,38,1),(0,0,-.5),'asphalt#ffffff',bevel=0)
    # diner block: 18 x 11, roof walkable, open windows
    HX,HY=9,5.5;R=4.0
    m.box((2*HX,2*HY,.16),(0,0,.08),'checker#ffffff',bevel=.02)
    m.box((22.5,14.5,.10),(0,0,.05),'concrete#c9c4bb',bevel=.03)
    def side():
        W_='brick#f3d9c8';CH='chrome#cfd6dd';RD='candy#d23328'
        # long wall (y=-5.5): door in the middle-left, window strips
        for x0,x1 in((-9,-7.6),(-3.2,-2.0),(1.6,2.8),(7.4,9)):m.box((x1-x0,.35,R),((x0+x1)/2,-HY,R/2),W_)
        for x0,x1 in((-7.6,-3.2),(2.8,7.4)):
            m.box((x1-x0,.35,1.05),((x0+x1)/2,-HY,.52),W_);m.box((x1-x0,.35,.9),((x0+x1)/2,-HY,R-.45),W_);m.box((x1-x0+.1,.5,.09),((x0+x1)/2,-HY,1.09),CH,col=False);m.box((x1-x0,.42,.08),((x0+x1)/2,-HY,3.05),CH,col=False)
        m.box((3.6,.35,1.2),(-.2,-HY,R-.6),W_)
        # short wall: wide door
        for y0,y1 in((-5.5,-1.6),(1.6,5.5)):m.box((.35,y1-y0,R),(-HX,(y0+y1)/2,R/2),W_)
        m.box((.35,3.2,1.2),(-HX,0,R-.6),W_)
        # roof with a skylight hole you can drop through
        m.box((7.4,11.4,.35),(-5.5,0,R+.17),'concrete#8c8a92');m.box((3.8,4.2,.35),(0,-3.6,R+.17),'concrete#8c8a92')
        for (sx,sy,x,y) in((18.8,.3,0,-5.75),(.3,11.6,-9.25,0)):
            if sx>1:
                for a,b in((-9.4,2.2),(6.0,9.4)):m.box((b-a,sy,.8),((a+b)/2,y,R+.72),CH)
            else:m.box((sx,sy,.8),(x,y,R+.72),CH)
        for z in(.55,.85):m.box((17.9,.06,.10),(0,-HY-.19,R-z+.4),'glow#ff3f8e' if z>.7 else 'glow#35e0ff',bevel=0,col=False)
        # stairs up the outside
        m.ramp((-2.2,-7.0,.1),(3.6,-7.0,4.33),1.7,'metal#7b8794',steps=13);m.box((2.4,1.9,.2),(4.8,-6.9,4.25),'metal#7b8794');[m.box((.16,.16,4.2),(x,-7.7,2.1),'metal#59626d') for x in(3.8,5.8)]
        # interior: counter, booths, stools
        m.box((6.2,.9,1.15),(-4.6,1.9,.73),RD);m.box((6.4,1.1,.10),(-4.6,1.9,1.35),CH)
        for i in range(4):x=-7+i*1.5;m.box((.02,.02,.02),(x,.6,.2),CH,col=False);
        for x in(-7.4,):
            m.box((.5,1.9,1.25),(x,-4.0,.78),RD);m.box((.5,1.9,1.25),(x+2.7,-4.0,.78),RD);m.box((1.2,1.6,.10),(x+1.35,-4.1,.92),'ceramic#f2ead8');m.cyl(.06,.8,(x+1.35,-4.1,.5),CH,col=False)
        m.box((2.2,.9,2.0),(-7.7,4.7,1.15),CH);m.box((1.4,.95,.5),(-7.7,4.68,1.7),'glow#ff8a30',bevel=.02,col=False)
        for x in(-6,-3):m.ball(.24,(x,1.9,2.9),'glow#ffd08a',(1,1,.7),col=False);m.tube([(x,1.9,4),(x,1.9,3.0)],.015,'polymer#222222')
        m.light((-5,0,3.2),'#ffb066',16,9)
        # jukebox
        m.box((1.0,.7,1.5),(-1.7,4.75,.9),'wood#6a2f1c',bevel=.1);m.lathe([(0,0),(.5,0),(.5,.7),(0,.7)],(-1.7,5.1,1.6),'glow#ff5cc8',n=24,axis='y');m.box((.7,.05,.5),(-1.7,4.39,1.0),'glow#ffd24a',col=False)
        # street furniture
        car(m,(-15.2,8.8),.12,'#2f8fe0');car(m,(-4.5,-13.2),pi/2+.1,'#e8b22a')
        dumpster(m,(-13.0,-10.2),0);m.box((2.0,1.4,1.3),(-11.8,4.4,.65),'cardboard#d9b27a');m.box((1.4,1.2,1.0),(-11.6,4.5,1.8),'cardboard#d9b27a',(0,0,.3))
        m.box((.3,5.0,1.1),(-13.4,-3.6,.55),'concrete#d8d2c6');m.box((4.4,.3,1.1),(-9.6,-11.4,.55),'concrete#d8d2c6')
        # alley of buildings + base garage
        m.box((1.2,38,9),(-25.6,0,4.5),'brick#b9a6b8',bevel=0);m.box((52,1.2,9),(0,-18.6,4.46),'brick#a99ab8',bevel=0)
        for y in(-1,1):m.box((6.0,.5,4.2),(-22,y*5.2,2.1),'brick#e8c9b8');m.box((.6,1.6,4.2),(-19.0,y*4.6,2.1),'brick#e8c9b8')
        m.box((6.6,11,.4),(-22,0,4.4),'concrete#77747f');m.box((.6,8,.9),(-19,0,3.75),'metal#c8362a' if m.sg>0 else 'metal#2f6fc8',col=False)
        m.text('LEGAL TIRES' if m.sg>0 else 'USED TOAST',.62,(-18.66,0,3.75),'glow#ffe9b0',rz=pi/2);m.light((-21.5,0,3.7),'#ff6a50' if m.sg>0 else '#5aa0ff',12,9)
        m.box((5.9,10,.05),(-22,0,.03),'concrete#b0aaa4',bevel=0,col=False)
        for i in range(3):m.torus(.36,.15,(-24.2,-3.6,.16+i*.3),'rubber#1b1b1d')
        m.collide('cyl',(-24.2,-3.6,.45),(0,0,0),r=.5,h=.45)
        m.ramp((-17.6,-6.4,0),(-21.6,-6.4,4.6),1.6,'metal#7b8794',steps=13);m.box((3.0,2.0,.2),(-23.0,-6.4,4.5),'metal#7b8794')
        # neon + windows on the far wall
        sg=(('OPEN-ISH','glow#3bffb0',1.0,-12,5.6),('FRIED STUFF','glow#ff8a30',1.1,-1,6.6),('SOUP?','glow#ff3f8e',1.3,11,5.4)) if m.sg>0 else (('GOOBER GRILL','glow#35e0ff',1.0,-12,5.8),('24 HR NAPS','glow#b06bff',1.1,0,6.6),('NOT A FRONT','glow#ffd24a',.9,11.5,5.4))
        for t,g,s,x,z in sg:m.text(t,s,(x,-17.92,z),g,rz=pi,depth=.05);m.light((x,-16.4,z-.6),g[4:],15,11)
        for i in range(10):
            x=-21+i*4.6
            if i%3!=1:m.box((1.5,.1,1.7),(x,-17.98,3.2 if i%2 else 7.6),'glow#ffcf7a' if (i*7)%5<2 else 'glass#26324a',bevel=0,col=False)
        # lamp post
        for x,y in((-11.4,-7.6),(-16.5,3.0)):
            m.cyl(.09,4.6,(x,y,2.3),'metal#39414d');m.tube([(x,y,4.5),(x+.2,y,5.0),(x+.9,y,5.05)],.05,'metal#39414d');m.ball(.2,(x+.95,y,4.95),'glow#ffd9a0',(1.4,1,.5),col=False);m.light((x+.95,y,4.7),'#ffc27a',14,10)
        # high sign
        for i,(x,y) in enumerate(((-23,-2.5),(-23,2.5),(-21,-1),(-21,1),(-22.6,-13),(-22.6,12.5))):m.spawn((x,y,.07),E_)
        m.flag((-22.2,0,.05));m.food((-7,3.6,.2));m.food((-22,-15,0));m.food((-6,-3,4.4));m.tramp((-16.6,-13.6,0),(0,0,12));m.tramp((-12.0,1.2,0),(5.2,0,12.4))
        for t,x,y,z in(('p_stool',-7,.55,.6),('p_stool',-5.4,.55,.6),('p_stool',-3.8,.55,.6),('p_barrel',-14.6,-12,.6),('p_crate',-16,-6,.6),('p_crate',-19.5,14,.6),('p_cone',-9.8,9.5,.5),('p_cone',-12,12.5,.5),('p_barrel',-7.5,8.6,.6),('p_melon',-5,3.4,.6),('p_gnome',-3.4,-3,4.9),('p_ball',-8,14,.6)):m.prop(t,(x,y,z))
    m.both(side)
    m.text('GREASY SPOON',1.25,(0,-5.98,5.6),'glow#ff3f8e',depth=.06);m.text('GREASY SPOON',1.25,(0,5.98,5.6),'glow#35e0ff',rz=pi,depth=.06)
    for y in(-5.85,5.85):m.box((11.2,.1,1.5),(0,y,5.55),'metal#2a2f3a',col=False)
    m.light((0,-7.6,5.2),'#ff3f8e',20,12);m.light((0,7.6,5.2),'#35e0ff',20,12);return m
def car(m,p,yaw,c):
    x,y=p;R=lambda a,b:(x+a*math.cos(yaw)-b*math.sin(yaw),y+a*math.sin(yaw)+b*math.cos(yaw))
    def bx(sz,a,b,z,mt,bv=.12,col=False):q=R(a,b);m.box(sz,(q[0],q[1],z),mt,(0,0,yaw),bevel=bv,seg=4,col=col)
    B='candy'+c
    bx((1.9,4.3,.62),0,0,.62,B,.18,True);bx((1.65,2.2,.62),0,-.25,1.18,'glass#1a2430',.2,True);bx((1.7,2.0,.10),0,-.28,1.50,B,.05);bx((1.95,.22,.2),0,2.12,.42,'chrome#cfd6dd',.06);bx((1.95,.22,.2),0,-2.12,.42,'chrome#cfd6dd',.06)
    for s in(-1,1):bx((.34,.1,.18),s*.65,2.14,.72,'glow#fff2c8',.05);bx((.34,.1,.14),s*.65,-2.14,.72,'glow#ff2a1a',.04);bx((.09,.12,1.0) if 0 else (.08,.08,.62),s*.78,.8,1.2,B,.02)
    for a in(-1,1):
        for b in(-1.35,1.35):
            q=R(a*.88,b);o=torus('w',.27,.11,m.tr((q[0],q[1],.37)),'rubber#17171a',axis='x');
            o.data.transform(Matrix.Translation(V(m.tr((q[0],q[1],.37))))@Matrix.Rotation(yaw,4,'Z')@Matrix.Translation(-V(m.tr((q[0],q[1],.37)))));m.add(o)
            h=cyl('h',.2,.14,m.tr((q[0],q[1],.37)),'chrome#cfd6dd',axis='x',n=16);h.data.transform(Matrix.Translation(V(m.tr((q[0],q[1],.37))))@Matrix.Rotation(yaw,4,'Z')@Matrix.Translation(-V(m.tr((q[0],q[1],.37)))));m.add(h)
def dumpster(m,p,yaw):
    x,y=p;m.box((2.6,1.5,1.3),(x,y,.80),'metal#3f7d57',(0,0,yaw),bevel=.05);m.box((2.7,.8,.10),(x,y-.38,1.5),'polymer#23252a',(0,0,yaw),bevel=.03);m.box((2.7,.8,.1),(x,y+.4,1.5),'polymer#23252a',(0,0,yaw),bevel=.03)
    for i in range(4):m.box((.12,1.6,1.1),(x-.95+i*.63,y,.8),'metal#3f7d57',(0,0,yaw),bevel=.03,col=False)
# ------------------------------------------------------------------
def srgb2lin(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def prep_mats():
    for m in bpy.data.materials:
        if '#' not in m.name:continue
        t=m.name.split('#')[0];p=f'{TEX}/{t}_a.webp';b=m.node_tree.nodes['Principled BSDF'];c=np.array(b.inputs['Base Color'].default_value[:3])
        if os.path.exists(p):a=srgb2lin(np.asarray(Image.open(p).convert('RGB').resize((64,64)))/255.).mean((0,1));c=c*a
        b.inputs['Base Color'].default_value=(*[float(x) for x in c],1)
        if t=='glow':b.inputs['Emission Strength'].default_value=5
        b.inputs['Roughness'].default_value=.8;b.inputs['Metallic'].default_value=0
reset();M={'baths':baths,'garden':garden,'diner':diner}[NAME]();col=M.col
bpy.context.view_layer.update()
by={}
for o in M.o:
    n=o.data.materials[0].name;by.setdefault(n.split('#')[0] if n.startswith(('hedge','grass','asphalt','mosaic','checker','dirt','roof')) else n,[]).append(o)
objs=[]
for k,l in by.items():j=join(l,'s_'+l[0].data.materials[0].name);objs.append(j)
for o in objs:
    t=o.data.materials[0].name.split('#')[0];boxuv(o,1/SC.get(t,2.))
prep_mats();print('objects',len(objs),'tris',tris(objs),'colliders',len(col))
# --- lightmap uv
LM=[o for o in objs if not o.data.materials[0].name.startswith(('glow','glass'))]
for o in LM:u=o.data.uv_layers.new(name='LM');o.data.uv_layers.active=u
bpy.ops.object.select_all(action='DESELECT')
for o in LM:o.select_set(True)
bpy.context.view_layer.objects.active=LM[0]
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=.0009,area_weight=.0,correct_aspect=True,scale_to_bounds=False);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=.0011,rotate=True,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT')
RES=int(os.environ.get('LMRES','2048'));SPP=int(os.environ.get('SPP','48'))
im=bpy.data.images.new('lm',RES,RES,float_buffer=True,alpha=True)
for o in LM:
    nt=o.data.materials[0].node_tree;n=nt.nodes.get('LMT') or nt.nodes.new('ShaderNodeTexImage');n.name='LMT';n.image=im;nt.nodes.active=n
sc=bpy.context.scene;sc.render.engine='CYCLES';w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;nt=w.node_tree;bg=nt.nodes['Background'];D=M.d
hexl=lambda h:tuple(float(x) for x in srgb2lin(np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])))
tc=nt.nodes.new('ShaderNodeTexCoord');sp=nt.nodes.new('ShaderNodeSeparateXYZ');rp=nt.nodes.new('ShaderNodeValToRGB');mp=nt.nodes.new('ShaderNodeMapRange');mp.inputs['From Min'].default_value=-1
nt.links.new(tc.outputs['Generated'],sp.inputs[0]);nt.links.new(sp.outputs['Z'],mp.inputs['Value']);nt.links.new(mp.outputs[0],rp.inputs[0]);nt.links.new(rp.outputs[0],bg.inputs[0])
e=rp.color_ramp.elements;e[0].position=.46;e[0].color=(*hexl(D['sky'][2]),1);e[1].position=1;e[1].color=(*hexl(D['sky'][0]),1);x=e.new(.52);x.color=(*hexl(D['sky'][1]),1)
bg.inputs[1].default_value=D['skyI']
sd=D['sun']['dir'];dv=V((sd[0],-sd[2],sd[1])).normalized();L=bpy.data.lights.new('sun','SUN');L.energy=D['sun']['i'];L.color=hexl(D['sun']['c']);L.angle=.03;so=link(bpy.data.objects.new('sun',L));so.rotation_euler=dv.to_track_quat('Z','Y').to_euler()
pls=[]
for l in D['lights']:
    a=bpy.data.lights.new('p','POINT');a.energy=l['i']*9;a.color=hexl(l['c']);a.shadow_soft_size=.25;p=l['p'];o=link(bpy.data.objects.new('p',a));o.location=(p[0],-p[2],p[1]);pls.append(o)
sc.cycles.samples=SPP;sc.cycles.max_bounces=4;sc.cycles.diffuse_bounces=4;sc.cycles.use_adaptive_sampling=False;sc.render.bake.margin=6;sc.render.bake.use_pass_color=False
def bake(direct,indirect):
    bpy.ops.object.select_all(action='DESELECT')
    for o in LM:o.select_set(True)
    bpy.context.view_layer.objects.active=LM[0];sc.render.bake.use_pass_direct=direct;sc.render.bake.use_pass_indirect=indirect
    bpy.ops.object.bake(type='DIFFUSE',use_clear=True,margin=6);a=np.empty(RES*RES*4,np.float32);im.pixels.foreach_get(a);return a.reshape(RES,RES,4).copy()
if not os.environ.get('NOBAKE'):
    import time;t=time.time();A=bake(True,True);print('bake A',time.time()-t)
    bg.inputs[1].default_value=0
    for o in pls:o.hide_render=True
    ems=[m for m in bpy.data.materials if m.name.startswith('glow')]
    for m_ in ems:m_.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
    B=bake(True,False);print('bake B',time.time()-t)
    R=np.clip(A[...,:3]-B[...,:3],0,None);valid=A[...,3]>.5
    import cv2
    mx=float(np.percentile(R[valid],99.7));q=np.clip(R/mx,0,1);q=np.sqrt(q)
    im8=(q[::-1]*255).astype('uint8');den=cv2.fastNlMeansDenoisingColored(cv2.cvtColor(im8,cv2.COLOR_RGB2BGR),None,5,5,3,9);den=cv2.cvtColor(den,cv2.COLOR_BGR2RGB)
    v=(valid[::-1]*255).astype('uint8');hole=cv2.dilate(v,np.ones((3,3)))
    Image.fromarray(den).save(f'{OUT}/{NAME}_lm.webp',quality=86,method=4);D['lmMax']=round(mx,4);print('lmMax',mx)
else:
    try:D['lmMax']=json.load(open(f'{OUT}/{NAME}.json'))['lmMax']
    except Exception:D['lmMax']=1
D['colliders']=col;json.dump(D,open(f'{OUT}/{NAME}.json','w'),separators=(',',':'))
for o in objs:
    o.data.uv_layers.active_index=0
    if 'LM' in o.data.uv_layers:o.data.uv_layers['UVMap'].active_render=True
export(f'{OUT}/{NAME}.glb',objs,export_vertex_color='NONE')
bpy.data.objects['sun'].hide_render=False
c=bpy.data.objects.new('C',bpy.data.cameras.new('C'));link(c);sc.camera=c;c.data.lens=20;c.location=(-19,-26,24) if NAME!='baths' else (-11.8,-8.5,5.2);d=V((0,0,0 if NAME!='baths' else 1.0))-c.location;c.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
bg.inputs[1].default_value=D['skyI']*1.0
for o in pls:o.hide_render=False
for m_ in bpy.data.materials:
    if m_.name.startswith('glow'):m_.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=5
sc.cycles.samples=12;sc.cycles.use_denoising=True;sc.view_settings.exposure=-.6 if NAME!='diner' else 1;sc.render.resolution_x=1000;sc.render.resolution_y=620;sc.render.image_settings.file_format='JPEG';sc.render.filepath=f'{SHOT}/map_{NAME}.jpg';bpy.ops.render.render(write_still=True)
