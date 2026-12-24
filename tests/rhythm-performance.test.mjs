import assert from 'node:assert/strict';
import {beatPerformance,strikePerformance,recoilPerformance,lowStance,PERFORMANCE_RECOVERY} from '../dist/rhythm-performance.js';
import {RHYTHM_CHART} from '../dist/rhythm-chart.js';
const initial=.43,b=RHYTHM_CHART.beats;
assert.deepEqual(beatPerformance(initial,0),strikePerformance(initial));
assert.equal(beatPerformance(initial,b[0]).phase,.52);
assert.equal(beatPerformance(initial,b[1]).phase,.6);
assert.equal(beatPerformance(initial,b[2]).strike,0);
assert.equal(beatPerformance(initial,b[3]).strike,1);
for(const fps of [30,60,144]){
 let prev=initial;for(let t=0;t<b[3]+.3;t+=1/fps){const p=beatPerformance(initial,t);assert.ok(p.phase>=prev-1e-8);assert.ok(p.strike>=0&&p.strike<=1);prev=p.phase;}
 assert.equal(beatPerformance(initial,b[3]+.12).strike,1);
}
for(const grade of ['perfect','good','miss']){
 const first=recoilPerformance(grade,0);assert.equal(first.strike,1);assert.equal(first.release,0);
 const end=recoilPerformance(grade,PERFORMANCE_RECOVERY);assert.equal(end.release,1);assert.equal(end.crouch,0);
}
assert.ok(recoilPerformance('perfect',.2).recoil>recoilPerformance('good',.2).recoil);
assert.equal(lowStance(1.2,strikePerformance(1)),0);assert.equal(lowStance(.03,strikePerformance(1)),1);
console.log('PASS: measured beat keyframes, continuous impact, bounded recovery, distinct grades and low/high stance.');

import fs from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import {applyStrikePose} from '../dist/rhythm-performance.js';
const data=JSON.parse(fs.readFileSync(new URL('../dist/assets/ual-poses.json',import.meta.url)));
const joints=Object.fromEntries(data.joints.map((j,i)=>[j,i]));
const actor=new THREE.Group();actor.scale.setScalar(.53);actor.rotation.y=.65;actor.updateMatrixWorld(true);
for(const y of [.03,.25,.85,1.65]){
 const clip=data.clips[y<.3?'Fixing_Kneeling':'Idle_Loop'];
 for(const p of [strikePerformance(.43),strikePerformance(.70),strikePerformance(1),recoilPerformance('perfect',.20),recoilPerformance('good',.40)]){
  const pose=clip.frames[Math.round((clip.frames.length-1)*.20)].map(v=>new THREE.Vector3(...v).multiplyScalar(1.9));
  const lengths=()=>['l','r'].flatMap(s=>[pose[joints['upperarm_'+s]].distanceTo(pose[joints['lowerarm_'+s]]),pose[joints['lowerarm_'+s]].distanceTo(pose[joints['hand_'+s]])]);
  const before=lengths(),overlay=applyStrikePose(THREE,pose,joints,actor,{x:.28,y,z:.31},p);
  assert.ok(overlay.target.toArray().every(Number.isFinite));
  lengths().forEach((l,i)=>assert.ok(Math.abs(l-before[i])<1e-6,'arm segment must not stretch'));
 }
}
console.log('PASS: actual authored pose, low/high targets, finite IK, fixed segment lengths.');

 // Anticipation needs a bent outside elbow and a wrist above the shoulder.
 for(const y of [.03,.80,1.65])for(const phase of [.50,.70]){
  const base=data.clips.Idle_Loop.frames[1].map(v=>new THREE.Vector3(...v).multiplyScalar(1.9));
  const p=applyStrikePose(THREE,base,joints,actor,{x:.28,y,z:.31},strikePerformance(phase));
  const sh=base[joints.upperarm_r],el=base[joints.lowerarm_r],wr=base[joints.hand_r];
  const bend=el.clone().sub(sh).angleTo(wr.clone().sub(el));
  assert.ok(bend>Math.PI/3&&bend<Math.PI*.80,'loaded elbow bends naturally');
  assert.ok(wr.y>sh.y,'wrist lifted over shoulder');
  assert.ok(el.x<sh.x,'right elbow opens away from torso');
  assert.ok(p.lookTarget.distanceTo(new THREE.Vector3(.28,y,.31))<1e-8);
 }
 console.log('PASS: raised wrist, bent outside elbow and target-tracked gaze.');
