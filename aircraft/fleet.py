"""Generate three exterior models. All stations are metres aft of the nose."""
import bpy, bmesh, sys
from pathlib import Path
from math import sin, cos, pi, sqrt
from mathutils import Vector
base=Path(__file__).resolve().parent
docs=base.parent/'docs'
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
def xyz(x,s,z): return (x,center-s,z)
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

def start(origin):
    global center,black,steel,rim,white,glass,red,yellow,blue,metal,grey,shade,carbon,edge
    center=origin
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    black=paint('Rubber','141723')
    steel=paint('Forged steel','596474',.38)
    rim=paint('Chrome','adbdce',.48,.24)
    white=paint('Porcelain','fafbff')
    glass=paint('Blue glazing','183c59',.17,.12)
    red=paint('Signal red','e22924',.07,.26)
    yellow=paint('Cadmium','ffbf2c')
    blue=paint('Roundel blue','122c55')
    metal=paint('Airframe aluminium','d7e2ee',.24,.32)
    grey=paint('Gunship grey','838f9f',.10)
    shade=paint('Panel grey','627082',.12)
    carbon=paint('Black titanium','252c38',.08)
    edge=paint('Heat tiles','434c58',.12)

def assembly(name,p,build):
    prev=set(bpy.data.objects)
    build()
    root=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(root)
    root.location=xyz(*p)
    for o in set(bpy.data.objects)-prev-{root}:
        o.parent=root;o.location-=root.location

def save(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.context.scene.objects:o.select_set(o.type in {'MESH','FONT'})
    bpy.ops.object.convert(target='MESH')
    batches={}
    for o in bpy.context.scene.objects:
        if o.type=='MESH':batches.setdefault((o.parent,o.data.materials[0]),[]).append(o)
    for (root,mat),parts in batches.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in parts:o.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        if len(parts)>1:bpy.ops.object.join()
        parts[0].name=mat.name
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(base/(name+'.blend')),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(docs/(name+'.glb')),export_format='GLB',export_animations=False,export_texcoords=False)

def segment(stations,value):
    for a,b in zip(stations,stations[1:]):
        if a[0]<=value<=b[0]+1e-6:
            return tuple(i+(j-i)*(value-a[0])/(b[0]-a[0]) for i,j in zip(a,b))
    raise ValueError(value)
def tube(stations,mat,x=0,n=40):
    return loft('Hull',[[(x+w*cos(i*2*pi/n),s,z+h*sin(i*2*pi/n)) for i in range(n)]
                        for s,w,z,h in stations],mat)
def skin(body,side,s,z,offset=.012):
    _,w,c,h=segment(body,s)
    return (side*(offset+w*sqrt(max(.001,1-((z-c)/h)**2))),s,z)
def patch(points,mat):
    obj('Paint',points,[tuple(range(len(points)))],mat,False,False)
def stripe(body,a,b,material,pad=.008):
    stations=[segment(body,a)]+[row for row in body if a<row[0]<b]+[segment(body,b)]
    tube([(s,w+pad,z,h+pad) for s,w,z,h in stations],material)
def detail(points,size,mat):
    for a,b in zip(points,points[1:]):rod('Seam',a,b,size,mat,6)
def section(t):
    return .012+1.62*sqrt(t)*(1-t)**1.25
steps=[0,.006,.02,.055,.12,.21,.33,.46,.59,.72,.825,.93,1]
def foil(row,t,sign,side,vertical=False):
    a,l,r,z,h=row
    y=l+(r-l)*t
    lift=h*section(t)*sign
    return (z+lift,y,a) if vertical else (side*a,y,z+lift+.18*h*sin(pi*t))
def wing(rows,side,mat,seams,vertical=False,seam=.016):
    point=lambda row,t,sign=1:foil(row,t,sign,side,vertical)
    loft('Airfoil',[[point(f,t) for t in steps]+[point(f,t,-1) for t in steps[::-1]] for f in rows],mat)
    for t in [.055,.72]:
        for sign in ([1,-1] if vertical else [1]):
            detail([point(row,t,sign) for row in rows],seam,seams)
    for row in rows[1:-1]:
        detail([point(row,t) for t in steps[8:]],seam,seams)
