"""Original procedural campaign cast. Blender 4.5; no extracted game assets.
Coordinates: Blender Z up / face -Y, exported glTF Y up / face +Z.
Rigid articulated groups deliberately overlap at joints; runtime rotates named pivots.
"""
import bpy, math, json, hashlib, random
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]; OUT=ROOT/'dist/assets/models'; OUT.mkdir(parents=True,exist_ok=True)
random.seed(41)
PIVOTS={}; mats={}; root=None

def mat(name,color,metal=0,rough=.48,emission=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emission:p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=emission
 return m

def parent(o,par):
 bpy.context.view_layer.update();w=o.matrix_world.copy();o.parent=par;o.matrix_world=w
 return o

def pivot(name,loc,par=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.location=loc;bpy.context.view_layer.update()
 if par:parent(o,par)
 PIVOTS[name]=o;return o

def finish(o,name,material,par=None):
 o.name=name;o.data.materials.append(material)
 for p in o.data.polygons:p.use_smooth=True
 if par:parent(o,par)
 return o

def ell(name,loc,scale,material,par=None,rot=None,segments=24,rings=16):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc);o=bpy.context.object;o.scale=scale
 if rot:o.rotation_euler=rot
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,name,material,par)

def beam(name,a,b,r1,r2,material,par=None,verts=20):
 a=Vector(a);b=Vector(b);d=b-a;bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r2,depth=d.length,location=(a+b)/2);o=bpy.context.object;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();return finish(o,name,material,par)

def curve(name,pts,radius,material,par=None):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=10;c.bevel_depth=radius;c.bevel_resolution=3;s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
 for p,co in zip(s.bezier_points,pts):p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(material)
 if par:parent(o,par)
 return o

def muscle(name,a,b,rs,material,par):
 # Contiguous smoothly tapered anatomical section, ring axis follows limb.
 a=Vector(a);b=Vector(b);axis=(b-a).normalized();side=axis.cross(Vector((0,1,0))).normalized();depth=axis.cross(side).normalized();verts=[];faces=[];N=20
 for j,(t,r,ry) in enumerate(rs):
  for i in range(N):
   th=i*math.tau/N;verts.append(a+(b-a)*t+side*math.cos(th)*r+depth*math.sin(th)*ry)
 for j in range(len(rs)-1):
  for i in range(N):faces.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
 faces.extend([tuple(range(N-1,-1,-1)),tuple((len(rs)-1)*N+i for i in range(N))]);me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);finish(o,name,material,par);sub=o.modifiers.new('Anatomical smooth subdivision','SUBSURF');sub.levels=1;sub.render_levels=1
 return o

def loft(name,sections,material,par,sculpt=None,n=40):
 # Explicit cross-sections make a continuous silhouette. Sections are
 # (height, half-width, front-depth, back-depth); front is Blender -Y.
 verts=[];faces=[]
 for z,rx,front,back in sections:
  for i in range(n):
   a=i*math.tau/n;x=math.sin(a)*rx;c=math.cos(a);y=-c*(front if c>=0 else back)
   if sculpt and c>0:y+=sculpt(x,z,c)
   verts.append((x,y,z))
 for j in range(len(sections)-1):
  for i in range(n):faces.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
 faces.extend([tuple(range(n-1,-1,-1)),tuple((len(sections)-1)*n+i for i in range(n))]);me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);finish(o,name,material,par)
 su=o.modifiers.new('Sculpt surface continuity','SUBSURF');su.levels=2;su.render_levels=2
 return o

def patch(name,points,material,par,thickness=.012,bevel=.006):
 me=bpy.data.meshes.new(name);me.from_pydata(points,[],[tuple(range(len(points)))]);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);finish(o,name,material,par)
 so=o.modifiers.new('Surface depth','SOLIDIFY');so.thickness=thickness
 if bevel:
  be=o.modifiers.new('Machined or organic edge radius','BEVEL');be.width=bevel;be.segments=2
 return o

def armor_panel(name,center,width,height,depth,material,par,chamfer=.025):
 x,y,z=center;w=width/2;h=height/2;c=chamfer
 points=[(x-w+c,y,z-h),(x+w-c,y,z-h),(x+w,y,z-h+c),(x+w,y,z+h-c),(x+w-c,y,z+h),(x-w+c,y,z+h),(x-w,y,z+h-c),(x-w,y,z-h+c)]
 return patch(name,points,material,par,depth,.008)

