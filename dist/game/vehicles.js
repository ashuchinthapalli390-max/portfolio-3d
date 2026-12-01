// Traffic that follows the road grid (left-hand traffic, as in India), plus arcade driving for any car or bike.
import * as THREE from 'three';
import { glowTexture } from '../js/citygen.js';

const V = THREE.Vector3;
const LANE = 3.6;
export const SPECS = {
  sedan: { file: 'sport-sedan', max: 32, accel: 13, grip: 8, steer: 1.9, radius: 1.15, len: 4.6, cam: 8 },
  supercar: { file: 'supercar', max: 44, accel: 18, grip: 9, steer: 2.0, radius: 1.15, len: 4.6, cam: 8.2 },
  bike: { file: 'sport-bike', max: 40, accel: 16, grip: 7, steer: 2.4, radius: 0.6, len: 2.1, cam: 5.6 },
};
const PAINTS = [0xd8252f, 0x1f4fd6, 0xf2f2f2, 0x111318, 0xf5b72a, 0x2bb673, 0x7a3fd1, 0x9aa3b5, 0xff6a1a];

/* ---------------- pure road-graph helpers (tested in Node) */
export function laneOffset(dir) { // left of travel direction
  return { x: dir.z, z: -dir.x }; // cross(up, dir) = left
}
export function segmentFor(L, i, j, dir) {
  const c = { x: L.roadLines[i], z: L.roadLines[j] }, n = { x: L.roadLines[i + dir.x], z: L.roadLines[j + dir.z] };
  const o = laneOffset(dir), e = L.road / 2 + 1;
  return {
    from: new V(c.x + dir.x * e + o.x * LANE, 0, c.z + dir.z * e + o.z * LANE),
    to: new V(n.x - dir.x * e + o.x * LANE, 0, n.z - dir.z * e + o.z * LANE),
  };
}
export function nextDirs(L, i, j, dir) {
  const all = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];
  return all.filter(d => !(d.x === -dir.x && d.z === -dir.z) && i + d.x >= 0 && i + d.x <= L.N && j + d.z >= 0 && j + d.z <= L.N);
}
/** Quadratic turn through an intersection from lane end p0 (heading d0) to lane start p2 (heading d1). */
export function turnControl(p0, d0, p2, d1) {
  if (d0.x === d1.x && d0.z === d1.z) return p0.clone().lerp(p2, 0.5);
  const a = (p2.x - p0.x) * d0.x + (p2.z - p0.z) * d0.z;
  return new V(p0.x + d0.x * a, 0, p0.z + d0.z * a);
}

export class Vehicles {
  constructor({ scene, L, loadGLB, count = 16, sfx }) {
    Object.assign(this, { scene, L, sfx });
    this.list = []; this.templates = {}; this.ready = this.load(loadGLB, count);
    this.locks = new Map();
  }
  async load(loadGLB, count) {
    for (const [k, s] of Object.entries(SPECS)) {
      const g = await loadGLB(`assets/models/${s.file}.glb`);
      const root = g.scene; root.traverse(o => { if (o.isMesh) o.castShadow = false; });
      this.templates[k] = root;
    }
    const R = () => Math.random();
    for (let n = 0; n < count; n++) {
      const kind = n % 7 === 0 ? 'bike' : n % 3 === 0 ? 'supercar' : 'sedan';
      const car = this.make(kind, PAINTS[n % PAINTS.length]);
      // random road start
      const L = this.L, horizontal = R() < 0.5;
      const i = Math.floor(R() * L.N), j = Math.floor(R() * (L.N + 1));
      const dir = horizontal ? { x: R() < 0.5 ? 1 : -1, z: 0 } : { x: 0, z: R() < 0.5 ? 1 : -1 };
      let ii = horizontal ? (dir.x > 0 ? i : i + 1) : j, jj = horizontal ? j : (dir.z > 0 ? i : i + 1);
      car.ai = { i: ii, j: jj, dir, phase: 'road', t: R() * 0.8, seg: null, speedMax: 9 + R() * 5, wait: 0, honk: 0, stunned: 0 };
      this.planRoad(car);
      this.list.push(car);
    }
  }
  make(kind, paint) {
    const s = SPECS[kind], mesh = this.templates[kind].clone(true);
    mesh.traverse(o => { if (o.isMesh && o.material.name === 'Deep lacquer') { o.material = o.material.clone(); o.material.color.setHex(paint); o.material.metalness = 0.6; o.material.roughness = 0.28; } });
    const group = new THREE.Group(); group.add(mesh);
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#fff3d6', 0.12), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    head.scale.setScalar(kind === 'bike' ? 1.6 : 2.4); head.position.set(0, 0.75, s.len / 2 + 0.1);
    const tail = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#ff2233', 0.12), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    tail.scale.setScalar(1.5); tail.position.set(0, 0.85, -s.len / 2 - 0.05);
    group.add(head, tail); this.scene.add(group);
    return { kind, spec: s, group, mesh, tail, pos: group.position, heading: 0, vel: new V(), speed: 0, ai: null, driven: false, lean: 0 };
  }
  addParked(kind, pos, heading, paint) { const c = this.make(kind, paint); c.pos.copy(pos); c.heading = heading; c.group.rotation.y = heading; this.list.push(c); return c; }

