import assert from 'node:assert/strict';
import fs from 'node:fs';import crypto from 'node:crypto';
import {KeyBindings} from '../dist/key-bindings.js';
import {cityLots,roadClear,DISTRICT_POSITIONS} from '../dist/city-layout.js';
let saved=null;const storage={getItem:()=>saved,setItem:(_,v)=>saved=v};const keys=new KeyBindings(storage);
assert(keys.bind('punch','u').ok);assert.equal(keys.canonical('u'),'f');assert.equal(keys.canonical('f'),'','Replaced attack key cannot still strike');assert.equal(new KeyBindings(storage).key('punch'),'u');assert(!keys.bind('kick','u').ok);assert(!keys.bind('kick','Tab').ok);assert(!keys.bind('kick','~').ok);keys.reset();assert.equal(keys.canonical('f'),'f');
const lots=cityLots();assert(lots.length>=40);for(const b of lots)assert(roadClear(b,1),'Road encroaches on a building lot');for(const [x,z] of DISTRICT_POSITIONS)assert(roadClear({x,z,w:20,d:18}));
const manifest=JSON.parse(fs.readFileSync(new URL('../dist/assets/promotions/manifest.json',import.meta.url)));assert.equal(manifest.entries.filter(e=>e.type==='video').length,6);assert(manifest.entries.filter(e=>e.brand==='CodeXa').length>=10);for(const e of manifest.entries){for(const field of ['image','video'])if(e[field])assert(fs.statSync(new URL('../dist/'+e[field],import.meta.url)).size>100);}
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');assert(!html.includes('demo-campaign'));assert(html.includes('id="hud-toggle"'));assert(html.includes('id="key-bindings"'));assert(html.includes('id="intro-video"'));assert(html.includes('assets/campaign/intro-spider.mp4'));
console.log('PASS: persisted exclusive key remaps, conflicts/reserved keys, road-free building lots and rooftops, all supplied promotional media, direct story and control UI.');
