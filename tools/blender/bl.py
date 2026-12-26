"""Shared Blender helpers. Convention: +Y is forward, Z up (glTF: -Z forward, Y up)."""
import bpy,bmesh,math,random
from mathutils import Vector,Matrix,Euler
from mathutils.bvhtree import BVHTree
V=Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name):
    """'tex#rrggbb[:key=val]' — the game rebuilds the full PBR material from this name"""
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF')
    if '#' in name:
        h=name.split('#')[1][:6];c=[int(h[i:i+2],16)/255 for i in(0,2,4)];c=[x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c]
        b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=.45
        if name.startswith('gunmetal') or name.startswith('chrome'):b.inputs['Metallic'].default_value=.9
        if name.startswith('glow'):b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=3
    return m
def link(o,parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent:o.parent=parent
    return o
def empty(name,loc=(0,0,0),rot=(0,0,0),parent=None):
    o=bpy.data.objects.new(name,None);o.location=loc;o.rotation_euler=rot;return link(o,parent)
def from_bm(bm,name,m,parent=None,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1),bevel=0,seg=2,smooth=40):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);link(o)
    if isinstance(scale,(int,float)):scale=(scale,)*3
    M=Matrix.LocRotScale(V(loc),Euler(rot),V(scale));me.transform(M)
    if M.determinant()<0:me.flip_normals()
    if m:me.materials.append(mat(m))
    if bevel:
        b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=math.radians(35);b.harden_normals=False;apply(o)
    shade(o,smooth)
    if parent:o.parent=parent
    return o
def apply(o):
    dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg);me=bpy.data.meshes.new_from_object(e);o.modifiers.clear();old=o.data;o.data=me;bpy.data.meshes.remove(old)
def shade(o,deg=40):
    me=o.data
    for p in me.polygons:p.use_smooth=True
    bm=bmesh.new();bm.from_mesh(me);lim=math.radians(deg)
    for e in bm.edges:e.smooth=not(len(e.link_faces)==2 and e.calc_face_angle(0)>lim)
    bm.to_mesh(me);bm.free()
def box(name,size,loc=(0,0,0),m='polymer#333333',rot=(0,0,0),bevel=.004,seg=2,parent=None,taper=None):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        if taper:
            s=1+(taper-1)*(v.co.z+.5);v.co.x*=s;v.co.y*=s
        v.co=V((v.co.x*size[0],v.co.y*size[1],v.co.z*size[2]))
    return from_bm(bm,name,m,parent,loc,rot,bevel=bevel,seg=seg)
def cyl(name,r,h,loc=(0,0,0),m='gunmetal#555555',axis='y',r2=None,n=24,bevel=.003,parent=None,rot=None,seg=2):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h)
    ro={'x':(0,math.pi/2,0),'y':(-math.pi/2,0,0),'z':(0,0,0)}[axis] if rot is None else rot
    return from_bm(bm,name,m,parent,loc,ro,bevel=bevel,seg=seg)
def sph(name,r,loc=(0,0,0),m='rubber#ffcc00',scale=(1,1,1),rot=(0,0,0),u=24,v=14,parent=None):
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=u,v_segments=v,radius=r);return from_bm(bm,name,m,parent,loc,rot,scale,smooth=60)
def lathe(name,prof,loc=(0,0,0),m='gunmetal#777777',axis='y',n=28,parent=None,rot=None,smooth=35):
    """prof: [(radius, along)]"""
    bm=bmesh.new();rings=[]
    for r,z in prof:
        rings.append([bm.verts.new((0,0,z))] if r<1e-6 else [bm.verts.new((r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z)) for i in range(n)])
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            j=(i+1)%n
            f=[a[0],b[j],b[i]] if len(a)==1 else([a[i],a[j],b[0]] if len(b)==1 else[a[i],a[j],b[j],b[i]])
            if len(a)==1 and len(b)==1:continue
            bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    ro={'x':(0,math.pi/2,0),'y':(-math.pi/2,0,0),'z':(0,0,0)}[axis] if rot is None else rot
    return from_bm(bm,name,m,parent,loc,ro,smooth=smooth)
