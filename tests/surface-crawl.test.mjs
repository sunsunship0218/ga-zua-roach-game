import assert from 'node:assert/strict';
import fs from 'node:fs';
import {moveHorizontal,blocked,BODY_RADIUS} from '../dist/collision.js';
import {ISLAND,ROOM} from '../dist/bedroom.js';
import * as T from '../dist/vendor/three.module.min.js';
import {sideContact,stalledFlightWallContact,CRAWL_CEILING_MARGIN,topContact,stepSurface,surfacePosition,surfaceFootFrame,surfaceBasis,surfaceCameraDirection,constrainSurfaceView,uprightSurfaceAim,uprightSurfaceQuaternion,smoothSurfaceView,screenSurfaceMove,surfaceEyePosition,sameSurfaceGesture,floorExitMove,turnWallLook,WALL_LOOK_LIMIT} from '../dist/surface-crawl.js';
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
assert.equal(sideContact(V(3.9,0,-2),V(.03,0,0))?.box.id,'partition-back');

// Existing exterior walls and trim can be climbed without escaping the level.
for(const dt of [1/30,1/60,1/144]){
 for(const [id,position,delta] of [
  ['wall-left',V(-3.92,0,0),V(-.012,0,0)],
  ['wall-right',V(7.92,0,1.72),V(.012,0,0)],
  ['wall-back',V(2.2,0,-3.42),V(0,0,-.012)],
  ['wall-front',V(0,0,3.42),V(0,0,.012)]
 ]){
  const s=sideContact(position,delta);assert.ok(s?.box.id.startsWith(id),id);
  let q=new T.Quaternion(),eye=position.clone().add(V(0,.015,0)),reached=false;
  for(let t=0;t<3;t+=dt){
   const aim=uprightSurfaceAim(s,.2),target=uprightSurfaceQuaternion(s,.2);
   assert.ok(Math.abs(aim.y)<=Math.sin(Math.PI*64/180)+1e-6);
   const next=smoothSurfaceView(q,target,dt,true);
   assert.ok(next.angleTo(q)<=105*Math.PI/180*dt+1e-7,'camera rotation rate');
   const up=V(0,1,0).applyQuaternion(target),expected=V(0,1,0).addScaledVector(aim,-aim.y).normalize();
   assert.ok(up.distanceTo(expected)<1e-6,'no forced horizon roll');
   eye=surfaceEyePosition(s,eye,dt);assert.ok(eye.x>=-4-.001&&eye.x<=8+.001&&Math.abs(eye.z)<=3.501&&eye.y<=2.7);
   q=next;
   stepSurface(s,{move:screenSurfaceMove(s,{x:0,y:1},target),dt});
   if(s.box.id===id&&s.point.y>.25)reached=true;
  }
  assert.ok(reached,id+' climbs from trim onto wall at '+dt);
  const y=s.point.y;for(let t=0;t<.24;t+=dt)stepSurface(s,{move:screenSurfaceMove(s,{x:0,y:-1},uprightSurfaceQuaternion(s,.2)),dt});
  assert.ok(s.point.y<y-.02,id+' down means down');
 }
}
assert.equal(sideContact(V(3.8,0,1.94),V(.05,0,0)),null,'open doorway is not a wall');
console.log('PASS: room walls, trim, open doorway, upright camera & bounded angular speed, screen up/down at 30/60/144 Hz.');

const backWall=sideContact(V(0,0,3.42),V(0,0,.012));
backWall.entryMove={x:0,y:-1};
const move=screenSurfaceMove(backWall,{x:0,y:-1},uprightSurfaceQuaternion(backWall,.2));
assert.ok(move.y>.99,'held backwards approach becomes upward climb');
screenSurfaceMove(backWall,{x:0,y:0},uprightSurfaceQuaternion(backWall,.2));
assert.equal(backWall.entryMove,null,'release restores regular controls');
assert.ok(screenSurfaceMove(backWall,{x:0,y:-1},uprightSurfaceQuaternion(backWall,.2)).y<-.99);
assert.ok(sameSurfaceGesture({x:0,y:-1},{x:.1,y:-.5}));
assert.ok(!sameSurfaceGesture({x:0,y:-1},{x:0,y:0}));
assert.ok(!sameSurfaceGesture({x:0,y:-1},{x:0,y:1}));