def teeth(center,width,count,material,par,lower=False):
 x,y,z=center
 for i in range(count):
  u=(i/(count-1)-.5);h=.075+(1-abs(u)*2)*.04;xx=x+u*width;yy=y-.025*(1-(u*2)**2)
  beam(('Lower' if lower else 'Upper')+' fang '+str(i),(xx,yy,z),(xx,yy-.007,z+(h if lower else -h)),.025,0,material,par,10)

def eyes(z,width,depth,white,par,kind='venom'):
 for side in [-1,1]:
  if kind=='venom':
   # Organic angular eye patches follow cheekbone and pointed outer brow.
   pts=[(.028,-depth-.025,z-.025),(.072,-depth-.024,z-.088),(.157,-depth-.006,z-.062),(.252,-depth+.037,z+.055),(.261,-depth+.054,z+.150),(.171,-depth+.005,z+.105),(.084,-depth-.022,z+.037)]
   patch(('Left' if side<0 else 'Right')+' angular symbiote lens',[(side*x,y,zz) for x,y,zz in pts],white,par,.014,.009)
  else:ell('Reptile eyelid',(side*width,-depth,z),(.13,.027,.045),white,par)

def hands(s,at,material,par,claw=None,human=False):
 x,y,z=at;ell('Articulated palm',(x,y,z),(.105,.07,.14),material,par)
 for i in range(4):
  xx=x+(i-1.5)*.047;endz=z-.2-((1-abs(i-1.5)/2)*.04);a=(xx,y-.005,z-.06);b=(xx+s*.015,y-.04,endz)
  beam('Finger phalanx '+str(i),a,b,.027,.018,material,par,12);ell('Finger knuckle '+str(i),a,(.03,.03,.035),material,par,segments=12,rings=8)
  if claw:beam('Curved talon '+str(i),b,(b[0]+s*.025,b[1]-.06,b[2]-.07),.023,0,claw,par,12)
 beam('Opposed thumb',(x-s*.07,y,z+.015),(x-s*.17,y-.07,z-.08),.04,.025,material,par,12)

def body(kind,height,broad,skin):
 # Sculpted continuous surfaces, with regional articulation only at joints.
 H=height/2.65;W=broad;hips=pivot('Hips',(0,0,1.14*H),root);chest=pivot('Chest',(0,0,1.65*H),hips)
 loft('Contoured pelvis',[(.97*H,.18*W,.14,.16),(1.06*H,.29*W,.21,.23),(1.18*H,.32*W,.22,.24),(1.31*H,.26*W,.19,.20)],skin,hips)
 def anatomy(x,z,c):
  chest_form=-.065*math.exp(-((abs(x)-.21*W)/(.17*W))**2-((z-1.96*H)/(.14*H))**2)
  sternum=.020*math.exp(-(x/.04)**2-((z-1.91*H)/(.22*H))**2)
  abs_form=0
  for az in [1.42,1.56,1.70]:abs_form-=.016*math.exp(-((abs(x)-.085)/.065)**2-((z-az*H)/(.055*H))**2)
  return (chest_form+sternum+abs_form)*c**2
 sections=[(1.23*H,.255*W,.19,.20),(1.38*H,.27*W,.21,.20),(1.58*H,.31*W,.225,.23),(1.79*H,.405*W,.25,.25),(1.96*H,.48*W,.25,.255),(2.07*H,.44*W,.20,.22),(2.14*H,.29*W,.155,.17),(2.20*H,.15,.14,.14),(2.28*H,.14,.13,.14)]
 loft('Sculpted thorax and neck',sections,skin,chest,anatomy)
 head=pivot('Head',(0,0,2.22*H),chest)
 loft('Sculpted cranium and mandible',[(2.16*H,.115*W,.13,.10),(2.23*H,.175*W,.17,.16),(2.33*H,.215*W,.19,.19),(2.46*H,.22*W,.19,.20),(2.57*H,.16*W,.145,.15),(2.64*H,.055*W,.055,.06)],skin,head)
 for side,s in [('Left',-1),('Right',1)]:
  sh=(s*.50*W,0,2.02*H);el=(s*.67*W,-.035,1.65*H);wr=(s*.73*W,-.12,1.29*H)
  ap=pivot(side+'Arm',sh,chest);fp=pivot(side+'ForeArm',el,ap);hp=pivot(side+'Hand',wr,fp)
  ell(side+' anatomical deltoid',sh,(.19*W,.205,.20*H),skin,ap)
  muscle(side+' biceps and triceps',sh,el,[(0,.155*W,.155),(.17,.18*W,.18),(.43,.175*W,.195),(.72,.125*W,.14),(1,.10*W,.10)],skin,ap)
  ell(side+' enclosed elbow',el,(.105*W,.10,.10),skin,fp)
  muscle(side+' flexor forearm',el,wr,[(0,.10*W,.10),(.23,.135*W,.14),(.46,.122*W,.12),(.75,.092*W,.085),(1,.068*W,.07)],skin,fp)
  hands(s,(wr[0],wr[1]-.01,wr[2]-.085*H),skin,hp,mats.get('claw') if kind in ['venom','lizard'] else None)
  hip=(s*.18*W,0,1.14*H);knee=(s*.24*W,-.065,.64*H);ank=(s*.26*W,0,.18*H);up=pivot(side+'UpLeg',hip,hips);lp=pivot(side+'Leg',knee,up)
  muscle(side+' anatomical thigh',hip,knee,[(0,.17*W,.18),(.22,.195*W,.21),(.48,.185*W,.20),(.78,.135*W,.14),(1,.10*W,.105)],skin,up)
  ell(side+' patella',(knee[0],knee[1]-.025,knee[2]),(.105*W,.105,.10),skin,lp)
  muscle(side+' calf and shin',knee,ank,[(0,.102*W,.11),(.25,.135*W,.15),(.47,.125*W,.14),(.72,.095*W,.10),(1,.075*W,.075)],skin,lp)
  ell(side+' anatomical foot',(ank[0],-.12,.095*H),(.12*W,.25,.095*H),skin,lp)
 return H,hips,chest,head

