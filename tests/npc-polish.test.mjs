import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {makeNpcVisual} from '../dist/authored-assets.js';
import {createNpcAnimator} from '../dist/npc-animation.js';
import {selectNpcPerformance,samplePerformance} from '../dist/npc-performance.js';
import {pickupClipPhase,pickupLean,applyPickupPose,solveArmReach} from '../dist/npc-pickup-pose.js';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
import {createGait,advanceGait} from '../dist/footsteps.js';
import {PICKUP_TIME} from '../dist/npc-slipper.js';
globalThis.self??=globalThis;
globalThis.ProgressEvent??=class ProgressEvent{constructor(type,props){this.type=type;Object.assign(this,props)}};
const data=JSON.parse(fs.readFileSync(new URL('../dist/assets/ual-poses.json',import.meta.url)));
const bytes=fs.readFileSync(new URL('../dist/assets/authored/npc-mannequin.glb',import.meta.url));
const joints=Object.fromEntries(data.joints.map((j,i)=>[j,i]));
const n={action:'lookAround',state:'Investigate'};
const names=['Investigate','Search','Assist'].map(state=>selectNpcPerformance({...n,state},false,false).name);
assert.equal(new Set(names).size,3);
assert.notDeepEqual(samplePerformance(names[0],.7),samplePerformance(names[2],.7));
assert.equal(pickupClipPhase(0),0);assert(pickupClipPhase(1)>.99);assert(pickupLean(.57)>.99);
for(let i=1;i<=100;i++)assert(pickupClipPhase(i/100)>=pickupClipPhase((i-1)/100));
const a=new THREE.Vector3(0,1,0),b=new THREE.Vector3(.1,.75,0),c=new THREE.Vector3(0,.5,0);
const la=a.distanceTo(b),lb=b.distanceTo(c);solveArmReach(a,b,c,new THREE.Vector3(0,-1,1),1);
assert(Math.abs(a.distanceTo(b)-la)<1e-6);assert(Math.abs(b.distanceTo(c)-lb)<1e-6);
function blendPose(clips){
 const pose=data.joints.map(()=>new THREE.Vector3());
 for(const [name,phase,weight] of clips){
  const def=data.clips[name],f=phase*(def.frames.length-1),i=Math.floor(f),j=Math.min(i+1,def.frames.length-1),t=f-i;
  for(let k=0;k<pose.length;k++)pose[k].addScaledVector(new THREE.Vector3(...def.frames[i][k]).lerp(new THREE.Vector3(...def.frames[j][k]),t).multiplyScalar(1.9),weight);
 }
 return pose;
}
for(const fps of [30,60,120]){
 const w=createRound();w.npcs[0].x=-2;w.npcs[0].z=.8;const actor=w.npcs[1];
 const asset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 for(const name of ['Crouch_Fwd_Loop','Crouch_Idle_Loop','Fixing_Kneeling'])assert(asset.animations.some(c=>c.name===name));
 const parent=new THREE.Group();parent.scale.setScalar(.53);const mat=new THREE.MeshStandardMaterial();const visual=makeNpcVisual(asset,parent,mat,mat);
 const animator=createNpcAnimator(data.clips),gait=createGait();let last={x:actor.x,z:actor.z};let gripError=null,gripAt=null,finishedAt=null;
 const dt=1/fps,p={x:1.1,z:.4,y:.03,flying:false,flightAge:99,flightID:0};
 for(let i=0;i<4*fps&&w.status==='playing';i++){
  updateRound(w,p,dt);const s=w.slipper;
  const picking=actor.action==='pickupSlipper',u=picking?(s.pickingBy===actor.profile.id?Math.max(0,Math.min(1,(w.time-s.pickStartedAt)/PICKUP_TIME)):1):0;
  parent.position.set(actor.x,0,actor.z);parent.rotation.y=actor.yaw;parent.updateMatrixWorld(true);
  const motion=advanceGait(gait,Math.hypot(actor.x-last.x,actor.z-last.z),dt);last={x:actor.x,z:actor.z};
  const clips=animator.tick({action:actor.action,state:actor.state,pickupProgress:u,motion},dt);
  const pose=blendPose(clips),target=new THREE.Vector3(s.position.x,.058,s.position.z);
  const overlay=picking&&applyPickupPose(THREE,pose,joints,parent.worldToLocal(target.clone()),u);
  visual.tick(clips,pose,joints,actor.action,actor.bb.attackKind,overlay?1:0,overlay?{target,weight:pickupLean(u)}:null);
  if(w.events.some(e=>e.type==='SlipperPickedUpEvent')){
   const hand=new THREE.Vector3();visual.handPosition(hand);gripError=hand.distanceTo(target);gripAt=w.time;
  }
  if(w.events.some(e=>e.type==='SlipperPickupFinishedEvent'))finishedAt=w.time;
 }
 assert(gripError!==null&&gripError<.045,'real hand reaches strap: '+gripError);
 assert(finishedAt>gripAt&&finishedAt-gripAt>.4,'finish recovery before chase');
 assert.equal(w.status,'lost');
 console.log(fps+' FPS: real skinned grip error '+(gripError*1000).toFixed(2)+' mm');
}
const animator=createNpcAnimator(data.clips);
assert.equal(animator.tick({action:'search',state:'Search',motion:{moving:true,speed:.4,phase:.6,weight:0}},1/60)[0][0],'Crouch_Fwd_Loop');
console.log('PASS: distinct presentation, original crouch / kneel clips, bounded IK and grip-event synchronization');

const gripAsset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const gripParent=new THREE.Group();gripParent.scale.setScalar(.53);
const gripMat=new THREE.MeshStandardMaterial(),gripVisual=makeNpcVisual(gripAsset,gripParent,gripMat,gripMat);
const idle=[['Idle_Loop',.15,1]];
for(const angle of [0,.75,1.75]){
 gripVisual.tick(idle,blendPose(idle),joints,'attack','slipper');
 const before=new THREE.Vector3();gripVisual.handPosition(before);
 const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(angle,.55,-.3));
 gripVisual.orientSlipperGrip(q,1);
 const after=new THREE.Vector3();gripVisual.handPosition(after);
 assert.ok(after.distanceTo(before)<1e-7,'hand rotation must not translate IK wrist');
 const h=gripAsset.scene.getObjectByName('hand_r'),mid=gripAsset.scene.getObjectByName('middle_01_r');
 const palm=mid.getWorldPosition(new THREE.Vector3()).sub(h.getWorldPosition(new THREE.Vector3())).normalize(),forward=new THREE.Vector3(0,0,1).applyQuaternion(q);
 assert.ok(palm.dot(forward)>.99,'palm follows the held shoe axis');
}
console.log('PASS: actual skinned palm alignment preserves wrist position.');
