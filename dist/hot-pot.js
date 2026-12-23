// Gameplay trigger and timed authored cinematic; no actual thermal simulation.
export const HOT_POT=Object.freeze({x:6.70,z:-3.02,base:.947,outer:.174,opening:.142,liquid:1.058,rim:1.105});
export const POT_DEATH_END=2.65, POT_MUSIC_START=2.78, POT_DURATION=9.55;
export const POT_REVEAL_END=.88, POT_STRUGGLE_END=1.82;
export const POT_CREDITS=Object.freeze([{role:"Directed by",name:"ROBERT B. WEIDE",start:0},{role:"Executive Producer",name:"LARRY DAVID",start:2.45},{role:"Executive Producer",name:"JEFF GARLIN",start:4.25}]);
export function potCreditCard(elapsed){const t=elapsed-POT_MUSIC_START;return t<0||elapsed>=POT_DURATION?null:[...POT_CREDITS].reverse().find(c=>t>=c.start);}
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,t)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q);};
export const potElapsed=w=>w.endingState.potAt===null||w.endingState.potAt===undefined?-1:w.time-w.endingState.potAt;
export function potIsHot(w){return w.status==='playing'&&w.endingState.accidentAt===null&&w.endingState.potAt===null&&
 !w.npcs.some(n=>n.profile.role==='cook'&&n.bb.accidentStart!=null);}
export function potEntry(previous,current){
 if(!previous?.flying||!current||!(previous.y>HOT_POT.liquid&&current.y<=HOT_POT.liquid))return null;
 const q=(previous.y-HOT_POT.liquid)/(previous.y-current.y);
 const x=previous.x+(current.x-previous.x)*q,z=previous.z+(current.z-previous.z)*q;
 // A centre inset accounts for the roach's physical body; merely brushing
 // the metal rim, flying above it or touching the adjacent stove is safe.
 return Math.hypot(x-HOT_POT.x,z-HOT_POT.z)<=HOT_POT.opening-.018?{x,z,y:HOT_POT.liquid}:null;
}
export function potDirector(elapsed){
 if(elapsed<0)return {directing:false,wide:false,fade:0,bars:0,ui:1,push:0,credits:0,creditCard:null};
 // A tiny splash and struggling shot, then an abrupt black director credit card and original music excerpt.
 return {directing:true,wide:true,fade:elapsed>=POT_MUSIC_START?1:0,bars:smooth(0,.30,elapsed),ui:0,push:smooth(POT_REVEAL_END,POT_DEATH_END,elapsed),credits:elapsed>=POT_MUSIC_START&&elapsed<POT_DURATION?1:0,creditCard:potCreditCard(elapsed)};
}
export function potPose(elapsed,entry){
 const t=Math.max(0,elapsed),settle=smooth(0,.55,t);
 // Contact, a short buoyant rebound, then a desperate flutter and overturn.
 const impact=Math.sin(Math.PI*clamp(t/.34))*.027;
 const struggle=smooth(.10,.30,t)*(1-smooth(1.32,POT_STRUGGLE_END,t));
 const sink=smooth(1.91,POT_DEATH_END,t),jitter=.011*struggle;
 const buoyancy=.021*smooth(0,.34,t);
 return {x:entry.x+(HOT_POT.x-entry.x)*settle+Math.sin(t*24)*jitter,
  z:entry.z+(HOT_POT.z-entry.z)*settle+Math.sin(t*27)*jitter,
  y:HOT_POT.liquid+.006+impact+buoyancy+.009*Math.sin(t*28)*struggle-.091*sink,
  roll:Math.PI*smooth(.65,1.68,t)+Math.sin(t*29)*.18*struggle,
  pitch:.15*Math.sin(t*21)*struggle,yaw:.48*smooth(.16,1.05,t)-.32*smooth(1.05,1.82,t),
  alive:1-sink,splash:1-smooth(0,.55,t)};
}

// Frame the opening from the side opposite the propped lid (+X), with an
// elevated macro shot. The insect remains visible during its complete roll.
export function potCameraPose(aspect,push=0){
 const p=clamp(push),portrait=aspect<1;
 const distance=portrait?1.12:1;
 return {x:HOT_POT.x-(.25-.025*p)*distance,
  y:HOT_POT.liquid+(.43-.025*p)*distance,z:HOT_POT.z+(.29-.018*p)*distance,
  focus:{x:HOT_POT.x,y:HOT_POT.liquid+.008,z:HOT_POT.z},fov:portrait?66:43};
}

// Pull up out of the opening before moving sideways, rather than snapping
// from the player's live eye to the overview or crossing the metal lid.
export function potCameraTransition(elapsed,entryCamera,shot){
 if(!entryCamera)return {...shot,turn:1};
 const t=Math.max(0,elapsed),lift=smooth(0,.36,t),orbit=smooth(.16,POT_REVEAL_END,t);
 const turn=smooth(.035,POT_REVEAL_END,t),mix=(a,b,q)=>a+(b-a)*q;
 const clearance=Math.max(entryCamera.y,HOT_POT.rim+.19);
 return {...shot,x:mix(entryCamera.x,shot.x,orbit),
 y:mix(mix(entryCamera.y,clearance,lift),shot.y,orbit),
 z:mix(entryCamera.z,shot.z,orbit),fov:mix(entryCamera.fov,shot.fov,turn),turn};
}
