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
