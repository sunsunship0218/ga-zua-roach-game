import assert from 'node:assert/strict';
import {createRound,updateRound,kitchenPursuitActive,NEST} from '../dist/npc-ai.js';
import {COOK_STATION,DOORWAY,inKitchen} from '../dist/bedroom.js';
import {npcSpaceFree} from '../dist/collision.js';
import {SLIPPER_HOME} from '../dist/npc-slipper.js';
const hidden={x:NEST.x,z:NEST.z,y:0,flying:false,flightAge:99,flightID:0};
function simulate(w,p,seconds,dt=1/60){
 const events=[];
 for(let i=0;i<Math.round(seconds/dt);i++){
  updateRound(w,p,dt);events.push(...w.events);
  for(const n of w.npcs)assert.ok(npcSpaceFree(n.x,n.z),n.profile.id+' must stay in walkable space');
 }
 return events;
}
// Actual sight of a nearby player in the kitchen triggers personal draw and
// search. Losing that same player must return B through the doorway.
for(const fps of [30,60,120]){
 const w=createRound({rhythmDefense:true}),b=w.npcs[1];
 b.x=6.2;b.z=1.50;b.yaw=0;w.npcs[0].x=-2;w.npcs[0].z=.8;
 const visible={x:6.2,z:2.20,y:.04,flying:false,flightAge:99,flightID:0};
 const events=[...simulate(w,visible,1.1,1/fps),...simulate(w,hidden,32,1/fps)];
 assert.ok(events.some(e=>e.type==='SlipperPickedUpEvent'&&e.origin==='personal'&&e.source==='B'));
 assert.ok(events.some(e=>e.type==='SlipperStowedEvent'&&e.source==='B'));
 assert.equal(events.filter(e=>e.type==='ReturnHomeStartedEvent'&&e.source==='B').length,1);
 const returned=events.find(e=>e.type==='ReturnHomeCompletedEvent'&&e.source==='B');
 assert.ok(returned&&returned.x<DOORWAY.x-.65,'B returns physically via doorway');
 assert.ok(events.some(e=>e.type==='ActivityStartedEvent'&&e.source==='B'&&e.time>returned.time),'B resumes daily tasks');
 assert.equal(w.status,'playing');assert.deepEqual(w.slipper.position,SLIPPER_HOME);
}
// After the panic chain reaches the kitchen, no fresh visual/audio memory
// means residents recover. The fire objective stays latched for later play.
const w=createRound({rhythmDefense:false});
for(const n of w.npcs)n.bb.waitUntil=3.5;
const p={x:0,z:.8,y:0,flying:false,flightAge:99,flightID:0};
for(let i=0;i<75;i++){p.z-=.5/60;updateRound(w,p,1/60);}
Object.assign(p,{flying:true,flightID:1,flightAge:0,y:.6});
for(let i=0;i<42;i++){p.flightAge+=1/60;updateRound(w,p,1/60);}
assert.ok(w.goalLatched);
const recovery=simulate(w,hidden,42);
assert.equal(w.endingState.stage,'pursue');
assert.ok(w.endingState.kitchenEntered);
assert.ok(w.npcs.slice(0,2).every(n=>!kitchenPursuitActive(w,n)));
for(const n of w.npcs.slice(0,2)){
 const r=recovery.find(e=>e.type==='ReturnHomeCompletedEvent'&&e.source===n.profile.id);
 assert.ok(r&&r.x<DOORWAY.x-.65,n.profile.id+' returns after panic chain');
 assert.ok(recovery.some(e=>e.type==='ActivityStartedEvent'&&e.source===n.profile.id&&e.time>r.time));
}
assert.equal(w.endingState.accidentAt,null,'no accidental fire on recovery');
const chef=w.npcs[2];
const approach={x:chef.x,z:chef.z+.38,y:1.3,flying:true,flightID:2,flightAge:0};
simulate(w,approach,.35);
assert.equal(chef.action,'stumble','return home does not disable the authored ending');
console.log('PASS: actual search memory expires, 30/60/120Hz doorway return, stows personal prop, daily routine and delayed fire remain reachable');
