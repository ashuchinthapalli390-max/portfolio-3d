import bpy,math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(root/'scripts/blender/Ashu_Cinematic_Source.blend'))
scene=bpy.context.scene
axis=bpy.data.objects.get('Character_Axis_And_Scale');axis.location+=Vector((1.45,-1.2,4.4))
for o in scene.objects:o.hide_set(False)
scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=True;scene.cycles.device='CPU'
scene.render.resolution_x=720;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Night world');scene.world.color=(.15,.18,.22)
def area(name,loc,power,size,color):
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.name=name;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.data.color=color;l.rotation_euler=(Vector((1,0,3))-l.location).to_track_quat('-Z','Y').to_euler()
area('Key',(4,-6,10),1700,5,(.7,.83,1));area('Rim',(-4,3,8),1800,4,(1,.28,.22));area('Fill',(5,4,5),1200,4,(.5,.68,1))
bpy.ops.object.camera_add(location=(9,-12,9));c=bpy.context.object;c.rotation_euler=(Vector((.4,0,3.5))-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=52;scene.camera=c
scene.render.image_settings.file_format='PNG';scene.render.filepath='/workspace/scratch/9b28dbab0a7b/blender-hero-check.png';bpy.ops.render.render(write_still=True)
