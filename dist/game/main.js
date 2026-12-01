import * as THREE from 'three';
import { generateLayout, buildCityMeshes, makeSky, addLights } from '../js/citygen.js';
import { loadHero, loadGLB } from '../js/hero.js';
import { createInput } from './input.js';
import { Player } from './player.js';
import { Vehicles } from './vehicles.js';
import { Crowd, LINES } from './npc.js';
import { buildWorld, PLAZAS, PARKS } from './world.js';
import { projects, districts } from '../data.js';

const $ = s => document.querySelector(s);
const V = THREE.Vector3;
const SAVE_KEY = 'ashu-city-v7';
const touch = matchMedia('(pointer: coarse)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------------------------------------------------------- save */
const save = Object.assign({ districts: [], projects: [], tokens: [], swung: 0, drove: false, roof: false, talked: 0, raceBest: 0, quality: touch ? 'low' : 'high', sound: true }, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'));
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));
if (save.qv !== 2) { save.quality = touch ? 'low' : 'medium'; save.qv = 2; } // v2 defaults: no real-time shadows unless chosen
const QUALITY = {
  low: { dpr: 0.85, npc: 18, cars: 9, shadows: false, detail: 0.5, view: 60, aa: false },
  medium: { dpr: 1.25, npc: 32, cars: 14, shadows: false, detail: 0.8, view: 80, aa: true },
  high: { dpr: 1.6, npc: 46, cars: 18, shadows: true, detail: 1, view: 95, aa: true },
};
const QL = QUALITY[save.quality] || QUALITY.medium;
const high = () => QL.shadows;

/* ---------------------------------------------------------------- audio */
let actx = null, engine = null;
function audio() { if (!actx && save.sound) { try { actx = new AudioContext(); } catch { } } return actx; }
function tone(freq, dur, type = 'sine', vol = 0.08, slide = 0) {
  const a = audio(); if (!a || !save.sound) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
}
function noise(dur, vol = 0.1, freq = 2500) {
  const a = audio(); if (!a || !save.sound) return;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  s.buffer = buf; s.connect(f).connect(g).connect(a.destination); s.start();
}
const sfx = (name, pos) => {
  if (pos && player && pos.distanceTo(player.pos) > 40) return;
  ({ thwip: () => noise(0.18, 0.25, 3200), jump: () => tone(220, 0.15, 'triangle', 0.05, 160), land: () => { noise(0.25, 0.3, 300); tone(70, 0.3, 'sine', 0.2, -30); },
     honk: () => { tone(392, 0.35, 'square', 0.04); tone(494, 0.35, 'square', 0.03); }, coin: () => { tone(988, 0.08, 'square', 0.05); setTimeout(() => tone(1319, 0.16, 'square', 0.05), 70); },
     ui: () => tone(660, 0.08, 'triangle', 0.05), crash: () => noise(0.4, 0.4, 500), win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.07), i * 110)) }[name] || (() => {}))();
};
function engineSound(on, speed = 0) {
  const a = audio(); if (!a) return;
  if (on && !engine && save.sound) { const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0.025; o.connect(f).connect(g).connect(a.destination); o.start(); engine = { o, g }; }
  if (!on && engine) { engine.o.stop(); engine = null; }
  if (engine) engine.o.frequency.setTargetAtTime(45 + Math.abs(speed) * 4.2, a.currentTime, 0.1);
}

/* ---------------------------------------------------------------- renderer & scene */
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: QL.aa, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio, QL.dpr);
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = high(); renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0d0f22, 0.0038);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1600);
const sky = makeSky(scene);
const lights = addLights(scene, { shadows: high() });
const heroLamp = new THREE.PointLight(0xffd6c0, 14, 16, 2); scene.add(heroLamp);

const L = generateLayout({ blocks: 7, block: 44, road: 16, seed: 21, plazas: PLAZAS, parks: PARKS });
const city = buildCityMeshes(L, { detail: QL.detail });
if (lights.moon.castShadow) { lights.moon.shadow.mapSize.set(1024, 1024); const c = lights.moon.shadow.camera; c.left = c.bottom = -40; c.right = c.top = 40; c.updateProjectionMatrix(); }
// soft blob shadow under the hero (cheap grounding when real-time shadows are off)
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
blob.renderOrder = 1; scene.add(blob);
scene.add(city.group);
const world = buildWorld(scene, L);
const input = createInput(canvas);
if (touch) input.bindTouch($('#touch'));

