import json,struct,math,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[2];p=root/'dist/assets/models/spider-man-cinematic.glb';b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+n]);binary=b[28+n:]
def vals(ai):
 a=d['accessors'][ai];v=d['bufferViews'][a['bufferView']];size={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];base=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',size*4);return [struct.unpack_from('<'+'f'*size,binary,base+i*stride) for i in range(a['count'])]
err=0;loops={};clips={}
for a in d['animations']:
 clips[a['name']]=max(vals(s['input'])[-1][0] for s in a['samplers'])
 for ch in a['channels']:
  name=d['nodes'][ch['target']['node']].get('name','');path=ch['target']['path'];v=vals(a['samplers'][ch['sampler']]['output'])
  if path=='translation' and 'Hips' not in name:
   delta=max(math.dist(v[0],x) for x in v);err=max(err,delta)

  assert all(all(math.isfinite(y) for y in x) for x in v)
  if a['name'] in ['walk','run','idle','swing','climb','sit'] and path=='rotation':loops[a['name']]=max(loops.get(a['name'],0),min(math.dist(v[0],v[-1]),math.dist(v[0],[-x for x in v[-1]])))
assert len(clips)==15;assert err<1e-5;assert max(loops.values())<1e-5
out={'file':p.name,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'clips':clips,'max_nonroot_translation_variation_m':err,'max_loop_quaternion_seam':loops,'gpu_import':'unverified'}
(root/'scripts/blender/checks/hero-v6-integrity.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
