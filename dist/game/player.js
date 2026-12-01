// Hero controller.
//  ground  : walk / sprint, jump
//  air     : fall, steer; Space = shoot a web and swing
//  swing   : pendulum on a rope; body hangs along the rope, left hand on the web.
//            Keep holding Space and the next web fires automatically at the top of each arc (swing chain).
//  wallrun : sprint into a wall and run straight up it (feet on the wall); vault over the roof edge at the top
//  climb   : crawl on a wall facing it (W/A/S/D), Space wall-jumps, mantle at the top
//  zip     : Q pulls you to the wall/roof you aim at
import * as THREE from 'three';
import { makeWebRope, makeWebSplat } from '../js/hero.js';

const V = THREE.Vector3, up = new V(0, 1, 0);
const GRAV = 24, RADIUS = 0.42, HEIGHT = 1.8;
const WALL_GAP = 0.24;            // climb pose: hands sit ~0.2 m in front of the body, so stand this far off the wall
const SHOT_TIME = 0.12;           // web travel time from the hand to the anchor
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Ray vs axis-aligned building boxes. Returns {point, normal, b, dist} or null. */
export function raycastBuildings(L, origin, dir, maxDist = 90) {
  let best = null;
  const end = origin.clone().addScaledVector(dir, maxDist);
  const cand = new Set([...L.near(origin.x, origin.z, 30), ...L.near((origin.x + end.x) / 2, (origin.z + end.z) / 2, maxDist / 2 + 10), ...L.near(end.x, end.z, 30)]);
  for (const b of cand) {
    const min = [b.x - b.w / 2, b.y0, b.z - b.d / 2], max = [b.x + b.w / 2, b.h, b.z + b.d / 2];
    const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
    let t0 = 0, t1 = maxDist, axis = -1, sign = 0, ok = true;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < min[i] || o[i] > max[i]) { ok = false; break; } continue; }
      let a = (min[i] - o[i]) / d[i], c = (max[i] - o[i]) / d[i], s = -1;
      if (a > c) { [a, c] = [c, a]; s = 1; }
      if (a > t0) { t0 = a; axis = i; sign = s; }
      if (c < t1) t1 = c;
      if (t0 > t1) { ok = false; break; }
    }
    if (!ok || axis < 0) continue;
    if (!best || t0 < best.dist) { const n = new V(); n.setComponent(axis, sign); best = { dist: t0, point: origin.clone().addScaledVector(dir, t0), normal: n, b }; }
  }
  return best;
}

/** Outward face normal of a building at a point on (or near) its boundary. */
function faceNormal(b, p) {
  const dx = (p.x - b.x) / (b.w / 2), dz = (p.z - b.z) / (b.d / 2);
  return Math.abs(dx) > Math.abs(dz) ? new V(Math.sign(dx), 0, 0) : new V(0, 0, Math.sign(dz));
}

export class Player {
  constructor({ scene, L, hero, camera, sfx }) {
    Object.assign(this, { scene, L, hero, camera, sfx });
    this.pos = new V(); this.vel = new V(); this.yaw = 0; this.state = 'air';
    this.camYaw = Math.PI; this.camPitch = 0.28; this.camDist = 6; this.camPos = new V();
    this.anchor = null; this.rope = 0; this.ropeTarget = 0; this.shot = null; this.chainT = 0; this.wall = null; this.zip = null;
    this.landT = 0; this.coyote = 0; this.shake = 0; this.events = [];
    this.stats = { swung: 0, climbed: false, zips: 0, swings: 0 };
    this.web = makeWebRope(); this.splat = makeWebSplat();
    this.web2 = { visible: false }; // kept for callers that hide both
    scene.add(this.web, this.splat, hero.root);
    this.q = new THREE.Quaternion(); this.tmpM = new THREE.Matrix4();
    this.pull = null;
  }
  /** Web-yank something (a vehicle): the web shoots from the hand, sticks, and tugs for ~0.7 s. */
  startPull(car) {
    this.pull = { car, t: 0 };
    const to = new V(car.pos.x - this.pos.x, 0, car.pos.z - this.pos.z); this.yaw = Math.atan2(to.x, to.z);
    this.hero.play('webshot', { restart: true, fade: 0.05 }); this.landT = 0.45; this.sfx?.('thwip');
  }
  spawn(p, yaw = 0) { this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yaw; this.camYaw = yaw + Math.PI; this.state = 'air'; this.hero.root.visible = true; }
  aimDir() { const d = new V(); this.camera.getWorldDirection(d); return d; }
  hand() { return (this.hero.hand('Left') || this.hero.root).getWorldPosition(new V()); }

