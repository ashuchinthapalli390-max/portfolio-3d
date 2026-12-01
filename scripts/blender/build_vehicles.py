"""Original unbranded vehicles. Blender 4.5, metres, front -Y (glTF +Z), floor zero.
No third-party geometry or licensed vehicle badges. Car body 1.94m wide, 4.60m long.
"""
import bpy, math, json, hashlib
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]; OUT=ROOT/'dist/assets/models'
def mat(n,c,metal=0,rough=.4,glow=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if glow:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=glow
 return m
def box(n,p,d,m,b=.0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.name=n;o.dimensions=d;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if b:q=o.modifiers.new('Panel edge radius','BEVEL');q.width=b;q.segments=3
 return o
def cylinder(n,p,r,d,m,rot=(0,0,0),vertices=32):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=d,location=p,rotation=rot);o=bpy.context.object;o.name=n;o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 q=o.modifiers.new('Rim chamfer','BEVEL');q.width=.008;q.segments=2
 return o
def beam(n,a,b,r,m):
 v=Vector(b)-Vector(a);o=cylinder(n,(Vector(a)+Vector(b))/2,r,v.length,m,vertices=12);o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return o
def loft(n,sections,m):
 # y, half width, lower z, shoulder z, crown z. Octagonal cross section.
 verts=[]
 for y,w,lo,sh,hi in sections:
  verts.extend([(-w*.72,y,lo),(-w,y,lo+.08),(-w,y,sh),(-w*.7,y,hi),(w*.7,y,hi),(w,y,sh),(w,y,lo+.08),(w*.72,y,lo)])
 faces=[tuple(reversed(range(8)))]
 for j in range(len(sections)-1):
  for i in range(8):faces.append((j*8+i,j*8+(i+1)%8,(j+1)*8+(i+1)%8,(j+1)*8+i))
 faces.append(tuple(range((len(sections)-1)*8,len(sections)*8)))
 mesh=bpy.data.meshes.new(n);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(n,mesh);bpy.context.collection.objects.link(o);o.data.materials.append(m);return o
def wheel(x,y,z,r,w):
 bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=12,location=(x,y,z),major_radius=r-.075,minor_radius=.075,rotation=(0,math.pi/2,0));o=bpy.context.object;o.name='Rounded rubber tire';o.data.materials.append(rubber)
 for p in o.data.polygons:p.use_smooth=True
 side=1 if x>0 else -1; xx=x+side*w*.32
 cylinder('Brake disc',(xx,y,z),r*.64,.025,steel,(0,math.pi/2,0))
 cylinder('Rim central hub',(xx+side*.035,y,z),r*.19,.08,alloy,(0,math.pi/2,0))
 for a in range(5):
  th=a*math.tau/5;beam('Forged wheel spoke',(xx+side*.045,y+math.sin(th)*r*.15,z+math.cos(th)*r*.15),(xx+side*.035,y+math.sin(th+.15)*r*.73,z+math.cos(th+.15)*r*.73),.026,alloy)
 cylinder('Rim outer lip',(xx+side*.04,y,z),r*.78,.018,alloy,(0,math.pi/2,0))
 # Reopen the centre visually with inset dark disc and spokes above it.
 cylinder('Recessed rim barrel',(xx+side*.052,y,z),r*.66,.019,dark,(0,math.pi/2,0))
 for a in range(5):
  th=a*math.tau/5;beam('Visible spoke',(xx+side*.068,y+math.sin(th)*r*.12,z+math.cos(th)*r*.12),(xx+side*.068,y+math.sin(th+.12)*r*.69,z+math.cos(th+.12)*r*.69),.024,alloy)
 box('Red brake caliper',(xx,y+.13,z+.06),(.045,.08,.19),red,.015)
