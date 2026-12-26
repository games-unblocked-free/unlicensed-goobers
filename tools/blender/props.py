"""Hats, faces, throwables and physics props, all in one GLB with one root per item."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from bl import *
import weapons_lib as wl
OUT,SHOT=sys.argv[-2:];pi=math.pi;IT={}
STEEL='chrome#c9ced6';RUB='rubber#1c1c1e'
def item(f):IT[f.__name__]=f;return f
# ---- hats: origin sits on the crown of the head
@item
def h_cone(r):
    lathe('c',[(.0,.33),(.022,.33),(.030,.30),(.115,.02),(.115,.0),(.10,.0)],m='rubber#ff6a1a',axis='z',parent=r)
    for z,h in((.09,.05),(.19,.035)):R=lambda q:.119-(q-.02)*.304;lathe('w',[(R(z)+.002,z),(R(z+h)+.002,z+h)],m='rubber#f5f1e6',axis='z',parent=r)
    box('b',(.29,.29,.022),(0,0,0),'rubber#ff6a1a',bevel=.012,parent=r)
@item
def h_beanie(r):
    cs=['e8332c','2f8fe0','f6c916','3bb54a']
    for i in range(8):
        bm=bmesh.new();n=6;k=6;g=[[bm.verts.new((.165*math.cos(a)*math.cos(b),.165*math.sin(a)*math.cos(b),.13*math.sin(b))) for a in[(i+u/k)*pi/4 for u in range(k+1)]] for b in[v/n*pi/2*.97 for v in range(n+1)]]
        for a in range(n):
            for b in range(k):bm.faces.new((g[a][b],g[a][b+1],g[a+1][b+1],g[a+1][b]))
        from_bm(bm,'g','fabric#'+cs[i%4],r,smooth=80)
    torus('rim',.163,.012,(0,0,.004),'fabric#e8332c',axis='z',parent=r);cyl('st',.006,.05,(0,0,.15),STEEL,axis='z',parent=r)
    p=empty('spin',(0,0,.178),parent=r)
    for k in(0,pi):box('bl',(.15,.034,.005),(.078*math.cos(k),0,0),'rubber#f6c916' if k else 'rubber#e8332c',rot=(.35 if k else -.35,0,k),bevel=.002,parent=p)
    sph('n',.014,(0,0,0),STEEL,u=12,v=8,parent=p)
@item
def h_top(r):
    lathe('t',[(0,.24),(.108,.24),(.112,.235),(.098,.05),(.100,.012),(.17,.018),(.178,.010),(.17,.0),(0,0)],m='fabric#26222e',axis='z',parent=r,n=32);lathe('b',[(.1005,.018),(.102,.065)],m='fabric#d23b5a',axis='z',parent=r,n=32);box('tag',(.05,.004,.06),(.06,.098,.06),'cardboard#f3e6c4',rot=(0,.2,-.5),bevel=.001,parent=r)
@item
def h_sombrero(r):
    lathe('s',[(0,.20),(.035,.195),(.07,.16),(.10,.05),(.13,.018),(.24,.01),(.315,.05),(.325,.075),(.312,.062),(.24,-.004),(.0,-.004)],m='straw#e0b45c',axis='z',parent=r,n=36)
    torus('b',.100,.010,(0,0,.055),'fabric#d23b5a',axis='z',parent=r)
    for i in range(16):a=i*pi/8;sph('p',.015,(.318*math.cos(a),.318*math.sin(a),.056),'fabric#'+('d23b5a','2fb58a','f6c916')[i%3],u=10,v=7,parent=r)
@item
def h_chef(r):
    lathe('b',[(.118,0),(.122,.0),(.120,.10),(.115,.10)],m='fabric#f6f3ec',axis='z',parent=r)
    for i in range(7):a=i*2*pi/7;sph('p',.075,(.075*math.cos(a),.075*math.sin(a),.155),'fabric#f6f3ec',(1,1,.85),u=16,v=10,parent=r)
    sph('p',.10,(0,0,.18),'fabric#f6f3ec',(1,1,.7),parent=r)
@item
def h_crown(r):
    torus('b',.12,.012,(0,0,.0),'chrome#f2c230',axis='z',parent=r);lathe('w',[(.121,0),(.128,.06),(.124,.06),(.117,0)],m='chrome#f2c230',axis='z',parent=r,n=36)
    for i in range(8):a=i*pi/4;cyl('s',.036,.075,(.125*math.cos(a),.125*math.sin(a),.092),'chrome#f2c230',axis='z',r2=.003,n=4,bevel=0,parent=r);sph('j',.012,(.13*math.cos(a),.13*math.sin(a),.134),'glow#ff3b6b' if i%2 else 'glow#3bd1ff',u=10,v=7,parent=r);sph('k',.010,(.128*math.cos(a+.39),.128*math.sin(a+.39),.03),'candy#e8332c' if i%2 else 'candy#3bb54a',u=10,v=7,parent=r)
@item
def h_party(r):
    lathe('c',[(0,.27),(.10,.0),(.093,0)],m='cardboard#ff5fa8',axis='z',parent=r)
    for i in range(18):
        t=(i+.5)/18;a=i*2.4;q=.10*(1-t);sph('d',.011,(q*math.cos(a),q*math.sin(a),.27*t),'candy#'+('f6c916','38d6c4','ffffff')[i%3],u=8,v=6,parent=r)
    for i in range(12):a=i*2.4;b=(i/12-.4)*2;box('f',(.05,.004,.004),(.02*math.cos(a),.02*math.sin(a),.285),'fabric#f6c916',rot=(0,b,a),bevel=0,parent=r)
@item
def h_duck(r):wl.duck(r,(0,-.02,.085),.24)
@item
def h_viking(r):
    lathe('d',[(0,.15),(.06,.14),(.12,.09),(.145,.0),(.137,0)],m='metal#9aa3ad',axis='z',parent=r);torus('b',.145,.014,(0,0,.005),'chrome#b98a3c',axis='z',parent=r);box('m',(.028,.28,.012),(0,0,.148),'chrome#b98a3c',rot=(0,0,0),bevel=.005,parent=r)
    for s in(-1,1):tube('h',[(s*.13,0,.05),(s*.21,0,.055),(s*.255,.01,.12),(s*.24,.02,.21)],.034,'bone#efe3c4',r,n=10,taper=[1,.95,.65,.1]);torus('hb',.035,.008,(s*.142,0,.052),'chrome#b98a3c',axis='x',parent=r)
@item
def h_tp(r):
    lathe('t',[(.028,0),(.095,0),(.10,.005),(.10,.155),(.095,.16),(.028,.16),(.028,0)],m='fabric#f7f5f0',axis='z',parent=r,n=32);lathe('i',[(.027,.0),(.027,.161),(.031,.162)],m='cardboard#b08d5e',axis='z',parent=r)
    bm=bmesh.new();L=[(.10,.02,.155),(.10,-.05,.155),(.104,.02,.05),(.104,-.05,.05),(.115,.02,-.06),(.13,-.05,-.06),(.12,.03,-.17),(.15,-.04,-.19)];v=[bm.verts.new(p) for p in L]
    for i in range(0,6,2):bm.faces.new((v[i],v[i+1],v[i+3],v[i+2]));
    s=from_bm(bm,'sheet','fabric#f7f5f0',r);m=s.modifiers.new('s','SOLIDIFY');m.thickness=.004;apply(s)
# ---- faces: origin at the snout tip, between the nostrils
@item
def f_shades(r):
    for s in(-1,1):box('l',(.20,.014,.135),(s*.125,-.02,.235),'glass2#14141c',rot=(.1,0,0),bevel=.03,seg=4,parent=r);tube('t',[(s*.22,-.03,.25),(s*.30,-.12,.22),(s*.31,-.28,.17)],.008,RUB,r,n=6)
    box('b',(.07,.012,.02),(0,-.02,.275),RUB,bevel=.005,parent=r)
@item
def f_stache(r):
    for s in(-1,1):tube('m',[(0,.01,-.035),(s*.06,.02,-.055),(s*.13,.0,-.045),(s*.175,-.02,.005),(s*.16,-.02,.04)],.026,'hair#4a2a16',r,n=10,taper=[.9,1.2,.9,.5,.12])
@item
def f_monocle(r):
    torus('m',.092,.009,(.128,-.03,.235),'chrome#f2c230',parent=r);cyl('g',.09,.004,(.128,-.03,.235),'glass#dff4ff',bevel=0,parent=r);tube('c',[(.22,-.03,.22),(.27,-.06,.08),(.22,-.10,-.10),(.16,-.12,-.18)],.004,'chrome#f2c230',r,n=6)
@item
def f_clown(r):sph('n',.052,(0,.015,0),'candy#e8202a',u=20,v=14,parent=r)
# ---- physics props: origin at centre
@item
def p_crate(r):
    s=.9;box('c',(s-.06,)*3,m='wood#b98a55',bevel=.01,parent=r)
    for a in(-1,1):
        for b in(-1,1):
            q=s/2-.045
            box('e',(.09,.09,s),(a*q,b*q,0),'wood#8f6434',bevel=.012,parent=r);box('e',(.09,s-.18,.09),(a*q,0,b*q),'wood#8f6434',bevel=.012,parent=r);box('e',(s-.18,.09,.09),(0,a*q,b*q),'wood#8f6434',bevel=.012,parent=r)
    for y in(-1,1):text('t','HONK' if y>0 else 'NOT BOMBS',.17 if y>0 else .10,(0,y*.4225,0),'polymer#3a2412',rot=(pi/2,0,pi if y>0 else 0),depth=.003,parent=r)
@item
def p_barrel(r):
    lathe('b',[(0,-.45),(.27,-.45),(.29,-.44),(.29,-.17),(.305,-.15),(.29,-.13),(.29,.13),(.305,.15),(.29,.17),(.29,.44),(.27,.45),(.26,.43),(0,.43)],m='metal#c8362a',axis='z',parent=r,n=32);lathe('s',[(.2915,-.10),(.2915,.10)],m='metal#f2d13a',axis='z',parent=r,n=32)
    text('t','SPICY',.15,(0,-.295,0),'polymer#1a1a1a',rot=(pi/2,0,0),depth=.006,parent=r);text('t','SPICY',.15,(0,.295,0),'polymer#1a1a1a',rot=(pi/2,0,pi),depth=.006,parent=r);cyl('cap',.05,.03,(.12,.08,.445),STEEL,axis='z',parent=r)
@item
def p_ball(r):
    cs=['ffffff','e8332c','ffffff','2f8fe0','ffffff','f6c916']
    for i in range(6):
        bm=bmesh.new();n=14;k=5;g=[[bm.verts.new((.45*math.cos(a)*math.cos(b),.45*math.sin(a)*math.cos(b),.45*math.sin(b))) for a in[(i+u/k)*pi/3 for u in range(k+1)]] for b in[(v/n-.5)*pi*.96 for v in range(n+1)]]
        for a in range(n):
            for b in range(k):bm.faces.new((g[a][b],g[a][b+1],g[a+1][b+1],g[a+1][b]))
        from_bm(bm,'g','candy#'+cs[i],r,smooth=80)
    for s in(-1,1):cyl('c',.05,.02,(0,0,s*.445),'candy#ffffff',axis='z',parent=r)
@item
def p_gnome(r):
    lathe('robe',[(0,-.35),(.17,-.35),(.18,-.30),(.15,-.05),(.10,.06),(0,.08)],m='ceramic#2f6fbb',axis='z',parent=r);torus('belt',.166,.016,(0,0,-.17),'ceramic#2a1c14',axis='z',parent=r);box('buck',(.05,.02,.045),(0,.178,-.17),'chrome#f2c230',bevel=.006,parent=r)
    sph('head',.115,(0,0,.11),'ceramic#f0b48c',parent=r);sph('beard',.12,(0,.05,.03),'ceramic#f4f1ea',(1,.75,1.25),(-.2,0,0),parent=r);sph('nose',.034,(0,.125,.115),'ceramic#e88f6c',u=14,v=9,parent=r)
    for s in(-1,1):sph('eye',.017,(s*.042,.10,.145),'eyeblk#0a0a0a',u=10,v=6,parent=r);sph('boot',.07,(s*.075,.05,-.34),'ceramic#3a2417',(.85,1.4,.6),parent=r);sph('hand',.04,(s*.15,.09,-.10),'ceramic#f0b48c',u=14,v=9,parent=r);tube('arm',[(s*.10,0,.02),(s*.17,.02,-.04),(s*.155,.08,-.09)],.038,'ceramic#2f6fbb',r,n=8);sph('brow',.03,(s*.045,.105,.175),'ceramic#f4f1ea',(1.2,.5,.4),u=10,v=6,parent=r)
    lathe('hat',[(.128,.17),(.135,.18),(.10,.28),(.05,.42),(.0,.52)],m='ceramic#d23328',axis='z',parent=r)
@item
def p_duck(r):wl.duck(r,(0,0,-.05),.75)
@item
def p_cone(r):
    IT['h_cone'](r)
    for o in list(r.children):o.data.transform(Matrix.Translation((0,0,-.05))@Matrix.Scale(2,4)@Matrix.Translation((0,0,-.10)))
@item
def p_stool(r):
    cyl('s',.23,.09,(0,0,.33),'candy#d23328',axis='z',bevel=.025,seg=3,parent=r);torus('t',.232,.012,(0,0,.31),STEEL,axis='z',parent=r);cyl('p',.035,.62,(0,0,0),STEEL,axis='z',parent=r);lathe('b',[(0,-.37),(.22,-.37),(.22,-.35),(.06,-.30),(0,-.30)],m=STEEL,axis='z',parent=r);torus('f',.15,.011,(0,0,-.12),STEEL,axis='z',parent=r)
    for i in range(3):a=i*2*pi/3;tube('k',[(0,0,-.12),(.15*math.cos(a),.15*math.sin(a),-.12)],.009,STEEL,r,n=6)
@item
def p_melon(r):
    o=sph('m',.26,(0,0,0),'melon#3f8f3a',(1,1.25,1),u=32,v=20,parent=r);sph('st',.02,(0,-.33,0),'wood#6d4a22',u=8,v=6,parent=r)
# ---- match objects
@item
def g_flag(r):
    lathe('p',[(0,0),(.16,0),(.16,.03),(.05,.06),(.022,.09),(.020,2.1),(0,2.1)],m='metal#e8e4d8',axis='z',parent=r);sph('k',.05,(0,0,2.13),'chrome#f2c230',u=16,v=10,parent=r)
    # the flag is, regrettably, a pair of underpants
    e=empty('cloth',(0,0,1.62),parent=r);bm=bmesh.new();NX,NZ=26,18;g={}
    for i in range(NX+1):
        for j in range(NZ+1):
            x=i/NX;z=j/NZ;X=x-.5
            leg=((abs(X)-.5)**2)*1.0+(z-.12)**2*1.6
            if z<.62 and leg<.060:continue
            if z<.30 and abs(X)>.21:continue
            g[i,j]=bm.verts.new((.03+x*.98,.035*math.sin(x*7+z*2),(z-.5)*.78))
    for i in range(NX):
        for j in range(NZ):
            q=[g.get(k) for k in((i,j),(i+1,j),(i+1,j+1),(i,j+1))]
            if all(q):bm.faces.new(q)
    s=from_bm(bm,'pants','team#ffffff',e,smooth=80);m=s.modifiers.new('s','SOLIDIFY');m.thickness=.02;apply(s);shade(s,60)
    box('band',(.98,.034,.075),(.52,.0,.37),'fabric#f7f5f0',bevel=.01,parent=e)
    for i in range(5):sph('h',.035,(.18+i*.17,-.0,.16+(i%2)*.09),'candy#ff5fa8',(1,.9,1),u=10,v=7,parent=e)
@item
def g_hotdog(r):
    tube('s',[(0,-.24,.03),(0,-.10,.0),(0,.10,.0),(0,.24,.03)],.05,'sausage#b5442a',r,n=12);
    for s in(-1,1):tube('b',[(s*.045,-.19,.0),(s*.06,0,-.02),(s*.045,.19,.0)],.058,'bread#d99a4e',r,n=12,taper=[.6,1,.6])
    tube('m',[((-1)**i*.02,-.2+i*.04,.055) for i in range(11)],.010,'candy#f6c916',r,n=6)
@item
def g_tramp(r):
    lathe('m',[(0,.20),(.62,.20)],m='fabric#262a33',axis='z',parent=r,n=36);torus('r',.72,.065,(0,0,.20),'rubber#ff5fa8',axis='z',parent=r,n=36);torus('r2',.60,.02,(0,0,.205),'glow#38f0d0',axis='z',parent=r,n=36)
    for i in range(6):a=i*pi/3;cyl('l',.03,.2,(.70*math.cos(a),.70*math.sin(a),.09),STEEL,axis='z',parent=r)
@item
def g_peel(r):
    sph('c',.05,(0,0,.05),'banana#f7d21e',(1,1,.8),u=12,v=8,parent=r)
    for i in range(4):a=i*pi/2+.3;tube('p',[(0,0,.07),(.10*math.cos(a),.10*math.sin(a),.05),(.20*math.cos(a+.2),.20*math.sin(a+.2),.012)],.032,'banana#f7d21e',r,n=8,taper=[1,1,.25])
    cyl('s',.016,.05,(0,0,.10),'banana#6b4a1c',axis='z',parent=r)
@item
def g_toast(r):
    extrude('s',[(-.09,-.08),(.09,-.08),(.09,.044),(.104,.07),(.072,.10),(-.072,.10),(-.104,.07),(-.09,.044)],.03,m='toast#c98a3f',bevel=.008,parent=r);extrude('c',[(-.068,-.064),(.068,-.064),(.068,.044),(.072,.068),(-.072,.068),(-.068,.044)],.033,m='toast#f0c987',bevel=.004,parent=r)
@item
def g_fish(r):wl.fish(r,.42)
@item
def g_minduck(r):wl.duck(r,(0,0,0),.26)
@item
def g_plunger(r):
    r2=empty('x',(0,0,0),(-pi/2,0,0),parent=r);wl.W['plunger'](r2)
reset();tot=0;roots=[]
for n,f in IT.items():
    r=empty(n);f(r);bpy.context.view_layer.update();par={};allm=[o for o in tree(r) if o.type=='MESH']
    for o in allm:par.setdefault(o.parent,[]).append(o)
    out=[]
    for p,os_ in par.items():
        inv=p.matrix_world.inverted();j=join(os_,'m_'+n);j.data.transform(inv);j.parent=p;out.append(j)
    bpy.context.view_layer.update()
    for o in out:boxuv(o,1.2 if n[0]=='p' else 3)
    vao(out,20,.12 if n[0]!='p' else .3);tot+=tris(out);roots.append(r);print(n,tris(out))
export(OUT+'/items.glb',roots)
for i,r in enumerate(roots):r.location=((i%9)*1.3,0,-(i//9)*1.5)
render(SHOT+'/items.jpg',(5.2,0,-2),11.5,(.5,1.6,.45),(1500,900),10)
