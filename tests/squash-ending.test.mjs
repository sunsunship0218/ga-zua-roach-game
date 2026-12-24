import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSquashShot,squashPose,squashDirector,squashCameraPose,squashAttackPose,SQUASH_CUT,SQUASH_DURATION} from '../dist/squash-ending.js';
import {createRound,updateRound,resolveRhythmDefense} from '../dist/npc-ai.js';
import {ENDINGS} from '../dist/ending-system.js';
import {strikePerformance} from '../dist/rhythm-performance.js';
for(const target of [{x:1.1,z:.4,y:.03},{x:1.1,z:.4,y:1.3},{x:.8,z:-2.65,y:.76}]){
 const shot=createSquashShot(target,{x:1,z:-.4});
 const before=squashPose(0,shot),flat=squashPose(.70,shot),land=squashPose(1.15,shot);
 assert.equal(before.scaleY,1);assert.ok(flat.scaleY<.1);assert.ok(land.y>=shot.floor&&land.y<shot.floor+.01);
 for(const a of [16/9,9/16]){
  const c=squashCameraPose(SQUASH_CUT,shot,a),d=squashCameraPose(3.4,shot,a);
  assert.ok(d.y>c.y);assert.ok(d.y<2.7);assert.ok(d.fov>0);
 }
}
assert.equal(squashDirector(SQUASH_CUT-.001).wide,false);assert.equal(squashDirector(SQUASH_CUT+.001).wide,true);
assert.equal(squashDirector(1).fade,0);assert.ok(squashDirector(4.2).fade>.3);assert.equal(squashDirector(SQUASH_DURATION).fade,1);
assert.equal(squashDirector(SQUASH_DURATION).complete,true);assert.ok(squashAttackPose(strikePerformance(1),.2).strike<1);assert.equal(squashAttackPose(strikePerformance(1),.60).strike,1);assert.ok(squashAttackPose(strikePerformance(1),1.4).strike<.2);
const w=createRound({rhythmDefense:true});w.npcs[0].x=-2;w.npcs[0].z=.8;const p={x:1.1,z:.4,y:.03,flying:false,flightAge:99,flightID:0};
for(let i=0;i<720&&!w.rhythmDefense&&w.status==='playing';i++)updateRound(w,p,1/60);
assert.ok(w.rhythmDefense);const id=w.rhythmDefense.id;
assert.ok(resolveRhythmDefense(w,id,'miss'));assert.equal(w.status,'lost');assert.equal(w.ending,'squash');assert.equal(w.endingState.ending,ENDINGS.squash);
assert.equal(w.events.filter(e=>e.type==='SquashStartedEvent').length,1);assert.equal(resolveRhythmDefense(w,id,'miss'),false);
const time=w.time;for(let i=0;i<240;i++)updateRound(w,p,1/60);assert.equal(w.time,time,'world stays frozen during cinema');
console.log('PASS: unique squash outcome, real frozen encounter, flattened pose, reveal/lift/fade and portrait/landscape cameras.');

assert.ok(fs.statSync(new URL(ENDINGS.squash.image.replace('./','../dist/'),import.meta.url)).size>5000,'real gameplay fallback card is included');
