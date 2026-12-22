import {DESK} from '../dist/bedroom.js';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRound,updateRound} from '../dist/npc-ai.js';
import {NPC_VOICE_CLIPS,voicePool,nextNpcVoice} from '../dist/npc-voices.js';
for(const [clip,label] of Object.entries(NPC_VOICE_CLIPS)){assert.ok(existsSync(new URL('../dist/assets/voices-real/'+clip+'.mp3',import.meta.url)));assert.ok(!/[a-z]/i.test(label),'no English speaking assets');}
const chain=createRound(),chainEvents=[];
let chainPlayer={x:-.15,z:.1,y:1.4,flying:true,flightID:1,flightAge:0};
for(let i=0;i<90&&chain.status==='playing';i++){
 chainPlayer={...chainPlayer,x:chain.npcs[0].x,z:chain.npcs[0].z+.25,flightAge:i/60};
 updateRound(chain,chainPlayer,1/60);chainEvents.push(...chain.events);
}
const chainScreams=chainEvents.filter(e=>e.type==='ScreamEvent');
assert.ok(chainScreams.some(e=>e.source==='B'&&e.clip==='b_entry_zh'));
assert.ok(chainEvents.some(e=>e.type==='HeardScreamEvent'));
assert.ok(chainEvents.filter(e=>e.type==='HeardScreamEvent').every(e=>chainScreams.some(s=>s.id===e.parent)));
const w=createRound();w.npcs[1].x=7;w.npcs[1].z=1.9;w.npcs[1].bb.waitUntil=40;
let p={x:-.15,z:.1,y:1.4,flying:true,flightID:1,flightAge:0};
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
assert.ok(a.every((e,i)=>!i||e.time-a[i-1].time>=1.04),'cooldown');
assert.ok(a.every((e,i)=>!i||e.clip!==a[i-1].clip),'no consecutive repeats');

p={...p,x:DESK.x,z:DESK.z,y:0,flying:false};let late=[];
for(let i=0;i<60*24;i++){updateRound(w,p,1/60);if(i>60*12)late.push(...w.events);}
assert.ok(!late.some(e=>e.type==='VoiceEvent'),'quiet after recovery');
for(const n of createRound().npcs){
 n.state='Panic';n.action='flee';n.bb.fear=95;n.bb.seen=true;
 let face={x:n.x,z:n.z,y:1.5,flying:true};
 assert.equal(voicePool(n,face,1),'face');
 const first=nextNpcVoice(n,face,1,()=>0);
 assert.equal(first.clip,n.profile.id==='A'?'a_scream2':'b_scream2');
 const second=nextNpcVoice(n,face,5,()=>0);
 assert.notEqual(second.clip,first.clip);assert.equal(second.clip,n.profile.id==='A'?'a_run':'b_run','after startle, speak Mandarin');
 n.action='panicWait';
 assert.equal(voicePool(n,{x:n.x+2,z:n.z,y:1.5,flying:true},8),'pant');
 n.state='React to Cockroach';n.action='attack';
 assert.equal(voicePool(n,face,8),'attack');
 n.state='Daily Routine';n.action='wait';assert.equal(voicePool(n,face,9),null);
}
console.log('PASS: action-matched Taiwan Mandarin and real reactions, face panic, Mandarin dialogue, cooldown, recovery');
