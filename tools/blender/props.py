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
# ---- content pack 1
DGUN=wl.DGUN
@item
def h_wizard(r):
    lathe('b',[(0,-.004),(.24,.018),(.25,.026),(.24,.034),(.118,.03),(0,.03)],m='fabric#3b2a8c',axis='z',parent=r,n=36);tube('c',[(0,0,.0),(0,-.002,.10),(.012,-.01,.20),(.03,-.03,.30),(.085,-.05,.37),(.155,-.06,.345)],.118,'fabric#3b2a8c',r,n=18,taper=[1,.86,.62,.40,.24,.05]);torus('bd',.113,.014,(0,0,.045),'fabric#f2c230',axis='z',parent=r)
    for i in range(9):a=i*2.4;z=.09+i*.024;q=.116*(1-z/.36);extrude('st',[(.018*(1 if j%2==0 else .42)*math.cos(j*pi/5),.018*(1 if j%2==0 else .42)*math.sin(j*pi/5)) for j in range(10)],.004,((q+.006)*math.sin(a)+.02*z,-(q+.006)*math.cos(a)-.03*z,z),'glow#ffe07a',rot=(0,0,a+pi/2),bevel=0,parent=r)
@item
def h_pirate(r):
    lathe('d',[(0,.135),(.07,.125),(.115,.075),(.128,.0),(0,0)],m='fabric#211c22',axis='z',parent=r,n=30)
    bm=bmesh.new();n=48;R=[]
    for i in range(n):a=i*2*pi/n;k=.5+.5*math.cos(3*a+pi/2*3);rr=.165+.075*k;R.append((bm.verts.new((.125*math.cos(a),.125*math.sin(a),.01)),bm.verts.new((rr*math.cos(a),rr*math.sin(a),.02+.02*k)),bm.verts.new(((.158+.05*k)*math.cos(a),(.158+.05*k)*math.sin(a),.145-.055*k))))
    for i in range(n):
        A,B=R[i],R[(i+1)%n]
        for j in(0,1):bm.faces.new((A[j],A[j+1],B[j+1],B[j]))
    s=from_bm(bm,'brim','fabric#2a232c',r,smooth=80);m=s.modifiers.new('s','SOLIDIFY');m.thickness=.010;apply(s);shade(s,60)
    sph('sk',.036,(0,.168,.095),'bone#f3ecd8',(1,.5,.95),parent=r);box('jw',(.040,.02,.022),(0,.168,.064),'bone#f3ecd8',bevel=.006,parent=r)
    for x in(-1,1):sph('se',.0095,(x*.0135,.186,.098),'eyeblk#0a0a0a',u=8,v=5,parent=r);cyl('cb',.0065,.105,(0,.158,.058),'bone#f3ecd8',rot=(0,pi/2+x*.42,0),n=8,parent=r)
    tube('fe',[(.12,-.05,.10),(.17,-.10,.20),(.15,-.18,.27),(.08,-.24,.27)],.026,'fabric#e23c4a',r,n=8,taper=[.4,1.1,1,.15])
@item
def h_lamp(r):
    lathe('s',[(.085,.225),(.175,.0),(.180,.0),(.090,.228)],m='fabric#f2d9a2',axis='z',parent=r,n=36);torus('t1',.178,.007,(0,0,.002),'fabric#b8443a',axis='z',parent=r);torus('t2',.088,.006,(0,0,.226),'fabric#b8443a',axis='z',parent=r);sph('bl',.050,(0,0,.12),'glow#ffd98a',(1,1,1.2),parent=r);cyl('nk',.02,.06,(0,0,.05),'chrome#c9a24a',axis='z',parent=r)
    for i in range(24):a=i*pi/12;sph('tz',.0085,(.18*math.cos(a),.18*math.sin(a),-.014),'fabric#b8443a',(1,1,1.6),u=8,v=5,parent=r)
    tube('ch',[(.03,.02,.05),(.045,.06,-.01),(.05,.10,-.05)],.0028,'chrome#c9a24a',r,n=5)
