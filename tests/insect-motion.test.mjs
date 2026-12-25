import assert from 'node:assert/strict';
import {createGroundMotor,createGroundSense,antennaProbe,createInsectLaunch,LAUNCH_PREP,crawlSurface,crawlSoundProfile} from '../dist/insect-motion.js';
import {moveHorizontal,ROOM_MIN_X,ROOM_LIMIT_X,ROOM_LIMIT_Z} from '../dist/collision.js';
const motor=createGroundMotor(),dt=1/60;
let vx=0,vz=0,peak=0;
for(let i=0;i<60;i++){const v=motor.tick(dt,{vx,vz,move:{x:0,y:1},yaw:0});vx=v.x;vz=v.z;peak=Math.max(peak,-vz);}
assert(peak>.73&&peak<.95,'initial short dart');
assert(Math.abs(vz+.68)<.01,'settles into original normal crawl speed');
for(let i=0;i<4;i++){const v=motor.tick(dt,{vx,vz,move:{x:0,y:0},yaw:0});vx=v.x;vz=v.z;}
assert.equal(Math.hypot(vx,vz),0,'fast stop without drifting');
motor.reset();vx=vz=0;for(let i=0;i<60;i++){const v=motor.tick(dt,{vx,vz,move:{x:1,y:1},yaw:0,sprint:true});vx=v.x;vz=v.z;assert(Math.hypot(vx,vz)<=1.29);}
assert(Math.abs(Math.hypot(vx,vz)-1.10)<.01);
const analog=motor.tick(.15,{vx:0,vz:0,move:{x:0,y:.25},yaw:0});assert(Math.hypot(analog.x,analog.z)<.31);
const empty=antennaProbe({x:0,y:0,z:1,yaw:0,side:1});assert.equal(empty.contact,0);
const nearWall={x:ROOM_LIMIT_X-.008,y:0,z:1.65,yaw:0};
const left=antennaProbe({...nearWall,side:-1}),right=antennaProbe({...nearWall,side:1});
assert(right.contact>left.contact,'right feeler responds independently to right wall');
const legBase={x:.106-.085,y:0,z:-2.995+.05,yaw:0}; // scan-derived desk leg
const leg=antennaProbe({...legBase,side:1});
assert(leg.contact>0,'thin actual desk leg is probeable');
const sense=createGroundSense();
let s=sense.tick(dt*4,nearWall);assert(s.right>s.left);
s=sense.tick(.2,{x:0,y:0,z:1,yaw:0,flying:true});assert(s.right<.06);
sense.reset();let events=0;
for(let i=0;i<60;i++){s=sense.tick(dt,{x:0,y:0,z:1,yaw:0,speed:.68,distance:.68*dt});if(s.step)events++;assert(Math.abs(s.headBob)<=.00046);}
assert(events>5&&events<=18);
s=sense.tick(dt,{x:0,y:0,z:1,yaw:0,speed:.8,distance:0});assert.equal(s.step,null,'blocked no self step audio');
sense.reset();
const la=createInsectLaunch();assert.equal(la.request(.01),false);assert.equal(la.request(.30),true);assert.equal(la.request(.30),false);
let r=la.tick(LAUNCH_PREP*.5);assert(r.prep>.45&&!r.launch);r=la.tick(LAUNCH_PREP*.5);assert(r.launch&&!la.preparing);assert(!la.tick(dt).launch);
la.request(.1);la.reset();assert(!la.tick(.2).launch,'pause/reset cancels queued takeoff');
assert.equal(crawlSurface(0,0,0),'rug');assert.equal(crawlSurface(6,0,1),'tile');assert.equal(crawlSurface(2,0,2),'wood');assert(crawlSoundProfile('rug',1).gain<crawlSoundProfile('tile',1).gain);
console.log('PASS: dart/cruise/brake, independent wall/leg antenna sensors, actual-distance tripod gait, no footstep while blocked, short launch anticipation and reset, surface foley');

for(const hz of [15,30,60,120]){
 sense.reset();const dt=1/hz;let old=0,maxBob=0,maxJump=0;
 for(let i=0;i<hz;i++){
  const pose=sense.tick(dt,{x:0,y:1,z:1,yaw:0,speed:.67,distance:.67*dt,surface:true});
  maxBob=Math.max(maxBob,Math.abs(pose.bodyBob));maxJump=Math.max(maxJump,Math.abs(pose.bodyBob-old));old=pose.bodyBob;
 }
 assert(maxBob<.00045&&maxJump<.00035,'damped thorax motion cannot alias into large frame jumps');
 const stopped=sense.tick(dt,{x:0,y:1,z:1,yaw:0,speed:0,distance:0,surface:true});
 assert(Math.abs(stopped.bodyBob-old)<.0003,'stop eases the visible body back, without a snap');
}