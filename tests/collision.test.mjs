import assert from 'node:assert/strict';
import {lowObstacleAhead,moveHorizontal,blocked,verticalBounds,BODY_HEIGHT,ROOM_LIMIT_X,ROOM_LIMIT_Z,settleSupport,FURNITURE,npcSpaceFree,underFurniture,supportSurface} from '../dist/collision.js';
import {ROOM,HOUSE,DESK,BED,LEVEL_PARTS,DOORWAY} from '../dist/bedroom.js';
import {skyAltitude} from '../dist/sky-flight.js';
import {TAKEOFF_VERTICAL,advanceAirMotion} from '../dist/air-flight.js';
const checked=(x,z,y,dx,dz)=>{const p=moveHorizontal(x,z,y,dx,dz);assert.ok(!blocked(p.x,p.z,y));return p;};
assert.equal(ROOM.width,8);assert.equal(ROOM.depth,7);
assert.equal(FURNITURE.length,LEVEL_PARTS.length);
let p=checked(-2.80,1.35,0,-.8,0);assert.ok(p.x>-2.98,'ground cannot enter dresser');
p=checked(-2.80,1.35,.2,-.8,0);assert.ok(p.x>-2.98,'low flight cannot enter dresser');
p=checked(-2.80,1.35,1.1,-.65,0);assert.ok(p.x<-3.35,'high flight clears dresser');
assert.equal(verticalBounds(p.x,p.z,1.1).floor,.946);
assert.equal(verticalBounds(DESK.x,DESK.z,0).floor,0);
assert.equal(verticalBounds(DESK.x,DESK.z,0).ceiling,DESK.bottom-BODY_HEIGHT);
let h=0,v=TAKEOFF_VERTICAL;
for(let i=0;i<200;i++){let b=verticalBounds(DESK.x,DESK.z,h);let next=skyAltitude(h,v,1.9,1/60,b.floor,b.ceiling);h=next.height;v=next.velocity;assert.ok(!blocked(DESK.x,DESK.z,h));}
assert.ok(h<=DESK.bottom-BODY_HEIGHT+.001,'cannot pass through table top from below');
assert.equal(verticalBounds(DESK.x,DESK.z,.9).floor,DESK.top);
p=checked(DESK.x,DESK.z,0,0,.85);assert.ok(p.z>DESK.z+.60,'crawl out under the desk');
// Real moving landing: glide in from the front above the table, release
// the wing and descend onto the exact shared rendered top.
let x=1.14,z=-1.83,y=1.22,vy=-.28,speed=1.0,landed=false;
for(let i=0;i<180&&!landed;i++){
 const air=advanceAirMotion({heading:0,speed,desiredYaw:0,throttle:-.4,pitch:-.25,flapping:false,blocked:false},1/60);
 const next=moveHorizontal(x,z,y,air.x/60,air.z/60);speed=Math.hypot(next.x-x,next.z-z)*60;x=next.x;z=next.z;
 const bounds=verticalBounds(x,z,y);const vertical=skyAltitude(y,vy,air.vertical,1/60,bounds.floor,bounds.ceiling);y=vertical.height;vy=vertical.velocity;landed=vertical.landed;
}
assert.ok(landed&&Math.abs(y-DESK.top)<1e-6,'flight lands on desk, not floor');
assert.ok(z<DESK.z+DESK.depth/2&&z>DESK.z-DESK.depth/2);
assert.ok(!blocked(x,z,y));assert.equal(supportSurface(x,z,y),'desk-top');
// Crawl across the tabletop, then drop naturally over the edge.
p=checked(x,z,DESK.top,.24,0);assert.equal(verticalBounds(p.x,p.z,DESK.top).floor,DESK.top);
p=checked(p.x,p.z,DESK.top,0,DESK.z+DESK.depth/2+.12-p.z);
let support=verticalBounds(p.x,p.z,DESK.top).floor;assert.ok(support<DESK.top);
let fall=settleSupport(DESK.top,0,support,1/60);assert.ok(fall.height>support&&fall.height<DESK.top);
for(let i=0;i<100;i++)fall=settleSupport(fall.height,fall.velocity,support,1/60);
assert.equal(fall.height,support);
assert.ok(underFurniture(BED.x,BED.z,.02));assert.ok(!underFurniture(BED.x,BED.z,.625));assert.ok(!npcSpaceFree(BED.x,BED.z));
assert.ok(checked(3.8,3.28,0,1,0).x<4,'solid partition');
assert.ok(checked(3.8,DOORWAY.z,0,1,0).x>4.7,'walk through real doorway');
assert.ok(checked(3.8,DOORWAY.z,2.45,1,0).x<4,'solid door lintel');
assert.ok(checked(3.8,DOORWAY.z,1.5,1,0).x>4.7,'fly through doorway');
assert.equal(checked(6,2,2.4,4,0).x,ROOM_LIMIT_X);
assert.equal(verticalBounds(5.73,-.65,1.2).floor,.94);
assert.ok(blocked(5.73,-.65,0),'island base is solid, not an invisible hiding tunnel');
assert.ok(!npcSpaceFree(4,0));assert.ok(npcSpaceFree(4,DOORWAY.z));
assert.ok(!underFurniture(5.73,-.65,.02));
assert.equal(checked(0,3.3,0,0,1).z,ROOM_LIMIT_Z);
console.log('PASS: bedroom dimensions, furniture collision, under-desk clearance, moving desk landing, crawl on tabletop and gravity off edge');

assert.ok(lowObstacleAhead(5.73,.05,.25,0,-1),"held climb can clear the island face");
assert.equal(lowObstacleAhead(5.73,.05,1.1,0,-1),false,"clear air needs no assist");
assert.equal(lowObstacleAhead(3.8,-2,1,1,0),false,"partition wall is never a climb assist");