@item
def h_pine(r):
    sph('p',.118,(0,0,.105),'polymer#d99a24',(1,1,1.18),u=28,v=18,parent=r)
    for k in range(6):
        for i in range(11):
            z=-.10+k*.040;q=math.sqrt(max(.02,1-(z/.139)**2))*.118;a=(i+.5*(k%2))*2*pi/11;cyl('sp',.017,.020,(q*math.cos(a),q*math.sin(a),.105+z),'polymer#b8741a' if (i+k)%2 else 'polymer#e6b23a',r2=.003,n=4,bevel=0,rot=(0,pi/2-.6*z/.139,a),parent=r)
    for i in range(14):a=i*2.4;t=i/14;tube('lf',[(0,0,.225),(.045*math.cos(a)*(1.3-t),.045*math.sin(a)*(1.3-t),.29+.04*t),(.105*math.cos(a)*(1.25-t),.105*math.sin(a)*(1.25-t),.33+.10*t)],.017,'leaf#3f9440' if i%2 else 'leaf#2f7a38',r,n=6,taper=[1,1,.08])
@item
def h_bowl(r):
    lathe('g',[(.09,0),(.150,.05),(.168,.115),(.150,.180),(.110,.215),(.118,.225),(.105,.225)],m='glass#d8f3ff',axis='z',parent=r,n=34);cyl('w',.150,.006,(0,0,.160),'glass#6fd0ff',axis='z',bevel=0,n=34,parent=r);sph('w2',.146,(0,0,.098),'glass#6fd0ff',(1,1,.62),parent=r);lathe('gr',[(0,.0),(.095,.0),(.120,.028),(0,.036)],m='candy#ff8ac0',axis='z',parent=r)
    f=empty('spin',(0,0,.10),parent=r);k=empty('fk',(.072,0,0),parent=f);wl.fish(k,.085,'fish#ff8a1f','fish#ffd08a')
    for i in range(4):tube('wd',[(-.05+.012*i,.04-.02*i,.03),(-.055+.014*i,.045-.02*i,.08),(-.045+.012*i,.04-.02*i,.125)],.006,'leaf#3fa050',r,n=5,taper=[1,1,.3])
@item
def h_cowboy(r):
    lathe('c',[(0,.150),(.05,.158),(.090,.150),(.105,.10),(.118,.015),(0,.01)],m='hair#9a6234',axis='z',parent=r,n=32)
    bm=bmesh.new();n=40;K=6;G=[]
    for k in range(K+1):
        t=k/K;G.append([])
        for i in range(n):a=i*2*pi/n;rr=.112+t*(.135+.035*abs(math.sin(a)));G[-1].append(bm.verts.new((rr*math.cos(a)*(1-.12*t),rr*math.sin(a),.014+.095*t*t*math.cos(a)**2-.022*t*math.sin(a)**2)))
    for k in range(K):
        for i in range(n):bm.faces.new((G[k][i],G[k+1][i],G[k+1][(i+1)%n],G[k][(i+1)%n]))
    s=from_bm(bm,'brim','hair#9a6234',r,smooth=80);m=s.modifiers.new('s','SOLIDIFY');m.thickness=.010;apply(s);shade(s,60)
    torus('bd',.114,.010,(0,0,.032),'fabric#3a2116',axis='z',parent=r);extrude('star',[(.030*(1 if j%2==0 else .45)*math.sin(j*pi/5),.030*(1 if j%2==0 else .45)*math.cos(j*pi/5)) for j in range(10)],.008,(0,.118,.045),'chrome#f2c230',rot=(0,0,pi/2),bevel=.001,parent=r)
@item
def h_form(r):
    # a paper hat folded from form 27B
    P='plastic#fbf8ee';bm=bmesh.new();v=[bm.verts.new(p) for p in((-.19,0,.05),(0,.075,.015),(.19,0,.05),(0,-.075,.015),(-.155,0,.10),(0,.055,.095),(.155,0,.10),(0,-.055,.095),(0,0,.265))]
    for f in((0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,8),(5,6,8),(6,7,8),(7,4,8)):bm.faces.new([v[i] for i in f])
    s=from_bm(bm,'h',P,r,smooth=20);m=s.modifiers.new('s','SOLIDIFY');m.thickness=.005;apply(s);shade(s,20)
    text('t','FORM 27B',.030,(0,.0560,.135),'polymer#1f2a5a',rot=(pi/2-.31,0,pi),depth=.0015,parent=r);text('d','DENIED',.042,(0,.076,.058),'polymer#cf1f2e',rot=(pi/2-.24,-.16,pi),depth=.0015,parent=r)
