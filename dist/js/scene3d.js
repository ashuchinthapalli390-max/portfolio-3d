// Homepage 3D: a "web-verse" the camera travels through as you scroll. No city here: the city only loads
// after Enter City. Woven orb webs with dewdrops, crawling spiders, comic halftone shards, red/blue rim light,
// and the hero hanging, perching, climbing and swinging between sections on proper web ropes.
import * as THREE from 'three';
import { loadHero, makeWebRope, makeWebSplat } from './hero.js';
import { glowTexture, rng } from './citygen.js';

const V = THREE.Vector3;
const clamp01 = t => Math.min(1, Math.max(0, t));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const SPACING = 46; // depth between sections

/* ------------------------------------------------------------------ builders */
export function makeOrbWeb({ R = 16, spokes = 22, seed = 1, sag = 0.9 } = {}) {
  const r = rng(seed), pts = [], dew = [], ang = [];
  for (let s = 0; s < spokes; s++) ang.push((s / spokes) * Math.PI * 2 + (r() - 0.5) * 0.12);
  const rad = a => R * (0.82 + 0.18 * Math.abs(Math.sin(a * 1.5 + seed))); // irregular frame
  // frame + spokes
  for (let s = 0; s < spokes; s++) {
    const a = ang[s], b = ang[(s + 1) % spokes], ra = rad(a), rb = rad(b);
    pts.push(0, 0, 0, Math.cos(a) * ra, Math.sin(a) * ra, 0);
    pts.push(Math.cos(a) * ra, Math.sin(a) * ra, 0, Math.cos(b) * rb, Math.sin(b) * rb, 0);
  }
  // capture spiral: sagging catenary-ish segments between neighbouring spokes
  const turns = 15, start = R * 0.12;
  let prev = null;
  for (let k = 0; k <= turns * spokes; k++) {
    const s = k % spokes, a = ang[s] + Math.floor(k / spokes) * 0, t = k / (turns * spokes);
    const rr = start + (rad(a) * 0.92 - start) * t;
    const p = [Math.cos(a) * rr, Math.sin(a) * rr, 0];
    if (prev) {
      const mx = (prev[0] + p[0]) / 2, my = (prev[1] + p[1]) / 2, ml = Math.hypot(mx, my) || 1, k2 = 1 - (1 - sag) * 0.9;
      const m = [mx / ml * ml * k2, my / ml * ml * k2, 0];
      pts.push(...prev, ...m, ...m, ...p);
      if (r() < 0.35) dew.push(new V(...m));
    }
    prev = p;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }));
  const dewPts = new THREE.Points(new THREE.BufferGeometry().setFromPoints(dew), new THREE.PointsMaterial({ map: glowTexture('#dfe8ff', 0.2), size: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const g = new THREE.Group(); g.add(line, dewPts); g.userData = { R, spokes: ang.map(a => ({ a, r: rad(a) })), count: pts.length / 3 };
  line.frustumCulled = dewPts.frustumCulled = false;
  return g;
}

const SP = {}; // shared spider geometry/materials (one set for every spider)
function spiderKit(accent) {
  if (!SP.abd) {
    SP.abd = new THREE.SphereGeometry(0.5, 14, 10); SP.ceph = new THREE.SphereGeometry(0.3, 12, 8); SP.eye = new THREE.SphereGeometry(0.045, 6, 4);
    SP.stripe = new THREE.TorusGeometry(0.3, 0.05, 5, 16);
    SP.seg1 = new THREE.CylinderGeometry(0.035, 0.03, 0.55, 5).translate(0, 0.275, 0); SP.seg2 = new THREE.CylinderGeometry(0.03, 0.012, 0.8, 5).translate(0, 0.4, 0);
    SP.black = new THREE.MeshStandardMaterial({ color: 0x0b0c12, roughness: 0.3, metalness: 0.4 }); SP.eyeM = new THREE.MeshBasicMaterial({ color: 0xff3b4a });
  }
  SP['m' + accent] ??= new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.9, roughness: 0.4 });
  return SP;
}
export function makeSpider(size = 1, accent = 0xe62429) {
  const K = spiderKit(accent), g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const black = K.black, mark = K['m' + accent];
  const abd = new THREE.Mesh(K.abd, black); abd.scale.set(0.85, 0.7, 1.15); abd.position.set(0, 0.32, -0.62);
  const stripe = new THREE.Mesh(K.stripe, mark); stripe.position.set(0, 0.62, -0.62); stripe.rotation.x = Math.PI / 2; stripe.scale.set(1, 1.4, 1);
  const ceph = new THREE.Mesh(K.ceph, black); ceph.scale.set(1, 0.75, 1.1); ceph.position.set(0, 0.28, 0.05);
  for (const x of [-0.09, 0.09]) { const e = new THREE.Mesh(K.eye, K.eyeM); e.position.set(x, 0.4, 0.3); body.add(e); }
  body.add(abd, stripe, ceph);
  const legs = [], seg1 = K.seg1, seg2 = K.seg2;
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? 1 : -1, k = i % 4;
    const hip = new THREE.Group(); hip.position.set(side * 0.18, 0.28, 0.18 - k * 0.12);
    hip.rotation.y = side * (0.5 + k * 0.42) - (side > 0 ? 0 : Math.PI) + Math.PI / 2 * side * 0;
    const upper = new THREE.Mesh(seg1, black); upper.rotation.z = -side * 1.0; hip.add(upper);
    const knee = new THREE.Group(); knee.position.set(side * 0.46, 0.3, 0); hip.add(knee);
    const lower = new THREE.Mesh(seg2, black); lower.rotation.z = -side * 2.6; knee.add(lower);
    hip.userData = { side, k, base: hip.rotation.y }; legs.push(hip); body.add(hip);
  }
  g.scale.setScalar(size);
  g.walk = (t, speed = 1) => {
    legs.forEach((h, i) => { const ph = t * 9 * speed + (i % 2 ? Math.PI : 0) + h.userData.k * 0.8; h.rotation.y = h.userData.base + Math.sin(ph) * 0.28 * speed; h.rotation.z = Math.max(0, Math.cos(ph)) * 0.25 * speed * h.userData.side; });
    body.position.y = Math.abs(Math.sin(t * 9 * speed)) * 0.02;
  };
  return g;
}

