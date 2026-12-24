import assert from 'node:assert/strict';
import {createRhythmSession,judgeRhythmPress,rhythmStrikePhase,RHYTHM_DEFENSE} from '../dist/rhythm-defense.js';
import {createRound,updateRound,resolveRhythmDefense,NEST} from '../dist/npc-ai.js';
const target=1.5;
for(const [error,expected] of [[0,'perfect'],[.055,'perfect'],[-.055,'perfect'],[.07,'good'],[-.12,'good'],[.12,'good'],[.12001,'miss'],[-.13,'miss']])assert.equal(judgeRhythmPress(error),expected);
for(const dt of [1/30,1/60,1/144,.17]){
 const q=createRhythmSession(20);q.press(21.5-.02);
 let result=null,t=20;
 for(let i=0;i<1000&&result===null;i++){t+=dt;result=q.advance(t);}
 assert.equal(result,'perfect','judgment is a timestamp, not frame count');assert.equal(q.advance(t+1),null);
}
let q=createRhythmSession(0);
assert.equal(q.press(.85),false,'ignore the count-in');assert.equal(q.press(1.25),true,'early in the judgment guard uses the note');
assert.equal(q.press(target),false,'spam cannot upgrade grade');assert.equal(q.advance(1.4),null);assert.equal(q.advance(target),'miss');
q=createRhythmSession(0);assert.equal(q.advance(1.61),null);assert.equal(q.press(1.62),true);assert.equal(q.advance(1.62),'good');
q=createRhythmSession(0);assert.equal(q.advance(1.621),'miss');
assert.ok(rhythmStrikePhase(.68,0)===.68&&rhythmStrikePhase(.68,1)===.94);
function setup(){const w=createRound({rhythmDefense:true});w.npcs[0].x=-2;w.npcs[0].z=.8;return w;}
function player(){return {x:1.1,z:.4,y:.03,flying:false,flightAge:99,flightID:0};}
function approach(w,p){let events=[];for(let i=0;i<720&&!w.rhythmDefense&&w.status==='playing';i++){updateRound(w,p,1/60);events.push(...w.events);}return events;}
for(const grade of ['perfect','good','miss']){
 const w=setup(),p=player(),ev=approach(w,p);
 assert.equal(w.status,'playing');assert.equal(w.slipper.holder,'B');assert.ok(w.rhythmDefense);
 assert.equal(ev.filter(e=>e.type==='RhythmDefenseStartedEvent').length,1);assert.equal(ev.filter(e=>e.type==='HitEvent').length,0);
 const id=w.rhythmDefense.id,time=w.time;for(let i=0;i<90;i++)updateRound(w,p,1/60);
 assert.equal(w.time,time,'world and other NPCs stop during an exclusive defense');assert.equal(w.status,'playing');
 assert.equal(resolveRhythmDefense(w,id+1,grade),false);
 assert.equal(resolveRhythmDefense(w,id,grade),true);assert.equal(resolveRhythmDefense(w,id,grade),false,'attack resolves once');
 assert.equal(w.rhythmDefense,null);assert.equal(w.events.filter(e=>e.type==='AttackResolvedEvent').length,1);
 if(grade==='miss'){assert.equal(w.status,'lost');assert.equal(w.events.filter(e=>e.type==='HitEvent').length,1);}
 else{assert.equal(w.status,'playing');assert.equal(w.slipper.holder,null);assert.ok(w.slipper.deflected);assert.equal(w.events.filter(e=>e.type==='SlipperParriedEvent').length,1);assert.ok(w.npcs[1].bb.parryUntil>w.time);updateRound(w,p,.025);assert.equal(w.npcs[1].state,'Deflected');}
}
let w=setup(),p=player();
for(let i=0;i<720;i++){updateRound(w,p,1/60);if(w.events.some(e=>e.type==='AttackEvent'&&e.kind==='slipper')){p.x=NEST.x;p.z=NEST.z;p.y=0;break;}}
for(let i=0;i<60;i++)updateRound(w,p,1/60);
assert.equal(w.rhythmDefense,null,'successful normal dodge does not trigger the minigame');assert.equal(w.status,'playing');
// An initially nearby player gets a 5-second grace period, then a
// readable wind-up before any attack or rhythm interception.
w=setup();p=player();const warnings=[];
for(let i=0;i<300;i++){updateRound(w,p,1/60);warnings.push(...w.events);}
assert.equal(w.status,'playing');assert.equal(w.rhythmDefense,null);
assert.equal(warnings.filter(e=>e.type==='AttackEvent').length,0);
let attackStarted=null;
for(let i=0;i<420&&!w.rhythmDefense&&w.status==='playing';i++){
 updateRound(w,p,1/60);
 if(w.events.some(e=>e.type==='AttackEvent'&&e.kind==='slipper'))attackStarted=w.time;
}
assert.ok(w.rhythmDefense&&attackStarted!==null);
assert.ok(w.rhythmDefense.startedAt-attackStarted>=.65);
console.log('PASS: one input, seconds-based perfect/good/miss, no repeat upgrade, late grace, genuine slipper threat, frozen world, disarm, stagger, one-shot outcome and ordinary dodge.');
import {RHYTHM_CHART} from '../dist/rhythm-chart.js';
assert.equal(RHYTHM_CHART.hitAt,RHYTHM_CHART.beats.at(-1));
if(RHYTHM_CHART.musicAvailable){const {statSync}=await import('node:fs');assert.ok(statSync(new URL('../dist/assets/parry-pulse.mp3',import.meta.url)).size>10000);}
assert.ok(RHYTHM_CHART.beats.every((b,i)=>i===0||b>RHYTHM_CHART.beats[i-1]));
assert.ok(RHYTHM_CHART.playDuration>RHYTHM_CHART.hitAt+RHYTHM_DEFENSE.good);
const chartSession=createRhythmSession(10,{...RHYTHM_DEFENSE,lead:RHYTHM_CHART.hitAt});
assert.equal(chartSession.press(10+RHYTHM_CHART.hitAt-.009),true);
assert.equal(chartSession.advance(12),'perfect');

const direct=createRound({rhythmDefense:true});direct.npcs[0].x=-2;direct.npcs[0].z=.8;
const near={x:1,z:-.58,y:.03,flying:false,flightAge:99,flightID:0};let all=[];
for(let i=0;i<900&&!direct.rhythmDefense&&direct.status==='playing';i++){updateRound(direct,near,1/60);all.push(...direct.events);}
assert.ok(all.some(e=>e.type==='SlipperPickedUpEvent'),'nearby roach makes brave NPC fetch slipper first');
assert.ok(direct.rhythmDefense,'direct approach reaches signature parry event');
assert.equal(all.filter(e=>e.type==='HitEvent').length,0);
