/** Roads follow block boundaries; buildings occupy surveyed lots between them. */
export const DISTRICT_POSITIONS=[[0,0],[-36,-36],[36,-36],[0,-72],[-72,0],[72,0],[-36,36],[36,36],[0,36]];
export const ROADS=[...[-162,-126,-90,-54,-18,18,54,90,126,162].map(x=>({axis:'z',x,z:-63,w:8,d:234})),...[-162,-126,-90,90,126,162].map(x=>({axis:'z',x,z:96,w:8,d:84})),...[-162,-126,-90,-54,-18,18,54].map(z=>({axis:'x',x:0,z,w:340,d:8})),{axis:'z',x:0,z:94,w:14,d:72}];
export function overlaps(a,b,pad=0){return Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.z-b.z)<(a.d+b.d)/2+pad;}
export function roadClear(box,pad=1){return !ROADS.some(r=>overlaps(box,r,pad));}
export function cityLots(){let seed=7381;const rand=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646;};const list=[];for(let x=-144;x<=144;x+=36)for(let z=-144;z<=36;z+=36){if([[36,0],[-36,0],[0,-36]].some(([a,b])=>a===x&&b===z))continue;if(DISTRICT_POSITIONS.some(([a,b])=>a===x&&b===z))continue;list.push({x,z,w:19+rand()*5,d:19+rand()*5,h:24+rand()*47,type:list.length%3});}return list;}
