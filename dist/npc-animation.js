// Animation is a presentation layer; AI chooses actions, gait measures motion,
// and this controller owns clip weights, phase and interruption.
import {pickupClipPhase} from './npc-pickup-pose.js';
import {gaitClipPhase} from './footsteps.js';
const clips=['Idle_Loop','Sitting_Idle_Loop','Walk_Loop','Sprint_Loop','Hit_Chest','Punch_Jab','Crouch_Fwd_Loop','Crouch_Idle_Loop','Fixing_Kneeling'];
const reactions=new Set(['startle','alert','panicWait','cookAlert','stumble']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createNpcAnimator(definitions,{offset=0}={}){
 for(const name of clips)if(!(definitions[name]?.duration>0))throw Error('Missing NPC clip: '+name);
 let currentAction=null,attackAt=null,elapsed=0,initialized=false;
 const weights=Object.fromEntries(clips.map(k=>[k,0]));
 const phases=Object.fromEntries(clips.map(k=>[k,0]));
 let idleClock=offset,sitClock=offset*.7;
 function tick({action='wait',attackKind=null,attackTime=null,state='',pickupProgress=0,motion},dt){
  const step=clamp(dt||0,0,.1);
  const key=reactions.has(action)?'startle':action;
  if(key!==currentAction||(key==='attack'&&attackTime!==attackAt)){currentAction=key;attackAt=attackTime;elapsed=0;}
  elapsed+=step;idleClock+=step;sitClock+=step;
  phases.Idle_Loop=(idleClock%definitions.Idle_Loop.duration)/definitions.Idle_Loop.duration;
  phases.Sitting_Idle_Loop=(sitClock%definitions.Sitting_Idle_Loop.duration)/definitions.Sitting_Idle_Loop.duration;
  phases.Walk_Loop=gaitClipPhase(motion.phase,'Walk_Loop');
  phases.Sprint_Loop=gaitClipPhase(motion.phase,'Sprint_Loop');
  phases.Crouch_Fwd_Loop=gaitClipPhase(motion.phase,'Walk_Loop');
  phases.Crouch_Idle_Loop=(idleClock%definitions.Crouch_Idle_Loop.duration)/definitions.Crouch_Idle_Loop.duration;
  if(action==='pickupSlipper')phases.Fixing_Kneeling=pickupClipPhase(pickupProgress);
  if(key==='startle')phases.Hit_Chest=clamp(elapsed/definitions.Hit_Chest.duration,0,.9999);
  if(key==='attack')phases.Punch_Jab=clamp(elapsed*1.65/definitions.Punch_Jab.duration,0,.9999);
  const target=Object.fromEntries(clips.map(k=>[k,0]));
  if(action==='pickupSlipper')target.Fixing_Kneeling=1;
  else if(state==='Search')target[motion.moving&&motion.speed>.035?'Crouch_Fwd_Loop':'Crouch_Idle_Loop']=1;
  else if(motion.moving&&motion.speed>.035){
   target.Walk_Loop=1-motion.weight;target.Sprint_Loop=motion.weight;
  }else if(action==='sit')target.Sitting_Idle_Loop=1;
  else if(action==='attack'&&attackKind!=='stomp')target.Punch_Jab=1;
  else if(reactions.has(action)&&elapsed<definitions.Hit_Chest.duration)target.Hit_Chest=1;
  else target.Idle_Loop=1;
  // Exponential crossfade keeps a normalized blend under uneven frame times.
  const alpha=initialized?1-Math.exp(-step*15):1;initialized=true;
  for(const name of clips)weights[name]+=(target[name]-weights[name])*alpha;
  const active=clips.filter(name=>weights[name]>.0001);
  const sum=active.reduce((n,name)=>n+weights[name],0)||1;
  return active.map(name=>[name,phases[name],weights[name]/sum]);
 }
 return {tick};
}
