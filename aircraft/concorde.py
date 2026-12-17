"""Concorde exterior. Run in Blender in background mode. Stations in metres aft of tip."""
import bpy, bmesh, math
from math import sin,cos,pi,sqrt
from mathutils import Vector
from pathlib import Path
base=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
def paint(name,hex,metal=0,rough=.39):
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple((int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    m.metallic=metal
    m.roughness=rough
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    return m
white=paint('Porcelain','fafbff',.06,.28)
grey=paint('Elevons','d7dee6',.18)
seam=paint('Joints','8794a4',.32)
silver=paint('Polished edges','b2becb',.62,.26)
steel=paint('Titanium','56606d',.54)
dark=paint('Carbon','232836',.18)
black=paint('Tyres','101321')
glass=paint('Smoked glass','11304a',.26,.14)
navy=paint('Midnight','102e60',.04)
blue=paint('Azure','1555a5',.08)
red=paint('Vermilion','ef333b')
green=paint('Starboard','26ffa4')
def xyz(x,s,z): return (x,32-s,z)
def obj(name,verts,faces,mat,smooth=False,closed=True):
    me=bpy.data.meshes.new(name)
    me.from_pydata([xyz(*p) for p in verts],[],faces)
    if closed:
        bm=bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(me)
        bm.free()
    me.update()
    me.materials.append(mat)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    o=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(o)
    return o
def loft(name,rings,mat,smooth=True,closed=True):
    n=len(rings[0])
    faces=[]
    for i in range(len(rings)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    if closed: faces.extend([tuple(range(n-1,-1,-1)),tuple(range(n*(len(rings)-1),n*len(rings)))])
    return obj(name,sum(rings,[]),faces,mat,smooth,closed)
def rod(name,p,q,r,mat,n=12,r2=None):
    a,b=Vector(p),Vector(q)
    v=(b-a).normalized()
    x=v.orthogonal().normalized()
    y=v.cross(x)
    ring=[x*cos(i*2*pi/n)+y*sin(i*2*pi/n) for i in range(n)]
    return loft(name,[[tuple(c+t*d) for t in ring] for c,d in ((a,r),(b,r2 if r2!=None else r))],mat)
def box(name,x,s,z,w,l,h,mat,bevel=0):
    o=loft(name,[[(x+dx*w/2,s+ds*l/2,Z) for dx,ds in [(-1,-1),(1,-1),(1,1),(-1,1)]] for Z in [z-h/2,z+h/2]],mat,False)
    if bevel:
        m=o.modifiers.new('Radii','BEVEL');m.width=bevel;m.segments=3
    return o
def label(text,side,s,z,x,size,mat):
    c=bpy.data.curves.new('Stencils','FONT')
    c.body=text;c.align_x='CENTER';c.align_y='CENTER'
    c.space_character=1.14;c.size=size;c.resolution_u=4
    o=bpy.data.objects.new(text,c)
    bpy.context.collection.objects.link(o)
    o.location=xyz(side*x,s,z)
    o.rotation_euler=(pi/2,0,side*pi/2)
    c.materials.append(mat)
# station, half beam, centreline, vertical radius
body=[(0,.01,3.98,.01),(.65,.073,4.01,.07),(1,.155,4.06,.15),(2,.32,4.1,.29),
(4,.635,4.20,.57),(6,.93,4.35,.86),(7.7,1.14,4.44,1.08),(8.8,1.245,4.53,1.23),
(9.8,1.335,4.68,1.417),(11.3,1.417,4.79,1.56),(13,1.44,4.80,1.593),(17,1.44,4.8,1.6),
(40,1.44,4.8,1.6),(43,1.42,4.81,1.565),(46,1.35,4.84,1.47),(49,1.19,4.94,1.32),
(52,.965,5.08,1.066),(54,.763,5.16,.862),(56,.535,5.25,.601),(58,.366,5.29,.418),
(60,.194,5.29,.224),(61.66,.025,5.3,.025)]
def section(s):
    for a,b in zip(body,body[1:]):
        if a[0]<=s<=b[0]:
            return [x+(y-x)*(s-a[0])/(b[0]-a[0]) for x,y in zip(a[1:],b[1:])]
def skin(side,s,z,d=.012):
    w,c,h=section(s)
    return (side*(w*sqrt(max(.001,1-((z-c)/h)**2))+d),s,z)
def ring(s,d=0):
    w,c,h=section(s)
    return [((w+d)*cos(a*pi/32),s,c+(h+d)*sin(a*pi/32)) for a in range(64)]
loft('Pressure hull',[ring(v[0]) for v in body],white)
for s in [1,7.68,8.75,12.1,46,52,55,58,60]:
    loft('Coupling',[ring(s,.006),ring(s+.032,.006)],seam,True,False)
for side in [-1,1]:
    def patch(name,pts,mat,d=.012):
        return obj(name,[skin(side,s,z,d) for s,z in pts],[tuple(range(len(pts)))],mat,False,False)
    for i in range(1,len(body)-1):
        s,t=body[i][0],body[i+1][0]
        if s<10 or s>=49:continue
        for z,h,m in [(4.98,.079,navy),(4.91,.039,red)]:
            patch('Pinstripe',[(s,z),(t,z),(t,z+h),(s,z+h)],m)
    for s in [14.5+i*.53 for i in range(23)]+[28.8+i*.53 for i in range(26)]+[43.2,43.73,44.26]:
        for w,h,m,d in [(.127,.163,silver,.017),(.105,.14,glass,.026)]:
            patch('Porthole',[(s+cos(i*pi/6)*w,5.31+sin(i*pi/6)*h) for i in range(12)],m,d)
    for s in [12.95,27.75,45.55]:
        for j in (-1,1):
            for i in range(10):
                a=4+i*.18
                rod('Door frame',skin(side,s+j*.415,a),skin(side,s+j*.415,a+.18),.017,seam,6)
            a=4.9+j*.90
            rod('Door sill',skin(side,s-.415,a),skin(side,s+.415,a),.017,seam)
        rod('Latch',skin(side,s-.11,4.92,.025),skin(side,s+.12,4.92,.025),.041,steel)
    label('C O N C O R D E',side,18.75,5.782,1.263,.52,navy)
    label('F-STAR',side,47.48,5.25,1.283,.355,navy)
    # cockpit front, side and eyebrow glazing
    for p in [[(8.05,5.534),(9.13,5.902),(9.46,5.71),(8.65,5.19)],
              [(8.76,5.18),(9.55,5.74),(10.17,5.755),(10.26,5.194)],
              [(10.36,5.197),(10.28,5.749),(11.04,5.723),(11.16,5.245)]]:
        a,b,c,d=p
        lerp=lambda a,b,t:[x+(y-x)*t for x,y in zip(a,b)]
        for j in range(7):
            patch('Flight deck',[lerp(a,b,j/7),lerp(a,b,(j+1)/7),lerp(d,c,(j+1)/7),lerp(d,c,j/7)],glass,.033)
    # ogival delta. Each section has its own twist and relative camber.
    foil=[(.65,16.3,51,4.11,.65),(1.6,19.5,50.75,4.12,.608),(2.15,23.2,50.64,4.1,.56),
    (2.92,27.56,50.46,4.07,.51),(3.98,31.42,50.24,4.06,.46),(5.16,34.4,50,4.054,.392),
    (6.6,36.98,49.76,4.02,.315),(8.4,39.01,49.43,3.96,.28),(10.3,40.86,49.06,3.86,.225),
    (11.52,42.23,48.83,3.72,.17),(12.3,43.51,48.65,3.58,.11),(12.75,44.65,48.51,3.425,.063)]
    def wing(f,t,top=1):
        x,l,r,z,h=f
        return (side*x,l+(r-l)*t,z+.14*sin(pi*t)-.12*t+top*h*(.035+1.65*sqrt(t)*(1-t)**1.39))
    steps=[0,.006,.02,.055,.12,.21,.33,.46,.59,.72,.825,.93,1]
    loft('Ogive',[[wing(f,t) for t in steps]+[wing(f,t,-1) for t in steps[::-1]] for f in foil],white)
    for a,b in zip(foil,foil[1:]):
        for t in [0,.055,.33,.72,.825,.93,1]:
            rod('Wing panels',wing(a,t),wing(b,t),.026 if t in [0,.825,1] else .011,silver if t!=.825 else steel,6)
    for i in [3,5,7,9,10]:
        f=foil[i]
        for j in range(10 if i in (5,7,9) else 2,len(steps)):
            rod('Elevon gap',wing(f,steps[j-1]),wing(f,steps[j]),.022,seam,6)
    rod('Position light',wing(foil[-1],.17),wing(foil[-1],.34),.097,green if side==1 else red)
    # Twin Olympus nacelle, ramp inlets and serrated variable nozzles
    for off in [5.055,6.826]:
        x=side*off
        box('Nacelle',x,43.83,3.01,1.79,11.44,1.77,grey,.146)
        box('Intake surround',x,38.125,3,1.697,.195,1.65,steel,.052)
        box('Intake',x,38.02,3,1.545,.05,1.49,black)
        for h in [2.41,3.38,3.56]:box('Ramp',x,37.99,h,1.54,.067,.039,seam)
        box('Heat shield',x,48.95,3.02,1.78,2.77,1.704,steel,.075)
        for j in range(24):
            def lip(s,r,a):return (x+r*cos(a*pi/12),s,3+r*sin(a*pi/12))
            rod('Petal',lip(50.14,.757,j),lip(51.78,.677,j),.1,steel if j%2 else seam,6)
        rod('Jet pipe',(x,50.18,3),(x,51.77,3),.838,dark,48,.696)
        rod('Reheat',(x,51.77,3),(x,51.79,3),.585,black,36)
# Swept fin and three-colour paint following the taper
fin=[(5.47,39.6,56.15,.42),(6.38,43.76,56.39,.386),(6.74,46.12,56.45,.359),
(7.21,47.48,56.55,.32),(9.15,50.02,56.95,.238),(11.88,53.35,57.53,.129),
(12.12,53.8,57.59,.099),(12.177,54.12,57.57,.055)]
def blade(f,t,side,offset=0):
    z,a,b,h=f
    return (side*(offset+h*(.07+1.85*sqrt(t)*(1-t))),a+t*(b-a),z)
loft('Fin',[[blade(f,t,1) for t in steps]+[blade(f,t,-1) for t in steps[::-1]] for f in fin],navy)
for side in (-1,1):
    for a,b in zip(fin,fin[1:]):
        for u,v in zip(steps,steps[1:]):
            # Clip swept stripes in side elevation
            poly=[blade(a,u,side,.012),blade(a,v,side,.012),blade(b,v,side,.012),blade(b,u,side,.012)]
            for lo,hi,mat in [(0,33.6,blue),(33.6,34.5,white),(34.5,36.8,red),(36.8,37.34,white)]:
                p=poly
                for c,d in [(lo,1),(hi,-1)]:
                    out=[]
                    for m,n in zip(p,p[1:]+p[:1]):
                        y=(m[1]-1.95*m[2]-c)*d;z=(n[1]-1.95*n[2]-c)*d
                        if y>=0:out.append(m)
                        if (y>=0)!=(z>=0):out.append(tuple(i+(j-i)*y/(y-z) for i,j in zip(m,n)))
                    p=out
                if len(p)>=3: obj('Swoosh',p,[tuple(range(len(p)))],mat,False,False)
        rod('Rudder hinge',blade(a,.72,side,.022),blade(b,.72,side,.022),.022,steel,6)
rod('Tail light',(0,57.4,12.03),(0,57.73,12.03),.095,red)
rod('Beacon',(0,34,6.38),(0,34,6.54),.108,red)
# Gear is grouped separately, with the pivot at the bay.
for x,s,r in [(0,12.72,.385),(-3.85,31.63+5.8,.597),(3.85,37.43,.597)]:
    start=set(bpy.data.objects)
    top=3.36 if x==0 else 4.06
    rod('Oleo',(x,s,r),(x,s,top),.118,silver)
    rod('Shock absorber',(x,s,1.45),(x,s,top),.187,white)
    for sign in (-1,1):
        rod('Stay',(x,s,1.3),(x+.19*sign,s+1.36,top),.063,steel)
        rod('Drag brace',(x,s,2.13),(x+.26*sign,s-.76,top),.058,silver)
        box('Door',x+sign*.395,s,top-.385,.048,1.52,.864,white,.022)
    for a in ([s-.69,s+.69] if x else [s]):
        rod('Bogie',(x,a,r),(x,s,r+.21),.139,steel) if x else None
        rod('Axle',(x-.55,a,r),(x+.55,a,r),.09,steel)
        for sign in (-1,1):
            k=.385 if x else .275
            w=.193 if x else .135
            def hub(d):return (x+sign*(k+d),a,r)
            loft('Tyre',[[(hub(d*w)[0],a+r*m*cos(i*pi/12),r+r*m*sin(i*pi/12)) for i in range(24)] for d,m in [(-1,.8),(-.86,.957),(-.6,1),(.6,1),(.86,.957),(1,.8)]],black)
            rod('Rim',hub(w),hub(w+.017),r*.57,silver,24)
            rod('Brake',hub(w+.017),hub(w+.037),r*.4,steel,24)
            rod('Hub',hub(w+.037),hub(w+.065),r*.189,white,16)
    group=bpy.data.objects.new('NoseGear' if not x else ('LeftGear' if x<0 else 'RightGear'),None)
    bpy.context.collection.objects.link(group)
    group.location=xyz(x,s,top)
    for o in set(bpy.data.objects)-start-{group}:
        o.parent=group;o.location=-group.location
# Batch by material within each moving assembly
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.convert(target='MESH')
groups={}
for o in bpy.context.scene.objects:
    if o.type=='MESH':groups.setdefault((o.parent,o.data.materials[0]),[]).append(o)
for (parent,mat),parts in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    parts[0].name=mat.name
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Concorde.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base.parent/'docs/concorde.glb'),export_format='GLB',export_animations=False,export_texcoords=False)
