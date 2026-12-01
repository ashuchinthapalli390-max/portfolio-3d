// Procedural night city shared by the scroll site and the playable game.
// Pure layout (generateLayout) is separated from rendering (buildCityMeshes) so it can be tested in Node.
import * as THREE from 'three';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Layout: N×N blocks separated by roads. Block (i,j) centre = ((i-(N-1)/2)*cell, (j-(N-1)/2)*cell).
 * Roads run between blocks and around the outside. Sidewalk = outer `walk` metres of each block slab.
 */
export function generateLayout({ blocks = 6, block = 44, road = 16, seed = 7, plazas = [], parks = [] } = {}) {
  const R = rng(seed), cell = block + road, N = blocks, half = (N * cell) / 2, walk = 3.2;
  const centre = i => (i - (N - 1) / 2) * cell;
  const roadLines = [];
  for (let k = 0; k <= N; k++) roadLines.push(-half + k * cell); // road centre lines (both axes)
  const blockList = [], buildings = [];
  const key = (i, j) => `${i},${j}`;
  const plazaSet = new Map(plazas.map((p, n) => [key(p[0], p[1]), n]));
  const parkSet = new Set(parks.map(p => key(p[0], p[1])));
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = centre(i), z = centre(j);
    const type = plazaSet.has(key(i, j)) ? 'plaza' : parkSet.has(key(i, j)) ? 'park' : 'buildings';
    const b = { i, j, x, z, size: block, type, plaza: plazaSet.get(key(i, j)) };
    blockList.push(b);
    const dist = Math.hypot(x, z) / half; // 0 centre → ~1.4 corner
    const tall = Math.max(0.25, 1.15 - dist * 0.75);
    const inner = block - walk * 2 - 1.6; // buildable square
    const addTower = (cx, cz, w, d) => {
      const base = 14 + R() * 26, h = base + R() * 70 * tall * tall + (R() < 0.12 ? 40 * tall : 0);
      const color = new THREE.Color().setHSL(0.6 + R() * 0.08, 0.12 + R() * 0.12, 0.13 + R() * 0.1);
      buildings.push({ x: cx, z: cz, w, d, y0: 0, h, color: color.getHex(), seed: R() });
      if (h > 45 && R() < 0.6) { // setback crown
        const s = 0.55 + R() * 0.25;
        buildings.push({ x: cx, z: cz, w: w * s, d: d * s, y0: h, h: h + 6 + R() * 18, color: color.getHex(), seed: R() });
      }
    };
    if (type === 'plaza') {
      // Two low wings at the back of the plaza so the square stays open.
      addLow(buildings, R, x - inner / 2 + 5, z - inner / 2 + 5, 9, 9);
      addLow(buildings, R, x + inner / 2 - 5, z - inner / 2 + 5, 9, 9);
      continue;
    }
    if (type === 'park') continue;
    const split = R();
    if (split < 0.25) addTower(x, z, inner, inner);
    else if (split < 0.6) {
      const gap = 3, w = (inner - gap) / 2, horiz = R() < 0.5;
      for (const s of [-1, 1]) horiz ? addTower(x + s * (w + gap) / 2, z, w, inner) : addTower(x, z + s * (w + gap) / 2, inner, w);
    } else {
      const gap = 3, w = (inner - gap) / 2;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addTower(x + sx * (w + gap) / 2, z + sz * (w + gap) / 2, w - R() * 3, w - R() * 3);
    }
  }
  const layout = { N, cell, block, road, half, walk, roadLines, blocks: blockList, buildings };
  attachQueries(layout);
  return layout;
}

function addLow(list, R, x, z, w, d) {
  list.push({ x, z, w, d, y0: 0, h: 8 + R() * 6, color: new THREE.Color().setHSL(0.62, 0.15, 0.16).getHex(), seed: R() });
}

