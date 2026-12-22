import assert from 'node:assert/strict';
import {advanceAirMotion,TAKEOFF_SPEED,TAKEOFF_VERTICAL} from '../dist/air-flight.js';
import {skyAltitude} from '../dist/sky-flight.js';
import {moveHorizontal,verticalBounds} from '../dist/collision.js';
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
assert.ok(world.goalLatched);assert.equal(world.status,'won');assert.equal(world.ending,'fire');
console.log('PASS: forward takeoff scares both NPCs, chain reaches kitchen and triggers fire ending');
