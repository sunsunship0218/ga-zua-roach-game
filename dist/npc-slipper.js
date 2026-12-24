// A room prop with one owner. Decision logic consumes capabilities/observations;
// the renderer only follows its location and holder.
export const SLIPPER_HOME=Object.freeze({x:1.60,z:-.15});
export const PICKUP_TIME=1.25;
export const PICKUP_GRIP=.57;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createSlipper(){return {position:{...SLIPPER_HOME},holder:null,pickingBy:null,pickAt:0,pickStartedAt:0,grippedAt:null,deflected:null};}
export const holdsSlipper=(world,n)=>world.slipper.holder===n.profile.id;
export function cancelPickup(world,n){
 const s=world.slipper;n.bb.slipperFetchUntil=0;if(s.pickingBy===n.profile.id){s.pickingBy=null;s.pickAt=0;s.pickStartedAt=0;}
}
export function tickSlipper(world,n,{navigate,turn,emit},dt){
 const s=world.slipper,id=n.profile.id;
 if(s.deflected&&world.time<s.deflected.at+s.deflected.duration)return false;
 if(s.deflected)s.deflected=null;
 if(n.profile.courage<.5||(s.holder&&s.pickingBy!==id)||(s.pickingBy&&s.pickingBy!==id))return false;
 // In the playable encounter the brave actor prefers the recognizable tool;
 // it still needs a visible insect and a nearby, real prop.
 if(world.rhythmDefenseEnabled&&n.bb.seen&&distance(n,s.position)<=2.65)n.bb.slipperFetchUntil=world.time+6;
 if(!s.pickingBy&&(!(n.bb.seen||world.rhythmDefenseEnabled&&world.time<n.bb.slipperFetchUntil)||distance(n,s.position)>(world.rhythmDefenseEnabled?2.65:1.8)))return false;
 if(!s.pickingBy&&distance(n,s.position)>.24){n.action='fetchSlipper';navigate(s.position,.9,dt);return true;}
 turn(Math.atan2(s.position.x-n.x,s.position.z-n.z),dt);
 n.action='pickupSlipper';
 if(!s.pickingBy){s.pickingBy=id;s.pickStartedAt=world.time;s.pickAt=world.time+PICKUP_TIME;emit('SlipperPickupStartedEvent',{source:id});}
 if(!s.holder&&world.time>=s.pickStartedAt+PICKUP_TIME*PICKUP_GRIP){s.holder=id;s.grippedAt=world.time;emit('SlipperPickedUpEvent',{source:id});}
 if(world.time>=s.pickAt){s.pickingBy=null;s.pickAt=0;s.pickStartedAt=0;n.bb.slipperFetchUntil=0;emit('SlipperPickupFinishedEvent',{source:id});}
 return true;
}