  planRoad(car) {
    const a = car.ai, L = this.L;
    if (a.i + a.dir.x < 0 || a.i + a.dir.x > L.N || a.j + a.dir.z < 0 || a.j + a.dir.z > L.N) { a.dir = nextDirs(L, a.i, a.j, a.dir)[0]; }
    const s = segmentFor(L, a.i, a.j, a.dir);
    a.seg = { type: 'line', p0: s.from, p2: s.to, len: s.from.distanceTo(s.to) }; a.phase = 'road';
  }
  planTurn(car) {
    const a = car.ai, L = this.L;
    const ni = a.i + a.dir.x, nj = a.j + a.dir.z;
    const opts = nextDirs(L, ni, nj, a.dir); const straight = opts.find(d => d.x === a.dir.x && d.z === a.dir.z);
    const nd = straight && Math.random() < 0.55 ? straight : opts[Math.floor(Math.random() * opts.length)];
    const p0 = a.seg.p2.clone(), p2 = segmentFor(L, ni, nj, nd).from, p1 = turnControl(p0, a.dir, p2, nd);
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    a.seg = { type: 'curve', curve, len: curve.getLength() || 1, key: `${ni},${nj}` };
    a.next = { i: ni, j: nj, dir: nd }; a.phase = 'turn';
  }