const front=sideContact(V(0,.24,3.42),V(0,0,.012),{airborne:true});
assert.ok(front?.box.id==='wall-front');
for(const p of [-.65,.2,.70]){
 const aim=uprightSurfaceAim(front,p);
 assert.ok(aim.dot(front.normal)>.65,'wall view stays inside room even when looking down');
 assert.ok(Math.abs(aim.y)<.59,'wall landmarks remain visible');
}
let floorExit;for(let t=0;t<2;t+=1/60){floorExit=stepSurface(front,{move:screenSurfaceMove(front,{x:0,y:-1},uprightSurfaceQuaternion(front,.2)),dt:1/60});if(floorExit.detached)break;}
assert.ok(floorExit.detached&&floorExit.forward.z<-.9,'exit faces out into the room rather than turning around');

const wallLook=sideContact(V(0,.5,3.42),V(0,0,.012),{airborne:true});
let last=0;
for(let i=0;i<20;i++){
 const angle=turnWallLook(wallLook,-.10);
 assert.ok(angle<=last+1e-9&&angle>=-WALL_LOOK_LIMIT-1e-9);
 last=angle;
}
assert.equal(last,-WALL_LOOK_LIMIT);
assert.ok(uprightSurfaceAim(wallLook,.2).dot(wallLook.normal)>0);
turnWallLook(wallLook,.2);assert.ok(wallLook.wallLookYaw>last,'reverse drag reverses camera only');

// Held wall descent continues around the floor corner instead of pressing into it.
for(const entry of [{x:0,y:-1},{x:0,y:1},{x:.5,y:-.5}]){
 assert.deepEqual(floorExitMove(entry,entry),{x:0,y:Math.min(1,Math.hypot(entry.x,entry.y))});
 assert.deepEqual(floorExitMove(entry,{x:0,y:0}),{x:0,y:0});
 assert.deepEqual(floorExitMove(entry,{x:-entry.x,y:-entry.y}),{x:-entry.x,y:-entry.y});
}

// Fresh joystick movement follows the rendered yaw while the table camera catches up.
for(const n of [V(0,1,0),V(0,-1,0)]){
 const s={forward:V(0,0,-1),normal:n};
 for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const view=new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw),r=s.forward.clone().cross(n);
  for(const move of [{x:0,y:1},{x:1,y:0},{x:0,y:-1}]){
   const m=screenSurfaceMove(s,move,view),d=s.forward.clone().multiplyScalar(m.y).addScaledVector(r,m.x);
   const expected=V(move.x,0,-move.y).applyQuaternion(view);assert.ok(d.distanceTo(expected)<1e-6);
  }
 }
 s.entryMove={x:0,y:1};assert.deepEqual(screenSurfaceMove(s,{x:0,y:1},new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI)),{x:0,y:1});
}

