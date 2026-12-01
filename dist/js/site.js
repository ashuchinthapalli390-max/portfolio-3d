import { profile, stats, projects, skills, experience, faqs, categories } from '../data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const host = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return u; } };
const WEB_SVG = '<svg class="art-web" viewBox="0 0 100 100" aria-hidden="true"><path d="M100 0L0 10M100 0L10 50M100 0L40 90M100 0L88 100M100 20Q88 18 91 1M100 42Q74 37 80 2M100 64Q60 56 68 4M100 86Q46 75 56 6M91 1Q84 14 73 9M80 2Q66 28 45 21M68 4Q48 42 18 32"/></svg>';

/* ---------------------------------------------------------------- render content */
function renderStats() {
  $('#stats').innerHTML = stats.map(s => `<div class="stat"><b data-count="${s.value}" data-suffix="${s.suffix}">0${s.suffix}</b><span>${esc(s.label)}</span></div>`).join('');
}
function renderSkills() {
  $('#skill-grid').innerHTML = skills.map((s, i) => `<article class="skill"><h3>${esc(s.title)}<i>0${i + 1}</i></h3><div class="chips">${s.items.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div></article>`).join('');
  const all = skills.flatMap(s => s.items);
  $('#marquee').innerHTML = [...all, ...all].map(x => `<span>${esc(x)}</span>`).join('');
}
function renderTimeline() {
  $('#timeline').insertAdjacentHTML('beforeend', experience.map(e => `<li class="tl-item"><span class="tl-when">${esc(e.when)}</span><h3>${esc(e.title)}</h3><span class="tl-org">${esc(e.org)}</span><p>${esc(e.text)}</p></li>`).join(''));
}
function cardHTML(p, i) {
  const live = p.url ? `<a class="btn btn-ghost" href="${p.url}" target="_blank" rel="noopener">Live ↗</a>` : '';
  const code = p.source ? `<a class="btn btn-ghost" href="${p.source}" target="_blank" rel="noopener">Code</a>` : '';
  return `<article class="card reveal-card ${p.featured ? 'feat' : ''}" style="--c:${p.color};--d:${(i % 3) * 0.08}s;--rot:${i % 2 ? 3 : -3}deg" data-cat="${esc(p.category)}" data-id="${p.id}">
    <div class="card-art">${p.image ? `<img src="${p.image}" alt="" loading="lazy">` : ''}${WEB_SVG}<span class="art-title">${esc(p.name)}</span>
      <div class="card-tags"><span class="tag">${esc(p.category)}</span></div>${p.isNew ? '<span class="burst">NEW!</span>' : ''}</div>
    <div class="card-body"><span class="card-role">${esc(p.role)} · ${esc(p.year)}</span><h3>${esc(p.name)}</h3><p>${esc(p.summary)}</p>
      <div class="chips">${p.stack.slice(0, 4).map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>
      <div class="card-actions"><button class="btn btn-red" data-open="${p.id}">Case study →</button>${live}${code}</div></div></article>`;
}
function renderWork() {
  const sorted = [...projects].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  // each project is a comic tile that gets caught on the web; the tile's web-wrap shows once it sticks
  $('#work-grid').innerHTML = sorted.map((p, i) => `<button type="button" class="tile" data-open="${p.id}" data-i="${i}" data-cat="${esc(p.category)}" style="--c:${p.color}" aria-label="${esc(p.name)}: open case study">
      <span class="tile-art">${p.image ? `<img src="${p.image}" alt="" loading="lazy">` : ''}<span class="tile-name">${esc(p.name)}</span><span class="tile-cat">${esc(p.category)}</span>${p.isNew ? '<span class="burst tile-new">NEW!</span>' : ''}</span>
      <svg class="tile-wrap" viewBox="0 0 200 140" preserveAspectRatio="none" aria-hidden="true"><path d="M-6 18 46-8M-8 44 70-10M150-8 206 30M128-10 208 56M-6 120 40 148M-8 96 66 150M156 150 206 108M134 152 208 86M20 0Q60 70 0 120M180 0Q140 70 200 120"/></svg>
    </button>`).join('');
  CATCH.data = sorted;
  $('#work-count').textContent = `(${projects.length})`;
  $('#filters').innerHTML = categories.map((c, i) => `<button class="filter" role="tab" aria-selected="${i === 0}" data-f="${esc(c)}">${esc(c)}<small>${c === 'All' ? projects.length : projects.filter(p => p.category === c).length}</small></button>`).join('');
  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('.filter'); if (!b) return;
    $$('.filter').forEach(x => x.setAttribute('aria-selected', x === b));
    const f = b.dataset.f; // highlight: matching projects glow, the rest fade back into the web
    $$('.tile').forEach(t => t.classList.toggle('dim', !(f === 'All' || t.dataset.cat === f)));
  });
}
function screenView(p) {
  if (p.image) return `<img src="${p.image}" alt="${esc(p.name)} home page" loading="lazy">`;
  return `<div class="screen-poster"><h3>${esc(p.name)}</h3><p>${esc(p.tagline)}</p>${p.embed ? '<span class="tiny">Live preview loads when centred</span>' : `<a class="btn btn-ghost btn-sm" href="${p.url}" target="_blank" rel="noopener">Open live site ↗</a>`}</div>`;
}
function renderScreens() {
  const list = projects.filter(p => (p.url && p.url !== 'https://nexa-ai.xyz') || p.id === 'nexa-ai').filter((p, i, a) => a.findIndex(q => q.url === p.url) === i);
  $('#screens-track').innerHTML = list.map(p => `<figure class="screen" style="--c:${p.color}" data-id="${p.id}">
    <div class="screen-bar"><i></i><i></i><i></i><span class="screen-url">${esc(host(p.url))}</span></div>
    <div class="screen-view">${screenView(p)}</div>
    <figcaption class="screen-cap"><b>${esc(p.name)}</b><span><button class="btn btn-ghost btn-sm" data-open="${p.id}">Details</button><a class="btn btn-red btn-sm" href="${p.url}" target="_blank" rel="noopener">Visit ↗</a></span></figcaption></figure>`).join('');
}
function renderFaq() {
  $('#faq-list').innerHTML = faqs.map((f, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(f.q)}</summary><p class="ans">${esc(f.a)}</p></details>`).join('');
  $('#faq-list').addEventListener('toggle', e => { if (e.target.open) $$('#faq-list details').forEach(d => d !== e.target && (d.open = false)); }, true);
}
function renderContactLinks() {
  const links = [
    ['✉', 'Email', profile.email, `mailto:${profile.email}`],
    ['✆', 'WhatsApp', profile.phone, profile.whatsapp],
    ['⌥', 'GitHub', profile.githubUser, profile.github],
    ['☎', 'Call', profile.phone, `tel:${profile.phone.replace(/\s/g, '')}`],
  ];
  $('#contact-links').innerHTML = links.map(([i, t, s, h]) => `<a class="clink" href="${h}" ${h.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}><i>${i}</i><span>${t}<small>${esc(s)}</small></span></a>`).join('')
    + `<button class="clink" type="button" id="copy-email"><i>⧉</i><span>Copy email<small>to clipboard</small></span></button><a class="clink" href="${profile.resume}" download><i>↓</i><span>Resume<small>PDF, 2 pages</small></span></a>`;
  $('#copy-email').addEventListener('click', async () => { try { await navigator.clipboard.writeText(profile.email); toast('Email copied ✓'); } catch { toast(profile.email); } });
}

/* ---------------------------------------------------------------- custom dropdown (no native select) */
function customSelects() {
  $$('.cselect').forEach(root => {
    const opts = root.dataset.options.split('|'), name = root.dataset.name, id = 'cs-' + name;
    root.innerHTML = `<button type="button" class="cs-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}" aria-labelledby="${root.getAttribute('aria-labelledby')} ${id}-v"><span id="${id}-v">${esc(opts[0])}</span><i></i></button>
      <ul class="cs-list" role="listbox" id="${id}" tabindex="-1" hidden>${opts.map((o, i) => `<li role="option" id="${id}-${i}" aria-selected="${i === 0}">${esc(o)}</li>`).join('')}</ul>
      <input type="hidden" name="${name}" value="${esc(opts[0])}">`;
    const btn = $('.cs-btn', root), list = $('.cs-list', root), input = $('input', root), items = $$('li', list);
    let hl = 0;
    const highlight = i => { hl = (i + items.length) % items.length; items.forEach((li, k) => li.classList.toggle('hl', k === hl)); list.setAttribute('aria-activedescendant', items[hl].id); items[hl].scrollIntoView({ block: 'nearest' }); };
    const open = () => { $$('.cselect.open').forEach(o => o !== root && o.close()); root.classList.add('open'); list.hidden = false; btn.setAttribute('aria-expanded', 'true'); highlight(items.findIndex(li => li.getAttribute('aria-selected') === 'true')); list.focus(); };
    const close = (focus = true) => { root.classList.remove('open'); list.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focus) btn.focus(); };
    root.close = () => close(false);
    const choose = i => { items.forEach((li, k) => li.setAttribute('aria-selected', k === i)); input.value = opts[i]; $('span', btn).textContent = opts[i]; close(); };
    btn.addEventListener('click', () => root.classList.contains('open') ? close() : open());
    btn.addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); } });
    list.addEventListener('click', e => { const li = e.target.closest('li'); if (li) choose(items.indexOf(li)); });
    list.addEventListener('mousemove', e => { const li = e.target.closest('li'); if (li) highlight(items.indexOf(li)); });
    list.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(hl + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(hl - 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(hl); }
      else if (e.key === 'Escape' || e.key === 'Tab') { close(e.key === 'Escape'); }
    });
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.cselect')) $$('.cselect.open').forEach(o => o.close()); });
}

/* ---------------------------------------------------------------- modal */
const modal = $('#modal');
function openProject(id, push = true) {
  const p = projects.find(x => x.id === id); if (!p) return;
  const preview = p.embed ? `<div class="m-preview"><div class="screen-bar"><i></i><i></i><i></i><span class="screen-url">${esc(host(p.url))}</span></div><div class="screen-view" style="--c:${p.color}"><iframe src="${p.url}" title="${esc(p.name)} live preview" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe></div></div>`
    : p.image ? `<div class="m-preview"><img src="${p.image}" alt="${esc(p.name)} screenshot"></div>` : '';
  $('#modal-body').innerHTML = `<div style="--c:${p.color}">
    <div class="m-hero">${WEB_SVG}<button class="m-close" aria-label="Close">✕</button>
      <p class="caption">${esc(p.category)} · ${esc(p.year)}${p.isNew ? ' · NEW' : ''}</p><h2 id="modal-title">${esc(p.name)}</h2><p class="m-tag">${esc(p.tagline)}</p></div>
    <div class="m-body"><div><h4>Overview</h4><p style="color:#d9def5">${esc(p.description)}</p><h4 style="margin-top:20px">Highlights</h4><ul>${p.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
      <div class="m-meta"><div><h4>Role</h4><p>${esc(p.role)}</p></div><div><h4>Stack</h4><div class="chips">${p.stack.map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div></div>
        <div class="btn-row" style="margin:0">${p.url ? `<a class="btn btn-red" href="${p.url}" target="_blank" rel="noopener">Visit live ↗</a>` : ''}${p.source ? `<a class="btn btn-ghost" href="${p.source}" target="_blank" rel="noopener">Source code</a>` : ''}</div></div>
      ${preview}</div></div>`;
  if (!modal.open) modal.showModal();
  if (push) history.replaceState(null, '', `#project/${p.id}`);
}
function closeModal() { if (modal.open) modal.close(); }
modal.addEventListener('close', () => { $('#modal-body').innerHTML = ''; if (location.hash.startsWith('#project/')) history.replaceState(null, '', location.pathname); });
modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.m-close')) closeModal(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) { e.preventDefault(); openProject(b.dataset.open); } });
const routeHash = () => { const m = location.hash.match(/^#project\/([\w-]+)/); if (m) openProject(m[1], false); };
addEventListener('hashchange', routeHash);

/* ---------------------------------------------------------------- toast */
let toastT;
function toast(msg) { const t = $('.toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------------------------------------------------------------- split text, reveal, counters */
function splitHeadings() {
  $$('.split').forEach(h => {
    const nodes = [...h.childNodes]; h.textContent = ''; let i = 0;
    for (const n of nodes) {
      if (n.nodeType !== 3) { h.append(n); continue; }
      n.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { h.append(' '); return; }
        const w = document.createElement('span'); w.className = 'w'; const s = document.createElement('span'); s.textContent = part; s.style.setProperty('--i', i++); w.append(s); h.append(w);
      });
    }
  });
}
function countUp(el) {
  const to = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1400;
  const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(step); };
  reduced ? (el.textContent = to + suf) : requestAnimationFrame(step);
}
function observeReveals() {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in'); io.unobserve(e.target);
      $$('[data-count]', e.target).forEach(countUp);
    }
  }, { threshold: 0.16, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .reveal-card, .tl-item, .split').forEach(el => io.observe(el));
}

/* ---------------------------------------------------------------- cursor, tilt, web splat */
function interactions() {
  if (!fine) return;
  const cur = $('.cursor');
  addEventListener('pointermove', e => {
    cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; // sits exactly on the pointer, no lag
    cur.classList.toggle('hover', !!e.target.closest('a,button,summary,.card,input,textarea,[role=option]'));
    if (reduced) return;
    const card = e.target.closest('.card, .portrait');
    $$('.tilting').forEach(c => { if (c !== card) { c.classList.remove('tilting'); c.style.transform = ''; } });
    if (card) {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.classList.add('tilting'); card.style.transform = `perspective(1000px) rotateX(${-y * 6}deg) rotateY(${x * 8}deg) translate(-3px,-3px)`;
    }
  }, { passive: true });
  addEventListener('pointerdown', e => {
    cur.classList.add('down');
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '-50 -50 100 100'); s.classList.add('splat');
    s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
    let d = ''; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; d += `M0 0L${(Math.cos(a) * 46).toFixed(1)} ${(Math.sin(a) * 46).toFixed(1)}`; }
    for (const r of [12, 22, 32, 42]) { for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI * 2, m = (k - 0.5) / 10 * Math.PI * 2; d += k ? `Q${(Math.cos(m) * r * 0.85).toFixed(1)} ${(Math.sin(m) * r * 0.85).toFixed(1)} ${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}` : `M${r} 0`; } }
    s.innerHTML = `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.6"/><circle r="5" fill="#e23636"/>`;
    document.body.append(s); setTimeout(() => s.remove(), 600);
  });
  addEventListener('pointerup', () => cur.classList.remove('down'));
  document.addEventListener('mouseleave', () => { cur.style.opacity = 0; });
  document.addEventListener('mouseenter', () => { cur.style.opacity = 1; });
}

