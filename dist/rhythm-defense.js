// Single-lane defensive QTE. Seconds, not frame counts; the caller supplies
// the same presentation/audio clock used to schedule the existing cues.
export const RHYTHM_DEFENSE=Object.freeze({lead:1.5,perfect:.055,good:.12,earlyGuard:.35,hitstop:.085});
// Game-facing encounter tuning. Keep legacy single-note timing separate.
export const DEFENSE_ENCOUNTER=Object.freeze({spawnGrace:5,ready:1.1,playbackRate:.67,noteTravel:1.05,perfect:.095,good:.20,earlyGuard:.20});
export function attackWindup(kind,enabled=true){
 if(!enabled)return kind==='stomp'?.48:kind==='slipper'?.56:.42;
 return kind==='slipper'?1.15:kind==='stomp'?.88:.84;
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const EPS=1e-7;
export function judgeRhythmPress(error,config=RHYTHM_DEFENSE){
 const a=Math.abs(error);return a<=config.perfect+EPS?'perfect':a<=config.good+EPS?'good':'miss';
}
export function createRhythmSession(now,config=RHYTHM_DEFENSE){
 const start=now,hitAt=start+config.lead;let grade=null,pressedAt=null,closed=false;
 return {
  hitAt,start,
  // Too early in the count-in is ignored; an early strike near the note
  // consumes it. Holding, repeating or clicking again cannot upgrade it.
  press(t){
   if(closed||grade!==null||t<hitAt-config.earlyGuard-EPS)return false;
   if(t>hitAt+config.good+EPS){grade='miss';return false;}
   pressedAt=t;grade=judgeRhythmPress(t-hitAt,config);return true;
  },
  view(t){
   const elapsed=Math.max(0,t-start),progress=clamp(elapsed/config.lead,0,1);
   return {elapsed,remaining:hitAt-t,progress,grade,pressedAt,showNote:grade===null&&elapsed<=config.lead+config.good,
    countIn:elapsed<config.lead,hitAt};
  },
  advance(t){
   if(closed)return null;
   if(grade===null&&t>hitAt+config.good+EPS)grade='miss';
   if(grade!==null&&t>=hitAt-EPS){closed=true;return grade;}
   return null;
  }
 };
}
// Presentation only: an attacker caught shortly before a confirmed collision
// continues toward contact in slow motion, rather than rewinding the pose.
export function rhythmStrikePhase(initial,progress){
 const q=clamp(progress,0,1),smooth=q*q*(3-2*q);
 return clamp(initial+(.94-initial)*smooth,0,.94);
}
