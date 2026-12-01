"""Reconstructed editable red spider emblem scene.
The shipped two-second movie is encoded from 48 retained Blender-rendered v6 frames.
This geometry source reconstructs their emblem; an exact pixel-identical re-render is not asserted.
Run with --render to create a new frame sequence at 24fps.
"""
import bpy,math,sys,json,hashlib
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
m=bpy.data.materials.new('Scarlet lacquer');m.diffuse_color=(.65,.008,.015,1);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(.65,.008,.015,1);p.inputs['Metallic'].default_value=.65;p.inputs['Roughness'].default_value=.21
parts=[]
def sphere(n,p,s):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=p);o=bpy.context.object;o.name=n;o.scale=s;o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 parts.append(o)
def leg(n,points):
 verts=[]
 for i,(x,y) in enumerate(points):
  r=[.105,.1,.055,.004][i]
  verts.extend([(x-r,y,.01),(x+r,y,.01),(x+r,y,.10),(x-r,y,.10)])
 faces=[(3,2,1,0)]
 for j in range(len(points)-1):
  for i in range(4):faces.append((j*4+i,j*4+(i+1)%4,(j+1)*4+(i+1)%4,(j+1)*4+i))
 faces.append(tuple(range((len(points)-1)*4,len(points)*4)))
 mesh=bpy.data.meshes.new(n);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(n,mesh);bpy.context.collection.objects.link(o);o.data.materials.append(m);b=o.modifiers.new('Rounded machined emblem edge','BEVEL');b.width=.022;b.segments=3;parts.append(o)
sphere('Head',(0,.83,.06),(.16,.20,.15));sphere('Thorax',(0,.44,.07),(.19,.31,.16));sphere('Tapered abdomen',(0,-.22,.07),(.31,.55,.18))
paths=[[(.12,.50),(.48,.75),(.70,1.36),(1.0,1.77)],[(.15,.35),(.70,.55),(1.18,1.22),(1.60,1.50)],[(.15,.13),(.72,.02),(1.1,-.75),(1.45,-1.07)],[(.14,-.05),(.53,-.40),(.62,-1.16),(.89,-1.77)]]
for side in [-1,1]:
 for i,path in enumerate(paths):leg('Articulated emblem leg '+str(i),[(x*side,y) for x,y in path])
r=bpy.data.objects.new('Cinematic scarlet spider',None);bpy.context.collection.objects.link(r)
for o in parts:o.parent=r
for frame,scale,rz,ry in [(1,.7,-.18,-.6),(16,.98,.03,.08),(36,1,0,0),(48,1.035,.015,.03)]:
 r.scale=(scale,)*3;r.rotation_euler=(0,ry,rz);r.keyframe_insert('scale',frame=frame);r.keyframe_insert('rotation_euler',frame=frame)
sc=bpy.context.scene;sc.frame_start=1;sc.frame_end=48;sc.render.fps=24;sc.world=bpy.data.worlds.new('Black world');sc.world.color=(0,0,0);sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.device='CPU';sc.render.resolution_x=540;sc.render.resolution_y=540;sc.render.resolution_percentage=100
bpy.ops.object.camera_add(location=(0,0,7));cam=bpy.context.object;cam.rotation_euler=(0,0,0);cam.data.type='ORTHO';cam.data.ortho_scale=4.35;sc.camera=cam
for pos,power,size,color in [((-2,3,4),900,3,(1,.6,.5)),((3,0,2),600,2,(1,.08,.06)),((-2,-3,2),600,2,(1,.25,.18))]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.size=size;o.data.color=color;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
sc.frame_set(36);sc.render.filepath=str(ROOT/'scripts/blender/checks/spider-intro-');bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'scripts/blender/Spider_Intro_Source.blend'),compress=True)
if '--render' in sys.argv:bpy.ops.render.render(animation=True)
p=ROOT/'dist/assets/campaign/intro-spider.mp4';receipt={'source':'scripts/blender/build_spider_intro.py','scene':'scripts/blender/Spider_Intro_Source.blend','movie':'dist/assets/campaign/intro-spider.mp4','movie_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'movie_bytes':p.stat().st_size,'frames':48,'fps':24,'duration_seconds':2,'render_provenance':'Movie encoded from retained v6 Blender CPU-rendered frames. Editable geometry source reconstructed after source workspace loss; exact pixel-identical re-render is not asserted.','retained_source_frames':'scripts/blender/intro-frames/spider-%04d.png','encoding':'ffmpeg -framerate 24 -i scripts/blender/intro-frames/spider-%04d.png -c:v libx264 -crf 22 -pix_fmt yuv420p -movflags +faststart intro-spider.mp4'};(ROOT/'scripts/blender/intro-receipt.json').write_text(json.dumps(receipt,indent=2))
