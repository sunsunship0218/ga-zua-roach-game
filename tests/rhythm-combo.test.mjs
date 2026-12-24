import assert from 'node:assert/strict';
import {createRhythmCombo,COMBO_HITS,COMBO_BEATS,COMBO_JUDGMENT,NOTE_TRAVEL} from '../dist/rhythm-combo.js';
import {comboPerformance} from '../dist/rhythm-performance.js';
import {RHYTHM_CHART} from '../dist/rhythm-chart.js';
assert.equal(COMBO_HITS.length,3);
import {DEFENSE_ENCOUNTER} from '../dist/rhythm-defense.js';
assert.deepEqual(COMBO_BEATS,RHYTHM_CHART.beats.map(b=>b/DEFENSE_ENCOUNTER.playbackRate));
assert.deepEqual(COMBO_HITS,COMBO_BEATS.slice(1));
assert.ok(DEFENSE_ENCOUNTER.ready+COMBO_HITS[0]>2.1);
assert.ok(COMBO_HITS[1]-COMBO_HITS[0]>.74);
assert.ok(NOTE_TRAVEL>=1);
let readiness=createRhythmCombo(DEFENSE_ENCOUNTER.ready);
assert.ok(readiness.view(0).untilStart>1);assert.equal(readiness.view(0).showNote,false);assert.equal(readiness.press(0),false);assert.equal(readiness.advance(1),null);
assert.ok(readiness.view(DEFENSE_ENCOUNTER.ready+COMBO_HITS[0]-.8).showNote);
for(const dt of [1/30,1/60,1/144,.18]){
 const q=createRhythmCombo(10);let results=[];
 for(let i=0;i<3;i++){
  const t=10+COMBO_HITS[i];assert.equal(q.press(t-.015),true);assert.equal(q.press(t),false);
  let event=null;for(let f=t-.016;!event;f+=dt)event=q.advance(f);
  assert.equal(event.index,i);assert.equal(event.final,i===2);results.push(event.grade);
 }
 assert.equal(q.advance(20),null);assert.deepEqual(results,['perfect','perfect','perfect']);
}
let q=createRhythmCombo(0);
assert.equal(q.press(.1),false);
assert.equal(q.press(COMBO_HITS[0]+.14),true);
let ev=q.advance(COMBO_HITS[0]+.15);assert.equal(ev.grade,'good');assert.equal(ev.final,false);
assert.equal(q.press(COMBO_HITS[1]),true);assert.equal(q.advance(COMBO_HITS[1]).final,false);
assert.equal(q.press(COMBO_HITS[2]),true);assert.equal(q.advance(COMBO_HITS[2]).result,'good');
for(let missed=0;missed<3;missed++){
 q=createRhythmCombo(0);
 for(let i=0;i<missed;i++){q.press(COMBO_HITS[i]);assert.equal(q.advance(COMBO_HITS[i]).final,false);}
 assert.equal(q.advance(COMBO_HITS[missed]+COMBO_JUDGMENT.good+.001).result,'miss');
 assert.equal(q.advance(20),null);
}
q=createRhythmCombo(0);assert.equal(q.view(0).notes.length,2);
for(let i=0;i<3;i++){
 const t=COMBO_HITS[i],v=q.view(t);
 assert.equal(comboPerformance(.43,v).strike,1);
 q.press(t);ev=q.advance(t);
 if(i<2){assert.equal(comboPerformance(.43,q.view(t)).strike,1);assert.ok(comboPerformance(.43,q.view(t+.35)).strike<.3);}
}
console.log('PASS: three independent timing windows, exact beat contacts, no spam upgrades, partial failure, aggregate grade and rebound between hits.');

assert.ok(comboPerformance(.93,createRhythmCombo(0).view(.2)).phase>=.93,'late intercept must never rewind');

import {createRound,updateRound,resolveRhythmDefense} from '../dist/npc-ai.js';
const w=createRound({rhythmDefense:true});w.npcs[0].x=-2;w.npcs[0].z=.8;
const player={x:1.1,z:.4,y:.03,flying:false,flightAge:99,flightID:0};
for(let i=0;i<720&&!w.rhythmDefense&&w.status==='playing';i++)updateRound(w,player,1/60);
assert.ok(w.rhythmDefense);const id=w.rhythmDefense.id,at=w.time;const c=createRhythmCombo(0);
for(let i=0;i<3;i++){
 c.press(COMBO_HITS[i]);const event=c.advance(COMBO_HITS[i]);
 if(!event.final){for(let j=0;j<20;j++)updateRound(w,player,1/60);assert.equal(w.time,at);assert.equal(w.slipper.holder,'B');assert.equal(w.rhythmDefense.id,id);}
 else{assert.equal(resolveRhythmDefense(w,id,event.result),true);assert.equal(w.slipper.holder,null);assert.equal(w.events.filter(e=>e.type==='SlipperParriedEvent').length,1);}
}
console.log('PASS: intermediate contacts retain ownership and freeze simulation; final contact disarms exactly once.');

import * as THREE from '../dist/vendor/three.module.min.js';
import {slipperContactFrame} from '../dist/slipper-contact.js';
for(const y of [.03,.5,1.2,1.8]){
 const actor={x:0,z:-.3},target={x:.2,y,z:.15},f=slipperContactFrame(THREE,actor,target);
 const normal=new THREE.Vector3(0,1,0).applyQuaternion(f.rotation);
 assert.ok(f.wrist.clone().sub(f.grip).distanceTo(f.sole)<1e-8);
 if(y<.35)assert.ok(normal.y>.999,'floor strike must use flat sole');
 else assert.ok(normal.dot(new THREE.Vector3(actor.x-target.x,0,actor.z-target.z).normalize())>0,'air strike presents sole to target');
}
console.log('PASS: actual sole contact normal and hand-strap alignment.');