  update(dt, input) {
    const L = this.L, mv = input.readMove(), sprint = input.down('Shift');
    const sens = input.touch ? 0.0045 : 0.0024;
    this.camYaw -= input.look.x * sens; this.camPitch = THREE.MathUtils.clamp(this.camPitch + input.look.y * sens, -0.6, 1.25);
    const fwd = new V(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new V().crossVectors(fwd, up).normalize();
    const wish = new V().addScaledVector(fwd, mv.y).addScaledVector(right, mv.x);
    const wishLen = Math.min(1, wish.length()); if (wishLen > 0) wish.normalize();
    const webPressed = input.pressed('Space') || input.pressed('Mouse2');
    const webHeld = input.down('Space') || input.down('Mouse2');
    this.landT = Math.max(0, this.landT - dt); this.coyote -= dt;
    if (this.pull) { this.pull.t += dt; if (this.pull.t > 0.75) this.pull = null; }
    if (input.pressed('Q') && this.state !== 'zip' && this.state !== 'drive') this.tryZip();

    // web shot in flight: attach when it arrives
    if (this.shot) {
      this.shot.t += dt;
      if (this.shot.t >= SHOT_TIME) { const s = this.shot; this.shot = null; if (this.state === 'air' && (webHeld || !s.needHold)) this.attach(s); }
    }

    switch (this.state) {
      case 'ground': {
        const speed = sprint ? 13 : 5.8;
        const k = Math.min(1, dt * (wishLen ? 9 : 14));
        this.vel.x += (wish.x * speed * wishLen - this.vel.x) * k; this.vel.z += (wish.z * speed * wishLen - this.vel.z) * k; this.vel.y = 0;
        if (wishLen > 0.05) this.yaw += wrap(Math.atan2(wish.x, wish.z) - this.yaw) * Math.min(1, dt * 12);
        if (webPressed) { this.vel.y = sprint ? 11.5 : 9.5; this.state = 'air'; this.coyote = 0.2; this.hero.play('jump', { restart: true, fade: 0.08 }); this.sfx?.('jump'); }
        this.pos.addScaledVector(this.vel, dt);
        break;
      }
      case 'air': {
        this.vel.y -= GRAV * dt;
        this.vel.x += wish.x * 8 * dt * wishLen; this.vel.z += wish.z * 8 * dt * wishLen;
        const hs = Math.hypot(this.vel.x, this.vel.z); if (hs > 34) { this.vel.x *= 34 / hs; this.vel.z *= 34 / hs; }
        if (hs > 1) this.yaw += wrap(Math.atan2(this.vel.x, this.vel.z) - this.yaw) * Math.min(1, dt * 6);
        if (!this.shot) {
          if (webPressed && this.coyote <= 0) this.trySwing(fwd, false);
          else if (webHeld && this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0 && !this.trySwing(fwd, true)) this.chainT = 0.12; } // keep looking while held
        }
        this.pos.addScaledVector(this.vel, dt);
        break;
      }
      case 'swing': this.updateSwing(dt, mv, fwd, right, webHeld); break;
      case 'climb': this.updateClimb(dt, mv, right, sprint, webPressed); break;
      case 'wallrun': this.updateWallrun(dt, mv, sprint, webPressed); break;
      case 'zip': this.updateZip(dt); break;
    }

    if (this.state === 'ground' || this.state === 'air' || this.state === 'swing') this.collideAndLand(dt, wish, sprint);
    this.animate(dt, wishLen, sprint);
    this.updateWeb(dt);
    this.updateCamera(dt);
  }