/** Spatial hash + collision helpers. */
export function attachQueries(L) {
  const size = 20, grid = new Map();
  const k = (gx, gz) => gx * 73856093 ^ gz * 19349663;
  L.buildings.forEach((b, idx) => {
    const x0 = Math.floor((b.x - b.w / 2) / size), x1 = Math.floor((b.x + b.w / 2) / size);
    const z0 = Math.floor((b.z - b.d / 2) / size), z1 = Math.floor((b.z + b.d / 2) / size);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const kk = k(gx, gz); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(idx);
    }
  });
  L.near = (x, z, r = 2) => {
    const out = new Set();
    for (let gx = Math.floor((x - r) / size); gx <= Math.floor((x + r) / size); gx++)
      for (let gz = Math.floor((z - r) / size); gz <= Math.floor((z + r) / size); gz++)
        for (const i of grid.get(k(gx, gz)) || []) out.add(L.buildings[i]);
    return out;
  };
  /** Highest walkable surface under (x,z) that is not above y+step. */
  L.groundAt = (x, z, y = 1e9, step = 0.6) => {
    let g = L.onSidewalk(x, z) ? 0.18 : 0;
    for (const b of L.near(x, z, 0.1)) {
      if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2 && b.h <= y + step && b.h > g) g = b.h;
    }
    return g;
  };
  L.onSidewalk = (x, z) => {
    const fx = ((x + L.half) % L.cell + L.cell) % L.cell, fz = ((z + L.half) % L.cell + L.cell) % L.cell;
    const r = L.road / 2;
    return Math.abs(x) < L.half && Math.abs(z) < L.half && fx > r && fx < L.cell - r && fz > r && fz < L.cell - r;
  };
  /** Push a circle out of building walls. Returns the wall normal hit (or null). */
  L.collide = (pos, radius, height = 1.8) => {
    let hit = null;
    for (const b of L.near(pos.x, pos.z, radius + 1)) {
      if (pos.y >= b.h - 0.35 || pos.y + height <= b.y0) continue;
      const hx = b.w / 2, hz = b.d / 2;
      const cx = Math.max(b.x - hx, Math.min(pos.x, b.x + hx)), cz = Math.max(b.z - hz, Math.min(pos.z, b.z + hz));
      let dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 < 1e-8) { // centre inside: push out the nearest face
        const px = hx - Math.abs(pos.x - b.x), pz = hz - Math.abs(pos.z - b.z);
        if (px < pz) { dx = Math.sign(pos.x - b.x) || 1; dz = 0; pos.x = b.x + dx * (hx + radius); }
        else { dz = Math.sign(pos.z - b.z) || 1; dx = 0; pos.z = b.z + dz * (hz + radius); }
        hit = { nx: dx, nz: dz, b }; continue;
      }
      const d = Math.sqrt(d2), push = radius - d;
      pos.x += (dx / d) * push; pos.z += (dz / d) * push;
      hit = { nx: dx / d, nz: dz / d, b };
    }
    const lim = L.half + L.road / 2 - radius; // outer boundary
    if (Math.abs(pos.x) > lim) { pos.x = Math.sign(pos.x) * lim; hit = hit || { nx: -Math.sign(pos.x), nz: 0, edge: true }; }
    if (Math.abs(pos.z) > lim) { pos.z = Math.sign(pos.z) * lim; hit = hit || { nx: 0, nz: -Math.sign(pos.z), edge: true }; }
    return hit;
  };
  /** Best web anchor: a building top edge point near `desired` that is above `minY`. */
  L.anchorNear = (desired, from, minY, maxDist = 60) => {
    let best = null, bestScore = Infinity;
    for (const b of L.near(desired.x, desired.z, 30)) {
      if (b.h < minY) continue;
      const hx = b.w / 2, hz = b.d / 2;
      const ax = Math.max(b.x - hx, Math.min(desired.x, b.x + hx)), az = Math.max(b.z - hz, Math.min(desired.z, b.z + hz));
      const ay = Math.min(b.h, Math.max(minY, desired.y));
      const dd = Math.hypot(ax - from.x, ay - from.y, az - from.z);
      if (dd > maxDist || dd < 6) continue;
      const score = Math.hypot(ax - desired.x, az - desired.z) + Math.abs(ay - desired.y) * 0.3;
      if (score < bestScore) { bestScore = score; best = new THREE.Vector3(ax, ay, az); best.b = b; }
    }
    return best;
  };
  /** Segment-vs-buildings line of sight test (coarse sampling). */
  L.blocked = (a, b, step = 2) => {
    const n = Math.ceil(a.distanceTo(b) / step);
    for (let s = 1; s < n; s++) {
      const t = s / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      for (const q of L.near(x, z, 0.5)) if (y < q.h - 0.5 && y > q.y0 && Math.abs(x - q.x) < q.w / 2 - 0.3 && Math.abs(z - q.z) < q.d / 2 - 0.3) return true;
    }
    return false;
  };
}

/* ------------------------------------------------------------------ rendering */

