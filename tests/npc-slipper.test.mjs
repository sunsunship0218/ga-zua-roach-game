import assert from 'node:assert/strict';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
import {PICKUP_TIME,SLIPPER_HOME} from '../dist/npc-slipper.js';
function setup(){const w=createRound();w.npcs[0].x=-2;w.npcs[0].z=.8;return w;}
const player=()=>({x:1.1,z:.4,y:.03,flying:false,flightAge:99,flightID:0});
let w=setup(),p=player(),events=[];
for(let i=0;i<240&&w.status==='playing';i++){updateRound(w,p,1/60);events.push(...w.events);}
assert.equal(w.slipper.holder,'B');assert.equal(w.status,'lost');
assert.ok(events.find(e=>e.type==='SlipperPickupStartedEvent'&&e.origin==='personal'));
assert.deepEqual(w.slipper.position,SLIPPER_HOME);
assert.ok(events.find(e=>e.type==='SlipperPickedUpEvent'));
assert.ok(events.find(e=>e.type==='HitEvent'&&e.kind==='slipper'));
w=setup();p=player();events=[];
for(let i=0;i<240;i++){
 updateRound(w,p,1/60);events.push(...w.events);
 if(w.events.some(e=>e.type==='AttackEvent'&&e.kind==='slipper')){p.x=NEST.x;p.z=NEST.z;p.y=0;break;}
}
for(let i=0;i<45;i++){updateRound(w,p,1/60);events.push(...w.events);}
assert.equal(w.status,'playing');assert.ok(events.some(e=>e.type==='AttackResolvedEvent'&&e.kind==='slipper'&&!e.hit));
w=setup();p=player();
for(let i=0;i<90&&!w.slipper.pickingBy;i++)updateRound(w,p,1/60);
assert.equal(w.slipper.pickingBy,'B');
p={...p,x:NEST.x,z:NEST.z,y:0};for(let i=0;i<Math.ceil(.30*60);i++)updateRound(w,p,1/60);
assert.equal(w.slipper.pickingBy,null);assert.equal(w.slipper.holder,null);
console.log('PASS: personal draw, timed grip, unchanged ground prop, attack windup, dodge, interruption and reset');
