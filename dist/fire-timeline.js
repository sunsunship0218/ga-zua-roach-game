// Art-direct the fictional ending. This is a timed screen effect, not a
// combustion, material, temperature or hazard simulation.
export const FIRE_DURATION=10.5;
export const FIRE_WIDE_SHOT=2.8;
const clamp=(v)=>Math.max(0,Math.min(1,v));
export function fireTimeline(elapsed){
 if(!Number.isFinite(elapsed)||elapsed<0)return {active:false,elapsed:-1,coverage:0,wide:false,complete:false};
 return {active:true,elapsed,coverage:clamp((elapsed-.3)/7.8),wide:elapsed>=FIRE_WIDE_SHOT,complete:elapsed>=FIRE_DURATION};
}
export function fireElapsed(world){return world.endingState.accidentAt===null?-1:world.time-world.endingState.accidentAt;}

// Cinemachine-like shot handoff in game time: hide the camera cut under
// a short fade, then use a very small ease-in/out push on the wide shot.
const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
export function endingDirection(elapsed){
 if(!Number.isFinite(elapsed)||elapsed<0)return {directing:false,wide:false,fade:0,bars:0,ui:1,push:0};
 const wide=elapsed>=FIRE_WIDE_SHOT;
 const begin=FIRE_WIDE_SHOT-.78,blackIn=FIRE_WIDE_SHOT-.18,blackOut=FIRE_WIDE_SHOT+.18;
 const cutFade=smooth(begin,blackIn,elapsed)*(1-smooth(blackOut,FIRE_WIDE_SHOT+.78,elapsed));
 const finalFade=smooth(FIRE_DURATION-.70,FIRE_DURATION-.06,elapsed);
 return {directing:elapsed>=begin,wide,
  fade:Math.max(cutFade,finalFade),
  bars:smooth(begin-.22,blackIn,elapsed),
  ui:1-smooth(begin-.22,blackIn,elapsed),
  push:smooth(FIRE_WIDE_SHOT+.62,FIRE_DURATION-.70,elapsed)
 };
}
