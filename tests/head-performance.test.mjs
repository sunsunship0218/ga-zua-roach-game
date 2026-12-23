import assert from 'node:assert/strict';
import {createHeadPerformance} from '../dist/head-performance.js';
const h=createHeadPerformance(),dt=1/60;
h.tick(dt,{});let p;const start=[];
for(let i=0;i<35;i++){p=h.tick(dt,{vz:-Math.min(.68,i*.14),phase:i*.24});start.push({...p});}
assert(Math.min(...start.slice(0,10).map(p=>p.pitch))<-.075,'fresh movement gives a visible anticipatory head dip');
assert(Math.max(...start.slice(18).map(p=>p.x))-Math.min(...start.slice(18).map(p=>p.x))>.00025,'steady crawl has quiet body-relative drift');
assert(Math.abs(p.z)>.0009,'steady forward momentum retains pose');
const preStop=p;const stop=[];
for(let i=0;i<70;i++){p=h.tick(dt,{vz:-Math.max(0,.68-i*.24)});stop.push({...p});}
assert(stop.slice(1,12).some(p=>p.pitch>0),'braking reverses forward lean before settling');
assert(Math.abs(stop[4].antennaPitch)>Math.abs(stop[4].pitch)*.1,'antenna retains delayed reaction');
assert(Object.values(stop.at(-1)).every(x=>Math.abs(x)<1e-4),'settles at idle rather than looping');
h.reset();h.tick(dt,{});for(let i=0;i<12;i++)p=h.tick(dt,{yaw:i*.08,heading:i*.08,vx:.3});
assert(p.yaw>.06&&p.antennaYaw<-.04,'head and antenna respond in overlapping opposite directions');
const before=h.pose;assert.deepEqual(h.tick(0,{yaw:3,vx:1}),before,'pause freezes pose');
h.reset();assert(Object.values(h.pose).every(x=>x===0));
for(let i=0;i<12;i++)p=h.tick(dt,{vx:.68,yaw:i*.1,enabled:false});
assert(Math.abs(p.yaw)<=.064&&Math.abs(p.x)<=.00104,'reduced motion preserves bound');
h.reset();for(let i=0;i<22;i++)h.tick(dt,{vz:-.7,flying:true});p=h.pose;
assert(Math.abs(p.pitch)<.04,'flight effects remain subordinate to existing flight camera');
function simulate(fps){
 const h=createHeadPerformance();h.tick(1/fps,{});
 for(let i=1;i<=fps;i++){const t=i/fps;h.tick(1/fps,{vz:-Math.min(.68,t*4),yaw:Math.min(.8,t),heading:Math.min(.8,t),phase:t*12});}
 return h.pose;
}
const low=simulate(30),high=simulate(120);
assert(Math.abs(low.pitch-high.pitch)<.012&&Math.abs(low.antennaYaw-high.antennaYaw)<.025,'frame-rate independent spring response');
console.log('PASS: anticipation, steady movement drift, braking, turn/antenna overlap, paused/reset, reduced motion, frame-rate consistency');
