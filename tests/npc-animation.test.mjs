import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createNpcAnimator} from '../dist/npc-animation.js';
const {clips}=JSON.parse(fs.readFileSync(new URL('../dist/assets/ual-poses.json',import.meta.url)));
const still={moving:false,speed:0,phase:.6,weight:0},walk={moving:true,speed:.4,phase:.9,weight:0},run={moving:true,speed:1.5,phase:2.1,weight:.9};
const weight=(list,name)=>list.find(v=>v[0]===name)?.[2]||0;
for(const fps of [30,60,120]){
 const a=createNpcAnimator(clips,{offset:.4}),dt=1/fps;
 let result=a.tick({action:'wait',motion:still},dt);
 assert.equal(weight(result,'Idle_Loop'),1);
 result=a.tick({action:'walk',motion:walk},dt);
 assert(weight(result,'Walk_Loop')>0&&weight(result,'Idle_Loop')>0,'idle to walk crossfade');
 for(let i=0;i<fps;i++)result=a.tick({action:'flee',motion:run},dt);
 assert(weight(result,'Sprint_Loop')>.88);
 for(let i=0;i<fps;i++)result=a.tick({action:'sit',motion:still},dt);
 assert(weight(result,'Sitting_Idle_Loop')>.99);
 result=a.tick({action:'alert',motion:still},dt);
 assert(weight(result,'Hit_Chest')>0);
 for(let i=0;i<fps*2;i++){
  result=a.tick({action:'alert',motion:still},dt);
  assert(Math.abs(result.reduce((sum,r)=>sum+r[2],0)-1)<1e-9);
  assert(result.every(r=>r[1]>=0&&r[1]<1));
 }
 assert(weight(result,'Hit_Chest')<.001,'held alert cannot loop recoil');
 result=a.tick({action:'attack',attackKind:'swat',attackTime:3,motion:still},dt);
 assert(weight(result,'Punch_Jab')>0);
}
console.log('PASS: authored animation blend, distance-driven gait, seated transition, one-shot reaction, 30/60/120 FPS');
