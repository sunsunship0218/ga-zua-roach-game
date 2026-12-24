// Contact definitions are measured against the actual authored furniture.
// Animation is presentation only. AI, collision and navigation remain unchanged.
import {CHAIR,DESK,COOK_STATION} from './bedroom.js';
import {COOK_PAN} from './hot-pot.js';
import {solveArmReach} from './npc-pickup-pose.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const TORSO=['spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'];
export function seatedOffset(clips,yaw){
 const w=clips.reduce((s,[name,,v])=>s+(name==='Sitting_Idle_Loop'?v:0),0);
 // Authored animation places the hips 33 cm behind the seat at this scale.
 return {x:Math.sin(yaw)*.33*w,z:Math.cos(yaw)*.33*w,weight:w};
}
export function activityTarget(id,time){
 const q=Math.sin(time*4.0),r=Math.cos(time*4.0);
 if(id==='inspect-desk')return {target:{x:-.05+.04*q,y:DESK.top+.045,z:DESK.z+DESK.depth/2-.025},lean:.80};
 if(id==='tidy-dresser')return {target:{x:-2.92,y:.98,z:1.15+.13*q},lean:.30};
 if(id==='check-wardrobe')return {target:{x:2.84,y:1.04,z:-.379},lean:.08};
 if(id==='cook-stir'||id==='cook-check'||id==='cook-prep'){
  // A short utensil reaches the liquid; the hand stays above the hot rim.
  const x=COOK_PAN.x+.045*q,z=COOK_PAN.z+.045*r;
  return {target:{x,y:COOK_PAN.rim+.14,z},lean:.42,utensil:{x,y:COOK_PAN.liquid+.012,z}};
 }
 return null;
}
export function applyActivityPose(THREE,pose,joints,actor,contact,weight){
 if(!contact||weight<=.0001)return null;
 const w=clamp(weight),J=n=>pose[joints[n]],pivot=J('spine_01').clone();
 const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),contact.lean*w);
 for(const name of TORSO)J(name).sub(pivot).applyQuaternion(q).add(pivot);
 const target=new THREE.Vector3(contact.target.x,contact.target.y,contact.target.z);
 const local=actor.worldToLocal(target.clone());
 solveArmReach(J('upperarm_r'),J('lowerarm_r'),J('hand_r'),local,w);
 return {target,weight:w};
}
