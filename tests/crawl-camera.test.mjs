import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {crawlCameraPose,createCrawlCamera,frameCrawlOrientation,createCrawlViewTransition} from '../dist/crawl-camera.js';
import {sideContact,topContact,screenSurfaceMove,surfacePosition,stepSurface} from '../dist/surface-crawl.js';
import {FURNITURE} from '../dist/collision.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const isSolid=p=>FURNITURE.some(b=>Math.abs(p.x-b.x)<b.hw-.001&&Math.abs(p.z-b.z)<b.hd-.001&&p.y>b.bottom+.001&&p.y<b.top-.001);
for(const dt of [1/30,1/60,1/144])for(const aspect of [390/844,844/390,16/9]){
 const s=sideContact(V(0,.5,3.42),V(0,0,.012),{airborne:true});
 const pose=crawlCameraPose(s,aspect,.2);
 assert.ok(pose.position.z<s.point.z-.10);
 assert.ok(!isSolid(pose.position));
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(pose.position,pose.focus,V(0,1,0)));
 const right=V(1,0,0).applyQuaternion(q);
 const m=screenSurfaceMove(s,{x:1,y:0},q,true);
 assert.ok(s.forward.clone().multiplyScalar(m.y).addScaledVector(s.forward.clone().cross(s.normal),m.x).dot(right)>.9);
 const cam=createCrawlCamera(),eye=surfacePosition(s,.022);
 let shot;
 for(let t=0;t<.7;t+=dt){
  shot=cam.tick(dt,s,aspect,.2,eye,q);assert.ok(shot.external&&!isSolid(shot.position));
 }
 assert.ok(shot.position.distanceTo(pose.position)<.004);
 for(let t=0;t<1;t+=dt)shot=cam.tick(dt,null,aspect,.2,eye,q);
 assert.equal(shot,null);
 const leg=sideContact(V(.106,0,-2.19),V(0,0,-.03));
 let underside=false,top=false;
 for(let t=0;t<7;t+=dt){
  const p=crawlCameraPose(leg,aspect,.2);
  assert.ok(!isSolid(p.position),'camera inside furniture');
  assert.ok(p.position.y>=.001);
  if(leg.normal.y<-.5)underside=true;
  if(leg.normal.y>.5)top=true;
  const step=stepSurface(leg,{move:{x:0,y:1},dt});
  if(step.detached)break;
 }
 assert.ok(underside&&top,'desk wrap');
}
console.log('PASS: third-person wall and furniture framing, screen-right mapping, collision and exit at 30/60/144Hz.');

for(const aspect of [390/844,844/390]){
 const target=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI);
 const result=frameCrawlOrientation(new T.Quaternion(),target,1/60,aspect);
 assert.ok(result.quaternion.angleTo(target)<.17,'character stays in view after backward entry');
 assert.ok(result.dip>0);
}

// A character translating along the same surface must not change the camera
// angle or spacing merely because the crawler accelerates or frames vary.
for(const aspect of [390/844,844/390]){
 const s=sideContact(V(0,.50,3.42),V(0,0,.012),{airborne:true});
 const pose=crawlCameraPose(s,aspect,.2),camera=createCrawlCamera(),q=new T.Quaternion();
 for(let i=0;i<80;i++)camera.tick(1/60,s,aspect,.2,pose.position,q);
 for(let i=0;i<25;i++){
  const dt=[1/15,1/144,1/30,1/90][i%4];s.point.y+=dt*[.2,1.08,.6,.8][i%4];
  const result=camera.tick(dt,s,aspect,.2,pose.position,q),target=crawlCameraPose(s,aspect,.2);
  assert.ok(result.position.distanceTo(target.position)<1e-5,'boom offset stable through variable speed/frame time');
  const intended=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(target.position,target.focus,V(0,1,0)));
  assert.ok(result.quaternion.angleTo(intended)<1e-5,'no speed-induced pitch jitter');
 }
}

