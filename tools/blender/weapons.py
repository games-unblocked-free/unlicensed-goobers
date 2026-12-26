"""Builds and exports the weapons defined in weapons_lib.py"""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from bl import *
from weapons_lib import W
OUT,SHOT=sys.argv[-2:]
def finish(root,name):
    """merge meshes that share a parent part; uv, ao, export"""
    allm=[o for o in tree(root) if o.type=='MESH'];par={}
    for o in allm:par.setdefault(o.parent,[]).append(o)
    out=[]
    for p,os_ in par.items():
        bpy.context.view_layer.update();inv=p.matrix_world.inverted();j=join(os_,'m_'+p.name.split('.')[0]);j.data.transform(inv);j.parent=p;out.append(j)
    bpy.context.view_layer.update()
    for o in out:boxuv(o,5. if name not in('trout','umbrella') else 3.)
    vao([o for o in out],22,.09);t=tris(out);export(f'{OUT}/w_{name}.glb',[root]);print(name,t)
only=os.environ.get('ONLY','').split(',') if os.environ.get('ONLY') else None
for n,f in W.items():
    if only and n not in only:continue
    reset();root=empty(n);f(root);bpy.context.view_layer.update();finish(root,n)
    mel=n in('trout','mallet','plunger','pan','baguette','chicken','umbrella');render(f'{SHOT}/w_{n}.jpg',(0,.14,.05) if not mel else (0,0,.25),.98 if not mel else .85,(1.2,-.75,.55) if not mel else (1,.9,.3),(420,280),8)