@item
def h_halo(r):
    torus('h',.125,.016,(0,0,.17),'glow#ffe58a',axis='z',n=36,parent=r);tube('w',[(0,-.12,.17),(0,-.17,.10),(0,-.12,-.02)],.004,STEEL,r,n=6)
    cyl('tag',.022,.004,(0,-.17,.06),'plastic#f3e6c4',n=14,bevel=0,parent=r)
@item
def f_patch(r):
    lathe('p',[(0,.020),(.06,.014),(.098,.0),(.09,-.006),(0,.004)],(.128,-.025,.235),m='fabric#1c1a20',axis='y',parent=r,n=26);tube('s',[(.21,-.05,.28),(.30,-.16,.32),(.30,-.30,.34)],.009,'fabric#1c1a20',r,n=6);tube('s2',[(.05,-.02,.30),(-.10,-.06,.40),(-.24,-.20,.46)],.009,'fabric#1c1a20',r,n=6)
    sph('sk',.026,(.128,-.004,.240),'bone#f3ecd8',(1,.35,.95),u=14,v=9,parent=r)
    for x in(-1,1):sph('e',.007,(.128+x*.010,.005,.243),'eyeblk#0a0a0a',u=8,v=5,parent=r)
@item
def f_carrot(r):
    tube('c',[(0,-.03,0),(0,.07,.008),(0,.17,-.004),(0,.27,-.028)],.050,'polymer#f07a1c',r,n=14,taper=[1.1,.95,.62,.10])
    for i in range(5):torus('rg',.047-.0075*i,.0035,(0,.02+.045*i,.004-.0015*i*i),'polymer#c85c10',n=18,k=5,parent=r)
@item
def f_3d(r):
    for s,c in((-1,'glass2#e0202e'),(1,'glass2#18a8e8')):
        box('l',(.165,.008,.115),(s*.120,-.018,.235),c,rot=(.1,0,0),bevel=.006,parent=r)
        for z in(-1,1):box('f',(.225,.012,.030),(s*.118,-.016,.235+z*.069),'plastic#ffffff',rot=(.1,0,0),bevel=.003,parent=r)
        for x in(-1,1):box('f2',(.026,.012,.160),(s*.120+x*.095,-.016,.235),'plastic#ffffff',rot=(.1,0,0),bevel=.003,parent=r)
        box('t',(.008,.28,.030),(s*.235,-.155,.235),'plastic#ffffff',rot=(0,0,-s*.22),bevel=.002,parent=r)
@item
def f_lips(r):
    for z,k in((.022,1),(-.030,-1)):tube('u',[(-.105,-.03,-.085),(-.055,.028,-.085+z*1.3),(0,.045,-.085+z*(.75 if k>0 else 1.2)),(.055,.028,-.085+z*1.3),(.105,-.03,-.085)],.030,'candy#e8204a',r,n=12,taper=[.2,1,.9 if k>0 else 1.15,1,.2])
@item
def f_mask(r):
    for s in(-1,1):torus('m',.092,.022,(s*.118,-.02,.235),'rubber#ffb000',n=26,k=8,parent=r);cyl('g',.085,.006,(s*.118,-.010,.235),'glass#bfefff',bevel=0,parent=r);tube('st',[(s*.20,-.03,.24),(s*.29,-.14,.24),(s*.30,-.28,.24)],.013,'rubber#ffb000',r,n=6)
    tube('sn',[(-.20,-.02,.03),(-.31,-.05,.06),(-.33,-.06,.28),(-.31,-.06,.50)],.020,'rubber#ff5a2a',r,n=8);cyl('st2',.022,.06,(-.31,-.06,.52),'rubber#ffffff',axis='z',n=14,parent=r)