  /* ---------------- swinging */
  trySwing(fwd, auto) {
    const L = this.L, hv = new V(this.vel.x, 0, this.vel.z);
    const dir = hv.lengthSq() > 16 ? hv.normalize().lerp(fwd, auto ? 0.25 : 0.5).normalize() : fwd.clone();
    let a = null;
    for (const [ahead, rise] of [[20, 20], [26, 26], [14, 16], [32, 30], [10, 12]]) {
      const desired = this.pos.clone().addScaledVector(dir, ahead); desired.y += rise;
      const c = L.anchorNear(desired, this.pos, this.pos.y + (auto ? 4 : 7), 62);
      if (!c) continue;
      if (new V(c.x - this.pos.x, 0, c.z - this.pos.z).dot(dir) < 3) continue; // must be ahead of us
      if (L.blocked(this.pos.clone().add(new V(0, 1.6, 0)), c)) continue;
      a = c; break;
    }
    if (!a) { if (!auto) this.events.push('noanchor'); return false; }
    this.shot = { anchor: a, normal: a.b ? faceNormal(a.b, a) : up.clone(), t: 0, needHold: true };
    this.sfx?.('thwip');
    if (this.hero.state !== 'swing') this.hero.play('webshot', { restart: true, fade: 0.06 });
    return true;
  }
  attach(s) {
    // Swing assist: the web is drawn to the real anchor on the building, but the pendulum pivots over our
    // line of travel, so the arc runs along the street instead of slamming us into the wall.
    const hv = new V(this.vel.x, 0, this.vel.z), dir = hv.lengthSq() > 1 ? hv.normalize() : new V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const rel = new V(s.anchor.x - this.pos.x, 0, s.anchor.z - this.pos.z), along = rel.dot(dir);
    const lateral = rel.clone().addScaledVector(dir, -along);
    this.webAnchor = s.anchor;
    this.anchor = new V(this.pos.x + dir.x * along + lateral.x * 0.08, s.anchor.y, this.pos.z + dir.z * along + lateral.z * 0.08);
    this.state = 'swing'; this.stats.swings++;
    const d = this.pos.distanceTo(this.anchor);
    const ground = this.L.groundAt(this.pos.x, this.pos.z, this.pos.y);
    this.rope = d; this.ropeTarget = Math.min(d * 0.97, this.anchor.y - ground - 2.6); // keep the bottom of the arc off the street
    this.splat.place(this.anchor, s.normal, 1.4);
    this.hero.play('swing', { fade: 0.1 });
  }
  updateSwing(dt, mv, fwd, right, held) {
    this.vel.y -= GRAV * dt;
    const r = new V().subVectors(this.pos, this.anchor), d = r.length(), rd = r.clone().divideScalar(d || 1);
    const low = THREE.MathUtils.clamp(-rd.y, 0, 1); // 1 at the bottom of the arc
    const tangent = new V().copy(this.vel).addScaledVector(rd, -this.vel.dot(rd));
    if (tangent.lengthSq() > 0.01) tangent.normalize(); else tangent.copy(fwd);
    this.vel.addScaledVector(tangent, (2.5 + (mv.y > 0 ? 5 : 0)) * low * dt);       // pump at the bottom
    this.vel.addScaledVector(right, mv.x * 5 * dt);                                   // steer
    const sp = this.vel.length(); if (sp > 34) this.vel.multiplyScalar(34 / sp);
    this.pos.addScaledVector(this.vel, dt);
    this.rope += (this.ropeTarget - this.rope) * Math.min(1, dt * 3);
    const d2 = this.pos.distanceTo(this.anchor);
    if (d2 > this.rope) { // rope constraint (inextensible web)
      const n = new V().subVectors(this.pos, this.anchor).normalize();
      this.pos.copy(this.anchor).addScaledVector(n, this.rope);
      const radial = this.vel.dot(n); if (radial > 0) this.vel.addScaledVector(n, -radial);
    }
    this.stats.swung += sp * dt;
    const hv = new V(this.vel.x, 0, this.vel.z); if (hv.lengthSq() > 1) this.yaw += wrap(Math.atan2(hv.x, hv.z) - this.yaw) * Math.min(1, dt * 6);
    // past the bottom and rising in front of the anchor: let go and fire the next web (if still holding)
    const hdir = hv.lengthSq() > 1 ? hv.normalize() : fwd;
    const ahead = new V(this.pos.x - this.anchor.x, 0, this.pos.z - this.anchor.z).dot(hdir);
    if (!held) this.releaseSwing(true);
    else if (this.vel.y > 1 && ahead > this.rope * 0.5) { this.releaseSwing(true); this.chainT = 0.16; }
    else if (this.pos.y > this.anchor.y - 1.2) this.releaseSwing(false);
  }
  releaseSwing(boost) {
    if (this.state !== 'swing') return;
    this.state = 'air'; this.anchor = null; this.coyote = 0.12;
    if (boost) { this.vel.y = THREE.MathUtils.clamp(this.vel.y + 4, 3, 13); this.vel.x *= 1.04; this.vel.z *= 1.04; }
    this.hero.play('jump', { restart: true, fade: 0.12 });
  }

