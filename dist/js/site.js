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
  // each card hangs on its own thread: knot on the strand, a thread, then the card (pivot = the knot)
  $('#work-grid').insertAdjacentHTML('beforeend', sorted.map((p, i) => `<div class="hang" data-cat="${esc(p.category)}"><span class="knot"></span><i class="thread"></i><div class="hang-card">${cardHTML(p, i)}</div></div>`).join(''));
  $('#work-count').textContent = `(${projects.length})`;
  $('#filters').innerHTML = categories.map((c, i) => `<button class="filter" role="tab" aria-selected="${i === 0}" data-f="${esc(c)}">${esc(c)}<small>${c === 'All' ? projects.length : projects.filter(p => p.category === c).length}</small></button>`).join('');
  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('.filter'); if (!b) return;
    $$('.filter').forEach(x => x.setAttribute('aria-selected', x === b));
    const f = b.dataset.f;
    $$('.hang').forEach(h => h.classList.toggle('hide', !(f === 'All' || h.dataset.cat === f)));
    $$('.hang:not(.hide) .card').forEach(c => c.classList.add('in'));
    layoutWeb(); // rebuild the strand for the cards that are left, then go back to the start of the web
    const w = $('#work'); if (!flatWeb && scrollY > docTop(w) + 40) scrollTo(0, docTop(w) + 2);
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
  updateWeb(y); // projects on the web strand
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

/* ---------------------------------------------------------------- WORK: projects hanging on a web strand
   Desktop: the section pins, the strand slides sideways with scroll, cards ahead drop down on their threads,
   cards behind get reeled back up, and every card swings like a pendulum with your scroll speed.
   Phones / reduced motion: a vertical web, cards swing in one by one (CSS). */