def chest_spider(chest,z,white,scale=1):
 ell('White symbiote spider body',(0,-.292,z),(.045*scale,.018,.20*scale),white,chest,segments=16,rings=12)
 for s in [-1,1]:
  for i in range(4):
   y=-.29;curve('Symbiote chest marking '+str(s)+' '+str(i),[(s*.03,y,z+.10-i*.055),(s*.20*scale,y-.01,z+.15-i*.09),(s*.41*scale,y+.07,z+.25-i*.17)],.021*scale,white,chest)

def venom():
 skin=mats['black'];H,hips,chest,head=body('venom',2.95,1.35,skin);z=2.4*H
 # Brow and cheek ridges frame a deep mouth with independent teeth and tongue.
 eyes(z+.015,.13,.225,mats['ivory'],head)
 patch('Wide carved symbiote grin',[(-.245,-.195,z-.10),(-.19,-.255,z-.18),(-.08,-.282,z-.275),(.08,-.282,z-.275),(.19,-.255,z-.18),(.245,-.195,z-.10),(.105,-.261,z-.16),(-.105,-.261,z-.16)],mats['mouth'],head,.022,.01)
 teeth((0,-.285,z-.145),.38,13,mats['ivory'],head);teeth((0,-.287,z-.275),.35,12,mats['ivory'],head,True)
 curve('Exposed tongue',[(0,-.28,z-.23),(.09,-.39,z-.22),(.22,-.48,z-.25),(.27,-.43,z-.32)],.045,mats['tongue'],head)
 chest_spider(chest,1.93*H,mats['ivory'],1.15)
 for s in [-1,1]:
  for j in range(3):curve('Shoulder symbiote tendon',[(s*.35,-.12,2.03*H),(s*.62,-.21,2.09*H-j*.04),(s*.77,-.13,1.90*H)],.022,mats['wetblack'],PIVOTS[('Left' if s<0 else 'Right')+'Arm'])
  for j in range(2):curve('Living back tendril',[(s*.34,.10,1.9*H),(s*(.65+j*.12),.22,2.05*H),(s*(.75+j*.09),.35,2.25*H-j*.16)],.035-j*.006,skin,chest)

