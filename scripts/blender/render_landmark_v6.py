import bpy
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[2];bpy.ops.wm.open_mainfile(filepath=str(root/'scripts/blender/City_Landmark_Source.blend'));sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.device='CPU';sc.render.resolution_x=600;sc.render.resolution_y=640;sc.render.resolution_percentage=100;sc.world=bpy.data.worlds.new('Blue studio');sc.world.color=(.2,.25,.3)
bpy.ops.object.camera_add(location=(31,-41,26));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,10))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=29;sc.camera=cam
for pos,power,size in [((10,-15,35),7000,15),((-20,-5,20),4000,10),((0,10,30),6000,12)]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.size=size;o.rotation_euler=(Vector((0,0,9))-o.location).to_track_quat('-Z','Y').to_euler()
sc.render.filepath=str(root/'scripts/blender/checks/city-landmark-v6.png');bpy.ops.render.render(write_still=True)
