"""All the weapons. Origin = right-hand grip. Animated parts are separate named children.
The rifle and pistol silhouettes are built from scratch using the uploaded AR and 9 mm as reference."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from bl import *
pi=math.pi
UNDER=Matrix(((0,1,0),(0,0,1),(1,0,0))).to_euler()   # local X->up, Y->right, Z->forward: palm-up hold under a barrel
W={}
def weapon(f):W[f.__name__]=f;return f
BLK='polymer#23252a';TAN='polymer#a8824f';DTAN='polymer#7d5f38';GUN='gunmetal#5a5e66';DGUN='gunmetal#33363c';STEEL='chrome#c9ced6';RUB='rubber#1c1c1e';DUCK='rubber#ffc814';ORG='rubber#ff7a12'
def pts(root,muz,gl=None,glrot=UNDER,sight=(0,-.12,.12),eject=None):
    empty('muzzle',muz,parent=root);empty('sight',sight,parent=root)
    if gl:empty('gripL',gl,glrot,parent=root)
    if eject:empty('eject',eject,parent=root)
def part(root,name,loc=(0,0,0)):return empty(name,loc,parent=root)
def duck(par,loc,s,name='duck'):
    r=empty(name,loc,parent=par)
    def a(o):o.parent=r
    a(sph('db',.5*s,(0,0,0),DUCK,(.8,1.05,.62)));a(sph('dh',.30*s,(0,.34*s,.42*s),DUCK));a(sph('dt',.2*s,(0,-.5*s,.16*s),DUCK,(.7,1,.6),(.6,0,0)))
    a(sph('bk',.17*s,(0,.66*s,.36*s),ORG,(.85,1,.32)))
    for x in(-1,1):a(sph('wg',.26*s,(x*.36*s,-.04*s,.05*s),DUCK,(.35,1.1,.7)));a(sph('ey',.055*s,(x*.15*s,.58*s,.52*s),'eyeblk#0a0a0a',u=10,v=6))
    return r
def rail(par,y0,y1,z,x=0,w=.022):
    n=int((y1-y0)/.0125)
    box('railbase',(w*.8,y1-y0,.007),(x,(y0+y1)/2,z-.002),DGUN,bevel=.001,parent=par)
    for i in range(n):box('rt',(w,.0068,.006),(x,y0+.006+i*.0125,z+.004),DGUN,bevel=.0012,seg=1,parent=par)
def grip(par,m=BLK,rake=.3,l=.10,w=.034,d=.046):
    o=extrude('grip',[(-.028,.035),(.022,.035),(.020,0),(.010,-l),(-.034,-l-.004),(-.026,-.02)],w,(0,0,0),m,bevel=.009,seg=3,parent=par)
    for i in range(5):box('gr',(w+.003,.034,.004),(0,-.006-.003*i,-.01-.016*i),RUB,bevel=.001,seg=1,parent=par)
    return o
def guard(par,y=.045,z=.012):tube('guard',[(0,y-.025,z-.005),(0,y-.02,z-.03),(0,y+.02,z-.034),(0,y+.045,z-.02),(0,y+.045,z+.015)],.0042,DGUN,par,n=8)
def trigger(par,y=.042,z=.02):
    t=part(par,'trigger',(0,y,z));tube('trg',[(0,0,.006),(0,.007,-.008),(0,.001,-.022)],.0036,STEEL,t,n=6);return t

@weapon
def quack(r):
    grip(r,DTAN);trigger(r);guard(r)
    extrude('lower',[(-.05,.03),(-.05,.062),(.17,.062),(.17,.03),(.13,.012),(.075,.012),(.07,.03)],.036,m=TAN,bevel=.005,parent=r)
    extrude('upper',[(-.06,.06),(-.06,.092),(-.04,.102),(.20,.102),(.20,.06)],.040,m=TAN,bevel=.006,parent=r)
    box('port',(.004,.055,.017),(.0205,.07,.082),DGUN,bevel=.001,parent=r)
    box('pin1',(.044,.008,.008),(0,-.03,.05),STEEL,bevel=.003,parent=r);box('pin2',(.044,.008,.008),(0,.15,.05),STEEL,bevel=.003,parent=r)
    box('sel',(.044,.022,.007),(0,.0,.048),BLK,rot=(.5,0,0),bevel=.002,parent=r)
    hg=box('hand',(.048,.23,.052),(0,.315,.079),TAN,bevel=.010,seg=3,parent=r)
    for i in range(6):
        for s in(-1,1):box('vent',(.004,.022,.010),(s*.0235,.225+i*.036,.080),DGUN,bevel=.003,parent=r)
    rail(r,-.05,.42,.108);cyl('barrel',.0095,.13,(0,.47,.080),DGUN,parent=r)
    cyl('gasblk',.016,.03,(0,.445,.082),DGUN,parent=r)
    # stock
    cyl('buffer',.015,.11,(0,-.105,.077),DGUN,parent=r)
    extrude('stock',[(-.11,.096),(-.245,.098),(-.258,.085),(-.262,-.03),(-.245,-.034),(-.205,.018),(-.11,.052)],.034,m=TAN,bevel=.007,seg=3,parent=r)
    box('butt',(.037,.016,.132),(0,-.262,.032),RUB,bevel=.006,parent=r);box('cheek',(.040,.09,.018),(0,-.175,.094),DTAN,bevel=.007,parent=r)
    # fold-up foregrip + stubby optic like the reference rifle
    extrude('afg',[(.24,.054),(.36,.054),(.35,.040),(.27,.022),(.25,.030)],.030,m=DTAN,bevel=.006,parent=r)
    lathe('scope',[(0,-.052),(.016,-.052),(.0185,-.046),(.0185,-.03),(.014,-.024),(.014,.022),(.020,.034),(.020,.056),(.017,.056)],(0,.06,.142),m=DTAN,parent=r)
    box('mount',(.020,.045,.022),(0,.06,.122),DGUN,bevel=.003,parent=r);cyl('turret',.008,.012,(0,.058,.162),DGUN,axis='z',parent=r)
    cyl('lens',.0165,.002,(0,.115,.142),'glass#4fd0ff',bevel=0,parent=r);cyl('lens2',.0145,.002,(0,.008,.142),'glass#4fd0ff',bevel=0,parent=r)
    b=part(r,'bolt',(0,0,0));box('charge',(.030,.012,.007),(.016,.02,.094),STEEL,bevel=.002,parent=b);cyl('knob',.0045,.03,(.032,.02,.094),STEEL,axis='x',parent=b)
    m=part(r,'mag',(0,.105,.02));extrude('magb',[(-.024,.02),(.024,.02),(.036,-.13),(-.012,-.142)],.024,m=BLK,bevel=.004,parent=m)
    for i in range(4):box('mr',(.0265,.036,.004),(0,.003+i*.0028,-.03-i*.025),RUB,rot=(.09,0,0),bevel=.001,seg=1,parent=m)
    d=duck(r,(0,.565,.080),.115);box('strap',(.006,.05,.004),(0,.53,.112),RUB,bevel=.001,parent=r);torus('clamp',.013,.004,(0,.515,.08),STEEL,parent=r)
    pts(r,(0,.66,.10),(0,.30,.030),sight=(0,-.06,.142),eject=(.03,.07,.085))

@weapon
def toaster(r):
    W_='wood#7a4a26';CH='chrome#d9dde2'
    grip(r,W_);trigger(r);guard(r)
    extrude('stock',[(-.03,.06),(-.03,.012),(-.10,-.012),(-.26,-.052),(-.27,.05),(-.12,.062)],.036,m=W_,bevel=.010,seg=3,parent=r);box('pad',(.038,.014,.105),(0,-.268,0),RUB,bevel=.005,parent=r)
    box('recv',(.044,.13,.055),(0,.05,.055),GUN,bevel=.006,parent=r)
    # an actual toaster
    box('toast_body',(.105,.17,.120),(0,.175,.100),CH,bevel=.026,seg=5,parent=r);box('toast_base',(.110,.176,.022),(0,.175,.046),'polymer#2b2b30',bevel=.006,parent=r)
    for s in(-1,1):box('slot',(.022,.135,.004),(s*.024,.175,.1605),'dark#120806',bevel=.001,parent=r);box('coil',(.018,.12,.002),(s*.024,.175,.1625),'glow#ff4a10',bevel=0,parent=r)
    lv=part(r,'lever',(.056,.235,.135));box('lv',(.022,.016,.012),(.006,0,0),'rubber#c0392b',bevel=.004,parent=lv);box('lvs',(.003,.006,.075),(.0535,.235,.10),'dark#120806',bevel=0,parent=r)
    dl=part(r,'dial',(.0535,.135,.085));cyl('dlk',.017,.012,(.004,0,0),BLK,axis='x',parent=dl);box('dlm',(.004,.004,.014),(.011,0,.006),'glow#ffd24a',bevel=.001,parent=dl)
    for s in(-1,1):
        lathe('bar',[(.0,-.10),(.019,-.10),(.019,.10),(.021,.10),(.021,.125),(.015,.125),(.015,.09)],(s*.021,.36,.098),m=DGUN,parent=r)
    box('rib',(.012,.21,.006),(0,.355,.120),DGUN,bevel=.002,parent=r);sph('bead',.005,(0,.47,.127),'chrome#e8b84a',u=10,v=6,parent=r)
    p=part(r,'pump',(0,.35,.062));box('pmp',(.052,.105,.038),(0,0,0),W_,bevel=.012,seg=3,parent=p)
    for i in range(6):box('pg',(.0545,.006,.03),(0,-.038+i*.015,-.002),'wood#4d2c14',bevel=.002,seg=1,parent=p)
    for k,s in enumerate((-1,1)):
        t=part(r,f'toast{k}',(s*.024,.175,.135))
        extrude('sl',[(-.045,-.04),(.045,-.04),(.045,.022),(.052,.035),(.036,.05),(-.036,.05),(-.052,.035),(-.045,.022)],.014,m='toast#c98a3f',bevel=.004,parent=t);extrude('cr',[(-.034,-.032),(.034,-.032),(.034,.022),(.036,.034),(-.036,.034),(-.034,.022)],.0155,m='toast#f0c987',bevel=.002,parent=t)
    tube('cord',[(-.03,.10,.06),(-.08,.07,.02),(-.05,.02,-.05),(-.09,-.04,-.10),(-.06,-.10,-.12)],.004,RUB,r);box('plug',(.02,.028,.016),(-.058,-.115,-.124),RUB,bevel=.004,parent=r)
    pts(r,(0,.50,.10),(0,.35,.040),sight=(0,-.10,.137),eject=(.03,.05,.07))

@weapon
def swapper(r):
    G='polymer#3b5a4c';G2='polymer#28392f'
    extrude('chassis',[(-.03,.03),(-.03,.07),(.36,.07),(.36,.045),(.12,.030)],.042,m=G,bevel=.007,parent=r);grip(r,G2);trigger(r);guard(r)
    extrude('stock',[(-.03,.07),(-.03,.035),(-.10,.012),(-.13,-.052),(-.27,-.06),(-.28,.075),(-.16,.080),(-.13,.066)],.036,m=G,bevel=.009,seg=3,parent=r);box('hole',(.040,.055,.030),(0,-.165,.0),G2,bevel=.012,seg=3,parent=r);box('butt',(.038,.016,.14),(0,-.283,.006),RUB,bevel=.006,parent=r)
    cyl('recv',.021,.21,(0,.075,.086),DGUN,parent=r);lathe('barrel',[(.0,-.24),(.015,-.24),(.012,.0),(.0095,.24),(.017,.245),(.019,.255),(.019,.31),(.012,.315),(.008,.30)],(0,.42,.086),m=DGUN,parent=r)
    # swap coils: magenta and cyan rings that spin in opposite directions
    for i,(c,n) in enumerate((('glow#ff3da5','coilA'),('glow#28d7ff','coilB'))):
        k=part(r,n,(0,.44+i*.075,.086));torus('co',.036,.0065,(0,0,0),c,parent=k,n=26,k=8)
        for j in range(3):a=j*2*pi/3+i;box('sp',(.006,.012,.026),(.022*math.cos(a),0,.022*math.sin(a)),STEEL,rot=(0,-a+pi/2,0),bevel=.002,parent=k)
    lathe('scope',[(0,-.125),(.018,-.125),(.021,-.115),(.021,-.08),(.0145,-.066),(.0145,.05),(.026,.085),(.026,.14),(.022,.14)],(0,.07,.150),m=BLK,parent=r)
    for y in(.03,.115):box('mt',(.018,.018,.03),(0,y,.120),DGUN,bevel=.003,parent=r)
    cyl('tur',.0095,.016,(0,.068,.170),BLK,axis='z',parent=r);cyl('tur2',.0095,.016,(.02,.068,.150),BLK,axis='x',parent=r);cyl('lens',.022,.002,(0,.205,.150),'glass#ff62c0',bevel=0,parent=r)
    b=part(r,'bolt',(0,.0,.086));cyl('bl',.010,.09,(0,-.05,0),STEEL,parent=b);tube('bh',[(.0,-.02,0),(.03,-.025,-.004),(.052,-.03,-.022)],.005,STEEL,b,n=8);sph('bk',.011,(.054,-.031,-.025),BLK,u=14,v=8,parent=b)
    m=part(r,'mag',(0,.12,.03));box('mg',(.028,.075,.075),(0,0,-.03),G2,bevel=.005,parent=m)
    for s in(-1,1):tube('leg',[(s*.018,.33,.05),(s*.022,.40,.036),(s*.020,.47,.040)],.0045,DGUN,r,n=6)
    pts(r,(0,.74,.086),(0,.27,.032),sight=(0,-.14,.150),eject=(.03,.05,.09))

@weapon
def bass(r):
    C='polymer#1e2530';AC='rubber#ff4d3a'
    lathe('tube',[(.045,-.24),(.060,-.24),(.060,-.20),(.052,-.19),(.052,.16),(.062,.18),(.085,.26),(.092,.262),(.092,.275),(.080,.275),(.050,.19),(.045,.10),(.045,-.24)],(0,.09,.105),m='metal#3a6f8f',parent=r)
    for y in(-.10,.06,.20):torus('band',.053,.005,(0,y,.105),STEEL,parent=r)
    # subwoofers either side
    for s in(-1,1):
        box('cab',(.055,.15,.13),(s*.088,-.02,.105),C,bevel=.010,parent=r)
        k=part(r,'coneR' if s>0 else 'coneL',(s*.114,-.02,.105));lathe('cone',[(0,.004),(.014,.010),(.018,-.004),(.046,.010),(.052,.014),(.056,.006)],m=RUB,rot=(0,s*pi/2,0),parent=k);sph('cap',.016,(s*.004,0,0),STEEL,(.45,1,1),parent=k)
        torus('ring',.056,.004,(s*.116,-.02,.105),AC,axis='x',parent=r)
    grip(r,RUB,l=.095);trigger(r);guard(r);box('gm',(.030,.07,.03),(0,.005,.045),DGUN,bevel=.005,parent=r)
    fg=box('fg',(.032,.036,.09),(0,.20,.015),RUB,bevel=.010,seg=3,parent=r)
    box('lcd',(.05,.052,.028),(-.02,-.02,.176),C,bevel=.005,parent=r);box('scr',(.040,.002,.018),(-.02,-.0465,.177),'glow#38ff9c',bevel=0,parent=r);tube('irn',[(0,.33,.19),(0,.33,.215)],.003,AC,r,n=6)
    # the bass itself, peeking out
    f=part(r,'fish',(0,.30,.105));fish(f,.17)
    cyl('hatch',.056,.012,(0,-.155,.105),AC,parent=r)
    pts(r,(0,.40,.105),(0,.20,-.005),(0,0,0),sight=(0,-.16,.212))

def fish(par,L,m='fish#6d8f4e',belly='fish#d9d2a0'):
    s=L;sph('fb',.5*s,(0,0,0),m,(.42,1.1,.60),parent=par,u=20,v=14);sph('fbl',.46*s,(0,.02*s,-.05*s),belly,(.40,1.05,.52),parent=par,u=18,v=12)
    extrude('ft',[(-.48*s,.05*s),(-.86*s,.30*s),(-.76*s,0),(-.86*s,-.30*s),(-.48*s,-.05*s)],.03*s,m=m,bevel=.008*s,parent=par);extrude('fd',[(.18*s,.26*s),(-.02*s,.46*s),(-.32*s,.40*s),(-.30*s,.18*s)],.025*s,m=m,bevel=.006*s,parent=par)
    torus('lip',.10*s,.035*s,(0,.52*s,-.02*s),'fish#e0a58a',parent=par,n=16,k=6,scale=(.8,1,1))
    for x in(-1,1):sph('fe',.075*s,(x*.17*s,.34*s,.12*s),'eyewht#fffbe8',u=12,v=8,parent=par);sph('fp',.04*s,(x*.215*s,.365*s,.12*s),'eyeblk#0a0a0a',u=10,v=6,parent=par);extrude('fn',[(.1*s,-.04*s),(-.16*s,-.16*s),(-.10*s,.02*s)],.02*s,(x*.22*s,0,0),m,rot=(0,0,-x*.35),bevel=.004*s,parent=par)

@weapon
def gumball(r):
    RD='metal#d4322a'
    box('body',(.085,.20,.080),(0,.06,.070),RD,bevel=.018,seg=4,parent=r);box('trim',(.088,.205,.010),(0,.06,.058),STEEL,bevel=.003,parent=r)
    sph('dome',.085,(0,.03,.185),'glass#dff4ff',u=28,v=18,parent=r);cyl('neck',.062,.022,(0,.03,.114),STEEL,axis='z',parent=r);cyl('lid',.040,.018,(0,.03,.268),RD,axis='z',parent=r);sph('nub',.012,(0,.03,.284),STEEL,u=12,v=8,parent=r)
    g=part(r,'balls',(0,.03,.185));random.seed(4);cs=['e8332c','2f8fe0','f6c916','3bb54a','f27bb5','f07c1c','ffffff'];k=0
    while k<46:
        p=V((random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1,.35)))
        if p.length>1:continue
        sph('gb',.0165,p*.064,'candy#'+cs[k%7],u=10,v=7,parent=g);k+=1
    box('coin',(.004,.040,.052),(.0435,.02,.085),STEEL,bevel=.002,parent=r);kn=part(r,'crank',(.047,.02,.078));cyl('ck',.012,.012,(.004,0,0),STEEL,axis='x',parent=kn);box('ckb',(.006,.036,.010),(.012,0,0),STEEL,bevel=.003,parent=kn)
    s=part(r,'spin',(0,.16,.070))
    for i in range(6):
        a=i*pi/3;lathe('bar',[(0,0),(.0105,0),(.0105,.26),(.0125,.262),(.0125,.285),(.0075,.285),(.0075,.25)],(.028*math.cos(a),0,.028*math.sin(a)),m=GUN,parent=s,n=14)
    for y in(.06,.17,.255):cyl('pl',.045,.010,(0,y,0),RD if y!=.17 else STEEL,parent=s)
    grip(r,RUB);trigger(r);guard(r,z=.008);tube('carry',[(-.045,.0,.10),(-.085,.02,.13),(-.085,.12,.13),(-.045,.14,.10)],.009,RUB,r)
    extrude('stock',[(-.03,.095),(-.03,.045),(-.17,.02),(-.18,.10)],.040,m=RD,bevel=.010,parent=r);box('pad',(.044,.016,.10),(0,-.182,.06),RUB,bevel=.006,parent=r)
    pts(r,(0,.47,.070),(-.083,.07,.13),UNDER,sight=(0,-.16,.30))

@weapon
def yoinker(r):
    Y='metal#e2a21a'
    box('body',(.090,.17,.085),(0,.05,.075),Y,bevel=.016,seg=3,parent=r);box('bk',(.094,.05,.09),(0,-.02,.075),BLK,bevel=.010,parent=r);box('stripe',(.0915,.02,.0865),(0,.10,.075),BLK,bevel=.012,parent=r)
    lathe('core',[(.0,-.02),(.026,-.02),(.034,.0),(.034,.05),(.022,.07),(.0,.074)],(0,.15,.075),m='glow#59f0c8',parent=r)
    for i in range(4):torus('wind',.036,.0045,(0,.157+i*.014,.075),'chrome#c9793a',parent=r)
    # three spring-loaded claws = "hands"
    for i in range(3):
        a=pi/2+i*2*pi/3;c=part(r,f'claw{i}',(.045*math.cos(a),.17,.075+.045*math.sin(a)));c.rotation_euler=(0,-(a-pi/2),0)
        tube('cl',[(0,0,0),(0,.07,.045),(0,.15,.050),(0,.20,.012)],.0095,STEEL,c,n=8);sph('gl',.026,(0,.20,.006),'rubber#f5f1e6',(1,.9,.8),u=14,v=10,parent=c)
        for j in(-1,0,1):sph('fg',.011,(j*.014,.222,-.004),'rubber#f5f1e6',(1,1.4,1),u=10,v=7,parent=c)
    grip(r,RUB);trigger(r);guard(r)
    h=tube('hdl',[(-.05,.04,.10),(-.095,.05,.12),(-.095,.13,.12),(-.05,.14,.10)],.010,RUB,r)
    n=part(r,'needle',(0,-.046,.085));box('nd',(.003,.002,.03),(0,-.003,.012),'glow#ff3b2f',bevel=0,parent=n);cyl('gauge',.027,.006,(0,-.046,.085),'plastic#f6f0dc',parent=r);torus('gr',.028,.004,(0,-.048,.085),STEEL,parent=r)
    for s in(-1,1):tube('wire',[(s*.03,-.02,.115),(s*.05,.05,.150),(s*.03,.15,.112)],.004,'rubber#c0392b' if s>0 else 'rubber#2c6fbb',r,n=6)
    for s in(-1,1):tube('ant',[(s*.02,.0,.115),(s*.035,-.01,.165),(s*.05,-.015,.205)],.0025,STEEL,r,n=5);sph('antb',.008,(s*.05,-.015,.207),'glow#59f0c8',u=10,v=6,parent=r)
    pts(r,(0,.42,.075),(-.093,.09,.12),UNDER,sight=(0,-.16,.215))

@weapon
def pistol(r):
    # frame with the raked, finger-grooved grip and squared slide of the reference 9 mm
    extrude('frame',[(-.036,.040),(.150,.040),(.150,.022),(.075,.018),(.070,.008),(.026,.004),(.014,-.088),(-.036,-.098),(-.020,-.01),(-.040,.028)],.027,m=BLK,bevel=.004,seg=3,parent=r)
    for s in(-1,1):extrude('panel',[(-.018,.0),(.016,.0),(.007,-.080),(-.026,-.086)],.004,(s*.0135,0,0),RUB,bevel=.0015,parent=r)
    guard(r,.044,.012);trigger(r,.040,.020);box('lr',(.020,.055,.005),(0,.115,.020),DGUN,bevel=.001,parent=r)
    s=part(r,'slide',(0,.055,.056))
    extrude('sl',[(-.098,-.014),(-.100,.010),(-.094,.018),(.092,.018),(.102,.006),(.102,-.014)],.028,m=GUN,bevel=.0035,seg=3,parent=s)
    for i in range(7):
        for k in(-1,1):box('ser',(.0015,.003,.024),(k*.0142,-.084+i*.007,.002),DGUN,rot=(.15,0,0),bevel=0,parent=s)
    box('port',(.018,.036,.004),(.004,.010,.0172),DGUN,bevel=.001,parent=s);box('rs',(.022,.010,.008),(0,-.084,.022),DGUN,bevel=.001,parent=s);box('fs',(.004,.010,.008),(0,.090,.022),DGUN,bevel=.001,parent=s)
    for x in(-.007,.007):sph('dot',.0022,(x,-.0895,.023),'glow#7dff5a',u=8,v=5,parent=s)
    sph('dotf',.0022,(0,.085,.023),'glow#ff7a2a',u=8,v=5,parent=s)
    cyl('brl',.0075,.035,(0,.148,.056),STEEL,parent=r);h=part(r,'hammer',(0,-.040,.052));box('hm',(.007,.010,.018),(0,-.003,.006),STEEL,rot=(.4,0,0),bevel=.002,parent=h)
    m=part(r,'mag',(0,-.010,-.045));extrude('mg',[(-.022,.045),(.012,.045),(.003,-.050),(-.030,-.056)],.018,m=GUN,bevel=.002,parent=m);extrude('mb',[(.006,-.050),(.010,-.060),(-.034,-.066),(-.032,-.055)],.028,m=BLK,bevel=.003,parent=m)
    # tiny propeller: the recoil hop needed a reason
    p=part(r,'prop',(0,-.02,.084));cyl('ph',.0035,.012,(0,0,-.004),STEEL,axis='z',parent=p)
    for k in(0,pi):box('pb',(.055,.011,.0018),(.028*math.cos(k),.0,.002),'rubber#ff4d3a' if k else 'rubber#2f8fe0',rot=(.25 if k else -.25,0,k),bevel=.0006,parent=p)
    pts(r,(0,.17,.056),(-.004,.006,-.034),(0,0,-.12),sight=(0,-.10,.082),eject=(.02,.06,.075))

@weapon
def banana(r):
    B='banana#f7d21e';BT='banana#6b4a1c'
    # curved banana frame
    n=11;L=[]
    pth=[V((0,-.055+.0*t,-.085)) for t in(0,)];
    P=[(0,-.030,-.105),(0,-.012,-.06),(0,-.002,-.01),(0,.018,.038),(0,.075,.068),(0,.15,.078),(0,.225,.074)]
    tube('ban',P,.021,B,r,n=12,res=8,taper=[.55,.95,1.05,1.12,1.05,.92,.75]);sph('tip',.011,(0,-.033,-.110),BT,(1,1,1.3),u=12,v=8,parent=r);cyl('stem',.0135,.022,(0,.232,.074),BT,parent=r,n=10)
    guard(r,.046,.014);trigger(r,.044,.022)
    box('fr',(.024,.075,.018),(0,.085,.098),STEEL,bevel=.004,parent=r);lathe('barrel',[(0,0),(.0115,0),(.0115,.12),(.0135,.122),(.0135,.14),(.007,.14),(.007,.10)],(0,.125,.092),m=STEEL,parent=r);box('rib',(.008,.13,.008),(0,.195,.107),STEEL,bevel=.002,parent=r);box('fs',(.004,.014,.012),(0,.252,.114),'rubber#ff4d3a',bevel=.001,parent=r)
    c=part(r,'cyl',(0,.088,.086));cyl('cy',.024,.048,(0,0,0),STEEL,n=30,parent=c)
    for i in range(6):a=i*pi/3;cyl('ch',.0062,.0495,(.0145*math.cos(a),-.0005,.0145*math.sin(a)),'chrome#e0a93a',n=12,parent=c,bevel=.001);cyl('fl',.0055,.034,(.0255*math.cos(a+.52),.008,.0255*math.sin(a+.52)),DGUN,n=10,parent=c,bevel=.001)
    h=part(r,'hammer',(0,.040,.094));box('hm',(.007,.012,.024),(0,-.006,.008),STEEL,rot=(.6,0,0),bevel=.002,parent=h)
    pts(r,(0,.275,.092),(-.004,.006,-.034),(0,0,-.12),sight=(0,-.06,.124))

@weapon
def bubble(r):
    P='rubber#c86bff';T='rubber#38d6c4'
    grip(r,P,l=.09);trigger(r);guard(r)
    extrude('bod',[(-.045,.03),(-.055,.075),(-.02,.105),(.12,.100),(.16,.080),(.155,.045),(.06,.030)],.046,m=T,bevel=.014,seg=4,parent=r)
    lathe('horn',[(.014,0),(.016,.02),(.026,.05),(.045,.075),(.048,.080),(.044,.080),(.022,.05),(.012,.02)],(0,.155,.072),m=P,parent=r)
    lathe('tank',[(0,-.045),(.030,-.045),(.034,-.035),(.034,.020),(.022,.040),(.012,.046),(.012,.055)],(0,.03,.150),m='glass#a8f3ff',axis='z',rot=(pi,0,0),parent=r);q=part(r,'liquid',(0,.03,.150));cyl('lq',.029,.045,(0,0,.008),'glow#ff8ae2',axis='z',parent=q);cyl('cap',.020,.014,(0,.03,.100),P,axis='z',parent=r)
    s=part(r,'wand',(0,.245,.072));torus('wr',.036,.0035,(0,0,0),'rubber#ffd21f',parent=s)
    for i in range(5):a=pi/2+i*2*pi/5;sph('pet',.010,(.040*math.cos(a),0,.040*math.sin(a)),'rubber#ffd21f',u=10,v=7,parent=s)
    for i,x in enumerate((-1,1)):sph('eye',.013,(x*.018,.125,.105),'eyewht#ffffff',u=14,v=9,parent=r);sph('pup',.007,(x*.019,.135,.109),'eyeblk#0a0a0a',u=10,v=6,parent=r)
    pts(r,(0,.27,.072),(-.004,.006,-.034),(0,0,-.12),sight=(0,-.10,.205))

@weapon
def bighead(r):
    G='metal#8f4fd1'
    grip(r,BLK,l=.092);trigger(r);guard(r);lathe('body',[(0,-.07),(.020,-.066),(.036,-.04),(.040,.0),(.034,.05),(.022,.085),(.014,.10)],(0,.045,.070),m=G,parent=r)
    for i,(y,R) in enumerate(((.15,.030),(.175,.024),(.20,.018))):
        k=part(r,f'ring{i}',(0,y,.070));lathe('rg',[(.008,-.004),(R,-.003),(R+.002,0),(R,.003),(.008,.004)],m=STEEL,parent=k)
    cyl('rod',.007,.13,(0,.18,.070),STEEL,parent=r);sph('tip',.0145,(0,.252,.070),'glow#ff5cf0',u=16,v=10,parent=r)
    box('fin',(.005,.07,.045),(0,.02,.118),G,rot=(.25,0,0),bevel=.002,parent=r)
    for s in(-1,1):box('fin2',(.045,.06,.005),(s*.045,.01,.07),G,rot=(0,0,-s*.35),bevel=.002,parent=r)
    # a small inflatable head as the pressure gauge
    h=part(r,'head',(0,-.015,.128));sph('hd',.026,(0,0,.018),'rubber#6cc24a',(1,1,.92),parent=h)
    for s in(-1,1):sph('he',.0085,(s*.011,-.020,.030),'eyewht#ffffff',u=10,v=7,parent=h);sph('hp',.0045,(s*.011,-.0275,.031),'eyeblk#0a0a0a',u=8,v=5,parent=h)
    cell=part(r,'mag',(0,.055,.022));cyl('bat',.014,.05,(0,0,-.012),'glow#ff5cf0',axis='z',parent=cell);cyl('batc',.0155,.010,(0,0,-.038),DGUN,axis='z',parent=cell)
    pts(r,(0,.27,.070),(-.004,.006,-.034),(0,0,-.12),sight=(0,-.10,.192))

@weapon
def potato(r):
    p=part(r,'spud',(-.0,.012,.045));o=sph('sp',.055,(0,0,.018),'potato#b98a4e',(.85,1.12,.86),u=26,v=18,parent=p);random.seed(3)
    for v in o.data.vertices:
        n=v.co.normalized();v.co+=n*(.004*math.sin(n.x*7+1)+.004*math.sin(n.y*6+2)*math.cos(n.z*5))
    for i in range(8):a=random.uniform(0,6.28);b=random.uniform(-1,1);c=math.sqrt(1-b*b);sph('ey',.0055,(.048*c*math.cos(a),.061*c*math.sin(a),.018+.047*b),'potato#6d4a22',u=8,v=5,parent=p)
    torus('band',.052,.006,(0,.0,.018),RUB,parent=p,scale=(1,1,1));box('tim',(.036,.03,.018),(0,-.045,.052),BLK,rot=(.7,0,0),bevel=.004,parent=p);box('dsp',(.027,.002,.011),(0,-.0535,.064),'glow#ff2a1a',rot=(.7,0,0),bevel=0,parent=p)
    tube('fuse',[(0,.01,.062),(.004,.016,.085),(-.006,.02,.105)],.0032,'fabric#d9c9a0',p,n=6);sph('spark',.007,(-.006,.02,.108),'glow#ffb52a',u=10,v=6,parent=p)
    for x in(-.016,.016):tube('w',[(x,-.035,.055),(x*1.4,.0,.075),(x*1.2,.03,.055)],.0022,'rubber#c0392b' if x>0 else 'rubber#2c6fbb',p,n=5)
    pts(r,(0,.10,.06),None,sight=(0,-.1,.16))

# melee: origin at grip, business end up +Z tilted by the game
@weapon
def trout(r):
    f=part(r,'body',(0,0,.0));k=empty('fk',(0,0,.36),(pi/2,0,0),parent=f);fish(k,.46,'fish#7f9bb0','fish#dfe6ea')
    random.seed(2)
    for i in range(16):
        z=random.uniform(.12,.52);a=random.uniform(0,6.28);box('ice',(.022,.022,.022),(.075*math.cos(a),.12*math.sin(a),z),'ice#dff6ff',rot=(a,z*9,a*2),bevel=.004,parent=f)
    tube('rope',[(0,0,-.05),(0,0,.05)],.026,'fabric#b59a6a',r,n=10)
    pts(r,(0,0,.55),None,sight=(0,-.1,.1))
@weapon
def mallet(r):
    cyl('h',.017,.46,(0,0,.17),'wood#9a6a3a',axis='z',parent=r);h=part(r,'head',(0,0,.42))
    lathe('hd',[(0,-.13),(.060,-.13),(.078,-.118),(.080,-.095),(.070,-.085)]+[(.066+.007*(i%2),-.08+i*.02) for i in range(9)]+[(.070,.085),(.080,.095),(.078,.118),(.060,.13),(0,.13)],m='rubber#ff4d3a',parent=h)
    for s in(-1,1):cyl('fc',.062,.006,(0,s*.131,0),'rubber#ffd21f',parent=h)
    torus('col',.022,.007,(0,0,.33),'rubber#ffd21f',axis='z',parent=r);cyl('pm',.022,.02,(0,0,-.055),'rubber#ff4d3a',axis='z',parent=r)
    for i in range(5):torus('wr',.0185,.004,(0,0,-.035+i*.017),'fabric#30343c',axis='z',parent=r,n=18,k=6)
    pts(r,(0,.13,.42),None,sight=(0,-.1,.1))
@weapon
def plunger(r):
    lathe('h',[(0,-.07),(.015,-.07),(.0175,-.05),(.0165,.38),(0,.38)],m='wood#c08a4c',axis='z',parent=r);c=part(r,'cup',(0,0,.38))
    lathe('cp',[(0,.012),(.020,.012),(.026,.03),(.040,.05),(.078,.075),(.088,.105),(.086,.135),(.080,.137),(.078,.108),(.066,.088),(.02,.06),(0,.055)],m='rubber#b5312a',axis='z',parent=c)
    cr=part(r,'crown',(0,0,.012));torus('cb',.026,.006,(0,0,0),'chrome#f2c230',axis='z',parent=cr)
    for i in range(5):a=i*2*pi/5;cyl('cs',.007,.026,(.026*math.cos(a),.026*math.sin(a),.015),'chrome#f2c230',axis='z',r2=.001,n=8,bevel=0,parent=cr);sph('cj',.0045,(.031*math.cos(a+.6),.031*math.sin(a+.6),0),'glow#ff3b6b' if i%2 else 'glow#3bd1ff',u=8,v=5,parent=cr)
    pts(r,(0,0,.52),None,sight=(0,-.1,.1))
@weapon
def pan(r):
    extrude('h',[(-.012,-.08),(.012,-.08),(.010,.18),(-.010,.18)],.026,m='polymer#2a2422',bevel=.006,parent=r);cyl('st',.009,.07,(0,0,.20),STEEL,axis='z',parent=r)
    p=part(r,'dish',(0,0,.36));lathe('ds',[(0,-.018),(.105,-.018),(.120,-.010),(.140,.028),(.146,.030),(.146,.024),(.128,-.016),(.112,-.026),(0,-.026)],m='gunmetal#2b2d31',parent=p,n=40)
    sph('egg',.055,(.02,-.010,.01),'egg#fffaf0',(1.1,.16,1),parent=p);sph('yolk',.023,(.028,.0,.018),'egg#ffb31a',(1,.55,1),parent=p)
    pts(r,(0,0,.45),None,sight=(0,-.1,.1))
@weapon
def baguette(r):
    b=part(r,'loaf',(0,0,.0));prof=[(0,-.10),(.022,-.092),(.032,-.06),(.037,.05),(.040,.25),(.038,.45),(.031,.57),(.018,.62),(0,.63)]
    lathe('lf',prof,m='bread#c4873c',axis='z',parent=b,n=22,smooth=80)
    for i in range(6):sph('sc',.030,(0,.022,.08+i*.09),'bread#f0cf94',(.80,.62,1.15),(0,.75,0),u=16,v=10,parent=b)
    extrude('bag',[(-.040,-.02),(.040,-.02),(.043,.055),(.030,.045),(.015,.058),(0,.046),(-.018,.058),(-.030,.045),(-.043,.055)],.082,(0,0,-.02),'cardboard#e8d9b8',bevel=.012,parent=r)
    pts(r,(0,0,.62),None,sight=(0,-.1,.1))


# ---------------------------------------------------------------- content pack 1: Now With More Problems
def bee(par,s,name='bee',loc=(0,0,0),rot=(0,0,0)):
    """facing +Y"""
    r=empty(name,loc,rot,parent=par);Y='fabric#f5b818';K='fabric#201a18'
    sph('b0',.30*s,(0,.16*s,0),Y,(.95,.85,.95),u=16,v=10,parent=r);sph('b1',.33*s,(0,-.02*s,-.01*s),K,(.98,.62,.98),u=16,v=10,parent=r);sph('b2',.33*s,(0,-.18*s,-.02*s),Y,(.95,.62,.95),u=16,v=10,parent=r);sph('b3',.25*s,(0,-.34*s,-.03*s),K,(.95,.70,.95),u=16,v=10,parent=r)
    cyl('st',.045*s,.16*s,(0,-.54*s,-.03*s),STEEL,r2=.004*s,n=8,bevel=0,rot=(pi/2,0,0),parent=r);sph('hd',.24*s,(0,.42*s,.04*s),Y,u=16,v=10,parent=r)
    for x in(-1,1):
        sph('ey',.095*s,(x*.11*s,.58*s,.10*s),'eyewht#ffffff',u=12,v=8,parent=r);sph('pu',.05*s,(x*.10*s,.655*s,.10*s),'eyeblk#0a0a0a',u=10,v=6,parent=r);box('br',(.17*s,.05*s,.045*s),(x*.12*s,.60*s,.20*s),K,rot=(0,x*.5,0),bevel=.01*s,parent=r)
        tube('an',[(x*.06*s,.46*s,.24*s),(x*.10*s,.54*s,.38*s),(x*.16*s,.62*s,.40*s)],.018*s,K,r,n=5);w=empty('wing'+('R' if x>0 else 'L'),(x*.10*s,.0,.26*s),parent=r);sph('wg',.30*s,(x*.24*s,-.05*s,.05*s),'glass#eaf8ff',(1,.55,.07),(0,-x*.35,0),u=14,v=8,parent=w)
    return r
def pin(par,s,name='pin',loc=(0,0,0),rot=(0,0,0)):
    r=empty(name,loc,rot,parent=par);lathe('pn',[(0,0),(.13*s,0),(.15*s,.02*s),(.24*s,.34*s),(.215*s,.52*s),(.115*s,.80*s),(.105*s,.90*s),(.135*s,1.04*s),(.12*s,1.15*s),(.06*s,1.21*s),(0,1.22*s)],m='ceramic#f6f2e8',axis='z',n=26,parent=r,smooth=70)
    for z in(.78,.87):torus('ps',(.119 if z<.8 else .107)*s,.014*s,(0,0,z*s),'ceramic#d8262c',axis='z',n=24,k=6,parent=r)
    return r
@weapon
def bees(r):
    WD='wood#8a5a30';ST='straw#dca545';BR='chrome#d9a441'
    grip(r,WD);trigger(r);guard(r)
    extrude('stock',[(-.03,.06),(-.03,.012),(-.11,-.014),(-.25,-.05),(-.262,.052),(-.12,.064)],.038,m=WD,bevel=.011,seg=3,parent=r);box('pad',(.040,.014,.106),(0,-.262,.001),RUB,bevel=.005,parent=r)
    extrude('bed',[(-.03,.03),(-.03,.066),(.34,.062),(.34,.036),(.10,.026)],.046,m=WD,bevel=.008,seg=3,parent=r)
    # a straw skep: coils of rope stacked into a hive
    for i in range(9):
        t=i/8;R=.088*math.sqrt(max(.02,1-(t*.97)**2.3));torus('coil',max(.012,R-.010),.0122,(0,.10,.082+i*.0165),ST,axis='z',n=24,k=6,parent=r)
    sph('core',.076,(0,.10,.090),'straw#a8742c',(1,1,1.65),u=20,v=12,parent=r);cyl('hole',.024,.02,(0,.186,.115),'dark#120a04',bevel=0,parent=r);torus('holer',.026,.006,(0,.192,.115),ST,n=20,k=8,parent=r)
    box('plate',(.050,.004,.020),(0,.0165,.112),BR,rot=(-.05,0,0),bevel=.002,parent=r);text('tx','OCCUPIED',.0095,(0,.0135,.112),'polymer#2a1a0c',depth=.001,parent=r)
    # brass horn
    lathe('horn',[(.012,-.10),(.019,-.10),(.019,.06),(.022,.12),(.034,.18),(.054,.215),(.057,.222),(.050,.222),(.028,.18),(.014,.10)],(0,.30,.086),m=BR,parent=r);torus('hb',.0215,.005,(0,.33,.086),BR,n=20,k=8,parent=r)
    for i,(x,z,l) in enumerate(((-.045,.052,.035),(.02,.036,.05),(.05,.075,.028))):tube('drip',[(x,.515,z+.012),(x,.518,z),(x,.516,z-l)],.0062,'honey#ffae1a',r,n=8,taper=[.8,.8,1.35])
    m=part(r,'mag',(0,.115,.012));cyl('jar',.034,.070,(0,0,-.036),'glass#fff1cf',axis='z',bevel=.007,seg=3,parent=m);cyl('hn',.0300,.052,(0,0,-.043),'honey#ffae1a',axis='z',bevel=.005,parent=m);cyl('lid',.0365,.014,(0,0,.004),BR,axis='z',bevel=.002,parent=m);box('lb',(.036,.002,.026),(0,-.0345,-.040),'cardboard#f3e6c4',bevel=0,parent=m)
    bee(r,.070,'bee0',(.066,.10,.225),(0,0,.6));bee(r,.060,'bee1',(-.080,.05,.205),(0,0,-1.9));bee(r,.055,'bee2',(.03,.34,.128),(0,0,2.6))
    pts(r,(0,.535,.092),(0,.27,.034),sight=(0,-.15,.262))
@weapon
def bowling(r):
    L='wood#d9a865';D='wood#6f4526';RD='candy#d02a34'
    grip(r,RUB);trigger(r);guard(r)
    # a strip of actual bowling lane bent into a launcher
    for i in range(7):
        a=(i-3)*.46;box('plank',(.045,.60,.010),(.094*math.sin(a),.16,.142-.094*math.cos(a)),L if i%2 else 'wood#c08a48',rot=(0,-a,0),bevel=.002,seg=1,parent=r)
    for y in(-.12,.12,.34):
        torus('hoop',.101,.0095,(0,y,.142),RD if y<.3 else STEEL,n=34,k=8,parent=r)
    box('spine',(.034,.50,.030),(0,.12,.030),DGUN,bevel=.006,parent=r);lathe('lip',[(.090,.0),(.108,.0),(.116,.022),(.108,.036),(.092,.030)],(0,.445,.142),m=RD,parent=r)
    for i in range(3):
        for s in(-1,1):extrude('arrow',[(.30+i*.0-abs(0),.0),(.335,.0),(.317,.02)],.012,(s*(.012+i*.012),-.02*i,.0515+.0018*i*i),'polymer#a02020',bevel=0,parent=r)
    b=part(r,'ball',(0,.05,.142));sph('bl',.082,(0,0,0),'swirl#4a2bd0',u=36,v=24,parent=b)
    for x,z in((-.014,.018),(.014,.018),(0,-.014)):cyl('hl',.0095,.01,(x,-.0785,z+.004),'dark#0a0812',n=14,bevel=0,parent=b)
    p=part(r,'plunger',(0,-.10,.142));cyl('pp',.076,.014,(0,0,0),STEEL,parent=p);cyl('pr',.012,.11,(0,-.055,0),STEEL,parent=p);sph('pk',.021,(0,-.115,0),RD,u=16,v=10,parent=p)
    for i in range(6):torus('spr',.030-.0*i,.0045,(0,-.115-.0+i*.001,.142),STEEL,n=20,k=6,parent=r) if i==0 else None
    extrude('stock',[(-.05,.055),(-.05,.020),(-.13,-.014),(-.25,-.045),(-.262,.050),(-.14,.062)],.040,m=D,bevel=.011,seg=3,parent=r);box('pad',(.044,.015,.10),(0,-.262,.004),RUB,bevel=.005,parent=r)
    pin(r,.115,'grippin',(0,.27,-.125))
    box('score',(.012,.090,.052),(-.112,.0,.150),BLK,bevel=.004,parent=r);
    for i in range(3):text('x','X',.030,(-.1185,-.026+i*.026,.150),'glow#ff5a3c',rot=(pi/2,0,-pi/2),depth=.001,parent=r)
    pts(r,(0,.50,.142),(0,.27,-.045),(0,0,0),sight=(0,-.17,.262))
@weapon
def stapler(r):
    RD='candy#d3222e';CH='chrome#cfd5dc'
    grip(r,RUB,l=.092);trigger(r);guard(r);box('mt',(.030,.07,.028),(0,.01,.034),DGUN,bevel=.005,parent=r)
    extrude('base',[(-.075,.046),(-.085,.058),(-.070,.068),(.185,.062),(.196,.054),(.190,.046)],.050,m=DGUN,bevel=.006,seg=3,parent=r);box('anvil',(.026,.030,.004),(0,.168,.0655),CH,bevel=.001,parent=r)
    cyl('hinge',.0135,.060,(0,-.062,.090),CH,axis='x',parent=r)
    for s in(-1,1):extrude('ear',[(-.082,.055),(-.040,.055),(-.048,.105),(-.076,.105)],.004,(s*.0265,0,0),CH,bevel=.001,parent=r)
    a=part(r,'arm',(0,-.062,.090));extrude('top',[(-.018,-.004),(-.022,.024),(.02,.040),(.12,.042),(.225,.030),(.250,.012),(.246,-.004)],.046,m=RD,bevel=.012,seg=5,parent=a);extrude('chan',[(-.004,-.016),(-.004,.002),(.240,.0),(.240,-.016)],.024,m=CH,bevel=.002,parent=a)
    box('nose',(.032,.014,.036),(0,.243,-.004),CH,bevel=.003,parent=a);text('t','RED TAPE',.021,(.0236,.112,.018),'polymer#ffffff',rot=(pi/2,0,pi/2),depth=.0008,parent=a);text('t','RED TAPE',.021,(-.0236,.112,.018),'polymer#ffffff',rot=(pi/2,0,-pi/2),depth=.0008,parent=a)
    box('rs',(.016,.008,.010),(0,.0,.036),DGUN,bevel=.001,parent=a);box('fs',(.004,.010,.012),(0,.215,.036),'glow#ffd24a',bevel=.001,parent=a)
    m=part(r,'mag',(0,.04,.068))
    for i in range(16):box('sp',(.013,.0048,.014),(0,-.05+i*.0062,.0),STEEL,bevel=.0008,seg=1,parent=m)
    # the roll of red tape
    k=part(r,'tape',(.040,-.02,.062));torus('tp',.026,.011,(0,0,0),'candy#e0202e',axis='x',n=28,k=8,parent=k);cyl('tc',.016,.018,(0,0,0),'cardboard#c99f63',axis='x',parent=k);tube('tl',[(.0,.034,-.004),(.004,.040,-.05),(-.002,.028,-.085),(.004,.036,-.12)],.004,'candy#e0202e',k,n=5)
    pts(r,(0,.20,.086),(-.004,.006,-.034),(0,0,-.12),sight=(0,-.12,.143))
@weapon
def popper(r):
    A='plastic#ff4f9a';B='plastic#2fc7c0';Y='plastic#ffd21f'
    grip(r,'rubber#ffd21f',l=.092);trigger(r);guard(r);extrude('fr',[(-.040,.030),(-.045,.060),(-.02,.078),(.14,.074),(.14,.044),(.06,.028)],.040,m='polymer#5b2a86',bevel=.009,seg=3,parent=r)
    for k,s in enumerate((-1,1)):
        x=s*.030;c=A if s<0 else B
        lathe('tb',[(0,-.085),(.018,-.085),(.027,-.070),(.028,.0),(.031,.075),(.041,.120),(.043,.124),(.037,.124),(.027,.075),(.022,.02),(0,.02)],(x,.125,.092),m=c,parent=r,n=30)
        for i in range(4):torus('sp',.0288+.0011*i,.0032,(x,.070+i*.034,.092),Y if i%2 else 'plastic#ffffff',n=26,k=6,parent=r)
        cp=part(r,f'cap{k}',(x,.215,.092));cyl('cd',.034,.004,(0,0,0),'plastic#ffffff',bevel=0,parent=cp);text('b','!',.040,(0,.003,0),'plastic#ff3b5c',rot=(pi/2,0,pi),depth=.001,parent=cp)
        q=part(r,f'cord{k}',(x,.035,.092));tube('cd',[(0,0,0),(s*.002,-.045,.004),(0,-.085,-.004)],.0028,'fabric#ffffff',q,n=5);torus('rg',.011,.0026,(0,-.096,-.004),'rubber#ffd21f',axis='x',n=16,k=6,parent=q)
    # party blower that unrolls when it goes off
    p=part(r,'blower',(0,.10,.140));cyl('bp',.007,.09,(0,-.02,0),'candy#ffffff',parent=p);torus('bc',.017,.007,(0,.035,.016),'candy#ff7a1f',axis='x',n=22,k=8,parent=p);torus('bc2',.007,.005,(0,.035,.016),'candy#ffd21f',axis='x',n=16,k=8,parent=p)
    random.seed(8)
    for i in range(14):box('cf',(.010,.007,.001),(random.uniform(-.05,.05),random.uniform(.05,.2),.128+random.uniform(-.004,.004)),'candy#'+('ff4f9a','2fc7c0','ffd21f','7b52e0')[i%4],rot=(random.uniform(-.5,.5),random.uniform(-.5,.5),i),bevel=0,parent=r)
    h=part(r,'hammer',(0,-.040,.078));box('hm',(.009,.012,.024),(0,-.005,.008),STEEL,rot=(.5,0,0),bevel=.002,parent=h)
    pts(r,(0,.27,.092),(-.004,.006,-.034),(0,0,-.12),sight=(0,-.10,.163))
@weapon
def chicken(r):
    Y='rubber#f3cf3a';RD='rubber#e2322c';O='rubber#f08a1c'
    for s in(-1,1):
        tube('leg',[(s*.016,0,-.10),(s*.017,.0,.0),(s*.022,.0,.10)],.0115,O,r,n=8)
        for a in(-.6,0,.6):tube('toe',[(s*.016,0,-.10),(s*.016+.030*math.sin(a),.030*math.cos(a),-.118)],.0070,O,r,n=6,taper=[1,.6])
    b=part(r,'body',(0,0,.10));sph('bd',.078,(0,0,.075),Y,(.88,.95,1.25),u=26,v=18,parent=b)
    for s in(-1,1):sph('wg',.052,(s*.066,-.004,.075),Y,(.35,.8,1.25),(0,s*.25,0),u=16,v=10,parent=b)
    for i in range(3):sph('tl',.026,((i-1)*.022,-.070,.012),Y,(.6,1.2,1),(.7,0,(i-1)*.5),u=12,v=8,parent=b)
    n=part(r,'neck',(0,0,.25));tube('nk',[(0,0,-.02),(0,.006,.06),(0,-.004,.13),(0,.004,.185)],.030,Y,n,n=12,taper=[1.35,.95,.88,1.0]);h=part(n,'head',(0,.004,.20));sph('hd',.043,(0,0,.012),Y,(.92,1.05,1),u=22,v=14,parent=h)
    j=part(h,'jaw',(0,.030,.000));cyl('bk',.021,.050,(0,.022,-.004),O,r2=.003,n=14,rot=(-pi/2,0,0),bevel=0,parent=j);cyl('bku',.024,.058,(0,.056,.016),O,r2=.003,n=14,rot=(-pi/2,0,0),bevel=0,parent=h)
    for i in range(4):sph('cm',.0155-.001*i,(0,.022-i*.018,.056-abs(i-1)*.004),RD,(.55,1,1.35),u=12,v=8,parent=h)
    for s in(-1,1):sph('wt',.0135,(s*.008,.034,-.036),RD,(.7,.8,1.6),u=10,v=7,parent=h);sph('ey',.0150,(s*.026,.026,.028),'eyewht#ffffff',u=14,v=9,parent=h);sph('pu',.0072,(s*.032,.037,.029),'eyeblk#0a0a0a',u=10,v=6,parent=h)
    pts(r,(0,0,.48),None,sight=(0,-.1,.1))
@weapon
def umbrella(r):
    K='fabric#23262f';NV='fabric#cf1f2e'
    tube('hook',[(0,.0,.05),(0,.0,-.055),(0,.012,-.100),(0,.050,-.112),(0,.080,-.090),(0,.082,-.062)],.0135,'wood#7a4a26',r,n=12);torus('col',.0150,.005,(0,0,.056),STEEL,axis='z',n=20,k=6,parent=r)
    cyl('shaft',.0062,.60,(0,0,.34),STEEL,axis='z',parent=r,n=12);cyl('tip',.0060,.07,(0,0,.670),STEEL,axis='z',r2=.0018,n=10,bevel=0,parent=r)
    f=part(r,'furl',(0,0,.0));n=16;bm=bmesh.new();rings=[]
    for i in range(12):
        t=i/11;z=.16+.475*t;R=(.030+.012*math.sin(t*pi))*(1-t**4*.75);rings.append([bm.verts.new(((R*(1+.22*(k%2)))*math.cos(k*2*pi/n+t*1.5),(R*(1+.22*(k%2)))*math.sin(k*2*pi/n+t*1.5),z)) for k in range(n)])
    for a,b in zip(rings,rings[1:]):
        for k in range(n):bm.faces.new((a[k],a[(k+1)%n],b[(k+1)%n],b[k]))
    from_bm(bm,'fl',K,f,smooth=70);torus('strap',.037,.0055,(0,0,.30),NV,axis='z',n=20,k=6,parent=f);sph('btn',.007,(0,.043,.30),STEEL,u=10,v=6,parent=f)
    for k in range(8):sph('rt',.0045,(.037*math.cos(k*pi/4),.037*math.sin(k*pi/4),.160),STEEL,u=8,v=5,parent=f)
    o=part(r,'open',(0,0,.632));N=8;R=.50
    for g in range(N):
        bm=bmesh.new();U=6;Vn=8;G=[]
        for v in range(Vn+1):
            t=v/Vn;row=[]
            for u in range(U+1):
                w=u/U;a=(g+w)*2*pi/N;sag=math.sin(w*pi);rr=R*math.sin(t*1.18)/math.sin(1.18)*(1-.10*sag*t);z=-.30*(1-math.cos(t*1.18))/(1-math.cos(1.18))+ .026*sag*t*t;row.append(bm.verts.new((rr*math.cos(a),rr*math.sin(a),z)))
            G.append(row)
        for v in range(Vn):
            for u in range(U):
                q=[G[v][u],G[v+1][u],G[v+1][u+1],G[v][u+1]]
                if v==0:q=[G[0][u],G[1][u],G[1][u+1]] if u==0 else [G[0][u],G[1][u],G[1][u+1]]
                bm.faces.new(q)
        s=from_bm(bm,'gore',NV if g%2 else 'fabric#f3efe4',o,smooth=80);m=s.modifiers.new('s','SOLIDIFY');m.thickness=.004;apply(s);shade(s,60)
        a=g*2*pi/N;tube('rib',[(0,0,-.008),(.25*math.cos(a),.25*math.sin(a),-.075),(.49*math.cos(a),.49*math.sin(a),-.292)],.0036,STEEL,o,n=5);tube('str',[(0,0,-.24),(.25*math.cos(a),.25*math.sin(a),-.082)],.0028,STEEL,o,n=5);sph('rt',.008,(.497*math.cos(a),.497*math.sin(a),-.298),STEEL,u=8,v=5,parent=o)
    cyl('run',.013,.03,(0,0,-.24),STEEL,axis='z',parent=o)
    pts(r,(0,0,.70),None,sight=(0,-.1,.1))
