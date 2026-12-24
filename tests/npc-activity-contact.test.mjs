import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {makeNpcVisual} from '../dist/authored-assets.js';
import {activityTarget,applyActivityPose,seatedOffset} from '../dist/npc-activity-contact.js';
import {ACTIVITIES} from '../dist/npc-routine.js';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
import {COOK_PAN} from '../dist/hot-pot.js';
import {npcSpaceFree} from '../dist/collision.js';
globalThis.self??=globalThis;
globalThis.ProgressEvent??=class ProgressEvent{constructor(type,props){this.type=type;Object.assign(this,props)}};
const data=JSON.parse(fs.readFileSync(new URL('../dist/assets/ual-poses.json',import.meta.url)));
const bytes=fs.readFileSync(new URL('../dist/assets/authored/npc-mannequin.glb',import.meta.url));
const joints=Object.fromEntries(data.joints.map((j,i)=>[j,i]));
function blendPose(clips){
 const pose=data.joints.map(()=>new THREE.Vector3());
 for(const [name,phase,weight] of clips){const def=data.clips[name],f=phase*(def.frames.length-1),i=Math.floor(f),j=Math.min(i+1,def.frames.length-1),t=f-i;
 for(let k=0;k<pose.length;k++)pose[k].addScaledVector(new THREE.Vector3(...def.frames[i][k]).lerp(new THREE.Vector3(...def.frames[j][k]),t).multiplyScalar(1.9),weight);}
 return pose;
}
const asset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const parent=new THREE.Group();parent.scale.setScalar(.53);
const mat=new THREE.MeshStandardMaterial(),visual=makeNpcVisual(asset,parent,mat,mat);
const chair=ACTIVITIES.find(a=>a.id==='rest-chair');
for(const phase of [.05,.25,.50,.75,.95]){
 const clips=[['Sitting_Idle_Loop',phase,1]],off=seatedOffset(clips,chair.yaw);
 parent.position.set(chair.anchor.x+off.x,0,chair.anchor.z+off.z);parent.rotation.y=chair.yaw;
 visual.tick(clips,blendPose(clips),joints,'sit',null);
 const pelvis=asset.scene.getObjectByName('pelvis').getWorldPosition(new THREE.Vector3());
 // Actual seat surface measured from the authored chair GLB.
 assert.ok(pelvis.x>.58&&pelvis.x<1.03&&pelvis.z>-1.779&&pelvis.z<-1.430,'pelvis over seat: '+pelvis.toArray());
 assert.ok(pelvis.y>.442&&pelvis.y<.63);
}
assert.equal(seatedOffset([['Idle_Loop',0,1]],Math.PI).weight,0);
for(const a of ACTIVITIES.filter(a=>activityTarget(a.id,0))){
 assert(npcSpaceFree(a.anchor.x,a.anchor.z),'free activity anchor '+a.id);
 parent.position.set(a.anchor.x,0,a.anchor.z);parent.rotation.y=a.yaw;parent.updateMatrixWorld(true);
 for(const t of [0,.25,.50,.75,1.0,1.25,1.50]){
  const clips=[['Idle_Loop',t%1,1]],pose=blendPose(clips),c=activityTarget(a.id,t);
  const contact=applyActivityPose(THREE,pose,joints,parent,c,1);
  visual.tick(clips,pose,joints,a.action,null,1,contact);
  const hand=new THREE.Vector3();visual.handPosition(hand);
  assert.ok(hand.distanceTo(contact.target)<.055,a.id+' real skinned wrist distance '+hand.distanceTo(contact.target));
  if(c.utensil){assert.ok(Math.hypot(c.utensil.x-COOK_PAN.x,c.utensil.z-COOK_PAN.z)<COOK_PAN.opening);assert.ok(c.utensil.y<COOK_PAN.rim);}
 }
}
for(const seed of [19,29,91,2026]){
 const w=createRound({seed,rhythmDefense:true}),p={...NEST,y:.005,flying:false,flightAge:99,flightID:0};
 let visit=false,listen=false,completed=false;
 for(let i=0;i<70*30;i++){
  updateRound(w,p,1/30);
  for(const e of w.events){if(e.type==='ActivityStartedEvent'&&e.activity==='visit-cook')visit=true;if(e.type==='ActivityCompletedEvent'&&e.activity==='visit-cook')completed=true;}
  if(w.npcs[2].routine.performance==='listen')listen=true;
 }
 assert.ok(visit&&listen&&completed,'natural kitchen visit and response seed '+seed);
}
console.log('PASS: real skinned seat/wrist contacts, utensil reaches soup, autonomous cross-room visits and cook response');