@item
def p_chair(r):
    for i in range(5):a=i*2*pi/5+.3;tube('l',[(0,0,-.36),(.14*math.cos(a),.14*math.sin(a),-.385),(.26*math.cos(a),.26*math.sin(a),-.40)],.020,DGUN,r,n=6);sph('w',.036,(.265*math.cos(a),.265*math.sin(a),-.445),RUB,u=12,v=8,parent=r)
    cyl('p',.026,.26,(0,0,-.24),STEEL,axis='z',parent=r);box('s',(.50,.50,.10),(0,0,-.06),'fabric#c8432f',bevel=.04,seg=4,parent=r);box('b',(.46,.08,.50),(0,-.25,.26),'fabric#c8432f',rot=(-.10,0,0),bevel=.035,seg=4,parent=r);tube('bs',[(0,-.10,-.12),(0,-.27,-.10),(0,-.30,.10)],.018,DGUN,r,n=6)
    for s in(-1,1):tube('ar',[(s*.24,-.12,-.06),(s*.30,-.10,.02),(s*.30,.0,.13)],.014,DGUN,r,n=6);box('ap',(.06,.26,.03),(s*.30,.02,.145),RUB,bevel=.012,parent=r)
@item
def p_bear(r):
    B='fabric#c98a4e';L='fabric#f0cfa0';sph('bd',.30,(0,0,-.10),B,(1,.92,1.08),parent=r);sph('bl',.21,(0,.13,-.10),L,(1,.75,1.1),parent=r);sph('hd',.235,(0,.03,.27),B,(1.05,.95,.95),parent=r);sph('mz',.10,(0,.22,.23),L,(1.1,.9,.8),parent=r);sph('ns',.034,(0,.305,.255),'eyeblk#0a0a0a',(1.2,.8,.8),u=12,v=8,parent=r)
    for s in(-1,1):sph('er',.085,(s*.18,.0,.44),B,(1,.55,1),u=16,v=10,parent=r);sph('ei',.055,(s*.18,.035,.44),L,(1,.5,1),u=12,v=8,parent=r);sph('ey',.028,(s*.085,.23,.32),'eyeblk#0a0a0a',u=12,v=8,parent=r);sph('am',.11,(s*.29,.10,-.02),B,(.85,1.2,1.1),parent=r);sph('lg',.125,(s*.17,.19,-.32),B,(1,1.35,.9),parent=r);sph('pw',.075,(s*.17,.345,-.32),L,(1,.35,1),u=14,v=9,parent=r)
    for s in(-1,1):cyl('bw',.075,.11,(s*.065,.20,.08),'fabric#e23c5a',r2=.022,rot=(0,-s*pi/2,0),n=14,parent=r)
    sph('bk',.03,(0,.22,.08),'fabric#e23c5a',u=10,v=7,parent=r)
@item
def g_bee(r):wl.bee(r,.30)
@item
def g_bowl(r):
    sph('b',.20,(0,0,0),'swirl#4a2bd0',u=36,v=24,parent=r)
    for x,y in((-.035,.03),(.035,.03),(0,-.035)):sph('h',.024,(x,y,.182),'dark#0a0812',u=12,v=8,parent=r)
@item
def g_paper(r):
    random.seed(5)
    for i in range(12):box('p',(.42,.56,.035),(random.uniform(-.03,.03),random.uniform(-.03,.03),.02+i*.038),'plastic#fbf8ee' if i%4 else 'plastic#f6b8c0',rot=(0,0,random.uniform(-.2,.2)),bevel=.003,seg=1,parent=r)
    text('t','CASE CLOSED',.060,(0,0,.462),'polymer#cf1f2e',rot=(0,0,.35),depth=.002,parent=r)
@item
def g_rocket(r):
    lathe('b',[(0,-.30),(.10,-.30),(.12,-.24),(.12,.18),(0,.18)],m='plastic#e23c4a',axis='z',parent=r);lathe('n',[(.135,.17),(0,.40)],m='plastic#f2c230',axis='z',parent=r)
    for i in range(3):torus('s',.121,.012,(0,0,-.16+i*.12),'plastic#ffffff',axis='z',parent=r)
    for i in range(4):a=i*pi/2;box('f',(.12,.012,.16),(.16*math.cos(a),.16*math.sin(a),-.26),'plastic#2f8fe0',rot=(0,0,a),bevel=.002,parent=r)
    cyl('st',.014,.75,(0,0,-.55),'wood#c79a68',axis='z',n=8,parent=r)
