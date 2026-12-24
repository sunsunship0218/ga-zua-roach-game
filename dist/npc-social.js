// An interruptible two-person ambient scene. Roles and rendezvous belong
// to a shared coordinator; each participant still owns perception and BT.
import {npcSpaceFree} from './collision.js';
import {interruptRoutine} from './npc-routine.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const yaw=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const locations=[
 [{x:-.60,z:.46},{x:.20,z:.46}],
 [{x:1.60,z:.75},{x:2.40,z:.75}],
 [{x:-1.20,z:.70},{x:-1.20,z:1.50}],
 [{x:3.05,z:1.92},{x:3.75,z:2.42}],
].filter(pair=>pair.every(p=>npcSpaceFree(p.x,p.z)));
export function createSocial(){return {scene:null,nextCheck:8,cooldown:0,completed:0,cancelled:0,conflict:null};}
// A scare the other person actually heard leaves a shared social concern.
export function rememberSocialScare(world,source,target){
 if(source==='A'&&target==='B')world.social.conflict={expiresAt:world.time+38};
}
const isSafe=n=>!n.evacuated&&n.bb.fear<18&&!n.bb.seen;
function finish(world,emit,reason){
 const social=world.social,s=social.scene;if(!s)return;
 for(const id of s.roles){
  const n=world.npcs.find(a=>a.profile.id===id);if(!n)continue;
  n.routine.performance='idle';n.bb.navRoute=null;
  if(reason==='complete')n.routine.needs.social=Math.max(0,n.routine.needs.social-.82);
 }
 social.scene=null;social.cooldown=world.time+(reason==='complete'?12:5);
 if(reason==='complete')social.completed++;else social.cancelled++;
 emit(reason==='complete'?'SocialCompletedEvent':'SocialCancelledEvent',{source:s.roles[0],target:s.roles[1],reason,mode:s.mode});
}
export function prepareSocial(world,eligible,emit){
 const social=world.social,scene=social.scene;
 if(scene){
  if(scene.roles.some(id=>!eligible.has(id)))finish(world,emit,'interrupted');
  else if(world.time>scene.expiresAt)finish(world,emit,'timeout');
  else if(scene.phase==='talk'&&world.time>=scene.talkUntil)finish(world,emit,'complete');
  return;
 }
 const a=world.npcs.find(n=>n.profile.id==='A'),b=world.npcs.find(n=>n.profile.id==='B');
 if(!a||!b||world.time<social.nextCheck||world.time<social.cooldown)return;
 social.nextCheck=world.time+1.1;
 if(!eligible.has('A')||!eligible.has('B')||!isSafe(a)||!isSafe(b))return;
 const argument=!!social.conflict&&world.time<social.conflict.expiresAt;
 // Do not summon someone back across the house halfway through a purposeful
 // kitchen visit. Actual danger and the remembered conflict still interrupt.
 if(!argument&&[a,b].some(n=>n.routine.task?.activity.id==='visit-cook'))return;
 if(!argument&&(!a.routine.completed||!b.routine.completed))return;
 const socialHigh=world.rhythmDefenseEnabled?.52:.64,socialLow=world.rhythmDefenseEnabled?.34:.45;
 if(!argument&&(Math.max(a.routine.needs.social,b.routine.needs.social)<socialHigh||Math.min(a.routine.needs.social,b.routine.needs.social)<socialLow))return;
 const free=n=>!n.routine.task||(n.routine.phase==='perform'&&n.routine.task.deadline-world.time<1.6);
 const available=argument?[a]:[a,b].filter(free);if(!available.length)return;
 const initiator=available.sort((x,y)=>y.routine.needs.social-x.routine.needs.social)[0],listener=initiator===a?b:a;
 // The other NPC accepts only if their current activity is close to its end
 // or their social need is high enough to justify interrupting it.
 if(!argument&&!free(listener)&&listener.routine.needs.social<.78)return;
 const spots=locations.flatMap(pair=>[pair,[pair[1],pair[0]]]).sort((p,q)=>
  dist(initiator,p[0])+dist(listener,p[1])-dist(initiator,q[0])-dist(listener,q[1]));
 const spot=spots[0];if(!spot)return;
 const roles=[initiator.profile.id,listener.profile.id];
 for(const n of [initiator,listener])interruptRoutine(world,n,emit);
 if(argument)social.conflict=null;
 social.scene={mode:argument?'argument':'chat',roles,anchors:{[roles[0]]:spot[0],[roles[1]]:spot[1]},phase:'approach',ready:{},
  expiresAt:world.time+16,talkUntil:0,turn:0,turnStarted:0};
 emit('SocialInvitationEvent',{source:roles[0],target:roles[1],mode:social.scene.mode});
}
function argumentLine(world,scene,index,emit){
 if(scene.mode!=='argument')return;
 const id=scene.roles[index%2],actor=world.npcs.find(n=>n.profile.id===id);
 const clip=index===0?'a_scared':index===1?'b_wrong':'a_panic';
 emit('VoiceEvent',{source:id,x:actor.x,z:actor.z,clip,level:'argument',intensity:.8});
}
export function tickSocial(world,n,dt,{navigate,turn,emit}){
 const scene=world.social.scene;if(!scene||!scene.roles.includes(n.profile.id))return false;
 const id=n.profile.id,otherId=scene.roles.find(x=>x!==id),partner=world.npcs.find(o=>o.profile.id===otherId);
 const target=scene.anchors[id];n.action='wait';n.routine.performance='idle';
 if(scene.phase==='approach'){
  if(dist(n,target)>.15){n.action='walk';scene.ready[id]=false;navigate(target,.48,dt);return true;}
  const facing=yaw(n,partner);turn(facing,dt);scene.ready[id]=angleDiff(facing,n.yaw)<.21;
  if(scene.roles.every(k=>scene.ready[k])){
   scene.phase='talk';scene.turn=0;scene.turnStarted=world.time;scene.talkUntil=world.time+6.6;
   emit('SocialStartedEvent',{source:scene.roles[0],target:scene.roles[1],mode:scene.mode});argumentLine(world,scene,0,emit);
  }
  return true;
 }
 turn(yaw(n,partner),dt);
 const next=Math.floor((world.time-scene.turnStarted)/2.2);
 if(next!==scene.turn){scene.turn=next;emit('SocialTurnEvent',{source:scene.roles[next%2],target:scene.roles[1-next%2],mode:scene.mode});argumentLine(world,scene,next,emit);}
 n.routine.performance=scene.mode==='argument'?(scene.roles[scene.turn%2]===id?'argue':'defend'):scene.roles[scene.turn%2]===id?'talk':'listen';
 return true;
}
