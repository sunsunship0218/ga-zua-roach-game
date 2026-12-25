// Ambient activity layer. The existing BT remains responsible for urgent
// reactions. A routine owns a task from selection through travel, facing,
// performance and cleanup; score once at the decision boundary, not per frame.
import {CHAIR,COOK_STATION,DESK} from './bedroom.js';
import {npcSpaceFree} from './collision.js';
const activity=(id,anchor,yaw,need,action,performance,duration,room='bedroom')=>
 Object.freeze({id,anchor:Object.freeze({...anchor}),yaw,need,action,performance,duration:Object.freeze(duration),room});
export const ACTIVITIES=Object.freeze([
 activity('rest-chair',CHAIR,Math.PI,'rest','sit','sit',[5,9]),
 activity('inspect-desk',{x:-.05,z:DESK.z+DESK.depth/2+.22},Math.PI,'curiosity','wait','inspect',[3.2,5.8]),
 activity('tidy-dresser',{x:-2.72,z:1.35},-Math.PI/2,'chore','wait','tidy',[3.4,6.4]),
 activity('check-wardrobe',{x:2.60,z:-.55},Math.PI/2,'chore','wait','inspect',[3,5]),
 activity('relax-bedside',{x:-1.52,z:-1.2},-Math.PI/2,'rest','wait','relax',[4,7]),
 activity('look-around',{x:2.65,z:1.4},.2,'curiosity','wait','look',[2.8,4.6]),
 activity('visit-cook',{x:6.62,z:-1.68},Math.PI,'social','wait','talk',[4.4,6.6],'shared'),
 activity('cook-stir',COOK_STATION,Math.PI,'cook','cook','stir',[5,8],'kitchen'),
 activity('cook-prep',COOK_STATION,Math.PI,'cook','cook','prep',[3,5.5],'kitchen'),
 activity('cook-check',COOK_STATION,Math.PI,'cook','cook','check',[2.5,4.5],'kitchen'),
]);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const offset=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const profiles={
 A:{rest:.15,curiosity:.48,chore:.12,social:.23},
 B:{rest:.48,curiosity:.12,chore:.30,social:.16},
 C:{cook:.5},
};
const bias={A:{'inspect-desk':.2,'relax-bedside':.15,'visit-cook':.48},B:{'rest-chair':.3,'check-wardrobe':.15,'visit-cook':.20},
 C:{'cook-stir':.2,'cook-prep':.08,'cook-check':.05}};
export function createRoutine(profile,seed=19){
 const initial=profiles[profile.id]||profiles.A;
 return {random:(seed^Math.imul(profile.id.charCodeAt(0),0x9e3779b1))>>>0,
  needs:{...initial},task:null,recent:[],cooldowns:{},performance:'idle',phase:'idle',
  selectedAt:0,completed:0,interrupted:0,lastScore:null};
}
function random(r){r.random=(Math.imul(r.random,1664525)+1013904223)>>>0;return r.random/4294967296;}
function claimKey(a){return a.room==='kitchen'?'cook-station':a.id;}
function claims(w){return w.activityClaims??(w.activityClaims={});}
function release(w,n){
 const r=n.routine,task=r.task;if(task&&claims(w)[task.key]===n.profile.id)delete claims(w)[task.key];
 r.task=null;r.performance='idle';r.phase='idle';n.bb.navRoute=null;
}
export function interruptRoutine(w,n,emit=()=>{}){
 const r=n.routine;if(!r?.task)return;
 const id=r.task.activity.id;r.interrupted++;release(w,n);r.cooldowns[id]=w.time+1.5;
 emit('ActivityInterruptedEvent',{source:n.profile.id,activity:id});
}
function choose(w,n){
 const r=n.routine,room=n.profile.role==='cook'?'kitchen':'bedroom',pool=ACTIVITIES.filter(a=>(a.room===room||(w.rhythmDefenseEnabled&&room==='bedroom'&&a.room==='shared'&&r.completed>0))&&npcSpaceFree(a.anchor.x,a.anchor.z));
 let best=null,bestScore=-Infinity;
 for(const a of pool){
  const owner=claims(w)[claimKey(a)];
  if(owner&&owner!==n.profile.id||w.time<(r.cooldowns[a.id]||0))continue;
  if(w.npcs.some(o=>o!==n&&!o.evacuated&&dist(o,a.anchor)<.36))continue;
  const recency=r.recent.includes(a.id)?-.62:0;
  const score=(r.needs[a.need]||0)*1.6+(bias[n.profile.id]?.[a.id]||0)+recency-dist(n,a.anchor)*(a.room==='shared'?.035:.13)+random(r)*.16;
  if(score>bestScore){best=a;bestScore=score;}
 }
 r.lastScore=best?{id:best.id,score:bestScore}:null;return best;
}
function begin(w,n,a,emit){
 const r=n.routine,key=claimKey(a);claims(w)[key]=n.profile.id;
 r.task={activity:a,key,deadline:0,lastProgress:w.time,lastDistance:dist(n,a.anchor),lastPosition:{x:n.x,z:n.z},travelDeadline:w.time+(a.room==='shared'?42:24),
  duration:a.duration[0]+random(r)*(a.duration[1]-a.duration[0])};
 r.selectedAt=w.time;r.phase='travel';r.performance='idle';n.bb.navRoute=null;
 emit('ActivitySelectedEvent',{source:n.profile.id,activity:a.id});
}
function complete(w,n,emit,failed=false){
 const r=n.routine,a=r.task.activity;
 if(!failed){r.completed++;r.needs[a.need]=Math.max(0,(r.needs[a.need]||0)-.65);}
 r.recent=[a.id,...r.recent.filter(id=>id!==a.id)].slice(0,2);
 r.cooldowns[a.id]=w.time+(failed?6:3);
 release(w,n);
 emit(failed?'ActivityBlockedEvent':'ActivityCompletedEvent',{source:n.profile.id,activity:a.id});
}
export function tickRoutine(w,n,dt,{navigate,turn,emit=()=>{}}){
 const r=n.routine;
 for(const key of Object.keys(r.needs))r.needs[key]=clamp(r.needs[key]+dt*(key==='rest'?.035:key==='cook'?.045:.025),0,1);
 n.action='wait';r.performance='idle';
 // Explicit scripted waits are opt-in; on entry, ambient actors choose a task immediately.
 if(w.time<n.bb.waitUntil&&n.profile.role!=='cook')return;
 if(!r.task){const a=choose(w,n);if(!a)return;begin(w,n,a,emit);}
 const t=r.task,a=t.activity,d=dist(n,a.anchor);
 if(r.phase==='travel'){
  if(d>.14){
   if(dist(n,t.lastPosition)>.06||t.lastDistance-d>.05){t.lastDistance=d;t.lastPosition={x:n.x,z:n.z};t.lastProgress=w.time;}
   if(w.time-t.lastProgress>3.5||w.time>t.travelDeadline){complete(w,n,emit,true);return;}
   n.action='walk';navigate(a.anchor,a.room==='shared'?.68:n.profile.id==='C'?.54:.42,dt);return;
  }
  r.phase='face';
 }
 if(r.phase==='face'){
  turn(a.yaw,dt);
  if(Math.abs(offset(a.yaw,n.yaw))>.17)return;
  r.phase='perform';t.deadline=w.time+t.duration;
  emit('ActivityStartedEvent',{source:n.profile.id,activity:a.id});
 }
 if(r.phase==='perform'){
  n.action=a.action;r.performance=a.performance;
  // Face authored contact anchor rather than the cockroach.
  turn(a.yaw,dt);
  if(w.time>=t.deadline)complete(w,n,emit);
 }
}
