import {solveArmReach} from './npc-pickup-pose.js';
import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import {VALID_BONE_MAP,VALID_NPCS,npcModelScale} from './valid-npc-map.js';
import {createNpcFace} from './npc-face.js';
import {setNpcRenderBounds} from './npc-render-bounds.js';
const DIR='./assets/authored/';
const furniture={
 bed:'house/bed.glb',chair:'house/chair.glb',nightstand:'house/nightstand.glb',
 dresser:'house/dresser.glb',fridge:'house/fridge.glb',oven:'house/oven.glb',sink:'house/sink.glb',
 lamp:'house/lamp.glb',rug:'house/rug.glb',plant:'house/plant.glb',
 desk:'kaykit/table_medium_long.gltf',books:'kaykit/book_set.gltf'
};
// Most original low-poly assets use the same .4 metalness for every
// material. Preserve the authored palette/atlas but restore material
// response: wood, fabric and painted surfaces are dielectrics.
export function furniturePBR(assetName,material){
 if(!material?.isMeshStandardMaterial)return material;
 const name=material.name.toLowerCase();
 let metalness=0,roughness=.68;
 if(name.includes('metal')){metalness=.82;roughness=.31;}
 else if(name.includes('wood'))roughness=.59;
 else if(assetName==='bed'||assetName==='rug')roughness=.95;
 else if(assetName==='plant')roughness=.79;
 else if(assetName==='fridge'||assetName==='oven')roughness=.36;
 else if(assetName==='sink'&&name.includes('top'))roughness=.34;
 else if(assetName==='desk')roughness=.59;
 else if(assetName==='books')roughness=.86;
 if(name==='glass'){metalness=0;roughness=.16;}
 material.metalness=metalness;material.roughness=roughness;
 material.needsUpdate=true;return material;
}
// Import source PBR values as authored; adjust the apartment palette only.
export function realisticFurnitureFinish(assetName,material){
 if(!material?.isMeshStandardMaterial)return;
 const n=material.name.toLowerCase();
 if(n.includes('madera')||n.includes('fusta'))material.color.multiply(new THREE.Color(.54,.72,.88));
 else if(n.includes('cupboard-units'))material.color.multiply(new THREE.Color(.48,.61,.57));
 else if(n.includes('white_wood'))material.color.multiply(new THREE.Color(.61,.66,.68));
 else if(assetName==='fridge'&&n.includes('appliance'))material.color.multiply(new THREE.Color(.76,.80,.81));
 else if(n.includes('sobrecolchon'))material.color.multiply(new THREE.Color(.74,.83,.92));
}
const realisticNames=new Set(['bed','chair','nightstand','dresser','fridge','oven','sink','lamp','desk','wardrobe','cabinet','upper','island','microwave']);
export async function loadFurniture(){
 const loader=new GLTFLoader(),models={};
 await Promise.all([...new Set([...Object.keys(furniture),...realisticNames])].map(async name=>{
  if(realisticNames.has(name)){
   try{const {scene}=await loader.loadAsync(DIR+'realistic/'+name+'.glb');scene.userData.realistic=true;scene.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])realisticFurnitureFinish(name,m);});models[name]=scene;return;}
   catch(e){console.warn('Realistic furniture fallback',name,e);}
  }
  if(!furniture[name])return;
  try{const {scene}=await loader.loadAsync(DIR+furniture[name]);scene.traverse(o=>{if(o.isMesh){
   for(const m of Array.isArray(o.material)?o.material:[o.material])furniturePBR(name,m);
  }});models[name]=scene;}catch(e){console.warn('Furniture fallback',name,e);}
 }));
 console.info('Authored furniture loaded:',Object.keys(models).join(', '));return models;
}
// Scale the visible authored object to the existing gameplay AABB. Preserve
// collision geometry, landing surfaces and level coordinates.
export function placeFurniture(models,name,parent,{x,z,w,h,d,y=0,yaw=0,floor=false}){
 if(!models[name])return null;
 const oriented=new THREE.Group();oriented.rotation.y=yaw;
 const asset=models[name].clone(true);oriented.add(asset);oriented.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(oriented,true),size=b.getSize(new THREE.Vector3()),centre=b.getCenter(new THREE.Vector3());
 if(Math.min(size.x,size.y,size.z)<1e-5)return null;
 const fit=new THREE.Group();fit.scale.set(w/size.x,h/size.y,d/size.z);
 oriented.position.set(-centre.x,-b.min.y,-centre.z);
 fit.add(oriented);fit.position.set(x,y,z);parent.add(fit);
 fit.traverse(o=>{if(o.isMesh){o.castShadow=!floor;o.receiveShadow=true;if(floor){o.userData.floor=true;o.userData.floorLayer=4;}}});
 return fit;
}
export async function loadNpcMannequins(){
 try{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const actors=await Promise.all(VALID_NPCS.map(name=>loader.loadAsync(DIR+'valid/'+name+'.glb')));
  if(actors.some(a=>a.animations.length!==9))throw Error('Missing retargeted clips');
  actors.forEach((a,i)=>a.validNpc=VALID_NPCS[i]);console.info('VALID Asian NPCs + retargeted UAL clips loaded');return actors;
 }catch(e){console.warn('VALID NPC fallback',e);}
 try{
  const loader=new GLTFLoader(),buffer=await fetch(DIR+'npc-mannequin.glb').then(r=>{if(!r.ok)throw Error('NPC model missing');return r.arrayBuffer();});
  const actors=await Promise.all([0,1,2].map(()=>loader.parseAsync(buffer.slice(0),DIR)));
  console.info('Authored Quaternius mannequin + nine original clips loaded');return actors;
 }catch(e){console.warn('NPC model fallback',e);return [];}
}
export function makeNpcVisual(asset,parent,bodyMat,jointMat){
 if(!asset)return null;
 const root=asset.scene;root.scale.setScalar(npcModelScale(asset.validNpc));parent.add(root);
 const bones={};
 root.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isSkinnedMesh){
  o.castShadow=true;o.receiveShadow=true;
  if(!asset.validNpc){o.material=(o.material.name==='M_Joints'?jointMat:bodyMat);o.material.side=THREE.FrontSide;}
 }});
 setNpcRenderBounds(parent,root);
 if(asset.validNpc)for(const [name,target] of Object.entries(VALID_BONE_MAP))if(bones[target])bones[name]=bones[target];
 const facial=asset.validNpc?createNpcFace(root,VALID_NPCS.indexOf(asset.validNpc)):null;
 const mixer=new THREE.AnimationMixer(root),actions=Object.fromEntries(asset.animations.map(c=>{
  const a=mixer.clipAction(c);a.play();a.paused=true;a.setEffectiveWeight(0);return [c.name,{a,duration:c.duration}];
 }));
 const q=new THREE.Quaternion(),parentQ=new THREE.Quaternion(),delta=new THREE.Quaternion(),
  from=new THREE.Vector3(),to=new THREE.Vector3(),aPos=new THREE.Vector3(),bPos=new THREE.Vector3();
 function aim(name,childName,localDir){
  const bone=bones[name],child=bones[childName];if(!bone||!child)return;
  parent.updateMatrixWorld(true);bone.getWorldPosition(aPos);child.getWorldPosition(bPos);
  from.subVectors(bPos,aPos).normalize();parent.getWorldQuaternion(q);to.copy(localDir).applyQuaternion(q).normalize();
  if(from.lengthSq()<.5||to.lengthSq()<.5)return;
  bone.parent.getWorldQuaternion(parentQ);delta.setFromUnitVectors(from,to);
  bone.quaternion.premultiply(parentQ.clone().invert().multiply(delta).multiply(parentQ));bone.updateMatrixWorld(true);
 }
 function tick(clips,pose,joints,action,kind,gestureWeight=0,pickupOverlay=null){
  for(const v of Object.values(actions))v.a.setEffectiveWeight(0);
  for(const [name,phase,weight] of clips){const v=actions[name];if(v){v.a.time=phase*v.duration;v.a.setEffectiveWeight(weight);}}
  mixer.update(0);
  // Preserve the existing procedural cook/stumble/stomp animation overlays,
  // now using the actual skinned mannequin instead of sphere body parts.
  const dir=(a,b)=>pose[joints[b]].clone().sub(pose[joints[a]]);
  if(pickupOverlay){
   for(const [name,child] of [['spine_01','spine_02'],['spine_02','spine_03'],['spine_03','neck_01']])aim(name,child,dir(name,child));
  }
  if(gestureWeight>.001||action==='cook'||action==='stumble')for(const side of ['l','r']){
   const sh='upperarm_'+side,el='lowerarm_'+side,ha='hand_'+side;
   aim(sh,el,dir(sh,el));aim(el,ha,dir(el,ha));
  }
  if(gestureWeight>.001)aim('neck_01','Head',dir('neck_01','Head'));
  if(pickupOverlay?.target&&bones.upperarm_r&&bones.lowerarm_r&&bones.hand_r){
   // Resolve against the actual skinned shoulder after torso retargeting.
   // This keeps the wrist on the prop rather than the approximate pose rig.
   // The original animation rig and VALID have different limb lengths.
   // At impact, lean the torso toward the wrist only as much as needed.
   // Keep the feet, pelvis, bone lengths and physical prop grip intact.
   if(asset.validNpc&&pickupOverlay.contactWeight>.80){
    const spine=bones.spine_01,goal=pickupOverlay.target;
    const strength=Math.min(1,(pickupOverlay.contactWeight-.80)/.20);
    for(let i=0;i<(pickupOverlay.finishingSquash?10:5)&&spine;i++){
     parent.updateMatrixWorld(true);
     const shoulder=bones.upperarm_r.getWorldPosition(new THREE.Vector3()),
       elbow=bones.lowerarm_r.getWorldPosition(new THREE.Vector3()),
       wrist=bones.hand_r.getWorldPosition(new THREE.Vector3());
     const offset=goal.clone().sub(shoulder),reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)-.003,excess=offset.length()-reach;
     if(excess<.001)break;
     const pivot=spine.getWorldPosition(new THREE.Vector3()),arm=shoulder.clone().sub(pivot);
     const wanted=arm.clone().addScaledVector(offset.normalize(),Math.min(.20,excess*2.7));
     const d=new THREE.Quaternion().setFromUnitVectors(arm.normalize(),wanted.normalize());
     const angle=2*Math.acos(Math.min(1,Math.abs(d.w))),local=spine.parent.getWorldQuaternion(new THREE.Quaternion());
     const correction=new THREE.Quaternion().slerp(d,Math.min(1,(pickupOverlay.finishingSquash?.13:.10)/Math.max(.001,angle))*strength);
     spine.quaternion.premultiply(local.clone().invert().multiply(correction).multiply(local));
     spine.updateMatrixWorld(true);
    }
   }
   const sh=bones.upperarm_r.getWorldPosition(new THREE.Vector3()),el=bones.lowerarm_r.getWorldPosition(new THREE.Vector3()),
     ha=bones.hand_r.getWorldPosition(new THREE.Vector3());
   solveArmReach(sh,el,ha,pickupOverlay.target,pickupOverlay.weight,pickupOverlay.pole);
   const inverse=parent.getWorldQuaternion(new THREE.Quaternion()).invert();
   aim('upperarm_r','lowerarm_r',el.clone().sub(sh).applyQuaternion(inverse));aim('lowerarm_r','hand_r',ha.clone().sub(el).applyQuaternion(inverse));
  }
  // The actual face (not the neck's axis) follows the insect during the wind-up.
  // VALID eyes and HeadEnd define an anatomical face basis independent of rig axes.
  if(pickupOverlay?.lookTarget&&bones.Head&&bones.HeadEnd&&bones.LeftEye&&bones.RightEye){
   const h=bones.Head;parent.updateMatrixWorld(true);
   const pos=h.getWorldPosition(new THREE.Vector3()),end=bones.HeadEnd.getWorldPosition(new THREE.Vector3());
   const eyes=bones.LeftEye.getWorldPosition(new THREE.Vector3()).add(bones.RightEye.getWorldPosition(new THREE.Vector3())).multiplyScalar(.5);
   const axis=end.sub(pos).normalize(),faceDir=eyes.clone().sub(pos);faceDir.addScaledVector(axis,-faceDir.dot(axis)).normalize();
   const target=pickupOverlay.lookTarget.clone().sub(eyes).normalize();
   if(faceDir.lengthSq()>.5&&target.lengthSq()>.5){
    const dq=new THREE.Quaternion().setFromUnitVectors(faceDir,target),a=2*Math.acos(Math.min(1,Math.abs(dq.w)));
    const correction=new THREE.Quaternion().slerp(dq,Math.min(.86,.85/Math.max(.001,a))*pickupOverlay.weight);
    const pq=h.parent.getWorldQuaternion(new THREE.Quaternion());h.quaternion.premultiply(pq.clone().invert().multiply(correction).multiply(pq));h.updateMatrixWorld(true);
   }
  }
  if(action==='attack'&&kind==='stomp'){
   aim('thigh_r','calf_r',dir('thigh_r','calf_r'));aim('calf_r','foot_r',dir('calf_r','foot_r'));
  }
 }
 // Align the actual palm basis to the held prop; wrist IK remains authoritative.
 function orientSlipperGrip(rotation,weight){
  const h=bones.hand_r,mid=bones.middle_01_r,index=bones.index_01_r,pinky=bones.pinky_01_r;
  if(!h||!mid||!index||!pinky||weight<=0)return;
  parent.updateMatrixWorld(true);
  const z=mid.getWorldPosition(new THREE.Vector3()).sub(h.getWorldPosition(new THREE.Vector3())).normalize();
  const x=index.getWorldPosition(new THREE.Vector3()).sub(pinky.getWorldPosition(new THREE.Vector3()));
  x.addScaledVector(z,-x.dot(z)).normalize();if(x.lengthSq()<.5||z.lengthSq()<.5)return;
  const y=new THREE.Vector3().crossVectors(z,x).normalize(),basis=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
  const desired=h.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation).multiply(basis.invert()).multiply(h.getWorldQuaternion(new THREE.Quaternion()));
  h.quaternion.slerp(desired,weight);h.updateMatrixWorld(true);
  const forward=new THREE.Vector3(0,0,1).applyQuaternion(rotation),down=new THREE.Vector3(0,-1,0).applyQuaternion(rotation);
  for(const finger of ['index','middle','ring','pinky'])for(let j=1;j<=3;j++){
   const b=bones[finger+'_0'+j+'_r'],c=bones[finger+'_0'+(j+1)+(j===3?'_leaf_r':'_r')];if(!b||!c)continue;
   const from=c.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3())).normalize();
   const to=forward.clone().multiplyScalar(1-.22*j).addScaledVector(down,.26*j).normalize();
   if(from.lengthSq()<.5)continue;
   const dq=new THREE.Quaternion().setFromUnitVectors(from,to),pq=b.parent.getWorldQuaternion(new THREE.Quaternion());
   const local=pq.clone().invert().multiply(dq).multiply(pq).multiply(b.quaternion);
   const angle=b.quaternion.angleTo(local);
   b.quaternion.slerp(local,Math.min(weight*.75,angle>0?.55/angle:1));b.updateMatrixWorld(true);
  }
 }
 return {root,tick,orientSlipperGrip,face(n,dt,time){facial?.tick(dt,{state:n.state,action:n.action,fear:n.bb.fear,startle:time<n.bb.startleUntil,voiceAge:time-n.bb.lastVoiceAt});},headPosition(out){bones.Head?.getWorldPosition(out);return !!bones.Head;},handPosition(out){const hand=bones.hand_r;hand?.getWorldPosition(out);return !!hand;}};
}