export function windowMaterial({ windowScale = 1 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.25 });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSeed;\nvarying float vSeed;\nvarying vec3 vWPos;\nvarying vec3 vWNorm;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wpos = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wpos = instanceMatrix * wpos; wn = mat3(instanceMatrix) * wn;
        #endif
        wpos = modelMatrix * wpos; vWPos = wpos.xyz; vWNorm = normalize(wn); vSeed = aSeed;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vSeed; varying vec3 vWPos; varying vec3 vWNorm;
        float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float facade = 1.0 - step(0.5, abs(vWNorm.y));
        bool sideX = abs(vWNorm.x) > 0.5;
        vec2 uvw = sideX ? vec2(vWPos.z, vWPos.y) : vec2(vWPos.x, vWPos.y);
        vec2 sz = vec2(2.6, 3.4) * ${windowScale.toFixed(2)};
        vec2 cell = floor(uvw / sz), f = fract(uvw / sz);
        float win = step(0.16, f.x) * step(f.x, 0.84) * step(0.2, f.y) * step(f.y, 0.8);
        float rnd = h21(cell + vSeed * 91.7 + (sideX ? 13.0 : 0.0));
        float lit = step(0.6, rnd) * step(4.0, vWPos.y);
        vec3 warm = vec3(1.0, 0.7, 0.42), cool = vec3(0.55, 0.78, 1.0), red = vec3(1.0, 0.25, 0.3);
        vec3 wc = mix(warm, cool, step(0.82, h21(cell + 2.7 + vSeed)));
        wc = mix(wc, red, step(0.975, h21(cell + 8.1 + vSeed)));
        float flick = 0.85 + 0.15 * h21(cell * 1.7 + vSeed);
        totalEmissiveRadiance += facade * win * lit * wc * 1.55 * flick;
        float band = step(0.94, fract(vWPos.y / 3.4 * 0.25 + vSeed));
        diffuseColor.rgb *= mix(1.0, 0.42, facade * win) * (1.0 + band * 0.6);
        totalEmissiveRadiance += (1.0 - facade) * 0.0;
      `);
  };
  return mat;
}

export function makeSky(scene, { top = 0x04050d, mid = 0x10122a, horizon = 0x5a1424, radius = 900 } = {}) {
  const geo = new THREE.SphereGeometry(radius, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, hor: { value: new THREE.Color(horizon) }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, mid, hor; uniform float time; varying vec3 vP;
      float h(vec3 p){ p = fract(p*vec3(443.8,441.4,437.2)); p += dot(p, p.yzx+19.19); return fract((p.x+p.y)*p.z); }
      void main(){ float y = vP.y;
        vec3 c = mix(hor, mid, smoothstep(-0.02, 0.22, y)); c = mix(c, top, smoothstep(0.2, 0.75, y));
        vec3 q = floor(vP * 380.0); float s = step(0.9985, h(q)) * smoothstep(0.05, 0.4, y);
        c += s * (0.6 + 0.4 * sin(time * 2.0 + h(q + 1.0) * 30.0));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(geo, mat); sky.renderOrder = -1; scene.add(sky);
  // Moon
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#fff6e8', 0.55), fog: false, depthWrite: false, transparent: true }));
  moon.scale.setScalar(90); moon.position.set(-260, 260, -620); scene.add(moon);
  return { sky, moon, update: t => (mat.uniforms.time.value = t) };
}

let _glowCache = new Map();
export function glowTexture(color = '#ffffff', core = 0.18) {
  const id = color + core; if (_glowCache.has(id)) return _glowCache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, color); grd.addColorStop(core, color); grd.addColorStop(0.45, color + '55'); grd.addColorStop(1, color + '00');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _glowCache.set(id, t); return t;
}

function asphaltTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#15171d'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { const v = 18 + Math.random() * 22; g.fillStyle = `rgb(${v},${v + 1},${v + 5})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Builds all static meshes. Returns { group, lampPositions }. */
export function buildCityMeshes(L, { skyline = true, detail = 1, lamps = true } = {}) {
  const group = new THREE.Group(); group.name = 'city';
  const dummy = new THREE.Object3D();

  // Ground / roads
  const tex = asphaltTexture(); const span = L.half * 2 + 600; tex.repeat.set(span / 8, span / 8);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1, color: 0x9aa0b4 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);

  // Block slabs (sidewalks)
  const slabGeo = new THREE.BoxGeometry(1, 1, 1); slabGeo.translate(0, 0.5, 0);
  const slabs = new THREE.InstancedMesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0x2a2d38, roughness: 0.85 }), L.blocks.length);
  L.blocks.forEach((b, n) => { dummy.position.set(b.x, 0, b.z); dummy.scale.set(b.size, 0.18, b.size); dummy.updateMatrix(); slabs.setMatrixAt(n, dummy.matrix); });
  slabs.receiveShadow = true; group.add(slabs);

  // Park grass
  const parks = L.blocks.filter(b => b.type === 'park');
  if (parks.length) {
    const grass = new THREE.InstancedMesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0x173a26, roughness: 1 }), parks.length);
    parks.forEach((b, n) => { dummy.position.set(b.x, 0.18, b.z); dummy.scale.set(b.size - L.walk * 2, 0.05, b.size - L.walk * 2); dummy.updateMatrix(); grass.setMatrixAt(n, dummy.matrix); });
    group.add(grass);
    const R = rng(99), trees = [];
    for (const b of parks) for (let t = 0; t < 26; t++) trees.push([b.x + (R() - 0.5) * (b.size - 12), b.z + (R() - 0.5) * (b.size - 12), 0.8 + R() * 0.7]);
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 2.4, 6).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: 0x3b2a1e }), trees.length);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.6, 0).translate(0, 3.4, 0), new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 0.9, flatShading: true }), trees.length);
    trees.forEach(([x, z, s], n) => { dummy.position.set(x, 0.2, z); dummy.scale.setScalar(s); dummy.rotation.y = s * 9; dummy.updateMatrix(); trunk.setMatrixAt(n, dummy.matrix); crown.setMatrixAt(n, dummy.matrix); });
    group.add(trunk, crown);
    L.trees = trees;
  }

  // Buildings
  const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);
  const seeds = new Float32Array(L.buildings.length);
  const bMat = windowMaterial();
  const bMesh = new THREE.InstancedMesh(bGeo, bMat, L.buildings.length);
  const col = new THREE.Color();
  L.buildings.forEach((b, n) => {
    dummy.position.set(b.x, b.y0, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(b.w, b.h - b.y0, b.d); dummy.updateMatrix();
    bMesh.setMatrixAt(n, dummy.matrix); bMesh.setColorAt(n, col.setHex(b.color)); seeds[n] = b.seed;
  });
  bGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  bMesh.castShadow = true; bMesh.receiveShadow = true; group.add(bMesh);

  // Roof caps (lighter ledge) + rooftop units
  const tops = L.buildings.filter(b => !L.buildings.some(o => o !== b && o.y0 === b.h && Math.abs(o.x - b.x) < 0.1 && Math.abs(o.z - b.z) < 0.1));
  const ledge = new THREE.InstancedMesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0x3a3f4f, roughness: 0.7 }), tops.length);
  tops.forEach((b, n) => { dummy.position.set(b.x, b.h, b.z); dummy.scale.set(b.w + 0.4, 0.5, b.d + 0.4); dummy.updateMatrix(); ledge.setMatrixAt(n, dummy.matrix); });
  group.add(ledge);
  const R = rng(5), units = [];
  for (const b of tops) { const n = b.clear ? 0 : Math.floor(R() * 3 * detail); for (let u = 0; u < n; u++) units.push([b.x + (R() - 0.5) * b.w * 0.6, b.h + 0.5, b.z + (R() - 0.5) * b.d * 0.6, 1.2 + R() * 2.2, 0.8 + R() * 1.4]); }
  if (units.length) {
    const ac = new THREE.InstancedMesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0x4b5163, roughness: 0.6, metalness: 0.4 }), units.length);
    units.forEach(([x, y, z, s, h], n) => { dummy.position.set(x, y, z); dummy.scale.set(s, h, s * 0.8); dummy.updateMatrix(); ac.setMatrixAt(n, dummy.matrix); });
    group.add(ac);
  }
  // Red aviation beacons on the tallest towers
  const tall = [...tops].sort((a, b) => b.h - a.h).slice(0, 14);
  const beaconPos = tall.map(b => new THREE.Vector3(b.x, b.h + 1.4, b.z));
  const beacons = new THREE.Points(new THREE.BufferGeometry().setFromPoints(beaconPos), new THREE.PointsMaterial({ map: glowTexture('#ff2a3a', 0.12), size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff }));
  beacons.name = 'beacons'; group.add(beacons);

  // Lane dashes & crosswalks
  const dash = [], cross = [];
  for (const rl of L.roadLines) {
    for (let k = 0; k < L.N; k++) {
      const a = -L.half + k * L.cell + L.road / 2 + 2, b = a + L.block - 4;
      for (let s = a; s < b; s += 6) { dash.push([rl, s + 1.5, 0.18, 3]); dash.push([s + 1.5, rl, 3, 0.18]); }
    }
  }
  for (const x of L.roadLines) for (const z of L.roadLines) {
    for (const [dx, dz] of [[0, L.road / 2 + 1.6], [0, -L.road / 2 - 1.6], [L.road / 2 + 1.6, 0], [-L.road / 2 - 1.6, 0]]) {
      if (Math.abs(x + dx) > L.half || Math.abs(z + dz) > L.half) continue;
      for (let s = -L.road / 2 + 1.2; s < L.road / 2 - 1; s += 1.4) cross.push(dx ? [x + dx, z + s, 2.6, 0.6] : [x + s, z + dz, 0.6, 2.6]);
    }
  }
  const planeGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const markMat = new THREE.MeshBasicMaterial({ color: 0xd9d3b8, transparent: true, opacity: 0.55, depthWrite: false });
  const addMarks = (arr, mat) => {
    const m = new THREE.InstancedMesh(planeGeo, mat, arr.length);
    arr.forEach(([x, z, sx, sz], n) => { dummy.position.set(x, 0.02, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(sx, 1, sz); dummy.updateMatrix(); m.setMatrixAt(n, dummy.matrix); });
    group.add(m);
  };
  addMarks(dash, markMat); addMarks(cross, markMat.clone());

  // Street lamps along sidewalks
  const lampPositions = [];
  if (lamps) {
    for (const b of L.blocks) {
      const e = b.size / 2 - 0.8;
      for (let s = -e + 4; s <= e - 4; s += 14) for (const [x, z] of [[b.x + s, b.z + e], [b.x + s, b.z - e], [b.x + e, b.z + s], [b.x - e, b.z + s]]) lampPositions.push(new THREE.Vector3(x, 0, z));
    }
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 6).translate(0, 3, 0), new THREE.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.4 }), lampPositions.length);
    lampPositions.forEach((p, n) => { dummy.position.copy(p).setY(0.18); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); pole.setMatrixAt(n, dummy.matrix); });
    group.add(pole);
    const glows = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lampPositions.map(p => p.clone().setY(6.2))), new THREE.PointsMaterial({ map: glowTexture('#ffc98a', 0.1), size: 5.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(glows);
    // Soft pools of light on the pavement
    const pool = new THREE.InstancedMesh(planeGeo, new THREE.MeshBasicMaterial({ map: glowTexture('#ffb36b', 0.0), transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), lampPositions.length);
    lampPositions.forEach((p, n) => { dummy.position.copy(p).setY(0.21); dummy.scale.set(9, 1, 9); dummy.updateMatrix(); pool.setMatrixAt(n, dummy.matrix); });
    group.add(pool);
  }

  // Distant skyline (decor only)
  if (skyline) {
    const R2 = rng(42), far = [];
    for (let n = 0; n < 220 * detail; n++) {
      const a = R2() * Math.PI * 2, r = L.half + 120 + R2() * 260;
      far.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, w: 14 + R2() * 26, d: 14 + R2() * 26, h: 30 + R2() * 140 * (1 - (r - L.half) / 520), seed: R2() });
    }
    const fGeo = new THREE.BoxGeometry(1, 1, 1); fGeo.translate(0, 0.5, 0);
    const fMesh = new THREE.InstancedMesh(fGeo, windowMaterial({ windowScale: 1.4 }), far.length);
    const fs = new Float32Array(far.length);
    far.forEach((b, n) => { dummy.position.set(b.x, 0, b.z); dummy.scale.set(b.w, b.h, b.d); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); fMesh.setMatrixAt(n, dummy.matrix); fMesh.setColorAt(n, col.setHSL(0.64, 0.2, 0.09)); fs[n] = b.seed; });
    fGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(fs, 1));
    group.add(fMesh);
  }
  return { group, lampPositions, buildingMesh: bMesh };
}

export function addLights(scene, { shadows = false } = {}) {
  scene.add(new THREE.HemisphereLight(0x6b7cff, 0x1a0b10, 0.65));
  const moon = new THREE.DirectionalLight(0xb8c6ff, 1.1); moon.position.set(-120, 200, -80);
  if (shadows) {
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
    const c = moon.shadow.camera; c.left = c.bottom = -60; c.right = c.top = 60; c.near = 10; c.far = 500; moon.shadow.bias = -0.0008;
  }
  scene.add(moon, moon.target);
  const rim = new THREE.DirectionalLight(0xff3048, 0.65); rim.position.set(120, 40, 140); scene.add(rim);
  return { moon, rim };
}
