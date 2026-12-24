import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {createRubberSpring,slipperWeights,createSlipperFlexRig} from '../dist/slipper-flex.js';
import {SLIPPER_GRIP,SLIPPER_HIT} from '../dist/slipper-contact.js';
for(let i=0;i<=280;i++){
 const w=slipperWeights(-.14+i/1000);assert.ok(w.every(x=>x>=0&&x<=1));assert.ok(Math.abs(w.reduce((s,x)=>s+x,0)-1)<1e-7);
}
assert.deepEqual(slipperWeights(SLIPPER_GRIP[2]),[1,0,0]);
assert.equal(slipperWeights(SLIPPER_HIT[2])[2],0);
for(const hz of [30,60,144]){
 const spring=createRubberSpring();let p,max=0;
 for(let i=0;i<hz;i++){p=spring.step(1/hz,{normalAcceleration:i<hz*.25?38:-24,angularAcceleration:70});max=Math.max(max,Math.abs(p.bend));}
 assert.ok(max>.12&&max<=.37);
 p=spring.step(1/hz,{contact:1,normalAcceleration:45});assert.ok(Math.abs(p.bend)<1e-9);assert.ok(p.tip<=0);
 for(let i=0;i<hz*2;i++)p=spring.step(1/hz);assert.ok(Math.abs(p.bend)<.01&&Math.abs(p.tip)<.01);
 p=spring.step(1/hz,{active:false});assert.deepEqual(p,{bend:0,tip:0});
}
const group=new T.Group(),geo=new T.BoxGeometry(.1,.015,.28,2,2,12);group.add(new T.Mesh(geo,new T.MeshStandardMaterial()));
const flex=createSlipperFlexRig(T,group);assert.equal(flex.bones.length,3);assert.ok(flex.parts.every(m=>m.isSkinnedMesh));
const grip=new T.Vector3(...SLIPPER_GRIP),hit=new T.Vector3(...SLIPPER_HIT),out=new T.Vector3();
group.position.set(1,.8,2);group.rotation.y=.4;flex.tick(1/60,'held','B');
assert.ok(flex.worldPoint(grip,out).distanceTo(group.localToWorld(grip.clone()))<1e-8);
for(let i=0;i<20;i++){group.position.y+=i*.005;flex.tick(1/60,'held','B');}
assert.ok(Math.abs(flex.pose.bend)>.02,'accelerating wrist flexes sole');
assert.ok(flex.worldPoint(grip,out).distanceTo(group.localToWorld(grip.clone()))<1e-8,'heel grip stays fixed');
assert.ok(flex.worldPoint(hit,out).distanceTo(group.localToWorld(hit.clone()))>.002,'the forefoot deforms');
flex.tick(1/60,'held','B',1);assert.ok(flex.worldPoint(hit,out).distanceTo(group.localToWorld(hit.clone()))<1e-7,'gameplay impact is flat even with tip recoil');
flex.tick(1/60,'rest',null);assert.deepEqual(flex.pose,{bend:0,tip:0});
console.log('PASS: 3-bone rubber skin, bounded inertial flex at 30/60/144 FPS, exact heel and impact anchors, rest/reset and recoil.');
