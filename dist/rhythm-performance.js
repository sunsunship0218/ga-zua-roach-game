// Presentation driven by the existing measured chart, not a new audio clock.
import {RHYTHM_CHART} from './rhythm-chart.js';
import {solveArmReach} from './npc-pickup-pose.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;
const beat=RHYTHM_CHART.beats;
export const PERFORMANCE_RECOVERY=.66;
export function strikePerformance(phase){
 const t=clamp(phase),load=smooth(t/.70),strike=smooth((t-.70)/.30);
 return {phase:t,load,strike,crouch:smooth(t/.64),recoil:0,release:0};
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
 const lean=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.40*low*p.strike-.20*p.recoil-.12*p.load*(1-p.strike));
 const pivot=J('spine_01').clone();
 for(const name of ['spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'])J(name).sub(pivot).applyQuaternion(lean).add(pivot);
 const toward=new THREE.Vector3(target.x-actor.position.x,0,target.z-actor.position.z).normalize();
 const hit=new THREE.Vector3(target.x,target.y+.165,target.z).addScaledVector(toward,-.045);
 const wrist=actor.worldToLocal(hit);
 const loaded=sh.clone().add(new THREE.Vector3(-.20-.26*p.load-.20*p.recoil,.22+.38*p.load+.25*p.recoil,-.16-.24*p.load));
 const desired=loaded.lerp(wrist,p.strike),w=1-p.release;
 solveArmReach(sh,el,ha,desired,w);
 const ls=J('upperarm_l'),le=J('lowerarm_l'),lh=J('hand_l');
 solveArmReach(ls,le,lh,ls.clone().add(new THREE.Vector3(.45+.2*p.recoil,-.45+.38*p.recoil,.28)),w*.72);
 return {target:actor.localToWorld(desired.clone()),weight:w,torso:true};
}