/* ---------------------------------------------------------------- scroll-linked effects */
const sections = $$('main > section');
let scene3d = null;
function buildDots() { $('.dots').innerHTML = sections.map(s => `<a href="#${s.id}" aria-label="${s.dataset.label}"><span>${s.dataset.label}</span></a>`).join(''); }
/* Performance: every position the scroll effects need is measured once (and again on resize / filter),
   then each scroll frame only does arithmetic + style writes — no layout reads, so no forced reflows. */
const compact = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const docTop = el => { let y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; };
let M = null, screensActive = -1, lastActive = null, scrollQueued = false;
function measure() {
  const track = $('#screens-track'), screens = $$('.screen', track);
  M = {
    max: Math.max(1, document.documentElement.scrollHeight - innerHeight), vh: innerHeight, vw: innerWidth,
    secs: sections.map(s => ({ el: s, top: docTop(s), h: s.offsetHeight, h2: $$('.h2, .mega', s) })),
    tl: { el: $('#timeline'), top: docTop($('#timeline')), h: $('#timeline').offsetHeight },
    work: { top: docTop($('#work')), h: $('#work').offsetHeight },
    scr: { sec: $('#screens'), top: docTop($('#screens')), h: $('#screens').offsetHeight, track, dist: track.scrollWidth - innerWidth, items: screens.map(s => ({ el: s, cx: s.offsetLeft + s.offsetWidth / 2 })) },
  };
}
function requestScroll() { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(() => { scrollQueued = false; onScroll(); }); } }
function onScroll() {
  if (!M) measure();
  const y = scrollY, vh = M.vh, p = y / M.max;
  $('.scroll-bar i').style.setProperty('--p', p.toFixed(4));
  scene3d?.setProgress(p);
  let active = M.secs[0];
  for (const s of M.secs) {
    const top = s.top - y;
    if (top < vh * 0.45) active = s;
    const visible = top < vh * 1.2 && top + s.h > -vh * 0.2;
    if (visible || s.el.id === 'home') { // parallax position: -1 below … 0 centred … 1 above
      const c = (top + Math.min(s.h, vh) / 2 - vh / 2) / vh, v = THREE_CLAMP(-c).toFixed(2);
      if (s.sp !== v) { s.sp = v; s.el.style.setProperty('--sp', v); }
    }
  }
  if (active !== lastActive) {
    lastActive = active;
    $$('.nav-links a, .dots a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + active.el.id));
    if (document.body.classList.contains('ready')) comicSFX(active.el);
  }
  // timeline: thread fills and the spider drops with scroll
  M.tl.el.style.setProperty('--p', Math.min(1, Math.max(0, (vh * 0.7 - (M.tl.top - y)) / M.tl.h)).toFixed(3));
  updateCatch(y); // projects flying in and sticking on the web
  // screens: pinned horizontal 3D carousel on desktop; on phones it is a native swipe row (CSS)
  if (!compact) {
    const S = M.scr, top = S.top - y, sp = Math.min(1, Math.max(0, -top / (S.h - vh))), shift = sp * S.dist;
    if (top < vh && top + S.h > 0) {
      S.track.style.transform = `translate3d(${-shift}px,0,0)`;
      let best = 0, bestD = 1e9;
      S.items.forEach((it, i) => {
        const c = (it.cx - shift - M.vw / 2) / M.vw;
        if (Math.abs(c) < bestD) { bestD = Math.abs(c); best = i; }
        if (!reduced) it.el.style.transform = `rotateY(${(c * -32).toFixed(1)}deg) rotateZ(${(c * 4).toFixed(1)}deg) translateZ(${(-Math.abs(c) * 240).toFixed(0)}px)`;
      });
      if (best !== screensActive) { screensActive = best; liveScreen($$('.screen', S.track), best); }
    }
  }
}
function liveScreen(screens, idx) {
  screens.forEach((s, i) => {
    const p = projects.find(x => x.id === s.dataset.id), view = $('.screen-view', s);
    if (p.embed && i === idx && !compact) { if (!$('iframe', view)) view.innerHTML = `<iframe src="${p.url}" title="${esc(p.name)} live preview" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms" tabindex="-1"></iframe>`; }
    else if ($('iframe', view) && Math.abs(i - idx) > 1) view.innerHTML = screenView(p);
  });
}

/* ---------------------------------------------------------------- WORK: projects caught on a 3D spider web
   The section pins. As you scroll, each project is thrown in from the distance, spins through the air,
   hits the web at its own spot and STAYS there, wrapped in silk. The 3D camera follows each catch
   (pan + zoom + tilt) and the detail panel shows that project. At the end the camera pulls back to show
   the whole web full of projects; then any tile can be hovered / tapped.
   Reduced motion: everything is already caught and the web is shown whole (no pin). */
const flatWeb = reduced;
document.body.classList.toggle('webflat', flatWeb);
const WEB_W = 2400, WEB_H = 1600, SPOKES = 28;
const CATCH = { data: [], tiles: [], N: 0, landed: 0, active: -2, running: false, cur: { x: 0, y: 0, z: 0.6, rx: 0, ry: 0 }, goal: { x: 0, y: 0, z: 0.6, rx: 0, ry: 0 }, p: 0 };
let scrollVel = 0;
const rnd = (i, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = t => 1 - Math.pow(1 - t, 3);
const backOut = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function buildBigWeb() {
  const svg = $('#big-web'); svg.setAttribute('viewBox', `${-WEB_W / 2} ${-WEB_H / 2} ${WEB_W} ${WEB_H}`);
  const rx = CATCH.rx ?? 1, ry = CATCH.ry ?? 0.66, R = WEB_W / 2 - 20, ang = Array.from({ length: SPOKES }, (_, s) => s / SPOKES * Math.PI * 2 + (rnd(s, 3) - 0.5) * 0.08);
  let spokes = '', spiral = '';
  for (const a of ang) spokes += `M0 0L${(Math.cos(a) * R * rx).toFixed(0)} ${(Math.sin(a) * R * ry).toFixed(0)}`;
  for (let r = 70; r < R; r += 46 + r * 0.035) {                      // capture spiral, sagging between spokes
    for (let s = 0; s <= SPOKES; s++) {
      const a0 = ang[s % SPOKES] + (s === SPOKES ? Math.PI * 2 : 0), a1 = ang[(s + 1) % SPOKES] + (s + 1 >= SPOKES ? Math.PI * 2 : 0);
      if (s === SPOKES) break;
      const m = (a0 + a1) / 2, rr = r * (1 + (rnd(s, r) - 0.5) * 0.04);
      spiral += `${s === 0 ? 'M' : 'L'}${(Math.cos(a0) * rr * rx).toFixed(0)} ${(Math.sin(a0) * rr * ry).toFixed(0)}Q${(Math.cos(m) * rr * 0.9 * rx).toFixed(0)} ${(Math.sin(m) * rr * 0.9 * ry).toFixed(0)} ${(Math.cos(a1) * rr * rx).toFixed(0)} ${(Math.sin(a1) * rr * ry).toFixed(0)}`;
    }
  }
  svg.innerHTML = `<path class="bw-glow" d="${spokes}${spiral}"/><path class="bw-spokes" d="${spokes}"/><path class="bw-spiral" d="${spiral}"/><circle class="bw-hub" r="30"/>`;
  CATCH.ang = ang; CATCH.ry = ry;
}
function layoutCatch() {
  const tiles = $$('.tile'), N = tiles.length; CATCH.N = N;
  $('#work-total').textContent = String(N).padStart(2, '0');
  // web shape follows the screen: wide on desktop, tall on phones (so the full-web view stays readable)
  const st = $('#web-stage'), portrait = st.clientWidth / Math.max(1, st.clientHeight) < 0.95;
  CATCH.rx = portrait ? 0.5 : 1; CATCH.ry = portrait ? 1.02 : 0.66;
  $('#web-plane').classList.toggle('tall', portrait);
  buildBigWeb();
  // scatter the landing spots over the web (golden-angle spiral), each snapped onto the nearest spoke
  CATCH.tiles = tiles.map((el, i) => {
    const golden = i * 2.39996 + 0.6, r = 300 + Math.sqrt((i + 0.5) / N) * 760;
    const a = CATCH.ang?.reduce((best, s) => Math.abs(Math.atan2(Math.sin(s - golden), Math.cos(s - golden))) < Math.abs(Math.atan2(Math.sin(best - golden), Math.cos(best - golden))) ? s : best, CATCH.ang[0]) ?? golden;
    const x = Math.cos(a) * r * CATCH.rx, y = Math.sin(a) * r * CATCH.ry, rot = (rnd(i, 5) - 0.5) * 24, z = Math.round(rnd(i, 7) * 50);
    // thrown in from in front of the web, but always well inside the camera's perspective distance (1300px)
    const side = x >= 0 ? 1 : -1, from = { x: side * (380 + rnd(i, 9) * 380), y: -380 - rnd(i, 11) * 380, z: 620, spin: (rnd(i, 13) > 0.5 ? 1 : -1) * (300 + rnd(i, 17) * 300) };
    el.style.left = `${WEB_W / 2 + x}px`; el.style.top = `${WEB_H / 2 + y}px`;
    return { el, i, x, y, rot, z, from, t: -1, stuck: false };
  });
  // the area the tiles actually cover on the web (used to frame the final overview)
  const xs = CATCH.tiles.map(t => Math.abs(t.x)), ys = CATCH.tiles.map(t => t.y);
  const ts = portrait ? 1.7 : 1.5; // tiles grow in the overview (more on phones)
  CATCH.ext = { w: Math.max(...xs) * 2 + 220 * ts, top: Math.min(...ys) - 85 * ts, bottom: Math.max(...ys) + 85 * ts };
  const sec = $('#work');
  sec.style.height = flatWeb ? '' : `${Math.round(innerHeight * (1.6 + N * 0.42))}px`;
  if (flatWeb) CATCH.tiles.forEach(t => { setTile(t, 1); });
  M = null; requestScroll(); scene3d?.relayout?.();
}
function setTile(t, k) {
  if (Math.abs(k - t.t) < 0.001) return; t.t = k;
  const el = t.el;
  if (k <= 0) { el.style.opacity = 0; el.style.transform = 'translate(-50%,-50%) scale(.2)'; if (t.stuck) { t.stuck = false; el.classList.remove('stuck'); } return; }
  const f = t.from, e = ease(Math.min(1, k)), b = backOut(Math.min(1, k)), inv = 1 - e;
  const spin = f.spin * inv, sc = 1 + inv * 0.6 + (b - e) * 0.25;           // overshoot squash on impact
  el.style.opacity = Math.min(1, k * 3).toFixed(2);
  el.style.transform = `translate(-50%,-50%) translate3d(${(f.x * inv).toFixed(1)}px,${(f.y * inv).toFixed(1)}px,${(t.z + f.z * inv).toFixed(1)}px) rotateY(${(inv * 70).toFixed(1)}deg) rotate(${(t.rot + spin).toFixed(1)}deg) scale(${sc.toFixed(3)}) scale(var(--ts,1))`;
  const stuck = k >= 1;
  if (stuck !== t.stuck) {
    t.stuck = stuck; el.classList.toggle('stuck', stuck);
    if (stuck && !reduced) { const inner = $('#web-inner'); inner.classList.remove('wobble'); void inner.offsetWidth; inner.classList.add('wobble'); }
  }
}
function showDetail(i) {
  if (i === CATCH.active) return; CATCH.active = i;
  const box = $('#catch-detail');
  if (i < 0) { box.innerHTML = i === -1 ? `<p class="caption">All caught</p><h3>${CATCH.N} projects on the web</h3><p>Hover a project to read about it, or tap one for the full case study.</p>` : ''; box.classList.toggle('show', i === -1); return; }
  const p = CATCH.data[i]; if (!p) return;
  box.style.setProperty('--c', p.color);
  box.innerHTML = `<p class="caption">${esc(p.category)} · ${esc(p.year)}</p><h3>${esc(p.name)}</h3><p class="cd-tag">${esc(p.tagline)}</p><p>${esc(p.summary)}</p>
    <div class="chips">${p.stack.slice(0, 4).map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>
    <div class="btn-row"><button class="btn btn-red btn-sm" data-open="${p.id}">Case study →</button>${p.url ? `<a class="btn btn-ghost btn-sm" href="${p.url}" target="_blank" rel="noopener">Live ↗</a>` : ''}${p.source ? `<a class="btn btn-ghost btn-sm" href="${p.source}" target="_blank" rel="noopener">Code</a>` : ''}</div>`;
  box.classList.remove('show'); void box.offsetWidth; box.classList.add('show');
}
function updateCatch(y) {
  if (!M?.work || !CATCH.tiles.length) return;
  const W = M.work, vh = M.vh, vw = M.vw, top = W.top - y;
  if (!flatWeb && (top > vh || top + W.h < 0)) return;
  const N = CATCH.N, p = flatWeb ? 1 : Math.min(1, Math.max(0, -top / Math.max(1, W.h - vh)));
  CATCH.p = p;
  const flow = p * (N + 2.2) - 0.4;                                         // each tile gets ~one "slot" of scroll to fly in
  let landed = 0, focus = -1;
  CATCH.tiles.forEach(t => { const k = Math.min(1, Math.max(0, flow - t.i)); setTile(t, flatWeb ? 1 : k); if (t.t >= 1) landed++; if (k > 0 && k < 1.0001) focus = t.i; });
  if (landed !== CATCH.landed) { CATCH.landed = landed; $('#work-now').textContent = String(landed).padStart(2, '0'); }
  $('#catch-hint').classList.toggle('gone', landed > 0);
  // camera: follow the tile being caught, then pull back to show the whole web
  const overview = flatWeb || flow > N + 0.6 || focus < 0;
  const small = vw < 820, stage = $('#web-stage'), sw = stage.clientWidth, sh = stage.clientHeight, E = CATCH.ext;
  const fitAll = Math.min(sw * 0.94 / E.w, sh * 0.9 / (E.bottom - E.top));
  const isOverview = (overview && landed === N) || flatWeb;
  $('#web-plane').classList.toggle('overview', isOverview);
  if (isOverview) { CATCH.goal = { x: 0, y: (E.top + E.bottom) / 2, z: fitAll, rx: 3, ry: 0 }; showDetail(hoverIdx >= 0 ? hoverIdx : -2); }
  else if (focus >= 0) {
    const t = CATCH.tiles[focus], z = small ? 0.95 : Math.min(1.25, Math.max(0.75, vw / 1500));
    CATCH.goal = { x: t.x * 0.9, y: t.y * 0.9, z, rx: 10 - t.y / WEB_H * 22, ry: t.x / WEB_W * 26 };
    showDetail(focus);
  } else { CATCH.goal = { x: 0, y: 0, z: fitAll * 1.6, rx: 14, ry: 0 }; showDetail(-2); }
  startCatchLoop();
}
let hoverIdx = -1;
function startCatchLoop() {
  if (CATCH.running) return; CATCH.running = true; let last = performance.now();
  (function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const c = CATCH.cur, g = CATCH.goal, k = reduced ? 1 : Math.min(1, dt * 3.2);
    let busy = false;
    for (const key of ['x', 'y', 'z', 'rx', 'ry']) { const d = g[key] - c[key]; c[key] += d * k; if (Math.abs(d) > (key === 'z' ? 0.0008 : 0.05)) busy = true; }
    const sway = scrollVel * 6;
    $('#web-plane').style.transform = `scale(${c.z.toFixed(4)}) rotateX(${(c.rx + sway).toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg) translate3d(${(-c.x).toFixed(1)}px,${(-c.y).toFixed(1)}px,0)`;
    if (busy || Math.abs(scrollVel) > 0.003) requestAnimationFrame(tick); else CATCH.running = false;
  })(last);
}
function catchHover() {
  const layer = $('#work-grid');
  layer.addEventListener('pointerover', e => { const t = e.target.closest('.tile.stuck'); if (!t || CATCH.landed < CATCH.N) return; hoverIdx = +t.dataset.i; showDetail(hoverIdx); });
  layer.addEventListener('pointerleave', () => { hoverIdx = -1; if (CATCH.landed === CATCH.N) showDetail(-1); });
}

/* ---------------------------------------------------------------- scroll velocity + per-section parallax + comic SFX */
const SFX = ['THWIP!', 'POW!', 'ZIP!', 'BAM!', 'WHOOSH!', 'THWACK!', 'ZAP!', 'KRAK!', 'SWISH!', 'BOOM!'];
const seen = new Set();
// Scroll speed loop: runs only while the page is moving, then sleeps. The skew is written straight onto
// the headings of the sections on screen (not as a page-wide CSS variable, which would restyle everything).
function scrollFX() {
  const lines = $('.speedlines');
  let lastY = scrollY, lastT = 0, v = 0, running = false, still = 0, skewed = [];
  function tick(now) {
    const dt = lastT ? Math.max(1, now - lastT) : 16, raw = (scrollY - lastY) / dt; // px per ms
    lastY = scrollY; lastT = now;
    v += (THREE_CLAMP(raw / 2.2) - v) * 0.18; if (Math.abs(v) < 0.003) v = 0;
    const o = reduced ? 0 : Math.min(0.85, Math.abs(v) * 1.4);
    lines.style.opacity = o.toFixed(2);
    scene3d?.setVelocity?.(v); scrollVel = v;
    if (!reduced && M) {
      const y = scrollY, now2 = M.secs.filter(s => s.top - y < M.vh && s.top + s.h - y > 0).flatMap(s => s.h2);
      for (const h of skewed) if (!now2.includes(h)) h.style.transform = '';
      for (const h of now2) h.style.transform = v ? `skewY(${(-v * 4).toFixed(2)}deg)` : '';
      skewed = now2;
    }
    still = v === 0 ? still + 1 : 0;
    if (still > 20) { running = false; lastT = 0; return; }
    requestAnimationFrame(tick);
  }
  addEventListener('scroll', () => { if (!running) { running = true; lastY = scrollY; requestAnimationFrame(tick); } }, { passive: true });
}
const THREE_CLAMP = x => Math.max(-1, Math.min(1, x));
function comicSFX(active) {
  if (seen.has(active.id) || active.id === 'home' || reduced) return; seen.add(active.id);
  const el = document.createElement('span'); el.className = 'sfx-pop'; el.textContent = SFX[seen.size % SFX.length];
  el.style.setProperty('--x', `${(seen.size % 2 ? 62 : 6) + Math.random() * 18}%`); el.style.setProperty('--y', `${10 + Math.random() * 20}%`);
  el.style.setProperty('--r', `${(Math.random() - 0.5) * 30}deg`); el.style.setProperty('--c', seen.size % 3 === 0 ? 'var(--blue)' : 'var(--red)');
  ($('.work-pin', active) || active).append(el); // pinned sections keep the sticker on screen
}

/* ---------------------------------------------------------------- contact */
function contact() {
  const form = $('#contact-form'), note = $('.form-note', form);
  const read = () => Object.fromEntries(new FormData(form));
  const valid = () => {
    let ok = true;
    for (const el of $$('[required]', form)) { const bad = !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value)); el.classList.toggle('invalid', bad); if (bad) ok = false; }
    note.textContent = ok ? '' : 'Please fill in your name, a valid email and a message.';
    return ok;
  };
  const body = d => `Hi Ashu,\n\n${d.message}\n\nProject type: ${d.type}\nBudget: ${d.budget}\n\n${d.name} (${d.email})`;
  form.addEventListener('submit', e => {
    e.preventDefault(); if (!valid()) return; const d = read();
    location.href = `mailto:${profile.email}?subject=${encodeURIComponent(`${d.type} — from ${d.name}`)}&body=${encodeURIComponent(body(d))}`;
    note.textContent = 'Opening your email app… If nothing happens, email ' + profile.email;
  });
  $('#send-wa').addEventListener('click', () => { if (!valid()) return; window.open(`${profile.whatsapp}?text=${encodeURIComponent(body(read()))}`, '_blank', 'noopener'); note.textContent = 'Opening WhatsApp…'; });
}

