import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createRoachAnimationState,advanceRoachAnimation,loadRoachVisual} from '../dist/roach-model.js';

globalThis.self=globalThis;
// Canvas shim for the authored compound-eye texture; these tests inspect geometry, not pixels.
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({fillRect(){},beginPath(){},lineTo(){},closePath(){},fill(){},createRadialGradient(){return {addColorStop(){}}}})})};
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
const torso=v.fpModel.getObjectByName('FP authored connected thorax and abdomen');
const wingRig=v.fpModel.getObjectByName('FP rigid wing animation');
assert(torso&&wingRig);
assert(wingRig.position.equals(torso.position),'wing rig uses exact same bind-space offset as thorax');
v.fpModel.updateMatrixWorld(true);
const macroHead=wingRig.parent,rootRay=new THREE.Raycaster();rootRay.layers.enable(1);
for(const hinge of wingRig.children){
 const p=hinge.position.clone().add(wingRig.position),side=Math.sign(p.x);
 const origin=macroHead.localToWorld(new THREE.Vector3(side*2,p.y,p.z));
 const inward=macroHead.localToWorld(new THREE.Vector3(0,p.y,p.z)).sub(origin).normalize();
 rootRay.set(origin,inward);
 const hits=rootRay.intersectObject(torso,false);
 assert(hits.length>0,'same-height thorax surface exists at the wing root');
 const edge=macroHead.worldToLocal(hits[0].point.clone());
 assert(side*(edge.x-p.x)>.015,'hinge is embedded inside the real thorax surface');
}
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
let count=0;v.fpModel.traverse(o=>{if(o.isMesh){assert(o.layers.isEnabled(1));assert(!o.castShadow);if(o.isSkinnedMesh&&!o.userData.fpLeg)count+=o.geometry.index.count/3;}});
assert.equal(count,11232,'first-person head has baked Catmull-Clark subdivision level two');
let skinned=0;v.fpModel.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.fpLeg){skinned++;assert(o.geometry.attributes.normal);assert(o.geometry.attributes.skinWeight);assert.equal(o.skeleton.bones.length,36);assert(o.material.isMeshPhysicalMaterial);assert.equal(o.material.metalness,0);assert(o.material.roughnessMap);assert(o.material.normalMap);assert(o.material.clearcoatRoughnessMap);assert.equal(o.material.roughness,1);assert(o.material.normalScale.x>=.75);assert(o.material.clearcoat<=.12);}});assert.equal(skinned,2);
v.reset();assert.equal(v.state.wingExtension,0);
const left=v.fpModel.getObjectByName('antenna_02L'),right=v.fpModel.getObjectByName('antenna_02R');
v.tick(.016,{flying:false,clock:1,sense:{left:0,right:0}});
const l0=left.quaternion.clone(),r0=right.quaternion.clone();
v.tick(.016,{flying:false,clock:1,sense:{left:1,right:0}});
assert(left.quaternion.angleTo(l0)>.15,'actual left flagellum bone flexes on contact');
assert(right.quaternion.angleTo(r0)<1e-6,'opposite feeler retains independent pose');
v.reset();v.tick(.016,{flying:false,clock:.5,sense:{left:0,right:0}});
const aRest=left.quaternion.clone(),fixedFoot=v.firstPersonLegs.targets.get('frL').target.clone();
v.tick(.016,{flying:false,clock:.5,sense:{left:0,right:0},headPose:{antennaPitch:.17,antennaYaw:.22,antennaSpread:.09}});
assert(left.quaternion.angleTo(aRest)>.04,'actual antenna joint follows additive spring performance');
assert(v.firstPersonLegs.targets.get('frL').target.distanceTo(fixedFoot)<1e-8,'head performance does not change planted feet');

