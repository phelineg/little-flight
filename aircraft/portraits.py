"""Bake transparent menu art from the editable Blender models with gear stowed."""
import bpy,sys,math
from mathutils import Vector,Quaternion
from pathlib import Path
src=Path(__file__).resolve().parent
def portrait(name,eye,roll,span):
    bpy.ops.wm.open_mainfile(filepath=str(src/(name+'.blend')))
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=10
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=3
    scene.render.resolution_percentage=100
    scene.render.resolution_x=1024
    scene.render.resolution_y=480
    scene.render.film_transparent=True
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.quality=94
    scene.render.image_settings.color_mode='RGBA'
    scene.render.filepath=str(src.parent/'docs'/(name.lower()+'.webp'))
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=.3
    world=bpy.data.worlds.new('Open sky')
    scene.world=world
    world.color=(.57,.685,.87)
    objects=[]
    for o in list(scene.objects):
        if o.type!='MESH':continue
        if o.parent and o.parent.name!='Propeller':o.hide_render=True
        else:objects.append(o)
    def light(loc,power,tint,diameter):
        l=bpy.data.lights.new('Softbox','AREA')
        l.energy=power*span*span;l.color=tint;l.shape='DISK';l.size=span*diameter
        o=bpy.data.objects.new('Softbox',l)
        scene.collection.objects.link(o)
        o.location=Vector(loc)*span
        o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
    light((.66,.35,1.31),26,(1,.89,.73),.9)
    light((-.37,-.98,.93),22,(.68,.81,1),.7)
    light((-.7,1.02,.08),10,(.84,.94,1),.73)
    data=bpy.data.cameras.new('Portrait');data.type='ORTHO'
    cam=bpy.data.objects.new('Portrait',data);scene.collection.objects.link(cam);scene.camera=cam
    q=Vector(eye).to_track_quat('Z','Y') @ Quaternion((0,0,1),roll)
    cam.rotation_euler=q.to_euler()
    bpy.context.view_layer.update()
    points=[q.inverted() @ (o.matrix_world @ v.co) for o in objects for v in o.data.vertices]
    lo=Vector([min(p[k] for p in points) for k in range(3)])
    hi=Vector([max(p[k] for p in points) for k in range(3)])
    data.ortho_scale=max((hi-lo).x,(hi-lo).y*1024/480)*1.045
    cam.location=q@((lo+hi)*.5+Vector((0,0,span*3)))
    bpy.ops.render.render(write_still=True)

for spec in [('Concorde',(.83,.56,.38),-.405,62),('mustang',(.85,.68,.28),-.29,11),
             ('b52',(.73,.71,.22),-.27,56),('blackbird',(.75,.72,.48),-.5,33)]:
    if '--' not in sys.argv or spec[0] in sys.argv[sys.argv.index('--')+1:]:portrait(*spec)
