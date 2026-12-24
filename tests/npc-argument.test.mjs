import assert from 'node:assert/strict';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
function setup(){
 const w=createRound();w.npcs[1].yaw=Math.PI;
 updateRound(w,{x:-.15,z:.4,y:.4,flying:true,flightAge:0,flightID:1},1/60);
 assert.ok(w.social.conflict);assert.equal(w.goalLatched,false);return w;
}
const hidden={x:NEST.x,z:NEST.z,y:0,flying:false,flightAge:99,flightID:1};
let w=setup(),events=[];
for(let i=0;i<1800;i++){updateRound(w,hidden,1/60);events.push(...w.events);}
const lines=events.filter(e=>e.type==='VoiceEvent'&&e.level==='argument');
assert.deepEqual(lines.map(e=>e.source),['A','B','A']);
assert.equal(events.filter(e=>e.type==='SocialCompletedEvent'&&e.mode==='argument').length,1);
w=setup();
for(let i=0;i<1200&&w.social.scene?.phase!=='talk';i++) updateRound(w,hidden,1/60);
assert.equal(w.social.scene?.mode,'argument');
const actor=w.npcs[0],threat={x:actor.x+Math.sin(actor.yaw)*.5,z:actor.z+Math.cos(actor.yaw)*.5,y:1.25,flying:true,flightAge:0,flightID:2};
updateRound(w,threat,1/60);
assert.equal(w.social.scene,null);
assert.ok(w.events.some(e=>e.type==='SocialCancelledEvent'&&e.mode==='argument'));
console.log('PASS: heard scare creates a one-shot argument, alternating real voice clips, interruptions');