def band(rows,a,b,side,m):
    points=[segment(rows,a)]+[row for row in rows if a<row[0]<b]+[segment(rows,b)]
    for sign in [-1,1]:
        for r,v in zip(points,points[1:]):
            for t,q in zip(steps,steps[1:]):
                patch([(x,s,z+sign*.009) for x,s,z in [foil(r,t,sign,side),foil(r,q,sign,side),foil(v,q,sign,side),foil(v,t,sign,side)]],m)
def star(surface,r):
    # US star and bars, projected onto the local skin.
    def poly(pts,m,k):patch([surface(r*x,r*y,k*r*.011) for x,y in pts],m)
    for w,h,m,k in [(1.98,.44,blue,1),(1.89,.32,white,2)]:
        poly([(-w,-h),(w,-h),(w,h),(-w,h)],m,k)
    poly([(cos(pi*i/16),sin(pi*i/16)) for i in range(32)],blue,3)
    poly([((.9 if i%2==0 else .36)*sin(i*pi/5),-(.9 if i%2==0 else .36)*cos(i*pi/5)) for i in range(10)],white,4)
def wingStar(rows,x,t,r):
    def surf(u,v,d):
        f=segment(rows,abs(x+u))
        a,s,z=foil(f,t+v/(f[2]-f[1]),1,1)
        return x+u,s,z+d+.012
    star(surf,r)
def gear(name,x,s,z,r,count=2,bottom=0):
    def build():
        y=r+bottom
        rod('Strut',(x,s,y),(x,s,z),r*.17,rim)
        rod('Oleo',(x,s,y+(z-y)*.48),(x,s,z),r*.25,steel)
        rod('Stay',(x,s,y+.18*(z-y)),(x,s+r*1.6,z),r*.1,rim)
        for k in range(count):
            a=x+(k-(count-1)*.5)*.81*r
            ring=lambda d,f:[(a+d*r,s+f*r*cos(i*pi/12),y+f*r*sin(i*pi/12)) for i in range(24)]
            loft('Tyre',[ring(u,v) for u,v in [(-.32,.8),(-.24,.97),(0,1),(.24,.97),(.32,.8)]],black)
            for side in (-1,1):
                for i,(mr,m) in enumerate([(.61,rim),(.43,steel),(.21,white)]):
                    rod('Hub',(a+side*.31*r,s,y),(a+side*(.35+.03*i)*r,s,y),r*mr,m,20)
    assembly(name,(x,s,z),build)
def light(side,p,size):
    rod('Position',p,(p[0],p[1]+size*2,p[2]),size,red if side<0 else paint('Green','00ef94'))

