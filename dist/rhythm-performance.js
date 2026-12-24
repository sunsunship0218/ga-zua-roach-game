// Presentation driven by the existing measured chart, not a new audio clock.
import {RHYTHM_CHART} from './rhythm-chart.js';
import {DEFENSE_ENCOUNTER} from './rhythm-defense.js';
import {COMBO_BEATS} from './rhythm-combo.js';
import {solveArmReach} from './npc-pickup-pose.js';
import {slipperContactFrame} from './slipper-contact.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;
const beat=RHYTHM_CHART.beats;
export const PERFORMANCE_RECOVERY=.66;
export function strikePerformance(phase){
 const t=clamp(phase),load=smooth(t/.70),strike=clamp((t-.70)/.30)**1.6;
 return {phase:t,load,strike,crouch:smooth(t/.64)*(.38+.62*strike),recoil:0,release:0,power:1};
}
export function beatPerformance(initial,elapsed){
 const keys=[[0,initial],[beat[0],Math.max(initial,.52)],[beat[1],Math.max(initial,.60)],[beat[2],Math.max(initial,.70)],[RHYTHM_CHART.hitAt,1]];
 for(let i=1;i<keys.length;i++){
  const [a,v]=keys[i-1],[b,w]=keys[i];
  if(elapsed<=b)return strikePerformance(lerp(v,w,smooth((elapsed-a)/(b-a))));
 }
 return strikePerformance(1);
}
export function recoilPerformance(grade,elapsed){
 const t=clamp(elapsed/PERFORMANCE_RECOVERY);
 const recoil=smooth(t/.26)*(1-smooth((t-.38)/.62)),release=smooth((t-.18)/.82);
 return {...strikePerformance(1),recoil:grade==='perfect'?recoil:grade==='good'?recoil*.68:0,
  release,load:1-release,strike:grade==='miss'?1-release:1-recoil,crouch:1-release};
}
export function lowStance(targetY,p){return (1-smooth((targetY-.25)/.48))*p.crouch;}
export function applyStrikePose(THREE,pose,joints,actor,target,p){
 const J=n=>pose[joints[n]],sh=J('upperarm_r'),el=J('lowerarm_r'),ha=J('hand_r');
 const low=lowStance(target.y,p);
 const power=p.power??1,wind=p.load*(1-p.strike),drive=p.strike*power;
 // Weight transfer starts with a torso counter-rotation and ends with a
 // fast forward rotation of the shoulder. The hand follows an arc.
 const lean=new THREE.Quaternion().setFromEuler(new THREE.Euler((.30+.34*low+(p.finishingSquash?.22*low:0))*drive-.24*p.recoil-.30*wind,.34*drive-.32*wind-.18*p.recoil,0,'YXZ'));
 const pivot=J('spine_01').clone();
 for(const name of ['spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'])J(name).sub(pivot).applyQuaternion(lean).add(pivot);
 const contact=slipperContactFrame(THREE,actor.position,target);
 const wrist=actor.worldToLocal(contact.wrist);
 // Keep the elbow bent at the apex instead of extending the arm like a weapon pose.
 const loaded=sh.clone().add(new THREE.Vector3(-.22-.08*p.load-.06*p.recoil,.23+.38*p.load+.06*p.recoil,-.03-.14*p.load));
 const arc=Math.sin(Math.PI*p.strike),desired=loaded.lerp(wrist,p.strike);desired.x-=.09*arc;desired.y+=.19*arc;desired.z+=.12*arc;
 const w=1-p.release;
 const rightPole=new THREE.Vector3(-1,-.16-.35*p.strike,-.25+.60*p.strike);
 solveArmReach(sh,el,ha,desired,w,rightPole);
 const ls=J('upperarm_l'),le=J('lowerarm_l'),lh=J('hand_l');
 solveArmReach(ls,le,lh,ls.clone().add(new THREE.Vector3(.32+.10*p.recoil,-.33-.22*p.strike,.37-.13*p.strike)),w*.84,new THREE.Vector3(1,-.38,.12));
 // Keep eyes on the insect through the loaded and descending poses.
 const neck=J('neck_01'),head=J('Head'),headLength=head.distanceTo(neck),look=actor.worldToLocal(new THREE.Vector3(target.x,target.y,target.z)).sub(neck).normalize();
 const up=new THREE.Vector3(0,1,0),gaze=up.clone().addScaledVector(look,.48).normalize();head.lerp(neck.clone().addScaledVector(gaze,headLength),w*.8);
 return {target:actor.localToWorld(desired.clone()),weight:w,torso:true,contactWeight:p.strike,finishingSquash:!!p.finishingSquash,lookTarget:new THREE.Vector3(target.x,target.y,target.z),pole:rightPole.applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()))};
}

// First strike uses the initial live wind-up; later strikes recoil and
// reload within the remaining fixed beat interval, without restarting audio.
export function comboPerformance(initial,v){
 const elapsed=v.elapsed,remaining=v.remaining;
 if(v.index===0){
  const cue=COMBO_BEATS[0],first=COMBO_BEATS[1];
  const prepared=Math.max(initial,.60),apex=Math.max(prepared,.70);
  const phase=v.untilStart>0?lerp(initial,prepared,smooth(1-v.untilStart/DEFENSE_ENCOUNTER.ready)):elapsed<cue?lerp(prepared,apex,smooth(elapsed/cue)):lerp(apex,1,clamp((elapsed-cue)/(first-cue))**1.45);
  return {...strikePerformance(phase),power:.92};
 }
 const since=Math.max(0,elapsed-v.last.elapsed);
 // Use actual resolution time for a brief contact hold, then reach the
 // next absolute beat regardless of the previous input's latency.
 const span=Math.max(.001,since+remaining);
 const power=v.index===v.total-1?1.17:1.02,previousPower=v.index===1?.92:1.02;
 if(remaining<=0)return {...strikePerformance(1),power};
 if(since<.036)return {...strikePerformance(1),power:previousPower};
 const q=clamp((since-.036)/Math.max(.001,span-.036));
 const back=smooth(q/.41),forward=clamp((q-.44)/.56)**1.55;
 const recoil=back*(1-forward)*(v.last.grade==='perfect'?.65:.45);
 const strike=1-back+forward*back;
 return {...strikePerformance(1),strike,recoil,load:1,crouch:.42+.58*strike,power:lerp(previousPower,power,back)};
}
