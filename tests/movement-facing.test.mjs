import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {followGroundFacing,groundHeadFacing} from '../dist/movement-facing.js';
import {sideContact,stepSurface,surfaceBasis,surfaceFootFrame,screenSurfaceMove,surfacePosition} from '../dist/surface-crawl.js';
import {crawlCameraPose} from '../dist/crawl-camera.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
for(const dt of [1/15,1/30,1/60,1/144]){
 let yaw=0;
 for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]]){
  for(let t=0;t<.65;t+=dt)yaw=followGroundFacing(yaw,x,z,dt);
  const forward=V(-Math.sin(yaw),0,-Math.cos(yaw));
  assert.ok(forward.dot(V(x,0,z))>.999);
  assert.equal(followGroundFacing(yaw,0,0,dt),yaw,'idle preserves facing');
  const head=groundHeadFacing(0,yaw,0,.15,true);
  assert.ok(Math.abs(head)<=.32);
 }
 const s=sideContact(V(0,1.3,3.42),V(0,0,.012),{airborne:true});
 const original=s.forward.clone();
 for(const move of [{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}]){
  const before=s.point.clone(),view=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(crawlCameraPose(s,16/9).position,crawlCameraPose(s,16/9).focus,V(0,1,0)));
  for(let t=0;t<.55;t+=dt)stepSurface(s,{move:screenSurfaceMove(s,move,view,true),dt});
  const traveled=s.point.clone().sub(before).normalize(),facing=surfaceBasis(s).forward;
  assert.ok(facing.dot(traveled)>.98,'body faces physical motion');
  assert.ok(Math.abs(facing.dot(s.normal))<1e-6);
  assert.ok(s.forward.distanceTo(original)<1e-6,'camera/control reference is unaffected');
  const q=surfaceBasis(s).quaternion,frame=surfaceFootFrame(s);
  assert.ok(V(0,0,-1).applyQuaternion(q).dot(facing)>.999);
  assert.ok(Number.isFinite(frame.heading));
  const stopped=facing.clone();stepSurface(s,{move:{x:0,y:0},dt});
  assert.ok(surfaceBasis(s).forward.distanceTo(stopped)<1e-6);
 }
}
console.log('PASS: four movement directions, idle facing, screen controls, surface basis and foot heading, 15/30/60/144Hz.');
