import assert from 'node:assert/strict';
import {advanceAirMotion,TAKEOFF_SPEED,TAKEOFF_VERTICAL,launchVerticalVelocity} from '../dist/air-flight.js';
import {skyAltitude} from '../dist/sky-flight.js';
import {moveHorizontal,verticalBounds,settleSupport} from '../dist/collision.js';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
// Exercise the complete gameplay loop using the same movement, collision,
// flight and NPC functions as the game: launch -> scare -> turn -> land -> nest.
const world=createRound(),dt=1/60;
let x=0,z=.8,y=0,vy=TAKEOFF_VERTICAL,heading=0,speed=TAKEOFF_SPEED,flying=true,blocked=0;
for(let i=0;i<600&&world.status==='playing';i++){
 const time=i*dt;
 if(flying){
  const flapping=time<.85,desiredYaw=flapping?0:Math.atan2(x-NEST.x,z-NEST.z);
  const r=advanceAirMotion({heading,speed,desiredYaw,throttle:time>1.5?-.3:0,pitch:flapping?.06:-.3,flapping,blocked:blocked>.085},dt);
  heading=r.heading;const p=moveHorizontal(x,z,y,r.x*dt,r.z*dt),moved=Math.hypot(p.x-x,p.z-z);speed=moved/dt;blocked=moved<r.speed*dt*.4?blocked+dt:0;x=p.x;z=p.z;
  const b=verticalBounds(x,z,y),n=skyAltitude(y,vy,blocked>.085?Math.min(r.vertical,-.46):r.vertical,dt,b.floor,b.ceiling);
  y=n.height;vy=n.velocity;if(n.landed)flying=false;
 }else{
  const dx=NEST.x-x,dz=NEST.z-z,d=Math.hypot(dx,dz);
  if(d>0){const p=moveHorizontal(x,z,y,dx/d*Math.min(d,.68*dt),dz/d*Math.min(d,.68*dt));x=p.x;z=p.z;}
 }
 updateRound(world,{x,z,y,flying,flightID:1,flightAge:time},dt);
}
assert.ok(world.goalLatched);assert.equal(world.status,'playing','initial scare and NPC retreat cannot win');
assert.equal(world.endingState.stage,'pursue');assert.ok(world.endingState.kitchenEntered);
let flightID=1,flightAge=10,fallVy=0;
const stepRound=()=>updateRound(world,{x,z,y,flying,flightID,flightAge},dt);
function walkTo(tx,tz){
 for(let i=0;i<1200&&Math.hypot(tx-x,tz-z)>.035&&world.status==='playing';i++){
  const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),p=moveHorizontal(x,z,y,dx/d*Math.min(d,.75*dt),dz/d*Math.min(d,.75*dt));
  x=p.x;z=p.z;const support=settleSupport(y,fallVy,verticalBounds(x,z,y).floor,dt);y=support.height;fallVy=support.velocity;stepRound();
 }
 assert(world.status==='won'||Math.hypot(tx-x,tz-z)<.06,'walked through real collision map to '+tx+','+tz+' from '+x+','+z);
}
// Exit the nest through its open side and cross the doorway to the kitchen.
assert.equal(flying,false);walkTo(0,1.35);walkTo(4.7,1.35);walkTo(4.7,1.94);walkTo(6.66,1.94);walkTo(6.66,-1.40);
assert.equal(world.status,'playing');
const target=world.npcs.find(n=>n.profile.id==='C');assert.ok(target);
flightID++;flightAge=0;flying=true;vy=TAKEOFF_VERTICAL;
heading=Math.atan2(x-target.x,z-target.z);speed=TAKEOFF_SPEED;blocked=0;
for(let i=0;i<240&&world.endingState.stage!=='burn';i++){
 const desiredYaw=Math.atan2(x-target.x,z-target.z);
 const r=advanceAirMotion({heading,speed,desiredYaw,throttle:0,pitch:.02,flapping:true,blocked:false},dt);
 heading=r.heading;const p=moveHorizontal(x,z,y,r.x*dt,r.z*dt);speed=Math.hypot(p.x-x,p.z-z)/dt;x=p.x;z=p.z;
 const bounds=verticalBounds(x,z,y),n=skyAltitude(y,vy,r.vertical,dt,bounds.floor,bounds.ceiling);y=n.height;vy=n.velocity;flightAge+=dt;stepRound();
}
assert.equal(world.endingState.stage,'burn','new actual flight approach and cook accident trigger escape');
assert.equal(world.status,'playing');
// Remain in the kitchen: the end is automatic after the timed presentation.
for(let i=0;i<11*60&&world.status==='playing';i++)stepRound();
assert.equal(world.status,'won');assert.equal(world.ending,'fire');
assert.ok(world.npcs.every(n=>n.evacuated),'all actors exited before the ending');
console.log('PASS: launch scares both → independently cross doorway → startle cook → automatic fire ending without nest');

// The real tabletop underside has only 7 mm upward clearance: flight
// must begin away from the table, and standing floor launch stays unchanged.
const under=.724-.031,bounds=verticalBounds(0,-2.47,under);
assert.ok(bounds.ceiling-under<.028);
const down=launchVerticalVelocity({height:under,...bounds,normalY:-1});assert.ok(down<0);
for(const rate of [30,60,144]){const n=skyAltitude(under,down,.67,1/rate,bounds.floor,bounds.ceiling,true);assert.ok(n.height<under&&!n.landed);}
assert.equal(launchVerticalVelocity({height:0,floor:0,ceiling:2.66}),TAKEOFF_VERTICAL);
assert.equal(launchVerticalVelocity({height:.012,floor:0,ceiling:.02,normalY:-1}),null);
assert.ok(launchVerticalVelocity({height:2.65,floor:0,ceiling:2.66,normalY:0})<0);
