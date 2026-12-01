// Pedestrians: walk sidewalk loops, cross at crosswalks when the road is clear, react to the hero and to cars,
// can be talked to, and get knocked down (cartoon fall, then up and running) when hit by a car.
import * as THREE from 'three';

const V = THREE.Vector3;
const SKIN = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x6b4423];
const SHIRT = [0xe8242f, 0x2f5bff, 0xf5f5f5, 0x1d1f27, 0xffd23f, 0x36d39a, 0xff7ad9, 0x8a5cf6, 0xff8c42, 0x4fb3ff, 0x7a1f2b, 0x2c6e49];
const PANTS = [0x22252f, 0x2d3a5c, 0x5a4636, 0x3b3b3b, 0x1b2a41, 0x6b6b70];
const HAIR = [0x111111, 0x2b1b12, 0x4a3020, 0x1a1a1a];

export const LINES = {
  greet: ['Hey! It’s the web guy!', 'Nice swing!', 'Whoa, you can climb that?', 'Love the suit.', 'Is that Ashu?!', 'Can I get a selfie?'],
  talk: [
    'The Nexa Lab is where Ashu builds AI dev tools. Look for the blue beam.',
    'PayXa handles UPI payments for shops here. Super smooth.',
    'My daughter studies with NEC Study notes. Free unit PDFs!',
    'CodeXa HQ is hiring interns, I heard.',
    'Press Q while aiming at a building to zip to it.',
    'Hold Space in the air to swing. Let go at the bottom for a boost.',
    'Walk up to a car and press F. Just… give it back after.',
    'There are web tokens on the rooftops. Collect them all!',
    'Try the web race in the park. Beat the best time!',
    'HireLens AI won a hackathon. Smart screening, real explanations.',
    'CreaXa connects creators with brands. My cousin found a gig there.',
    'Ashu ships fast. Like, really fast.',
  ],
  scared: ['Aaah!', 'Watch it!', 'Run!', 'Not my car!', 'Hey!!'],
  cheer: ['Woohoo!', 'Yeah!!', 'Amazing!', 'Do a flip!'],
};