// Real desk leg -> underside -> front lip -> tabletop: a shortened boom
// must keep the insect inside the viewport even with upward view singularities.
for(const dt of [1/15,1/30,1/60,1/144])for(const aspect of [390/844,844/390,16/9]){
 const s=sideContact(V(.106,0,-2.19),V(0,0,-.03)),cam=createCrawlCamera();
 let previousV=new T.Quaternion(),pos=V(.106,.02,-2.19);
 const camera=new T.PerspectiveCamera(58,aspect,.006,100);
 for(let t=0;t<7;t+=dt){
  if(stepSurface(s,{move:{x:0,y:1},dt}).detached)break;
  const shot=cam.tick(dt,s,aspect,.2,pos,previousV);
  camera.position.copy(shot.position);camera.quaternion.copy(frameCrawlOrientation(previousV,shot.quaternion,dt,aspect).quaternion);
  camera.fov=shot.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const pixel=surfacePosition(s).project(camera);
  assert.ok(Math.abs(pixel.x)<1&&Math.abs(pixel.y)<1&&pixel.z<1, 'body must stay onscreen on desk corners');
  previousV.copy(camera.quaternion);pos.copy(camera.position);
 }
}


// Fast reversals between gameplay camera modes must only cut behind a fully
// opaque frame. Slow and high-refresh devices both get a real fade-out.
const shot=(external,yaw,x=0)=>({external,quaternion:new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw),position:V(x,0,0)});
for(const dt of [1/15,1/30,1/60,1/144]){
 for(const reverse of [false,true]){
  const t=createCrawlViewTransition(),original=shot(reverse,0);let previous=original,covered=false,cut=false,lastOpacity=0;
  for(let i=0;i<Math.ceil(.5/dt);i++){
   const target=shot(!reverse,Math.PI,i*.01),result=t.tick(dt,previous,target);
   if(!cut&&result.pose.external===original.external){assert.equal(result.pose,original);assert.ok(result.opacity>=lastOpacity);covered=true;}
   if(previous.external!==result.pose.external){assert.ok(covered,'at least one frame fades out in the original pose');assert.equal(result.opacity,1);assert.equal(result.pose,target,'cut uses current destination, never stale');cut=true;}
   if(cut&&previous.external===result.pose.external)assert.ok(result.opacity<=lastOpacity);
   previous=result.pose;lastOpacity=result.opacity;
  }
  assert.ok(cut);assert.equal(lastOpacity,0,'fade fully clears');
 }
 const t=createCrawlViewTransition(),previous=shot(false,0),near=shot(true,.2);
 assert.equal(t.tick(dt,previous,near).pose,near,'small reframe remains immediate');
 const held=t.tick(dt,shot(false,0),shot(true,Math.PI));assert.ok(held.opacity>0);
 assert.equal(t.tick(dt,held.pose,near,false).opacity,0,'cinematic override clears fade immediately');
}


// The wall behind the wardrobe has a real 100 mm gap. A normal-to-wall
// camera used to collapse to ~82 mm and fill/crop the entire screen.
for(const dt of [1/15,1/30,1/60,1/144])for(const aspect of [390/844,844/390]){
 const s=sideContact(V(3.89,.60,.18),V(.04,0,0),{airborne:true});
 assert.equal(s.box.id,'partition-back');
 const pose=crawlCameraPose(s,aspect,.2);
 assert.ok(pose.orbit>0,'tight wall needs an oblique collision-safe boom');
 assert.ok(pose.position.distanceTo(surfacePosition(s))>.16);
 assert.ok(!isSolid(pose.position));
 const cam=createCrawlCamera(),camera=new T.PerspectiveCamera(pose.fov,aspect,.006,100);
 let prev=pose.position,view=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(pose.position,pose.focus,V(0,1,0)));
 let minDistance=Infinity,maxDistance=0;
 for(let i=0;i<Math.ceil(.7/dt);i++){
  s.point.y+=dt*.65;const shot=cam.tick(dt,s,aspect,.2,prev,view);
  camera.position.copy(shot.position);camera.quaternion.copy(frameCrawlOrientation(view,shot.quaternion,dt,aspect).quaternion);camera.updateMatrixWorld();
  const pixel=surfacePosition(s).project(camera),d=shot.position.distanceTo(surfacePosition(s));
  assert.ok(!isSolid(shot.position));assert.ok(Math.abs(pixel.x)<1&&Math.abs(pixel.y)<1&&pixel.z<1);
  minDistance=Math.min(minDistance,d);maxDistance=Math.max(maxDistance,d);prev=shot.position;view=camera.quaternion.clone();
 }
 assert.ok(minDistance>.15&&maxDistance-minDistance<.005,'retain stable wide-enough third-person framing inside the gap');
}

