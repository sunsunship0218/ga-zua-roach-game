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
// NPCs may retreat while a player is close, but must stop pacing when
// their refuge is safe. Test 30 seconds with the player high above reach.
for(const [x,z] of [[4.9,1.5],[4.9,2],[5.4,1.5],[5.4,2],[6.5,1.2],[4.65,-1.6]]){
 const w=start(),p={x,z,y:2.36,flying:true,flightAge:1,flightID:2};
 let finalDistance=[0,0];
 for(let i=0;i<30*60;i++){
  const before=w.npcs.slice(0,2).map(n=>({x:n.x,z:n.z}));
  updateRound(w,p,1/60);
  for(let j=0;j<2;j++){
   const n=w.npcs[j];if(i>=25*60)finalDistance[j]+=d(before[j],n);
   assert.ok(npcSpaceFree(n.x,n.z));assert.ok(d(w.npcs[0],w.npcs[1])>.30);
  }
  assert.equal(w.status,'playing');
 }
 for(const [i,n] of w.npcs.slice(0,2).entries()){
  // A visible airborne player may maintain the lookout. If the threat was
  // lost, walking home or an already-resumed bedroom activity is correct.
  if(n.action==='panicWait'){
   assert.ok(d(n,n.bb.escapeTarget)<.25,'still-active lookout at a reachable refuge');
   assert.ok(finalDistance[i]<.15,'no perpetual patrol while waiting at refuge');
  }else assert.ok(n.bb.returningHome||n.x<3.35,'lost threat transitions to a purposeful return');
 }
 assert.equal(w.endingState.accidentAt,null);
 tick(w,{x:NEST.x,z:NEST.z,y:0,flying:false,flightAge:99,flightID:2},42);
 for(const n of w.npcs.slice(0,2)){
  assert.ok(n.x<3.35,'once the high player actually leaves, the actor returns to bedroom');
  assert.equal(n.state,'Daily Routine');
 }
}
// A holding NPC pursuing the roach on the partition cannot physically
// reach that target. Stop at the reachable wall-side cell instead of circling.
{
 const w=createRound({rhythmDefense:true});w.goalLatched=true;w.endingState.stage='pursue';w.endingState.kitchenEntered=true;w.endingState.goalAt=0;w.endingState.kitchenAt=0;
 const b=w.npcs[1];b.x=4.65;b.z=.7;b.yaw=Math.PI;w.slipper.holder='B';w.npcs[0].x=-2;w.npcs[0].z=.8;
 const p={x:4.08,z:.35,y:2.2,flying:false,flightID:0,flightAge:99};
 let after=0;
 for(let i=0;i<8*60;i++){
  const old={x:b.x,z:b.z};updateRound(w,p,1/60);
  assert.ok(npcSpaceFree(b.x,b.z));
  if(i>=2*60)after+=d(old,b);
 }
 assert.equal(b.action,'lookAround');assert.ok(after<.10,'armed actor stops rather than walking in place');
 const reachable=b.bb.navRoute.path.at(-1);assert.ok(d(b,reachable)<.14);
 assert.equal(w.slipper.holder,'B');
 const near={...p,x:b.x+.18,z:b.z,y:.01};tick(w,near,.15);
 assert.ok(b.bb.attackAt>0||b.action==='attack'||b.action==='chase');
}
// Safe waiting is not a frozen AI: a player approaching the refuge
// triggers a new reachable route, even when the brave actor holds a prop.
{
 const w=start();tick(w,{x:NEST.x,z:NEST.z,y:0,flying:false,flightAge:99,flightID:1},4);
 const b=w.npcs[1];w.slipper.holder='B';b.bb.fear=90;
 const old={...b.bb.escapeTarget},before={x:b.x,z:b.z};
 tick(w,{x:b.x+.2,z:b.z,y:.6,flying:true,flightID:2,flightAge:0},1);
 assert.ok(d(old,b.bb.escapeTarget)>.35&&d(before,b)>.35);
 assert.equal(b.action,'flee');assert.equal(w.slipper.holder,'B');
}
// Courage is still meaningful when the player comes within reach.
const w=start(),b=w.npcs[1];b.bb.fear=0;b.bb.panicUntil=0;b.x=6.60;b.z=1.1;b.yaw=0;
const p={x:6.60,z:1.28,y:.0,flying:false,flightAge:99,flightID:0};
tick(w,p,.1);assert.equal(b.action,'attack');assert.equal(b.bb.attackKind,'stomp');
console.log('PASS: obstacle-aware route, six kitchen refuge/return cases, unreachable armed pursuit and renewed defense');