/* ---------------------------------------------------------------- Enter City: web warp, then load the city */
function enterCity() {
  const g = $('#warp-web'); let d = '';
  for (let s = 0; s < 16; s++) { const a = s / 16 * Math.PI * 2; d += `M0 0L${(Math.cos(a) * 100).toFixed(1)} ${(Math.sin(a) * 100).toFixed(1)}`; }
  for (let r = 8; r < 100; r += 9) for (let s = 0; s <= 16; s++) { const a = s / 16 * Math.PI * 2, m = (s - 0.5) / 16 * Math.PI * 2; d += s ? `Q${(Math.cos(m) * r * .88).toFixed(1)} ${(Math.sin(m) * r * .88).toFixed(1)} ${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}` : `M${r} 0`; }
  g.innerHTML = `<path d="${d}"/>`;
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-enter-city]'); if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); $('.mobile-menu').hidden = true;
    $('#warp').classList.add('on');
    await Promise.all([scene3d?.enterCity?.(900), new Promise(r => setTimeout(r, reduced ? 0 : 950))]);
    location.href = a.getAttribute('href');
  });
  addEventListener('pageshow', () => $('#warp').classList.remove('on')); // coming back with the back button
}

/* ---------------------------------------------------------------- intro + 3D */
function typewriter(el, text, delay = 900) {
  if (reduced) { el.textContent = text; return; }
  setTimeout(() => { let i = 0; const t = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(t); }, 45); }, delay);
}
async function intro() {
  const box = $('#intro'), bar = $('.intro-bar'), status = $('.intro-status b');
  typewriter($('.type'), $('.type').dataset.type);
  const t0 = performance.now(); let loaded = 0, finished = false;
  const setP = v => { loaded = Math.max(loaded, v); bar.style.setProperty('--p', loaded); status.textContent = Math.round(loaded * 100) + '%'; };
  const hasGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  let heroReady = Promise.resolve();
  if (hasGL) {
    try {
      const { createScrollScene } = await import('./scene3d.js');
      scene3d = await createScrollScene({ canvas: $('#scene'), sections, reduced, onProgress: setP });
      heroReady = scene3d.heroReady.then(() => setP(1)).catch(() => setP(1));
    } catch (err) { console.warn('3D scene unavailable', err); setP(1); }
  } else { setP(1); $('.intro-status').textContent = '3D unavailable on this device: showing the flat site.'; }
  const finish = () => {
    if (finished) return; finished = true;
    box.classList.add('opening'); scene3d?.startDive(); document.body.classList.remove('is-loading'); document.body.classList.add('ready');
    setTimeout(() => { box.classList.add('done'); M = null; onScroll(); scene3d?.relayout(); }, reduced ? 0 : 1000);
    routeHash();
  };
  const skip = () => { scene3d?.skipIntro(); finish(); };
  $('.intro-skip').addEventListener('click', skip);
  addEventListener('keydown', e => { if (!finished && (e.key === 'Enter' || e.key === 'Escape')) skip(); });
  await Promise.race([heroReady, new Promise(r => setTimeout(r, 9000))]);
  setTimeout(finish, Math.max(0, (reduced ? 300 : 3000) - (performance.now() - t0)));
}

/* ---------------------------------------------------------------- mobile menu & boot */
function menu() {
  const btn = $('.menu-btn'), m = $('.mobile-menu');
  btn.addEventListener('click', () => { const open = btn.getAttribute('aria-expanded') !== 'true'; btn.setAttribute('aria-expanded', open); m.hidden = !open; });
  m.addEventListener('click', e => { if (e.target.closest('a')) { btn.setAttribute('aria-expanded', 'false'); m.hidden = true; } });
}

renderStats(); renderSkills(); renderTimeline(); renderWork(); renderScreens(); renderFaq(); renderContactLinks();
customSelects(); splitHeadings(); buildDots(); observeReveals(); interactions(); contact(); menu(); enterCity(); scrollFX();
$$('.skill, .stat, .tl-item, .faq details, .clink, .play-feats li, .checks li').forEach((el, i, all) => el.style.setProperty('--k', [...el.parentElement.children].indexOf(el))); // stagger index
addEventListener('scroll', requestScroll, { passive: true });
layoutCatch(); catchHover();
let resizeT; addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { layoutCatch(); M = null; requestScroll(); scene3d?.relayout(); }, 150); });
addEventListener('load', () => { M = null; requestScroll(); scene3d?.relayout(); });
onScroll();
intro();
