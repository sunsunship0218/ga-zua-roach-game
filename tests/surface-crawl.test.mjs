import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {sideContact,topContact,stepSurface,surfacePosition,surfaceFootFrame,surfaceBasis,surfaceCameraDirection,constrainSurfaceView} from '../dist/surface-crawl.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const cases=[
 ['desk-leg',V(.106,0,-2.19),V(0,0,-.03),'desk-top',.76],
 ['chair-leg',V(.62,0,-1.30),V(0,0,-.03),'chair-seat',.447],
 ['dresser',V(-2.93,0,1.35),V(-.03,0,0),'dresser-top',.946],
 ['wardrobe',V(3.35,0,.44),V(0,0,-.03),'wardrobe',2.13]
];
for(const dt of [1/30,1/60,1/144]){
 for(const [name,p,d,top,height] of cases){
  const s=sideContact(p,d);assert.equal(s?.box.id,name);
  let reached=false,detached=false,elapsed=0;
  while(elapsed<10){const r=stepSurface(s,{move:{x:0,y:1},dt});elapsed+=dt;
   assert.ok(Number.isFinite(s.point.y));assert.ok(Math.abs(s.forward.dot(s.normal))<1e-7);
   if(s.box.id===top&&s.normal.y>.5&&Math.abs(s.point.y-height)<1e-4)reached=true;
   const f=surfaceFootFrame(s),v=surfacePosition(s),back=f.toWorld(f.toLocal(v));assert.ok(back.distanceTo(v)<1e-6);
   const q=surfaceBasis(s).quaternion;assert.ok(V(0,1,0).applyQuaternion(q).distanceTo(s.normal)<1e-6);
   if(r.detached){detached=true;assert.ok(r.position.y<.002);break;}
  }
  assert.ok(reached,name+' reached actual top at '+dt);if(name!=='wardrobe')assert.ok(detached,name+' returns to floor');
 }
}
const air=sideContact(V(3.35,1.1,.44),V(0,-.02,-.03),{airborne:true});
assert.equal(air?.box.id,'wardrobe');assert.ok(air.point.y>1);assert.ok(!sideContact(V(0,0,0),V(.03,0,0)));
assert.equal(topContact(V(.8,.76,-2.65),V(0,0,-1))?.box.id,'desk-top');
const s=sideContact(V(-2.93,0,1.35),V(-.03,0,0));const before=s.point.clone();stepSurface(s,{move:{x:0,y:0},dt:1});assert.deepEqual(s.point.toArray(),before.toArray());
console.log('PASS: side contact, floor/leg/underside/top traversal on actual furniture, frame rates, airborne landing, stable foot coordinate frame.');


const prev=new T.Quaternion().setFromAxisAngle(V(1,0,0),Math.PI/2),normal=V(0,-1,0),forward=V(0,0,1);
const safe=constrainSurfaceView(prev,normal,forward);assert.ok(V(0,0,-1).applyQuaternion(safe).dot(normal)>=.099);
assert.ok(surfaceCameraDirection(s,.2).length()>.999);
assert.equal(sideContact(V(3.9,0,-2),V(.03,0,0)),null);
