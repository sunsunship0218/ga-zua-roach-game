import * as THREE from './vendor/three.module.min.js';
import {createTripodPlanner,solveLegPositions} from './hexapod-gait.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function bodyGeometry(source){
 const src=source.geometry,skin=src.attributes.skinIndex,weight=src.attributes.skinWeight;
 const antenna=source.skeleton.bones.map(b=>b.name.startsWith('antenna_'));
 const indices=[],used=new Map(),orig=[];
 for(let i=0;i<src.index.count;i+=3){
  const tri=[src.index.getX(i),src.index.getX(i+1),src.index.getX(i+2)];
  let sum=0;for(const j of tri)for(let k=0;k<4;k++)if(antenna[skin.getComponent(j,k)])sum+=weight.getComponent(j,k);
  if(sum>1.3)continue; // The subdivided macro head already contains antennae.
  for(const j of tri){if(!used.has(j)){used.set(j,orig.length);orig.push(j);}indices.push(used.get(j));}
 }
 const geo=new THREE.BufferGeometry();
 for(const [name,attr] of Object.entries(src.attributes)){
  const array=new attr.array.constructor(orig.length*attr.itemSize);
  orig.forEach((j,i)=>{for(let k=0;k<attr.itemSize;k++)array[i*attr.itemSize+k]=attr.array[j*attr.itemSize+k];});
  geo.setAttribute(name,new THREE.BufferAttribute(array,attr.itemSize,attr.normalized));
 }
 geo.setIndex(indices);geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
}
export function createFirstPersonLegs(world,head,walkClip,bodyParent,{software=false}={}){
 // One physical skeleton and one solver for both the overview and the
 // first-person body. Ground gait doesn't use the baked Walk clip anymore.
 const originals=[],sources=[];
 world.traverse(o=>{if(o.isMesh){originals.push({mesh:o,visible:o.visible});if(o.isSkinnedMesh&&(o.material.name==='smokey_br'||(!software&&o.material.name.startsWith('smokey_br_spikes'))))sources.push(o);}});
 const source=sources[0];if(!source)throw new Error('Missing authored roach body');
 const skeleton=source.skeleton,meshCopy=[];
 for(const src of sources){
  const mesh=new THREE.SkinnedMesh(bodyGeometry(src),src.material);
  mesh.name='FP_Physical_'+src.material.name;mesh.userData={...src.userData,firstPerson:true,fpLeg:true};
  mesh.layers.set(1);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;
  mesh.position.copy(src.position);mesh.quaternion.copy(src.quaternion);mesh.scale.copy(src.scale);src.parent.add(mesh);mesh.bind(skeleton,src.bindMatrix);
  mesh.visible=false;meshCopy.push(mesh);
 }
 world.updateWorldMatrix(true,true);world.updateMatrixWorld(true);
 const planner=createTripodPlanner(),legs=[];
 const pos=new THREE.Vector3(),scale=world.getWorldScale(new THREE.Vector3()).x;
 for(const pair of ['fr','mid','back'])for(const side of ['L','R']){
  const chain=skeleton.bones.filter(b=>b.name.startsWith('leg_'+pair+'_')&&b.name.endsWith(side)).sort((a,b)=>a.name.localeCompare(b.name));
  const ik=skeleton.bones.find(b=>b.name==='IK_leg_'+pair+(pair==='fr'?'_':'')+side);
  if(chain.length<3||!ik)throw new Error('Missing authored '+pair+side+' chain');
  const joints=chain.map(b=>b.getWorldPosition(new THREE.Vector3()));
  const localTip=world.worldToLocal(joints.at(-1).clone()),localHip=world.worldToLocal(joints[0].clone());
  // Give the naturally long hind legs room to extend before a foot slips.
  localTip.x=THREE.MathUtils.lerp(localHip.x,localTip.x,.90);
  localTip.z=THREE.MathUtils.lerp(localHip.z,localTip.z,.90);
  const bodyGeo=source.geometry,inds=bodyGeo.attributes.skinIndex,w=bodyGeo.attributes.skinWeight;
  const match=skeleton.bones.map(b=>chain.includes(b)||b===ik);
  let minY=Infinity;
  for(let i=0;i<inds.count;i++){
   let weight=0;for(let k=0;k<4;k++)if(match[inds.getComponent(i,k)])weight+=w.getComponent(i,k);
   if(weight<.80)continue;
   source.getVertexPosition(i,pos).applyMatrix4(source.matrixWorld);minY=Math.min(minY,pos.y);
  }
  const soleOffset=clamp((joints.at(-1).y-minY)/Math.max(scale,1e-8),0,.24);
  legs.push({id:pair+side,chain,ik,localTip,localHip,soleOffset,rest:chain.map(b=>b.quaternion.clone()),ikRest:ik.quaternion.clone(),ikPosition:ik.position.clone(),ikOrientation:chain.at(-1).getWorldQuaternion(new THREE.Quaternion()).invert().multiply(ik.getWorldQuaternion(new THREE.Quaternion()))});
 }
 const q=new THREE.Quaternion(),worldQ=new THREE.Quaternion(),parentQ=new THREE.Quaternion(),a=new THREE.Vector3(),b=new THREE.Vector3();
 let tuck=0,lastTargets=new Map(),previous=null,surfaceKey=null;
 let defaultHead={position:head.position.clone(),quaternion:head.quaternion.clone(),scale:head.scale.clone()};
 function setView(wide,look=0){
  for(const o of originals)o.mesh.visible=wide&&o.visible;
  for(const mesh of meshCopy)mesh.visible=!wide&&look>.85;
 }
 function restoreRest(){
  for(const l of legs){l.chain.forEach((bone,i)=>bone.quaternion.copy(l.rest[i]));l.ik.position.copy(l.ikPosition);l.ik.quaternion.copy(l.ikRest);}
  world.updateWorldMatrix(true,false);world.updateMatrixWorld(true);
 }
 function applyIK(leg,target){
  const chain=leg.chain,points=chain.map(j=>j.getWorldPosition(new THREE.Vector3())),goal=solveLegPositions(points,target);
  for(let i=0;i<chain.length-1;i++){
   const joint=chain[i],child=chain[i+1],origin=joint.getWorldPosition(new THREE.Vector3());
   a.copy(child.getWorldPosition(new THREE.Vector3())).sub(origin).normalize();b.copy(goal[i+1]).sub(origin).normalize();
   if(a.lengthSq()<1e-9||b.lengthSq()<1e-9)continue;
   q.setFromUnitVectors(a,b);worldQ.copy(joint.getWorldQuaternion(new THREE.Quaternion())).premultiply(q);
   parentQ.copy(joint.parent.getWorldQuaternion(new THREE.Quaternion())).invert();joint.quaternion.copy(parentQ.multiply(worldQ)).normalize();
   joint.updateMatrixWorld(true);
  }
  // The asset also weights its tarsus to a separate original IK bone.
  // Keep that bone at the actual solved endpoint, preventing detached claws.
  const end=chain.at(-1),tip=end.getWorldPosition(new THREE.Vector3());
  leg.ik.position.copy(leg.ik.parent.worldToLocal(tip.clone()));
  leg.ik.quaternion.copy(leg.ik.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(end.getWorldQuaternion(new THREE.Quaternion()).multiply(leg.ikOrientation)));
  leg.ik.updateMatrixWorld(true);
  return tip;
 }
 function tick(input,dt){
  if(dt===0&&input.clock!==undefined)return [];
  restoreRest();
  const scale=world.getWorldScale(new THREE.Vector3()).x;
  const center=bodyParent.getWorldPosition(new THREE.Vector3());
  const airborne=!!input.flying||input.grounded===false;
  tuck+=(Number(airborne)-tuck)*(1-Math.exp(-Math.max(0,dt)*14));
  const context=legs.map(l=>{
   const joints=l.chain.map(b=>b.getWorldPosition(new THREE.Vector3()));
   return {id:l.id,hip:joints[0],neutral:world.localToWorld(l.localTip.clone()),reach:joints.slice(1).reduce((sum,p,i)=>sum+p.distanceTo(joints[i]),0),soleOffset:l.soleOffset*scale};
  });
  const bodyFloor=Number.isFinite(input.supportHeight)?input.supportHeight:center.y-.006;
  const frame=input.surface,key=frame?.key??null;
  if(key!==surfaceKey){planner.reset();previous=null;surfaceKey=key;}
  const localContext=frame?context.map(l=>({...l,hip:frame.toLocal(l.hip),neutral:frame.toLocal(l.neutral)})):context;
  const targets=planner.tick(dt,{legs:localContext,position:frame?frame.toLocal(center):center,heading:frame?frame.heading:input.heading||0,speed:input.speed||0,flying:airborne,bodyFloor:frame?0:bodyFloor,grounded:!airborne,...(frame?{sampleSurface:frame.sample}:{})});
  const contacts=[];lastTargets=new Map();
  for(let i=0;i<legs.length;i++){
   const leg=legs[i],ctx=context[i],plan=targets.get(leg.id),old=previous?.get(leg.id);
   let target=plan?(frame?frame.toWorld(plan.target):plan.target):null;
   if(!target){
    // Airborne posture is a reachable compact goal solved by the same IK.
    const compact=ctx.neutral.clone().lerp(ctx.hip,.23);compact.y+=ctx.reach*.18;
    target=ctx.neutral.clone().lerp(compact,tuck);
   }
   const tip=applyIK(leg,target.clone());lastTargets.set(leg.id,{target:target.clone(),tip:tip.clone(),swing:plan?.swing??false,group:plan?.group});
   if(old?.swing&&!plan?.swing&&plan)contacts.push({side:leg.id.endsWith('L')?-1:1,speed:input.speed||0,x:tip.x,y:frame?tip.y:bodyFloor,z:tip.z});
  }
  previous=targets;return contacts;
 }
 const mountMatrix=new THREE.Matrix4(),p=new THREE.Vector3(),r=new THREE.Quaternion(),s=new THREE.Vector3();
 function frameHead(pitch,wide){
  const t=wide?0:clamp((-.12-pitch)/.53,0,1),blend=t*t*(3-2*t);
  // Camera-relative macro head is retained in ordinary view. As the player
  // looks down it aligns with the actual physical torso, so the feet can't
  // appear detached from the oversized viewmodel.
  head.parent.updateWorldMatrix(true,false);world.updateWorldMatrix(true,false);
  mountMatrix.copy(head.parent.matrixWorld).invert().multiply(world.matrixWorld).decompose(p,r,s);
  head.position.copy(defaultHead.position).lerp(p,blend);
  head.quaternion.copy(defaultHead.quaternion).slerp(r,blend);
  head.scale.copy(defaultHead.scale).lerp(s,blend);
  setView(wide,blend);return blend;
 }
 function reset(){planner.reset();tuck=0;previous=null;surfaceKey=null;lastTargets.clear();restoreRest();head.position.copy(defaultHead.position);head.quaternion.copy(defaultHead.quaternion);head.scale.copy(defaultHead.scale);}
 reset();
 return {tick,reset,meshes:meshCopy,legs,group:world,frameHead,setView,get targets(){return lastTargets;}};
}