let player = null, vehicles = null, crowd = null, hero = null, driving = null;
let mode = 'loading', paused = false, panelOpen = false, intro = null;
const race = { active: false, idx: 0, t: 0 };

/* ---------------------------------------------------------------- loading */
const setLoad = (p, text) => { $('.load-bar i').style.transform = `scaleX(${p})`; if (text) $('.load-text').textContent = text; };
async function boot() {
  try {
    setLoad(0.05, 'Loading hero…');
    hero = await loadHero({ height: 1.85, onProgress: e => e.total && setLoad(0.05 + 0.6 * e.loaded / e.total) });
    player = new Player({ scene, L, hero, camera, sfx });
    setLoad(0.7, 'Starting traffic…');
    vehicles = new Vehicles({ scene, L, loadGLB, count: QL.cars, sfx });
    await vehicles.ready;
    vehicles.onHonk = car => floatText('HONK!', car.pos.clone().add(new V(0, 2.4, 0)), '#ffd23f');
    vehicles.onThud = car => { if (car.pos.distanceTo(player.pos) < 30) { sfx('crash', car.pos); floatText('THUD!', car.pos.clone().add(new V(0, 2, 0)), '#ff4b56'); } };
    // parked rides near the spawn and plazas
    const parkSpots = [[0, 'supercar', 0xe8242f], [1, 'bike', 0xffd23f], [2, 'sedan', 0x2f5bff], [4, 'supercar', 0x111318], [6, 'bike', 0x36d39a]];
    for (const [k, kind, paint] of parkSpots) {
      const p = world.plazas[k].pos; vehicles.addParked(kind, new V(p.x + L.block / 2 + 2.2, 0, p.z - 6 + (kind === 'bike' ? 3 : 0)), 0, paint);
    }
    setLoad(0.9, 'Waking up the citizens…');
    crowd = new Crowd({ scene, L, count: QL.npc }); crowd.viewDist = QL.view;
    spawn();
    setLoad(1, 'Ready');
    mode = 'menu'; $('#loader').classList.add('ready');
  } catch (err) {
    console.error(err); $('.load-text').textContent = 'Could not load the 3D city on this device. ' + (err.message || '');
  }
}
function spawn() {
  const covered = b => L.buildings.some(o => o !== b && Math.abs(o.y0 - b.h) < 0.01 && Math.abs(o.x - b.x) < 0.1 && Math.abs(o.z - b.z) < 0.1);
  const centre = L.buildings.filter(b => b.y0 === 0 && b.h > 28 && b.h < 55 && b.w > 10 && !covered(b)).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  player.spawn(new V(centre.x, centre.h + 0.5, centre.z), Math.PI);
  intro = { t: 0, from: new V(centre.x + 60, centre.h + 70, centre.z + 90) };
}

/* ---------------------------------------------------------------- HUD helpers */
let toastQ = [], toastBusy = false;
function toast(title, sub = '', kind = '') {
  toastQ.push({ title, sub, kind }); if (toastBusy) return;
  const next = () => { const t = toastQ.shift(); if (!t) { toastBusy = false; return; } toastBusy = true; const el = $('#toast'); el.className = 'toast show ' + t.kind; el.innerHTML = `<b>${esc(t.title)}</b>${t.sub ? `<span>${esc(t.sub)}</span>` : ''}`; setTimeout(() => { el.classList.remove('show'); setTimeout(next, 300); }, 2300); };
  next();
}
const floaters = [];
function floatText(text, pos, color = '#fff') { const el = document.createElement('div'); el.className = 'floater'; el.style.color = color; el.textContent = text; $('#bubbles').append(el); floaters.push({ el, pos: pos.clone(), t: 1.2 }); }
const bubblePool = [];
function project(p) { const v = p.clone().project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, ok: v.z < 1 && v.z > -1 }; }

