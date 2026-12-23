import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

// These three baked clips are the artist's original actions, not simulations.
export const ROACH_ASSETS={world:'./assets/american-roach.glb',head:'./assets/american-head-smooth.glb'};

const approach=(value,target,delta)=>value<target?Math.min(target,value+delta):Math.max(target,value-delta);
export function createRoachAnimationState(){return {wingExtension:0,flapWeight:0,walkWeight:0,walkSpeed:.9};}
export function advanceRoachAnimation(state,input,dt){
 const step=THREE.MathUtils.clamp(dt,0,.1),speed=Math.max(0,input.speed||0);
 const wingTarget=input.flying?1:0;
 state.wingExtension=approach(state.wingExtension,wingTarget,step*(wingTarget?6:5));
 const flapTarget=input.flying&&!input.gliding&&state.wingExtension>=.98?1:0;
 state.flapWeight=approach(state.flapWeight,flapTarget,step*10);
 state.walkWeight=approach(state.walkWeight,!input.flying&&input.moving&&speed>.025?1:0,step*9);
 state.walkSpeed=THREE.MathUtils.clamp(.65+speed*3, .6,3.6);
 return state;
}
function clipWithZeroStart(clip){
 const copy=clip.clone();let first=Infinity;
 for(const t of copy.tracks)if(t.times.length)first=Math.min(first,t.times[0]);
 if(first>0&&Number.isFinite(first)){for(const t of copy.tracks)t.shift(-first);copy.resetDuration();}
 return copy;
}
function prepare(root,firstPerson,software){
 root.traverse(o=>{
  if(o.isMesh){
   o.frustumCulled=false;o.castShadow=!firstPerson;o.receiveShadow=!firstPerson;o.userData.authoredRoach=true;
   // Tiny authored leg-spike detail is too costly for the emergency Canvas renderer.
   if(software&&!firstPerson&&o.geometry.attributes.position.count>8000)o.visible=false;
   if(firstPerson){o.userData.firstPerson=true;o.layers.set(1);}
   const ms=Array.isArray(o.material)?o.material:[o.material];
   for(const m of ms){m.roughness=Math.max(.28,m.roughness??.43);m.side=THREE.DoubleSide;}
  }
  if(firstPerson){o.layers.set(1);o.userData.firstPerson=true;}
 });
}
function findAntennae(root){
 root.updateMatrixWorld(true);
 return [-1,1].map((side,index)=>{
  const bone=root.getObjectByName('antenna_01'+(index===0?'L':'R'));
  if(!bone)return null;
  // Axis expressed in the bone's original parent space (not camera/world space).
  const parentInverse=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  return {bone,side,rest:bone.quaternion.clone(),
   x:new THREE.Vector3(1,0,0).applyQuaternion(parentInverse),
   y:new THREE.Vector3(0,1,0).applyQuaternion(parentInverse)};
 }).filter(Boolean);
}
const tmp=new THREE.Quaternion(),tmp2=new THREE.Quaternion();
function updateHead(antennae,clock,amplitude){
 for(const {bone,side,rest,x,y} of antennae){
  // Raise the original feelers into the lens; keep only a gentle natural movement.
  tmp.setFromAxisAngle(x,-.62+Math.sin(clock*3.8+side)*.07*amplitude);
  tmp2.setFromAxisAngle(y,side*Math.sin(clock*4.6+side)*.11*amplitude);
  bone.quaternion.copy(tmp2.multiply(tmp)).multiply(rest);
 }
}
export async function loadRoachVisual(worldParent,headParent,{software=false}={}){
 const loader=new GLTFLoader();
 const [whole,head]=await Promise.all([loader.loadAsync(ROACH_ASSETS.world),loader.loadAsync(ROACH_ASSETS.head)]);
 const named=Object.fromEntries(whole.animations.map(c=>[c.name,clipWithZeroStart(c)]));
 if(!named.Walk||!named.WingOpen||!named.WingFlap)throw new Error('Missing authored roach animation clips');
 prepare(whole.scene,false,software);prepare(head.scene,true,software);
 const feelers=findAntennae(head.scene);
 const worldModel=new THREE.Group();worldModel.name='Smokey Brown Cockroach';worldModel.add(whole.scene);
 whole.scene.rotation.y=Math.PI;whole.scene.scale.setScalar(.66);whole.scene.position.set(0,-.176,-.20);
 worldParent.add(worldModel);
 const fpModel=new THREE.Group();fpModel.name='Smokey Brown First Person';fpModel.layers.set(1);fpModel.add(head.scene);
 head.scene.rotation.y=Math.PI;head.scene.scale.setScalar(.034);head.scene.position.set(0,-.031,-.008);
 headParent.add(fpModel);
 const mixer=new THREE.AnimationMixer(whole.scene);
 const walk=mixer.clipAction(named.Walk).setLoop(THREE.LoopRepeat,Infinity).play();
 const spread=mixer.clipAction(named.WingOpen).setLoop(THREE.LoopOnce,1);spread.clampWhenFinished=true;spread.play();spread.paused=true;
 const flap=mixer.clipAction(named.WingFlap).setLoop(THREE.LoopRepeat,Infinity).play();
 const morph=[];whole.scene.traverse(o=>{if(o.morphTargetInfluences?.length)morph.push(o);});
 const state=createRoachAnimationState();
 function tick(dt,input){
  advanceRoachAnimation(state,input,dt);
  walk.setEffectiveWeight(state.walkWeight).setEffectiveTimeScale(state.walkSpeed);
  spread.enabled=true;spread.paused=true;spread.time=named.WingOpen.duration*state.wingExtension;spread.setEffectiveWeight(1-state.flapWeight);
  flap.setEffectiveWeight(state.flapWeight).setEffectiveTimeScale(input.flapping?4.6:2.8);
  mixer.update(Math.max(0,dt));
  for(const mesh of morph)for(let i=0;i<mesh.morphTargetInfluences.length;i++)mesh.morphTargetInfluences[i]=state.wingExtension;
  updateHead(feelers,input.clock||0,input.cinematic===false?.4:1);
 }
 function reset(){
  Object.assign(state,createRoachAnimationState());
  walk.reset().play();spread.reset().play();spread.paused=true;flap.reset().play();
  tick(0,{flying:false,moving:false,clock:0});
 }
 reset();
 return {tick,reset,worldModel,fpModel,state,clips:named};
}
