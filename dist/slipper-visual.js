// Original CC0 Taiwanese blue-white slipper; the old lightweight mesh is a fallback.
import {slipperContactFrame,slipperGripOffset,SLIPPER_HIT} from './slipper-contact.js';
import {strikePerformance} from './rhythm-performance.js';
import {SLIPPER_HOME} from './npc-slipper.js';
import {attackWindup} from './rhythm-defense.js';
import {createSlipperFlexRig} from './slipper-flex.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
export async function loadSlipperAsset(){try{const {scene}=await new GLTFLoader().loadAsync('./assets/authored/blue-white-slipper.glb');console.info('Authored blue-white slipper loaded');return scene;}catch(e){console.warn('Slipper asset fallback',e);return null;}}
export function createSlipperVisual(THREE,scene,asset=null){
 const group=new THREE.Group();
 if(asset){asset.rotation.y=Math.PI;group.add(asset);}else{const rubber=new THREE.MeshStandardMaterial({color:0x283d48,roughness:.91}),
  soleMaterial=new THREE.MeshStandardMaterial({color:0x14272d,roughness:.86});
 const shape=new THREE.Shape();
 shape.moveTo(-.048,-.14);shape.bezierCurveTo(-.071,-.08,-.069,.095,-.042,.145);
 shape.bezierCurveTo(.015,.165,.065,.14,.065,.09);
 shape.bezierCurveTo(.059,.015,.053,-.08,.042,-.14);shape.quadraticCurveTo(0,-.16,-.048,-.14);
 const sole=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.016,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.004,bevelThickness:.004,curveSegments:10}),soleMaterial);
 sole.rotation.x=-Math.PI/2;group.add(sole);
 const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.051,.018,.035),new THREE.Vector3(0,.102,.035),new THREE.Vector3(.054,.018,.035));
 const strap=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.019,7,false),rubber);strap.scale.z=2.2;group.add(strap);
 }
 const ground=group.clone(true);ground.position.set(SLIPPER_HOME.x,.009,SLIPPER_HOME.z);ground.rotation.set(0,.28,0);ground.name='StaticGroundSlipper';scene.add(ground);
 group.name='PersonalAttackSlipper';group.visible=false;
 const flex=createSlipperFlexRig(THREE,group),hitLocal=new THREE.Vector3(...SLIPPER_HIT);
 scene.add(group);const hand=new THREE.Vector3(),from=new THREE.Vector3(),fromQ=new THREE.Quaternion(),spin=new THREE.Quaternion(),axis=new THREE.Vector3(1,.8,.4).normalize(),gripOffset=new THREE.Vector3();let lastDeflect=null;
 return {position(out){return out.copy(group.position);},contact(out){return flex.worldPoint(hitLocal,out);},flexPose(){return flex.pose;},tick(world,models,performance=null,dt=0){
  const s=world.slipper,idx=world.npcs.findIndex(n=>n.profile.id===s.holder);
  if(idx<0){
   group.visible=!!s.deflected;
   if(s.deflected){
    const d=s.deflected,t=THREE.MathUtils.clamp((world.time-d.at)/d.duration,0,1);
    if(lastDeflect!==d){lastDeflect=d;from.copy(group.position);fromQ.copy(group.quaternion);}
    group.position.set(THREE.MathUtils.lerp(from.x,s.position.x,t),THREE.MathUtils.lerp(from.y,.009,t)+(d.grade==='perfect'?.68:.34)*4*t*(1-t),THREE.MathUtils.lerp(from.z,s.position.z,t));
    spin.setFromAxisAngle(axis,Math.PI*2*t);group.quaternion.copy(fromQ).multiply(spin);if(t>.8)group.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,.28,0)),(t-.8)/.2);flex.tick(dt,t>=1?'rest':'deflected',null,0);return;
   }
   lastDeflect=null;group.position.set(s.position.x,.009,s.position.z);group.rotation.set(0,.28,0);flex.tick(dt,'rest',null);return;
  }
  const actor=world.npcs[idx];group.visible=!actor.evacuated;
  models[idx].handPosition(hand);
  // The personal prop appears in the hand at its hip draw contact. It never
  // flies across the room from the decorative floor shoe.
  const blend=1;
  group.position.copy(hand);
  const target=performance?.source===actor.profile.id?performance.target:actor.bb.attackTarget;
  const attack=actor.action==='attack'&&target,pose=attack?(performance?.source===actor.profile.id?performance.performance:strikePerformance(1-(actor.bb.attackAt-world.time)/attackWindup('slipper',world.rhythmDefenseEnabled))):null;
  const wind=pose?pose.load*(1-pose.strike):0,desiredYaw=actor.yaw+.6-.32*wind;
  const yaw=.28+Math.atan2(Math.sin(desiredYaw-.28),Math.cos(desiredYaw-.28))*blend;
  // Carry loosely, then cock the wrist so the sole faces the threat before the swing.
  group.rotation.set((.48-1.38*wind)*blend,yaw,(.64-.83*wind)*blend,'YXZ');
  if(attack){const frame=slipperContactFrame(THREE,models[idx].human.position,target);group.quaternion.slerp(frame.rotation,pose.strike);}
  // The heel remains in the same hand during carry, wind-up and impact.
  group.position.addScaledVector(slipperGripOffset(THREE,group.quaternion,gripOffset),-blend);
  models[idx].orientSlipperGrip?.(group.quaternion,blend);
  flex.tick(dt,blend<.99?'rest':'held',s.holder,pose?.strike??0);
 }};
}