const missions = [
  { id: 'districts', title: 'Visit all 8 districts', goal: () => districts.length, get: () => save.districts.length },
  { id: 'projects', title: 'Open 10 project terminals', goal: () => 10, get: () => save.projects.length },
  { id: 'tokens', title: 'Collect web tokens', goal: () => world.tokens.length, get: () => save.tokens.length },
  { id: 'swing', title: 'Swing 500 m', goal: () => 500, get: () => Math.floor(save.swung) },
  { id: 'drive', title: 'Borrow a car or bike', goal: () => 1, get: () => +save.drove },
  { id: 'roof', title: 'Climb a skyscraper', goal: () => 1, get: () => +save.roof },
  { id: 'talk', title: 'Talk to 5 citizens', goal: () => 5, get: () => save.talked },
  { id: 'race', title: 'Finish the web race', goal: () => 1, get: () => +(save.raceBest > 0) },
  { id: 'pull', title: 'Web-pull 3 cars (T)', goal: () => 3, get: () => save.pulled || 0 },
];
const doneBefore = new Set(missions.filter(m => m.get() >= m.goal()).map(m => m.id));
function renderMissions() {
  let done = 0;
  $('#missions ol').innerHTML = missions.map(m => { const g = m.goal(), v = Math.min(g, m.get()), ok = v >= g; if (ok) done++; return `<li class="${ok ? 'ok' : ''}"><span>${esc(m.title)}</span><em>${v}/${g}</em><i style="--p:${v / g}"></i></li>`; }).join('');
  $('#missions .m-count').textContent = `${done}/${missions.length}`;
  for (const m of missions) if (!doneBefore.has(m.id) && m.get() >= m.goal()) { doneBefore.add(m.id); toast('Mission complete', m.title, 'gold'); sfx('win'); }
  if (done === missions.length && !save.allDone) { save.allDone = true; persist(); setTimeout(() => $('#finale').hidden = false, 2600); }
}

/* ---------------------------------------------------------------- minimap */
const MAP_S = 1.5, mapSize = (L.half * 2 + 40) * MAP_S;
const mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = mapSize;
(function drawBase() {
  const g = mapBase.getContext('2d'), o = mapSize / 2, s = MAP_S;
  g.fillStyle = '#1b1e2c'; g.fillRect(0, 0, mapSize, mapSize);
  for (const b of L.blocks) { g.fillStyle = b.type === 'park' ? '#123323' : '#0c0e18'; g.fillRect(o + (b.x - b.size / 2) * s, o + (b.z - b.size / 2) * s, b.size * s, b.size * s); }
  for (const b of L.buildings) { const k = Math.min(1, b.h / 110); g.fillStyle = `rgb(${40 + k * 50},${46 + k * 54},${70 + k * 70})`; g.fillRect(o + (b.x - b.w / 2) * s, o + (b.z - b.d / 2) * s, b.w * s, b.d * s); }
  for (const p of world.plazas) { g.fillStyle = p.district.color; g.globalAlpha = 0.85; g.beginPath(); g.arc(o + p.pos.x * s, o + p.pos.z * s, 9 * s, 0, 7); g.fill(); g.globalAlpha = 1; }
})();
const mini = $('#minimap'), mg = mini.getContext('2d');
function drawMinimap() {
  const W = mini.width, H = mini.height, s = MAP_S, o = mapSize / 2, p = driving ? driving.pos : player.pos;
  mg.save(); mg.clearRect(0, 0, W, H); mg.beginPath(); mg.arc(W / 2, H / 2, W / 2 - 2, 0, 7); mg.clip();
  mg.translate(W / 2, H / 2); mg.rotate(player.camYaw); mg.scale(1.4, 1.4);
  mg.drawImage(mapBase, -(o + p.x * s), -(o + p.z * s));
  const dot = (x, z, r, c) => { mg.fillStyle = c; mg.beginPath(); mg.arc((x - p.x) * s, (z - p.z) * s, r, 0, 7); mg.fill(); };
  for (const t of world.tokens) if (!t.taken && Math.abs(t.pos.x - p.x) < 90 && Math.abs(t.pos.z - p.z) < 90) dot(t.pos.x, t.pos.z, 1.6, '#ff3348');
  for (const c of vehicles.list) if (c !== driving) dot(c.pos.x, c.pos.z, 1.8, c.ai ? '#cfd6ea' : '#36d39a');
  dot(world.race.start.x, world.race.start.z, 3, '#ffd23f');
  if (race.active) dot(world.race.rings[race.idx].x, world.race.rings[race.idx].z, 4, '#ffd23f');
  mg.restore();
  // player arrow (always up = camera forward)
  mg.save(); mg.translate(W / 2, H / 2); const rel = (driving ? -driving.heading : -player.yaw) + player.camYaw; mg.rotate(rel + Math.PI);
  mg.fillStyle = '#fff'; mg.strokeStyle = '#e8242f'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -7); mg.lineTo(5, 6); mg.lineTo(0, 3); mg.lineTo(-5, 6); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
  // north marker
  const na = player.camYaw, nr = W / 2 - 10; mg.fillStyle = '#e8242f'; mg.font = '700 11px Space Mono, monospace'; mg.textAlign = 'center'; mg.textBaseline = 'middle';
  mg.fillText('N', W / 2 + Math.sin(na) * nr, H / 2 - Math.cos(na) * nr);
}
function drawBigMap() {
  const c = $('#bigmap canvas'), g = c.getContext('2d'), size = Math.min(innerWidth, innerHeight) * 0.86;
  c.width = c.height = size; const k = size / mapSize; g.drawImage(mapBase, 0, 0, size, size);
  const to = (x, z) => [(mapSize / 2 + x * MAP_S) * k, (mapSize / 2 + z * MAP_S) * k];
  g.textAlign = 'center'; g.font = '800 15px "Barlow Condensed", sans-serif';
  for (const p of world.plazas) { const [x, y] = to(p.pos.x, p.pos.z); g.fillStyle = '#fff'; g.fillText(p.district.name.toUpperCase() + (save.districts.includes(p.district.id) ? ' ✓' : ''), x, y - 14); }
  for (const t of world.tokens) if (!t.taken) { const [x, y] = to(t.pos.x, t.pos.z); g.fillStyle = '#ff3348'; g.fillRect(x - 2, y - 2, 4, 4); }
  const [rx, ry] = to(world.race.start.x, world.race.start.z); g.fillStyle = '#ffd23f'; g.fillText('🏁 RACE', rx, ry + 4);
  const pp = driving ? driving.pos : player.pos, [px, py] = to(pp.x, pp.z);
  g.fillStyle = '#e8242f'; g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
}

