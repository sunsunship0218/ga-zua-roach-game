import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../dist/vendor/three.module.min.js';
import {VALID_BONE_MAP,VALID_NPCS,NPC_POSE_GROUP_SCALE,npcModelScale} from '../dist/valid-npc-map.js';
import {facialIntent,createNpcFace} from '../dist/npc-face.js';

const clips=['Crouch_Fwd_Loop','Crouch_Idle_Loop','Fixing_Kneeling','Hit_Chest','Idle_Loop','Punch_Jab','Sitting_Idle_Loop','Sprint_Loop','Walk_Loop'];
function glb(file){const b=fs.readFileSync(new URL(file,import.meta.url)),n=b.readUInt32LE(12);return {j:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)};}
for(const name of VALID_NPCS){
 const original=glb('../asset-sources/valid/'+name+'.glb'),{j,bin}=glb('../dist/assets/authored/valid/'+name+'.glb');
 assert.deepEqual(j.animations.map(a=>a.name).sort(),clips);
 // The authored rig is already metre-scale: validate the actual rest head
 // height after the legacy pose-group and model scale are composed.
 const nodes=j.nodes.map(n=>{const o=new T.Object3D();if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);if(n.matrix)o.applyMatrix4(new T.Matrix4().fromArray(n.matrix));return o;});
 j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
 const parent=new T.Group(),model=new T.Group();parent.scale.setScalar(NPC_POSE_GROUP_SCALE);model.scale.setScalar(npcModelScale(true));parent.add(model);
 j.scenes[j.scene??0].nodes.forEach(i=>model.add(nodes[i]));parent.updateMatrixWorld(true);
 const head=nodes[j.nodes.findIndex(n=>n.name==='Head')].getWorldPosition(new T.Vector3());
 assert.ok(head.y>1.4&&head.y<1.9,name+' human head height '+head.y);

 const bones=new Set(j.nodes.map(n=>n.name));
 for(const [alias,bone] of Object.entries(VALID_BONE_MAP))if(!alias.endsWith('_leaf_l')&&!alias.endsWith('_leaf_r'))assert.ok(bones.has(bone),name+' '+alias);
 assert.equal(j.materials.length,original.j.materials.length);
 const morphs=new Set(j.meshes.flatMap(m=>m.extras?.targetNames??[]).map(x=>x.split('.').at(-1)));
 for(const kind of ['Panic','Investigate','React to Cockroach'])for(const k of Object.keys(facialIntent({state:kind,fear:80}).target))assert.ok(morphs.has(k),k);
 for(const k of Object.keys(facialIntent({action:'attack'}).target))assert.ok(morphs.has(k),k);
 for(const animation of j.animations)for(const channel of animation.channels){
  const s=animation.samplers[channel.sampler],a=j.accessors[s.output],v=j.bufferViews[a.bufferView],n=a.type==='VEC4'?4:3;
  for(let i=0;i<a.count;i++){
   const vals=Array.from({length:n},(_,k)=>bin.readFloatLE((v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||n*4)+k*4));
   assert.ok(vals.every(Number.isFinite));
   if(n===4)assert.ok(Math.abs(Math.hypot(...vals)-1)<.002);
  }
 }
}
assert.equal(facialIntent({state:'Panic',fear:95}).kind,'panic');
assert.equal(facialIntent({action:'attack'}).kind,'angry');
assert.equal(facialIntent({startle:true}).kind,'startled');
assert.ok(facialIntent({voiceAge:.1}).target.MouthOpen_h>0);
const mesh={morphTargetDictionary:{'h_expressions.MouthOpen_h':0,'t_MouthOpen_h':1},morphTargetInfluences:[0,0]};
const face=createNpcFace({traverse:fn=>fn(mesh)});
for(let i=0;i<30;i++)face.tick(1/60,{state:'Panic',fear:95});
assert.ok(mesh.morphTargetInfluences[0]>.15);
assert.equal(mesh.morphTargetInfluences[0],mesh.morphTargetInfluences[1]);
for(let i=0;i<60;i++)face.tick(1/60,{});
assert.ok(mesh.morphTargetInfluences[0]<.001);
console.log('VALID characters, facial shapes and 27 retargeted clips verified');
assert.equal(npcModelScale(false),1.9);
