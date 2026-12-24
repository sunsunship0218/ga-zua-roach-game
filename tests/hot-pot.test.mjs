import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HOT_POT,potDescentBrake,potCrawlSupport,potEntry,potDirector,potCreditCard,potPose,potCameraPose,potCameraTransition,potSplashLens,POT_CUT_AT,potIsHot,potElapsed,POT_DURATION,POT_DEATH_END,POT_MUSIC_START} from '../dist/hot-pot.js';
import {createRound,updateRound} from '../dist/npc-ai.js';
import {ENDINGS} from '../dist/ending-system.js';
import {skyAltitude} from '../dist/sky-flight.js';
import {verticalBounds,settleSupport} from '../dist/collision.js';
const p=(x=HOT_POT.x,z=HOT_POT.z,y=HOT_POT.liquid+.06,flying=true)=>({x,z,y,flying,flightID:1,flightAge:2});
const inside=p(),below=p(HOT_POT.x,HOT_POT.z,HOT_POT.liquid-.037);
assert.ok(potEntry(inside,below));
assert.equal(potEntry(p(HOT_POT.x+HOT_POT.opening+.08),p(HOT_POT.x+HOT_POT.opening+.05,HOT_POT.z,HOT_POT.liquid-.037)),null,'edge entry misses radius at plane');
assert.equal(potEntry(inside,p(HOT_POT.x,HOT_POT.z,HOT_POT.liquid+.04)),null,'flying above pot safe');
assert.equal(potEntry({...inside,flying:false},below),null,'ordinary walking safe');
assert.equal(potEntry(below,inside),null,'upward crossing safe');
assert.equal(potEntry(p(HOT_POT.x+HOT_POT.opening),p(HOT_POT.x+HOT_POT.opening,HOT_POT.z,HOT_POT.liquid-.01)),null,'rim safe');
assert.ok(potEntry(p(HOT_POT.x+.19),p(HOT_POT.x+.19,HOT_POT.z,HOT_POT.liquid-.012)),'visible wider mouth is actually enterable');
assert.equal(potDescentBrake({x:HOT_POT.x+.08,z:HOT_POT.z,y:HOT_POT.rim+.20},{x:1,z:0},true),.32);
assert.equal(potDescentBrake({x:HOT_POT.x+.08,z:HOT_POT.z,y:HOT_POT.rim+.20},{x:-1,z:0},true),1,'not magnetic');
assert.equal(potDescentBrake({x:HOT_POT.x+.08,z:HOT_POT.z,y:HOT_POT.rim+.20},{x:1,z:0},false),1,'ordinary overflight never brakes');
assert.equal(potDescentBrake({x:HOT_POT.x+.3,z:HOT_POT.z,y:HOT_POT.rim+.20},{x:1,z:0},true),1,'outside visible opening unaffected');
assert.ok(verticalBounds(HOT_POT.x,HOT_POT.z,1.25).ceiling>2.4,'island hotpot is not blocked above');
const lip={x:HOT_POT.x+HOT_POT.opening,z:HOT_POT.z,y:.94};
assert.ok(potCrawlSupport(lip,.94)>HOT_POT.liquid,'a countertop crawl can reach the pot rim');
assert.equal(potCrawlSupport({...lip,y:0},0),0,'no lifting from floor');
assert.equal(potCrawlSupport({x:HOT_POT.x,z:HOT_POT.z,y:HOT_POT.rim},.94),.94,'real opening does not support a crawling insect');
assert.ok(potEntry({...inside,flying:false,potClimbing:true},{...below,flying:false,potClimbing:true}),'crawl over rim and fall into soup');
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
 assert.ok(shot.y>HOT_POT.rim+.16,'camera clears rim and looks down');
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
 const target=potCameraPose(aspect),start=potCameraTransition(0,from,target),end=potCameraTransition(POT_CUT_AT,from,target);
 for(const key of ['x','y','z','fov']){assert.equal(start[key],from[key]);assert.equal(end[key],target[key]);}
 assert.equal(start.turn,0);assert.equal(end.turn,1);
 assert.equal(start.pov,true);assert.equal(end.pov,false);
 assert.equal(potCameraTransition(POT_CUT_AT-.001,from,target).pov,true);
 assert.ok(potCameraTransition(.10,from,target).y<from.y);
 assert.deepEqual(potCameraPose(aspect,0),potCameraPose(aspect,1),'exterior shot stays locked');
}
assert.equal(potDirector(POT_CUT_AT-.001).wide,false);
assert.equal(potDirector(POT_CUT_AT).wide,true);
assert.equal(potSplashLens(-1).opacity,0);
assert.equal(potSplashLens(POT_CUT_AT).opacity,1,'cut hidden by the wet lens');
assert.equal(potSplashLens(.49).opacity,0,'clear lens before the struggle finishes');
assert.ok(POT_MUSIC_START-POT_DEATH_END>=.45,'hold a comedic beat after the death');
assert.ok(potPose(.17,inside).y>potPose(0,inside).y,'impact rebounds before struggle');
assert.ok(potPose(.5,inside).roll<.3,'roll waits until reveal');
assert.ok(potPose(1.75,inside).y>HOT_POT.liquid,'body stays visible before sinking');
const approach=potEntry(p(HOT_POT.x-.03),p(HOT_POT.x+.03,HOT_POT.z,HOT_POT.liquid-.03));
assert.ok(approach.dx>.99&&approach.dz===0,'entry momentum retained');
assert.equal(potPose(0,approach).x,approach.x,'no position jump at contact');

for(const fps of [30,60,120]){
 let pre={x:HOT_POT.x,z:HOT_POT.z+.36,y:.94,flying:false,potClimbing:false},v=0,hit=null;
 for(let i=0;i<2*fps&&!hit;i++){const pos={...pre,z:pre.z-.56/fps};const floor=potCrawlSupport(pos,.94);if(floor>.941)pos.potClimbing=true;const fall=settleSupport(pre.y,v,floor,1/fps);pos.y=fall.height;v=fall.velocity;hit=potEntry(pre,pos);pre=pos;}
 assert.ok(hit,"normal crawl over visible rim enters soup at "+fps+" FPS");
}
