export const DEFAULT_BINDINGS=Object.freeze({forward:'w',back:'s',left:'a',right:'d',sprint:'shift',jump:'j',swing:'g',climb:'c',punch:'f',kick:'k',web:'r',dodge:'q',interact:'e',pull:'t',sit:'v'});
export const ACTION_LABELS={forward:'Move forward',back:'Move backward',left:'Move left',right:'Move right',sprint:'Sprint',jump:'Jump / release',swing:'Aim & swing',climb:'Attach / climb wall',punch:'Strike',kick:'Kick',web:'Web attack / antidote',dodge:'Dodge',interact:'Interact / collect',pull:'Pull vehicle',sit:'Sit / perch'};
export class KeyBindings{
 constructor(storage=globalThis.localStorage){this.storage=storage;this.values={...DEFAULT_BINDINGS};try{const saved=JSON.parse(storage?.getItem('ashu-bindings-v6')??'null');if(saved&&Object.keys(DEFAULT_BINDINGS).every(a=>typeof saved[a]==='string')&&new Set(Object.values(saved)).size===15&&!Object.values(saved).some(k=>this.reserved(k)))this.values={...DEFAULT_BINDINGS,...saved};}catch{}}
 reserved(k){return ['tab','escape','`','~',' ','control','alt','meta','m'].includes(k)||k.length>1&&!['shift','arrowup','arrowdown','arrowleft','arrowright'].includes(k);}
 key(action){return this.values[action];}
 action(key){key=key.toLowerCase();if(key===' ')return 'swing';return Object.keys(this.values).find(a=>this.values[a]===key);}
 canonical(key){const a=this.action(key);return a?DEFAULT_BINDINGS[a]:Object.values(DEFAULT_BINDINGS).includes(key.toLowerCase())?'':key.toLowerCase();}
 bind(action,key){key=key.toLowerCase();if(!(action in DEFAULT_BINDINGS)||this.reserved(key))return {ok:false,reason:'Choose a letter, number, arrow key, or Shift. Map, Escape, fullscreen and Tab are reserved.'};const used=Object.keys(this.values).find(a=>a!==action&&this.values[a]===key);if(used)return {ok:false,reason:`Already assigned to ${ACTION_LABELS[used]}.`};this.values[action]=key;this.save();return {ok:true};}
 save(){try{this.storage?.setItem('ashu-bindings-v6',JSON.stringify(this.values));}catch{}}
 reset(){this.values={...DEFAULT_BINDINGS};this.save();}
}
