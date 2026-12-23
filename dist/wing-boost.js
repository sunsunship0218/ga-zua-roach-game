// Arcade wing impulse, independent of model animation and input device.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const BOOST_PULSE=.28,MIN_FLAP=.16;
export function createWingBoost(){
 let age=Infinity;
 function reset(){age=Infinity;}
 function press(){age=0;}
 function tick(dt,held,blocked=false,brake=0){
  const pulse=age<MIN_FLAP;
  const weight=blocked||!(held||pulse)?0:Math.pow(1-clamp(age/BOOST_PULSE,0,1),2)*(1-clamp(brake,0,1));
  age+=Math.max(0,dt);
  return {flapping:held||pulse,weight};
 }
 return {press,tick,reset};
}
// Boost temporarily raises the target, rather than raising the maximum
// cruise speed permanently. The pilot can brake/dive at any time.
export function applyWingBoost(command,weight){
 if(weight<=0)return command;
 return {...command,
  targetSpeed:command.targetSpeed+Math.max(0,1.85-command.targetSpeed)*weight,
  targetVertical:command.targetVertical+Math.max(0,2.20-command.targetVertical)*weight};
}
