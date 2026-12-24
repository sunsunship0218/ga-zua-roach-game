import {DESK} from '../dist/bedroom.js';
import assert from 'node:assert/strict';
import {createRound,updateRound,isHidden,NEST} from '../dist/npc-ai.js';
function simulate(w,p,seconds,change=()=>{}){for(let i=0;i<Math.round(seconds*60);i++){change(i);updateRound(w,p,1/60);}}
let w=createRound(),p={x:0,z:.8,y:0,flying:false,flightAge:99,flightID:0};
// Fixed-position encounter fixture: keep actors in the approach layout until the first scare.
for(const n of w.npcs)n.bb.waitUntil=3.5;
simulate(w,p,1.25,()=>p.z-=.5/60);
p.flying=true;p.flightID=1;p.flightAge=0;p.y=.6;simulate(w,p,.7,()=>{p.flightAge+=1/60;});
assert.ok(w.goalLatched);assert.equal(w.history.filter(e=>e.type==='ScreamEvent').length,2);assert.ok(w.history.some(e=>e.type==='HeardScreamEvent'&&e.source==='A'&&e.target==='B'));
p={...p,x:NEST.x,z:NEST.z,y:0,flying:false};simulate(w,p,8);
assert.equal(w.status,'playing','NPCs fleeing on their own must not trigger fire');
assert.equal(w.endingState.stage,'pursue');assert.ok(w.endingState.kitchenEntered);
const chef=w.npcs.find(n=>n.profile.id==='C');
assert.ok(['cook','cookAlert'].includes(chef.action),'cook stays at the workstation after bedroom panic');
const distances=[0,0],fleeing=w.npcs.slice(0,2).map(n=>({x:n.x,z:n.z}));
for(let i=0;i<120;i++){updateRound(w,p,1/60);w.npcs.slice(0,2).forEach((n,i)=>{distances[i]+=Math.hypot(n.x-fleeing[i].x,n.z-fleeing[i].z);fleeing[i]={x:n.x,z:n.z};});}
assert.ok(w.npcs.slice(0,2).every((n,i)=>distances[i]>.65||n.action==='panicWait'&&n.bb.escapeTarget&&Math.hypot(n.x-n.bb.escapeTarget.x,n.z-n.bb.escapeTarget.z)<.25),'retreaters travel to refuge or wait at their arrived safe position');
assert.equal(w.endingState.accidentAt,null,'no accident without a cook encounter');
p={...p,x:chef.x,z:chef.z+.38,y:1.3,flying:true,flightID:2,flightAge:0};simulate(w,p,.35,()=>p.flightAge+=1/60);
assert.equal(chef.action,'stumble');assert.equal(w.endingState.stage,'pursue');
simulate(w,p,1.1,()=>p.flightAge+=1/60);
assert.equal(w.endingState.stage,'burn');assert.equal(w.status,'playing','accident only opens escape phase');
assert.ok(chef.bb.accidentDone);assert.ok(w.history.some(e=>e.type==='KitchenAccidentEvent'));
const cookBefore={x:chef.x,z:chef.z};p={...p,x:6.5,z:0,y:.9,flying:true};simulate(w,p,2);
assert.ok(Math.hypot(chef.x-cookBefore.x,chef.z-cookBefore.z)>1,'cook visibly runs away after accident');
p={...p,x:6.5,z:0,y:.8,flying:true};simulate(w,p,4);
assert.equal(w.status,'playing','visible sequence must finish first');
simulate(w,p,6);assert.equal(w.status,'won');assert.equal(w.ending,'fire');
w=createRound();p={x:1.00,z:-.65,y:0,flying:false,flightAge:99,flightID:0};simulate(w,p,1);assert.equal(w.status,'lost');assert.ok(w.history.some(e=>e.type==='HitEvent'));
w=createRound();p={x:DESK.x,z:DESK.z,y:.01,flying:false,flightAge:99,flightID:0};assert.ok(isHidden(p));simulate(w,p,1);assert.equal(w.status,'playing');assert.ok(w.npcs.every(n=>!n.bb.seen));
w=createRound();p={x:-.15,z:.4,y:.4,flying:true,flightAge:0,flightID:1};w.npcs[1].yaw=Math.PI;simulate(w,p,1/60,()=>p.flightAge+=1/60);assert.ok(w.history.some(e=>e.type==='HeardScreamEvent'));p={x:0,z:1.85,y:0,flying:false,flightAge:99,flightID:1};simulate(w,p,.2);assert.ok(['Investigate','Assist','Panic'].includes(w.npcs[1].state));
console.log('PASS: simultaneous panic, event propagation, win, hit/loss, hidden state, investigation');
w=createRound();p={x:-.15,z:.40,y:0,flying:false,flightAge:99,flightID:0};simulate(w,p,.3);assert.equal(w.npcs[0].state,'React to Cockroach');p={x:DESK.x,z:DESK.z,y:.01,flying:false,flightAge:99,flightID:0};simulate(w,p,.3);assert.equal(w.npcs[0].state,'Search');simulate(w,p,8);assert.equal(w.npcs[0].state,'Daily Routine');
w=createRound();w.npcs[1].x=6;w.npcs[1].z=2;
p={x:0,z:.2,y:.65,flying:true,flightAge:0,flightID:1};simulate(w,p,.7,()=>p.flightAge+=1/60);assert.ok(!w.goalLatched);
p={x:DESK.x,z:DESK.z,y:.01,flying:false,flightAge:99,flightID:1};simulate(w,p,25);assert.ok(w.npcs.every(n=>n.state==='Daily Routine'&&n.bb.fear===0));assert.equal(w.status,'playing');console.log('PASS: last-seen search and recovery to routine');
// Telegraph, dodge, then distinct swat and stomp damage.
w=createRound();p={x:1,z:-.65,y:0,flying:false,flightAge:99,flightID:0};simulate(w,p,.12);assert.equal(w.npcs[1].bb.attackKind,'stomp');p.x=1.8;simulate(w,p,.5);assert.equal(w.status,'playing');assert.ok(w.history.some(e=>e.type==='AttackResolvedEvent'&&!e.hit));
w=createRound();p={x:1,z:-.45,y:1.2,flying:true,flightAge:99,flightID:0};simulate(w,p,.12);assert.equal(w.npcs[1].bb.attackKind,'swat');simulate(w,p,.6);assert.equal(w.status,'lost');
console.log('PASS: attacks are telegraphed, dodgeable, and reach-dependent');
