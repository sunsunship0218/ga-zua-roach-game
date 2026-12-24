import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {createFirstPersonLegs} from './roach-legs.js';
import {createMacroAnatomy,createMacroWings,createMacroTorso} from './roach-firstperson.js';
import {createViewmodelClearance} from './viewmodel-clearance.js';

// These three baked clips are the artist's original actions, not simulations.
export const ROACH_ASSETS={world:'./assets/american-roach.glb',head:'./assets/american-head-macro.glb'};

const approach=(value,target,delta)=>value<target?Math.min(target,value+delta):Math.max(target,value-delta);
export function createRoachAnimationState(){return {wingExtension:0,flapWeight:0,walkWeight:0,walkSpeed:.9};}
export function advanceRoachAnimation(state,input,dt){
 const step=THREE.MathUtils.clamp(dt,0,.1),speed=Math.max(0,input.speed||0);
 const wingTarget=input.flying?1:Math.max(0,input.launchPrep||0)*.72;
 state.wingExtension=approach(state.wingExtension,wingTarget,step*(wingTarget?9:5));
 const flapTarget=input.flying&&!input.gliding&&state.wingExtension>=.87?1:0;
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
 function joint(name){
  const bone=root.getObjectByName(name);if(!bone)return null;
  const inv=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  return {bone,rest:bone.quaternion.clone(),x:new THREE.Vector3(1,0,0).applyQuaternion(inv),y:new THREE.Vector3(0,1,0).applyQuaternion(inv)};
 }
 return [-1,1].map((side,index)=>{
  const suffix=index===0?'L':'R';
  return {side,joints:[1,2,3,4].map(i=>joint('antenna_0'+i+suffix)).filter(Boolean)};
 });
}
const tmp=new THREE.Quaternion(),tmp2=new THREE.Quaternion();
function bend(joint,pitch,yaw){
 if(!joint)return;
 tmp.setFromAxisAngle(joint.x,pitch);tmp2.setFromAxisAngle(joint.y,yaw);
 joint.bone.quaternion.copy(tmp2.multiply(tmp)).multiply(joint.rest);
}
function updateHead(antennae,input){
 const clock=input.clock||0,amplitude=input.cinematic===false?.4:1;
 const sense=input.sense||{},flying=!!input.flying,prep=input.launchPrep||0;
 const motion=input.headPose||{},dragPitch=motion.antennaPitch||0,dragYaw=motion.antennaYaw||0,spread=motion.antennaSpread||0;
 for(const {side,joints} of antennae){
  const contact=flying?0:clamp01(side<0?sense.left:sense.right);
  const wave=Math.sin(clock*(side<0?3.8:4.35)+side)*.09+Math.sin(clock*1.67+side*2)*.055;
  // Slight asynchronous exploratory sweep. Contact flexes progressively
  // from the root into the following flagellum bones, never the camera.
  const free=1-contact*.75;
  bend(joints[0],-.62+wave*amplitude+.11*contact-.06*prep+dragPitch*.55*free,
    side*(Math.sin(clock*(side<0?4.6:5.1)+side)*.13*amplitude+.27*contact+(flying?.10:0)+spread*.36)+dragYaw*.54*free);
  bend(joints[1],.055*contact+Math.sin(clock*4+side+1.3)*.025*amplitude+dragPitch*.34*free,side*(.25*contact+.028*wave+spread*.24)+dragYaw*.36*free);
  bend(joints[2],.11*contact+Math.sin(clock*4.8+side)*.022*amplitude+dragPitch*.25*free,side*(.19*contact+.02*wave+spread*.13)+dragYaw*.28*free);
  bend(joints[3],.09*contact+dragPitch*.12*free,side*.12*contact+dragYaw*.16*free);
 }
}
const clamp01=v=>THREE.MathUtils.clamp(v||0,0,1);
export async function loadRoachVisual(worldParent,headParent,{software=false}={}){
 const loader=new GLTFLoader();
 const [whole,head]=await Promise.all([loader.loadAsync(ROACH_ASSETS.world),loader.loadAsync(ROACH_ASSETS.head)]);
 const named=Object.fromEntries(whole.animations.map(c=>[c.name,clipWithZeroStart(c)]));
 if(!named.Walk||!named.WingOpen||!named.WingFlap)throw new Error('Missing authored roach animation clips');
 prepare(whole.scene,false,software);prepare(head.scene,true,software);
 const feelers=findAntennae(head.scene),worldFeelers=findAntennae(whole.scene);
 const worldModel=new THREE.Group();worldModel.name='Smokey Brown Cockroach';worldModel.add(whole.scene);
 whole.scene.rotation.y=Math.PI;whole.scene.scale.setScalar(.66);whole.scene.position.set(0,-.176,-.20);
 worldParent.add(worldModel);
 const fpModel=new THREE.Group();fpModel.name='Smokey Brown First Person';fpModel.layers.set(1);fpModel.add(head.scene);
 head.scene.rotation.y=Math.PI;head.scene.scale.setScalar(.034);head.scene.position.set(0,-.037,-.034);
 headParent.add(fpModel);
 const torso=createMacroTorso(whole.scene,head.scene);
 const anatomy=createMacroAnatomy(head.scene,{software});
 const macroWings=createMacroWings(whole.scene,head.scene,{torso:torso.mesh});
 const wingClearance=createViewmodelClearance(headParent,macroWings.meshes);
 const firstPersonLegs=createFirstPersonLegs(whole.scene,head.scene,named.Walk,worldParent,{software});
 const mixer=new THREE.AnimationMixer(whole.scene);
 const walk=mixer.clipAction(named.Walk).setLoop(THREE.LoopRepeat,Infinity).play();
 const spread=mixer.clipAction(named.WingOpen).setLoop(THREE.LoopOnce,1);spread.clampWhenFinished=true;spread.play();spread.paused=true;
 const flap=mixer.clipAction(named.WingFlap).setLoop(THREE.LoopRepeat,Infinity).play();
 const morph=[];whole.scene.traverse(o=>{if(o.morphTargetInfluences?.length)morph.push(o);});
 const state=createRoachAnimationState();
 function tick(dt,input){
  advanceRoachAnimation(state,input,dt);
  walk.setEffectiveWeight(0).setEffectiveTimeScale(state.walkSpeed); // procedural six-leg IK replaces the baked ground walk
  spread.enabled=true;spread.paused=true;spread.time=named.WingOpen.duration*state.wingExtension;spread.setEffectiveWeight(1-state.flapWeight);
  flap.setEffectiveWeight(state.flapWeight).setEffectiveTimeScale(input.flapping?4.6:2.8);
  mixer.update(Math.max(0,dt));
  for(const mesh of morph)for(let i=0;i<mesh.morphTargetInfluences.length;i++)mesh.morphTargetInfluences[i]=state.wingExtension;
  updateHead(feelers,input);anatomy.tick(input);
  if(input.squashTwitch!=null){for(const {side,joints} of worldFeelers)for(let i=0;i<joints.length;i++)bend(joints[i],input.squashTwitch*(1-i*.15),side*input.squashTwitch*.45);}
  const contacts=firstPersonLegs.tick(input,dt);
  macroWings.tick(input,state.wingExtension,dt);
  return contacts;
 }
 function reset(){
  for(const {joints} of worldFeelers)for(const j of joints)j.bone.quaternion.copy(j.rest);
  Object.assign(state,createRoachAnimationState());firstPersonLegs.reset();macroWings.reset();wingClearance.reset();
  walk.reset().play();spread.reset().play();spread.paused=true;flap.reset().play();
  tick(0,{flying:false,moving:false,clock:0});
 }
 reset();
 function frameHead(pitch,wide){
  const blend=firstPersonLegs.frameHead(pitch,wide);
  torso.visible(!wide&&blend<=.85);
 }
 function frameWingClearance(camera,wide,dt){
  if(wide){wingClearance.reset();return 0;}
  return wingClearance.apply(camera,macroWings.rig.visible,dt);
 }
 return {tick,reset,worldModel,fpModel,state,clips:named,firstPersonLegs,frameHead,frameWingClearance};
}
