import bpy,math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2];bpy.ops.wm.open_mainfile(filepath=str(root/'scripts/blender/Ashu_Cinematic_Source.blend'))
scene=bpy.context.scene;arm=next(o for o in scene.objects if o.type=='ARMATURE')
scene.render.engine='CYCLES';scene.cycles.samples=8;scene.cycles.use_denoising=True;scene.cycles.device='CPU';scene.render.resolution_x=360;scene.render.resolution_y=440;scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('QA world');scene.world.color=(.16,.18,.22)
def area(loc,power,size,color):
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.data.color=color;l.rotation_euler=(Vector((0,0,1.15))-l.location).to_track_quat('-Z','Y').to_euler()
area((3,-4,5),600,4,(.75,.85,1));area((-3,1,4),500,3,(1,.25,.18));area((3,3,3),400,4,(.5,.65,1))
bpy.ops.object.camera_add(location=(3.4,-5.5,2.6));c=bpy.context.object;c.rotation_euler=(Vector((0,0,1.15))-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=58;scene.camera=c
scene.render.image_settings.file_format='PNG'
for name,frame in [('perch',0),('walk',8),('climb',8),('mantle',10),('swing',18),('punch',11),('kick',13),('sit',0),('webshot',10)]:
 arm.animation_data.action=bpy.data.actions.get(name);scene.frame_set(frame);scene.render.filepath=str(root/'scripts/blender/checks'/('hero-v6-'+name+'.png'));bpy.ops.render.render(write_still=True)
