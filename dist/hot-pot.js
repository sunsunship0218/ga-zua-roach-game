// Gameplay trigger and timed authored cinematic; no actual thermal simulation.
// Separate the accessible hotpot encounter from the cook's appliance.
// An induction hotpot on the open island has clear air on all sides.
export const HOT_POT=Object.freeze({x:5.73,z:-.30,base:.965,outer:.260,opening:.235,liquid:1.076,rim:1.123});
export const COOK_PAN=Object.freeze({x:6.70,z:-2.95,base:.947,outer:.215,opening:.190,liquid:1.058,rim:1.105});
export const POT_DEATH_END=2.58, POT_MUSIC_START=3.06, POT_DURATION=9.83;
export const POT_CUT_AT=.18, POT_STRUGGLE_END=1.65;
export const POT_CREDITS=Object.freeze([{role:"Directed by",name:"ROBERT B. WEIDE",start:0},{role:"Executive Producer",name:"LARRY DAVID",start:2.45},{role:"Executive Producer",name:"JEFF GARLIN",start:4.25}]);
export function potCreditCard(elapsed){const t=elapsed-POT_MUSIC_START;return t<0||elapsed>=POT_DURATION?null:[...POT_CREDITS].reverse().find(c=>t+1e-9>=c.start);}
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,t)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q);};
export const potElapsed=w=>w.endingState.potAt===null||w.endingState.potAt===undefined?-1:w.time-w.endingState.potAt;
export function potIsHot(w){return w.status==='playing'&&w.endingState.accidentAt===null&&w.endingState.potAt===null&&
 !w.npcs.some(n=>n.profile.role==='cook'&&n.bb.accidentStart!=null);}
// When deliberately descending over the visible opening, tame forward drift.
// No attraction, no steering change, and no assistance outside the bowl.
export function potDescentBrake(position,velocity,descending){
 if(!descending||position.y<HOT_POT.liquid||position.y>HOT_POT.rim+.75)return 1;
 const d=Math.hypot(position.x-HOT_POT.x,position.z-HOT_POT.z);
 if(d>HOT_POT.opening-.025)return 1;
 const outward=(position.x-HOT_POT.x)*velocity.x+(position.z-HOT_POT.z)*velocity.z;
 return outward>=0?.32:1;
}
// On the countertop a cockroach can climb the steep exterior and rim.
// This is local surface support, not an automatic entrance or a larger hitbox.
export function potCrawlSupport(position,support){
 const d=Math.hypot(position.x-HOT_POT.x,position.z-HOT_POT.z);
 const outer=HOT_POT.outer+.085,inner=HOT_POT.opening-.018;
 if(support<.935||position.y<support-.015||d>outer||d<inner)return support;
 return support+(HOT_POT.rim-support)*smooth(outer,inner,d);
}
export function potEntry(previous,current){
 if(!(previous?.flying||previous?.potClimbing)||!current||!(previous.y>HOT_POT.liquid&&current.y<=HOT_POT.liquid))return null;
 const q=(previous.y-HOT_POT.liquid)/(previous.y-current.y);
 const x=previous.x+(current.x-previous.x)*q,z=previous.z+(current.z-previous.z)*q;
 // A centre inset accounts for the roach's physical body. The larger visible
 // opening is the actual trigger, not an invisible enlarged hitbox; brushing
 // the metal rim, flying above it or touching the adjacent stove is safe.
 if(Math.hypot(x-HOT_POT.x,z-HOT_POT.z)>HOT_POT.opening-.018)return null;
 const dx=current.x-previous.x,dz=current.z-previous.z,len=Math.hypot(dx,dz);
 return {x,z,y:HOT_POT.liquid,dx:len>1e-5?dx/len:0,dz:len>1e-5?dz/len:0};
}
// A splash briefly covers the lens. The perspective changes at peak
// occlusion, not during an exposed interpolation through the insect mesh.
export function potSplashLens(elapsed){
 const t=Math.max(0,elapsed);
 return {opacity:elapsed<0?0:smooth(0,.095,t)*(1-smooth(.235,.49,t)),
  progress:smooth(0,.10,t),slide:1-smooth(0,.10,t)+smooth(.255,.49,t)*.7};
}
export function potDirector(elapsed){
 if(elapsed<0)return {directing:false,wide:false,fade:0,bars:0,ui:1,push:0,credits:0,creditCard:null};
 return {directing:true,wide:elapsed>=POT_CUT_AT,fade:elapsed>=POT_MUSIC_START?1:0,bars:smooth(.12,.42,elapsed),ui:0,push:0,credits:elapsed>=POT_MUSIC_START&&elapsed<POT_DURATION?1:0,creditCard:potCreditCard(elapsed)};
}
export function potPose(elapsed,entry){
 const t=Math.max(0,elapsed),settle=smooth(.08,.70,t);
 const impact=Math.sin(Math.PI*clamp(t/.31))*.027;
 const struggle=smooth(.11,.29,t)*(1-smooth(1.10,POT_STRUGGLE_END,t));
 const sink=smooth(1.83,POT_DEATH_END,t),jitter=.013*struggle;
 const buoyancy=.021*smooth(0,.32,t);
 // Carry a little of the entering flight's direction into the splash; the
 // contact point remains continuous and the physical animation never teleports.
 const drift=.019*Math.sin(Math.PI*clamp(t/.54));
 let x=entry.x+(HOT_POT.x-entry.x)*settle+(entry.dx||0)*drift+Math.sin(t*24)*jitter;
 let z=entry.z+(HOT_POT.z-entry.z)*settle+(entry.dz||0)*drift+Math.sin(t*27)*jitter;
 const radius=Math.hypot(x-HOT_POT.x,z-HOT_POT.z),limit=HOT_POT.opening-.016;
 if(radius>limit){x=HOT_POT.x+(x-HOT_POT.x)*limit/radius;z=HOT_POT.z+(z-HOT_POT.z)*limit/radius;}
 return {x,z,y:HOT_POT.liquid+.006+impact+buoyancy+.009*Math.sin(t*28)*struggle-.091*sink,
  roll:Math.PI*smooth(.65,1.55,t)+Math.sin(t*29)*.18*struggle,
  pitch:.15*Math.sin(t*21)*struggle,yaw:.48*smooth(.16,1.05,t)-.32*smooth(1.05,1.82,t),
  alive:1-sink,splash:1-smooth(0,.55,t)};
}

// Locked, low oblique close-up from the side opposite the propped lid.
// Aim through the opening, not directly down at the insect like an overview.
export function potCameraPose(aspect){
 const portrait=aspect<1,distance=portrait?1.14:1;
 return {x:HOT_POT.x-.36*distance,y:HOT_POT.liquid+.245*distance,z:HOT_POT.z+.19*distance,
  focus:{x:HOT_POT.x,y:HOT_POT.liquid+.013,z:HOT_POT.z},fov:portrait?67:44};
}
// Keep the live camera's orientation until the wet-lens cut. The short
// downward jolt is measured in centimetres, not a sweeping camera move.
export function potCameraTransition(elapsed,entryCamera,shot){
 if(!entryCamera||elapsed>=POT_CUT_AT)return {...shot,turn:1,pov:false};
 const drop=.022*smooth(0,.095,elapsed);
 return {x:entryCamera.x,y:Math.max(HOT_POT.liquid+.004,entryCamera.y-drop),
 z:entryCamera.z,fov:entryCamera.fov,turn:0,pov:true};
}