/* ---------------------------------------------------------------- project panel */
function openProject(p) {
  panelOpen = true; document.exitPointerLock?.(); input.enabled = false;
  if (!save.projects.includes(p.id)) { save.projects.push(p.id); persist(); }
  const iframe = p.embed ? `<div class="pv"><iframe src="${p.url}" title="${esc(p.name)} live preview" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe></div>` : p.image ? `<div class="pv"><img src="${p.image}" alt=""></div>` : '';
  $('#panel').innerHTML = `<div class="panel-card" style="--c:${p.color}"><button class="x" aria-label="Close">✕</button>
    <p class="eb">${esc(p.category)} · ${esc(p.year)}${p.isNew ? ' · NEW' : ''}</p><h2>${esc(p.name)}</h2><p class="tg">${esc(p.tagline)}</p>
    <p>${esc(p.description)}</p><ul>${p.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
    <div class="chips">${p.stack.map(s => `<span>${esc(s)}</span>`).join('')}</div>${iframe}
    <div class="row">${p.url ? `<a class="b red" href="${p.url}" target="_blank" rel="noopener">Visit live ↗</a>` : ''}${p.source ? `<a class="b" href="${p.source}" target="_blank" rel="noopener">Source</a>` : ''}<a class="b" href="index.html#project/${p.id}" target="_blank">Full case study</a></div></div>`;
  $('#panel').hidden = false; sfx('ui'); renderMissions();
}
function closePanel() { $('#panel').hidden = true; $('#panel').innerHTML = ''; panelOpen = false; setTimeout(() => { input.enabled = true; }, 120); if (!touch) lockPointer(); }
$('#panel').addEventListener('click', e => { if (e.target.id === 'panel' || e.target.closest('.x')) closePanel(); });