// Island fitted from the real model transform (the placement rotates
// +90 degrees around Y after the GLB's +90 around X). Original model Y
// is world X. Check the lowest left panel rather than the old inset toe
// box: otherwise the third-person camera aims at a visually buried roach.
const islandGLB=fs.readFileSync(new URL('../dist/assets/authored/realistic/island.glb',import.meta.url));
const islandDoc=JSON.parse(islandGLB.toString('utf8',20,20+islandGLB.readUInt32LE(12)));
const islandAccessors=islandDoc.meshes.flatMap(m=>m.primitives.map(p=>islandDoc.accessors[p.attributes.POSITION]));
const minAssetY=Math.min(...islandAccessors.map(a=>a.min[1])),maxAssetY=Math.max(...islandAccessors.map(a=>a.max[1]));
const leftPanel=islandDoc.nodes.find(n=>n.name.startsWith('Island-Panel2_'));
const leftPanelMin=Math.min(...islandDoc.meshes[leftPanel.mesh].primitives.map(p=>islandDoc.accessors[p.attributes.POSITION].min[1]));
const visibleLeft=ISLAND.x+(leftPanelMin-(minAssetY+maxAssetY)/2)*ISLAND.width/(maxAssetY-minAssetY);
for(const dt of [1/15,1/30,1/60,1/144]){
 const p=V(ISLAND.x-.8,0,ISLAND.z);
 let s=null;
 for(let i=0;i<4/dt&&!s;i++){
  const dx=.68*dt,next=moveHorizontal(p.x,p.z,0,dx,0);
  if(next.x-p.x<dx*.72)s=sideContact(p,V(dx,0,0));
  if(!s)p.x=next.x;
 }
 assert.equal(s?.box.id,'island-toe');
 assert.ok(Math.abs(s.point.x-visibleLeft)<.002,'collision face matches visible island panel');
 assert.ok(surfacePosition(s).x<visibleLeft-.004,'body stays in front of visible panel');
 let reached=false;
 for(let t=0;t<3;t+=dt){
  stepSurface(s,{move:{x:0,y:1},dt});
  if(s.box.id==='island-top'&&s.normal.y>.5){reached=true;break;}
  if(s.normal.x<-.5)assert.ok(surfacePosition(s).x<visibleLeft-.004,'seam does not move through panel');
 }
 assert.ok(reached,'base and toe lead smoothly to landable countertop');
 const down=sideContact(V(ISLAND.x-.5,.04,ISLAND.z),V(.08,0,0),{airborne:true});
 let exit;for(let t=0;t<1;t+=dt){exit=stepSurface(down,{move:{x:0,y:-1},dt});if(exit.detached)break;}
 assert.ok(exit.detached&&!blocked(exit.position.x,exit.position.z,0),'floor exit is free');
 assert.ok(exit.position.x<visibleLeft-BODY_RADIUS,'floor exit outside visible panel');
}

// A powered flight can stop horizontally upon hitting an outer wall.
// Releasing the button while still facing the actual contact must attach,
// even when a gliding command cannot generate another displacement.
const stalled={position:V(0,1.4,-3.42),heading:0,speed:0,blockedFor:.014,flightAge:1.2,flightHeld:false};
assert.equal(stalledFlightWallContact(stalled)?.box.id,'wall-back');
for(const override of [{flightHeld:true},{blockedFor:0},{flightAge:.10},{heading:Math.PI},{position:V(0,1.4,0)},{speed:.9}]){
 assert.equal(stalledFlightWallContact({...stalled,...override}),null,'do not attach when turning away or not actually blocked');
}
for(const dt of [1/15,1/30,1/60,1/144]){
 const cap=ROOM.height-CRAWL_CEILING_MARGIN;
 const s=sideContact(V(0,ROOM.height-.04,-3.42),V(0,0,-.012),{airborne:true});
 assert.equal(s?.box.id,'wall-back');
 assert.ok(s.point.y<=cap+1e-9);
 for(let i=0;i<Math.ceil(.6/dt);i++){
  const r=stepSurface(s,{move:{x:0,y:1},dt});
  assert.equal(r.detached,false);assert.ok(s.point.y<=cap+1e-9);
  assert.ok(r.distance<1e-6,'no false climbing gait at ceiling');
 }
 const x=s.point.x;
 for(let i=0;i<Math.ceil(.3/dt);i++)stepSurface(s,{move:{x:.65,y:1},dt});
 assert.ok(Math.abs(s.point.x-x)>.02,'diagonal input slides along capped wall');
 assert.ok(s.point.y<=cap+1e-9);
 stepSurface(s,{move:{x:0,y:-1},dt});
 assert.ok(s.point.y<cap,'can descend normally after ceiling cap');
}