  /* ---------------- walls */
  startWall(hit, sprint) {
    const ax = Math.abs(hit.nx) >= Math.abs(hit.nz);
    this.wall = { nx: ax ? Math.sign(hit.nx) : 0, nz: ax ? 0 : Math.sign(hit.nz), b: hit.b };
    if (this.state === 'swing') this.releaseSwing(false);
    this.vel.set(0, 0, 0);
    this.state = sprint ? 'wallrun' : 'climb';
    this.hero.play(sprint ? 'run' : 'climb', { fade: 0.1 });
    this.glue(sprint ? 0.06 : WALL_GAP);
  }
  glue(gap) { const w = this.wall, b = w.b; if (w.nx) this.pos.x = b.x + w.nx * (b.w / 2 + gap); else this.pos.z = b.z + w.nz * (b.d / 2 + gap); }
  offEdge() { const w = this.wall, b = w.b; return w.nx ? Math.abs(this.pos.z - b.z) > b.d / 2 + 0.1 : Math.abs(this.pos.x - b.x) > b.w / 2 + 0.1; }
  topOut() {
    const w = this.wall;
    this.pos.set(this.pos.x - w.nx * (WALL_GAP + 0.9), w.b.h, this.pos.z - w.nz * (WALL_GAP + 0.9));
    this.state = 'ground'; this.vel.set(0, 0, 0); this.hero.play('mantle', { restart: true, fade: 0.06 }); this.landT = 0.45;
    this.stats.climbed = true; this.events.push('roof');
  }
  updateClimb(dt, mv, right, sprint, jump) {
    const w = this.wall, b = w.b, side = new V(-w.nz, 0, w.nx), s = side.dot(right) >= 0 ? 1 : -1;
    if (sprint && mv.y > 0.3) { this.state = 'wallrun'; this.hero.play('run', { fade: 0.12 }); this.glue(0.06); return; }
    this.pos.y += mv.y * 3.2 * dt; this.pos.addScaledVector(side, mv.x * s * 2.6 * dt);
    this.glue(WALL_GAP); this.yaw = Math.atan2(-w.nx, -w.nz);
    if (this.hero.actions.climb) this.hero.actions.climb.timeScale = Math.abs(mv.y) + Math.abs(mv.x) > 0.1 ? 1 : 0;
    const g = this.L.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y + 1.7 >= b.h) this.topOut();
    else if (jump) { this.vel.set(w.nx * 8, 8.5, w.nz * 8); this.state = 'air'; this.coyote = 0.15; this.yaw = Math.atan2(w.nx, w.nz); this.hero.play('jump', { restart: true }); }
    else if (this.offEdge()) { this.state = 'air'; }
    else if (this.pos.y <= g + 0.02 && mv.y < 0) { this.pos.y = g; this.state = 'ground'; }
  }
  updateWallrun(dt, mv, sprint, jump) {
    const w = this.wall, b = w.b;
    if (!sprint || mv.y < 0.3) { this.state = 'climb'; this.hero.play('climb', { fade: 0.15 }); this.glue(WALL_GAP); return; }
    this.pos.y += 10 * dt; this.glue(0.06); this.yaw = Math.atan2(-w.nx, -w.nz);
    if (this.pos.y >= b.h - 0.4) { // vault over the parapet
      this.state = 'air'; this.vel.set(-w.nx * 5, 9, -w.nz * 5); this.coyote = 0.25; this.hero.play('jump', { restart: true }); this.events.push('roof'); this.stats.climbed = true;
    } else if (jump) { this.vel.set(w.nx * 10, 10, w.nz * 10); this.state = 'air'; this.coyote = 0.15; this.yaw = Math.atan2(w.nx, w.nz); this.hero.play('jump', { restart: true }); }
    else if (this.offEdge()) this.state = 'air';
  }

  /* ---------------- zip */
  tryZip() {
    const hit = raycastBuildings(this.L, this.camera.position.clone(), this.aimDir(), 110);
    if (!hit || hit.point.distanceTo(this.pos) > 85) { this.events.push('noanchor'); return; }
    const b = hit.b; let target, roof = false;
    if (hit.normal.y > 0.5 || hit.point.y > b.h - 3) {
      roof = true; target = new V(THREE.MathUtils.clamp(hit.point.x, b.x - b.w / 2 + 1, b.x + b.w / 2 - 1), b.h, THREE.MathUtils.clamp(hit.point.z, b.z - b.d / 2 + 1, b.z + b.d / 2 - 1));
    } else target = hit.point.clone().addScaledVector(hit.normal, WALL_GAP).add(new V(0, -1.9, 0));
    if (this.state === 'swing') this.releaseSwing(false);
    this.zip = { target, roof, normal: hit.normal.clone(), b, t: 0, anchor: hit.point.clone() };
    this.state = 'zip'; this.hero.play('webshot', { restart: true, fade: 0.05 }); this.sfx?.('thwip'); this.stats.zips++;
    this.splat.place(hit.point, hit.normal, 1.2);
  }
  updateZip(dt) {
    const z = this.zip; z.t += dt; if (z.t < SHOT_TIME) return; // web travelling
    const to = new V().subVectors(z.target, this.pos), d = to.length();
    const step = Math.min(d, (26 + z.t * 34) * dt);
    this.pos.addScaledVector(to.normalize(), step); this.vel.copy(to).multiplyScalar(22); this.yaw = Math.atan2(to.x, to.z);
    if (d < 0.5 || z.t > 3) {
      if (z.roof) { this.pos.copy(z.target); this.state = 'air'; this.vel.set(to.x * 3, 6, to.z * 3); this.hero.play('jump', { restart: true }); this.events.push('roof'); }
      else { this.wall = { nx: z.normal.x, nz: z.normal.z, b: z.b }; this.state = 'climb'; this.hero.play('climb'); this.glue(WALL_GAP); }
      this.zip = null;
    }
  }

  /* ---------------- collisions */
  collideAndLand(dt, wish, sprint) {
    const L = this.L, hit = L.collide(this.pos, RADIUS, HEIGHT);
    if (hit && !hit.edge) {
      const into = -(wish.x * hit.nx + wish.z * hit.nz), vin = this.vel.x * hit.nx + this.vel.z * hit.nz;
      if (vin < 0) { this.vel.x -= hit.nx * vin; this.vel.z -= hit.nz * vin; }
      const canWall = this.pos.y < hit.b.h - 1.6 && (this.state !== 'ground' || sprint);
      if (canWall && (into > 0.45 || (this.state === 'swing' && -vin > 6))) this.startWall(hit, sprint && this.state !== 'swing');
    }
    if (this.state === 'climb' || this.state === 'wallrun') return;
    const g = L.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.state === 'ground') {
      if (this.pos.y - g > 0.7) { this.state = 'air'; this.coyote = 0.1; }
      else this.pos.y += (g - this.pos.y) * Math.min(1, dt * 20);
    } else if (this.pos.y <= g && this.vel.y <= 0) {
      const impact = -this.vel.y;
      if (this.state === 'swing') { this.state = 'air'; this.anchor = null; }
      this.pos.y = g; this.state = 'ground'; this.chainT = 0;
      if (impact > 15) { this.hero.play('landing', { restart: true, fade: 0.05 }); this.landT = 0.5; this.shake = Math.min(1, impact / 38); this.events.push('bigland'); this.sfx?.('land'); this.vel.x *= 0.25; this.vel.z *= 0.25; }
    }
    if (this.pos.y < -5) this.pos.y = 0.2;
  }

  /* ---------------- presentation */
  animate(dt, wishLen, sprint) {
    const h = this.hero; let act = h.state;
    if (this.landT <= 0) {
      if (this.state === 'ground') act = wishLen > 0.1 ? (sprint ? 'run' : 'walk') : 'idle';
      else if (this.state === 'air') act = this.shot ? 'webshot' : 'jump';
      else if (this.state === 'swing') act = 'swing';
      else if (this.state === 'climb') act = 'climb';
      else if (this.state === 'wallrun') act = 'run';
      else if (this.state === 'zip') act = this.zip?.t > 0.3 ? 'swing' : 'webshot';
    }
    h.play(act, { speed: act === 'run' ? (this.state === 'wallrun' ? 1.5 : 1.15) : act === 'walk' ? 1.2 : 1 });
    h.mixer.update(dt);
    h.root.position.copy(this.pos);
    // orientation
    const target = new THREE.Quaternion();
    if (this.state === 'swing' && this.anchor) {
      const yAxis = new V().subVectors(this.anchor, this.pos).normalize();             // body hangs along the web
      let zAxis = this.vel.clone().addScaledVector(yAxis, -this.vel.dot(yAxis));
      if (zAxis.lengthSq() < 0.01) zAxis.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      zAxis.normalize(); const xAxis = new V().crossVectors(yAxis, zAxis).normalize(); zAxis.crossVectors(xAxis, yAxis);
      target.setFromRotationMatrix(this.tmpM.makeBasis(xAxis, yAxis, zAxis));
    } else if (this.state === 'wallrun') {
      const n = new V(this.wall.nx, 0, this.wall.nz);                                   // feet on the wall, head up the building
      const zAxis = up.clone(), xAxis = new V().crossVectors(n, zAxis).normalize();
      target.setFromRotationMatrix(this.tmpM.makeBasis(xAxis, n, zAxis));
    } else {
      const pitch = this.state === 'climb' ? 0.12 : this.state === 'air' && this.vel.y < -10 ? Math.min(0.55, (-this.vel.y - 10) * 0.03) : 0;
      target.setFromEuler(new THREE.Euler(pitch, this.yaw, 0, 'YXZ'));
    }
    const snap = this.state === 'climb' || this.state === 'wallrun' ? 18 : this.state === 'swing' ? 10 : 14;
    h.root.quaternion.slerp(target, Math.min(1, dt * snap));
  }

  updateWeb(dt) {
    this.splat.tick(dt);
    const t = performance.now() / 1000;
    let target = null, reach = 1;
    if (this.shot) { target = this.shot.anchor; reach = Math.min(1, this.shot.t / SHOT_TIME); }
    else if (this.state === 'swing') target = this.webAnchor || this.anchor;
    else if (this.state === 'zip') { target = this.zip.anchor; reach = Math.min(1, this.zip.t / SHOT_TIME); }
    else if (this.pull) { target = this.pull.car.pos.clone().add(new V(0, 0.9, 0)); reach = Math.min(1, this.pull.t / SHOT_TIME); }
    if (!target) { this.web.hide(); return; }
    this.hero.root.updateMatrixWorld(true);
    this.web.set(this.hand(), target, this.camera, t, reach, reach < 1 ? 1 : 0);
  }

  updateCamera(dt, follow = this.pos, distTarget) {
    const fast = this.state === 'swing' || this.state === 'zip' || (this.state === 'air' && this.vel.length() > 12);
    const want = distTarget ?? (fast ? 8 : this.state === 'climb' || this.state === 'wallrun' ? 7 : 6);
    this.camDist += (want - this.camDist) * Math.min(1, dt * 3);
    const fov = 62 + (distTarget ? 0 : Math.min(14, Math.max(0, this.vel.length() - 8) * 0.5));
    this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix();
    const target = follow.clone().add(new V(0, 1.6, 0));
    const dir = new V(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
    let dist = this.camDist;
    const hit = raycastBuildings(this.L, target, dir, dist + 0.6);
    if (hit) dist = Math.max(1.2, hit.dist - 0.6);
    const desired = target.clone().addScaledVector(dir, dist);
    desired.y = Math.max(desired.y, this.L.groundAt(desired.x, desired.z, desired.y) + 0.4);
    this.camPos.lerp(desired, Math.min(1, dt * 14));
    if (this.camPos.distanceTo(desired) > 25) this.camPos.copy(desired);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) { this.camera.position.add(new V((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, 0)); this.shake = Math.max(0, this.shake - dt * 2.5); }
    this.camera.lookAt(target.x, target.y + 0.2, target.z);
  }
}