  /** obstacles: [{pos, r}] for player and pedestrians. */
  update(dt, obstacles, player) {
    const eye = player?.pos;
    for (const car of this.list) {
      if (car.driven) { car.group.visible = true; continue; }
      if (eye) car.group.visible = Math.abs(car.pos.x - eye.x) + Math.abs(car.pos.z - eye.z) < 190; // cheap distance cull
      if (!car.ai) { this.settle(car, dt); continue; }
      const a = car.ai;
      // look ahead for obstacles
      const fwd = new V(Math.sin(car.heading), 0, Math.cos(car.heading));
      let limit = a.phase === 'turn' ? 6.5 : a.speedMax;
      const look = 5 + car.speed * 0.9;
      let blockedBy = null;
      for (const o of obstacles) {
        const d = new V(o.pos.x - car.pos.x, 0, o.pos.z - car.pos.z), ahead = d.dot(fwd), lat = Math.abs(d.x * fwd.z - d.z * fwd.x);
        if (ahead > 0 && ahead < look && lat < 1.6 + (o.r || 0.4)) { limit = Math.min(limit, Math.max(0, (ahead - 3.2) * 1.5)); blockedBy = o; }
      }
      for (const c of this.list) {
        if (c === car) continue;
        const d = new V(c.pos.x - car.pos.x, 0, c.pos.z - car.pos.z), ahead = d.dot(fwd), lat = Math.abs(d.x * fwd.z - d.z * fwd.x);
        if (ahead > 0 && ahead < look + 3 && lat < 2.2) limit = Math.min(limit, Math.max(0, (ahead - 5.5) * 1.2));
      }
      if (a.stunned > 0) { a.stunned -= dt; limit = 0; }
      // intersection lock
      if (a.phase === 'road' && a.t > a.seg.len - 1.5) {
        const key = `${a.i + a.dir.x},${a.j + a.dir.z}`, holder = this.locks.get(key);
        if (holder && holder !== car && holder.ai?.phase === 'turn' && a.wait < 2.5) { limit = 0; a.wait += dt; }
      }
      if (blockedBy?.isPlayer && car.speed < 0.5) { a.honk += dt; if (a.honk > 1.4) { a.honk = -2.5; this.sfx?.('honk', car.pos); this.onHonk?.(car); } }
      car.speed += Math.max(-14 * dt, Math.min(5 * dt, limit - car.speed));
      a.t += car.speed * dt;
      if (a.t >= a.seg.len) {
        a.t -= a.seg.len; a.wait = 0;
        if (a.phase === 'road') { this.planTurn(car); this.locks.set(a.seg.key, car); }
        else { if (this.locks.get(a.seg.key) === car) this.locks.delete(a.seg.key); Object.assign(a, a.next); this.planRoad(car); }
      }
      const u = Math.min(1, a.t / a.seg.len);
      const p = a.seg.type === 'line' ? a.seg.p0.clone().lerp(a.seg.p2, u) : a.seg.curve.getPoint(u);
      const tan = a.seg.type === 'line' ? new V().subVectors(a.seg.p2, a.seg.p0) : a.seg.curve.getTangent(u);
      car.pos.set(p.x, 0, p.z); car.heading = Math.atan2(tan.x, tan.z); car.group.rotation.set(0, car.heading, 0);
      car.tail.material.opacity = car.speed < limit - 0.5 || limit < 1 ? 1 : 0.55;
    }
  }
  settle(car, dt) { // parked, abandoned or web-yanked: free physics until it comes to rest
    const airborne = car.pos.y > 0.19 || (car.vy || 0) > 0;
    if (car.vel.lengthSq() < 0.01 && !airborne && !car.spin) return;
    car.vel.multiplyScalar(Math.exp(-(airborne ? 0.3 : 2.2) * dt)); car.pos.addScaledVector(car.vel, dt);
    car.vy = (car.vy || 0) - 22 * dt; car.pos.y += car.vy * dt;
    const floor = this.L.onSidewalk(car.pos.x, car.pos.z) ? 0.18 : 0;
    if (car.pos.y <= floor) { car.pos.y = floor; if (car.vy < -4) { car.vy *= -0.3; this.onThud?.(car); } else car.vy = 0; }
    if (car.spin) { car.heading += car.spin * dt; car.spin *= Math.exp(-2.4 * dt); if (Math.abs(car.spin) < 0.02) car.spin = 0; }
    if (car.stopAt && car.pos.distanceTo(car.stopAt) < car.spec.len / 2 + 2.2) { car.vel.multiplyScalar(0.2); car.stopAt = null; } // don't run the hero over
    const hit = this.collideCar(car); if (hit > 4) { car.spin = (car.spin || 0) + (Math.random() - 0.5) * 2; this.onThud?.(car); }
    car.tilt = (car.tilt || 0) * Math.exp(-3 * dt);
    car.group.position.copy(car.pos); car.group.rotation.set(car.tilt, car.heading, car.lean || 0);
  }

