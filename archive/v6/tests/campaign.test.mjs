import assert from 'node:assert/strict';
import {Campaign,LOCATIONS} from '../dist/campaign-state.js';
const c=new Campaign(),p={x:0,y:-16,z:67};
assert(c.start({visited:0}),'Story can start without test or demo mode');assert.equal(c.demo,false);assert.equal(c.stage,'lizard');
const tick=(seconds)=>{for(let t=0;t<seconds;t+=.05)c.tick(.05,p);};
assert.equal(c.action('inject',p),false);Object.assign(p,LOCATIONS.hospital);assert(c.action('interact',p));assert(c.antidote);
// Repeated real strikes cannot skip the required antidote finish.
for(let i=0;i<20;i++){Object.assign(p,{x:c.boss.x,y:-16,z:c.boss.z+2});c.action('punch',p);c.time+=.5;c.stamina=100;}
assert.equal(c.boss.hp,30);assert.equal(c.stage,'lizard');assert(c.action('inject',p));assert.equal(c.stage,'transition');tick(4);assert.equal(c.stage,'electro');assert.deepEqual(c.defeated,['lizard']);
// Lightning has a tell and damages only at the locked impact position.
Object.assign(p,{x:0,y:-16,z:98});c.attackTimer=0;c.tick(.05,p);assert(c.hazard);const health=c.hp;tick(1.3);assert(c.hp<health);const h=c.hp;c.hazard={x:p.x,z:p.z,remaining:.1,radius:5,damage:23,kind:'lightning'};c.stamina=100;assert(c.action('dodge',p));tick(.15);assert.equal(c.hp,h,'A well-timed dodge prevents damage');
for(let i=0;i<20;i++){Object.assign(p,{x:c.boss.x,y:-16,z:c.boss.z+2});c.action('kick',p);c.time+=.8;c.stamina=100;}assert.equal(c.stage,'electro');assert.equal(c.boss.hp,35);Object.assign(p,{x:0,y:-16,z:129});c.boss.z=126;c.resolve(p);assert.equal(c.stage,'transition');tick(4);assert.equal(c.stage,'venom');
for(let i=0;i<25;i++){Object.assign(p,{x:c.boss.x,y:-16,z:c.boss.z+2});c.action('punch',p);c.time+=.5;c.stamina=100;}assert.equal(c.boss.hp,40);assert.equal(c.stage,'venom');for(const loc of LOCATIONS.speakers){Object.assign(p,loc);assert(c.action('interact',p));}assert.equal(c.speakers.size,3);assert.equal(c.stage,'venom');c.boss.x=35;c.boss.z=111;c.resolve(p);assert.equal(c.stage,'transition');assert.deepEqual(c.defeated,['lizard','electro','venom']);tick(4);assert.equal(c.stage,'doom');tick(9.2);assert.equal(c.stage,'rescue');assert(!c.qte('e'));for(const key of ['g','w','j','e'])assert(c.qte(key));assert.equal(c.stage,'epilogue');tick(13.2);assert.equal(c.stage,'ending');
const lose=new Campaign();lose.start({visited:15});lose.damage(100);assert.equal(lose.stage,'dead');assert(lose.retry());assert.equal(lose.stage,'lizard');assert.equal(lose.hp,100);assert(!lose.demo);lose.win();for(let i=0;i<80;i++)lose.tick(.05,p);assert.equal(lose.stage,'electro');lose.damage(100);lose.retry();assert.equal(lose.stage,'electro');assert.deepEqual(lose.defeated,['lizard']);
const q=new Campaign();q.stage='rescue';q.qteRemaining=.1;q.tick(.1,p);assert.equal(q.stage,'rescue-failed');
console.log('PASS: direct story start, honest exploration progress, hospital pickup, damage/cooldowns, real dodge window, three mandatory boss weaknesses, checkpoint retries, timed rescue success/failure and full ending progression.');