def lizard():
 skin=mats['green'];H,hips,chest,head=body('lizard',3.05,1.2,skin);z=2.40*H
 loft('Tapered reptile muzzle',[(z-.20,.17,.40,.10),(z-.15,.225,.48,.12),(z-.075,.23,.43,.14),(z+.005,.175,.30,.14),(z+.06,.14,.20,.13)],skin,head)
 ell('Lower reptile jaw',(0,-.25,z-.215),(.23,.27,.075),mats['greenlight'],head)
 ell('Mouth interior',(0,-.37,z-.155),(.23,.17,.04),mats['mouth'],head)
 teeth((0,-.485,z-.125),.38,10,mats['ivory'],head);teeth((0,-.472,z-.20),.38,10,mats['ivory'],head,True)
 for s in [-1,1]:
  ell('Reptile orbital brow',(s*.18,-.10,z+.08),(.11,.18,.10),skin,head)
  ell('Amber eye',(s*.22,-.245,z+.07),(.06,.045,.05),mats['amber'],head)
  ell('Vertical pupil',(s*.224,-.282,z+.07),(.012,.012,.044),mats['black'],head,segments=12,rings=8)
  ell('Nostril',(s*.13,-.49,z-.045),(.029,.015,.019),mats['black'],head,segments=12,rings=8)
 # Belly plates and irregular scale detail.
 for i in range(7):ell('Ventral belly scute '+str(i),(0,-.24,1.35*H+i*.10),(.24+(i/7)*.07,.055,.058),mats['greenlight'],chest,segments=20,rings=10)
 for i in range(170):
  a=random.uniform(-2.8,2.8);zz=random.uniform(1.33*H,2.11*H);xx=math.sin(a)*.39*1.2;yy=math.cos(a)*.23
  if yy<-.12 and abs(xx)<.28:continue
  ell('Dermal scale '+str(i),(xx,yy,zz),(.032,.018,.026),mats['scale' + str(i%3)],chest,segments=10,rings=6)
 for i in range(10):beam('Dorsal spine '+str(i),(0,.23,1.3*H+i*.11),(0,.37,1.3*H+i*.11+.10),.065,0,mats['scaledark'],chest,12)
 # Articulated tail has overlapping tapered sections.
 tail=pivot('Tail',(0,.16,1.13*H),hips);prev=tail
 points=[(0,.16,1.13*H),(.08,.65,.85),(.16,1.18,.58),(.27,1.66,.39),(.40,2.04,.43),(.54,2.30,.60)]
 for i in range(len(points)-1):
  if i>0:prev=pivot('Tail_'+str(i),points[i],prev)
  beam('Muscular tail segment '+str(i),points[i],points[i+1],.22*(1-i/5)+.015,.22*(1-(i+1)/5)+.015,skin,prev,24)
  ell('Tail seam '+str(i),points[i],(.22*(1-i/5)+.015,)*3,skin,prev,segments=20,rings=12)
 # Torn scientist coat shoulder remnants, deliberately original clothing.
 for s in [-1,1]:
  ell('Torn labcoat shoulder',(s*.38,.03,2.06*H),(.24,.245,.17),mats['coat'],chest)
  for j in range(3):beam('Ripped coat strip',(s*(.32+j*.065),.18,1.95*H),(s*(.34+j*.07),.19,1.55*H-j*.07),.065,.008,mats['coat'],chest,12)

def electro():
 skin=mats['navy'];H,hips,chest,head=body('electro',2.65,1.02,skin)
 ell('Electro human face',(0,-.045,2.40*H),(.195,.19,.255),mats['electroskin'],head)
 for s in [-1,1]:
  ell('Glowing electric eye',(s*.078,-.223,2.43),(.045,.018,.025),mats['electric'],head,segments=16,rings=10)
  ell('Eyebrow ridge',(s*.08,-.21,2.47),(.07,.025,.022),mats['electroskin'],head)
 ell('Nose bridge',(0,-.232,2.37),(.035,.044,.07),mats['electroskin'],head)
 curve('Mouth', [(-.065,-.216,2.285),(0,-.236,2.28),(.065,-.216,2.285)],.008,mats['black'],head)
 # Gold conductive armor plates and luminous routing.
 for s in [-1,1]:
  ell('Conductor pectoral plate',(s*.23,-.25,1.97),(.22,.065,.16),mats['gold'],chest,rot=(0,s*.1,0))
  side='Left' if s<0 else 'Right'
  for z in [1.43,1.53]:ell('Forearm induction ring',(s*.73,-.11,z),(.15,.10,.032),mats['gold'],PIVOTS[side+'ForeArm'])
  curve('Chest circuit',[(s*.37,-.255,2.08),(s*.19,-.298,1.95),(s*.24,-.27,1.78),(s*.09,-.255,1.65)],.016,mats['electric'],chest)
  curve('Low-profile conductive forearm seam '+side,[(s*.69,-.174,1.67),(s*.73,-.225,1.5),(s*.73,-.185,1.33)],.009,mats['electric'],PIVOTS[side+'ForeArm'])
 ell('Conductor core',(0,-.28,1.91),(.065,.025,.09),mats['electric'],chest)
 # Traces hug the scalp instead of a disconnected spaghetti-like halo.
 for side in [-1,1]:
  curve('Scalp charge channel '+str(side),[(side*.05,-.16,2.60),(side*.115,-.172,2.55),(side*.16,-.115,2.49),(side*.18,-.08,2.41)],.006,mats['electric'],head)
  curve('Facial charge channel '+str(side),[(side*.14,-.15,2.45),(side*.11,-.198,2.39),(side*.13,-.165,2.32)],.0045,mats['electric'],head)

