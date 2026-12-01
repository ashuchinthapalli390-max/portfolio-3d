// Game-specific world dressing: district plazas with project terminals, light beams, collectible web tokens and the web race.
import * as THREE from 'three';
import { glowTexture, rng } from '../js/citygen.js';
import { districts, projectsInDistrict } from '../data.js';

const V = THREE.Vector3;

// Block coordinates (i,j) on a 7×7 grid used for each district plaza (index = district id - 1), and parks.
export const PLAZAS = [[1, 1], [5, 1], [3, 2], [0, 4], [6, 4], [2, 5], [4, 5], [3, 6]];
export const PARKS = [[3, 4], [1, 3]];

function labelTexture(title, sub, color, w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.font = `800 ${h * 0.5}px "Barlow Condensed", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 18; g.fillStyle = '#fff'; g.fillText(title.toUpperCase(), w / 2, h * 0.38);
  g.shadowBlur = 0; g.font = `700 ${h * 0.17}px "Space Mono", monospace`; g.fillStyle = color; g.fillText(sub.toUpperCase(), w / 2, h * 0.8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function screenTexture(p) {
  const w = 512, h = 320, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, p.color); grd.addColorStop(1, '#07080f');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 34);
  g.fillStyle = '#fff'; g.font = '700 16px "Space Mono", monospace'; g.fillText(`${p.category.toUpperCase()} · ${p.year.toUpperCase()}`, 18, 23);
  g.font = '800 72px "Barlow Condensed", Impact, sans-serif'; g.fillText(p.name.toUpperCase(), 18, 120);
  g.font = '500 22px "DM Sans", sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)';
  wrapText(g, p.tagline, 18, 165, w - 36, 28);
  g.fillStyle = '#000'; g.fillRect(18, h - 56, 190, 38); g.fillStyle = '#fff'; g.font = '700 18px "Space Mono", monospace'; g.fillText('PRESS E · OPEN', 30, h - 31);
  if (p.isNew) { g.fillStyle = '#ffd23f'; g.fillRect(w - 86, 48, 68, 30); g.fillStyle = '#000'; g.fillText('NEW', w - 72, 70); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function wrapText(g, text, x, y, max, lh) {
  let line = ''; for (const word of text.split(' ')) { const test = line + word + ' '; if (g.measureText(test).width > max && line) { g.fillText(line, x, y); line = word + ' '; y += lh; } else line = test; } g.fillText(line, x, y);
}

export function buildWorld(scene, L) {
  const plazas = [], terminals = [], beams = [];
  const plazaBlocks = L.blocks.filter(b => b.type === 'plaza').sort((a, b) => a.plaza - b.plaza);
  plazaBlocks.forEach((blk, idx) => {
    const d = districts[idx], color = new THREE.Color(d.color), cx = blk.x, cz = blk.z + 4;
    const grp = new THREE.Group(); grp.position.set(cx, 0.2, cz); scene.add(grp);
    // floor ring + emblem
    const ring = new THREE.Mesh(new THREE.RingGeometry(7, 7.6, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
    ring.position.y = 0.03; grp.add(ring);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0b0d18, emissive: color, emissiveIntensity: 0.08, roughness: 0.3, metalness: 0.6 }));
    floor.position.y = 0.02; grp.add(floor);
    // pillar + spinning holo ring
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 1.2, 24), new THREE.MeshStandardMaterial({ color: 0x1a1d2a, metalness: 0.7, roughness: 0.3 }));
    base.position.y = 0.6; grp.add(base);
    const holo = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    holo.position.y = 2.6; holo.rotation.x = Math.PI / 2; grp.add(holo);
    // beam visible across the city
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 220, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 110; grp.add(beam); beams.push(beam);
    // floating title
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(d.name, d.label, d.color), transparent: true, depthWrite: false }));
    label.scale.set(12, 3, 1); label.position.y = 7.5; grp.add(label);
    // one screen per project, arranged in an arc facing the plaza centre
    const list = projectsInDistrict(d.id);
    list.forEach((p, k) => {
      const a = (k - (list.length - 1) / 2) * 0.62 + Math.PI; // arc at the back of the plaza
      const sx = Math.sin(a) * 5.4, sz = Math.cos(a) * 5.4;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.2, 0.16), new THREE.MeshStandardMaterial({ color: 0x111320, metalness: 0.6, roughness: 0.35 }));
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.94), new THREE.MeshBasicMaterial({ map: screenTexture(p), toneMapped: false }));
      screen.position.z = 0.085; frame.add(screen);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 8), frame.material); stand.position.y = -1.8; frame.add(stand);
      frame.position.set(sx, 2.7, sz); frame.lookAt(0, 2.7, 0); grp.add(frame);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(p.color, 0.05), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(5, 3.4, 1); glow.position.set(sx * 1.02, 2.7, sz * 1.02); grp.add(glow);
      terminals.push({ project: p, district: d, pos: new V(cx + sx * 0.85, 0.2, cz + sz * 0.85), mesh: frame });
    });
    plazas.push({ district: d, pos: new V(cx, 0.2, cz), holo, ring, label, visited: false });
  });

  // ---- collectible web tokens
  const R = rng(1234), tokens = [];
  const tops = L.buildings.filter(b => !L.buildings.some(o => o !== b && Math.abs(o.y0 - b.h) < 0.01 && Math.abs(o.x - b.x) < 0.1 && Math.abs(o.z - b.z) < 0.1));
  const shuffled = tops.slice().sort(() => R() - 0.5);
  for (let n = 0; n < 28 && n < shuffled.length; n++) { const b = shuffled[n]; tokens.push(new V(b.x + (R() - 0.5) * b.w * 0.5, b.h + 1.3, b.z + (R() - 0.5) * b.d * 0.5)); }
  for (let n = 0; n < 12; n++) { const blk = L.blocks[Math.floor(R() * L.blocks.length)]; const e = blk.size / 2 + L.road / 2; tokens.push(new V(blk.x + (R() < 0.5 ? e : -e), 1.3, blk.z + (R() - 0.5) * blk.size)); }
  const tokenMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0xff3045, emissive: 0xff1030, emissiveIntensity: 1.4, metalness: 0.4, roughness: 0.2 }), tokens.length);
  const tokenGlow = new THREE.Points(new THREE.BufferGeometry().setFromPoints(tokens), new THREE.PointsMaterial({ map: glowTexture('#ff3348', 0.08), size: 4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(tokenMesh, tokenGlow);
  const tokenState = tokens.map(p => ({ pos: p, taken: false }));

  // ---- race: rings through the city
  const raceStart = new V(L.blocks.find(b => b.type === 'park').x, 0.2, L.blocks.find(b => b.type === 'park').z);
  const flag = new THREE.Group(); flag.position.copy(raceStart); scene.add(flag);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd })); pole.position.y = 2; flag.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshStandardMaterial({ color: 0xffd23f, side: THREE.DoubleSide, emissive: 0x553300 })); cloth.position.set(0.8, 3.4, 0); flag.add(cloth);
  const flagLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture('Web race', 'press E to start', '#ffd23f'), transparent: true, depthWrite: false })); flagLabel.scale.set(8, 2, 1); flagLabel.position.y = 5.6; flag.add(flagLabel);
  const ringPts = plazas.map((p, k) => p.pos.clone().add(new V(0, 14 + (k % 3) * 6, 0)));
  const raceRing = new THREE.Mesh(new THREE.TorusGeometry(4, 0.35, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }));
  raceRing.visible = false; scene.add(raceRing);

  const dummy = new THREE.Object3D();
  function update(dt, time) {
    for (const p of plazas) { p.holo.rotation.z = time * 0.8; p.holo.position.y = 2.6 + Math.sin(time * 2) * 0.15; p.ring.material.opacity = 0.6 + Math.sin(time * 3) * 0.25; }
    for (const b of beams) b.material.opacity = 0.09 + Math.sin(time * 1.5 + b.id) * 0.03;
    tokenState.forEach((t, n) => {
      dummy.position.copy(t.pos); dummy.position.y += Math.sin(time * 2 + n) * 0.2; dummy.rotation.set(0, time * 2 + n, 0); dummy.scale.setScalar(t.taken ? 0 : 1); dummy.updateMatrix(); tokenMesh.setMatrixAt(n, dummy.matrix);
    });
    tokenMesh.instanceMatrix.needsUpdate = true;
    cloth.rotation.y = Math.sin(time * 3) * 0.2;
    if (raceRing.visible) { raceRing.rotation.y += dt * 0.6; raceRing.scale.setScalar(1 + Math.sin(time * 5) * 0.05); }
  }
  function takeToken(n) { tokenState[n].taken = true; const pos = tokenGlow.geometry.attributes.position; pos.setY(n, -999); pos.needsUpdate = true; }
  return { plazas, terminals, tokens: tokenState, takeToken, update, race: { start: raceStart, rings: ringPts, ring: raceRing } };
}
