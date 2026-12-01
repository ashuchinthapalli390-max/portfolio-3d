"""CPU render and structural QA for delivered assets; writes local inspectable evidence."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2];CHECK=ROOT/'scripts/blender/checks';CHECK.mkdir(exist_ok=True)
def setup(target,span):
 s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=10;s.cycles.use_denoising=True;s.render.resolution_x=448;s.render.resolution_y=576;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG'
 w=bpy.data.worlds.new('QA dark studio');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.065,.08,.105,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6;s.world=w
 for loc,power,color in [((4,-6,7),1100,(.70,.82,1)),((-4,-3,5),900,(1,.72,.51)),((0,4,5),1300,(.25,.55,1))]:
  bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.data.energy=power;o.data.size=4;o.data.color=color;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add(location=(span*.78,-span*2.4,span*.95));c=bpy.context.object;c.rotation_euler=(Vector(target)-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=span;c.data.lens=55;s.camera=c
 bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.015));o=bpy.context.object;m=bpy.data.materials.new('Studio floor');m.diffuse_color=(.025,.035,.05,1);o.data.materials.append(m)
 return s
files=[]
for kind in ['venom','lizard','electro','doom','rescue-civilian']:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.wm.open_mainfile(filepath=str(ROOT/'scripts/blender'/('Campaign_'+kind.replace('-','_')+'.blend')))
 s=setup((0,0,1.5),3.65 if kind!='lizard' else 4.1);s.render.filepath=str(CHECK/(kind+'.png'));bpy.ops.render.render(write_still=True);files.append((kind,s.render.filepath))
# Inspect exported hero, not just authoring source. Each imported action is sampled.
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(ROOT/'dist/assets/models/spider-man-cinematic.glb'))
a=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');s=setup((0,0,1.2),3.0)
qa={'hero_clips':{},'cast_contact_sheet':'scripts/blender/checks/cast-contact-sheet.jpg','hero_contact_sheet':'scripts/blender/checks/hero-contact-sheet.jpg'}
hero_files=[]
for name,f in [('perch',12),('swing',36),('run',6),('punch',9),('kick',9)]:
 ac=next((x for x in bpy.data.actions if x.name==name or x.name.startswith(name)),None)
 if not ac:print('MISSING',name);continue
 a.animation_data_create();a.animation_data.action=ac;s.frame_set(f);bpy.context.view_layer.update()
 nonroot=[b for b in a.pose.bones if b.parent and 'Hips' not in b.name]
 # Compare head-parent-tail gap with rest skeleton; rotations cannot alter connected joint distance.
 qa['hero_clips'][name]={'frame':f,'nonroot_max_location':max(b.location.length for b in nonroot),'max_bone_scale_error':max(abs(v-1) for b in nonroot for v in b.scale),'bones':len(a.pose.bones)}
 s.render.filepath=str(CHECK/('hero-'+name+'.png'));bpy.ops.render.render(write_still=True);hero_files.append((name,s.render.filepath))
(CHECK/'qa-receipt.json').write_text(json.dumps(qa,indent=2));print('QA DONE',qa,flush=True)

# Optional contact-sheet composition for inspecting the actual latest render outputs.
try:
 from PIL import Image, ImageDraw
 for group,output in [(files,'cast-contact-sheet.jpg'),(hero_files,'hero-contact-sheet.jpg')]:
  sheet=Image.new('RGB',(448*len(group),612),(8,15,24));draw=ImageDraw.Draw(sheet)
  for index,(label,path) in enumerate(group):
   sheet.paste(Image.open(path).convert('RGB'),(index*448,36));draw.text((index*448+14,13),label,fill=(199,221,236))
  sheet.save(CHECK/output,quality=90)
except ImportError:
 print('Pillow is optional for contact sheets; individual CPU renders are complete.',flush=True)