def cape_mesh(par,material,name='Cape'):
 # Wide hanging cloth with pleats and a scalloped hem, no physics needed at runtime.
 vs=[];fs=[];cols=18;rows=18
 for j in range(rows):
  t=j/(rows-1);w=.42+.30*t
  for i in range(cols):
   u=i/(cols-1)*2-1;vs.append((u*w,.20+.22*t+math.cos(u*math.pi*4)*.045*t,2.12-1.91*t+.055*math.cos(u*math.pi*3)*t**5))
 for j in range(rows-1):
  for i in range(cols-1):a=j*cols+i;fs.append((a,a+1,a+cols+1,a+cols))
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(name+' cloth',me);bpy.context.collection.objects.link(o);finish(o,name+' cloth',material,par);sol=o.modifiers.new('Heavy cloth thickness','SOLIDIFY');sol.thickness=.025;sub=o.modifiers.new('Cloth smoothing','SUBSURF');sub.levels=1;sub.render_levels=1

def doom():
 H,hips,chest,head=body('doom',2.7,1.1,mats['armor'])
 for s in [-1,1]:
  side='Left' if s<0 else 'Right'
  ell('Engraved shoulder pauldron',(s*.56,.0,2.02*H),(.27,.27,.22),mats['silver'],PIVOTS[side+'Arm'])
  for j in range(3):ell('Forearm armor lame',(s*.73,-.13,1.37+j*.09),(.13,.13,.064),mats['silver'],PIVOTS[side+'ForeArm'])
  for j in range(3):ell('Greave armor lame',(s*.30,-.10,.29+j*.13),(.14,.14,.09),mats['silver'],PIVOTS[side+'Leg'])
  ell('Armored boot',(s*.32,-.16,.12),(.17,.29,.13),mats['silver'],PIVOTS[side+'Leg'])
 # Green tabard hides upper armor, gold clasp and belt.
 armor_panel('Fitted emerald chest cuirass',(0,-.265,1.81),.68,.54,.045,mats['doomgreen'],chest,.045)
 for row in range(4):
  for col in range(5):
   armor_panel('Embossed tabard panel '+str(row)+' '+str(col),((col-2)*.118,-.296,1.63+row*.12),.097,.098,.006,mats['doombraid'],chest,.008)
 for side in [-1,1]:
  patch('Split armored skirt '+str(side),[(side*.02,-.21,1.30),(side*.34,-.19,1.30),(side*.38,-.12,.88),(side*.075,-.20,.83)],mats['doomgreen'],hips,.018,.012)
 ell('Heavy belt',(0,-.01,1.30),(.37,.25,.067),mats['leather'],hips)
 ell('Belt clasp',(0,-.265,1.30),(.075,.018,.07),mats['gold'],hips,segments=16,rings=12)
 for s in [-1,1]:ell('Cape chain clasp',(s*.29,-.20,2.06),(.06,.035,.06),mats['gold'],chest)
 curve('Gold cape chain',[(-.29,-.23,2.05),(0,-.29,1.99),(.29,-.23,2.05)],.012,mats['gold'],chest)
 # Hood is a shell with a genuinely open front rather than covering helmet.
 vs=[];fs=[];n=24
 for j,(zz,rx,ry,cy) in enumerate([(2.11,.32,.27,.03),(2.39,.33,.29,.02),(2.67,.25,.22,.01),(2.76,.08,.08,0)]):
  for i in range(n):a=-.2+(math.pi+.4)*i/(n-1);vs.append((math.cos(a)*rx,math.sin(a)*ry+cy,zz))
 for j in range(3):
  for i in range(n-1):a=j*n+i;fs.append((a,a+1,a+n+1,a+n))
 me=bpy.data.meshes.new('Hood cloth');me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('Deep green hood',me);bpy.context.collection.objects.link(o);finish(o,'Deep green hood',mats['doomgreen'],head);so=o.modifiers.new('Hood thickness','SOLIDIFY');so.thickness=.03
 # Angular machined mask has proper cheek planes, nose and recessed eye sockets.
 patch('Mask upper brow',[(-.19,-.174,2.58),(-.12,-.245,2.63),(0,-.273,2.64),(.12,-.245,2.63),(.19,-.174,2.58),(.15,-.25,2.48),(-.15,-.25,2.48)],mats['silver'],head,.025,.012)
 for side in [-1,1]:
  patch('Mask cheek plane '+str(side),[(side*.04,-.28,2.47),(side*.15,-.25,2.48),(side*.19,-.18,2.49),(side*.17,-.20,2.29),(side*.11,-.27,2.24),(side*.04,-.29,2.30)],mats['silver'],head,.022,.008)
  patch('Recessed eye aperture '+str(side),[(side*.035,-.284,2.49),(side*.15,-.255,2.51),(side*.14,-.264,2.46),(side*.045,-.29,2.45)],mats['black'],head,.009,.003)
  for z in [2.32,2.42,2.55]:ell('Helmet rivet',(side*.165,-.225,z),(.009,.008,.009),mats['silver'],head,segments=10,rings=6)
 patch('Triangular mask nose',[(-.036,-.28,2.52),(0,-.34,2.39),(.036,-.28,2.52),(.04,-.30,2.36),(-.04,-.30,2.36)],mats['silver'],head,.025,.006)
 armor_panel('Mask jaw plate',(0,-.273,2.27),.23,.12,.025,mats['silver'],head,.018)
 for i in range(7):armor_panel('Mask ventilation slot '+str(i),((i-3)*.023,-.302,2.30),.008,.055,.005,mats['black'],head,.002)
 for side in [-1,1]:
  side_name='Left' if side<0 else 'Right'
  armor_panel('Brushed forearm shield '+side_name,(side*.73,-.25,1.51),.20,.34,.035,mats['silver'],PIVOTS[side_name+'ForeArm'],.025)
  armor_panel('Shin armor shield '+side_name,(side*.29,-.24,.43),.18,.42,.03,mats['silver'],PIVOTS[side_name+'Leg'],.025)
 cp=pivot('Cape',(0,.17,2.12),chest);cape_mesh(cp,mats['doomgreen'])

