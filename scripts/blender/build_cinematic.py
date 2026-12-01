"""Reproducible Blender 4.5 asset authoring. Original GLB is never overwritten."""
import bpy,math,json,re,hashlib
from pathlib import Path
from mathutils import Matrix,Vector,Quaternion
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'dist/assets/models';SRC=OUT/'spider-man.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC))
# Pearl-white mask lenses preserve the source mesh silhouette and improve face readability.
for material in bpy.data.materials:
 if 'Material005' in material.name and material.use_nodes:
  bsdf=material.node_tree.nodes.get('Principled BSDF')
  if bsdf:
   for link in list(bsdf.inputs['Base Color'].links):material.node_tree.links.remove(link)
   bsdf.inputs['Base Color'].default_value=(.82,.91,.98,1)
   bsdf.inputs['Roughness'].default_value=.27
   bsdf.inputs['Metallic'].default_value=.15
   bsdf.inputs['Emission Color'].default_value=(.15,.22,.3,1)
   bsdf.inputs['Emission Strength'].default_value=.12
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');arm.animation_data_clear()
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
for pb in arm.pose.bones:pb.matrix_basis.identity();pb.rotation_mode='QUATERNION'
bpy.context.view_layer.update()
axis=bpy.data.objects.new('Character_Axis_And_Scale',None);bpy.context.collection.objects.link(axis)
for o in list(bpy.context.scene.objects):
 if o!=axis and o.parent is None:o.parent=axis
axis.rotation_euler.x=math.pi/2;bpy.context.view_layer.update()
def bounds():
 dg=bpy.context.evaluated_depsgraph_get();pts=[]
 for o in bpy.context.scene.objects:
  if o.type=='MESH':
   obj=o.evaluated_get(dg);mesh=obj.to_mesh();pts.extend(obj.matrix_world@v.co for v in mesh.vertices);obj.to_mesh_clear()
 return Vector(tuple(min(v[i] for v in pts) for i in range(3))),Vector(tuple(max(v[i] for v in pts) for i in range(3)))
lo,hi=bounds();scale=2.4/(hi.z-lo.z);axis.scale=(scale,scale,scale);axis.location=(-.5*(lo.x+hi.x)*scale,-.5*(lo.y+hi.y)*scale,-lo.z*scale);bpy.context.view_layer.update()
bones={re.sub(r'_\d+$','',pb.name.replace('mixamorig:','')):pb for pb in arm.pose.bones}
feet=['LeftToeBase','RightToeBase'];footbase=min((arm.matrix_world@bones[n].head).z for n in feet)
def rot(name,xyz,angle):
 # Rotate in place in the current bone frame. Assigning pose matrices introduced
 # decomposed translation/scale tracks in the original imported FBX hierarchy.
 pb=bones.get(name)
 if not pb:return
 axis_world=Vector((xyz[0],-xyz[2],xyz[1]))
 axis_arm=arm.matrix_world.to_3x3().inverted()@axis_world
 axis_bone=pb.matrix.to_quaternion().inverted()@axis_arm
 axis_bone.normalize()
 pb.rotation_quaternion=(pb.rotation_quaternion@Quaternion(axis_bone,angle)).normalized()
 pb.location=(0,0,0);pb.scale=(1,1,1)
 bpy.context.view_layer.update()
def aim_world(name,direction):
 pb=bones[name];current=arm.matrix_world.to_3x3()@(pb.tail-pb.head)
 if current.length<1e-8 or direction.length<1e-8:return
 q=current.normalized().rotation_difference(direction.normalized());a=q.axis
 rot(name,(a.x,a.z,-a.y),q.angle)
def reach(side,offset,pole):
 a=arm.matrix_world@bones[side+'Arm'].head;b=arm.matrix_world@bones[side+'ForeArm'].head;c=arm.matrix_world@bones[side+'Hand'].head
 l1=(b-a).length;l2=(c-b).length;goal=a+Vector(offset);d=goal-a;distance=max(.08,min(d.length,l1+l2-.015));d.normalize();goal=a+d*distance
 bend=Vector(pole);bend-=d*bend.dot(d);bend.normalize();along=(l1*l1+distance*distance-l2*l2)/(2*distance);height=math.sqrt(max(0,l1*l1-along*along));elbow=a+d*along+bend*height
 aim_world(side+'Arm',elbow-a);b=arm.matrix_world@bones[side+'ForeArm'].head;aim_world(side+'ForeArm',goal-b)
