import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createRoachAnimationState,advanceRoachAnimation,loadRoachVisual} from '../dist/roach-model.js';

globalThis.self=globalThis;
globalThis.ProgressEvent=class {constructor(type,init){this.type=type;Object.assign(this,init)}};
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const fetchOriginal=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
 const uri=typeof input==='string'?input:input.url;
 if(uri?.startsWith('./assets/'))return new Response(await fs.readFile(new URL('../dist/'+uri.slice(2),import.meta.url)),{headers:{'Content-Type':'model/gltf-binary'}});
 return fetchOriginal(input,init);
};
// FileLoader builds a Request first. Map the static path onto an inert URL.
const RequestOriginal=globalThis.Request;
globalThis.Request=class extends RequestOriginal {
 constructor(input,init){super(typeof input==='string'&&input.startsWith('./assets/')?'https://local.test/'+input.slice(2):input,init);}
};
globalThis.fetch=async(input,init)=>{
 const uri=typeof input==='string'?input:input.url;
 if(uri?.startsWith('https://local.test/assets/')){
  const b=await fs.readFile(new URL('../dist/'+uri.slice('https://local.test/'.length),import.meta.url));
  return new Response(b,{headers:{'Content-Type':'model/gltf-binary','Content-Length':String(b.length)}});
 }
 return fetchOriginal(input,init);
};
let s=createRoachAnimationState();
for(let i=0;i<20;i++)advanceRoachAnimation(s,{flying:true,flapping:true,speed:.9},.016);
assert.equal(s.wingExtension,1);assert(s.flapWeight>.3);
for(let i=0;i<15;i++)advanceRoachAnimation(s,{flying:true,gliding:true,speed:.8},.016);
assert.equal(s.wingExtension,1);assert.equal(s.flapWeight,0);
for(let i=0;i<20;i++)advanceRoachAnimation(s,{flying:false,moving:true,speed:.3},.016);
assert.equal(s.wingExtension,0);assert.equal(s.walkWeight,1);

const world=new THREE.Group(),head=new THREE.Group();
const v=await loadRoachVisual(world,head);
assert.equal(Object.keys(v.clips).length,3);
assert(v.clips.Walk.tracks.length>20);assert(v.clips.WingOpen.duration>.15);assert(v.clips.WingFlap.duration>.25);
const rest=v.worldModel.getObjectByName('wings');assert(rest.isSkinnedMesh);
assert.equal(rest.morphTargetInfluences.length,4);
const samples=()=>{
 world.updateMatrixWorld(true);rest.skeleton.update();rest.computeBoundingBox();
 return rest.boundingBox.clone().applyMatrix4(rest.matrixWorld).getSize(new THREE.Vector3()).x;
};
const closed=samples();
for(let i=0;i<15;i++)v.tick(.016,{flying:true,gliding:true,clock:i*.016,speed:.6});
assert.equal(v.state.wingExtension,1);assert(rest.morphTargetInfluences.every(i=>i===1));
assert(samples()>closed*1.5,'wings physically spread');
for(let i=0;i<20;i++)v.tick(.016,{flying:true,flapping:true,clock:i*.016,speed:.8});
const x1=samples();v.tick(.05,{flying:true,flapping:true,clock:1,speed:.8});assert(Math.abs(samples()-x1)>.001,'authored flap moves mesh');
let count=0;v.fpModel.traverse(o=>{if(o.isMesh){assert(o.layers.isEnabled(1));assert(!o.castShadow);if(!o.userData.fpLeg)count+=o.geometry.index.count/3;}});
assert.equal(count,11232,'first-person head has baked Catmull-Clark subdivision level two');
let skinned=0;v.fpModel.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.fpLeg){skinned++;assert(o.geometry.attributes.normal);assert(o.geometry.attributes.skinWeight);assert.equal(o.skeleton.bones.length,36);assert(o.material.isMeshPhysicalMaterial);assert.equal(o.material.metalness,0);assert(o.material.roughnessMap);assert(o.material.normalMap);assert(o.material.clearcoatRoughnessMap);assert.equal(o.material.roughness,1);assert(o.material.normalScale.x>=.75);assert(o.material.clearcoat<=.12);}});assert.equal(skinned,2);
v.reset();assert.equal(v.state.wingExtension,0);
const left=v.fpModel.getObjectByName('antenna_02L'),right=v.fpModel.getObjectByName('antenna_02R');
v.tick(.016,{flying:false,clock:1,sense:{left:0,right:0}});
const l0=left.quaternion.clone(),r0=right.quaternion.clone();
v.tick(.016,{flying:false,clock:1,sense:{left:1,right:0}});
assert(left.quaternion.angleTo(l0)>.15,'actual left flagellum bone flexes on contact');
assert(right.quaternion.angleTo(r0)<1e-6,'opposite feeler retains independent pose');
v.reset();v.tick(.04,{flying:false,launchPrep:.6,clock:1});
assert(v.state.wingExtension>.1&&v.state.wingExtension<1,'authored wings begin opening before liftoff');
v.reset();assert(rest.morphTargetInfluences.every(i=>i===0));
assert(Math.abs(samples()-closed)<.001,'reset returns actual wings to closed geometry');
// Added first-person geometry is skinned by the original rig, and uses the
// exact authored PBR leg/spike materials rather than synthetic appendages.
const legMeshes=v.firstPersonLegs.meshes;
assert.equal(legMeshes.length,4);
for(const m of legMeshes){assert(m.isSkinnedMesh&&m.userData.fpLeg);assert(m.material.map);assert(m.geometry.attributes.skinWeight);assert.equal(m.skeleton.bones.length,36);}
const front=legMeshes.find(m=>m.name==='FP_fr_smokey_br'),mid=legMeshes.find(m=>m.name==='FP_mid_smokey_br');
const camera=new THREE.PerspectiveCamera(73,1.45,.0006,35);camera.add(head);
function visibleY(mesh){
 camera.updateMatrixWorld(true);let top=-Infinity,visible=0;
 for(let i=0;i<mesh.geometry.attributes.position.count;i++){
  const p=mesh.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).project(camera);
  if(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1){top=Math.max(top,p.y);visible++;}
 }
 return {top,visible};
}
v.reset();const idle=visibleY(front);assert(idle.visible>0&&idle.top<-.60,'front legs stay at bottom edge');
assert(!mid.visible,'middle pair hidden in default view');
const fl=v.fpModel.getObjectByName('leg_fr_01L'),fr=v.fpModel.getObjectByName('leg_fr_01R');
v.tick(.06,{moving:true,speed:.5,groundDistance:.03,viewPitch:.42,sense:{phase:.2}});
const fl1=fl.quaternion.clone(),fr1=fr.quaternion.clone();
v.tick(.06,{moving:true,speed:.5,groundDistance:.03,viewPitch:.42,sense:{phase:.7}});
assert(fl.quaternion.angleTo(fl1)>.1&&fr.quaternion.angleTo(fr1)>.1,'actual authored front joints alternate');
for(let i=0;i<20;i++)v.tick(.05,{moving:false,viewPitch:-.8,groundDistance:0});
assert(mid.visible&&visibleY(mid).visible>0,'looking down reveals the middle pair');
for(let i=0;i<20;i++)v.tick(.05,{flying:true,viewPitch:.42});
assert(!mid.visible&&visibleY(front).top<idle.top-.10,'airborne legs tuck out of sight');
v.reset();
console.log('authored CC0 roach: walk, extend, flap, glide, land/reset, head mesh verified');