const flatWeb = compact || reduced;
document.body.classList.toggle('webflat', flatWeb);
const WEB = { hangs: [], dist: 0, shift: 0, active: -1, running: false, trackTop: 10 };
let scrollVel = 0;
const strandY = x => 26 + 44 * Math.sin(Math.PI * (((x % 780) + 780) % 780) / 780); // sagging catenary-ish segments
function webCorner(id, flip) {
  let d = ''; const S = 14;
  for (let s = 0; s <= S; s++) { const a = s / S * Math.PI / 2; d += `M0 0L${(Math.cos(a) * 300).toFixed(1)} ${(Math.sin(a) * 300).toFixed(1)}`; }
  for (let r = 30; r < 300; r += 26) for (let s = 0; s <= S; s++) { const a = s / S * Math.PI / 2, m = (s - 0.5) / S * Math.PI / 2; d += s ? `Q${(Math.cos(m) * r * .9).toFixed(1)} ${(Math.sin(m) * r * .9).toFixed(1)} ${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}` : `M${r} 0`; }
  $(id).innerHTML = `<path d="${d}"${flip ? ' transform="rotate(180 150 150)"' : ''}/>`;
}
function layoutWeb() {
  const sec = $('#work'), track = $('#work-grid'), hangs = $$('.hang:not(.hide)');
  $('#work-total').textContent = String(hangs.length).padStart(2, '0');
  if (flatWeb) { M = null; return; }
  const vh = innerHeight, short = vh < 820;
  hangs.forEach((h, i) => { h.style.setProperty('--sy', '30px'); h.style.setProperty('--len', '60px'); });
  // shrink the hanging cards so the deepest one still fits above the progress bar on this screen
  track.style.setProperty('--fit', 1);
  const stageH = $('.web-stage').clientHeight, cardH = Math.max(...hangs.map(h => $('.hang-card', h).offsetHeight));
  const need = WEB.trackTop + 70 + (short ? 86 : 152) + cardH + 70;
  const fit = Math.max(0.55, Math.min(1, stageH / need));
  track.style.setProperty('--fit', fit.toFixed(3));
  const width = track.scrollWidth;
  WEB.hangs = hangs.map((h, i) => {
    const cx = h.offsetLeft + h.offsetWidth / 2, sy = strandY(cx);
    const len = (short ? 34 : 60) + (i % 2 ? (short ? 34 : 74) : 0) + (i % 3 === 0 ? 18 : 0);
    h.style.setProperty('--sy', `${sy.toFixed(1)}px`); h.style.setProperty('--len', `${len}px`);
    return { el: h, card: $('.hang-card', h), thread: $('.thread', h), cx, len, a: (i % 2 ? 6 : -6), w: 0, target: 0, c: 0, drop: -1 };
  });
  const svg = $('#strand'); svg.setAttribute('width', width); svg.setAttribute('height', 120); svg.setAttribute('viewBox', `0 0 ${width} 120`);
  let d = `M0 ${strandY(0).toFixed(1)}`; for (let x = 24; x <= width + 24; x += 24) d += `L${x} ${strandY(x).toFixed(1)}`;
  $$('path', svg).forEach(p => p.setAttribute('d', d));
  WEB.dist = Math.max(0, width - innerWidth);
  sec.style.height = `${Math.round(vh * 1.15 + WEB.dist)}px`;
  M = null; requestScroll(); scene3d?.relayout?.();
}
function updateWeb(y) {
  if (flatWeb || !M?.work || !WEB.hangs.length) return;
  const W = M.work, vh = M.vh, vw = M.vw, run = W.h - vh, top = W.top - y;
  if (top > vh || top + W.h < 0) return;
  const p = Math.min(1, Math.max(0, -top / Math.max(1, run)));
  WEB.shift = p * WEB.dist;
  $('#work-grid').style.transform = `translate3d(${(-WEB.shift).toFixed(1)}px,0,0)`;
  $('.work-progress i').style.transform = `scaleX(${p.toFixed(3)})`;
  // spider crawls along the strand at the centre of the screen
  const sx = WEB.shift + vw / 2;
  $('.strand-spider').style.transform = `translate3d(0,${(WEB.trackTop + strandY(sx) - 2).toFixed(1)}px,0) rotate(${(Math.cos(Math.PI * (((sx % 780) + 780) % 780) / 780) * -18).toFixed(1)}deg)`;
  let best = 0, bestD = 9;
  WEB.hangs.forEach((h, i) => {
    const c = (h.cx - WEB.shift - vw / 2) / vw; h.c = c;
    if (Math.abs(c) < bestD) { bestD = Math.abs(c); best = i; }
    // beyond the middle area the card is reeled up its thread toward the strand
    const drop = Math.min(1, Math.max(0, (Math.abs(c) - 0.4) / 0.2));
    if (Math.abs(drop - h.drop) > 0.002) {
      h.drop = drop;
      h.card.style.transform = `translate3d(0,${(-drop * (h.len + 40)).toFixed(1)}px,0) scale(${(1 - drop * 0.55).toFixed(3)})`;
      h.card.style.opacity = (1 - drop).toFixed(2);
      h.thread.style.transform = `scaleY(${Math.max(0.05, 1 - drop).toFixed(3)})`;
    }
    h.target = c * -7; // lean toward the centre
  });
  if (best !== WEB.active) { WEB.active = best; $('#work-now').textContent = String(best + 1).padStart(2, '0'); }
  startSwing();
}
// damped pendulum per card; scroll speed kicks it, then it settles by itself
function startSwing() {
  if (WEB.running || flatWeb) return; WEB.running = true; let last = performance.now();
  (function tick(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now; let busy = Math.abs(scrollVel) > 0.003;
    for (const h of WEB.hangs) {
      if (Math.abs(h.c) > 0.75) continue;
      const target = h.target - scrollVel * 26;
      h.w += (-55 * (h.a - target) - 4.2 * h.w) * dt; h.a += h.w * dt;
      if (Math.abs(h.w) > 0.02 || Math.abs(h.a - target) > 0.02) busy = true;
      h.el.style.transform = `rotate(${h.a.toFixed(2)}deg)`;
    }
    if (busy) requestAnimationFrame(tick); else WEB.running = false;
  })(last);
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
webCorner('#wc-l', false); webCorner('#wc-r', true); layoutWeb();
let resizeT; addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { layoutWeb(); M = null; requestScroll(); scene3d?.relayout(); }, 150); });
addEventListener('load', () => { layoutWeb(); M = null; requestScroll(); scene3d?.relayout(); });
document.fonts?.ready.then(() => { layoutWeb(); M = null; requestScroll(); });
onScroll();
intro();
