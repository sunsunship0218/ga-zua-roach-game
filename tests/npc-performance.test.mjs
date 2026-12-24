import assert from 'node:assert/strict';
import {createNpcPerformance,PERFORMANCE_NAMES,samplePerformance} from '../dist/npc-performance.js';
assert(PERFORMANCE_NAMES.length>=7);
for(const fps of [30,60,120]){
 const player=createNpcPerformance(),dt=1/fps;
 for(const name of PERFORMANCE_NAMES){
  for(let i=0;i<fps*2;i++){
   const actual=player.tick(name,dt);
   assert(actual.pose.every(Number.isFinite));
   assert(actual.weight>=0&&actual.weight<=1);
  }
  assert(player.tick(name,dt).weight>.99);
  assert.equal(samplePerformance(name,1).length,15);
 }
 const before=player.tick('idle',dt).weight;
 assert(before>0&&before<1,'fade out instead of snap');
 for(let i=0;i<fps*2;i++)player.tick('idle',dt);
 assert.equal(player.tick('idle',dt).weight,0);
}
assert.notDeepEqual(samplePerformance('stir',.2),samplePerformance('prep',.2));
console.log('PASS: seven repeatable fixed pose performances, task transitions and 30/60/120 FPS');
