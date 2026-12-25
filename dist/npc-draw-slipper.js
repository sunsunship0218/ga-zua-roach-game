// Draw the personal slipper at the hip without a floor pickup, leaving feet
// planted. The same upper-arm solver works on fallback and real skinned rigs.
import {solveArmReach} from './npc-pickup-pose.js';
import {PICKUP_GRIP} from './npc-slipper.js';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function applyDrawSlipperPose(THREE,pose,joints,actor,progress){
 const u=clamp(progress),J=n=>pose[joints[n]],pel=J('pelvis'),sh=J('upperarm_r'),el=J('lowerarm_r'),ha=J('hand_r');
 // Right hip is negative local X in the authored rig. Reach to the side,
 // then move the prop out and forward into the familiar carry pose.
 const hip=pel.clone().add(new THREE.Vector3(-.35,.15,-.07));
 const carry=sh.clone().add(new THREE.Vector3(-.16,-.40,.53));
 const contact=smooth(u/PICKUP_GRIP),draw=smooth((u-PICKUP_GRIP)/(1-PICKUP_GRIP));
 const target=hip.lerp(carry,draw);
 const w=Math.max(contact,draw),pole=new THREE.Vector3(-1,-.18,-.24);
 solveArmReach(sh,el,ha,target,w,pole);
 actor.updateMatrixWorld(true);
 const wp=actor.localToWorld(ha.clone());
 const wpole=pole.applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));
 return {target:wp,weight:w,pole:wpole};
}