  /** Web-yank: pull a vehicle toward `to` (the hero). Traffic drivers bail out first. */
  yank(car, to) {
    const d = new V(to.x - car.pos.x, 0, to.z - car.pos.z), dist = d.length(); d.normalize();
    const wasTraffic = !!car.ai; car.ai = null; car.driven = false;
    car.vel.copy(d).multiplyScalar(Math.min(24, 7 + dist * 0.75));
    car.vy = 4.5; car.spin = (Math.random() - 0.5) * 3; car.tilt = -0.25; car.stopAt = to.clone();
    return wasTraffic;
  }
  /** Best vehicle to yank: inside a narrow cone around the aim, else the closest one ahead. */
  pickTarget(from, aim, max = 42) {
    let best = null, bestScore = Infinity;
    for (const c of this.list) {
      if (c.driven) continue;
      const to = new V(c.pos.x - from.x, c.pos.y + 0.8 - from.y, c.pos.z - from.z), dist = to.length();
      if (dist > max || dist < 2.5) continue;
      const ang = Math.acos(Math.min(1, to.normalize().dot(aim)));
      if (ang > 0.45) continue;
      const score = ang * 30 + dist * 0.3;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  nearest(pos, max = 3.6) {
    let best = null, bd = max;
    for (const c of this.list) { const d = Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z) - (c.spec.len / 2 - 1); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  /** Player driving. Returns events for the game (npc hits, crashes). */
  drive(car, dt, input, npcs) {
    const s = car.spec, mv = input.readMove(), hand = input.down('Space');
    const f = new V(Math.sin(car.heading), 0, Math.cos(car.heading)), r = new V(-f.z, 0, f.x);
    let vF = car.vel.dot(f), vS = car.vel.dot(r);
    const thr = mv.y;
    if (thr > 0) vF += s.accel * thr * dt * (1 - Math.max(0, vF) / s.max);
    else if (thr < 0) vF += (vF > 0.5 ? -26 : -9) * -thr * dt;
    vF -= vF * (hand ? 1.2 : 0.18) * dt; if (Math.abs(vF) < 0.05 && !thr) vF = 0;
    vF = Math.max(-10, Math.min(s.max * (input.down('Shift') ? 1.15 : 1), vF));
    const speedK = Math.min(1, Math.abs(vF) / 7) * (1 - 0.5 * Math.min(1, Math.abs(vF) / s.max));
    car.heading -= mv.x * s.steer * speedK * Math.sign(vF || 1) * dt * (hand ? 1.6 : 1);
    vS *= Math.exp(-(hand ? 1.4 : s.grip) * dt);
    const nf = new V(Math.sin(car.heading), 0, Math.cos(car.heading)), nr = new V(-nf.z, 0, nf.x);
    car.vel.copy(nf).multiplyScalar(vF).addScaledVector(nr, vS);
    car.pos.addScaledVector(car.vel, dt);
    const ev = [];
    const crash = this.collideCar(car); if (crash > 8) ev.push({ type: 'crash', power: crash });
    car.pos.y += ((this.L.onSidewalk(car.pos.x, car.pos.z) ? 0.18 : 0) - car.pos.y) * Math.min(1, dt * 12);
    // other vehicles
    for (const c of this.list) {
      if (c === car) continue;
      const d = new V(car.pos.x - c.pos.x, 0, car.pos.z - c.pos.z), dist = d.length(), min = car.spec.radius + c.spec.radius + 0.9;
      if (dist < min && dist > 1e-3) {
        d.divideScalar(dist); car.pos.addScaledVector(d, min - dist);
        const vin = car.vel.dot(d); if (vin < 0) { car.vel.addScaledVector(d, -vin * 1.4); if (-vin > 6) ev.push({ type: 'crash', power: -vin }); }
        if (c.ai) c.ai.stunned = 2.5; else c.vel.addScaledVector(d, Math.min(8, Math.abs(vin)) * -0.6);
      }
    }
    // pedestrians
    const spd = car.vel.length();
    for (const n of npcs) if (n.alive !== false && n.state !== 'down' && Math.hypot(n.pos.x - car.pos.x, n.pos.z - car.pos.z) < car.spec.radius + 0.7) {
      if (spd > 3) ev.push({ type: 'hitnpc', npc: n, dir: car.vel.clone().normalize() });
      else n.pos.addScaledVector(new V(n.pos.x - car.pos.x, 0, n.pos.z - car.pos.z).normalize(), 0.6);
    }
    car.speed = vF;
    car.lean += ((car.kind === 'bike' ? -mv.x * Math.min(1, Math.abs(vF) / 15) * 0.45 : -vS * 0.01) - car.lean) * Math.min(1, dt * 6);
    car.group.position.copy(car.pos); car.group.rotation.set(0, car.heading, car.lean);
    car.tail.material.opacity = thr < 0 || hand ? 1 : 0.55;
    return ev;
  }
  collideCar(car) {
    const f = new V(Math.sin(car.heading), 0, Math.cos(car.heading)); let worst = 0;
    const offs = car.kind === 'bike' ? [0.6, -0.6] : [1.5, 0, -1.5];
    for (const o of offs) {
      const p = car.pos.clone().addScaledVector(f, o); p.y = 0.2; const before = p.clone();
      const hit = this.L.collide(p, car.spec.radius, 1.5);
      if (hit) {
        car.pos.add(p.sub(before));
        const n = new V(hit.nx, 0, hit.nz).normalize(), vin = car.vel.dot(n);
        if (vin < 0) { car.vel.addScaledVector(n, -vin * 1.35); worst = Math.max(worst, -vin); }
      }
    }
    return worst;
  }
}