def civilian():
 # Original tailored female civilian with human proportions; no muscular base mesh.
 hips=pivot('Hips',(0,0,1.12),root);chest=pivot('Chest',(0,0,1.60),hips);head=pivot('Head',(0,0,1.98),chest)
 ell('Tailored wool coat',(0,0,1.57),(.30,.22,.43),mats['tan'],chest)
 ell('Coat lower skirt',(0,.015,1.12),(.31,.235,.35),mats['tan'],hips)
 ell('Wool waist',(0,0,1.38),(.275,.21,.17),mats['tan'],chest)
 ell('Civilian neck',(0,0,1.98),(.075,.075,.13),mats['skin'],chest)
 for side,s in [('Left',-1),('Right',1)]:
  shoulder=(s*.285,0,1.84);elbow=(s*.365,-.015,1.50);wrist=(s*.385,-.08,1.23)
  ap=pivot(side+'Arm',shoulder,chest);fp=pivot(side+'ForeArm',elbow,ap);hp=pivot(side+'Hand',wrist,fp)
  muscle('Tailored coat upper sleeve',shoulder,elbow,[(0,.105,.115),(.25,.11,.12),(.7,.085,.09),(1,.075,.08)],mats['tan'],ap)
  muscle('Tailored coat lower sleeve',elbow,wrist,[(0,.08,.085),(.35,.082,.085),(1,.063,.065)],mats['tan'],fp)
  ell('Coat shoulder seam',shoulder,(.11,.12,.12),mats['tan'],ap)
  hands(s,(wrist[0],wrist[1]-.01,wrist[2]-.06),mats['skin'],hp,human=True)
  hp.scale=(.72,.72,.72)
  hip=(s*.14,0,1.11);knee=(s*.15,-.025,.59);ankle=(s*.15,0,.16);up=pivot(side+'UpLeg',hip,hips);lo=pivot(side+'Leg',knee,up)
  muscle('Tailored trousers upper leg',hip,knee,[(0,.12,.13),(.3,.125,.13),(.8,.095,.10),(1,.085,.09)],mats['clothdark'],up)
  muscle('Tailored trousers lower leg',knee,ankle,[(0,.085,.09),(.3,.095,.10),(.8,.073,.075),(1,.067,.07)],mats['clothdark'],lo)
  ell('Ankle leather boot',(s*.15,-.07,.10),(.09,.19,.10),mats['leather'],lo)
  ell('Tailored lapel',(s*.10,-.216,1.81),(.065,.022,.19),mats['tanlight'],chest,rot=(0,s*.25,0))
  for z in [1.59,1.44,1.29]:ell('Small coat button',(s*.034,-.225,z),(.012,.009,.012),mats['leather'],chest,segments=12,rings=8)
 z=2.16;ell('Original civilian face',(0,-.015,z),(.165,.15,.205),mats['skin'],head)
 for side in [-1,1]:
  ell('Sculpted ear',(side*.16,0,z-.015),(.025,.035,.053),mats['skin'],head)
  ell('Eye white',(side*.062,-.153,z+.025),(.032,.014,.017),mats['ivory'],head,segments=16,rings=10)
  ell('Grey green iris',(side*.062,-.166,z+.025),(.012,.006,.014),mats['iris'],head,segments=16,rings=10)
  ell('Eye pupil',(side*.062,-.171,z+.025),(.005,.004,.008),mats['black'],head,segments=12,rings=8)
  curve('Sculpted eyebrow',[(side*.027,-.151,z+.06),(side*.062,-.158,z+.067),(side*.095,-.146,z+.06)],.005,mats['hair'],head)
 ell('Nose bridge',(0,-.16,z-.02),(.022,.032,.047),mats['skin'],head)
 curve('Upper lip',[(-.038,-.149,z-.075),(0,-.16,z-.073),(.038,-.149,z-.075)],.006,mats['lips'],head)
 ell('Side parted hair crown',(0,.015,z+.125),(.17,.15,.12),mats['hair'],head)
 for side in [-1,1]:
  for j in range(5):curve('Sculpted long hair lock',[(side*(.10+j*.012),.04-j*.016,z+.14),(side*(.16+j*.008),.02-j*.008,z),(side*(.15+j*.009),.065-j*.009,z-.29)],.021,mats['hair'],head)
 curve('Burgundy scarf',[(-.115,-.095,1.96),(0,-.13,1.94),(.115,-.095,1.96)],.05,mats['scarf'],chest)
 ell('Scarf hanging end',(.11,-.235,1.72),(.036,.021,.20),mats['scarf'],chest)

