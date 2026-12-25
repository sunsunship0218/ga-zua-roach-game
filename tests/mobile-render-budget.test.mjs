import assert from 'node:assert/strict';
import {createMobileRenderBudget,createIdleFrameGate} from '../dist/mobile-render-budget.js';
const b=createMobileRenderBudget();
for(let i=0;i<500;i++)b.tick(1000/60,true);
assert.equal(b.tier,0);
b.tick(180,true);for(let i=0;i<150;i++)b.tick(16.6,true);
assert.equal(b.tier,0,'one stutter does not degrade quality');
b.reset();
for(let i=0;i<150;i++)b.tick(32,true);
assert.ok(b.tier>=1,'sustained below 36 fps lowers quality');
for(let i=0;i<1200;i++)b.tick(16.6,true);
assert.equal(b.tier,0,'healthy frame timing restores quality');
b.reset();for(let i=0;i<200;i++)b.tick(50,false);assert.equal(b.tier,0,'paused timings are excluded');
b.reset();b.tick(725,true);for(let i=0;i<70;i++)b.tick(16.6,true);assert.equal(b.tier,0,'isolated startup stall does not lower quality');
for(let i=0;i<12;i++)b.tick(240,true);assert.ok(b.tier>=1,'repeated severe active stalls lower quality');
for(let i=0;i<50;i++)b.tick(240,true);assert.equal(b.tier,3,'sustained severe load reaches protective tier');
for(const hz of [30,60,90,120,144]){
 const gate=createIdleFrameGate();
 let n=0;for(let i=0;i<2*hz;i++)if(gate.tick(i*1000/hz,true))n++;
 assert.ok(n>=16&&n<=21,'idle backdrop limited to about 10 fps');
 assert.ok(gate.tick(2001,false),'resume immediate');
 assert.ok(gate.tick(2002,true),'pause first frame immediate');
}
console.log('PASS: idle render gate and sustained mobile render quality adaptation.');
