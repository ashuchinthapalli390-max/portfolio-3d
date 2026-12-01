import bpy,json
from pathlib import Path
root=Path('/workspace/sites/ashu-across-web')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'dist/assets/models/spider-man.glb'))
for o in bpy.data.objects:
 if o.type=='ARMATURE':
  print('ARMATURE',o.name,'bones',len(o.pose.bones),'transform',list(o.matrix_world.translation))
  print('BONES',[(b.name,list((o.matrix_world@b.head))) for b in o.pose.bones if any(x in b.name for x in ['Hips','Head_','LeftArm','UpLeg'])])
print('EXPORT_PROPS',[(p.identifier,[x.identifier for x in p.enum_items] if p.type=='ENUM' else p.type) for p in bpy.ops.export_scene.gltf.get_rna_type().properties if 'anim' in p.identifier or 'image' in p.identifier or 'nla' in p.identifier])
from mathutils import Vector
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
arm.animation_data_clear()
for pb in arm.pose.bones:pb.matrix_basis.identity()
bpy.context.view_layer.update()
for name in ['mixamorig:Hips_01','mixamorig:Head_06','mixamorig:LeftToeBase_059']:
 b=arm.pose.bones.get(name)
 if b:print('REST',name,list(arm.matrix_world@b.head))
print('ARMATRIX',arm.matrix_world)
points=[o.matrix_world@Vector(c) for o in bpy.data.objects if o.type=='MESH' for c in o.bound_box]
print('BOUNDS',[(min(v[i] for v in points),max(v[i] for v in points)) for i in range(3)])