@item
def g_wheel(r):
    """ferris wheel, radius 8, axle at origin, turning about Y"""
    W='metal#f3ecdc';RD='metal#d8323a';w=empty('turn',(0,0,0),parent=r);n=12
    for y in(-.9,.9):
        torus('rim',8,.13,(0,y,0),RD,axis='y',n=72,k=8,parent=w);torus('rim2',5.2,.07,(0,y,0),W,axis='y',n=60,k=6,parent=w)
        for i in range(n):a=i*2*pi/n;cyl('sp',.07,8,(4*math.cos(a),y,4*math.sin(a)),W,rot=(0,pi/2-a,0),n=8,bevel=0,parent=w);b=a+pi/n;sph('bb',.15,(8*math.cos(a),y*1.14,8*math.sin(a)),'glow#ffd27a',u=8,v=6,parent=w);sph('bb',.15,(8*math.cos(b),y*1.14,8*math.sin(b)),'glow#ff7a5a',u=8,v=6,parent=w);sph('bb',.11,(5.2*math.cos(a),y*1.12,5.2*math.sin(a)),'glow#7ae0ff',u=8,v=6,parent=w)
    cyl('hub',.75,2.3,(0,0,0),RD,parent=w,bevel=.05);cyl('ax',.22,3.6,(0,0,0),W,parent=w)
    for i in range(n):
        a=i*2*pi/n;g=empty(f'car{i}',(8*math.cos(a),0,8*math.sin(a)),parent=w);c=('candy#e23c4a','candy#2fa6a0','candy#f4c02c','candy#7b52e0')[i%4]
        cyl('pv',.06,1.9,(0,0,0),W,parent=g,n=8,bevel=0);lathe('tub',[(0,-2.0),(.6,-1.95),(.92,-1.5),(.96,-1.12),(.88,-1.12),(.82,-1.45),(0,-1.7)],m=c,axis='z',n=16,parent=g);lathe('rf',[(0,-.02),(1.05,-.32),(1.0,-.36),(0,-.14)],m=c,axis='z',n=16,parent=g)
        for k in range(4):b=k*pi/2+.78;cyl('pl',.03,.9,(.8*math.cos(b),.8*math.sin(b),-.74),W,axis='z',n=6,bevel=0,parent=g)
    for y in(-1.6,1.6):
        for s in(-1,1):cyl('lg',.20,11.4,(s*2.3,y,-5.0),W,rot=(0,s*-.42,0),n=10,bevel=0,parent=r)
        box('ft',(9.6,.4,.4),(0,y,-10.0),W,bevel=.03,parent=r)
reset();tot=0;roots=[]
for n,f in IT.items():
    r=empty(n);f(r);bpy.context.view_layer.update();par={};allm=[o for o in tree(r) if o.type=='MESH']
    for o in allm:par.setdefault(o.parent,[]).append(o)
    out=[]
    for p,os_ in par.items():
        inv=p.matrix_world.inverted();j=join(os_,'m_'+n);j.data.transform(inv);j.parent=p;out.append(j)
    bpy.context.view_layer.update()
    for o in out:boxuv(o,.4 if n=='g_wheel' else 1.2 if n[0]=='p' else 3)
    vao(out,20 if n!='g_wheel' else 6,.12 if n[0]!='p' else .3);tot+=tris(out);roots.append(r);print(n,tris(out))
export(OUT+'/items.glb',roots)
nw=[r for r in roots if r.name in os.environ.get('SHOW','').split(',')] or [r for r in roots if r.name!='g_wheel']
for r in roots:
    if r not in nw:
        for o in tree(r):o.hide_render=True
for i,r in enumerate(nw):r.location=((i%9)*1.3,0,-(i//9)*1.5)
rows=(len(nw)+8)//9;render(SHOT+'/items.jpg',(5.2,0,-.75*(rows-1)),11.5,(.5,1.6,.45),(1500,220*rows+80),10)
