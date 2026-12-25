import {nextNpcVoice} from './npc-voices.js';
import {createRoutine,tickRoutine,interruptRoutine} from './npc-routine.js';
import {createSlipper,holdsSlipper,tickSlipper,cancelPickup,stowSlipper} from './npc-slipper.js';
import {rememberThreat,knownThreat,perceivedConcern} from './npc-perception.js';
import {createSocial,prepareSocial,tickSocial,rememberSocialScare} from './npc-social.js';
import {NEST,CHAIR,DOORWAY,HOUSE,KITCHEN_REFUGE,COOK_STATION,inKitchen} from './bedroom.js';
import {ENDINGS,createEndingState,consumeEndingEvents,kitchenPanic,advancePotEnding} from './ending-system.js';
import {underFurniture,npcSpaceFree,segmentFurnitureBlocked} from './collision.js';
import {DEFENSE_ENCOUNTER,attackWindup} from './rhythm-defense.js';
import {npcSegmentClear,planNpcPath,KITCHEN_SPOTS} from './npc-navigation.js';
export {NEST};
// Shared Behavior Tree + per-NPC Blackboard. Units: meters, seconds, fear 0..100.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const copy=p=>({x:p.x,z:p.z});
const turn=(n,a,dt)=>{n.yaw+=Math.atan2(Math.sin(a-n.yaw),Math.cos(a-n.yaw))*Math.min(1,dt*10);};
export const NPC_PROFILES=[
 {id:'A',name:'膽小',start:{x:-.15,z:-.72},threshold:57,hearing:3.4,vision:1.38,courage:.25,run:1.46,patrol:[{x:-.55,z:-.9},{x:.1,z:-1.5},{x:-.15,z:-.72}]},
 {id:'B',name:'勇敢',start:{x:1.00,z:-.80},threshold:86,hearing:3.6,vision:1.48,courage:.8,run:1.68,patrol:[{x:1.05,z:-.8},{x:.8,z:-1.55},{x:1.15,z:-.3}]},
 {id:'C',name:'廚房',role:'cook',start:COOK_STATION,threshold:72,hearing:3.6,vision:1.52,courage:.45,run:1.60,patrol:[COOK_STATION]}
];
export function createRound({seed=19,rhythmDefense=false}={}){return {rhythmDefenseEnabled:rhythmDefense,rhythmDefense:null,status:'playing',time:0,activityClaims:{},social:createSocial(),slipper:createSlipper(),goalLatched:false,ending:null,endingState:createEndingState(),npcs:NPC_PROFILES.map(profile=>({
 profile,x:profile.start.x,z:profile.start.z,yaw:profile.role==='cook'?Math.PI:0,state:'Daily Routine',action:profile.role==='cook'?'cook':'wait',evacuated:false,speed:0,previousSpeed:0,
 bb:{fear:0,seen:false,lastSeen:null,lastSeenAt:-100,lastBuzz:null,lastBuzzAt:-100,startleUntil:0,heard:null,heardUntil:0,lastFlight:-1,panicUntil:0,attackAt:0,attackReady:rhythmDefense?DEFENSE_ENCOUNTER.spawnGrace:0,slipperFetchUntil:0,returningHome:false,attackTarget:null,attackKind:null,parryUntil:0,kitchenReported:false,accidentStart:null,accidentDone:false,escapeTarget:null,escapeChosenAt:-100,escapeCheckAt:0,escapeCheckPos:null,escapeWaitUntil:0,escapeVisits:{},kitchenWarned:false,buzz:false,navRoute:null,helpFrom:null,assistReported:false,patrolIndex:0,waitUntil:0,searchArrivedAt:0,nextVoiceAt:0,recentVoices:[],voiceGroup:null,lastVoiceAt:-100,voiceProtectUntil:0},routine:createRoutine(profile,seed),animTime:0
 })),events:[],history:[],seq:0};}
