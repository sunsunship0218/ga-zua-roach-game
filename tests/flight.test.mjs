import assert from 'node:assert/strict';
import {groundMove,skyAltitude,smoothMotion} from '../dist/sky-flight.js';
import {TAKEOFF_SPEED,TAKEOFF_VERTICAL,advanceAirMotion,airCommand,wingState,steerInput,flightViewPitch} from '../dist/air-flight.js';
import {ROOM_FLIGHT_TOP} from '../dist/collision.js';
const run=(s,target,frames,floor=0,ceiling=ROOM_FLIGHT_TOP)=>{for(let i=0;i<frames;i++)s=skyAltitude(s.height,s.velocity,target,1/60,floor,ceiling);return s;};
assert.deepEqual(groundMove({x:.3,y:.7}),{x:.3,y:.7,speed:.68,response:15});
assert.ok(groundMove({x:0,y:1},true).speed>.68);
const state={heading:0,speed:TAKEOFF_SPEED,desiredYaw:0,throttle:0,pitch:0,flapping:true};
const first=advanceAirMotion(state,1/60);assert.ok(first.z<-.7&&Math.abs(first.x)<1e-8&&first.vertical>0);
const fast=airCommand({...state,throttle:1});const brake=airCommand({...state,throttle:-1});
assert.ok(fast.targetSpeed>brake.targetSpeed&&brake.targetSpeed>0);
assert.ok(airCommand({...state,speed:1.7,pitch:-1}).targetVertical<0);
assert.ok(airCommand({...state,speed:1.7,pitch:1}).targetVertical>1.4);
assert.ok(airCommand({...state,flapping:false,pitch:1}).targetVertical<0);
assert.ok(advanceAirMotion({...state,flapping:false,speed:1.6},.2).speed<1.6);
assert.ok(advanceAirMotion({...state,flapping:false,speed:1.6,pitch:-1},.2).speed>1.6);
assert.equal(advanceAirMotion({...state,flapping:false,speed:0,pitch:0},.2).speed,0);
assert.ok(airCommand({...state,blocked:true}).targetVertical<=-.46);
let air=state,x=0,z=0;
for(let i=0;i<60;i++){
 const desiredYaw=steerInput(air.desiredYaw,1,1/60);
 const result=advanceAirMotion({...air,desiredYaw},1/60);
 assert.ok(Math.abs(result.x*Math.cos(result.heading)-result.z*Math.sin(result.heading))<1e-8);
 x+=result.x/60;z+=result.z/60;air={...air,...result,desiredYaw};
}
assert.ok(x>.55&&z<-.05&&air.heading<-.5); // forward curved trajectory, not a strafe
assert.ok(wingState({flying:true,gliding:false,altitude:.8,speed:1.2,flapping:false}));
assert.equal(wingState({flying:true,gliding:true,altitude:.8,speed:1.2,flapping:true}),false);
assert.equal(wingState({flying:true,gliding:true,altitude:.8,speed:.2,flapping:false}),false);
let s=run({height:0,velocity:TAKEOFF_VERTICAL},1.9,150);assert.equal(s.height,ROOM_FLIGHT_TOP);assert.equal(s.velocity,0);
s=run(s,-.59,400);assert.ok(s.landed&&s.height===0);
let hop=run({height:0,velocity:TAKEOFF_VERTICAL},-.59,12);assert.ok(hop.height>0);assert.ok(run(hop,-.59,300).landed);
const landing=run({height:.8,velocity:0},-1.85,120,.42);assert.ok(landing.landed&&landing.height===.42);
let move=smoothMotion(0,0,groundMove({x:0,y:1}),Math.PI/2,1);assert.ok(move.x<-.6&&Math.abs(move.z)<1e-6);
assert.ok(flightViewPitch(.6,1.3,1.5,1)>.6);
assert.ok(flightViewPitch(-.7,-1.2,1.5,1)<-.6);
console.log('PASS: forward launch, curved steering without strafe, climb/dive, momentum, auto glide and landing');
