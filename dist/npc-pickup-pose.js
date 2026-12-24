// Remap a real UAL kneeling performance onto a short gameplay pickup.
// Authored clip starts and ends standing; the contact frame is synchronized
// with the shared prop's grip event, not set from a renderer timer.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
export function pickupClipPhase(progress){
 const u=clamp(progress,0,1);
 if(u<.36)return lerp(0,.20,u/.36);
 if(u<.57)return lerp(.20,.48,(u-.36)/.21);
 if(u<.80)return lerp(.48,.78,(u-.57)/.23);
 return Math.min(.9999,lerp(.78,1,(u-.80)/.20));
}
export function pickupLean(progress){
 return smooth((progress-.27)/.27)*(1-smooth((progress-.60)/.24));
}
// Pose coordinates share the original skeleton's scale. Rotate the torso
// around the pelvis and solve a two-segment reach without stretching bones.
export function applyPickupPose(THREE,pose,joints,target,progress){
 const w=pickupLean(progress);if(w<.001)return false;
 const J=name=>pose[joints[name]],pivot=J('spine_01').clone();
 const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.94*w);
 for(const name of ['spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'])
  J(name).sub(pivot).applyQuaternion(q).add(pivot);
 solveArmReach(J('upperarm_r'),J('lowerarm_r'),J('hand_r'),target,w);
 return true;
}
// Two-bone IK on arbitrary rig-space vectors. Never stretches a segment.
export function solveArmReach(shoulder,elbow,hand,target,w,poleHint=null){
 const lenA=elbow.distanceTo(shoulder),lenB=hand.distanceTo(elbow);
 const desired=hand.clone().lerp(target,w),direction=desired.clone().sub(shoulder);
 const d=clamp(direction.length(),Math.abs(lenA-lenB)+.0001,lenA+lenB-.001);
 if(direction.lengthSq()<1e-8)return true;
 direction.normalize();
 const a=(lenA*lenA-lenB*lenB+d*d)/(2*d),h=Math.sqrt(Math.max(0,lenA*lenA-a*a));
 let pole=poleHint?poleHint.clone():elbow.clone().sub(shoulder);
 pole.addScaledVector(direction,-pole.dot(direction));
 if(pole.lengthSq()<1e-8){pole.set(1,0,0);pole.addScaledVector(direction,-pole.dot(direction));}
 if(pole.lengthSq()<1e-8)pole.set(0,0,1);
 pole.normalize();
 elbow.copy(shoulder).addScaledVector(direction,a).addScaledVector(pole,h);
 hand.copy(shoulder).addScaledVector(direction,d);
 return true;
}
