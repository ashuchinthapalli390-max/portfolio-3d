import bpy,math
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
for name in ['supercar','sport-sedan','sport-bike']:
 bpy.ops.wm.open_mainfile(filepath=str(ROOT/'scripts/blender'/(name.replace('-','_')+'_Source.blend')))
 sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=16;sc.render.resolution_x=600;sc.render.resolution_y=430;sc.render.resolution_percentage=100
 sc.world=bpy.data.worlds.new('Studio');sc.world.color=(.15,.15,.15)
 bpy.ops.object.camera_add(location=(5,-7,3.3));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.7))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=6.4;sc.camera=cam
 for p,power,size in [((2,-3,6),1600,5),((-4,0,4),1200,4),((1,5,5),1800,4)]:
  bpy.ops.object.light_add(type='AREA',location=p);o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
 bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.015));o=bpy.context.object;m=bpy.data.materials.new('Studio floor');m.diffuse_color=(.12,.14,.17,1);o.data.materials.append(m)
 sc.render.filepath=str(ROOT/'scripts/blender/checks'/(name+'-v6.png'));bpy.ops.render.render(write_still=True)