// Touch look around the center must not invert the collision fallback side.
{
 const s=sideContact(V(3.89,.60,.18),V(.04,0,0),{airborne:true});
 s.wallLookYaw=.01;const a=crawlCameraPose(s,390/844,.2);
 s.wallLookYaw=-.01;const b=crawlCameraPose(s,390/844,.2,a.orbit);
 assert.equal(b.orbit,a.orbit);assert.ok(a.position.distanceTo(b.position)<.005);
}


// Walk horizontally out of the wardrobe gap. Camera should keep safe
// relative spacing instead of snapping from the oblique boom to full normal.
for(const dt of [1/15,1/30,1/60,1/144])for(const aspect of [390/844,844/390]){
 const s=sideContact(V(3.89,.60,.18),V(.04,0,0),{airborne:true});
 const pose=crawlCameraPose(s,aspect,.2),cam=createCrawlCamera();
 const camera=new T.PerspectiveCamera(pose.fov,aspect,.006,100);
 let pos=pose.position,view=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(pos,pose.focus,V(0,1,0)));
 let maxStep=0,minDistance=Infinity;
 for(let t=0;t<1.8;t+=dt){
  if(t<1.1)s.point.z+=dt*.46;
  const next=cam.tick(dt,s,aspect,.2,pos,view),rotation=frameCrawlOrientation(view,next.quaternion,dt,aspect).quaternion;
  maxStep=Math.max(maxStep,view.angleTo(rotation));minDistance=Math.min(minDistance,next.position.distanceTo(surfacePosition(s)));
  camera.position.copy(next.position);camera.quaternion.copy(rotation);camera.updateMatrixWorld();
  const pixel=surfacePosition(s).project(camera);
  assert.ok(!isSolid(next.position));assert.ok(Math.abs(pixel.x)<1&&Math.abs(pixel.y)<1&&pixel.z<1);
  pos=next.position;view=rotation;
 }
 assert.ok(maxStep<.48,'no one-frame 52–63 degree snap on the same wall: '+maxStep);
 assert.ok(minDistance>.14,'no one-frame boom collapse');
 assert.ok(pos.distanceTo(crawlCameraPose(s,aspect,.2).position)<.025,'unobstructed nominal boom restored after leaving gap');
}
// A rare unavoidable same-mode collision reframe may still cut, but not
// visibly jump. Normal incremental look control must remain immediate.
{
 const t=createCrawlViewTransition(),a=shot(true,0),b=shot(true,Math.PI*.5,.25),small=shot(true,.2,.02);
 assert.equal(t.tick(1/60,a,small).pose,small);
 const first=t.tick(1/60,a,b);assert.equal(first.pose,a);
 let current=first,covered=false;
 for(let i=0;i<25;i++){const next=t.tick(1/60,current.pose,b);if(next.pose===b&&current.pose!==b){assert.equal(next.opacity,1);covered=true;}current=next;}
 assert.ok(covered);assert.equal(current.opacity,0);
}

// A head-on flight-to-wall entry can have almost unchanged aim, but the
// eye moves by multiple body lengths in one frame. Hide the spatial cut.
for(const dt of [1/15,1/30,1/60,1/144]){
 const controller=createCrawlViewTransition();
 const flight={...shot(false,0),flying:true};
 const attached={...shot(true,.02,.15),flying:false};
 let previous=flight,cut=false;
 for(let i=0;i<Math.ceil(.6/dt);i++){
  const result=controller.tick(dt,previous,attached);
  if(!previous.external&&result.pose.external){assert.equal(result.opacity,1);cut=true;}
  previous=result.pose;
 }
 assert.ok(cut);
 assert.equal(controller.tick(dt,previous,attached).opacity,0);
 // Ordinary ground step and tiny view adjustment do not trigger new fade.
 const near={...shot(true,.02,.035),flying:false};
 assert.equal(createCrawlViewTransition().tick(dt,flight,near).pose,near);
 assert.equal(createCrawlViewTransition().tick(dt,shot(false,0),attached).pose,attached);
}