def smooth_anatomy(kind):
 # Fuse anatomical volumes within each rigid articulation group so skin reads as
 # continuous sculpted anatomy rather than stacked primitives. Costume details stay.
 if kind not in ['venom','lizard','electro','doom']:return
 base={'venom':mats['black'],'lizard':mats['green'],'electro':mats['navy'],'doom':mats['armor']}[kind]
 for par in list(PIVOTS.values()):
  objects=[o for o in list(bpy.context.scene.objects) if o.type=='MESH' and o.parent==par and len(o.data.materials)==1 and o.data.materials[0]==base]
  if len(objects)<2:continue
  bpy.ops.object.select_all(action='DESELECT')
  for o in objects:o.select_set(True)
  bpy.context.view_layer.objects.active=objects[0]
  # Evaluate subdivision before joining, then voxel-union overlapping muscles.
  for o in objects:
   bpy.context.view_layer.objects.active=o
   for mod in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
  bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();o=bpy.context.object;o.name=kind+' anatomical '+par.name
  rem=o.modifiers.new('Unified anatomical sculpt','REMESH');rem.mode='VOXEL';rem.voxel_size=.018;rem.use_smooth_shade=True;bpy.ops.object.modifier_apply(modifier=rem.name)
  sm=o.modifiers.new('Relaxed skin surface','SMOOTH');sm.factor=.42;sm.iterations=3;bpy.ops.object.modifier_apply(modifier=sm.name)

