import assert from 'node:assert/strict';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
import {ACTIVITIES} from '../dist/npc-routine.js';
import {npcSpaceFree} from '../dist/collision.js';
const hidden={x:NEST.x,z:NEST.z,y:.005,flying:false,flightAge:99,flightID:0};
function run(seed,seconds){
 const world=createRound({seed}),history={A:new Set(),B:new Set(),C:new Set()},completed={A:0,B:0,C:0},events=[];
 for(let i=0;i<seconds*30;i++){
  updateRound(world,hidden,1/30);
  const claims=world.activityClaims;
  for(const n of world.npcs){
   if(n.routine.task){
    const t=n.routine.task;
    assert.equal(claims[t.key],n.profile.id);
    if(n.routine.phase==='perform')history[n.profile.id].add(t.activity.id);
   }
   assert(npcSpaceFree(n.x,n.z),'NPC must stay in walkable space');
   assert.equal(n.state,'Daily Routine');
  }
  for(const e of world.events)if(e.type==='ActivityCompletedEvent'){completed[e.source]++;events.push([e.source,e.activity]);}
 }
 return {history:Object.fromEntries(Object.entries(history).map(([key,value])=>[key,[...value]])),completed,events};
}
for(const a of ACTIVITIES)assert(npcSpaceFree(a.anchor.x,a.anchor.z));
const first=run(19,100);
assert.deepEqual(first,run(19,100),'seed makes the routine repeatable');
assert.notDeepEqual(first.events,run(29,100).events,'different seed changes choices, not every-frame noise');
for(const id of ['A','B','C']){
 assert(first.history[id].length>=3,id+' must perform at least three distinct activities');
 assert(first.completed[id]>=3,id+' completes activities without player input');
}
const world=createRound({seed:19});
for(let i=0;i<240;i++)updateRound(world,hidden,1/30);
const actor=world.npcs[0];
assert(actor.routine.task);
const key=actor.routine.task.key;
actor.bb.fear=100;
updateRound(world,hidden,1/30);
assert.equal(actor.routine.task,null);assert.notEqual(world.activityClaims[key],actor.profile.id);
assert(world.events.some(e=>e.type==='ActivityInterruptedEvent'&&e.source===actor.profile.id));
console.log('PASS: independent needs/tasks, location claims, deterministic variation and interruption',JSON.stringify(first.history),JSON.stringify(first.completed));

// Opening should show purposeful activity without a fixed synchronized pause.
for(const seed of [19,29,197,2026,4294967295])for(const fps of [30,60,120]){
 const opening=createRound({seed,rhythmDefense:true});
 updateRound(opening,hidden,1/fps);
 for(const n of opening.npcs){
  assert(n.routine.task,`actor ${n.profile.id} selects an opening task immediately`);
  assert.notEqual(n.routine.phase,'idle');
 }
 for(let i=1;i<fps;i++)updateRound(opening,hidden,1/fps);
 for(const n of opening.npcs.slice(0,2))assert(n.speed>.035||n.routine.phase==='perform'||n.routine.phase==='face',`actor ${n.profile.id} moves or performs within one second`);
}