export function isNest(p){return dist(p,NEST)<NEST.r&&p.y<.07;}
export function isHidden(p){return !p.flying&&(isNest(p)||underFurniture(p.x,p.z,p.y));}
function segmentBlocked(a,b){
 return segmentFurnitureBlocked({x:a.x,y:a.action==='sit'?1.15:1.5,z:a.z},{x:b.x,y:b.y+.016,z:b.z});
}
function canSee(n,p){if(isHidden(p))return false;const d=dist(n,p);if(d<.22)return true;if(d>n.profile.vision+(p.flying?.20:0))return false;const facing=Math.cos(angle(n,p)-n.yaw);return facing>-.15&&!segmentBlocked(n,p);}
function free(world,n,x,z){return npcSpaceFree(x,z)&&dist({x,z},NEST)>.34&&world.npcs.every(o=>o===n||o.evacuated||dist(o,{x,z})>.32);}
function navigate(world,n,target,speed,dt,away=false,planned=false){
 // Route through the doorway rather than steering directly through a wall.
 if(!away&&!planned&&Math.abs(n.x-target.x)>.18&&((n.x<DOORWAY.x-.12&&target.x>DOORWAY.x+.12)||(n.x>DOORWAY.x+.12&&target.x<DOORWAY.x-.12))){
  if(Math.abs(n.z-DOORWAY.z)>.26)target={x:DOORWAY.x+(n.x<DOORWAY.x?-.52:.52),z:DOORWAY.z};
  else target={x:DOORWAY.x+(n.x<DOORWAY.x?.56:-.56),z:DOORWAY.z};
 }
 const base=angle(n,target)+(away?Math.PI:0);
 // Accelerate and brake within the same BT action, so locomotion isn't a
 // constant speed as soon as an NPC decides to flee or investigate.
 const desired=away?speed:Math.min(speed,Math.sqrt(2*3.8*Math.max(0,dist(n,target)-(planned?.015:.10))));
 const previous=n.previousSpeed||0,actual=previous+clamp(desired-previous,-4.8*dt,3.3*dt);
 const step=away?actual*dt:Math.min(actual*dt,dist(n,target));let choice=0,best=-1e9,found=false;
 for(const offset of (planned?[0,.35,-.35,.75,-.75,1.25,-1.25]:[0,.35,-.35,.75,-.75,1.25,-1.25,1.75,-1.75,2.5,-2.5,Math.PI])){
  const a=base+offset,dx=Math.sin(a),dz=Math.cos(a),x=n.x+step*dx,z=n.z+step*dz;if(!free(world,n,x,z))continue;
  const lookAhead=planned?Math.min(.34,dist(n,target)):.34;
  const horizon=free(world,n,n.x+dx*lookAhead,n.z+dz*lookAhead);const score=Math.cos(offset)*2+Math.cos(a-n.yaw)*.8+(horizon?1:-2);
  if(score>best){best=score;choice=a;found=true;}
 }
 if(found){n.x+=Math.sin(choice)*step;n.z+=Math.cos(choice)*step;turn(n,choice,dt);n.speed=dt>0?step/dt:0;}else turn(n,base,dt);
}
function navigatePlanned(world,n,target,speed,dt){
 const bb=n.bb;
 // A moving target updates at a bounded cadence. A stored path already
 // includes the doorway and obstacle corners, so do not steer it again.
 let nav=bb.navRoute;
 const change=nav?dist(nav.target,target):Infinity;
 if(!nav||change>.80||change>.22&&world.time>=nav.retryAt||nav.stalled&&world.time>=nav.retryAt){
  const path=planNpcPath(n,target);
  nav=bb.navRoute={target:copy(target),path,index:0,checkAt:world.time+.65,
   retryAt:world.time+.32,stalled:false,lastDistance:Infinity,lastIndex:-1};
 }
 if(!nav.path.length){nav.stalled=true;turn(n,angle(n,target),dt);return true;}
 while(nav.index<nav.path.length-1&&dist(n,nav.path[nav.index])<.14&&npcSegmentClear(n,nav.path[nav.index+1]))nav.index++;
 const point=nav.path[nav.index],remaining=dist(n,point);
 if(nav.index===nav.path.length-1&&remaining<.14){
  nav.stalled=false;turn(n,angle(n,target),dt);return true;
 }
 if(world.time>=nav.checkAt){
  nav.stalled=nav.lastIndex===nav.index&&nav.lastDistance-remaining<.055;
  nav.lastIndex=nav.index;nav.lastDistance=remaining;nav.checkAt=world.time+.65;
 }
 navigate(world,n,point,speed,dt,false,true);return false;
}
function emit(world,type,payload){const e={type,id:++world.seq,time:world.time,...payload};world.events.push(e);world.history.unshift(e);world.history=world.history.slice(0,10);return e;}
function change(n,state,action){n.state=state;n.action=action;}
// The existing bedroom front door is the staged exit. Actors vanish beyond
// its threshold; no additional player destination or collision rule is needed.
function evacuate(world,n,dt){
 const exit={x:2.50,z:3.12};
 if(dist(n,exit)<.25){
  n.evacuated=true;n.speed=0;change(n,'Evacuated','wait');
  emit(world,'NpcEvacuatedEvent',{source:n.profile.id});return;
 }
 change(n,'Panic','flee');navigatePlanned(world,n,exit,n.profile.run,dt);
}
function panic(world,n,p,dt){const bb=n.bb;
 if(n.state!=='Panic'){bb.panicUntil=world.time+7.5;bb.startleUntil=world.time+(n.profile.courage<.5?.32:.20);bb.attackAt=0;bb.attackTarget=null;const flyingPanic=n.profile.id==='B'&&p.flying;const clip=n.profile.id==='A'?'a_entry':flyingPanic?'b_entry_zh':'b_entry';bb.nextVoiceAt=world.time+(flyingPanic?3.0:n.profile.id==='A'?1.45:1.75);bb.voiceProtectUntil=bb.nextVoiceAt;bb.lastVoiceAt=world.time;bb.recentVoices=[flyingPanic?'b_run':clip,...bb.recentVoices].slice(0,2);emit(world,'ScreamEvent',{source:n.profile.id,x:n.x,z:n.z,radius:3.5,intensity:1,clip});if(n.profile.courage<.5)emit(world,'HelpRequestEvent',{source:n.profile.id,x:n.x,z:n.z,radius:3.5});}
 change(n,'Panic','flee');
 const threat=knownThreat(bb,world.time),concern=perceivedConcern(bb,world.time);
 if(world.time<bb.startleUntil){n.action='startle';if(concern)turn(n,angle(n,concern),dt);return;}
 // The chain sets up the kitchen objective, but lost threats do not keep
 // bedroom residents in panic forever. They may leave when the search expires.
 if(kitchenPursuitActive(world,n)){
  bb.panicUntil=Math.max(bb.panicUntil,world.time+1.0);
  if(world.endingState.stage==='burn'){evacuate(world,n,dt);return;}
  if(inKitchen(n)&&n.x>4.43){kitchenResponse(world,n,p,dt);return;}
  const refuge={x:KITCHEN_REFUGE.x,z:KITCHEN_REFUGE.z+(n.profile.id==='A'?.25:-.25)};
  navigatePlanned(world,n,refuge,n.profile.run,dt);
  return;
 }
 const ally=world.npcs.find(o=>o!==n);
 if(n.profile.courage<.5&&ally&&ally.state!=='Panic'&&dist(n,ally)<3.1&&!bb.seen){
  if(dist(n,ally)>.55)navigate(world,n,ally,n.profile.run,dt);
  else {n.action='panicWait';if(concern)turn(n,angle(n,concern),dt*.5);else n.yaw+=dt*.7;}
  return;
 }
 if(threat&&(dist(n,threat)<1.8||bb.seen||bb.buzz))navigate(world,n,threat,n.profile.run,dt,true);
 else {n.action='panicWait';if(concern)turn(n,angle(n,concern),dt*.5);else n.yaw+=dt*.7;}
}
// Panic subtree: choose an available safe place based on what this actor
// perceives rather than cycling fixed coordinates each frame. A short visible
// lookout/pant is allowed only after arriving, not as a dead-end.
function chooseKitchenSpot(world,n,p){
 const bb=n.bb,threat=knownThreat(bb,world.time);
 const peers=world.npcs.filter(o=>o!==n&&!o.evacuated);
 const ranked=KITCHEN_SPOTS.map((q,i)=>{
  const travel=dist(n,q),avoid=threat?Math.min(4,dist(q,threat))*1.80:0;
  const separation=Math.min(1.5,...peers.map(o=>dist(q,o)))*1.1;
  const reservation=peers.some(o=>o.bb.escapeTarget&&dist(q,o.bb.escapeTarget)<.35)?-3:0;
  const recent=world.time-(bb.escapeVisits[i]??-100)<5?-2.0:0;
  const previous=bb.escapeTarget&&dist(q,bb.escapeTarget)<.2?-4:0;
  const near=travel<.5?-5:0;
  const personal=n.profile.id==='A'?Math.max(0,2.5-dist(q,COOK_STATION))*.18:Math.min(2,dist(q,COOK_STATION))*.15;
  return {q,i,score:avoid+separation+reservation+recent+previous+near+personal-.24*travel};
 }).sort((a,b)=>b.score-a.score);
 for(const {q,i} of ranked){
  if(!planNpcPath(n,q).length)continue;
  bb.escapeTarget=copy(q);bb.escapeVisits[i]=world.time;bb.escapeChosenAt=world.time;
  bb.escapeCheckAt=world.time+.85;bb.escapeCheckPos=copy(n);bb.navRoute=null;bb.escapeWaitUntil=0;
  return true;
 }
 return false;
}
// Keep the initial refuge sequence (and its cook-accident objective),
// then allow both residents to recover instead of permanently latching AI.
export function kitchenPursuitActive(world,n){
 const e=world.endingState;
 if(!world.goalLatched||e.stage!=='pursue'||n.profile.role==='cook')return false;
 const observed=Math.max(n.bb.lastSeenAt,n.bb.lastBuzzAt);
 const latest=Math.max(e.goalAt,e.kitchenAt??-Infinity,observed);
 return world.time-latest<12;
}
function kitchenResponse(world,n,p,dt){
 const bb=n.bb;change(n,'Panic','flee');
 bb.panicUntil=Math.max(bb.panicUntil,world.time+1.1);
 if(!bb.kitchenWarned&&dist(n,COOK_STATION)<3.7){
  bb.kitchenWarned=true;
  emit(world,'KitchenWarningEvent',{source:n.profile.id,x:n.x,z:n.z,radius:3.6});
  emit(world,'VoiceEvent',{source:n.profile.id,x:n.x,z:n.z,clip:n.profile.id==='A'?'a_run':'b_run',level:'panic',intensity:.8});
 }
 const seenClose=(bb.seen||bb.buzz)&&dist(n,p)<1.15;
 if(bb.escapeTarget&&dist(n,bb.escapeTarget)<.25){
  if(seenClose&&world.time-bb.escapeChosenAt>.65){chooseKitchenSpot(world,n,p);}
  else{
   // Refuge is a destination, not a permanent patrol. Wait until a
   // genuine nearby threat makes the spot unsafe.
   n.action='panicWait';
   const concern=perceivedConcern(bb,world.time);
   if(concern)turn(n,angle(n,concern),dt*.6);
   return;
  }
 }
 if(!bb.escapeTarget){chooseKitchenSpot(world,n,p);}
 if(bb.escapeTarget&&world.time>=bb.escapeCheckAt){
  const stuck=bb.escapeCheckPos&&dist(n,bb.escapeCheckPos)<.16;
  bb.escapeCheckAt=world.time+.85;bb.escapeCheckPos=copy(n);
  // Replan only on a cadence; never skip multiple destinations per frame.
  if(stuck||(seenClose&&dist(p,bb.escapeTarget)<.65))chooseKitchenSpot(world,n,p);
 }
 if(bb.escapeTarget)navigatePlanned(world,n,bb.escapeTarget,n.profile.run,dt);
 else {n.action='panicWait';const concern=perceivedConcern(bb,world.time);if(concern)turn(n,angle(n,concern),dt);else n.yaw+=dt*.7;bb.escapeChosenAt=world.time;}
}
function attackReach(n,p,armed=false,accessible=false){return p.perchedOn===n.profile.id||(p.y<=.30?dist(n,p)<(armed?(accessible?.58:.45):.32):p.y<1.90&&dist(n,p)<(armed?(accessible?.78:.63):.49));}
function slipperBehavior(world,n,dt){
 const active=tickSlipper(world,n,{
  turn:(yaw,step)=>turn(n,yaw,step),emit:(type,payload)=>emit(world,type,payload)
 },dt);
 if(active)n.state='React to Cockroach';
 return active;
}
// The simulation owns attack resolution; the UI may submit exactly one
// outcome for the pending attack. The world is held until that outcome.
function beginRhythmDefense(world,n,p){
 const bb=n.bb,phase=clamp(1-(bb.attackAt-world.time)/attackWindup('slipper',world.rhythmDefenseEnabled),0,.94);
 const e=emit(world,'RhythmDefenseStartedEvent',{source:n.profile.id,kind:'slipper',target:{x:p.x,y:p.y,z:p.z},phase});
 world.rhythmDefense={id:e.id,source:e.source,target:e.target,phase,startedAt:world.time};
 return true;
}
export function resolveRhythmDefense(world,id,grade){
 const q=world.rhythmDefense;
 if(!q||q.id!==id||world.status!=='playing'||!['perfect','good','miss'].includes(grade))return false;
 const n=world.npcs.find(a=>a.profile.id===q.source);
 if(!n)return false;
 const bb=n.bb,hit=grade==='miss',target=q.target;
 world.events=[];world.rhythmDefense=null;
 bb.attackAt=0;bb.attackTarget=null;bb.attackReady=world.time+(hit?1.15:grade==='perfect'?2.8:2.0);
 emit(world,'AttackResolvedEvent',{source:q.source,hit,kind:'slipper',parried:!hit,grade,x:target.x,z:target.z});
 if(hit){world.status='lost';world.ending='squash';world.endingState.stage='squash';world.endingState.ending=ENDINGS.squash;
  world.endingState.squashHit={source:q.source,target:{...target}};
  emit(world,'HitEvent',{source:q.source,kind:'slipper'});emit(world,'SquashStartedEvent',{source:q.source,target:{...target}});return true;}
 // The prop has one owner. A successful parry disarms the attacker, then
 // makes it recoverable at a safe floor position after a short flight.
 const s=world.slipper,dx=n.x-target.x,dz=n.z-target.z,len=Math.hypot(dx,dz)||1;
 let land={x:n.x,z:n.z};
 for(const a of [1.3,-1.3,.65,-.65,2.1,-2.1,0]){
  const distance=grade==='perfect'?.92:.55,x=clamp(n.x+(dx*Math.cos(a)-dz*Math.sin(a))/len*distance,HOUSE.minX+.25,HOUSE.maxX-.25),
   z=clamp(n.z+(dx*Math.sin(a)+dz*Math.cos(a))/len*distance,HOUSE.minZ+.25,HOUSE.maxZ-.25);
  if(npcSpaceFree(x,z,.09)){land={x,z};break;}
 }
 s.holder=null;s.pickingBy=null;s.pickAt=0;s.pickStartedAt=0;s.grippedAt=null;s.position=land;
 const e=emit(world,'SlipperParriedEvent',{source:q.source,grade,x:target.x,y:target.y,z:target.z,landing:land});
 s.deflected={id:e.id,at:world.time,duration:grade==='perfect'?.72:.48,grade};
 bb.parryUntil=world.time+(grade==='perfect'?1.65:1.05);
 n.speed=n.previousSpeed=0;change(n,'Deflected','startle');n.animTime=0;
 return true;
}
function react(world,n,p,dt){const bb=n.bb,d=dist(n,p),armed=holdsSlipper(world,n);
 if(n.profile.courage<.5){change(n,'React to Cockroach','alert');turn(n,angle(n,p),dt);if(d<.6)navigate(world,n,p,.65,dt,true);return;}
 if(bb.attackAt){
  change(n,'React to Cockroach','attack');
  // Follow a visible moving target during the anticipation, then commit to a
  // fixed aim. The player can still dodge the final swing; no homing at impact.
  if(world.rhythmDefenseEnabled&&armed&&bb.attackKind==='slipper'&&bb.seen&&world.time<bb.attackAt-.50&&attackReach(n,p,true,true))bb.attackTarget={x:p.x,y:p.y,z:p.z};
  const aim=bb.attackTarget;
  if(aim)turn(n,angle(n,aim),dt);
  const hit=aim&&canSee(n,p)&&attackReach(n,p,armed,world.rhythmDefenseEnabled)&&Math.hypot(p.x-aim.x,p.z-aim.z,p.y-aim.y)<(bb.attackKind==='stomp'?.20:armed&&world.rhythmDefenseEnabled?.38:.28);
  // Early dodges remain valid. Intercept only a genuine impending slipper
  // collision; bare-handed swats and stomps keep their original behavior.
  if(world.rhythmDefenseEnabled&&armed&&bb.attackKind==='slipper'&&hit&&world.time>=bb.attackAt-.45){beginRhythmDefense(world,n,p);return;}
  if(world.time>=bb.attackAt){
   bb.attackAt=0;bb.attackReady=world.time+1.15;
   emit(world,'AttackResolvedEvent',{source:n.profile.id,hit:!!hit,kind:bb.attackKind,x:aim?.x??n.x,z:aim?.z??n.z});
   bb.attackTarget=null;
   if(hit){world.status='lost';emit(world,'HitEvent',{source:n.profile.id,kind:bb.attackKind});}
  }
  return;
 }
 if(world.slipper.pickingBy===n.profile.id&&slipperBehavior(world,n,dt))return;
 // The signature defense is available anywhere the brave actor actually
 // sees the insect, including the kitchen. No journey back to a floor prop.
 if(world.rhythmDefenseEnabled&&!armed&&bb.seen&&slipperBehavior(world,n,dt))return;
 if(bb.seen&&attackReach(n,p,armed,world.rhythmDefenseEnabled)&&world.time>=bb.attackReady){
  cancelPickup(world,n);
  bb.attackKind=armed?'slipper':p.y<=.30&&!p.perchedOn?'stomp':'swat';
  bb.attackTarget={x:p.x,y:p.y,z:p.z};bb.attackAt=world.time+attackWindup(bb.attackKind,world.rhythmDefenseEnabled);n.animTime=0;
  change(n,'React to Cockroach','attack');emit(world,'AttackEvent',{source:n.profile.id,kind:bb.attackKind,x:n.x,z:n.z});return;
 }
 if(!armed&&slipperBehavior(world,n,dt))return;
 if(!bb.seen){
  cancelPickup(world,n);
  if(armed&&bb.lastSeen&&world.time-bb.lastSeenAt<2){
   change(n,'Search','search');
   if(navigatePlanned(world,n,bb.lastSeen,.72,dt))n.action='lookAround';
  }
  return;
 }
 change(n,'React to Cockroach','chase');
 if(navigatePlanned(world,n,p,p.flying?.88:1.02,dt))n.action='lookAround';
}
function assist(world,n,p,dt){
 const bb=n.bb,ally=world.npcs.find(o=>o.profile.id===bb.helpFrom);
 if(!ally){bb.helpFrom=null;return;}
 change(n,'Assist','investigate');
 if(!bb.assistReported){bb.assistReported=true;emit(world,'AssistEvent',{source:n.profile.id,target:ally.profile.id,x:n.x,z:n.z});}
 if(dist(n,ally)>.65){if(navigatePlanned(world,n,ally,.85,dt))n.action='lookAround';}
 else {n.action='lookAround';const concern=perceivedConcern(bb,world.time);if(concern)turn(n,angle(n,concern),dt*.4);else n.yaw+=dt*.8;}
}
function investigate(world,n,p,dt){const bb=n.bb;change(n,'Investigate','investigate');if(dist(n,bb.heard)>.22){if(navigatePlanned(world,n,bb.heard,.68,dt))n.action='lookAround';}else {n.action='lookAround';n.yaw+=dt*1.3;}}
function search(world,n,p,dt){const bb=n.bb;change(n,'Search','search');if(dist(n,bb.lastSeen)>.25){if(navigatePlanned(world,n,bb.lastSeen,.6,dt))n.action='lookAround';}else {n.action='lookAround';n.yaw+=dt*1.5;}}
function ambient(world,n,dt){
 tickRoutine(world,n,dt,{
  navigate:(target,speed,step)=>navigatePlanned(world,n,target,speed,step),
  turn:(yaw,step)=>turn(n,yaw,step),
  emit:(type,payload)=>emit(world,type,payload)
 });
}
function shouldReturnHome(world,n){
 return n.profile.role!=='cook'&&(n.bb.returningHome||(inKitchen(n)&&n.routine.task?.activity.id!=='visit-cook'));
}
function returnHome(world,n,p,dt){
 const bb=n.bb;
 if(!bb.returningHome){bb.returningHome=true;bb.navRoute=null;
  emit(world,'ReturnHomeStartedEvent',{source:n.profile.id,x:n.x,z:n.z});}
 stowSlipper(world,n,(type,payload)=>emit(world,type,payload));
 change(n,'Return Home','walk');
 // Once back in a safe bedroom area, normal needs/tasks take over.
 // Don't force an occupied exact spawn point or repeat a doorway crossing.
 const home={x:n.profile.id==='A'?2.95:2.65,z:n.profile.id==='A'?1.68:2.25};
 if(n.x<DOORWAY.x-.65){
  bb.returningHome=false;bb.navRoute=null;bb.escapeTarget=null;bb.kitchenWarned=false;
  n.routine.cooldowns['visit-cook']=world.time+20;
  emit(world,'ReturnHomeCompletedEvent',{source:n.profile.id,x:n.x,z:n.z});change(n,'Daily Routine','wait');return;
 }
 navigatePlanned(world,n,home,.75,dt);
}
function daily(world,n,p,dt){stowSlipper(world,n,(type,payload)=>emit(world,type,payload));change(n,'Daily Routine','wait');if(!tickSocial(world,n,dt,{navigate:(target,speed,step)=>navigatePlanned(world,n,target,speed,step),turn:(yaw,step)=>turn(n,yaw,step),emit:(type,payload)=>emit(world,type,payload)}))ambient(world,n,dt);}
function cookEncounter(world,n,p){
 const e=world.endingState;
 return e.stage==='pursue'&&e.kitchenEntered&&inKitchen(p)&&dist(n,COOK_STATION)<.35&&
   dist(n,p)<.95&&p.y>.12&&p.y<2.15&&(p.flying||p.y>.70)&&
   (n.bb.seen||(dist(n,p)<.55&&!segmentBlocked(n,p)));
}
function cookAction(world,n,p,dt){
 const bb=n.bb;
 if(bb.accidentDone){interruptRoutine(world,n);evacuate(world,n,dt);return;}
 if(bb.accidentStart!==null){
  interruptRoutine(world,n);change(n,'Panic','stumble');
  turn(n,Math.PI,dt);
  if(world.time-bb.accidentStart>=1.05){
   bb.accidentDone=true;emit(world,'KitchenAccidentEvent',{source:'C',x:COOK_STATION.x,z:COOK_STATION.z});
  }
  return;
 }
 if(cookEncounter(world,n,p)){
  interruptRoutine(world,n);bb.accidentStart=world.time;bb.fear=100;bb.panicUntil=world.time+8;bb.voiceProtectUntil=world.time+1.4;bb.nextVoiceAt=world.time+1.4;
  change(n,'Panic','stumble');
  emit(world,'ScreamEvent',{source:'C',x:n.x,z:n.z,radius:3.5,intensity:1,clip:'a_entry'});
  emit(world,'KitchenStartleEvent',{source:'C',x:n.x,z:n.z});return;
 }
 // C has an assigned workstation. Hearing a scream interrupts cooking briefly,
 // but is not sufficient to cause the scripted accident.
 change(n,'Daily Routine','cook');
 if(dist(n,COOK_STATION)>.14){n.action='walk';if(navigatePlanned(world,n,COOK_STATION,.6,dt))n.action='cookAlert';return;}
 const startled=bb.seen||world.time<bb.heardUntil;
 if(startled){interruptRoutine(world,n);n.action='cookAlert';turn(n,bb.seen?angle(n,p):angle(n,bb.heard||p),dt);
  if(bb.seen&&world.time>=bb.nextVoiceAt){bb.nextVoiceAt=world.time+2.5;emit(world,'VoiceEvent',{source:'C',x:n.x,z:n.z,clip:'a_gasp',level:'face'});}
 }
 else {
  const visitor=world.npcs.find(o=>o!==n&&o.state==='Daily Routine'&&o.routine.phase==='perform'&&o.routine.task?.activity.id==='visit-cook'&&dist(n,o)<1.1);
  if(visitor){interruptRoutine(world,n);n.action='wait';n.routine.performance='listen';turn(n,angle(n,visitor),dt);}
  else {ambient(world,n,dt);if(n.action==='wait')n.action='cook';}
 }
}
// Root → Priority Selector: conditions are evaluated in priority order, same for both characters.
export const PRIORITY_SELECTOR=[
 {name:'Kitchen Routine / Accident',condition:(w,n)=>n.profile.role==='cook',tick:cookAction},
 {name:'Evacuate',condition:(w,n)=>w.endingState.stage==='burn',tick:(w,n,p,dt)=>evacuate(w,n,dt)},
 {name:'Deflected',condition:(w,n)=>w.time<n.bb.parryUntil,tick:(w,n)=>{n.speed=0;change(n,'Deflected','startle');}},
 {name:'Kitchen Defense',condition:(w,n,p)=>kitchenPursuitActive(w,n)&&n.profile.courage>=.5&&inKitchen(n)&&
  (!!n.bb.attackAt||(n.bb.seen&&n.bb.fear<50&&(w.rhythmDefenseEnabled||attackReach(n,p)))||
   (holdsSlipper(w,n)&&n.bb.fear<65&&(n.bb.seen||(n.bb.lastSeen&&w.time-n.bb.lastSeenAt<2)))),tick:react},
 {name:'Kitchen Response',condition:(w,n)=>kitchenPursuitActive(w,n)&&inKitchen(n)&&n.x>4.43,tick:kitchenResponse},
 {name:'Panic',condition:(w,n)=>w.time<n.bb.panicUntil||n.bb.fear>=n.profile.threshold,tick:panic},
 {name:'React to Cockroach',condition:(w,n)=>n.bb.seen||!!n.bb.attackAt||w.slipper.pickingBy===n.profile.id,tick:react},
 {name:'Assist',condition:(w,n)=>n.profile.courage>=.5&&!!n.bb.helpFrom&&w.time<n.bb.heardUntil,tick:assist},
 {name:'Investigate',condition:(w,n)=>!!n.bb.heard&&w.time<n.bb.heardUntil,tick:investigate},
 {name:'Search',condition:(w,n)=>!!n.bb.lastSeen&&w.time-n.bb.lastSeenAt<4.5,tick:search},
 {name:'Return Home',condition:shouldReturnHome,tick:returnHome},
 {name:'Daily Routine',condition:()=>true,tick:daily}
];
export function updateRound(world,p,dt){
 world.events=[];if(world.status!=='playing'||world.rhythmDefense)return;world.time+=dt;
 if(advancePotEnding(world,p,(type,payload)=>emit(world,type,payload))){for(const n of world.npcs){n.previousSpeed=n.speed;n.speed=0;}return;}
 for(const n of world.npcs){
  if(n.evacuated){n.speed=0;continue;}
  const bb=n.bb,d=dist(n,p);n.previousSpeed=n.speed;n.speed=0;bb.seen=canSee(n,p);bb.buzz=p.flying&&d<.82&&!segmentBlocked(n,p);
  rememberThreat(bb,p,world.time);
  if(bb.seen){
   const proximity=clamp(1.3-d,.15,1.1),rate=p.flying?(n.profile.courage<.5?60:38)*proximity:(n.profile.courage<.5?20:7)*proximity;
   bb.fear+=rate*dt;
   if(p.flying&&p.flightAge<.65&&bb.lastFlight!==p.flightID&&d<1.42){bb.lastFlight=p.flightID;bb.fear+=n.profile.courage<.5?68:55;}
   if(p.perchedOn===n.profile.id)bb.fear+=95*dt;
  }else bb.fear-=dt*(n.state==='Panic'?5:12);
  bb.fear=clamp(bb.fear,0,100);
 }
  const choices=world.npcs.map(n=>n.evacuated?null:PRIORITY_SELECTOR.find(node=>node.condition(world,n,p)));
 const eligible=new Set(world.npcs.filter((n,i)=>choices[i]?.name==='Daily Routine'&&!n.bb.seen&&n.bb.fear<18).map(n=>n.profile.id));
 prepareSocial(world,eligible,(type,payload)=>emit(world,type,payload));
 for(const [i,n] of world.npcs.entries()){
  const selected=choices[i];
  if(!selected){interruptRoutine(world,n);continue;}
  if(n.profile.role!=='cook'&&selected.name!=='Daily Routine')interruptRoutine(world,n,(type,payload)=>emit(world,type,payload));
  if(selected.name!=='React to Cockroach'&&selected.name!=='Kitchen Defense')cancelPickup(world,n);
  selected.tick(world,n,p,dt);
  if(world.rhythmDefense)break;
 }
 if(world.rhythmDefense)return;
 // A sustained reaction may emit additional voice lines. These do not feed fear back into the BT.
 for(const n of world.npcs){if(n.evacuated)continue;const voice=nextNpcVoice(n,p,world.time);if(voice)emit(world,'VoiceEvent',{source:n.profile.id,x:n.x,z:n.z,...voice});}
 // Deliver each scream event independently of sound playback. One event per panic entry.
 for(const e of [...world.events])if(e.type==='ScreamEvent'){
  for(const n of world.npcs)if(!n.evacuated&&n.profile.id!==e.source&&dist(n,e)<=Math.min(n.profile.hearing,e.radius)){
   const bb=n.bb;bb.heard={x:e.x,z:e.z};bb.heardUntil=world.time+4.2;
   bb.fear=clamp(bb.fear+(n.profile.courage<.5?46:38),0,100);
   emit(world,'HeardScreamEvent',{source:e.source,target:n.profile.id,x:e.x,z:e.z,parent:e.id});
   rememberSocialScare(world,e.source,n.profile.id);
  }
 }
 // Help is a semantic event, not an audio trigger. Brave NPC may assist.
 for(const e of [...world.events])if(e.type==='HelpRequestEvent'){
  for(const n of world.npcs)if(!n.evacuated&&n.profile.id!==e.source&&dist(n,e)<=Math.min(n.profile.hearing,e.radius)){
   n.bb.helpFrom=e.source;n.bb.heardUntil=Math.max(n.bb.heardUntil,world.time+5.5);n.bb.assistReported=false;
  }
 }
 for(const e of [...world.events])if(e.type==='KitchenWarningEvent'){
  for(const n of world.npcs)if(n.profile.role==='cook'&&!n.evacuated&&dist(n,e)<=Math.min(n.profile.hearing,e.radius)){
   n.bb.heard={x:e.x,z:e.z};n.bb.heardUntil=world.time+3.0;
   n.bb.fear=clamp(n.bb.fear+14,0,100);
   emit(world,'HeardKitchenWarningEvent',{source:e.source,target:n.profile.id,parent:e.id});
  }
 }
 for(const n of world.npcs){
  if(kitchenPanic(n)&&!n.bb.kitchenReported){n.bb.kitchenReported=true;emit(world,'KitchenPanicEvent',{source:n.profile.id,x:n.x,z:n.z});}
  else if(!kitchenPanic(n))n.bb.kitchenReported=false;
 }
 consumeEndingEvents(world,[...world.events],(type,payload)=>emit(world,type,payload));
}
