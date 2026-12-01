"""Original modular medical midrise with recessed four-sided facades, 14.4 x 12.4 x 20.4 m; no external source assets."""
import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'dist/assets/models'
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(n,c,met=0,r=.6,glow=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=met
 if glow:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=glow
 return m
stone=mat('Warm limestone',(.40,.34,.27),0,.8);dark=mat('Anthracite frames',(.028,.045,.063),.75,.32);glass=mat('Blue tinted glazing',(.025,.10,.17),.5,.18);concrete=mat('Pale sandstone trim',(.61,.57,.47),0,.73);light=mat('Interior window light',(.9,.65,.32),0,.35,.4);red=mat('Medical signal red',(.55,.012,.025),.2,.35,.5);steel=mat('Rooftop weathered steel',(.19,.23,.25),.8,.45);roof=mat('Bitumen roof',(.08,.095,.10),0,.9);white=mat('Helipad markings',(.7,.73,.65),0,.75)
def box(n,p,d,m,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.name=n;o.dimensions=d;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if bevel:
  b=o.modifiers.new('Manufactured edge bevel','BEVEL');b.width=bevel;b.segments=2
 return o
def text(n,content,p,size,m,rot):
 c=bpy.data.curves.new(n,'FONT');c.body=content;c.align_x='CENTER';c.align_y='CENTER';c.size=size;c.extrude=.009;c.bevel_depth=.002;o=bpy.data.objects.new(n,c);bpy.context.collection.objects.link(o);o.location=p;o.rotation_euler=rot;o.data.materials.append(m);return o
# Structural core stops behind the facade glazing; windows have genuine recessed reveals.
box('Structural central core',(0,0,9.7),(12.5,7.65,19.4),stone,.055)
for side in [-1,1]:
 for i in range(7):box('Limestone front facade pier',((i-3)*2.12,side*4.43,10.0),(.49,.3,18.4),stone,.025)
 for y in [-3.97,-1.33,1.33,3.97]:box('Side elevation limestone pier',(side*6.91,y,10),(.3,.7,18.4),stone,.025)
 for z in [3.55,6.85,10.15,13.45,16.75,19.35]:
  box('Front recessed spandrel',(0,side*4.39,z),(14,.28,1.0),stone,.025)
  box('Side recessed spandrel',(side*6.86,0,z),(.28,9,1.0),stone,.025)
# Back facade completes all four elevations.
for floor in range(5):
 z=5.15+floor*3.3
 for k in range(6):
  x=(k-2.5)*2.12;box('Rear recessed glazing',(x,4.36,z),(1.57,.08,2.22),glass)
  for xx in [x-.83,x+.83,x]:box('Rear window mullion',(xx,4.56,z),(.06,.16,2.35),dark)
  for zz in [z-1.15,z+1.15,z-.25]:box('Rear window crossbar',(x,4.56,zz),(1.7,.16,.06),dark)
  box('Rear projecting sill',(x,4.69,z-1.20),(1.86,.44,.13),concrete,.012)

box('Foundation',(0,0,.2),(14.4,9.4,.4),concrete,.08)
box('Entry dark wall',(0,-4.55,1.7),(5.3,.13,3.0),dark)
for x in [-1.05,1.05]:
 box('Main glazed sliding door',(x,-4.66,1.47),(1.9,.08,2.7),glass)
 for xx in [x-.98,x+.98]:box('Entry door upright',(xx,-4.73,1.47),(.065,.12,2.8),steel)
 box('Door handle',(x+(.77 if x<0 else -.77),-4.79,1.25),(.028,.035,.47),concrete)
box('Door transom',(0,-4.73,2.91),(4.15,.12,.065),steel)
box('Accessible entry canopy',(0,-5.1,3.22),(6.2,2.2,.24),concrete,.04)
for x in [-2.8,2.8]:box('Canopy column',(x,-5.65,1.6),(.16,.16,3.2),steel)
box('Entrance walkway',(0,-5.2,.06),(7.5,2.1,.12),concrete,.025)
# Raised plinth, 5 repeated storeys and lintels create real depth.
for z in [3.6,6.9,10.2,13.5,16.8,19.5]:
 box('Continuous facade cornice',(0,-.01,z),(14.25,9.25,.18),concrete,.02)
 box('Cornice shadow groove',(0,-.01,z-.16),(14.06,9.06,.055),dark)
for floor in range(5):
 z=5.15+floor*3.3
 for k in range(6):
  x=(k-2.5)*2.12
  box('Recessed facade glazing',(x,-4.36,z),(1.57,.08,2.22),glass)
  if (k+floor)%4==1:box('Interior lit pane',(x,-4.415,z+.30),(1.43,.015,1.45),light)
  for xx in [x-.83,x+.83,x]:box('Window mullion',(xx,-4.68,z),(.06,.16,2.35),dark)
  for zz in [z-1.15,z+1.15,z-.25]:box('Window crossbar',(x,-4.68,zz),(1.7,.16,.06),dark)
  box('Projecting sill',(x,-4.75,z-1.20),(1.86,.44,.13),concrete,.012)
 for side in [-1,1]:
  for k in range(3):
   y=(k-1)*2.65;box('Side facade glazing',(side*6.80,y,z),(.08,1.75,2.22),glass)
   for yy in [y-.93,y+.93,y]:box('Side mullion',(side*7.12,yy,z),(.16,.06,2.35),dark)
   for zz in [z-1.15,z+1.15]:box('Side lintel',(side*7.12,y,zz),(.16,1.9,.06),dark)
# Ground lobby windows either side of entrance.
for s in [-1,1]:
 x=s*4.8;box('Lobby glass',(x,-4.57,1.7),(3.4,.1,2.7),glass)
 for xx in [x-1.72,x,x+1.72]:box('Lobby mullion',(xx,-4.7,1.7),(.08,.17,2.8),dark)
 for zz in [.28,3.1]:box('Lobby lintel',(x,-4.7,zz),(3.5,.17,.09),concrete)
box('Hospital sign backing',(0,-4.76,3.98),(6.0,.14,.63),dark,.03)
text('Hospital facade lettering','METRO MEDICAL',(0,-4.86,3.98),.39,concrete,(math.pi/2,0,0))
# Projecting medical cross by entrance.
box('Cross vertical',(-5.2,-4.83,3.98),(.17,.13,.63),red,.02);box('Cross horizontal',(-5.2,-4.83,3.98),(.63,.13,.17),red,.02)
box('Rooftop deck',(0,0,19.62),(14.4,9.4,.20),roof)
for x in [-7.08,7.08]:box('Parapet',(x,0,19.94),(.18,9.4,.64),concrete)
for y in [-4.58,4.58]:box('Parapet',(0,y,19.94),(14.4,.18,.64),concrete)
# Service equipment, louver panels, pipework.
for x in [-4.8,-2.6]:
 box('Roof air handler',(x,2.5,20.0),(1.6,2.1,.65),steel,.06)
 for j in range(8):box('Vent grille',(x-.71+j*.2,1.435,20.0),(.065,.04,.45),dark)
 for y in [2.0,3.0]:
  bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.45,depth=.08,location=(x,y,20.37));bpy.context.object.data.materials.append(dark)
# Flat rooftop landing zone and H mark, enough room for runtime landing.
for a in range(40):
 th=a*math.tau/40;o=box('Landing zone perimeter',(2+math.cos(th)*2.7,0+math.sin(th)*2.7,19.735),(.43,.06,.012),white);o.rotation_euler.z=th+math.pi/2
text('Rooftop landing H','H',(2,0,19.75),2.4,white,(0,0,0))
# Apply all geometry and merge by material for a small runtime draw-call count.
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
for m in [stone,dark,glass,concrete,light,red,steel,roof,white]:
 objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.data.materials and o.data.materials[0]==m]
 if not objs:continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in objs:o.select_set(True)
 bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();bpy.context.object.name='Landmark '+m.name
r=bpy.data.objects.new('City_Landmark_Medical_Midrise',None);bpy.context.collection.objects.link(r)
for o in list(bpy.context.scene.objects):
 if o!=r:o.parent=r
r['author']='Original procedural Blender architecture';r['dimensions']='14m facade x 9m depth, 20.4m equipment height';r['front']='+Z in glTF';r['roof_landing_height']=19.74
p=OUT/'city-landmark.glb';bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',export_extras=True,export_animations=False);bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'scripts/blender/City_Landmark_Source.blend'),compress=True)
receipt={'author':'Original Blender architecture for Ashu portfolio','source':'scripts/blender/build_city_landmark.py','file':'city-landmark.glb','bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bounds_glTF':{'x':[-7.2,7.2],'y':[0,20.41],'z':[-4.91,6.25]},'conservative_collision_footprint_metres':[14.4,12.5],'draw_calls':9,'floor_y':0,'roof_landing_y':19.74,'front':'+Z'};(ROOT/'scripts/blender/city-landmark-receipt.json').write_text(json.dumps(receipt,indent=2));print('LANDMARK DONE',receipt,flush=True)
