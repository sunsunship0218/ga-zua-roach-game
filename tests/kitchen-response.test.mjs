import assert from 'node:assert/strict';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
import {npcSpaceFree} from '../dist/collision.js';
import {planNpcPath,npcSegmentClear,KITCHEN_SPOTS} from '../dist/npc-navigation.js';
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const route=planNpcPath({x:1.5,z:-.5},{x:6.6,z:-1.6});
assert.ok(route.length>=2,'route around partition and island');
let last={x:1.5,z:-.5};
for(const q of route){assert.ok(npcSpaceFree(q.x,q.z));assert.ok(npcSegmentClear(last,q));last=q;}
assert.ok(d(last,{x:6.6,z:-1.6})<.15);
function tick(w,p,t){for(let i=0;i<t*60;i++)updateRound(w,p,1/60);}
function start(){
 const w=createRound(),p={x:0,z:.18,y:.6,flying:true,flightAge:0,flightID:1};
 tick(w,p,1);assert.ok(w.goalLatched);
 tick(w,{...p,x:NEST.x,z:NEST.z,y:0,flying:false},8);
 assert.ok(w.endingState.kitchenEntered);
 return w;
}
// User's reproduction: enter kitchen and hover near the old waypoint, or
// follow the panicked actors. Verify sustained locomotion for thirty seconds,
// not merely speed values (which could hide an oscillating path).
for(const [x,z] of [[4.9,1.5],[4.9,2],[5.4,1.5],[5.4,2],[6.5,1.2],[4.65,-1.6]]){
 const w=start(),p={x,z,y:2.36,flying:true,flightAge:1,flightID:2};
 let total=[0,0],still=[0,0],maxStill=[0,0],targets=[new Set(),new Set()];
 for(let i=0;i<30*60;i++){
  const before=w.npcs.slice(0,2).map(n=>({x:n.x,z:n.z}));
  updateRound(w,p,1/60);
  for(let j=0;j<2;j++){
   const n=w.npcs[j],m=d(before[j],n);total[j]+=m;still[j]=m<.001?still[j]+1/60:0;maxStill[j]=Math.max(maxStill[j],still[j]);
   assert.ok(npcSpaceFree(n.x,n.z));assert.ok(d(w.npcs[0],w.npcs[1])>.30);
   if(n.bb.escapeTarget)targets[j].add(n.bb.escapeTarget.x+':'+n.bb.escapeTarget.z);
  }
  assert.equal(w.status,'playing');
 }
 assert.ok(total.every(n=>n>14), 'both NPCs move through kitchen, not frozen');
 assert.ok(maxStill.every(n=>n<1.8), 'brief lookout allowed, no indefinite navigation stall: '+maxStill);
 assert.ok(targets.every(s=>s.size>=3),'multiple context-selected reachable goals');
 assert.equal(w.endingState.accidentAt,null);
}
// Courage is still meaningful when the player comes within reach.
const w=start(),b=w.npcs[1];b.bb.fear=0;b.bb.panicUntil=0;b.x=6.60;b.z=1.1;b.yaw=0;
const p={x:6.60,z:1.28,y:.0,flying:false,flightAge:99,flightID:0};
tick(w,p,.1);assert.equal(b.action,'attack');assert.equal(b.bb.attackKind,'stomp');
console.log('PASS: obstacle-aware route, six kitchen pressure cases, no deadlock, contextual goal variation, brave NPC defense');
