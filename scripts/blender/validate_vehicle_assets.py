"""Inspect shipped GLB bytes and CPU Blender import, without a browser/GPU renderer."""
import bpy,struct,json,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];result=[]
for name in ['supercar','sport-sedan','sport-bike','city-landmark']:
 p=ROOT/'dist/assets/models'/(name+'.glb');b=p.read_bytes();magic,version,total=struct.unpack_from('<III',b);assert magic==0x46546c67 and version==2 and total==len(b)
 jl,jt=struct.unpack_from('<II',b,12);assert jt==0x4e4f534a;g=json.loads(b[20:20+jl]);assert all('uri' not in x for x in g.get('buffers',[]));assert not g.get('animations')
 tris=sum(g['accessors'][pr['indices']]['count']//3 if 'indices' in pr else g['accessors'][pr['attributes']['POSITION']]['count']//3 for m in g['meshes'] for pr in m['primitives']);assert tris<60000
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update();pts=[o.matrix_world@v.co for o in bpy.context.scene.objects if o.type=='MESH' for v in o.data.vertices];bounds=[[min(v[i] for v in pts),max(v[i] for v in pts)] for i in range(3)];assert bounds[2][0]>-.02 and bounds[2][0]<.02
 result.append({'file':p.name,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'triangles':tris,'materials':len(g.get('materials',[])),'imported_dimensions_blender_width_length_height':[round(q[1]-q[0],4) for q in bounds],'imported_bounds_blender_xyz':bounds,'embedded_buffers':True,'cpu_blender_import':'pass','browser_gpu_import':'not verified'})
(ROOT/'scripts/blender/vehicle-city-validation.json').write_text(json.dumps(result,indent=2));print(json.dumps(result),flush=True)
