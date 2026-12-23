// Gameplay trigger and timed authored cinematic; no actual thermal simulation.
export const HOT_POT=Object.freeze({x:6.70,z:-3.02,base:.947,outer:.174,opening:.142,liquid:1.058,rim:1.105});
export const POT_DEATH_END=2.05, POT_MUSIC_START=2.18, POT_DURATION=8.95;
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
 return {directing:true,wide:true,fade:elapsed>=POT_MUSIC_START?1:0,bars:1,ui:0,push:smooth(0,POT_DEATH_END,elapsed),credits:elapsed>=POT_MUSIC_START&&elapsed<POT_DURATION?1:0,creditCard:potCreditCard(elapsed)};
}
export function potPose(elapsed,entry){
 const t=Math.max(0,elapsed),settle=smooth(0,.32,t),fade=1-smooth(.20,1.70,t),sink=smooth(1.30,POT_DEATH_END,t);
 const jitter=.019*fade;
 return {x:entry.x+(HOT_POT.x-entry.x)*settle+Math.sin(t*26)*jitter,z:entry.z+(HOT_POT.z-entry.z)*settle+Math.cos(t*29)*jitter,
  y:HOT_POT.liquid+.027+.014*Math.sin(t*34)*fade-.091*sink,roll:Math.PI*smooth(.08,1.25,t)+Math.sin(t*31)*.24*fade,pitch:.24*Math.sin(t*23)*fade,
  yaw:t*1.6*fade,alive:1-sink,splash:1-smooth(0,.55,t)};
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
