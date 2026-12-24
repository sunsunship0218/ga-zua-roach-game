import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {crawlCameraPose,createCrawlCamera,frameCrawlOrientation} from '../dist/crawl-camera.js';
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
