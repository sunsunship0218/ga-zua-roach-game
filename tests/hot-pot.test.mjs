import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HOT_POT,potEntry,potDirector,potCreditCard,potPose,potCameraPose,potCameraTransition,POT_REVEAL_END,potIsHot,potElapsed,POT_DURATION,POT_DEATH_END,POT_MUSIC_START} from '../dist/hot-pot.js';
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
assert.equal(potDirector(.5).credits,0);assert.equal(potDirector(POT_DEATH_END).credits,0);assert.equal(potDirector(POT_MUSIC_START).fade,1);
const start=potPose(0,inside),dead=potPose(POT_DEATH_END,inside);
assert.ok(dead.y<start.y&&dead.roll>=3,'death animation flips and sinks');
assert.equal(potElapsed(createRound()),-1);
const audio=fs.readFileSync(new URL('../dist/assets/pot-director.wav',import.meta.url));
let off=12,dataBytes=0;while(off+8<=audio.length){const n=audio.readUInt32LE(off+4);if(audio.toString('ascii',off,off+4)==='data'){dataBytes=n;break;}off+=8+n+(n&1);} const audioDuration=dataBytes/audio.readUInt32LE(28);assert.ok(audioDuration>=6.4);assert.ok(POT_DURATION-POT_MUSIC_START>=audioDuration);
assert.ok(fs.statSync(new URL('../dist/assets/pot-ending-photo.png',import.meta.url)).size>5000);
console.log('PASS: real descending flight, rim/hover/tipped-pot exclusions, death before RIP/music, one unlock, cue completes before image');

for(const aspect of [16/9,9/16])for(const push of [0,.5,1]){
 const shot=potCameraPose(aspect,push);
 assert.ok(shot.x<HOT_POT.x-.20,'camera is opposite lid');
 assert.ok(shot.y>HOT_POT.rim+.33,'camera clears rim and looks down');
 assert.equal(shot.focus.x,HOT_POT.x);
}
assert.ok(potPose(1.75,inside).y>HOT_POT.liquid,'fully turned roach remains above liquid before sink');
assert.ok(potPose(1.75,inside).roll>2.9);

assert.equal(potDirector(POT_MUSIC_START-.001).fade,0,'no early fade while the roach dies');assert.equal(potDirector(POT_MUSIC_START).credits,1,'hard cut begins with original music');assert.equal(potDirector(POT_DURATION).credits,0);

assert.equal(potCreditCard(POT_MUSIC_START-.01),null);
assert.equal(potCreditCard(POT_MUSIC_START).name,'ROBERT B. WEIDE');
assert.equal(potCreditCard(POT_MUSIC_START+2.44).name,'ROBERT B. WEIDE');
assert.equal(potCreditCard(POT_MUSIC_START+2.45).name,'LARRY DAVID');
assert.equal(potCreditCard(POT_MUSIC_START+4.26).name,'JEFF GARLIN');
assert.equal(potCreditCard(POT_DURATION),null);

const from={x:HOT_POT.x+.03,y:HOT_POT.liquid+.055,z:HOT_POT.z+.055,fov:70};
for(const aspect of [16/9,9/16]){
 const target=potCameraPose(aspect,0),start=potCameraTransition(0,from,target),end=potCameraTransition(POT_REVEAL_END,from,target);
 for(const key of ['x','y','z','fov']){assert.equal(start[key],from[key]);assert.equal(end[key],target[key]);}
 assert.equal(start.turn,0);assert.equal(end.turn,1);
 const rise=potCameraTransition(.36,from,target);assert.ok(rise.y>HOT_POT.rim+.10);
 let last=start;
 for(let t=.01;t<=POT_REVEAL_END;t+=.01){const q=potCameraTransition(t,from,target);assert.ok(Math.hypot(q.x-last.x,q.y-last.y,q.z-last.z)<.035);assert.ok(q.turn>=last.turn);last=q;}
}
assert.ok(potPose(.17,inside).y>potPose(0,inside).y,'impact rebounds before struggle');
assert.ok(potPose(.5,inside).roll<.3,'roll waits until reveal');
assert.ok(potPose(1.82,inside).y>HOT_POT.liquid,'body stays visible before sinking');
