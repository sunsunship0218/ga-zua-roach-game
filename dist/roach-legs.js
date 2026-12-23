import * as THREE from './vendor/three.module.min.js';

// Retain the original artist's triangles, UVs, normal maps and skin weights.
// The head asset already contains the same 36-joint bind pose.
function legGeometry(source,pattern,strict=false){
 const src=source.geometry,skin=src.attributes.skinIndex,weight=src.attributes.skinWeight;
 const names=source.skeleton.bones.map(b=>pattern.test(b.name));
 const influences=new Float32Array(skin.count);
 for(let i=0;i<skin.count;i++)for(let k=0;k<4;k++)if(names[skin.getComponent(i,k)])influences[i]+=weight.getComponent(i,k);
 const indices=[],used=new Map(),orig=[];
 const idx=src.index;
 for(let i=0;i<idx.count;i+=3){
  const triangle=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
  if(strict?triangle.some(j=>influences[j]<.83):triangle.reduce((sum,j)=>sum+influences[j],0)<1.65)continue;
  for(const j of triangle){if(!used.has(j)){used.set(j,orig.length);orig.push(j);}indices.push(used.get(j));}
 }
 if(!indices.length)return null;
 const geo=new THREE.BufferGeometry();
 for(const [name,attr] of Object.entries(src.attributes)){
  const array=new attr.array.constructor(orig.length*attr.itemSize);
  orig.forEach((j,i)=>{for(let k=0;k<attr.itemSize;k++)array[i*attr.itemSize+k]=attr.array[j*attr.itemSize+k];});
  geo.setAttribute(name,new THREE.BufferAttribute(array,attr.itemSize,attr.normalized));
 }
 geo.setIndex(indices);geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function createFirstPersonLegs(world,head,walkClip,{software=false}={}){
 const sources=[],headParts=[];
 world.traverse(o=>{if(o.isSkinnedMesh&&(o.material.name==='smokey_br'||(!software&&o.material.name.startsWith('smokey_br_spikes'))))sources.push(o);});
 head.traverse(o=>{if(o.isSkinnedMesh&&o.material.name==='smokey_br')headParts.push(o);});
 const base=headParts[0];if(!base||!sources.length)throw new Error('Missing authored legs or head bind pose');
 const skeleton=base.skeleton;
 const meshes=[];
 for(const source of sources){
  if(source.skeleton.bones.some((b,i)=>b.name!==skeleton.bones[i]?.name||!source.skeleton.boneInverses[i].equals(skeleton.boneInverses[i])))throw new Error('Leg bind pose mismatch');
  for(const pair of ['fr','mid']){
   const geo=legGeometry(source,new RegExp('^(?:IK_)?leg_'+pair+'(?:_|[LR])'),pair==='mid');
   if(!geo)continue;
   const mesh=new THREE.SkinnedMesh(geo,source.material);
   mesh.name='FP_'+pair+'_'+source.material.name;mesh.userData.firstPerson=true;mesh.userData.authoredRoach=true;mesh.userData.fpLeg=true;
   mesh.layers.set(1);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;
   mesh.position.copy(base.position);mesh.quaternion.copy(base.quaternion);mesh.scale.copy(base.scale);
   base.parent.add(mesh);mesh.bind(skeleton,base.bindMatrix);meshes.push(mesh);
  }
 }
 head.updateMatrixWorld(true);
 const rotation=head.parent.getWorldQuaternion(new THREE.Quaternion()),origin=head.parent.getWorldPosition(new THREE.Vector3());
 const bones=skeleton.bones.filter(b=>/^(?:IK_)?leg_(fr|mid)(?:_|[LR])/.test(b.name)).map(b=>{
  const inv=b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation);
  const track=walkClip.tracks.find(t=>t.name===b.name+'.quaternion'),positionTrack=walkClip.tracks.find(t=>t.name===b.name+'.position');
  const isIK=b.name.startsWith('IK_'),side=b.name.endsWith('L')?'L':'R',pair=b.name.includes('leg_fr')?'fr':'mid';
  const rootBone=skeleton.bones.find(x=>x.name==='leg_'+pair+'_01'+side);
  const footPivot=isIK?b.parent.worldToLocal(rootBone.getWorldPosition(new THREE.Vector3())):null;
  return {bone:b,rest:b.quaternion.clone(),restPosition:b.position.clone(),pivot:b.parent.worldToLocal(origin.clone()),axisX:new THREE.Vector3(1,0,0).applyQuaternion(inv),axisY:new THREE.Vector3(0,1,0).applyQuaternion(inv),sample:track?.createInterpolant(),positionSample:positionTrack?.createInterpolant(),footPivot};
 });
 const q=new THREE.Quaternion(),qx=new THREE.Quaternion(),qy=new THREE.Quaternion(),p=new THREE.Vector3();
 let walk=0,tuck=0,look=0,phase=0;
 function tick(input,dt){
  const speed=input.speed||0;
  const traveling=!input.flying&&(input.groundDistance===undefined?input.moving:input.groundDistance>1e-6);
  const target=traveling?clamp(speed/.16,0,1):0;
  const follow=(x,t,k)=>x+(t-x)*(1-Math.exp(-Math.max(0,dt)*k));
  walk=follow(walk,target,16);tuck=follow(tuck,input.flying?1:clamp(input.launchPrep||0,0,1)*.38,12);
  look=follow(look,clamp((.20-(input.viewPitch??.42))/.80,0,1),16);
  if(input.sense?.phase!==undefined)phase=input.sense.phase;
  else if(traveling)phase+=Math.max(0,dt)*speed/.045;
  const time=((phase%1)+1)%1*walkClip.duration;
  for(const j of bones){
   const b=j.bone,isFront=b.name.includes('leg_fr'),root=b.name.includes('_01'),ik=!!j.footPivot,side=b.name.endsWith('L')?-1:1;
   b.quaternion.copy(j.rest);b.position.copy(j.restPosition);
   const stride=walk*(1-tuck);
   if(j.sample)b.quaternion.slerp(q.fromArray(j.sample.evaluate(time)),stride);
   if(j.positionSample)b.position.lerp(p.fromArray(j.positionSample.evaluate(time)),stride);
   // Slightly frame the forelegs in the lower peripheral field. Reveal the
   // midlegs only when looking down, and fold both pairs under the body aloft.
   if(root||ik){
    const tilt=(isFront?.06:.32)*look;
    const lift=(isFront?.34+.12*look:.03+.26*look)-tuck*.64;
    const fold=side*.12*tuck;
    // The author weights the distal foot to a separate IK bone. Transform
    // that bone with the leg root so the tarsus never floats or stretches.
    if(ik)b.position.sub(j.footPivot).applyAxisAngle(j.axisX,lift).applyAxisAngle(j.axisY,fold).add(j.footPivot);
    if(tilt>0)b.position.sub(j.pivot).applyAxisAngle(j.axisX,tilt).add(j.pivot);
    qx.setFromAxisAngle(j.axisX,lift+tilt);qy.setFromAxisAngle(j.axisY,fold);
    b.quaternion.premultiply(qx).premultiply(qy);
   }
  }
  for(const m of meshes)if(m.name.startsWith('FP_mid_'))m.visible=look>.48&&tuck<.70;
 }
 function reset(){walk=tuck=look=phase=0;tick({},0);}
 reset();return {tick,reset,meshes,bones};
}