function halftoneTexture(color, bg = 'rgba(0,0,0,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256); g.fillStyle = color;
  for (let y = 0; y < 256; y += 10) for (let x = (y / 10) % 2 * 5; x < 256; x += 10) {
    const d = Math.hypot(x - 128, y - 128) / 128, r = Math.max(0, 4.6 * (1 - d));
    if (r > 0.3) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function cityPortalTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const grd = g.createRadialGradient(256, 300, 20, 256, 256, 256); grd.addColorStop(0, '#3a1430'); grd.addColorStop(1, '#05060f');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  const R = rng(9);
  for (let i = 0; i < 26; i++) { // silhouette skyline with lit windows
    const w = 18 + R() * 40, h = 80 + R() * 260, x = R() * 512;
    g.fillStyle = '#0b0d1c'; g.fillRect(x, 512 - h, w, h);
    for (let wy = 512 - h + 8; wy < 500; wy += 10) for (let wx = x + 4; wx < x + w - 4; wx += 8) if (R() < 0.35) { g.fillStyle = R() < 0.85 ? '#ffcf8a' : '#8fb4ff'; g.fillRect(wx, wy, 3, 4); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ------------------------------------------------------------------ scene */
export async function createScrollScene({ canvas, sections, onProgress, reduced = false }) {
  const isMobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const Q = isMobile ? { maxDpr: 1, webs: 1, spiders: 3, shards: 10, dust: 250, streaks: false } : { maxDpr: 1.5, webs: 2, spiders: 7, shards: 20, dust: 600, streaks: true };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio, Q.maxDpr);
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x070818, 0.014);
  const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 900);

  // background: deep spider-blue to black with a red halftone sun
  const bg = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform float t;
      void main(){ float y = p.y; vec3 top = vec3(.03,.04,.12), mid = vec3(.06,.08,.26), low = vec3(.18,.02,.06);
        vec3 c = mix(low, mid, smoothstep(-.35,.15,y)); c = mix(c, top, smoothstep(.1,.8,y));
        float n = fract(sin(dot(floor(p.xy*300.),vec2(12.9898,78.233)))*43758.5453); c += step(.9975,n)*smoothstep(0.,.5,y)*.8;
        gl_FragColor = vec4(c,1.); }`,
  }));
  scene.add(bg);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: halftoneTexture('#e62429'), transparent: true, depthWrite: false, fog: false, opacity: 0.55 }));
  sun.scale.setScalar(160); scene.add(sun);

  scene.add(new THREE.HemisphereLight(0x3d5bff, 0x1a0508, 0.55));
  const key = new THREE.DirectionalLight(0xff3344, 2.2); key.position.set(-6, 4, 6); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x4d7cff, 2.6); rim.position.set(7, 3, -4); scene.add(rim, rim.target);
  const fillLight = new THREE.PointLight(0xffffff, 8, 14, 2); scene.add(fillLight);

  // ---- section shots
  const N = sections.length, depth = i => -i * SPACING;
  const R = rng(13);
  const webs = [];
  const world = new THREE.Group(); scene.add(world);
  for (let i = -1; i < N + 1; i++) {
    for (let k = 0; k < Q.webs; k++) {
      const w = makeOrbWeb({ R: 12 + R() * 12, spokes: 18 + Math.floor(R() * 10), seed: i * 7 + k + 3 });
      const side = (i + k) % 2 ? 1 : -1;
      w.position.set(side * (14 + R() * 10), -2 + R() * 14, depth(i) - 26 - R() * 18);
      w.rotation.set((R() - 0.5) * 0.5, side * -(0.4 + R() * 0.5), R() * 6);
      world.add(w); webs.push(w);
    }
  }
  // long anchor strands across the void
  const strandPts = [];
  for (let i = 0; i < 70; i++) { const z = 20 - R() * (N * SPACING + 60); strandPts.push(-60, -10 + R() * 50, z + (R() - 0.5) * 30, 60, -10 + R() * 50, z + (R() - 0.5) * 30); }
  const strands = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(strandPts, 3)), new THREE.LineBasicMaterial({ color: 0x9fb0ff, transparent: true, opacity: 0.16, depthWrite: false }));
  scene.add(strands);
  // halftone comic shards
  const shardTex = [halftoneTexture('#e62429'), halftoneTexture('#2b4bff'), halftoneTexture('#ffe14d')];
  const shards = [];
  const shardGeo = new THREE.PlaneGeometry(1, 1.3);
  for (let i = 0; i < Q.shards; i++) {
    const m = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ map: shardTex[i % 3], transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    const s = 3 + R() * 6; m.scale.set(s, s, 1);
    m.position.set((R() < 0.5 ? -1 : 1) * (9 + R() * 18), -8 + R() * 22, 10 - R() * (N * SPACING + 40)); m.rotation.set(R(), R(), R());
    m.userData.spin = (R() - 0.5) * 0.3; scene.add(m); shards.push(m);
  }
  // spiders crawling along web spokes
  const spiders = [];
  for (let i = 0; i < Q.spiders; i++) {
    const w = webs[Math.floor((i + 0.5) / Q.spiders * webs.length)], sp = makeSpider(0.45 + R() * 0.5, i % 4 === 0 ? 0x2b4bff : 0xe62429);
    w.add(sp); const spoke = w.userData.spokes[Math.floor(R() * w.userData.spokes.length)];
    spiders.push({ sp, spoke, u: R(), speed: 0.03 + R() * 0.05, dir: R() < 0.5 ? 1 : -1, pause: 0 });
  }
  // intro: a big web in front of the camera, a spider descending on a thread
  const introWeb = makeOrbWeb({ R: 22, spokes: 26, seed: 99 });
  introWeb.position.set(0, 0, 22); scene.add(introWeb);
  introWeb.children[0].material.opacity = 0.85;
  const introSpider = makeSpider(1.1); introSpider.rotation.x = Math.PI / 2; scene.add(introSpider);
  const introThread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V(), new V()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
  scene.add(introThread);
  // city portal for the Play section
  const playIdx = sections.findIndex(s => s.id === 'play');
  const portal = new THREE.Group(); portal.position.set(0, 1, depth(Math.max(0, playIdx)) - 30); scene.add(portal);
  const portalWeb = makeOrbWeb({ R: 11, spokes: 24, seed: 5 }); portalWeb.children[0].material.color.set(0xff5a66); portal.add(portalWeb);
  const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(10.2, 64), new THREE.MeshBasicMaterial({ map: cityPortalTexture(), transparent: true, opacity: 0.95 }));
  portalDisc.position.z = -0.2; portal.add(portalDisc);
  const portalRing = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.25, 12, 96), new THREE.MeshBasicMaterial({ color: 0xe62429 }));
  portal.add(portalRing);
  const portalGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#e62429', 0.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  portalGlow.scale.setScalar(34); portalGlow.position.z = -0.5; portal.add(portalGlow);

  // dust
  const dustGeo = new THREE.BufferGeometry(), dust = new Float32Array(Q.dust * 3);
  for (let i = 0; i < Q.dust; i++) dust.set([(R() - 0.5) * 60, (R() - 0.5) * 40, 20 - R() * (N * SPACING + 60)], i * 3);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.08, color: 0xffd6dc, transparent: true, opacity: 0.6, depthWrite: false })));

  // ---- hero
  let hero = null;
  const rope = makeWebRope({ width: 0.018 }), splat = makeWebSplat(); scene.add(rope, splat);
  rope.children[1].material.opacity = 0.1;
  const thread = makeWebRope({ width: 0.012 }); scene.add(thread);      // hang / perch support thread
  const perchLine = makeWebRope({ width: 0.016 }); scene.add(perchLine);
  for (const r of [thread, perchLine]) r.children[1].material.opacity = 0.08; // softer glow on support threads
  const heroP = loadHero({ height: 1.85, onProgress: e => e.total && onProgress?.(e.loaded / e.total) }).then(h => { hero = h; scene.add(h.root); h.play('idle'); return h; });

  // ---- comic section signs hanging from web threads
  function signTexture(num, label) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 200; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(14, 14, 612, 172);                       // offset shadow
    g.fillStyle = '#ffe14d'; g.fillRect(0, 0, 612, 172); g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeRect(5, 5, 602, 162);
    g.fillStyle = 'rgba(226,54,54,.35)'; for (let y = 16; y < 160; y += 14) for (let x = 440 + (y % 28 ? 7 : 0); x < 600; x += 14) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
    g.fillStyle = '#e23636'; g.font = '800 64px "Barlow Condensed", Impact, sans-serif'; g.fillText(num, 34, 112);
    g.fillStyle = '#000'; g.font = 'italic 700 92px "Barlow Condensed", Impact, sans-serif'; g.fillText(label.toUpperCase(), 128, 120);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const signs = sections.map((el, i) => {
    const grp = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.44), new THREE.MeshBasicMaterial({ map: signTexture(String(i + 1).padStart(2, '0'), el.dataset.label || el.id), transparent: true, side: THREE.DoubleSide }));
    board.position.y = -0.72; grp.add(board);
    const threads = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-2, 0, 0, -2.6, 30, 0, 2, 0, 0, 2.6, 30, 0], 3)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
    grp.add(threads); scene.add(grp); grp.userData.phase = i * 1.7; return grp;
  });
  // ---- speed streaks that appear when you scroll fast
  const streakGeo = new THREE.BufferGeometry(), streakN = 160, streakPos = new Float32Array(streakN * 6), streakSeed = [];
  for (let i = 0; i < streakN; i++) { const a = R() * Math.PI * 2, r = 2.5 + R() * 9, z = -R() * 60; streakSeed.push({ a, r, z, len: 2 + R() * 5 }); }
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  streaks.frustumCulled = false; scene.add(streaks);
  let vel = 0, velS = 0;

  /** Pose per section. side = which side the hero stands (opposite the text panel). */
  const POSES = {
    home: { pose: 'hang', side: 1 }, about: { pose: 'perch', side: 1 }, skills: { pose: 'shoot', side: 1 },
    experience: { pose: 'climb', side: 1 }, work: { pose: 'swingloop', side: 0 }, screens: { pose: 'sit', side: 0 },
    resume: { pose: 'stand', side: 1 }, play: { pose: 'dive', side: 0 }, faq: { pose: 'hang', side: -1 }, contact: { pose: 'shoot', side: 1, face: true },
  };
  let shots = [];
  function layoutShots() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), mobile = innerWidth < 820;
    shots = sections.map((el, i) => {
      const P = POSES[el.id] || POSES.about, z = depth(i);
      const sideX = mobile ? 0 : P.side * 2.5;
      const heroPos = mobile ? new V(1.2, 3.4, z - 11) : new V(sideX, -0.9, z - 7);
      if (P.side === 0 && !mobile) heroPos.set(5.5, 1.5, z - 16);
      if (P.pose === 'dive') heroPos.set(0, 4, z - 18);
      return { id: el.id, i, pose: P.pose, face: P.face, side: P.side, t: clamp01(el.offsetTop / max), hero: heroPos, cam: new V(0, 0.4, z), look: new V(0, 0.2, z - 20) };
    });
    shots[0].t = 0;
    for (let i = 1; i < shots.length; i++) if (shots[i].t <= shots[i - 1].t) shots[i].t = shots[i - 1].t + 1e-3;
    shots.forEach((s, i) => { // sign hangs on the hero's side, above and behind
      const side = s.side || 1;
      signs[i].position.copy(mobile ? new V(-1.2, 6.2, s.cam.z - 16) : new V(side * 5.2, 4.4, s.cam.z - 15));
      signs[i].userData.rest = signs[i].position.y;
    });
  }

  // ---- state
  let target = 0, prog = 0, mouse = new THREE.Vector2(), mouseS = new THREE.Vector2(), entering = 0;
  const intro = { phase: 'weave', t0: performance.now(), diveStart: 0 };
  const clock = new THREE.Clock(), up = new V(0, 1, 0), tmp = new V(), m4 = new THREE.Matrix4();
  let slow = 0, lite = false;

  function sample(p) {
    let i = 0; while (i < shots.length - 2 && p > shots[i + 1].t) i++;
    const A = shots[i], B = shots[i + 1] || A, lt = B === A ? 0 : clamp01((p - A.t) / (B.t - A.t));
    const hold = 0.45, tt = lt < hold ? 0 : ease((lt - hold) / (1 - hold));
    return { A, B, tt, lt };
  }
  function orientAlong(obj, yAxis, zHint, k) {
    const z = zHint.clone().addScaledVector(yAxis, -zHint.dot(yAxis)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize();
    const x = new V().crossVectors(yAxis, z).normalize(); z.crossVectors(x, yAxis);
    const q = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, yAxis, z));
    obj.quaternion.slerp(q, k);
  }

  function placeHero(dt, time, A, B, tt) {
    const h = hero; if (!h) return;
    const moving = tt > 0.001 && tt < 0.999;
    let pos = new V(), act = 'idle';
    rope.hide(); thread.hide(); perchLine.hide();
    if (moving) { // swing from A to B: pendulum about an anchor above the midpoint
      const a = A.hero, b = B.hero, anchor = a.clone().lerp(b, 0.5).add(new V(0, 11 + a.distanceTo(b) * 0.12, 0));
      const ra = a.clone().sub(anchor), rb = b.clone().sub(anchor), len = THREE.MathUtils.lerp(ra.length(), rb.length(), tt);
      const dir = ra.clone().normalize().lerp(rb.clone().normalize(), tt).normalize();
      const dip = Math.sin(tt * Math.PI) * 0.35; dir.y -= dip; dir.normalize();
      pos.copy(anchor).addScaledVector(dir, len);
      act = 'swing';
      orientAlong(h.root, dir.clone().negate(), b.clone().sub(a), Math.min(1, dt * 10));
      h.root.position.copy(pos);
      h.root.updateMatrixWorld(true);
      rope.set((h.hand('Left') || h.root).getWorldPosition(new V()), anchor, camera, time, tt < 0.06 ? tt / 0.06 : 1);
      if (tt < 0.08 && !splat.visible) splat.place(anchor, new V(0, -1, 0).add(camera.position.clone().sub(anchor).normalize()).normalize(), 1.4);
    } else {
      const S = tt < 0.5 ? A : B; pos.copy(S.hero);
      const toCam = camera.position.clone().sub(pos).setY(0).normalize();
      const faceYaw = Math.atan2(toCam.x, toCam.z) + (S.face ? 0 : -S.side * 0.6);
      switch (S.pose) {
        case 'hang': { // upside down on a thread, gently swaying
          const sway = Math.sin(time * 1.1) * 0.12;
          act = 'idle'; pos.y += 1.6;
          h.root.position.copy(pos); h.root.quaternion.setFromEuler(new THREE.Euler(Math.PI + sway * 0.3, faceYaw + Math.PI, sway, 'YXZ'));
          h.root.position.y += 0.2;
          thread.set(pos.clone().add(new V(0, 0.05, 0)), pos.clone().add(new V(sway * 2, 40, 0)), camera, time);
          break;
        }
        case 'perch': act = 'perch'; h.root.position.copy(pos); h.root.quaternion.setFromEuler(new THREE.Euler(0, faceYaw, 0));
          perchLine.set(pos.clone().add(new V(-30, 0.05, -6)), pos.clone().add(new V(30, 0.05, 6)), camera, time); break;
        case 'sit': act = 'sit'; h.root.position.copy(pos); h.root.quaternion.setFromEuler(new THREE.Euler(0, faceYaw, 0));
          perchLine.set(pos.clone().add(new V(-30, 0.55, -4)), pos.clone().add(new V(30, 0.55, 4)), camera, time); break;
        case 'stand': act = 'idle'; h.root.position.copy(pos); h.root.quaternion.setFromEuler(new THREE.Euler(0, faceYaw, 0));
          perchLine.set(pos.clone().add(new V(-30, 0.02, -8)), pos.clone().add(new V(30, 0.02, 8)), camera, time); break;
        case 'shoot': { act = 'webshot'; h.root.position.copy(pos); h.root.quaternion.setFromEuler(new THREE.Euler(0, faceYaw, 0));
          perchLine.set(pos.clone().add(new V(-30, 0.02, -6)), pos.clone().add(new V(30, 0.02, 6)), camera, time);
          h.root.updateMatrixWorld(true);
          const hand = (h.hand('Left') || h.root).getWorldPosition(new V()), tgt = S.face ? camera.position.clone().add(new V(-2, -1.5, -1)) : pos.clone().add(new V(-S.side * 7, 1.5, 3));
          const cyc = (time % 2.4) / 0.25; if (cyc < 4) rope.set(hand, tgt, camera, time, Math.min(1, cyc), cyc < 1 ? 1 : 0);
          break; }
        case 'climb': { act = 'climb'; h.root.position.copy(pos); h.root.quaternion.setFromEuler(new THREE.Euler(0.1, Math.PI, 0)); // back to camera, on a web wall
          if (h.actions.climb) h.actions.climb.timeScale = 0.8; break; }
        case 'swingloop': { // keeps swinging across the background while you read
          const anchor = pos.clone().add(new V(0, 12, 0)), ph = Math.sin(time * 0.9) * 0.9;
          const dir = new V(Math.sin(ph), -Math.cos(ph), 0).normalize(); const p2 = anchor.clone().addScaledVector(dir, 11);
          act = 'swing'; h.root.position.copy(p2); orientAlong(h.root, dir.clone().negate(), new V(Math.cos(time * 0.9), 0, -0.3), Math.min(1, dt * 8));
          h.root.updateMatrixWorld(true); rope.set((h.hand('Left') || h.root).getWorldPosition(new V()), anchor, camera, time);
          break; }
        case 'dive': { act = 'jump'; const k = (time * 0.35) % 1; h.root.position.copy(pos).add(new V(0, 2 - k * 3, -k * 6)); h.root.quaternion.setFromEuler(new THREE.Euler(-1.1, Math.PI, 0)); break; }
      }
    }
    if (intro.phase !== 'done') { // hero drops in on a thread during the dive
      const d = intro.phase === 'dive' ? easeOut(clamp01((performance.now() - intro.diveStart) / 2400)) : 0;
      h.root.position.y += (1 - d) * 18;
    }
    h.play(act, { speed: act === 'swing' ? 1 : 1, fade: 0.25 });
    h.mixer.update(dt);
    fillLight.position.copy(h.root.position).add(new V(1.5, 1.5, 3));
  }

  function update() {
    const dt = Math.min(0.05, clock.getDelta()), time = clock.elapsedTime;
    prog += (target - prog) * (reduced ? 1 : Math.min(1, dt * 5));
    mouseS.lerp(mouse, Math.min(1, dt * 3));
    const { A, B, tt } = sample(prog);
    const cam = A.cam.clone().lerp(B.cam, tt), look = A.look.clone().lerp(B.look, tt);
    // camera travels continuously in depth between holds, so the web-verse keeps moving
    const zFlow = THREE.MathUtils.lerp(A.cam.z, B.cam.z, sample(prog).lt);
    cam.z = THREE.MathUtils.lerp(cam.z, zFlow, 0.5); look.z = cam.z - 20;
    cam.x += mouseS.x * 0.8 + Math.sin(time * 0.25) * 0.3; cam.y += mouseS.y * 0.5 + Math.cos(time * 0.3) * 0.2;
    if (entering) { cam.lerp(portal.position.clone().add(new V(0, 0, 2)), easeOut(entering)); look.copy(portal.position).add(new V(0, 0, -30)); }

    if (intro.phase !== 'done') {
      const from = new V(0, 0, 52);
      if (intro.phase === 'weave') {
        const w = clamp01((performance.now() - intro.t0) / 2200);
        introWeb.children[0].geometry.setDrawRange(0, Math.floor(introWeb.userData.count * easeOut(w)));
        cam.copy(from); look.set(0, 0, 0);
        const drop = easeOut(clamp01((performance.now() - intro.t0 - 600) / 1800));
        introSpider.position.set(0, 26 - drop * 26, 22.4); introSpider.walk(time, 0.4);
      } else {
        const d = easeOut(clamp01((performance.now() - intro.diveStart) / 2400));
        cam.lerpVectors(from, cam, d); look.lerpVectors(new V(0, 0, 0), look, d);
        const pass = clamp01((d - 0.3) / 0.4);
        introWeb.scale.setScalar(1 + pass * 2); introWeb.children[0].material.opacity = 0.85 * (1 - pass); introWeb.children[1].material.opacity = 1 - pass;
        introSpider.position.y += pass * 2; introSpider.scale.setScalar(1.1 * (1 - pass));
        if (d >= 1) { intro.phase = 'done'; introWeb.visible = introSpider.visible = introThread.visible = false; }
      }
      introThread.geometry.setFromPoints([introSpider.position.clone().add(new V(0, 0.5, 0)), new V(introSpider.position.x, 40, introSpider.position.z)]);
    }

    camera.position.copy(cam); camera.lookAt(look);
    // scroll speed → camera roll, FOV kick and speed streaks
    velS += (vel - velS) * Math.min(1, dt * 6); vel *= Math.exp(-dt * 4);
    const baseFov = innerWidth < 820 ? 62 : 48, speed = Math.min(1, Math.abs(velS));
    camera.rotateZ(-velS * 0.05); camera.fov = baseFov + speed * 12; camera.updateProjectionMatrix();
    streaks.material.opacity = reduced || !Q.streaks ? 0 : Math.min(0.55, speed * 0.9); streaks.visible = streaks.material.opacity > 0.01;
    if (streaks.material.opacity > 0.01) {
      for (let i = 0; i < streakN; i++) {
        const s = streakSeed[i]; s.z += dt * (20 + speed * 140) * Math.sign(velS || 1); if (s.z > 4) s.z -= 64; if (s.z < -60) s.z += 64;
        const x = Math.cos(s.a) * s.r, y = Math.sin(s.a) * s.r, l = s.len * (0.5 + speed * 2);
        streakPos.set([cam.x + x, cam.y + y, cam.z + s.z, cam.x + x, cam.y + y, cam.z + s.z - l], i * 6);
      }
      streakGeo.attributes.position.needsUpdate = true;
    }
    // section signs drop in on their threads as the camera arrives, then sway
    for (const s of signs) {
      const d = Math.abs(s.position.z - cam.z), k = clamp01((48 - d) / 22), drop = reduced ? 0 : (1 - easeOut(k)) * 9;
      s.position.y = (s.userData.rest ?? 4) + drop; s.rotation.z = Math.sin(time * 1.3 + s.userData.phase) * 0.05 + velS * 0.15; s.rotation.y = Math.sin(time * 0.7 + s.userData.phase) * 0.12;
      s.visible = d < 70 && !isMobile; // phones: the page text already fills the screen
    }
    bg.position.copy(camera.position); sun.position.copy(camera.position).add(new V(-70, 30, -260));
    key.position.copy(camera.position).add(new V(-6, 4, 2)); key.target.position.copy(look);
    rim.position.copy(look).add(new V(8, 3, -6)); rim.target.position.copy(look);

    placeHero(dt, time, A, B, tt);
    splat.tick(dt);
    // only draw/animate what is near the camera (the scene is ~500 m deep; fog hides the rest anyway)
    const near = o => { const z = o.position.z - cam.z; return z < 25 && z > -120; };
    for (const w of webs) { w.visible = near(w); if (w.visible) w.rotation.z += dt * 0.004; }
    for (const s of shards) { s.visible = near(s); if (s.visible) { s.rotation.x += s.userData.spin * dt; s.rotation.y += s.userData.spin * dt * 0.7; } }
    for (const s of spiders) {
      if (!s.sp.parent.visible) continue;
      if (s.pause > 0) { s.pause -= dt; s.sp.walk(time, 0); }
      else { s.u += s.dir * s.speed * dt; if (s.u > 0.95 || s.u < 0.08) { s.dir *= -1; s.pause = 1 + Math.random() * 2; } s.sp.walk(time, 1); }
      const r = s.spoke.r * s.u; s.sp.position.set(Math.cos(s.spoke.a) * r, Math.sin(s.spoke.a) * r, 0.05);
      s.sp.rotation.set(Math.PI / 2, 0, s.spoke.a + (s.dir > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
    const pd = camera.position.distanceTo(portal.position), pv = clamp01((110 - pd) / 50); // only near the Enter City section
    portal.visible = pv > 0.01; portalDisc.material.opacity = 0.95 * pv; portalRing.material.opacity = pv; portalRing.material.transparent = true;
    portalWeb.children[0].material.opacity = 0.34 * pv;
    portalRing.rotation.z = time * 0.4; portalWeb.rotation.z = -time * 0.1; portalGlow.material.opacity = (0.45 + Math.sin(time * 2) * 0.15) * pv;
    bg.material.uniforms.t.value = time;
    renderer.render(scene, camera);
    adapt(dt);
  }
  // adaptive resolution: step the pixel ratio down when frames run long, back up when there is headroom
  let acc = 0, frames = 0;
  function adapt(dt) {
    if (document.hidden) return;
    acc += dt; frames++;
    if (acc < 1.5) return;
    const avg = acc / frames * 1000; acc = 0; frames = 0;
    let next = dpr;
    if (avg > 22) next = Math.max(0.6, dpr - 0.15);
    else if (avg < 13) next = Math.min(Math.min(devicePixelRatio, Q.maxDpr), dpr + 0.1);
    if (Math.abs(next - dpr) > 0.01) { dpr = next; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); }
  }

  let running = true;
  const loop = () => { requestAnimationFrame(loop); if (running) update(); };
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < 820 ? 62 : 48; camera.updateProjectionMatrix(); layoutShots(); }
  addEventListener('resize', resize);
  addEventListener('pointermove', e => mouse.set((e.clientX / innerWidth - 0.5) * 2, -(e.clientY / innerHeight - 0.5) * 2));
  document.addEventListener('visibilitychange', () => { running = !document.hidden; clock.getDelta(); });
  resize(); loop();
  // bench(n): run n frames synchronously and force the GPU to finish, returns ms per frame (CPU + GPU)
  const bench = n => { const gl = renderer.getContext(), px = new Uint8Array(4); const t0 = performance.now(); for (let i = 0; i < n; i++) { update(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t0) / n).toFixed(2); };
  window.__s3 = { bench, renderer, camera, scene, get hero() { return hero; }, get shots() { return shots; }, get prog() { return prog; }, jump(p) { target = prog = p; } };

  return {
    setProgress: p => { target = clamp01(p); },
    setVelocity: v => { vel = THREE.MathUtils.clamp(v, -1.5, 1.5); },
    startDive: () => { if (intro.phase === 'weave') { intro.phase = 'dive'; intro.diveStart = performance.now(); } },
    skipIntro: () => { intro.phase = 'done'; introWeb.visible = introSpider.visible = introThread.visible = false; },
    relayout: layoutShots,
    enterCity: (ms = 900) => new Promise(res => { const t0 = performance.now(); (function step() { entering = clamp01((performance.now() - t0) / ms); if (entering < 1) requestAnimationFrame(step); else res(); })(); }),
    heroReady: heroP,
    renderer,
  };
}
