import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRound,updateRound} from '../dist/npc-ai.js';
import {NPC_VOICE_CLIPS,voicePool,nextNpcVoice} from '../dist/npc-voices.js';
for(const clip of Object.keys(NPC_VOICE_CLIPS))assert.ok(existsSync(new URL('../dist/assets/voices-real/'+clip+'.mp3',import.meta.url)));
const w=createRound();let p={x:-.15,z:.1,y:1.4,flying:true,flightID:1,flightAge:0};
const events=[];
for(let i=0;i<60*14;i++){
 const a=w.npcs[0];
 p.x=a.x;p.z=a.z+.25;p.flightAge=i/60;
 updateRound(w,p,1/60);
 events.push(...w.events);
}
const screams=events.filter(e=>e.type==='ScreamEvent');
const voices=events.filter(e=>e.type==='VoiceEvent');
assert.equal(screams.filter(e=>e.source==='A').length,1,'entry scream remains distinct from ongoing speech');
const a=voices.filter(e=>e.source==='A');
assert.ok(a.length>=4,'continued threat emits frequent reactions');
assert.ok(new Set(a.map(e=>e.clip)).size>=3,'varied lines');
assert.ok(a.every((e,i)=>!i||e.time-a[i-1].time>=1.65),'cooldown');
assert.ok(a.every((e,i)=>!i||e.clip!==a[i-1].clip),'no consecutive repeats');
assert.ok(events.some(e=>e.type==='HeardScreamEvent'));
assert.ok(events.filter(e=>e.type==='HeardScreamEvent').every(e=>screams.some(s=>s.id===e.parent)),'dialogue must not feed hearing');
p={...p,x:-2.1,z:-1.45,y:0,flying:false};let late=[];
for(let i=0;i<60*24;i++){updateRound(w,p,1/60);if(i>60*12)late.push(...w.events);}
assert.ok(!late.some(e=>e.type==='VoiceEvent'),'quiet after recovery');
for(const n of createRound().npcs){
 n.state='Panic';n.bb.fear=95;n.bb.seen=true;
 assert.equal(voicePool(n,{x:n.x,z:n.z,y:1.5,flying:true},1),'high');
 const first=nextNpcVoice(n,{x:n.x,z:n.z,y:1.5,flying:true},1,()=>0);
 assert.equal(first.clip,n.profile.id==='A'?'a_scream2':'b_ohshit');
 const second=nextNpcVoice(n,{x:n.x,z:n.z,y:1.5,flying:true},4,()=>0);
 assert.notEqual(second.clip,first.clip);
}
console.log('PASS: continued varied Taiwan Mandarin reactions, near-face panic, independent hearing, cooldown, recovery');