def mustang():
    start(4.9)
    olive=paint('Anti-glare','465042')
    body=[(.5,.31,1.71,.335),(.7,.369,1.69,.418),(1.01,.411,1.66,.47),(1.54,.443,1.64,.55),
          (2.68,.481,1.61,.62),(3.3,.492,1.63,.65),(4.1,.505,1.61,.68),(4.8,.465,1.62,.625),
          (5.64,.391,1.64,.552),(7.22,.263,1.66,.398),(8.44,.165,1.69,.279),(9.39,.085,1.72,.13),(9.75,.008,1.72,.014)]
    tube(body,metal)
    tube([(0,.02,1.71,.02),(.06,.14,1.71,.14),(.16,.218,1.71,.218),(.34,.292,1.71,.292),(.49,.314,1.71,.314)],red)
    stripe(body,.501,1.02,red)
    stripe(body,1.04,1.12,yellow)
    for s in [1.32,2.77,3.38,4.76,5.63,6.99,7.36,8.03]:stripe(body,s,s+.014,steel,.004)
    for i in range(5):stripe(body,5.08+i*.18,5.259+i*.18,white if i%2==0 else black)
    # Radiator scoop under the belly
    tube([(3.95,.36,.91,.144),(4.09,.408,.89,.217),(4.92,.414,.94,.299),
          (5.57,.289,1.065,.233),(6.22,.18,1.27,.13)],rim)
    box('Inlet',0,3.934,.9,.61,.039,.216,black,.023)
    hood=[(3.12,.05,2.205,.065),(3.29,.283,2.224,.194),(3.6,.374,2.26,.354),(3.92,.397,2.28,.431),
          (4.38,.381,2.265,.421),(4.84,.32,2.242,.326),(5.25,.214,2.228,.168),(5.57,.025,2.193,.046)]
    tube(hood,glass)
    for s in [3.39,3.71,4.92]:stripe(hood,s,s+.041,rim)
    for side in [-1,1]:
        for a,b in zip(body[2:7],body[3:8]):
            if a[0]>3:break
            for i in range(5):
                def top(row,j):
                    s,w,z,h=row
                    return (side*(w+.011)*sin(.145*j),s,z+(h+.012)*cos(.145*j))
                patch([top(a,i),top(b,i),top(b,i+1),top(a,i+1)],olive)
        for j in range(6):
            s=1.39+j*.167
            rod('Merlin exhaust',skin(body,side,s,1.863),(side*.53,s+.16,1.844),.065,steel)
            rod('Outlet',(side*.53,s+.16,1.844),(side*.545,s+.18,1.844),.049,black)
        label('LF',side,4.407,1.826,.496,.423,blue)
        star(lambda u,v,d:skin(body,side,6.56+u,1.68-v,d+.023),.306)
        wingrows=[(.17,2.58,5.19,1.26,.257),(.86,2.62,5.16,1.27,.214),(1.34,2.96,5.09,1.296,.17),
            (2.9,3.17,4.94,1.44,.131),(4.48,3.417,4.76,1.593,.103),(5.43,3.562,4.65,1.695,.071),
            (5.6,3.639,4.59,1.71,.045),(5.64,3.726,4.46,1.717,.018)]
        wing(wingrows,side,metal,steel,seam=.008)
        for i in range(5):band(wingrows,1.38+i*.254,1.633+i*.254,side,white if i%2==0 else black)
        band(wingrows,5.09,5.638,side,red)
        if side<0:wingStar(wingrows,-3.93,.435,.521)
        wing([(.04,7.616,9.21,1.741,.119),(1.33,7.94,9.055,1.787,.09),(2.01,8.171,8.952,1.815,.04),
            (2.075,8.26,8.82,1.82,.017)],side,metal,steel,seam=.009)
        light(side,(5.62*side,3.856,1.728),.036)
        gear('LeftGear' if side<0 else 'RightGear',side*1.672,3.234,1.28,.355,1)
    wing([(1.705,6.88,9.77,0,.139),(2.04,7.875,9.827,0,.125),(2.49,8.205,9.72,0,.12),
          (3.4,8.532,9.542,0,.079),(3.59,8.616,9.417,0,.054),(3.67,8.79,9.225,0,.028)],1,red,steel,True,.009)
    for side in [-1,1]:label('414',side,8.993,2.863,.099,.242,white)
    gear('TailGear',0,8.35,1.62,.156,1,.948)
    def propeller():
        for j in range(4):
            a=(j+.4)*pi/2
            def blade(r,w):
                return [((r*cos(a)-sin(a)*w*cos(t)),.406+.044*sin(t)+w*.29*cos(t),
                         1.71+r*sin(a)+cos(a)*w*cos(t)) for t in [i*pi/6 for i in range(12)]]
            loft('Blade',[blade(r,w) for r,w in [(.2,.064),(.53,.113),(.87,.133),(1.3,.102),(1.51,.076)]],black)
            loft('Tip',[blade(1.51,.076),blade(1.65,.066),blade(1.679,.041)],yellow)
    assembly('Propeller',(0,.406,1.71),propeller)
    save('mustang')


