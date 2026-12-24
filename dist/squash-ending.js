// Pure timeline for the failed slipper parry. Seconds are presentation time,
// not simulation time: the NPC world stays frozen after the lethal contact.
import {HOUSE} from './bedroom.js';
import {verticalBounds,segmentFurnitureBlocked} from './collision.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export const SQUASH_CUT=.28,SQUASH_IMPACT=.48,SQUASH_HITSTOP=.08,SQUASH_LIFT=.82,SQUASH_DURATION=4.25,SQUASH_CARD_AT=1.65;
export function advanceSquashTime(age,frameMs){return age+Math.min(.033,Math.max(0,frameMs/1000));}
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
 return {directing:true,wide:t>=SQUASH_CUT,fade:smooth((t-3.55)/.65),bars:smooth(t/.24),ui:0,push:0,credits:0,complete:t>=SQUASH_DURATION};
}
export function squashPose(elapsed,shot){
 const t=Math.max(0,elapsed),impact=smooth((t-SQUASH_IMPACT+.018)/.018),settle=smooth((t-SQUASH_CUT)/(SQUASH_IMPACT-SQUASH_CUT));
 const q=shot.target;
 return {x:q.x,y:q.y+(shot.floor-q.y)*settle+.004,z:q.z,scaleX:1+.17*impact,scaleY:1-.91*impact,scaleZ:1+.13*impact,yaw:shot.heading};
}
export function squashCameraPose(elapsed,shot,aspect){
 const q=smooth((elapsed-1.82)/1.72),reveal=smooth((elapsed-SQUASH_LIFT)/.48);
 const r=(aspect<1?.39:.34)-.12*reveal+q*.78;
 const focus=squashPose(elapsed,shot),a=shot.bearing;
 const shakeAge=elapsed-SQUASH_IMPACT-SQUASH_HITSTOP,shake=shakeAge>=0&&shakeAge<.16?.009*Math.sin(shakeAge*62)*Math.exp(-shakeAge*24):0;
 return {x:clamp(focus.x+Math.sin(a)*r,HOUSE.minX+.035,HOUSE.maxX-.035),
  y:Math.min(HOUSE.height-.045,focus.y+.16+.005*reveal+1.50*q+shake),
  z:clamp(focus.z+Math.cos(a)*r,HOUSE.minZ+.035,HOUSE.maxZ-.035),
  focus:{x:focus.x,y:focus.y+.055*(1-reveal)+.025*reveal*(1-q)+.008,z:focus.z},fov:aspect<1?64:58};
}
// Hold the exact impact pose; then lift, inspect, and keep the corpse still.
export function squashAttackPose(impact,elapsed){
 const t=Math.max(0,elapsed),cut=SQUASH_CUT;
 if(t<cut){const back=smooth(t/cut);return {...impact,finishingSquash:true,strike:impact.strike+(.70-impact.strike)*back,phase:impact.phase+(.84-impact.phase)*back,crouch:impact.crouch+(1-impact.crouch)*back};}
 const drive=clamp((t-cut)/(SQUASH_IMPACT-cut))**2.5,lift=smooth((t-SQUASH_LIFT)/.48);
 return {...impact,finishingSquash:true,phase:.84+.16*drive-.16*lift,load:1-.30*lift,strike:.70+.30*drive-.65*lift,crouch:1-.12*lift,recoil:0,release:0};
}
export function squashStrikeTarget(elapsed,shot){
 const p=squashPose(elapsed,shot);
 // The sole local contact sits 5 mm below its origin; align it to the
 // flattened body on its actual supporting surface, not the pre-hit height.
 return {x:p.x,y:Math.max(shot.floor-.016,p.y-.020),z:p.z};
}
export function squashTwitch(elapsed){
 const t=elapsed-1.28;
 return t>=0&&t<.38?Math.sin(t*42)*Math.exp(-t*9)*.22:0;
}
