// Sensory memory stores observed information, never the player's current
// position after contact is lost. A scream marks the speaker, not the roach.
const copy=p=>({x:p.x,z:p.z});
export function rememberThreat(bb,player,now){
 if(bb.seen){bb.lastSeen=copy(player);bb.lastSeenAt=now;}
 if(bb.buzz){bb.lastBuzz=copy(player);bb.lastBuzzAt=now;}
}
export function knownThreat(bb,now){
 const visual=bb.lastSeen&&now-bb.lastSeenAt<4.5;
 const audible=bb.lastBuzz&&now-bb.lastBuzzAt<1.4;
 if(audible&&(!visual||bb.lastBuzzAt>bb.lastSeenAt))return bb.lastBuzz;
 if(visual)return bb.lastSeen;
 return null;
}
export function perceivedConcern(bb,now){
 return knownThreat(bb,now)||(now<bb.heardUntil?bb.heard:null);
}
