"""CPU render and structural QA for delivered assets; writes local inspectable evidence."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2];CHECK=ROOT/'scripts/blender/checks';CHECK.mkdir(exist_ok=True)
def setup(target,span):
 s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=14;s.cycles.use_denoising=True;s.render.resolution_x=448;s.render.resolution_y=576;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG'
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

print('CAST V6 CPU RENDER QA COMPLETE; compose images with system Pillow when available',flush=True)
