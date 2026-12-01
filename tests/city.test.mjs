import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { generateLayout } from '../dist/js/citygen.js';
import { segmentFor, nextDirs, turnControl, laneOffset } from '../dist/game/vehicles.js';
import { perimeterPoint, projectToPerimeter } from '../dist/game/npc.js';
import { raycastBuildings } from '../dist/game/player.js';
import { PLAZAS, PARKS } from '../dist/game/world.js';

const L = generateLayout({ blocks: 7, block: 44, road: 16, seed: 21, plazas: PLAZAS, parks: PARKS });

test('layout is deterministic', () => {
  const B = generateLayout({ blocks: 7, block: 44, road: 16, seed: 21, plazas: PLAZAS, parks: PARKS });
  assert.deepEqual(B.buildings.map(b => [b.x, b.z, b.h]), L.buildings.map(b => [b.x, b.z, b.h]));
});

test('buildings stay inside their blocks and off the sidewalk', () => {
  for (const b of L.buildings) {
    const blk = L.blocks.find(k => Math.abs(b.x - k.x) < k.size / 2 && Math.abs(b.z - k.z) < k.size / 2);
    assert.ok(blk, 'building has a block');
    assert.ok(Math.abs(b.x - blk.x) + b.w / 2 <= blk.size / 2 - L.walk + 1e-6, 'x within buildable area');
    assert.ok(Math.abs(b.z - blk.z) + b.d / 2 <= blk.size / 2 - L.walk + 1e-6, 'z within buildable area');
  }
  assert.equal(L.blocks.filter(b => b.type === 'plaza').length, 8);
  assert.equal(L.blocks.filter(b => b.type === 'park').length, 2);
});

test('collision pushes a body out of a wall and reports the normal', () => {
  const b = L.buildings.find(x => x.y0 === 0 && x.w > 10);
  const p = new THREE.Vector3(b.x + b.w / 2 + 0.1, 1, b.z);
  const hit = L.collide(p, 0.45);
  assert.ok(hit && hit.nx > 0.9);
  assert.ok(p.x >= b.x + b.w / 2 + 0.44);
  // standing on the roof is not a wall hit
  const roof = new THREE.Vector3(b.x, b.h, b.z);
  assert.equal(L.collide(roof, 0.45)?.b === b, false);
  assert.ok(L.groundAt(b.x, b.z, b.h + 0.1) >= b.h - 1e-6);
});

test('raycast hits the first facade', () => {
  const b = L.buildings.find(x => x.y0 === 0 && x.w > 10);
  const origin = new THREE.Vector3(b.x + b.w / 2 + 6, 3, b.z), dir = new THREE.Vector3(-1, 0, 0);
  const hit = raycastBuildings(L, origin, dir, 50);
  assert.ok(hit); assert.ok(Math.abs(hit.dist - 6) < 0.01); assert.equal(hit.normal.x, 1);
});

test('traffic lanes are on the road and on the left (Indian traffic)', () => {
  const dir = { x: 1, z: 0 };
  assert.deepEqual(laneOffset(dir), { x: 0, z: -1 });
  for (let i = 0; i < L.N; i++) for (let j = 0; j <= L.N; j++) {
    const s = segmentFor(L, i, j, dir);
    for (const p of [s.from, s.to, s.from.clone().lerp(s.to, 0.5)]) assert.equal(L.onSidewalk(p.x, p.z), false);
  }
  assert.equal(nextDirs(L, 0, 0, { x: -1, z: 0 }).some(d => d.x < 0), false);
  const p0 = new THREE.Vector3(0, 0, 0), p2 = new THREE.Vector3(5, 0, 5);
  assert.deepEqual(turnControl(p0, { x: 0, z: 1 }, p2, { x: 1, z: 0 }).toArray(), [0, 0, 5]);
});

test('pedestrian loops stay on sidewalks and project back consistently', () => {
  const blk = L.blocks[10];
  for (let u = 0; u < 200; u += 3.7) {
    const p = perimeterPoint(blk, 1.6, u);
    assert.ok(L.onSidewalk(p.x, p.z));
    const back = perimeterPoint(blk, 1.6, projectToPerimeter(blk, 1.6, p.x, p.z));
    assert.ok(Math.hypot(back.x - p.x, back.z - p.z) < 1e-6);
  }
});