def set_pose(kind,t):
 for pb in arm.pose.bones:pb.matrix_basis.identity()
 bpy.context.view_layer.update();v={'laZ':-.52,'raZ':.52,'laX':-.06,'raX':-.06,'le':-.18,'re':-.18,'lh':0,'rh':0,'lk':0,'rk':0,'sp':0,'curl':.12}
 if kind=='perch':v.update(laZ=-.62,raZ=.66,laX=-.45,raX=-.55,le=-.55,re=-.68,lh=-1.9,rh=-1.75,lk=2.55,rk=2.45,sp=.65+.012*math.sin(t*2*math.pi))
 elif kind in ['run','walk']:
  w=math.sin(t*math.pi*2)*(.64 if kind=='run' else .36);v.update(lh=w,rh=-w,lk=max(0,-w)*1.7+.08,rk=max(0,w)*1.7+.08,laX=-w*.75,raX=w*.75,le=-.65 if kind=='run' else -.25,re=-.65 if kind=='run' else -.25,sp=.12 if kind=='run' else .035)
 elif kind=='climb':
  phase=math.sin(t*math.tau);v.update(laZ=1.55,raZ=-1.55,laX=-.45-phase*.25,raX=-.45+phase*.25,le=-.7+phase*.25,re=-.7-phase*.25,lh=-.72-phase*.3,rh=-.72+phase*.3,lk=1.5+phase*.35,rk=1.5-phase*.35,sp=.12,curl=.05)
 elif kind=='mantle':
  a=t*t*(3-2*t);v.update(laZ=1.45*(1-a)-.52*a,raZ=-1.45*(1-a)+.52*a,laX=-.4*(1-a),raX=-.4*(1-a),le=-.9*(1-a),re=-.9*(1-a),lh=-1.4*math.sin(t*math.pi),rh=-.5*math.sin(t*math.pi),lk=2.1*math.sin(t*math.pi),rk=1.1*math.sin(t*math.pi),sp=.4*math.sin(t*math.pi))
 elif kind=='dodge':
  a=math.sin(t*math.pi);v.update(lh=-a*.8,rh=-a*.6,lk=a*1.4,rk=a*1.2,laX=-a*.4,raX=-a*.4,le=-a*.8,re=-a*.8,sp=a*.4)
 elif kind=='sit':v.update(lh=-1.7,rh=-1.7,lk=1.9,rk=1.9,laX=-.6,raX=-.6,le=-.7,re=-.7,sp=.12+.01*math.sin(t*math.tau))
 elif kind=='webshot':
  a=math.sin(t*math.pi)**2;v.update(laZ=-.52+.1*a,raZ=.52,laX=-1.4*a,raX=-.3*a,le=-.1-a*.06,re=-.45,lh=-a*.1,rh=a*.1,lk=a*.2,rk=a*.1,sp=a*.06,curl=a)

 elif kind=='swing':
  a=math.sin(t*math.tau);v.update(laZ=2.18,raZ=.12,laX=-.38,raX=-.95,le=-.2,re=-.85,lh=-.55+a*.16,rh=.2-a*.12,lk=.75+a*.15,rk=.35-a*.1,sp=.1,curl=.8)
 elif kind in ['jump','entry']:

  a=math.sin(math.pi*t);v.update(laZ=-.52+2.75*a,raZ=.52-.3*a,laX=-.65*a,raX=-1.15*a,le=-.14,re=-.18-a*.9,lh=-a*.75,rh=a*.2,lk=a*1.05,rk=a*.4,sp=a*.12,curl=a)
  if kind=='jump':v.update(raZ=.52-1.7*a,rh=-a*.5,rk=a*.85)
  if kind=='entry' and t<.12:return set_pose('perch',t/.12)
  if kind=='entry' and t>.82:return set_pose('landing',(t-.82)/.18)
 elif kind=='landing':
  a=math.sin(math.pi*t);v.update(lh=-a*.85,rh=-a*.85,lk=a*1.7,rk=a*1.7,sp=a*.25,laX=-a*.35,raX=-a*.35)
 elif kind in ['punch','kick']:
  a=math.sin(t*math.pi)**2;v.update(lh=-.2,rh=.12,lk=.25,rk=.15,laZ=-.9,raZ=.9,laX=-1.0,raX=-.9-abs(a)*.7,le=-1.5,re=-1.0+abs(a)*.95,sp=.1,curl=1)
  if kind=='kick':v.update(rh=-abs(a)*1.55,rk=(1-abs(a))*.6)
 else:v['sp']=.008*math.sin(t*2*math.pi)
 rot('Spine1',(1,0,0),v['sp']);rot('LeftArm',(0,0,1),v['laZ']);rot('RightArm',(0,0,1),v['raZ']);rot('LeftArm',(1,0,0),v['laX']);rot('RightArm',(1,0,0),v['raX']);rot('LeftForeArm',(1,0,0),v['le']);rot('RightForeArm',(1,0,0),v['re']);rot('LeftUpLeg',(1,0,0),v['lh']);rot('RightUpLeg',(1,0,0),v['rh']);rot('LeftLeg',(1,0,0),v['lk']);rot('RightLeg',(1,0,0),v['rk']);
 if kind=='punch':
  a=math.sin(t*math.pi)**2;reach('Right',(.04,-.42-.55*a,-.12+.1*a),(.8,.1,-.3))
 if kind=='webshot':
  a=math.sin(t*math.pi)**2
  if a>.01:reach('Left',(-.06,-.35-.6*a,-.2+.1*a),(-.8,.1,-.3))
 if kind=='climb':
  phase=math.sin(t*math.tau)
  reach('Left',(-.08,-.32,.48+phase*.13),(-1,0,.1));reach('Right',(.08,-.32,.48-phase*.13),(1,0,.1))
 if kind=='mantle':
  a=math.sin(t*math.pi)
  if a>.05:
   reach('Left',(-.05,-.38,-.32*a),(-1,0,0));reach('Right',(.05,-.38,-.32*a),(1,0,0))
 if kind=='perch':rot('LeftUpLeg',(0,1,0),.55);rot('RightUpLeg',(0,1,0),-.55);rot('Head',(1,0,0),-.5)
 for side in (['Left','Right'] if kind in ['punch','kick'] else ['Left']):
  for f in (['Index','Middle','Ring','Pinky'] if kind in ['punch','kick'] else ['Middle','Ring']):
   for i in range(1,4):
    pb=bones.get(side+'Hand'+f+str(i))
    if pb:pb.rotation_quaternion.rotate(Quaternion((1,0,0),v['curl']*(1.1 if kind in ['punch','kick'] else .65)))
 bpy.context.view_layer.update()
 if kind in ['perch','landing','idle','run','walk','punch','kick','sit','webshot','dodge']:
  current=min((arm.matrix_world@bones[n].head).z for n in feet);pb=bones['Hips'];m=pb.matrix.copy();delta=arm.matrix_world.inverted().to_3x3()@Vector((0,0,footbase-current));m.translation+=delta;pb.matrix=m;bpy.context.view_layer.update()
