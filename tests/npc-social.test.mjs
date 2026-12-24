import assert from 'node:assert/strict';
import {createRound,updateRound,NEST} from '../dist/npc-ai.js';
const hidden={x:NEST.x,z:NEST.z,y:.005,flying:false,flightAge:99,flightID:0};
const w=createRound({seed:19}),events=[],roles=new Set(),turns=new Set();
for(let i=0;i<140*30;i++){
 updateRound(w,hidden,1/30);events.push(...w.events);
 const s=w.social.scene;
 if(s?.phase==='talk'){
  roles.add(s.roles[0]);roles.add(s.roles[1]);
  for(const n of w.npcs.slice(0,2))if(n.routine.performance==='talk')turns.add(n.profile.id);
 }
}
assert(w.social.completed>=1,'NPCs should have at least one spontaneous conversation');
assert.equal(roles.size,2);assert.equal(turns.size,2,'both roles speak');
assert(events.some(e=>e.type==='SocialInvitationEvent'));
assert(events.some(e=>e.type==='SocialStartedEvent'));
assert(events.some(e=>e.type==='SocialCompletedEvent'));
const interrupted=createRound({seed:19});
let scene;
for(let i=0;i<100*30;i++){
 updateRound(interrupted,hidden,1/30);
 if(interrupted.social.scene?.phase==='talk'){scene=interrupted.social.scene;break;}
}
assert(scene);
const a=interrupted.npcs[0];a.bb.fear=100;
updateRound(interrupted,hidden,1/30);
assert.equal(interrupted.social.scene,null);assert.equal(interrupted.social.cancelled,1);
assert(interrupted.events.some(e=>e.type==='SocialCancelledEvent'&&e.reason==='interrupted'));
assert.notEqual(interrupted.npcs[1].routine.performance,'talk');
console.log('PASS: spontaneous invitation, rendezvous, alternating talk/listen, natural completion and interrupt',w.social.completed);