def bomber():
    start(24.25)
    body=[(0,.034,3.54,.038),(.45,.616,3.61,.456),(1.2,1.013,3.64,.927),(2.14,1.322,3.701,1.281),
      (3.15,1.483,3.78,1.525),(4.26,1.58,3.95,1.94),(5.73,1.699,3.97,2.1),(8.44,1.768,3.88,2.076),
      (12,1.75,3.74,2.03),(24.53,1.725,3.721,2.066),(30,1.703,3.778,2.011),(33,1.592,3.907,1.829),
      (38,1.263,4.223,1.525),(41,1.019,4.587,1.127),(44.66,.714,4.912,.853),
      (47.92,.427,4.94,.552),(48.5,.034,4.96,.044)]
    tube(body,grey)
    stripe(body,0,2.19,carbon)
    for s in [3.15,6.45,8.5,10,12,16,19,23,26,29,30,34,37,41,44,46.6]:stripe(body,s,s+.029,shade)
    for side in (-1,1):
        for a,b,lo,hi in [(3.01,4.17,4.89,5.63),(4.26,5.07,4.96,5.59),(5.16,6.06,5.04,5.54)]:
            for j in range(6):
                def window(k,t):
                    s=a+(b-a)*k/6
                    bottom=lo+(.089*k/6)
                    top=hi-(.58*(1-k/6) if a==3.01 else 0)
                    return skin(body,side,s,bottom*(1-t)+top*t,.051)
                for i in range(3):patch([window(j,i/3),window(j+1,i/3),window(j+1,(i+1)/3),window(j,(i+1)/3)],glass)
        label('U.S. AIR FORCE',side,10.48,4.14,1.755,.658,carbon)
        star(lambda u,v,d:skin(body,side,34.41+u,4.04-v,d+.084),.729)
        box('Cheek fairing',side*1.12,3.6,3.31,1.25,2.88,.89,shade,.43)
        box('Chin fairing',side*.64,2.577,2.495,.76,1.43,.683,carbon,.32)
        # High swept wing with low outboard tips, flap tracks and external fuel tanks
        rows=[(1.05,13.69,25.28,5.28,1.05),(4,16.09,26.726,5.22,.91),(7.585,18.792,28.366,5.12,.748),
            (11.255,21.628,30.028,5.051,.637),(14.612,24.132,31.516,4.925,.518),
            (18.7,27.332,33.382,4.7,.425),(22.58,30.241,35.224,4.422,.309),
            (26.14,32.915,36.825,4.043,.18),(28.2,34.579,37.837,3.82,.094)]
        wing(rows,side,grey,shade,seam=.033)
        for t in [.21,.59,.825]:detail([foil(row,t,1,side) for row in rows],.024,shade)
        for f in rows[2:-1]:
            x,s,z=foil(f,.825,-1,side)
            rod('Flap housing',(x,s-1,z),(x,f[2]+.32,z-.17),.168,shade,16,.077)
        if side<0:wingStar(rows,-19.8,.409,1.443)
        else:
            for i in range(4):band(rows,19.5+i*.44,19.75+i*.44,side,shade)
        light(side,(side*28.2,34.878,3.82),.103)
        for x,s,z in [(7.58,14.62,2.774),(14.61,19.98,2.511)]:
            # One pylon per pair, with independent fans, bypass lips and exhaust cones
            loft('Pylon',[[(side*x+d,s+u,h) for d,u in [(-w,a),(w,a),(w,b),(-w,b)]]
                for h,w,a,b in [(z+.57,.51,.5,4.73),(z+1.246,.38,1.31,5.11),(z+2.493,.19,4.46,7.65)]],shade,False)
            box('Saddle',side*x,s+2.33,z+.14,2.3,4.52,1.52,grey,.351)
            for off in (-.937,.937):
                u=side*x+off
                tube([(s+p,w,z,w) for p,w in [(0,.765),(.16,.937),(1.002,.993),(3,.926),(4.14,.837),(4.98,.641)]],grey,u)
                def ring(a,b,r,m,r2=None):rod('Fan case',(u,s+a,z),(u,s+b,z),r,m,36,r2)
                ring(-.084,.145,.84,rim,.943)
                ring(-.109,-.081,.747,black)
                for i in range(16):
                    a=i*pi/8
                    rod('Fan',(u,s-.122,z),(u+.696*cos(a),s-.123,z+.696*sin(a)),.044,steel,5)
                ring(-.32,-.14,.049,rim,.197)
                ring(4.44,5.316,.778,steel,.651)
                ring(5.302,5.38,.571,black)
                ring(5.39,5.84,.249,steel,.032)
        tube([(s,r,3.35,r) for s,r in [(27,.03),(28.01,.36),(30,.61),(34,.614),(35.8,.4),(37,.053)]],shade,side*23.54)
        box('Tank pylon',side*23.54,32.43,3.895,.316,2.53,1.09,grey)
        wing([(.36,37.84,46.64,5.164,.61),(5.9,41.914,47.165,5.65,.359),(8.13,43.53,47.47,5.87,.213),
            (10.02,44.957,47.771,6.04,.111)],side,grey,shade,seam=.028)
        suffix='L' if side<0 else 'R'
        gear('Front'+suffix,side*1.392,12.88,2.92,.719,2)
        gear('Rear'+suffix,side*1.392,29.28,2.84,.719,2)
        gear('Tip'+suffix,side*24.614,33.34,4.16,.428,1)
    wing([(4.9,30.21,46.92,0,.694),(6.14,35.4,47.196,0,.59),(9.96,38.534,47.43,0,.441),
          (12.27,40.421,47.6,0,.321),(12.402,40.75,47.452,0,.26)],1,grey,shade,True,.037)
    for side in (-1,1):
        label('LF',side,43.19,10.15,.388,1.711,black)
        label('0028',side,43.752,8.468,.429,.868,carbon)
        for i,col in enumerate([blue,yellow]):
            box('Fin band',side*.291,44,11.965-i*.249,.042,6.56,.225,col)
    save('b52')

