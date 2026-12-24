// Pure timeline for the failed slipper parry. Seconds are presentation time,
// not simulation time: the NPC world stays frozen after the lethal contact.
import {HOUSE} from './bedroom.js';
import {verticalBounds,segmentFurnitureBlocked} from './collision.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export const SQUASH_CUT=.10,SQUASH_IMPACT=.54,SQUASH_DURATION=4.65,SQUASH_CARD_AT=1.37;
export function createSquashShot(target,actor,heading=0){
 const floor=verticalBounds(target.x,target.z,target.y).floor;
 const dx=target.x-actor.x,dz=target.z-actor.z,angle=Math.atan2(dx,dz);
 // A close angle away from the attacker, avoiding nearby furniture.
 let bearing=angle;
 for(const add of [0,.50,-.50,1.10,-1.10,Math.PI]){
  const a=angle+add,probe={x:target.x+Math.sin(a)*.42,y:Math.min(HOUSE.height-.06,Math.max(target.y,floor)+.32),z:target.z+Math.cos(a)*.42};
  if(probe.x>HOUSE.minX+.03&&probe.x<HOUSE.maxX-.03&&probe.z>HOUSE.minZ+.03&&probe.z<HOUSE.maxZ-.03&&!segmentFurnitureBlocked({x:target.x,y:Math.max(floor,target.y)+.03,z:target.z},probe)){bearing=a;break;}
 }
 return {target:{...target},floor,bearing,heading};
}
export function squashDirector(elapsed){
 const t=Math.max(0,elapsed);
 return {directing:true,wide:t>=SQUASH_CUT,fade:smooth((t-3.60)/1.0),bars:smooth(t/.24),ui:0,push:0,credits:0,complete:t>=SQUASH_DURATION};
}
export function squashPose(elapsed,shot){
 const t=Math.max(0,elapsed),impact=smooth((t-SQUASH_IMPACT+.035)/.07),settle=smooth((t-SQUASH_IMPACT)/.48);
 const q=shot.target;
 return {x:q.x,y:q.y+(shot.floor-q.y)*settle+.004,z:q.z,scaleX:1+.17*impact,scaleY:1-.91*impact,scaleZ:1+.13*impact,yaw:shot.heading};
}
export function squashCameraPose(elapsed,shot,aspect){
 const t=Math.max(0,elapsed-SQUASH_CUT),q=smooth((t-1.37)/2.05),reveal=smooth((t-.65)/.55);
 const r=(aspect<1?.43:.39)-.20*reveal+q*.88;
 const focus=squashPose(elapsed,shot),a=shot.bearing;
 return {x:clamp(focus.x+Math.sin(a)*r,HOUSE.minX+.035,HOUSE.maxX-.035),
  y:Math.min(HOUSE.height-.045,focus.y+.26-.14*reveal+1.52*q),
  z:clamp(focus.z+Math.cos(a)*r,HOUSE.minZ+.035,HOUSE.maxZ-.035),
  focus:{x:focus.x,y:focus.y+.15*(1-reveal)+.04*reveal*(1-q)+.008,z:focus.z},fov:aspect<1?64:58};
}
export function squashAttackPose(impact,elapsed){
 const t=Math.max(0,elapsed);if(t<SQUASH_CUT)return {...impact};const drive=smooth((t-SQUASH_CUT)/Math.max(.01,SQUASH_IMPACT-SQUASH_CUT)),lift=smooth((t-.74)/.57);
 // Hold the sole through the hit, then lift the slipper enough to reveal
 // the flattened insect. It stays attached to the same actual hand.
 return {...impact,phase:.82+.18*drive-.30*lift,load:1-.35*lift,strike:.62+.38*drive-.84*lift,crouch:1-.42*lift,recoil:0,release:0};
}