def extrude(name,pts,width,loc=(0,0,0),m='polymer#333333',rot=(0,0,0),bevel=.004,seg=2,parent=None,plane='yz'):
    """side-profile polygon (y,z) extruded along x"""
    bm=bmesh.new();a=[bm.verts.new((-width/2,p[0],p[1]) if plane=='yz' else (p[0],p[1],-width/2)) for p in pts];b=[bm.verts.new((width/2,p[0],p[1]) if plane=='yz' else (p[0],p[1],width/2)) for p in pts]
    bm.faces.new(a);bm.faces.new(b[::-1])
    for i in range(len(pts)):
        j=(i+1)%len(pts);bm.faces.new([a[i],b[i],b[j],a[j]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return from_bm(bm,name,m,parent,loc,rot,bevel=bevel,seg=seg)
def tube(name,pts,r,m='rubber#222222',parent=None,n=10,res=6,taper=None):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';s=c.splines.new('NURBS');s.points.add(len(pts)-1)
    for i,p in enumerate(pts):s.points[i].co=(*p,1);s.points[i].radius=taper[i] if taper else 1
    s.use_endpoint_u=True;s.order_u=3;s.resolution_u=res;c.bevel_depth=r;c.bevel_resolution=max(1,n//4);c.use_fill_caps=True
    o=bpy.data.objects.new(name,c);link(o);me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o)
    o=bpy.data.objects.new(name,me);link(o);me.materials.clear();me.materials.append(mat(m));shade(o,60)
    if parent:o.parent=parent
    return o
def torus(name,R,r,loc=(0,0,0),m='rubber#222222',axis='y',n=28,k=10,parent=None,scale=(1,1,1)):
    prof=[(R+r*math.cos(2*math.pi*i/k),r*math.sin(2*math.pi*i/k)) for i in range(k+1)]
    o=lathe(name,prof,loc,m,axis,n,parent,smooth=80);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();shade(o,80);return o
def text(name,s,size,loc,m,rot=(math.pi/2,0,0),depth=.004,parent=None):
    c=bpy.data.curves.new(name,'FONT');c.body=s;c.size=size;c.extrude=depth;c.align_x='CENTER';c.align_y='CENTER';c.resolution_u=3;o=bpy.data.objects.new(name,c);link(o)
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o)
    me.transform(Matrix.LocRotScale(V(loc),Euler(rot),None));o=bpy.data.objects.new(name,me);link(o);me.materials.clear();me.materials.append(mat(m))
    if parent:o.parent=parent
    return o
def join(objs,name,parent=None):
    """merge into one object (keeps material slots), world transforms baked"""
    bm=bmesh.new();mats=[]
    for o in objs:
        me=o.data.copy();me.transform(o.matrix_world);idx=[]
        for m in me.materials:
            if m not in mats:mats.append(m)
            idx.append(mats.index(m))
        for p in me.polygons:p.material_index=idx[p.material_index] if idx else 0
        sharp=[e.use_edge_sharp for e in me.edges];bm.from_mesh(me);bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
    for m in mats:me.materials.append(m)
    n=bpy.data.objects.new(name,me);link(n)
    for o in objs:bpy.data.objects.remove(o)
    if parent:n.parent=parent
    return n
def boxuv(o,scale=1.,name='UVMap'):
    me=o.data;uv=me.uv_layers.get(name) or me.uv_layers.new(name=name);mw=o.matrix_world;N3=mw.to_3x3()
    for p in me.polygons:
        n=N3@p.normal;a=max(range(3),key=lambda i:abs(n[i]))
        for li in p.loop_indices:
            c=mw@me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv=((c.y if n.x>0 else -c.y),c.z) if a==0 else ((( -c.x if n.y>0 else c.x),c.z) if a==1 else (c.x,c.y))
            uv.data[li].uv*=scale
def vao(objs,rays=40,dist=.25,power=1.,occl=None,floor=.25):
    """bake ambient occlusion into vertex colours by ray casting"""
    dg=bpy.context.evaluated_depsgraph_get();vs=[];fs=[]
    for o in (occl or objs):
        b=len(vs);vs+=[o.matrix_world@v.co for v in o.data.vertices];fs+=[[b+i for i in p.vertices] for p in o.data.polygons]
    T=BVHTree.FromPolygons(vs,fs);random.seed(1);dirs=[]
    for i in range(rays):
        z=1-(i+.5)/rays;r=math.sqrt(1-z*z);a=i*2.399963;dirs.append(V((r*math.cos(a),r*math.sin(a),z)))
    for o in objs:
        me=o.data;nm=o.matrix_world.to_3x3();ca=me.color_attributes.get('AO') or me.color_attributes.new('AO','BYTE_COLOR','CORNER');cache={}
        me.color_attributes.active_color=ca
        cn=me.corner_normals
        for l in me.loops:
            n=(nm@V(cn[l.index].vector)).normalized();k=(l.vertex_index,round(n.x,1),round(n.y,1),round(n.z,1));a=cache.get(k)
            if a is None:
                q=n.to_track_quat('Z','Y');p=o.matrix_world@me.vertices[l.vertex_index].co+n*.002;h=0;w=0
                for d in dirs:
                    w+=d.z;hit=T.ray_cast(p,q@d,dist)
                    if hit[0] is not None:h+=d.z*(1-hit[3]/dist)
                a=max(floor,1-h/w)**power;cache[k]=a
            ca.data[l.index].color=(a,a,a,1)
def tree(root):
    r=[root]
    for c in root.children:r+=tree(c)
    return r
def export(path,roots=None,**kw):
    bpy.ops.object.select_all(action='DESELECT')
    if roots:
        for r in roots:
            for o in tree(r):o.select_set(True)
    a=dict(filepath=path,export_format='GLB',use_selection=bool(roots),export_apply=False,export_yup=True,export_vertex_color='ACTIVE',export_animations=False,export_image_format='NONE',export_extras=True);a.update(kw)
    bpy.ops.export_scene.gltf(**a)
def tris(objs):return sum(len(p.vertices)-2 for o in objs if o.type=='MESH' for p in o.data.polygons)
def render(path,center,size,view=(1,-1.3,.6),res=(900,600),samples=16):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.render.resolution_x,s.render.resolution_y=res
    if not s.camera:
        w=s.world or bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.6,.75,1);w.node_tree.nodes['Background'].inputs[1].default_value=.45
        l=bpy.data.objects.new('L',bpy.data.lights.new('L','SUN'));l.data.energy=2.2;l.data.angle=.1;l.rotation_euler=(.8,.35,2.6 if view[1]>0 else 1.0);link(l)
        c=bpy.data.objects.new('C',bpy.data.cameras.new('C'));link(c);s.camera=c;c.data.type='ORTHO';c.data.clip_start=.001
    c=s.camera;d=V(view).normalized();c.location=V(center)+d*size*3;c.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=size
    s.render.image_settings.file_format='JPEG';s.render.filepath=path;bpy.ops.render.render(write_still=True)