/* ---------------------------------------------------------------- interactions */
let talkCool = 0, cheerCool = 0;
function interact(dt) {
  const prompts = [];
  talkCool -= dt; cheerCool -= dt;
  if (driving) {
    prompts.push(['F', Math.abs(driving.speed) < 8 ? 'Exit vehicle' : 'Slow down to exit']);
    if (input.pressed('F') && Math.abs(driving.speed) < 8) exitVehicle();
    return prompts;
  }
  const pos = player.pos, onFoot = player.state === 'ground';
  // terminals
  let term = null, td = 3.4; for (const t of world.terminals) { const d = t.pos.distanceTo(pos); if (d < td) { td = d; term = t; } }
  const nearFlag = pos.distanceTo(world.race.start) < 4.5 && !race.active;
  const npc = onFoot ? crowd.nearest(pos, 2.4) : null;
  const car = onFoot || player.state === 'air' ? vehicles.nearest(pos, 3.2) : null;
  if (term) prompts.push(['E', `Open ${term.project.name}`]);
  else if (nearFlag) prompts.push(['E', 'Start web race']);
  else if (npc) prompts.push(['E', 'Talk']);
  if (car) prompts.push(['F', `Drive ${car.kind === 'bike' ? 'bike' : car.ai ? 'car (it’s not yours…)' : 'car'}`]);
  // web-pull: aim at a car or bike and press T (or click while the mouse is captured)
  const aim = new V(); camera.getWorldDirection(aim);
  const yankable = player.state !== 'climb' && player.state !== 'wallrun' && !player.pull ? vehicles.pickTarget(camera.position, aim) : null;
  if (yankable) prompts.push(['T', `Web-pull ${yankable.kind === 'bike' ? 'bike' : 'car'}`]);
  if ((input.pressed('T') || (input.locked && input.pressed('Mouse0'))) && yankable) player.startPull(yankable);
  if (input.pressed('E')) {
    if (term) openProject(term.project);
    else if (nearFlag) startRace();
    else if (npc && talkCool <= 0) {
      talkCool = 0.6; npc.state = 'talk'; npc.t = 3.2; crowd.say(npc, LINES.talk[Math.floor(Math.random() * LINES.talk.length)], 3.4);
      if (!npc.talkedTo) { npc.talkedTo = true; save.talked++; persist(); renderMissions(); }
    }
  }
  if (input.pressed('F') && car) enterVehicle(car);
  // crowd reactions
  if (player.state === 'swing' && cheerCool <= 0 && pos.y > 6) { cheerCool = 3; crowd.cheer(pos.clone().setY(0), 18); }
  return prompts;
}
function enterVehicle(car) {
  if (car.ai) { // carjack, politely: the driver hops out and runs
    const off = new V(Math.cos(car.heading), 0, -Math.sin(car.heading)).multiplyScalar(-2.2);
    const n = crowd.spawn(crowd.blockAt(car.pos), car.pos.clone().add(off).setY(0)); n.fleeFrom = car.pos.clone(); crowd.say(n, 'Hey! My car!', 2);
    car.ai = null;
  }
  driving = car; car.driven = true; car.vel.set(0, 0, 0); car.vy = 0; car.spin = 0; car.tilt = 0; player.state = 'drive'; player.pull = null;
  hero.root.visible = car.kind === 'bike'; player.web.visible = player.web2.visible = false; // riders show on bikes, drivers sit inside cars
  player.camYaw = car.heading + Math.PI; player.camPitch = 0.2;
  if (!save.drove) { save.drove = true; persist(); renderMissions(); }
  $('#speed').hidden = false; sfx('ui');
}
function exitVehicle() {
  const car = driving, left = new V(Math.cos(car.heading), 0, -Math.sin(car.heading));
  const p = car.pos.clone().addScaledVector(left, car.kind === 'bike' ? 1.2 : 2.2); p.y = L.groundAt(p.x, p.z);
  L.collide(p, 0.45, 1.8);
  player.pos.copy(p); player.vel.set(0, 0, 0); player.state = 'ground'; player.yaw = car.heading; hero.root.visible = true;
  car.driven = false; driving = null; engineSound(false); $('#speed').hidden = true;
}
function startRace() { race.active = true; race.idx = 0; race.t = 0; world.race.ring.visible = true; world.race.ring.position.copy(world.race.rings[0]); toast('Web race!', 'Fly through 8 rings. Go go go!', 'gold'); sfx('win'); $('#race').hidden = false; }
function updateRace(dt, pos) {
  if (!race.active) return;
  race.t += dt; const target = world.race.rings[race.idx];
  $('#race').innerHTML = `<b>${race.t.toFixed(1)}s</b><span>Ring ${race.idx + 1}/${world.race.rings.length}${save.raceBest ? ` · Best ${save.raceBest.toFixed(1)}s` : ''}</span><small>${Math.round(pos.distanceTo(target))} m</small>`;
  world.race.ring.lookAt(pos.x, target.y, pos.z);
  if (pos.distanceTo(target) < 6) {
    sfx('coin'); race.idx++;
    if (race.idx >= world.race.rings.length) {
      race.active = false; world.race.ring.visible = false; $('#race').hidden = true;
      const best = !save.raceBest || race.t < save.raceBest; if (best) save.raceBest = race.t; persist(); renderMissions();
      toast(best ? 'New record!' : 'Race finished', `${race.t.toFixed(1)} seconds`, 'gold'); sfx('win');
    } else world.race.ring.position.copy(world.race.rings[race.idx]);
  }
}

