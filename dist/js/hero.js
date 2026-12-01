// Loads the rigged hero GLB (15 baked clips) and exposes a small animation controller.
import * as THREE from 'three';
import { GLTFLoader } from '../assets/vendor/GLTFLoader.js';

const loader = new GLTFLoader();
export const loadGLB = (url, onProgress) => new Promise((res, rej) => loader.load(url, res, onProgress, rej));

export async function loadHero({ height = 1.85, onProgress } = {}) {
  const gltf = await loadGLB('assets/models/spider-man-cinematic.glb', onProgress);
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  const s = height / size.y;
  model.scale.multiplyScalar(s);
  const c = box.getCenter(new THREE.Vector3());
  model.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  const root = new THREE.Group(); root.add(model); root.name = 'hero';
  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    for (const m of [].concat(o.material)) {
      if (m.name.includes('Material005')) { m.color.set('#eef6ff'); m.emissive = new THREE.Color('#9fc4e8'); m.emissiveIntensity = 0.35; }
      if (m.normalScale) m.normalScale.set(0.5, 0.5);
      m.roughness = Math.max(0.3, m.roughness ?? 0.5); m.envMapIntensity = 0.9;
    }
  });
  const bones = {};
  model.traverse(o => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, '')] = o; });
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  const once = new Set(['jump', 'landing', 'punch', 'kick', 'dodge', 'mantle', 'webshot', 'entry']);
  for (const [n, a] of Object.entries(actions)) if (once.has(n)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  let current = null, currentName = '';
  function play(name, { fade = 0.22, speed = 1, restart = false } = {}) {
    const next = actions[name]; if (!next) return;
    next.setEffectiveTimeScale(speed);
    if (currentName === name && !restart) return;
    next.reset(); next.setEffectiveWeight(1); next.play();
    if (current && current !== next) current.crossFadeTo(next, fade, false);
    current = next; currentName = name;
  }
  const hand = side => bones[side + 'Hand'] || bones[side + 'ForeArm'];
  return { root, model, mixer, actions, play, get state() { return currentName; }, bones, hand, clips: Object.keys(actions) };
}

/**
 * Spider-style web rope: a bright core ribbon plus two thin strands braided around it,
 * always facing the camera so it reads as a solid thread at any distance.
 * rope.set(from, to, camera, t, reach) — reach 0..1 animates the shot travelling out of the hand.
 */
export function makeWebRope({ width = 0.045, color = 0xffffff } = {}) {
  const SEG = 40, group = new THREE.Group(); group.frustumCulled = false; group.visible = false;
  const mk = (w, opacity, additive) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 2 * 3), 3));
    const idx = []; for (let i = 0; i < SEG - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));
    m.frustumCulled = false; m.w = w; group.add(m); return m;
  };
  const core = mk(width, 1), glow = mk(width * 3, 0.16, true), s1 = mk(width * 0.45, 0.85), s2 = mk(width * 0.45, 0.85);
  glow.material.color.set(0xffd0d6);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), T = new THREE.Vector3(), side = new THREE.Vector3(), toCam = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
  function strip(mesh, pts, w) {
    const arr = mesh.geometry.attributes.position.array;
    for (let i = 0; i < SEG; i++) {
      const p = pts[i], q = pts[Math.min(SEG - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      T.subVectors(q, o).normalize(); toCam.subVectors(camRef.position, p).normalize();
      side.crossVectors(T, toCam).normalize().multiplyScalar(w * (i === SEG - 1 ? 0.6 : 1));
      arr.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6);
    }
    mesh.geometry.attributes.position.needsUpdate = true;
  }
  let camRef = null;
  const core3 = Array.from({ length: SEG }, () => new THREE.Vector3()), a3 = Array.from({ length: SEG }, () => new THREE.Vector3()), b3 = Array.from({ length: SEG }, () => new THREE.Vector3());
  group.set = (from, to, camera, t = 0, reach = 1, slack = 0) => {
    camRef = camera; A.copy(from); B.copy(to);
    const end = B.clone().lerp(A, 1 - reach); // shot travelling out
    T.subVectors(end, A); const len = T.length(); T.normalize();
    n1.set(0, 1, 0).cross(T); if (n1.lengthSq() < 1e-4) n1.set(1, 0, 0); n1.normalize(); n2.crossVectors(T, n1).normalize();
    for (let i = 0; i < SEG; i++) {
      const k = i / (SEG - 1);
      P.lerpVectors(A, end, k); P.y -= Math.sin(k * Math.PI) * slack * len * 0.08; // slack sag while flying
      core3[i].copy(P);
      const tw = k * len * 2.2 + t * 6, r = 0.03 * Math.sin(k * Math.PI) + 0.012;
      a3[i].copy(P).addScaledVector(n1, Math.cos(tw) * r).addScaledVector(n2, Math.sin(tw) * r);
      b3[i].copy(P).addScaledVector(n1, Math.cos(tw + Math.PI) * r).addScaledVector(n2, Math.sin(tw + Math.PI) * r);
    }
    strip(core, core3, core.w); strip(glow, core3, glow.w); strip(s1, a3, s1.w); strip(s2, b3, s2.w);
    group.visible = true;
  };
  group.hide = () => { group.visible = false; };
  return group;
}

/** Web splat decal at an anchor point (spokes + capture spiral), fades out over time. */
export function makeWebSplat() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.translate(128, 128); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineCap = 'round';
  for (let s = 0; s < 10; s++) { const a = s / 10 * Math.PI * 2 + (s % 2) * 0.1, r = 100 + (s % 3) * 18; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); }
  g.lineWidth = 2; for (let r = 16; r < 100; r += 14) { g.beginPath(); for (let s = 0; s <= 10; s++) { const a = s / 10 * Math.PI * 2, m = (s - 0.5) / 10 * Math.PI * 2; if (s === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.quadraticCurveTo(Math.cos(m) * r * 0.86, Math.sin(m) * r * 0.86, Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
  mesh.visible = false; mesh.life = 0;
  mesh.place = (point, normal, size = 1.6) => { mesh.position.copy(point).addScaledVector(normal, 0.03); mesh.lookAt(point.clone().add(normal)); mesh.rotateZ(Math.random() * 6); mesh.size = size; mesh.scale.setScalar(size * 0.3); mesh.life = 1; mesh.visible = true; mesh.material.opacity = 1; };
  mesh.tick = dt => { if (!mesh.visible) return; mesh.life -= dt * 0.25; mesh.material.opacity = Math.min(1, mesh.life * 2); mesh.scale.setScalar(mesh.size * Math.min(1, (1 - mesh.life) * 10 + 0.3)); if (mesh.life <= 0) mesh.visible = false; };
  return mesh;
}

/** A web line drawn as a slightly sagging tube-like ribbon between two points. */
export function makeWebLine(color = 0xf4f7ff) {
  const pts = 24, geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }));
  line.frustumCulled = false; line.visible = false;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
  line.set = (from, to, sag = 0.4, wobble = 0) => {
    a.copy(from); b.copy(to);
    const arr = geo.attributes.position.array;
    for (let i = 0; i < pts; i++) {
      const t = i / (pts - 1);
      p.lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * sag;
      if (wobble) p.x += Math.sin(t * 20 + wobble) * 0.05 * (1 - t);
      arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
    }
    geo.attributes.position.needsUpdate = true; line.visible = true;
  };
  return line;
}
