"""The Goober: a pear-shaped, frog-eyed, duck-footed ape-thing. Proportions (long dangly arms,
3 fat fingers, round side ears, short muzzle) take their cue from the uploaded Gilla model."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from bl import *
OUT=sys.argv[-2];SHOT=sys.argv[-1]
reset()
def meta(name,els,res=.028,thr=.35):
    mb=bpy.data.metaballs.new(name);mb.resolution=res;mb.render_resolution=res;mb.threshold=thr;o=bpy.data.objects.new(name,mb);link(o)
    for e in els:
        if e[0]=='b':  # ball: centre, radii
            _,c,r=e[:3];x=mb.elements.new(type='ELLIPSOID');x.co=c;R=max(r);x.radius=1.0;x.size_x,x.size_y,x.size_z=[q*1.32 for q in r]
            if len(e)>3:x.rotation=Euler(e[3]).to_quaternion()
            x.stiffness=2
        else:          # limb: chain of balls a->b
            _,a,b,ra,rb=e;a,b=V(a),V(b);n=max(2,int((b-a).length/(min(ra,rb)*.42)))
            for i in range(n+1):
                t=i/n;r=ra+(rb-ra)*t;x=mb.elements.new(type='BALL');x.co=a.lerp(b,t);x.radius=r*1.62;x.stiffness=2
    bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o)
    n=bpy.data.objects.new(name,me);link(n);return n
def mir(l):
    r=list(l)
    for e in l:
        f=lambda p:(-p[0],p[1],p[2])
        if e[0]=='b':r.append(('b',f(e[1]),e[2])+((( e[3][0],-e[3][1],-e[3][2]),) if len(e)>3 else ()))
        else:r.append(('l',f(e[1]),f(e[2]),e[3],e[4]))
    return r
# joints (right side, +x)
SH=(.25,0,.86);EL=(.43,-.03,.64);WR=(.55,.05,.44);HA=(.58,.09,.37)
HI=(.13,0,.36);KN=(.155,.03,.215);AN=(.16,-.01,.085)
body=[('b',(0,.015,.56),(.265,.245,.30)),('b',(0,.06,.48),(.235,.225,.20)),('b',(0,-.01,.84),(.20,.165,.16)),      # pear + gut
 ('b',(0,.0,1.13),(.275,.235,.225)),('b',(0,.17,1.055),(.185,.15,.105)),('b',(0,.12,1.0),(.17,.13,.08)),              # skull, muzzle, chin
 ('l',(0,-.2,.40),(0,-.34,.47),.075,.045)]                                                                             # nub tail
side=[('b',(.325,-.02,1.18),(.115,.05,.13)),('l',(.22,-.01,1.16),(.28,-.02,1.17),.05,.05),                            # ear
 ('b',(.125,.115,1.32),(.115,.105,.11)),                                                                              # eye mound
 ('l',SH,EL,.082,.062),('l',EL,WR,.062,.07),('b',HA,(.075,.055,.075)),
 ('l',(.625,.075,.335),(.655,.10,.235),.045,.050),('l',(.585,.125,.325),(.60,.165,.23),.045,.050),('l',(.545,.145,.33),(.53,.195,.245),.045,.048), # 3 fingers
 ('l',(.52,.07,.39),(.465,.125,.345),.044,.046),                                                                       # thumb
 ('l',HI,KN,.10,.075),('l',KN,AN,.07,.055),
 ('b',(.17,.07,.05),(.075,.13,.042)),('l',(.17,.10,.045),(.085,.25,.036),.045,.048),('l',(.17,.10,.045),(.18,.29,.036),.045,.05),('l',(.17,.10,.045),(.275,.24,.036),.045,.048),
 ('b',(.175,.17,.032),(.075,.07,.022))]                                                                                 # webbed duck foot
g=meta('Goober',body+mir(side),.024)
m=g.modifiers.new('s','SMOOTH');m.factor=.5;m.iterations=3;apply(g)
bm=bmesh.new();bm.from_mesh(g.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0006)
for v in bm.verts:                       # flat soles, and carve a grin across the muzzle
    if v.co.z<.012:v.co.z=.012+(v.co.z-.012)*.1
    x,y,z=v.co
    if y>.12 and .93<z<1.12 and abs(x)<.21:
        line=1.012+.9*x*x;d=(z-line)/.016;v.co.y-=.026*math.exp(-d*d)*(1-(abs(x)/.21)**6)
bm.to_mesh(g.data);bm.free()
print('raw tris',tris([g]))
d=g.modifiers.new('d','DECIMATE');d.ratio=min(1,9000/tris([g]));d.use_symmetry=True;apply(g);shade(g,180)
g.data.materials.clear();g.data.materials.append(mat('hide#ffffff'))
# colour mask: R=belly/face lightness  G=thinness (subsurface)  B=baked AO
vao([g],36,.35)
ao=[tuple(c.color)[0] for c in g.data.color_attributes['AO'].data];g.data.color_attributes.remove(g.data.color_attributes['AO'])
ca=g.data.color_attributes.new('Mask','BYTE_COLOR','CORNER');g.data.color_attributes.active_color=ca
def sst(a,b,x):t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)
for l in g.data.loops:
    x,y,z=g.data.vertices[l.vertex_index].co;ax=abs(x)
    belly=sst(.05,.16,y-ax*.35)*(1-sst(.16,.24,ax))*sst(.22,.3,z)*(1-sst(.78,.9,z))
    face=sst(.12,.2,y)*sst(.93,.96,z)*(1-sst(1.10,1.16,z))
    palm=sst(.0,1,(0.43-z)/.12)*sst(.42,.5,ax)*.9*sst(.2,.26,z); feet=(1-sst(.09,.13,z))
    ear=sst(.29,.32,ax)*sst(1.05,1.1,z)*sst(-.02,.01,y)
    thin=max(sst(.26,.31,ax)*sst(1.03,1.07,z),palm,feet*.8*sst(.12,.2,y),sst(-.24,-.32,y))
    ca.data[l.index].color=(*[c for c in (max(belly,face,ear),thin,ao[l.index])],1)
ca2=ca
# parts that stay crisp: eyes, lids, teeth, sprout
def eye(s,n):
    c=(s*.128,.165,1.335)
    e=sph('eye',.098,c,'eye#ffffff',u=24,v=16);
    # uv so the pupil faces forward: planar from front
    uv=e.data.uv_layers.new(name='UVMap')
    for l in e.data.loops:
        p=e.data.vertices[l.vertex_index].co-V(c);uv.data[l.index].uv=(p.x/.196+.5,p.z/.196+.5) if p.y>0 else (.02,.02)
    lid=sph('lid',.106,c,'hide#ffffff',u=20,v=14);b=bmesh.new();b.from_mesh(lid.data);bmesh.ops.delete(b,geom=[v for v in b.verts if v.co.z<c[2]-.001],context='VERTS');b.to_mesh(lid.data);b.free();shade(lid,180)
    cc=lid.data.color_attributes.new('Mask','BYTE_COLOR','CORNER');[setattr(d,'color',(0,.3,1,1)) for d in cc.data]
    return e,lid
eL,lL=eye(-1,'L');eR,lR=eye(1,'R')
t1=box('tooth',(.052,.018,.052),(-.031,.285,1.005),'tooth#fff4d6',rot=(.12,0,.04),bevel=.009);t2=box('tooth',(.052,.018,.058),(.031,.285,1.002),'tooth#fff4d6',rot=(.12,0,-.03),bevel=.009)
nos=[sph('nostril',.013,(s*.04,.306,1.10),'dark#1a0d10',u=10,v=6) for s in(-1,1)]
spr=[tube('sprout',[(0,-.02,1.33),(.0+dx*.3,-.05,1.44),(dx,-.06+dy,1.52+dz)],.011,'hair#ffffff',n=6,res=4,taper=[1,1,.25]) for dx,dy,dz in((-.09,-.03,.0),(0,-.09,.05),(.08,-.02,.02))]
# ---- armature
arm=bpy.data.armatures.new('Rig');A=bpy.data.objects.new('Rig',arm);link(A);bpy.context.view_layer.objects.active=A;bpy.ops.object.mode_set(mode='EDIT')
def bone(n,h,t,p=None):
    b=arm.edit_bones.new(n);b.head=h;b.tail=t;b.roll=0
    if p:b.parent=arm.edit_bones[p]
bone('root',(0,0,0),(0,0,.15));bone('hips',(0,0,.40),(0,0,.58),'root');bone('spine',(0,0,.58),(0,0,.90),'hips');bone('head',(0,0,.93),(0,.0,1.30),'spine')
bone('tail',(0,-.2,.40),(0,-.36,.47),'hips');bone('sprout',(0,-.02,1.33),(0,-.05,1.5),'head')
for s,n in((1,'R'),(-1,'L')):
    f=lambda p:(p[0]*s,p[1],p[2])
    bone('ear'+n,f((.24,-.01,1.16)),f((.42,-.03,1.2)),'head');bone('eye'+n,f((.128,.165,1.335)),f((.128,.27,1.335)),'head');bone('lid'+n,f((.128,.165,1.335)),f((.128,.165,1.45)),'head')
    bone('upperarm'+n,f(SH),f(EL),'spine');bone('forearm'+n,f(EL),f(WR),'upperarm'+n);bone('hand'+n,f(WR),f((.60,.13,.30)),'forearm'+n)
    bone('thigh'+n,f(HI),f(KN),'hips');bone('shin'+n,f(KN),f(AN),'thigh'+n);bone('foot'+n,f(AN),f((.17,.24,.04)),'shin'+n)
bpy.ops.object.mode_set(mode='OBJECT')
SK=[b.name for b in arm.bones if not b.name.startswith(('lid','eye','sprout','root'))]
for b in arm.bones:b.use_deform=b.name in SK
bpy.ops.object.select_all(action='DESELECT');g.select_set(True);A.select_set(True);bpy.context.view_layer.objects.active=A
r=bpy.ops.object.parent_set(type='ARMATURE_AUTO');print('autoweight',r,len(g.vertex_groups),sum(1 for v in g.data.vertices if not v.groups))
for b in arm.bones:b.use_deform=b.name!='root'
def rigid(o,b):
    vg=o.vertex_groups.new(name=b);vg.add(range(len(o.data.vertices)),1,'REPLACE')
for o in(t1,t2,*nos):rigid(o,'head')
rigid(eL,'eyeL');rigid(eR,'eyeR');rigid(lL,'lidL');rigid(lR,'lidR');[rigid(s,'sprout') for s in spr]
def merge(objs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();o=bpy.context.view_layer.objects.active;o.name=name;o.data.name=name;o.parent=A;md=o.modifiers.new('a','ARMATURE');md.object=A;return o
eyes=merge([eL,eR],'Eyes')
bpy.ops.object.select_all(action='DESELECT')
for o in(g,lL,lR):o.select_set(True)
bpy.context.view_layer.objects.active=g;bpy.ops.object.join();g.name='Body'
bits=merge([t1,t2,*nos],'Bits');hair=merge(spr,'Sprout')
bpy.ops.object.select_all(action='DESELECT');A.select_set(True);bpy.context.view_layer.objects.active=A;bpy.ops.object.vertex_group_limit_total if 0 else None
print('final tris',{o.name:tris([o]) for o in(g,eyes,bits,hair)})
export(OUT+'/goober.glb',[A],export_skins=True,export_influence_nb=4,export_yup=True)

bpy.data.materials['hide#ffffff'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.12,.35,.10,1)
render(SHOT+'/goob1.jpg',(0,0,.75),1.75,(.7,1.4,.25),(520,620),12);render(SHOT+'/goob2.jpg',(0,0,.75),1.75,(-1.4,-.5,.2),(520,620),12)
# ---- first-person arm: gripping fist around the Y axis (handle), forearm leaves along -Z/-Y
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete()
def ring(y,r0,a0,a1,rad,n=7):
    L=[]
    for i in range(n):
        q=lambda t:(math.cos(t)*r0,y,math.sin(t)*r0)
        t0=a0+(a1-a0)*i/n;t1=a0+(a1-a0)*(i+1)/n;L.append(('l',q(t0),q(t1),rad,rad))
    return L
# handle is vertical (Z); fingers wrap in XY
def ringz(z,r0,a0,a1,rad,n=6):
    L=[]
    for i in range(n):
        q=lambda t:(math.cos(t)*r0,math.sin(t)*r0,z);L.append(('l',q(a0+(a1-a0)*i/n),q(a0+(a1-a0)*(i+1)/n),rad,rad))
    return L
E=[('b',(.043,-.022,-.004),(.026,.040,.046))]
for z in(.028,-.006,-.040):E+=ringz(z,.040,math.radians(5),math.radians(205),.0135)
E+=ringz(.040,.036,math.radians(-60),math.radians(-205),.0135,4)
E+=[('l',(.043,-.04,-.012),(.045,-.075,-.025),.030,.030)]
h=meta('fist',E,.0065);dd=h.modifiers.new('s','SMOOTH');dd.iterations=2;apply(h);dd=h.modifiers.new('d','DECIMATE');dd.ratio=min(1,3600/tris([h]));apply(h)
f=meta('forearm',[('l',(0,0,0),(0,-.42,0),.034,.058)],.012);dd=f.modifiers.new('d','DECIMATE');dd.ratio=min(1,700/tris([f]));apply(f)
for o in(h,f):
    shade(o,180);o.data.materials.clear();o.data.materials.append(mat('hide#ffffff'))
vao([h],48,.08);vao([f],8,.02)
for o in(h,f):
    a=[tuple(c.color)[0] for c in o.data.color_attributes['AO'].data];o.data.color_attributes.remove(o.data.color_attributes['AO']);c=o.data.color_attributes.new('Mask','BYTE_COLOR','CORNER');o.data.color_attributes.active_color=c
    for l in o.data.loops:
        p=o.data.vertices[l.vertex_index].co;c.data[l.index].color=((.75 if o is h else .0)*sst(-.02,.03,p.y),.7 if o is h else .15,a[l.index],1)
print('fp',tris([h]),tris([f]));export(OUT+'/fparm.glb',[h,f])
f.location=(.045,-.075,-.025);render(SHOT+'/fp.jpg',(0,-.05,0),.34,(.3,1,.5),(520,620),12)