/* ---------------------------------------------------------------- loop */
const clock = new THREE.Clock();
let slow = 0, frame = 0, lastSwung = 0, lastPrompt = '';
const hudCache = {};
// prompts are buttons too: tap "E Talk" / "F Drive" / "T Web-pull" on a phone
$('#prompt').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-k]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  const code = 'Key' + b.dataset.k; dispatchEvent(new KeyboardEvent('keydown', { code })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code })), 60);
});
$('#missions header').addEventListener('click', () => $('#missions').classList.toggle('min')); // tap the title to open/close
if (touch) {
  $('#missions').classList.add('min');
  document.body.classList.add('is-touch');
}
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()), time = clock.elapsedTime;
  sky.update(time);
  if (mode === 'play' && !paused && player) step(dt, time);
  else if (player) { player.updateCamera(dt); hero.mixer.update(dt); }
  renderer.render(scene, camera);
  input.endFrame();
  // adaptive resolution
  if (dt > 0.034) slow += dt; else slow = Math.max(0, slow - dt * 0.3);
  adaptQuality(dt);
}
// Auto performance: every 2 s look at the average frame time. Slow → lower resolution, then drop shadows.
// Fast → raise resolution back up to the chosen level. Never runs while the tab is hidden.
let perfAcc = 0, perfFrames = 0, perfNoted = false;
function adaptQuality(dt) {
  if (document.hidden || mode !== 'play' || paused) { perfAcc = perfFrames = 0; return; }
  perfAcc += dt; perfFrames++; if (perfAcc < 2) return;
  const avg = perfAcc / perfFrames * 1000; perfAcc = perfFrames = 0;
  if (avg > 24) {
    if (dpr > 0.7) { dpr = Math.max(0.65, dpr - 0.15); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); }
    else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; lights.moon.castShadow = false; scene.traverse(o => o.material && [].concat(o.material).forEach(m => (m.needsUpdate = true))); }
    if (!perfNoted && avg > 30) { perfNoted = true; toast('Performance mode', 'Lowered graphics to keep it smooth'); }
  } else if (avg < 13 && dpr < Math.min(devicePixelRatio, QL.dpr)) { dpr = Math.min(Math.min(devicePixelRatio, QL.dpr), dpr + 0.1); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); }
}
function step(dt, time) {
  // intro sweep
  if (intro) {
    intro.start ??= performance.now(); intro.t = (performance.now() - intro.start) / 2200; const k = 1 - Math.pow(1 - Math.min(1, intro.t), 3);
    player.update(dt, { ...input, readMove: () => ({ x: 0, y: 0 }), pressed: () => false, down: () => false, look: { x: 0, y: 0 } });
    camera.position.lerpVectors(intro.from, player.camPos, k); camera.lookAt(player.pos.clone().add(new V(0, 1.5, 0)));
    if (intro.t >= 1) { intro = null; toast('Welcome to Ashu’s city', touch ? 'Find the 8 district beams. Tap ? for controls.' : 'Find the 8 district beams. Press H for controls.'); }
  } else if (driving) {
    if (Math.abs(input.look.x) + Math.abs(input.look.y) > 0) driving.lastLook = time;
    if (time - (driving.lastLook || -9) > 1.2) player.camYaw += Math.atan2(Math.sin(driving.heading + Math.PI - player.camYaw), Math.cos(driving.heading + Math.PI - player.camYaw)) * Math.min(1, dt * 2.5);
    player.camYaw -= input.look.x * 0.0024; player.camPitch = THREE.MathUtils.clamp(player.camPitch + input.look.y * 0.0024, -0.2, 1.1);
    const ev = vehicles.drive(driving, dt, input, crowd.list);
    for (const e of ev) {
      if (e.type === 'hitnpc') { crowd.knock(e.npc, e.dir); crowd.scare(e.npc.pos, 12); player.shake = 0.4; sfx('crash'); }
      if (e.type === 'crash') { player.shake = Math.min(1, e.power / 20); sfx('crash'); }
    }
    if (Math.abs(driving.speed) > 14) crowd.scare(driving.pos, 7);
    player.pos.copy(driving.pos); player.updateCamera(dt, driving.pos, driving.spec.cam);
    engineSound(true, driving.speed);
    $('#speed b').textContent = Math.round(Math.abs(driving.speed) * 3.6);
  } else {
    player.update(dt, input);
  }
  // the web reached the car: yank it toward the hero
  if (player.pull && !player.pull.done && player.pull.t >= 0.12) {
    const car = player.pull.car; player.pull.done = true;
    const wasTraffic = vehicles.yank(car, player.pos);
    if (wasTraffic) { const n = crowd.spawn(crowd.blockAt(car.pos), car.pos.clone().add(new V(2, 0, 0)).setY(0)); n.fleeFrom = player.pos.clone(); crowd.say(n, 'My car!!', 2); }
    crowd.scare(car.pos, 10); floatText('YANK!', car.pos.clone().add(new V(0, 2.5, 0)), '#ffe14d'); player.shake = 0.25;
    save.pulled = (save.pulled || 0) + 1; persist(); renderMissions();
  }
  if (driving?.kind === 'bike') { // the hero rides the bike, leaning with it
    const c = driving, back = new V(-Math.sin(c.heading), 0, -Math.cos(c.heading));
    hero.root.position.copy(c.pos).addScaledVector(back, 0.35).add(new V(0, 0.32, 0));
    hero.root.quaternion.setFromEuler(new THREE.Euler(0.05, c.heading, c.lean, 'YXZ'));
    hero.play('sit', { fade: 0.15 }); hero.mixer.update(dt);
  }
  const pos = driving ? driving.pos : player.pos;
  // events from the player
  for (const e of player.events.splice(0)) {
    if (e === 'bigland') { crowd.cheer(pos, 14); }
    if (e === 'roof' && pos.y > 40 && !save.roof) { save.roof = true; persist(); renderMissions(); }
    if (e === 'noanchor') flashHint('Nothing to attach to. Get closer to a building.');
  }
  const swungNow = Math.floor(player.stats.swung); if (swungNow - lastSwung >= 5) { save.swung += swungNow - lastSwung; lastSwung = swungNow; persist(); renderMissions(); }

  vehicles.update(dt, [{ pos, r: 0.5, isPlayer: true }, ...crowd.list.filter(n => !L.onSidewalk(n.pos.x, n.pos.z)).map(n => ({ pos: n.pos, r: 0.4 }))], player);
  crowd.update(dt, { hero: pos, heroState: player.state, cars: vehicles.list });
  world.update(dt, time);

  // districts & tokens
  for (const p of world.plazas) if (!save.districts.includes(p.district.id) && Math.hypot(pos.x - p.pos.x, pos.z - p.pos.z) < 10) {
    save.districts.push(p.district.id); persist(); toast('District discovered', p.district.name + ' · ' + p.district.label, 'blue'); sfx('win'); renderMissions();
  }
  world.tokens.forEach((t, n) => { if (!t.taken && t.pos.distanceTo(pos.clone().add(new V(0, 1, 0))) < 2) { world.takeToken(n); save.tokens.push(n); persist(); sfx('coin'); floatText('+1 🕸', t.pos, '#ff4b56'); renderMissions(); } });
  updateRace(dt, pos);

  // light & shadows follow the player
  heroLamp.position.copy(pos).add(new V(0, 3, 2));
  if (high()) { lights.moon.position.copy(pos).add(new V(-60, 100, -40)); lights.moon.target.position.copy(pos); }

  // prompts
  const prompts = interact(dt);
  const html = prompts.map(([k, t]) => `<button type="button" data-k="${k}"><kbd>${k}</kbd>${esc(t)}</button>`).join('');
  if (html !== lastPrompt) { $('#prompt').innerHTML = html; lastPrompt = html; } // only touch the DOM when the prompt changes
  $('#prompt').hidden = !prompts.length;
  if (input.pressed('M')) toggleMap();
  if (input.pressed('H')) toggleHelp();
  if (input.pressed('Tab')) $('#missions').classList.toggle('min');
  // HUD state readout
  const st = driving ? (driving.kind === 'bike' ? 'RIDING' : 'DRIVING') : { ground: 'ON FOOT', air: 'AIRBORNE', swing: 'SWINGING', climb: 'CLIMBING', wallrun: 'WALL-RUN', zip: 'WEB ZIP' }[player.state] || '', alt = `${Math.round(pos.y)} m`;
  if (st !== hudCache.st) { $('#state').textContent = hudCache.st = st; }
  if (alt !== hudCache.alt) { $('#alt').textContent = hudCache.alt = alt; }
  updateBubbles(dt);
  if (++frame % 3 === 0) drawMinimap();
  // blob shadow on whatever is below the hero (hidden while driving a car)
  const gy = L.groundAt(pos.x, pos.z, pos.y + 0.1), hgt = pos.y - gy;
  blob.visible = !(driving && driving.kind !== 'bike') && hgt < 25; blob.position.set(pos.x, gy + 0.03, pos.z);
  blob.scale.setScalar(1 + hgt * 0.05); blob.material.opacity = 0.45 * Math.max(0, 1 - hgt / 25);
}