clips={'perch':48,'entry':110,'idle':72,'run':24,'jump':24,'swing':72,'landing':14,'punch':22,'kick':26,'walk':32,'climb':36,'mantle':20,'dodge':16,'sit':72,'webshot':20}
arm.animation_data_create();scene=bpy.context.scene;scene.render.fps=24
for name,frames in clips.items():
 action=bpy.data.actions.new(name);action.use_fake_user=True;arm.animation_data.action=action
 for f in range(frames+1):
  scene.frame_set(f);set_pose(name,f/frames)
  for pb in arm.pose.bones:pb.keyframe_insert('rotation_quaternion',frame=f,group=pb.name);pb.keyframe_insert('location',frame=f,group=pb.name)
 print('BAKED',name,frames+1,flush=True)
arm.animation_data.action=None
for pb in arm.pose.bones:pb.matrix_basis.identity()
scene.frame_set(0);bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'spider-man-cinematic.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_anim_single_armature=True,export_anim_slide_to_zero=True,export_bake_animation=True,export_merge_animation='ACTION',export_image_format='AUTO',export_image_quality=92)
# Preserve source attribution inside the derivative GLB.
import struct
p=OUT/'spider-man-cinematic.glb';blob=p.read_bytes();jn=struct.unpack_from('<I',blob,12)[0];doc=json.loads(blob[20:20+jn]);binary=blob[28+jn:];
# Strip exporter decomposition jitter: non-root joint offsets remain their bind-pose values.
for animation in doc['animations']:
 animation['channels']=[c for c in animation['channels'] if c['target']['path']=='rotation' or c['target']['path']=='translation' and 'Hips' in doc['nodes'][c['target']['node']].get('name','')]
doc['asset']['extras']={'author':'Shitlock_Homeless (original model); Ashu portfolio animation implementation','license':'CC-BY-4.0','source':'https://sketchfab.com/3d-models/the-amazing-spider-man-2-rigged-model-fd9385343d14477a979d0269b3015e1e','modifications':'Blender rotation-only anatomical animation bake; fifteen clips; joint translations fixed; coordinate normalization; optimized textures'};js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4);p.write_bytes(struct.pack('<III',0x46546c67,2,12+8+len(js)+8+len(binary))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(binary),0x004e4942)+binary)
# Hero source only: retain the separately authored water tower unchanged.
arm.animation_data.action=bpy.data.actions.get('perch');scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'scripts/blender/Ashu_Cinematic_Source.blend'),compress=True)
receipt={'blender_version':bpy.app.version_string,'source_sha256':hashlib.sha256(SRC.read_bytes()).hexdigest(),'clips':{k:v/24 for k,v in clips.items()},'character_bytes':(OUT/'spider-man-cinematic.glb').stat().st_size,'tower_bytes':(OUT/'water-tower.glb').stat().st_size,'license':'CC BY 4.0, original character by Shitlock_Homeless','changes':'Fifteen clips; rotation-only local non-root joints, hips-only support-foot correction; smooth gait, stable tether hand, alternating climbing, rotation-only two-bone arm reach, roof mantle, dodge, webshot, sit; preserved source anatomy and separate tower.'}
(ROOT/'scripts/blender/build-receipt.json').write_text(json.dumps(receipt,indent=2));print('DONE',json.dumps(receipt),flush=True)