def palette():
 global mats
 mats={'black':mat('Organic midnight symbiote',(.008,.013,.019),.02,.29),'wetblack':mat('Wet tendon highlights',(.025,.034,.05),.25,.19),'ivory':mat('Ivory teeth and markings',(.85,.89,.83),0,.3),'mouth':mat('Mouth interior',(.065,.002,.009),0,.3),'tongue':mat('Symbiote tongue',(.48,.015,.06),0,.25),'claw':mat('Keratin claws',(.67,.69,.49),0,.32),'green':mat('Reptile deep green',(.095,.24,.10),.02,.52),'greenlight':mat('Belly sage scales',(.36,.41,.18),0,.64),'scaledark':mat('Dorsal green',(.035,.11,.045),0,.55),'amber':mat('Amber reptile eyes',(.93,.55,.05),.05,.19),'coat':mat('Torn lab coat',(.69,.71,.65),0,.85),'navy':mat('Conductive suit',(.025,.055,.10),.35,.35),'gold':mat('Conductive gold',(.61,.35,.065),.85,.24),'electric':mat('Electrical arcs',(.18,.65,1),.1,.25,5),'electroskin':mat('Electrified skin',(.12,.32,.43),.18,.42),'armor':mat('Dark steel undersuit',(.095,.12,.14),.8,.36),'silver':mat('Brushed armor steel',(.42,.49,.53),.9,.27),'doomgreen':mat('Emerald heavy cloth',(.018,.075,.042),0,.85),'doombraid':mat('Emerald woven braid',(.055,.115,.065),.05,.78),'leather':mat('Dark brown leather',(.07,.035,.018),0,.52),'clothdark':mat('Dark blue civilian trousers',(.027,.045,.07),0,.9),'tan':mat('Camel wool coat',(.46,.26,.13),0,.86),'tanlight':mat('Coat lapel light',(.57,.37,.20),0,.86),'skin':mat('Warm original face',(.64,.38,.26),0,.58),'hair':mat('Dark golden hair',(.23,.13,.052),0,.57),'iris':mat('Grey green iris',(.12,.24,.21),0,.35),'lips':mat('Natural lip',(.37,.14,.12),0,.6),'scarf':mat('Burgundy scarf',(.25,.025,.05),0,.8)}
 for i,c in enumerate([(.09,.19,.075),(.14,.27,.10),(.18,.30,.12)]):mats['scale'+str(i)]=mat('Dermal variation '+str(i),c,0,.54)

receipt={'revision':'v6 continuous sculpt surfaces and facial planes','references':'User supplied Spider-Man villains reference, black symbiote suit reference and Doom poster inspected for silhouette/color inspiration; original mesh generation only','author':'Original procedural modeling by Codex for Ashu portfolio','license':'Original project assets; not extracted from films or games. Character names and design inspiration refer to their respective fictional characters. No third-party meshes or textures used.','axis':'Export glTF Y up, front +Z; feet at y=0','files':{}}
for kind,fn in [('venom',venom),('lizard',lizard),('electro',electro),('doom',doom),('rescue-civilian',civilian)]:
 bpy.ops.wm.read_factory_settings(use_empty=True);PIVOTS={};palette();root=pivot('Cast_'+kind.replace('-','_'),(0,0,0));fn();smooth_anatomy(kind);bpy.context.view_layer.update()
 points=[o.matrix_world@Vector(v) for o in bpy.context.scene.objects if o.type=='MESH' for v in o.bound_box]
 low=min(v.z for v in points);high=max(v.z for v in points);scale=min(1.0,3.0/(high-low));root.scale=(scale,scale,scale);root.location.z=-low*scale;bpy.context.view_layer.update()
 root['asset_author']='Original procedural Blender modeling';root['character']=kind;root['animation']='Named rigid-articulation pivots; no baked clips; continuous region surfaces v6';root['front']='+Z in glTF';root['units']='meters'
 path=OUT/(kind+'.glb');bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_animations=False,export_extras=True,export_apply=True)
 blend=ROOT/'scripts/blender'/('Campaign_'+kind.replace('-','_')+'.blend');bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
 points=[o.matrix_world@Vector(v) for o in bpy.context.scene.objects if o.type=='MESH' for v in o.bound_box];mins=[min(p[i] for p in points) for i in range(3)];maxs=[max(p[i] for p in points) for i in range(3)]
 receipt['files'][path.name]={'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'blender_dimensions_xyz':[round(maxs[i]-mins[i],3) for i in range(3)],'pivot_nodes':list(PIVOTS),'source':str(blend.relative_to(ROOT))};print('EXPORTED',kind,receipt['files'][path.name],flush=True)
(ROOT/'scripts/blender/campaign-cast-receipt.json').write_text(json.dumps(receipt,indent=2));print('CAST DONE',flush=True)