function updateBubbles(dt) {
  const talking = crowd.list.filter(n => n.says && n.pos.distanceTo(camera.position) < 35).slice(0, 6);
  while (bubblePool.length < talking.length) { const el = document.createElement('div'); el.className = 'bubble'; $('#bubbles').append(el); bubblePool.push(el); }
  bubblePool.forEach((el, i) => {
    const n = talking[i]; if (!n) { el.hidden = true; return; }
    const s = project(n.pos.clone().add(new V(0, 2.2, 0))); el.hidden = !s.ok; el.textContent = n.says; el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`;
  });
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.t -= dt; f.pos.y += dt * 1.5; const s = project(f.pos);
    f.el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%)`; f.el.style.opacity = Math.min(1, f.t * 2);
    if (f.t <= 0 || !s.ok) { f.el.remove(); floaters.splice(i, 1); }
  }
}
let hintT = 0;
function flashHint(t) { if (performance.now() - hintT < 2500) return; hintT = performance.now(); toast(t); }
function toggleMap(force) { const m = $('#bigmap'); m.hidden = force === undefined ? !m.hidden : !force; if (!m.hidden) drawBigMap(); }
function toggleHelp(force) { const h = $('#help'); h.hidden = force === undefined ? !h.hidden : !force; }

/* ---------------------------------------------------------------- menus */
function start() {
  if (mode !== 'menu') return;
  mode = 'play'; $('#loader').hidden = true; $('#hud').hidden = false; audio(); renderMissions();
  if (!touch) lockPointer();
}
$('#play').addEventListener('click', start);
document.addEventListener('pointerlockchange', () => {
  if (touch || mode !== 'play') return;
  const locked = document.pointerLockElement === canvas;
  if (!locked && !panelOpen) { paused = true; $('#pause').hidden = false; } else if (locked) { paused = false; $('#pause').hidden = true; }
});
$('#resume').addEventListener('click', () => { paused = false; $('#pause').hidden = true; if (!touch) lockPointer(); });
$('#pause-btn').addEventListener('click', () => { paused = true; $('#pause').hidden = false; document.exitPointerLock?.(); });
$('#q-toggle').addEventListener('click', () => { const order = ['low', 'medium', 'high']; save.quality = order[(order.indexOf(save.quality) + 1) % 3]; persist(); location.reload(); });
$('#s-toggle').addEventListener('click', e => { save.sound = !save.sound; persist(); if (!save.sound) engineSound(false); e.target.textContent = `Sound: ${save.sound ? 'on' : 'off'}`; });
$('#reset').addEventListener('click', e => { // two-step confirm inside our own UI (no browser dialog)
  const b = e.currentTarget;
  if (b.dataset.armed) { localStorage.removeItem(SAVE_KEY); location.reload(); return; }
  b.dataset.armed = '1'; b.textContent = 'Click again to erase all progress'; b.classList.add('danger');
  setTimeout(() => { delete b.dataset.armed; b.textContent = 'Reset progress'; b.classList.remove('danger'); }, 3000);
});
$('#q-toggle').textContent = `Graphics: ${save.quality} (tap to change)`; $('#s-toggle').textContent = `Sound: ${save.sound ? 'on' : 'off'}`;
$('#bigmap').addEventListener('click', () => toggleMap(false));
$('#help').addEventListener('click', e => { if (e.target.closest('.x') || e.target.id === 'help') toggleHelp(false); });
$('#map-btn').addEventListener('click', () => toggleMap());
$('#help-btn').addEventListener('click', () => toggleHelp());
$('#finale .x').addEventListener('click', () => $('#finale').hidden = true);
addEventListener('keydown', e => {
  if (e.key === 'Enter' && mode === 'menu') start();
  if (e.key === 'Escape') { if (panelOpen) closePanel(); toggleMap(false); toggleHelp(false); }
  if ((e.key === 'e' || e.key === 'E') && panelOpen) { e.stopPropagation(); closePanel(); }
}, true);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

function lockPointer() { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { } }
window.__game = { renderer, scene, bench(n) { const gl = renderer.getContext(), px = new Uint8Array(4); const t0 = performance.now(); for (let i = 0; i < n; i++) { step(1 / 60, i / 60); renderer.render(scene, camera); input.endFrame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t0) / n).toFixed(2); }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }), input, step: (dt, t) => { step(dt, t); input.endFrame(); }, get panelOpen() { return panelOpen; }, closePanel: () => closePanel(), race, missions, get player() { return player; }, get vehicles() { return vehicles; }, get crowd() { return crowd; }, world, L, save, get driving() { return driving; } }; // debug handle
boot(); loop();
