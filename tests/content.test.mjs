import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { projects, districts, faqs, skills, experience, stats, profile, categories } from '../dist/data.js';

const dist = new URL('../dist/', import.meta.url);
const read = p => fs.readFileSync(new URL(p, dist), 'utf8');

test('projects are complete and unique', () => {
  assert.equal(projects.length, 18);
  for (const gone of ['nexa-ai', 'nodewave', 'cloudewave']) assert.ok(!projects.some(p => p.id === gone), `${gone} removed`);
  assert.equal(new Set(projects.map(p => p.id)).size, projects.length);
  for (const p of projects) {
    for (const k of ['name', 'category', 'role', 'tagline', 'summary', 'description']) assert.ok(p[k], `${p.id}.${k}`);
    assert.match(p.color, /^#[0-9a-f]{6}$/i, p.id);
    assert.ok(p.features.length >= 3 && p.stack.length >= 2, p.id);
    assert.ok(districts.some(d => d.id === p.district), `${p.id} district`);
    for (const u of [p.url, p.source].filter(Boolean)) assert.match(u, /^https:\/\//, p.id);
    if (p.embed) assert.ok(p.url, `${p.id} embed needs url`);
  }
});

test('new GitHub projects are included and flagged', () => {
  for (const id of ['payxa', 'codexa-ide', 'nec-study', 'savexa', 'food-sentry', 'ticketx-pro']) {
    const p = projects.find(x => x.id === id); assert.ok(p, id); assert.ok(p.isNew, id);
  }
  // A camera-phishing fork in the GitHub account is deliberately not presented as portfolio work.
  assert.ok(!projects.some(p => /hck|camphish/i.test(p.source || '')));
});

test('every district has at least one project', () => {
  for (const d of districts) assert.ok(projects.some(p => p.district === d.id), d.name);
  assert.equal(districts.length, 8);
});

test('supporting content is present', () => {
  assert.ok(faqs.length >= 5 && skills.length >= 5 && experience.length >= 4 && stats.length >= 4);
  assert.ok(categories[0] === 'All' && categories.length > 4);
  assert.match(profile.email, /@/);
});

test('pages, sections and referenced assets exist', () => {
  const html = read('index.html');
  for (const id of ['home', 'about', 'skills', 'experience', 'work', 'screens', 'resume', 'play', 'faq', 'contact']) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const f of ['city.html', 'resume.html', 'assets/Ashu-Resume.pdf', 'assets/ashu-portrait.jpg', 'assets/models/spider-man-cinematic.glb', 'assets/models/water-tower.glb', 'assets/models/sport-sedan.glb', 'assets/models/supercar.glb', 'assets/models/sport-bike.glb', 'css/site.css', 'css/city.css', 'js/site.js', 'js/scene3d.js', 'game/main.js'])
    assert.ok(fs.existsSync(new URL(f, dist)), f);
  for (const p of projects.filter(p => p.image)) assert.ok(fs.existsSync(new URL(p.image, dist)), p.image);
  const pdf = fs.readFileSync(new URL('assets/Ashu-Resume.pdf', dist));
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
});

test('homepage uses only custom UI controls and links the city through Enter City', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /<select/i, 'no native select dropdowns');
  assert.ok((html.match(/data-enter-city/g) || []).length >= 3);
  assert.match(html, /class="cselect"/);
  assert.doesNotMatch(read('game/main.js'), /\bconfirm\(|\balert\(/, 'no browser dialogs in the game');
  assert.doesNotMatch(read('js/scene3d.js'), /generateLayout|buildCityMeshes/, 'homepage background is the web-verse, not the city');
});

test('attribution for the CC BY hero model is shown', () => {
  assert.match(read('index.html'), /Shitlock_Homeless, CC BY 4\.0/);
});
