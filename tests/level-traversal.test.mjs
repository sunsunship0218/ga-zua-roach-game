import assert from 'node:assert/strict';
import {DOORWAY,DESK,ISLAND,KITCHEN_RUNS,COOK_STATION} from '../dist/bedroom.js';
import {blocked,moveHorizontal,verticalBounds,clampGameplayEye,BODY_HEIGHT,npcSpaceFree} from '../dist/collision.js';
import {planNpcPath,npcSegmentClear} from '../dist/npc-navigation.js';
// Walk and fly through the same physical portal, from either side. Sweep
// both rims and the upper boundary rather than testing only its centre.
for(const altitude of [0,.65,1.5,2.28])for(const z of [DOORWAY.z-.90,DOORWAY.z,DOORWAY.z+.90]){
 for(const dir of [-1,1]){
  const p=moveHorizontal(4-dir*.45,z,altitude,dir*.9,0);
  assert.ok(dir*(p.x-4)>.4,JSON.stringify({p,dir,z,altitude}));
  assert.ok(!blocked(p.x,p.z,altitude));
 }
}
assert.ok(moveHorizontal(3.55,DOORWAY.z,2.43,.90,0).x<4);
for(const z of [DOORWAY.z-1.20,DOORWAY.z+1.20])assert.ok(moveHorizontal(3.55,z,1,.90,0).x<4);
const floorWay=[{x:0,z:.80},{x:0,z:1.94},{x:2.6,z:1.94},{x:2.6,z:1.6},{x:4.7,z:1.6},{x:6.65,z:1.6},{x:6.65,z:-2.15}];
for(let i=1;i<floorWay.length;i++){
 const a=floorWay[i-1],b=floorWay[i];
 const c=moveHorizontal(a.x,a.z,0,b.x-a.x,b.z-a.z);
 assert.ok(Math.hypot(c.x-b.x,c.z-b.z)<.02,'walkable kitchen approach');
}
assert.ok(npcSpaceFree(COOK_STATION.x,COOK_STATION.z));
const route=planNpcPath(floorWay[0],COOK_STATION);assert.ok(route.length);
assert.ok(npcSegmentClear(route.at(-1),COOK_STATION));
for(const p of KITCHEN_RUNS)assert.equal(verticalBounds(p.x,p.z,1.1).floor,.915);
assert.equal(verticalBounds(ISLAND.x,ISLAND.z,1.1).floor,.94);
assert.equal(verticalBounds(7.59,-.79,1.1).floor,.675,'open left sink bowl');
assert.equal(verticalBounds(7.59,-.52,1.1).floor,.915,'real divider');
const underside=DESK.bottom-BODY_HEIGHT,body={x:DESK.x,y:underside,z:DESK.z};
assert.ok(clampGameplayEye({...body,y:underneath(body)},body).y<DESK.bottom);
function underneath(b){return b.y+.080;}
for(const y of [-.1,.001,.1])assert.ok(clampGameplayEye({x:0,y,z:0},{x:0,y:0,z:0}).y>=.004);
console.log('PASS: two-way crawl/flight doorway at four heights, kitchen approach, physical cabinet tops, open sink, NPC route, presentation camera clearance');
