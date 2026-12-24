// A room prop with one owner. Decision logic consumes capabilities/observations;
// the renderer only follows its location and holder.
export const SLIPPER_HOME=Object.freeze({x:1.60,z:-.15});
export const PICKUP_TIME=.62;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createSlipper(){return {position:{...SLIPPER_HOME},holder:null,pickingBy:null,pickAt:0};}
export const holdsSlipper=(world,n)=>world.slipper.holder===n.profile.id;
export function cancelPickup(world,n){
 const s=world.slipper;if(s.pickingBy===n.profile.id){s.pickingBy=null;s.pickAt=0;}
}
export function tickSlipper(world,n,{navigate,turn,emit},dt){
 const s=world.slipper,id=n.profile.id;
 if(n.profile.courage<.5||s.holder||(s.pickingBy&&s.pickingBy!==id))return false;
 // Do not fetch a tool for an immediately reachable insect, or when the
 // actor has no recent reason to defend itself.
 if(!s.pickingBy&&(!n.bb.seen||distance(n,s.position)>1.8))return false;
 if(distance(n,s.position)>.24){n.action='fetchSlipper';navigate(s.position,.9,dt);return true;}
 turn(Math.atan2(s.position.x-n.x,s.position.z-n.z),dt);
 n.action='pickupSlipper';
 if(!s.pickingBy){s.pickingBy=id;s.pickAt=world.time+PICKUP_TIME;emit('SlipperPickupStartedEvent',{source:id});}
 if(world.time>=s.pickAt){s.holder=id;s.pickingBy=null;s.pickAt=0;emit('SlipperPickedUpEvent',{source:id});}
 return true;
}
