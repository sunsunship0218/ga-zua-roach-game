import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HOT_POT,potEntry,potDirector,potPose,potIsHot,potElapsed,POT_DURATION,POT_DEATH_END,POT_MUSIC_START} from '../dist/hot-pot.js';
import {createRound,updateRound} from '../dist/npc-ai.js';
import {ENDINGS} from '../dist/ending-system.js';
import {skyAltitude} from '../dist/sky-flight.js';
import {verticalBounds} from '../dist/collision.js';
const p=(x=HOT_POT.x,z=HOT_POT.z,y=HOT_POT.liquid+.06,flying=true)=>({x,z,y,flying,flightID:1,flightAge:2});
const inside=p(),below=p(HOT_POT.x,HOT_POT.z,HOT_POT.liquid-.037);
assert.ok(potEntry(inside,below));
assert.equal(potEntry(p(HOT_POT.x+.2),p(HOT_POT.x+.17,HOT_POT.z,HOT_POT.liquid-.037)),null,'edge entry misses radius at plane');
assert.equal(potEntry(inside,p(HOT_POT.x,HOT_POT.z,HOT_POT.liquid+.04)),null,'flying above pot safe');
assert.equal(potEntry({...inside,flying:false},below),null,'ordinary walking safe');
assert.equal(potEntry(below,inside),null,'upward crossing safe');
assert.equal(potEntry(p(HOT_POT.x+.14),p(HOT_POT.x+.14,HOT_POT.z,HOT_POT.liquid-.01)),null,'rim safe');
const world=createRound();assert.ok(potIsHot(world));
world.npcs[2].bb.accidentStart=0;assert.equal(potIsHot(world),false);
updateRound(world,{...below,previous:inside},.025);assert.equal(world.endingState.potAt,null,'tipped pot is disabled');
const burn=createRound();burn.endingState.stage='burn';burn.endingState.accidentAt=0;
updateRound(burn,{...below,previous:inside},.025);assert.equal(burn.endingState.potAt,null,'fire cannot be overridden');
const w=createRound();let prev=p(HOT_POT.x,HOT_POT.z,1.3),vy=-.1,events=[];
for(let i=0;i<300&&w.endingState.potAt===null;i++){
 const b=verticalBounds(prev.x,prev.z,prev.y);
 const next=skyAltitude(prev.y,vy,-.65,.016,b.floor,b.ceiling);
 const cur={...prev,y:next.height,flying:!next.landed};vy=next.velocity;
 updateRound(w,{...cur,previous:prev},.016);events.push(...w.events);prev=cur;
}
assert.equal(w.endingState.stage,'pot');assert.equal(w.status,'playing');assert.equal(events.filter(e=>e.type==='PotSplashEvent').length,1);
const at=w.endingState.potAt;
while(w.time-at<POT_DURATION-.04){updateRound(w,prev,.02);events.push(...w.events);}
assert.equal(w.status,'playing','do not show result before soundtrack has finished');
while(w.status==='playing'){updateRound(w,prev,.025);events.push(...w.events);}
assert.equal(w.ending,'pot');assert.equal(w.status,'lost');
assert.equal(events.filter(e=>e.type==='PotMusicEvent').length,1);
assert.equal(events.filter(e=>e.type==='EndingEvent').length,1);
assert.equal(events.filter(e=>e.type==='WinEvent').length,0);
assert.equal(ENDINGS.pot.title,'今晚加菜！呷飯囉！');
assert.equal(potDirector(.5).rip,0);assert.equal(potDirector(POT_DEATH_END).rip,0);assert.equal(potDirector(POT_MUSIC_START+.3).fade,1);
const start=potPose(0,inside),dead=potPose(POT_DEATH_END,inside);
assert.ok(dead.y<start.y&&dead.roll>=3,'death animation flips and sinks');
assert.equal(potElapsed(createRound()),-1);
const audio=fs.readFileSync(new URL('../dist/assets/pot-rip.wav',import.meta.url));
const audioDuration=(audio.length-44)/(audio.readUInt32LE(24)*2);assert.ok(POT_DURATION-POT_MUSIC_START>=audioDuration);
assert.ok(fs.statSync(new URL('../dist/assets/pot-ending-photo.png',import.meta.url)).size>5000);
console.log('PASS: real descending flight, rim/hover/tipped-pot exclusions, death before RIP/music, one unlock, cue completes before image');
