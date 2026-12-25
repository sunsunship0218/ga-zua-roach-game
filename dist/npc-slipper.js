// A personal prop is drawn from the actor. The bedroom display prop
// remains at its own immutable location and is never a gameplay resource.
export const SLIPPER_HOME=Object.freeze({x:1.60,z:-.15});
export const PICKUP_TIME=.80;
export const PICKUP_GRIP=.57;
export function createSlipper(){return {position:{...SLIPPER_HOME},holder:null,pickingBy:null,pickAt:0,pickStartedAt:0,grippedAt:null,deflected:null};}
export const holdsSlipper=(world,n)=>world.slipper.holder===n.profile.id;
export function cancelPickup(world,n){
 const s=world.slipper;n.bb.slipperFetchUntil=0;if(s.pickingBy===n.profile.id){s.pickingBy=null;s.pickAt=0;s.pickStartedAt=0;}
}
export function stowSlipper(world,n,emit){
 if(!holdsSlipper(world,n)||n.bb.attackAt||world.rhythmDefense)return false;
 const s=world.slipper;cancelPickup(world,n);s.holder=null;s.grippedAt=null;
 emit('SlipperStowedEvent',{source:n.profile.id});return true;
}
export function tickSlipper(world,n,{turn,emit},dt){
 const s=world.slipper,id=n.profile.id;
 if(s.deflected&&world.time<s.deflected.at+s.deflected.duration)return false;
 if(n.profile.courage<.5||(s.holder&&s.pickingBy!==id)||(s.pickingBy&&s.pickingBy!==id))return false;
 if(!s.pickingBy&&!n.bb.seen)return false;
 // Once the hand has reached the prop, complete the quick draw. If the
 // player disappears immediately before grip, return to search instead.
 if(s.pickingBy===id&&!s.holder&&!n.bb.seen&&world.time-n.bb.lastSeenAt>.22){cancelPickup(world,n);return false;}
 if(!s.pickingBy){
  s.deflected=null;s.pickingBy=id;s.pickStartedAt=world.time;s.pickAt=world.time+PICKUP_TIME;
  n.bb.slipperFetchUntil=s.pickAt;
  emit('SlipperPickupStartedEvent',{source:id,origin:'personal'});
 }
 const focus=n.bb.lastSeen;
 if(focus)turn(Math.atan2(focus.x-n.x,focus.z-n.z),dt);
 n.action='drawSlipper';
 if(!s.holder&&world.time>=s.pickStartedAt+PICKUP_TIME*PICKUP_GRIP){
  s.holder=id;s.grippedAt=world.time;emit('SlipperPickedUpEvent',{source:id,origin:'personal'});
 }
 if(world.time>=s.pickAt){s.pickingBy=null;s.pickAt=0;s.pickStartedAt=0;n.bb.slipperFetchUntil=0;emit('SlipperPickupFinishedEvent',{source:id,origin:'personal'});}
 return true;
}
