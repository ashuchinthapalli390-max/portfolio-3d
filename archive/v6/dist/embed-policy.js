// Public response headers checked during this release. Never label a blocked frame as live.
export const embedPolicy={
 'nec-portal-rosy.vercel.app':{mode:'blocked',reason:'NEC Portal sends X-Frame-Options: DENY.'},
 'creaxa-pro.vercel.app':{mode:'blocked',reason:'CreaXa permits embedding only on its own origin.'},
 'nodewave.in':{mode:'blocked',reason:'NodeWave disables third-party framing.'},
 'nexa-ai.xyz':{mode:'unavailable',reason:'Nexa returned a server error during the release check.'}
};
export function projectEmbedState(project){if(!project.url)return {mode:'case',reason:'Live URL not supplied.'};try{const url=new URL(project.url);if(url.protocol!=='https:'&&url.protocol!=='http:')return {mode:'case',reason:'Live URL is invalid.'};return embedPolicy[url.hostname]??{mode:'allowed',reason:''};}catch{return {mode:'case',reason:'Live URL is invalid.'};}}