const MATS = new Map(); // one material per colour, shared by every citizen (fewer GPU state changes)
const mat = c => { if (!MATS.has(c)) MATS.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); return MATS.get(c); };
let PHONE_MAT = null;
function makeBody(R) {
  const pick = a => a[Math.floor(R() * a.length)];
  const skin = mat(pick(SKIN)), shirt = mat(pick(SHIRT)), pants = mat(pick(PANTS)), hairM = mat(pick(HAIR)), shoe = mat(0x15161a);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const h = 0.92 + R() * 0.16; body.scale.setScalar(h);
  const torso = new THREE.Mesh(G.torso, shirt); torso.position.y = 1.18;
  const head = new THREE.Mesh(G.head, skin); head.position.y = 1.62;
  const hair = new THREE.Mesh(R() < 0.5 ? G.hair : G.hairLong, hairM); hair.position.y = 1.66;
  const legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  legL.position.set(-0.11, 0.86, 0); legR.position.set(0.11, 0.86, 0); armL.position.set(-0.27, 1.4, 0); armR.position.set(0.27, 1.4, 0);
  for (const [grp, m, geo] of [[legL, pants, G.leg], [legR, pants, G.leg], [armL, shirt, G.arm], [armR, shirt, G.arm]]) grp.add(new THREE.Mesh(geo, m));
  for (const leg of [legL, legR]) { const s = new THREE.Mesh(G.shoe, shoe); s.position.set(0, -0.84, 0.05); leg.add(s); }
  for (const arm of [armL, armR]) { const hnd = new THREE.Mesh(G.hand, skin); hnd.position.y = -0.62; arm.add(hnd); }
  let prop = null;
  PHONE_MAT ??= new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x4fb3ff, emissiveIntensity: 0.6 });
  if (R() < 0.3) { prop = new THREE.Mesh(G.phone, PHONE_MAT); prop.position.set(0, -0.6, 0.12); armR.add(prop); }
  body.add(torso, head, hair, legL, legR, armL, armR);
  return { g, body, legL, legR, armL, armR, head, phone: !!prop };
}
const G = {};
function geos() {
  if (G.torso) return;
  G.torso = new THREE.CapsuleGeometry(0.2, 0.42, 3, 8);
  G.head = new THREE.SphereGeometry(0.15, 10, 8);
  G.hair = new THREE.SphereGeometry(0.158, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  G.hairLong = new THREE.CapsuleGeometry(0.16, 0.12, 3, 8);
  G.leg = new THREE.CapsuleGeometry(0.085, 0.62, 2, 6).translate(0, -0.42, 0);
  G.arm = new THREE.CapsuleGeometry(0.065, 0.5, 2, 6).translate(0, -0.32, 0);
  G.shoe = new THREE.BoxGeometry(0.13, 0.08, 0.26);
  G.hand = new THREE.SphereGeometry(0.06, 8, 6);
  G.phone = new THREE.BoxGeometry(0.07, 0.13, 0.015);
}

/* ---- pure path helpers (tested in Node) */
export function perimeterPoint(block, inset, u) {
  const e = block.size / 2 - inset, side = 2 * e, per = side * 4;
  u = ((u % per) + per) % per;
  const s = Math.floor(u / side), t = u - s * side;
  const pts = [[-e, -e, 1, 0], [e, -e, 0, 1], [e, e, -1, 0], [-e, e, 0, -1]][s];
  return { x: block.x + pts[0] + pts[2] * t, z: block.z + pts[1] + pts[3] * t, dir: { x: pts[2], z: pts[3] }, per, t, side };
}
export function projectToPerimeter(block, inset, x, z) {
  const e = block.size / 2 - inset, side = 2 * e;
  const lx = THREE.MathUtils.clamp(x - block.x, -e, e), lz = THREE.MathUtils.clamp(z - block.z, -e, e);
  const d = [Math.abs(lz + e), Math.abs(lx - e), Math.abs(lz - e), Math.abs(lx + e)];
  const s = d.indexOf(Math.min(...d));
  return [lx + e, side + lz + e, 2 * side + (e - lx), 3 * side + (e - lz)][s];
}

export class Crowd {
  constructor({ scene, L, count = 40, rand = Math.random }) {
    geos();
    Object.assign(this, { scene, L, R: rand });
    this.list = []; this.inset = 1.6;
    const blocks = L.blocks;
    for (let n = 0; n < count; n++) this.spawn(blocks[n % blocks.length]);
  }
  spawn(block, at) {
    const R = this.R, b = makeBody(R);
    const npc = {
      ...b, block, u: R() * 200, dir: R() < 0.5 ? 1 : -1, speed: 1.2 + R() * 0.5, pos: b.g.position, yaw: 0,
      state: 'walk', t: 0, phase: R() * 10, cool: 0, says: null, sayT: 0, waveT: 0, mood: 0, talkedTo: false,
    };
    if (at) { npc.pos.copy(at); npc.state = 'flee'; npc.t = 4; npc.fleeFrom = at.clone().add(new V(1, 0, 0)); }
    else { const p = perimeterPoint(block, this.inset, npc.u); npc.pos.set(p.x, 0.18, p.z); }
    this.scene.add(b.g); this.list.push(npc); return npc;
  }
  say(n, text, t = 2.6) { n.says = text; n.sayT = t; }
  scare(center, radius, lines = LINES.scared) {
    for (const n of this.list) {
      if (n.state === 'down' || n.state === 'getup') continue;
      if (n.pos.distanceTo(center) < radius) { n.state = 'flee'; n.t = 3 + this.R() * 2; n.fleeFrom = center.clone(); if (this.R() < 0.35) this.say(n, lines[Math.floor(this.R() * lines.length)], 1.6); }
    }
  }
  cheer(center, radius) {
    for (const n of this.list) if ((n.state === 'walk' || n.state === 'idle') && n.pos.distanceTo(center) < radius && this.R() < 0.5) {
      n.state = 'cheer'; n.t = 1.8; n.yaw = Math.atan2(center.x - n.pos.x, center.z - n.pos.z); if (this.R() < 0.4) this.say(n, LINES.cheer[Math.floor(this.R() * LINES.cheer.length)], 1.6);
    }
  }
  knock(n, dir) {
    if (n.state === 'down') return;
    n.state = 'down'; n.t = 2.6; n.knockV = dir.clone().multiplyScalar(6).setY(4); n.yaw = Math.atan2(-dir.x, -dir.z); this.say(n, 'Oof!', 1.4);
  }
  nearest(pos, max = 2.4) { let best = null, bd = max; for (const n of this.list) { const d = n.pos.distanceTo(pos); if (d < bd && n.state !== 'down') { bd = d; best = n; } } return best; }

  update(dt, { hero, heroState, cars }) {
    const L = this.L, R = this.R;
    for (const n of this.list) {
      n.phase += dt; n.cool -= dt; n.sayT -= dt; if (n.sayT <= 0) n.says = null;
      const dHero = n.pos.distanceTo(hero);
      let moveSpeed = 0, anim = 'idle';
      switch (n.state) {
        case 'walk': {
          n.u += n.dir * n.speed * dt;
          const p = perimeterPoint(n.block, this.inset, n.u);
          n.pos.x = p.x; n.pos.z = p.z; n.pos.y = 0.18; n.yaw = Math.atan2(p.dir.x * n.dir, p.dir.z * n.dir);
          moveSpeed = n.speed; anim = 'walk';
          const atEnd = n.dir > 0 ? p.t > p.side - 0.3 : p.t < 0.3;
          if (atEnd && n.cool <= 0) {
            n.cool = 4;
            if (R() < 0.35) this.startCross(n, p);
            else if (R() < 0.25) { n.state = 'idle'; n.t = 2 + R() * 4; }
          }
          if (dHero < 3.2 && heroState === 'ground' && n.cool < 3 && R() < 0.02) { n.state = 'wave'; n.t = 1.6; this.say(n, LINES.greet[Math.floor(R() * LINES.greet.length)]); n.cool = 8; }
          break;
        }
        case 'idle': n.t -= dt; if (n.t <= 0) n.state = 'walk'; if (dHero < 4) n.yaw += wrap(Math.atan2(hero.x - n.pos.x, hero.z - n.pos.z) - n.yaw) * dt * 3; break;
        case 'wave': case 'talk': case 'cheer':
          n.t -= dt; n.yaw += wrap(Math.atan2(hero.x - n.pos.x, hero.z - n.pos.z) - n.yaw) * Math.min(1, dt * 6);
          anim = n.state; if (n.t <= 0) { n.state = 'walk'; this.resync(n); } break;
        case 'wait': {
          n.t -= dt; anim = 'idle';
          if (!this.roadBusy(n.cross, cars) || n.t <= 0) { n.state = 'cross'; }
          break;
        }
        case 'cross': {
          const c = n.cross, to = new V(c.to.x - n.pos.x, 0, c.to.z - n.pos.z), d = to.length();
          const sp = n.speed * 1.25; moveSpeed = sp; anim = 'walk';
          if (d < 0.2) { n.block = c.block; n.u = projectToPerimeter(n.block, this.inset, n.pos.x, n.pos.z); n.state = 'walk'; n.cool = 3; break; }
          to.normalize(); n.pos.addScaledVector(to, Math.min(d, sp * dt)); n.yaw = Math.atan2(to.x, to.z);
          n.pos.y = L.onSidewalk(n.pos.x, n.pos.z) ? 0.18 : 0;
          break;
        }
        case 'flee': {
          n.t -= dt; const away = new V(n.pos.x - n.fleeFrom.x, 0, n.pos.z - n.fleeFrom.z); if (away.lengthSq() < 0.01) away.set(R() - 0.5, 0, R() - 0.5);
          away.normalize(); const sp = 4.6; moveSpeed = sp; anim = 'run';
          n.pos.addScaledVector(away, sp * dt); L.collide(n.pos, 0.35, 1.7); n.pos.y = L.onSidewalk(n.pos.x, n.pos.z) ? 0.18 : 0;
          n.yaw = Math.atan2(away.x, away.z);
          if (n.t <= 0) { n.block = this.blockAt(n.pos) || n.block; n.state = 'return'; }
          break;
        }
        case 'return': { // walk back onto the sidewalk loop of the current block
          const u = projectToPerimeter(n.block, this.inset, n.pos.x, n.pos.z), p = perimeterPoint(n.block, this.inset, u);
          const to = new V(p.x - n.pos.x, 0, p.z - n.pos.z), d = to.length();
          if (d < 0.3) { n.u = u; n.state = 'walk'; break; }
          to.normalize(); n.pos.addScaledVector(to, Math.min(d, 1.6 * dt)); n.yaw = Math.atan2(to.x, to.z); moveSpeed = 1.6; anim = 'walk';
          L.collide(n.pos, 0.35, 1.7); n.pos.y = L.onSidewalk(n.pos.x, n.pos.z) ? 0.18 : 0;
          break;
        }
        case 'down': {
          n.t -= dt; anim = 'down';
          if (n.knockV) { n.pos.addScaledVector(n.knockV, dt); n.knockV.y -= 18 * dt; n.knockV.x *= 0.96; n.knockV.z *= 0.96; const g = L.onSidewalk(n.pos.x, n.pos.z) ? 0.18 : 0; if (n.pos.y <= g) { n.pos.y = g; n.knockV = null; } L.collide(n.pos, 0.35, 1.7); }
          if (n.t <= 0) { n.state = 'getup'; n.t = 0.7; }
          break;
        }
        case 'getup': n.t -= dt; anim = 'getup'; if (n.t <= 0) { n.state = 'flee'; n.t = 3; n.fleeFrom = hero.clone(); } break;
      }
      // keep pedestrians from walking through the hero
      if (dHero < 0.8 && n.state !== 'down') { const push = new V(n.pos.x - hero.x, 0, n.pos.z - hero.z).normalize().multiplyScalar((0.8 - dHero)); n.pos.add(push); }
      // far citizens keep walking their routes but are not drawn or animated
      n.g.visible = dHero < (this.viewDist || 80);
      if (n.g.visible) this.pose(n, anim, moveSpeed, dt);
    }
  }
  resync(n) { n.u = projectToPerimeter(n.block, this.inset, n.pos.x, n.pos.z); }
  blockAt(p) { let best = null, bd = Infinity; for (const b of this.L.blocks) { const d = Math.max(Math.abs(p.x - b.x), Math.abs(p.z - b.z)); if (d < bd) { bd = d; best = b; } } return best; }
  startCross(n, p) {
    const L = this.L, b = n.block;
    // continue straight across the road in the current walking direction
    const dir = { x: p.dir.x * n.dir, z: p.dir.z * n.dir };
    const nb = L.blocks.find(o => o.i === b.i + Math.sign(dir.x) && o.j === b.j + Math.sign(dir.z));
    if (!nb) return;
    const to = { x: p.x + dir.x * (L.road + this.inset * 2), z: p.z + dir.z * (L.road + this.inset * 2) };
    n.cross = { from: { x: p.x, z: p.z }, to, block: nb };
    n.state = 'wait'; n.t = 5;
  }
  roadBusy(c, cars) {
    for (const car of cars) {
      const sp = Math.abs(car.speed || 0); if (sp < 1) continue;
      const mx = (c.from.x + c.to.x) / 2, mz = (c.from.z + c.to.z) / 2;
      if (Math.hypot(car.pos.x - mx, car.pos.z - mz) < 14 + sp) return true;
    }
    return false;
  }
  pose(n, anim, speed, dt) {
    const { legL, legR, armL, armR, body, g } = n;
    g.rotation.y += wrap(n.yaw - g.rotation.y) * Math.min(1, dt * 10);
    const f = anim === 'run' ? 11 : 7 * (speed / 1.4 || 1), amp = anim === 'run' ? 0.9 : anim === 'walk' ? 0.5 : 0;
    const s = Math.sin(n.phase * f);
    legL.rotation.x = s * amp; legR.rotation.x = -s * amp;
    armL.rotation.set(-s * amp * 0.8, 0, 0.08); armR.rotation.set(s * amp * 0.8, 0, -0.08);
    body.position.y = amp ? Math.abs(Math.cos(n.phase * f)) * 0.05 * amp : Math.sin(n.phase * 2) * 0.008;
    body.rotation.set(anim === 'run' ? 0.18 : 0, 0, 0);
    if (n.phone && anim === 'idle') armR.rotation.set(-1.2, 0, -0.2);
    if (anim === 'wave') { armR.rotation.set(0, 0, -2.6 + Math.sin(n.phase * 14) * 0.35); }
    if (anim === 'talk') { armR.rotation.set(-0.6 + Math.sin(n.phase * 5) * 0.3, 0, -0.2); armL.rotation.set(-0.4 + Math.cos(n.phase * 4) * 0.2, 0, 0.2); }
    if (anim === 'cheer') { armL.rotation.set(0, 0, 2.7); armR.rotation.set(0, 0, -2.7); body.position.y = Math.abs(Math.sin(n.phase * 9)) * 0.25; }
    if (anim === 'down') { body.rotation.x = -Math.PI / 2 * Math.min(1, (2.6 - n.t) / 0.25); body.position.y = 0.15; armL.rotation.set(-2.8, 0, 0.6); armR.rotation.set(-2.8, 0, -0.6); }
    if (anim === 'getup') { const k = 1 - n.t / 0.7; body.rotation.x = -Math.PI / 2 * (1 - k); }
  }
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
