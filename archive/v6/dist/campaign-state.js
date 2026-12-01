/** Deterministic combat rules. Rendering, input and audio are kept outside this module. */
export const LOCATIONS=Object.freeze({spawn:{x:0,y:-16,z:67},hospital:{x:-24,y:-16,z:75},water:{x:0,y:-16,z:128},sonic:{x:35,y:-16,z:111},tower:{x:48,y:26,z:84},speakers:[{x:28,y:-16,z:105},{x:43,y:-16,z:105},{x:35,y:-16,z:119}]});
export const BOSS_NAMES={lizard:'THE LIZARD',electro:'ELECTRO',venom:'VENOM',doom:'DOCTOR DOOM'};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Campaign {
 constructor(){this.stage='idle';this.hp=100;this.stamina=100;this.events=[];this.time=0;this.demo=false;this.defeated=[];this.speakers=new Set();this.cooldowns={};this.dodgeUntil=0;this.attackTimer=2.7;this.hazard=null;this.antidote=false;this.combo=0;this.qteIndex=0;this.qteKeys=['g','w','j','e'];}
 emit(type,data={}){this.events.push({type,...data});}
 drain(){return this.events.splice(0);}
 start({visited=0,total=15,demo=false}={}){this.demo=false;this.defeated=[];this.enter('lizard');return true;}
 enter(stage){this.stage=stage;this.checkpoint=stage;this.hp=100;this.stamina=100;this.hazard=null;this.cooldowns={};this.attackTimer=3;this.dodgeUntil=0;this.stageTime=0;this.qteIndex=0;this.qteRemaining=5;this.combo=0;this.speakers.clear();this.antidote=false;const point=stage==='lizard'?{x:0,y:-16,z:80}:stage==='electro'?{x:0,y:-16,z:96}:{x:4,y:-16,z:123};this.boss={...point,hp:stage==='lizard'?120:stage==='electro'?140:210,max:stage==='lizard'?120:stage==='electro'?140:210,bound:0};this.emit('stage',{stage});if(stage==='electro')this.emit('caption',{text:'“Spider-Man, I’m your biggest fan.”'});if(stage==='venom')this.emit('caption',{text:'It followed you to the water. Sound is its weakness.'});}
 retry(){if(this.stage!=='dead')return false;this.enter(this.checkpoint);return true;}
 stop(){this.stage='idle';this.hazard=null;this.emit('stop');}
 get active(){return ['lizard','electro','venom','doom','rescue','epilogue'].includes(this.stage);}
 get fighting(){return ['lizard','electro','venom'].includes(this.stage);}
 cooldown(name,seconds){if((this.cooldowns[name]??0)>this.time)return false;this.cooldowns[name]=this.time+seconds;return true;}
 action(kind,player){if(this.stage==='rescue')return this.qte(kind);if(!this.fighting)return false;
  const d=distance(player,this.boss),height=Math.abs(player.y-this.boss.y);
  if(kind==='dodge'){if(this.stamina<23||!this.cooldown('dodge',.65))return false;this.stamina-=23;this.dodgeUntil=this.time+.75;this.emit('dodge');return true;}
  if(kind==='interact'){
   if(this.stage==='lizard'&&!this.antidote&&distance(player,LOCATIONS.hospital)<6&&Math.abs(player.y+16)<4){this.antidote=true;this.emit('pickup');this.emit('caption',{text:'Antidote collected. Weaken Lizard, then web-inject with R within 13m.'});return true;}
   if(this.stage==='venom'){const index=LOCATIONS.speakers.findIndex((p,i)=>!this.speakers.has(i)&&distance(player,p)<5&&Math.abs(player.y+16)<4);if(index>=0){this.speakers.add(index);this.emit('sonic',{index});this.emit('caption',{text:`Sonic emitter ${this.speakers.size}/3 online. Lure Venom into the ring.`});this.resolve(player);return true;}}
   return false;
  }
  if(kind==='inject'){if(this.stage!=='lizard'||!this.antidote||this.boss.hp>35||d>13||height>7){this.emit('caption',{text:!this.antidote?'Collect the antidote inside the hospital first.':this.boss.hp>35?'Weaken Lizard to 35 HP, then web-inject.':'Get within 13m of Lizard.'});return false;}this.boss.hp=0;this.emit('web',{target:{...this.boss},antidote:true});this.win();return true;}
  if(!['punch','kick','web'].includes(kind))return false;
  const web=kind==='web',range=web?24:kind==='kick'?4.5:3.7,cost=web?12:kind==='kick'?15:7;
  if(!this.cooldown(kind,web?.55:kind==='kick'?.7:.36)||this.stamina<cost)return false;this.stamina-=cost;this.emit(kind,{hit:d<range&&height<(web?12:4),target:{...this.boss}});
  if(d>range||height>(web?12:4)){this.combo=0;return true;}
  this.combo++;const damage=(web?6:kind==='kick'?14:9)+(this.combo%3===0?5:0);this.boss.hp=Math.max(this.stage==='lizard'?30:this.stage==='electro'?35:40,this.boss.hp-damage);if(web)this.boss.bound=.85;this.emit('hit',{damage,combo:this.combo});this.resolve(player);return true;
 }
 damage(value,kind='strike'){if(!this.fighting||this.time<this.dodgeUntil)return false;this.hp=Math.max(0,this.hp-value);this.combo=0;this.emit('damage',{value,kind});if(this.hp===0){this.checkpoint=this.stage;this.stage='dead';this.hazard=null;this.emit('dead');}return true;}
 resolve(player){if(this.stage==='electro'&&this.boss.hp<=55&&this.boss.z>=125&&player.z>=123){this.boss.hp=0;this.emit('water');this.win();}if(this.stage==='venom'&&this.boss.hp<=65&&this.speakers.size===3&&distance(this.boss,LOCATIONS.sonic)<12){this.boss.hp=0;this.emit('dissolve');this.win();}}
 win(){const boss=this.stage;this.defeated.push(boss);this.stage='transition';this.next=boss==='lizard'?'electro':boss==='electro'?'venom':'doom';this.transition=3.7;this.hazard=null;this.emit('victory',{boss});}
 qte(key){if(this.stage!=='rescue')return false;const expected=this.qteKeys[this.qteIndex];if(key!==expected){this.qteRemaining=Math.max(.1,this.qteRemaining-1);this.emit('qte-miss');return false;}this.qteIndex++;this.qteRemaining=4.5;this.emit('qte',{index:this.qteIndex});if(this.qteIndex===this.qteKeys.length){this.stage='epilogue';this.stageTime=0;this.emit('rescued');}return true;}
 tick(dt,player){if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,.1);this.time+=dt;this.stageTime=(this.stageTime??0)+dt;this.stamina=Math.min(100,this.stamina+dt*13);
  if(this.stage==='transition'){this.transition-=dt;if(this.transition<=0){if(this.next==='doom'){this.stage='doom';this.stageTime=0;this.emit('stage',{stage:'doom'});}else this.enter(this.next);}return;}
  if(this.stage==='doom'){if(this.stageTime>9){this.stage='rescue';this.stageTime=0;this.qteIndex=0;this.qteRemaining=6;this.emit('stage',{stage:'rescue'});}return;}
  if(this.stage==='rescue'){this.qteRemaining-=dt;if(this.qteRemaining<=0){this.stage='rescue-failed';this.emit('rescue-failed');}return;}
  if(this.stage==='epilogue'){if(this.stageTime>13){this.stage='ending';this.emit('ending');}return;}
  if(!this.fighting)return;
  const b=this.boss;this.boss.bound=Math.max(0,b.bound-dt);const d=distance(player,b);const speed=this.stage==='lizard'?4.5:this.stage==='electro'?5.5:6.8;if(d>2.7&&b.bound<=0){const step=Math.min(d-2.7,speed*dt);b.x+=(player.x-b.x)/d*step;b.z+=(player.z-b.z)/d*step;b.x=Math.max(-62,Math.min(62,b.x));b.z=Math.max(60,Math.min(131,b.z));}
  if(this.hazard){this.hazard.remaining-=dt;if(this.hazard.remaining<=0){const h=this.hazard;this.hazard=null;const near=distance(player,h)<h.radius&&Math.abs(player.y+16)<(h.kind==='lightning'?18:5);if(near)this.damage(h.damage,h.kind);this.emit('impact',{...h,hit:near&&this.time>=this.dodgeUntil});}}
  this.attackTimer-=dt;if(this.attackTimer<=0&&!this.hazard&&d<(this.stage==='electro'?45:this.stage==='lizard'?19:14)){const kind=this.stage==='electro'?'lightning':this.stage==='venom'?'throw':'slam';this.hazard={x:player.x,z:player.z,remaining:this.stage==='venom'?.8:1.15,radius:kind==='lightning'?5.2:6.3,damage:kind==='throw'?28:kind==='lightning'?23:18,kind};this.attackTimer=this.stage==='venom'?2.05:2.8;this.emit('telegraph',{...this.hazard});}
  this.resolve(player);
 }
 objective(){switch(this.stage){case'idle':return 'Explore the city or start the story from the mission menu.';case'lizard':return !this.antidote?'Collect the antidote inside Mercy Hospital. E to collect.':this.boss.hp>35?'Fight Lizard. F strike · K kick · R web · Q dodge.':'Lizard is weakened. R to web-inject within 13m.';case'electro':return this.boss.hp>55?'Dodge lightning and weaken Electro to 55 HP.':'Lure Electro past the blue waterfront line. Stay ahead of him.';case'venom':return this.speakers.size<3?`Activate all 3 sonic emitters with E (${this.speakers.size}/3).`:this.boss.hp>65?'Weaken Venom to 65 HP while the sonic emitters charge.':'Lure Venom inside the sonic ring.';case'transition':return 'Threat contained. Another signal is approaching…';case'doom':return 'A portal has opened above the tower. Watch the skyline.';case'rescue':return 'Save the falling civilian. Press the highlighted keys in order.';case'epilogue':return 'Web attached. Hold on…';case'dead':return 'You fell in battle. Retry from this boss checkpoint.';case'rescue-failed':return 'Rescue missed. Replay the rescue checkpoint.';case'ending':return 'DEAD';default:return '';}}
}