def blackbird():
    start(16.36)
    titanium=paint('Graphite','303845',.15,.36)
    dark=paint('Shroud','181d28',.16)
    bronze=paint('Quartz','375873',.24,.15)
    body=[(.93,.04,2.38,.04),(1.38,.276,2.38,.253),(2.4,.51,2.363,.45),
          (4.38,.71,2.361,.673),(5.93,.783,2.351,.765),(8.3,.815,2.353,.83),(11.74,.881,2.32,.875),
          (14.63,.949,2.334,.907),(21.67,1.039,2.336,.974),(24.31,1.006,2.34,.914),(26.53,.81,2.35,.788),
          (29.3,.49,2.394,.545),(31.8,.275,2.371,.341),(32.73,.049,2.35,.143)]
    tube(body,titanium)
    rod('Probe',(0,0,2.38),(0,1.22,2.38),.018,rim,12,.061)
    for s in [2.91,4.6,8.9,10.21,12.68,16.4,20.44,24.7,28.52,30.86]:stripe(body,s,s+.027,edge)
    # Chines blend into a cranked delta and a long tapered beavertail
    chine=[(.011,.941,32.642,2.362,.36),(.444,1.41,32.19,2.362,.313),
        (1.13,3.043,30.624,2.357,.236),(1.63,5.629,29.021,2.357,.157),
        (1.798,9.636,28.31,2.356,.142),(2.026,12.61,28.142,2.352,.126)]
    rows=[(.63,10.38,29.301,2.417,.257),(1.958,11.919,28.3,2.387,.232),(2.901,13.904,28.36,2.37,.193),
        (4.6,17.42,28.513,2.36,.16),(5.917,20.102,28.531,2.343,.138),(7.518,23.46,28.652,2.301,.102),
        (8.47,25.52,28.717,2.225,.059)]
    for s in [5.06,7.16]:
        hood=[(s,.105,3.005,.082),(s+.326,.421,3.102,.337),(s+.76,.489,3.154,.497),
              (s+1.21,.467,3.192,.468),(s+1.872,.379,3.185,.376),(s+2.509,.185,3.18,.201),(s+2.86,.047,3.15,.096)]
        tube(hood,carbon)
        stripe(hood,s+.261,s+.673,bronze,.019)
        stripe(hood,s+.738,s+1.123,bronze,.014)
        stripe(hood,s+.684,s+.738,edge,.021)
        rod('Center frame',(0,s+.301,3.421),(0,s+.71,3.657),.038,carbon)
    for side in (-1,1):
        wing(chine,side,carbon,edge,seam=.014)
        wing(rows,side,carbon,edge,seam=.018)
        # Thermal expansion panels, red walk boundaries and elevon joints
        detail([foil(f,.033,1,side) for f in rows[4:]],.027,red)
        for x in [2.42,3.34,5.81,6.21,7.14,7.85]:
            f=segment(rows,x)
            detail([foil(f,t,1,side) for t in steps[2:]],.026,red if x in (2.42,6.21) else edge)
        detail([foil(row,.825,1,side) for row in rows],.023,red)
        x=4.615*side
        tube([(s,w,2.58,h) for s,w,h in [(14.71,.829,.872),(16.21,.976,1.019),(19.64,1.124,1.181),
             (23.31,1.16,1.186),(26.038,1.109,1.11),(28,.981,.956),(29.27,.92,.911)]],titanium,x)
        def ring(a,b,r,m,r2=None):rod('J58',(x,a,2.58),(x,b,2.58),r,m,40,r2)
        ring(14.638,14.904,.863,edge,.907)
        ring(14.591,14.64,.781,black)
        ring(12.021,14.585,.009,dark,.569)
        ring(14.39,14.601,.535,steel,.579)
        for i in range(8):
            a=14.88+i*.103
            ring(a,a+.055,.902+i*.007,dark)
        for a,r in [(17.41,1.055),(20.3,1.163),(23.43,1.177),(27.1,1.063)]:ring(a,a+.037,r,edge)
        ring(28.07,29.539,1.002,dark,.951)
        ring(29.54,29.573,.862,steel)
        ring(29.574,29.581,.772,black)
        for i in range(30):
            a=i*pi/15
            def nozzle(s,r):return (x+r*cos(a),s,2.58+r*sin(a))
            rod('Iris',nozzle(28.14,.99),nozzle(29.59,.938),.061,edge if i%2 else steel,6)
        fin=[(3.21,21.21,27.62,x,.196),(3.8,22.128,27.416,x-side*.15,.151),
             (5.521,24.18,26.867,x-side*.625,.105),(5.642,24.4,26.646,x-side*.663,.062)]
        wing(fin,side,carbon,edge,True,.021)
        for k in range(2):
            z=5.28+k*.116
            f=segment(fin,z)
            patch([(f[3]+side*(.138-(v-z)*.27),s,v) for s,v in [(24.07,z),(26.74,z),(26.72,z+.082),(24.19,z+.082)]],red if k else white)
        label('179',side,25.41,4.763,4.321,.437,white)
        light(side,(side*8.46,25.754,2.234),.061)
        gear('LeftGear' if side<0 else 'RightGear',side*2.519,21.73,2.24,.512,3)
    wingStar(rows,-6.751,.45,.56)
    gear('NoseGear',0,6.43,2.17,.348,2)
    save('blackbird')

if __name__=='__main__':
    for name,build in [('mustang',mustang),('b52',bomber),('blackbird',blackbird)]:
        if '--' not in sys.argv or name in sys.argv[sys.argv.index('--')+1:]:build()