def finish(kind,notes):
 # Apply bevels and collect by material; shared mesh chunks keep runtime draw calls bounded.
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
 mats=list(bpy.data.materials)
 for m in mats:
  obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.data.materials and o.data.materials[0]==m]
  if not obs:continue
  bpy.ops.object.select_all(action='DESELECT')
  for o in obs:o.select_set(True)
  bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();bpy.context.object.name=kind+' '+m.name
 root=bpy.data.objects.new(kind,None);bpy.context.collection.objects.link(root)
 for o in list(bpy.context.scene.objects):
  if o!=root:o.parent=root
 root['author']='Original procedural Blender design for Ashu';root['front']='+Z glTF';root['metres']=True;root['notes']=notes
 bpy.context.view_layer.update();pts=[o.matrix_world@v.co for o in bpy.context.scene.objects if o.type=='MESH' for v in o.data.vertices];bounds=[[min(p[i] for p in pts),max(p[i] for p in pts)] for i in range(3)]
 path=OUT/(kind+'.glb');bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_animations=False,export_extras=True)
 bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'scripts/blender'/(kind.replace('-','_')+'_Source.blend')),compress=True)
 receipt={'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,'blender_xyz_bounds_metres':bounds,'dimensions_width_length_height':[round(b[1]-b[0],4) for b in bounds],'front':'+Z','floor_y':0,'notes':notes,'mesh_objects':len([o for o in bpy.context.scene.objects if o.type=='MESH'])};return receipt
receipts=[]
for kind in ['supercar','sport-sedan','sport-bike']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 paint=mat('Deep lacquer',(.52,.014,.025) if kind=='supercar' else (.025,.09,.18) if kind=='sport-sedan' else (.95,.16,.006),.68,.22)
 dark=mat('Carbon and black trim',(.015,.02,.025),.5,.32);rubber=mat('Tire rubber',(.012,.013,.016),0,.78);glass=mat('Tinted automotive glazing',(.018,.07,.1),.6,.12);alloy=mat('Brushed forged alloy',(.45,.49,.52),.92,.23);steel=mat('Brake steel',(.2,.23,.25),.85,.4);red=mat('Brake caliper and tail lamp',(.6,.01,.012),.45,.3,.5);white=mat('White LED',(.7,.9,1),.25,.2,3)
 if kind!='sport-bike':
  sedan=kind=='sport-sedan'; body=loft('Sculpted continuous body',[(-2.30,.72,.25,.48,.59),(-2.08,.91,.24,.59,.67),(-1.55,.97,.22,.62,.73),(-.75,.96,.24,.68,.76),(.2,.95,.24,.69,.79),(1.25,.97,.23,.65,.74),(2.0,.88,.27,.65,.71),(2.30,.72,.30,.59,.64)],paint)
  # Physically cut four wheel wells through body.
  for x in [-.95,.95]:
   for y in [-1.46,1.43]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.395,depth=.5,location=(x,y,.355),rotation=(0,math.pi/2,0));cut=bpy.context.object;mod=body.modifiers.new('Wheel arch aperture','BOOLEAN');mod.operation='DIFFERENCE';mod.object=cut;bpy.context.view_layer.objects.active=body;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cut,do_unlink=True)
    wheel(x,y,.36,.36,.21)
  q=body.modifiers.new('Paint panel edge radius','BEVEL');q.width=.025;q.segments=3
  h=1.43 if sedan else 1.27;front=-1.02 if sedan else -1.24;back=1.28 if sedan else 1.15
  cabin=loft('Sloped glazed passenger cabin',[(front,.77,.69,.72,.75),(-.36,.66,.75,h-.12,h),(.66,.67,.77,h-.1,h),(back,.79,.72,.8,.84)],glass)
  box('Roof painted panel',(.0,.16,h+.006),(1.17,.88,.045),paint,.06)
  for side in [-1,1]:
   beam('Front roof pillar',(side*.77,front,.74),(side*.65,-.34,h-.03),.04,paint)
   beam('Rear roof pillar',(side*.67,.67,h-.03),(side*.79,back,.79),.05,paint)
   beam('Door window division',(side*.72,.42,.77),(side*.67,.42,h-.02),.024,dark)
   beam('Window beltline',(side*.81,front,.73),(side*.82,back,.76),.022,alloy)
   box('Flush door handle',(side*.967,.32,.68),(.021,.19,.025),alloy,.009)
   box('Aerodynamic wing mirror',(side*1.055,-.6,.91),(.2,.23,.085),paint,.035)
   beam('Mirror mount',(side*.84,-.6,.83),(side*1.02,-.6,.89),.025,dark)
   box('Carbon side skirt',(side*.96,0,.25),(.08,2.13,.12),dark,.025)
   for y in [-1.85,-1.74,-1.63]:box('Front wing vent',(side*.975,y,.65),(.025,.06,.1),dark,.008)
   box('Front LED blade',(side*.65,-2.225,.58),(.43,.05,.065),white,.02)
   box('Tail LED',(side*.59,2.258,.59),(.54,.035,.06),red,.018)
   box('Front intake',(side*.61,-2.23,.39),(.37,.035,.13),dark,.02)
   cylinder('Exhaust outlet',(side*.63,2.3,.32),.057,.11,alloy,(math.pi/2,0,0),24)
  box('Centre intake',(0,-2.295,.4),(.48,.035,.14),dark,.025)
  for x in [-.16,0,.16]:box('Intake vane',(x,-2.318,.41),(.022,.02,.12),alloy)
  box('Front carbon splitter',(0,-2.19,.255),(1.81,.28,.055),dark,.025);box('Rear diffuser',(0,2.19,.27),(1.7,.28,.09),dark,.02)
  for x in [-.55,-.28,0,.28,.55]:box('Diffuser fin',(x,2.21,.29),(.025,.29,.17),dark,.01)
  if not sedan:
   for side in [-1,1]:box('Wing upright',(side*.65,1.93,.85),(.055,.13,.32),dark,.015)
   box('Rear aero wing',(0,1.95,1.02),(1.88,.27,.07),dark,.025)
  notes='Original unbranded '+('Italian wedge-inspired supercar' if not sedan else 'European performance sport sedan')+'; no official licensed vehicle branding'
 else:
  # Motorcycle wheel axle is across X. Wheel centre .34m, complete length 2.22m.
  wheel(0,-.77,.34,.34,.14);wheel(0,.77,.34,.34,.14)
  # Wheel helper is optimised for side rim; bike also has the opposite rim face.
  for y in [-.77,.77]:
   for side in [-1,1]:
    cylinder('Motorcycle brake disc',(side*.065,y,.34),.18,.014,steel,(0,math.pi/2,0))
    for a in range(6):
     th=a*math.tau/6;beam('Motorcycle exposed forged spoke',(side*.09,y+math.sin(th)*.055,.34+math.cos(th)*.055),(side*.09,y+math.sin(th+.1)*.25,.34+math.cos(th+.1)*.25),.018,alloy)
    cylinder('Motorcycle axle cap',(side*.1,y,.34),.05,.035,alloy,(0,math.pi/2,0))
  for side in [-1,1]:
   for a,b in [((side*.2,.35,.62),(side*.23,-.25,.89)),((side*.23,-.25,.89),(side*.18,-.47,.62)),((side*.18,-.47,.62),(side*.2,.35,.62)),((side*.2,.35,.62),(side*.15,.65,.8)),((side*.15,.65,.8),(side*.23,-.25,.89))]:beam('Orange trellis chassis',a,b,.032,paint)
   beam('Swing arm',(side*.15,.13,.4),(side*.1,.77,.34),.044,dark)
   beam('Front fork',(side*.12,-.77,.34),(side*.15,-.5,1.08),.026,alloy)
   beam('Fork sleeve',(side*.12,-.77,.34),(side*.14,-.62,.77),.036,dark)
  cylinder('Engine block',(0,.0,.52),.24,.38,dark,(0,math.pi/2,0))
  for z in [.43,.48,.53,.58,.63]:box('Engine cooling fin',(0,0,z),(.48,.34,.022),alloy,.012)
  tank=loft('Sculpted orange fuel tank',[(-.5,.16,.79,.98,1.04),(-.28,.28,.76,1.07,1.12),(.06,.27,.73,1.05,1.12),(.3,.17,.76,.91,.94)],paint)
  box('Rider black saddle',(0,.38,.93),(.37,.58,.11),rubber,.05);box('Raised pillion seat',(0,.76,1.04),(.28,.29,.09),rubber,.035)
  cylinder('Fuel cap',(0,-.13,1.125),.063,.012,alloy)
  for side in [-1,1]:beam('Handlebar',(0,-.48,1.15),(side*.36,-.6,1.21),.021,alloy);beam('Handle grip',(side*.27,-.6,1.21),(side*.425,-.62,1.21),.027,rubber);beam('Mirror stem',(side*.32,-.61,1.2),(side*.38,-.59,1.39),.012,dark);box('Mirror',(side*.38,-.59,1.41),(.09,.08,.05),dark,.018)
  box('Angular headlight housing',(0,-.68,1.02),(.29,.13,.3),dark,.035);box('Split LED left',(-.07,-.755,1.04),(.06,.025,.17),white,.013);box('Split LED right',(.07,-.755,1.04),(.06,.025,.17),white,.013)
  box('Rear tail lamp',(0,.925,1.04),(.21,.04,.045),red,.01);beam('Exhaust pipe',(.18,-.13,.4),(.26,.61,.48),.044,steel);cylinder('Exhaust muffler',(.28,.63,.5),.08,.42,alloy,(math.pi/2,0,0))
  box('Instrument screen',(0,-.46,1.23),(.2,.12,.035),glass,.015)
  notes='Original unbranded orange trellis naked sport motorcycle, no official KTM branding'
 receipts.append(finish(kind,notes))
(ROOT/'scripts/blender/vehicles-receipt.json').write_text(json.dumps(receipts,indent=2));print('VEHICLES COMPLETE',json.dumps(receipts),flush=True)