v.reset();v.tick(.04,{flying:false,launchPrep:.6,clock:1});
assert(v.state.wingExtension>.1&&v.state.wingExtension<1,'authored wings begin opening before liftoff');
v.reset();assert(rest.morphTargetInfluences.every(i=>i===0));
assert(Math.abs(samples()-closed)<.001,'reset returns actual wings to closed geometry');
// Added first-person geometry is skinned by the original rig, and uses the
// exact authored PBR leg/spike materials rather than synthetic appendages.
assert.equal(v.firstPersonLegs.legs.length,6);
for(const m of v.firstPersonLegs.meshes){assert(m.isSkinnedMesh&&m.userData.fpLeg&&m.material.map);assert(m.geometry.attributes.skinWeight);assert.equal(m.skeleton.bones.length,36);}
const scene=new THREE.Scene(),roach=new THREE.Group(),body=new THREE.Group(),camera=new THREE.PerspectiveCamera(73,1.45,.0006,35),fp=new THREE.Group();
scene.add(roach,camera);roach.add(body);camera.add(fp);roach.scale.setScalar(.034);roach.position.y=.006;
const physical=await loadRoachVisual(body,fp,{software:true});
physical.tick(.016,{supportHeight:0,grounded:true,speed:0});
const all=physical.firstPersonLegs.targets;
assert.equal(all.size,6,'all six limbs solve independently');
const locked=all.get('frL').target.clone();
physical.tick(.016,{supportHeight:0,grounded:true,speed:0,viewPitch:-.8});
assert(physical.firstPersonLegs.targets.get('frL').target.distanceTo(locked)<1e-8,'looking down cannot move a planted foot');
physical.firstPersonLegs.frameHead(-.9,false);
assert(physical.firstPersonLegs.meshes.every(m=>m.visible),'physical torso and legs are visible when looking down');
physical.firstPersonLegs.frameHead(.42,false);
assert(physical.firstPersonLegs.meshes.every(m=>!m.visible),'normal macro head remains unobstructed');
physical.firstPersonLegs.frameHead(.42,true);
assert(physical.firstPersonLegs.meshes.every(m=>!m.visible),'overview uses the same solved original skeleton');
let previous=new Map(physical.firstPersonLegs.targets),swingGroups=new Set(),planted=0;
for(let i=0;i<90;i++){
 roach.position.z-=.001;
 physical.tick(.01,{supportHeight:0,grounded:true,speed:.10,heading:0,groundDistance:.001});
 const now=physical.firstPersonLegs.targets;
 for(const [id,state] of now){
  if(state.swing)swingGroups.add(state.group);
  else if(previous.get(id)&&!previous.get(id).swing&&state.target.distanceTo(previous.get(id).target)<1e-7)planted++;
  assert(state.target.distanceTo(state.tip)<.012,'actual IK tip remains within bounded physical reach');
 }
 previous=new Map(now);
}
assert.equal(swingGroups.size,2,'both alternating tripods swing');
assert(planted>100,'world-space stance feet stay anchored across real body movement');
physical.tick(.05,{flying:true,supportHeight:0,grounded:false});
assert([...physical.firstPersonLegs.targets.values()].every(s=>!s.swing),'flight disengages stance contacts');
physical.reset();
console.log('authored CC0 roach: walk, extend, flap, glide, land/reset, head mesh verified');

 // The actual front legs have millimetre-scale reach; normal play travels
 // multiple leg lengths per 30 Hz frame. No all-six emergency swing or
 // unreachable foot target is allowed on either a floor or a wall.
 for(const hz of [15,30,60,120])for(const speed of [.68,1.1]){
  const dt=1/hz;
  for(const wall of [false,true]){
   physical.reset();
   const orientation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),wall?Math.PI/2:0);
   const inverse=orientation.clone().invert(),origin=new THREE.Vector3(2,1.6,0);
   const toWorld=p=>p.clone().applyQuaternion(orientation).add(origin),toLocal=p=>p.clone().sub(origin).applyQuaternion(inverse);
   const surface=wall?{key:'test-wall',toWorld,toLocal,sample:()=>0,heading:0}:null;
   roach.quaternion.copy(orientation);
   let stance=0,airborneFrames=0,landings=0,swings=new Set();
   for(let i=0;i<Math.round(hz*.7);i++){
    roach.position.copy(wall?toWorld(new THREE.Vector3(0,.006,-i*speed*dt)):new THREE.Vector3(2,.006,1.6-i*speed*dt));
    landings+=physical.tick(dt,{supportHeight:0,grounded:true,speed,heading:0,groundDistance:speed*dt,surface,clock:i*dt}).length;
    const now=physical.firstPersonLegs.targets;
    if([...now.values()].every(p=>p.swing))airborneFrames++;
    for(const [id,p] of now){
     assert(p.target.distanceTo(p.tip)<.003,`authored IK target remains within 3 mm at ${hz}Hz, wall=${wall}, ${id}`);
     if(p.swing)swings.add(p.group);else stance++;
    }

   }
   assert.equal(swings.size,2);assert(stance>hz*.7,'alternating support remains active');assert(airborneFrames<Math.max(1,hz*.04),'no persistent all-six emergency swing');assert(landings>0,'touchdowns survive multiple substeps');
  }
 }