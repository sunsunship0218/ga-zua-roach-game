import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {TRIPODS,createTripodPlanner,solveLegPositions,footSupport} from '../dist/hexapod-gait.js';
const v=(x,y,z)=>new THREE.Vector3(x,y,z);
assert.deepEqual(TRIPODS,[['frL','midR','backL'],['frR','midL','backR']]);
for(const sequence of [[v(0,0,0),v(.005,.003,0),v(.012,0,0)],[v(0,0,0),v(.004,.004,0),v(.007,.002,0),v(.012,0,0)]]){
 for(const goal of [v(.009,-.002,.003),v(.025,0,0)]){
  const p=solveLegPositions(sequence,goal);
  for(let i=1;i<p.length;i++)assert(Math.abs(p[i].distanceTo(p[i-1])-sequence[i].distanceTo(sequence[i-1]))<1e-7,'segment length never stretches');
  assert.equal(p[0].distanceTo(sequence[0]),0);assert(p.every(x=>x.toArray().every(Number.isFinite)));
 }
}
const solver=createTripodPlanner(),sampleSurface=()=>0;
const makeLegs=z=>['fr','mid','back'].flatMap((pair,i)=>['L','R'].map(side=>({id:pair+side,neutral:v(side==='L'?-.010:.010,.001,z+(i-1)*.013),hip:v(side==='L'?-.002:.002,.007,z+(i-1)*.013),reach:.016,soleOffset:.001})));
let old=null,stanceCount=0,groups=new Set();
for(let i=0;i<100;i++){
 const z=-i*.0005,now=solver.tick(.01,{legs:makeLegs(z),position:v(2,.006,z),speed:.05,bodyFloor:0,grounded:true,sampleSurface});
 for(const [id,p] of now){
  if(p.swing)groups.add(p.group);
  else if(old&&!old.get(id).swing){assert(p.target.distanceTo(old.get(id).target)<1e-8,'stance is world-locked');stanceCount++;}
 }
 old=now;
}
assert.equal(groups.size,2);assert(stanceCount>100);
for(let i=0;i<12;i++)old=solver.tick(.01,{legs:makeLegs(-.0495),position:v(2,.006,-.0495),speed:0,bodyFloor:0,grounded:true,sampleSurface});
assert([...old.values()].every(p=>!p.swing&&Math.abs(p.target.y-.001)<1e-7),'stop lowers all six paws');
assert.equal(solver.tick(.01,{legs:makeLegs(0),position:v(0,.1,0),flying:true,bodyFloor:0}).size,0,'flight clears footholds');
assert.equal(footSupport(0,1.5,0),0);assert.equal(footSupport(100,100,0),null);assert.equal(footSupport(0,1.5,2),null);
console.log('PASS: alternating cockroach tripods, surface limits, world anchors, stop/flight, non-stretch IK');
