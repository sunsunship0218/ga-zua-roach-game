import * as THREE from './vendor/three.module.min.js';
import {FURNITURE,BODY_RADIUS} from './collision.js';
import {HOUSE,ROOM} from './bedroom.js';
import {followSurfaceFacing} from './movement-facing.js';
// Crawling is constrained to the exposed faces of actual collision parts.
// No additional gravity or rigidbody: contact, tangent and normal are explicit.
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),UP=V(0,1,0),AXES=['x','y','z'];
const EPS=.0008,PROBE=.002;
// Body and feelers extend ahead of the contact centre. A full-height wall
// must stop short of the ceiling instead of pushing the mesh through it.
export const CRAWL_CEILING_MARGIN=.065;
const ceilingLimit=(b,n)=>Math.abs(n.y)<.5&&b.top>=ROOM.height-EPS?ROOM.height-CRAWL_CEILING_MARGIN:Infinity;
// Existing rendered outer wall and baseboard dimensions. These contact
// surfaces do not alter navigation, the ground collision margin or furniture.
const wall=(id,x,z,hw,hd,top)=>({id,x,z,hw,hd,bottom:0,top,material:'wall',exterior:true});
const mid=(HOUSE.minX+HOUSE.maxX)*.5,half=(HOUSE.maxX-HOUSE.minX)*.5,d=ROOM.depth*.5;
const outer=[
 wall('wall-left',HOUSE.minX-.08,0,.08,d+.16,ROOM.height),
 wall('wall-right',HOUSE.maxX+.08,0,.08,d+.16,ROOM.height),
 wall('wall-back',mid,-d-.08,half+.16,.08,ROOM.height),
 wall('wall-front',mid,d+.08,half+.16,.08,ROOM.height),
 wall('wall-left-trim',HOUSE.minX+.018,0,.018,d,.096),
 wall('wall-right-trim',HOUSE.maxX-.018,0,.018,d,.096),
 wall('wall-back-trim',mid,-d+.018,half,.018,.096),
 wall('wall-front-trim',mid,d-.018,half,.018,.096)
];
const boxes=[...FURNITURE,...outer].map((b,index)=>({...b,index,min:V(b.x-b.hw,b.bottom,b.z-b.hd),max:V(b.x+b.hw,b.top,b.z+b.hd)}));
const walkable=b=>!b.id.startsWith('nest-');
const inside=(p,b,eps=0)=>AXES.every(a=>p[a]>b.min[a]+eps&&p[a]<b.max[a]-eps);
const validRoom=p=>p.x>=HOUSE.minX-EPS&&p.x<=HOUSE.maxX+EPS&&Math.abs(p.z)<=ROOM.depth*.5+EPS&&p.y>=-EPS&&p.y<=HOUSE.height-EPS;
const normalAt=(axis,sign)=>{const n=V();n[axis]=sign;return n;};
const faceAxis=n=>AXES.find(a=>Math.abs(n[a])>.5);
export function rotationBetweenSurfaces(from,to){return new THREE.Quaternion().setFromUnitVectors(from,to);}
function faceContains(b,p,n,tolerance=.003){const a=faceAxis(n);return Math.abs(p[a]-(n[a]>0?b.max[a]:b.min[a]))<=tolerance&&AXES.every(k=>k===a||p[k]>=b.min[k]-tolerance&&p[k]<=b.max[k]+tolerance);}
function exposed(b,p,n){const q=p.clone().addScaledVector(n,PROBE);return validRoom(q)&&!boxes.some(o=>o!==b&&inside(q,o,EPS));}
function snap(b,p,n){const a=faceAxis(n),q=p.clone().clamp(b.min,b.max);q[a]=n[a]>0?b.max[a]:b.min[a];return q;}
function hitBox(origin,d,b,max){let enter=-Infinity,exit=max,axis=null,sign=0;
 for(const a of AXES){if(Math.abs(d[a])<1e-9){if(origin[a]<b.min[a]-EPS||origin[a]>b.max[a]+EPS)return null;continue;}
  let lo=(b.min[a]-origin[a])/d[a],hi=(b.max[a]-origin[a])/d[a],s=-1;if(lo>hi){[lo,hi]=[hi,lo];s=1;}
  if(lo>enter){enter=lo;axis=a;sign=s;}exit=Math.min(exit,hi);if(enter>exit+EPS)return null;
 }
 if(!axis||enter<-.0001||enter>max||exit<0)return null;
 const n=normalAt(axis,sign),point=snap(b,origin.clone().addScaledVector(d,Math.max(0,enter)),n);
 return {box:b,normal:n,point,distance:Math.max(0,enter)};
}
function ray(origin,d,max,skip=null){let best=null;for(const b of boxes){if(b===skip)continue;const h=hitBox(origin,d,b,max);if(h&&exposed(b,h.point,h.normal)&&(!best||h.distance<best.distance))best=h;}return best;}
function projectedForward(n,d){const f=d.clone().addScaledVector(n,-d.dot(n));if(f.lengthSq()<.025){f.copy(UP).addScaledVector(n,-n.y);if(f.lengthSq()<.001)f.set(0,0,-1);}return f.normalize();}
export function sideContact(position,delta,{airborne=false}={}){
 const d=delta.clone();d.y=0;const len=d.length();if(len<.0001)return null;d.divideScalar(len);
 const origin=position.clone().add(V(0,airborne?.012:.009,0));let h=ray(origin,d,len+BODY_RADIUS+.016);
 // Ground movement stops eight cm inside exterior walls. Bridge that
 // margin only when the first encountered face belongs to an outer wall.
 if(!h){const wallHit=ray(origin,d,len+.105);if(wallHit?.box.exterior)h=wallHit;}
 if(!h||!walkable(h.box)||Math.abs(h.normal.y)>.1||d.dot(h.normal)>-.34)return null;
 h.point.y=Math.min(h.point.y,ceilingLimit(h.box,h.normal));
 if(!exposed(h.box,h.point,h.normal))return null;
 return {box:h.box,normal:h.normal,point:h.point,forward:projectedForward(h.normal,UP),speed:0};
}
// After a sustained wall collision, the air motor can have no horizontal
// speed when the wing button is released. Re-probe the actual nearby
// surface then, rather than requiring another nonzero displacement.
export function stalledFlightWallContact({position,heading,speed,blockedFor,flightAge,flightHeld}){
 if(flightHeld||flightAge<=.35||blockedFor<=0||speed>.045||position.y<.075)return null;
 return sideContact(position,V(-Math.sin(heading)*.012,0,-Math.cos(heading)*.012),{airborne:true});
}
export function topContact(position,forward){
 const n=UP.clone();const b=boxes.find(o=>walkable(o)&&faceContains(o,position,n,.004)&&exposed(o,position,n));
 return b?{box:b,normal:n,point:snap(b,position,n),forward:projectedForward(n,forward),speed:0}:null;
}
export function surfaceBasis(state){const n=state.normal.clone(),f=(state.visualForward||state.forward).clone(),r=f.clone().cross(n).normalize();return {normal:n,forward:f,right:r,quaternion:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r,n,f.clone().negate()))};}
export function surfacePosition(s,offset=.006){return s.point.clone().addScaledVector(s.normal,offset);}
function transition(s,b,p,n){const q=rotationBetweenSurfaces(s.normal,n);s.forward.applyQuaternion(q).normalize();if(s.visualForward)s.visualForward.applyQuaternion(q).normalize();s.normal.copy(n);s.point.copy(snap(b,p,n));s.point.y=Math.min(s.point.y,ceilingLimit(b,n));s.box=b;return q;}
function edgeAhead(s,d){
 const axis=faceAxis(s.normal);let t=Infinity,next=null,headroom=false;
 for(const a of AXES){
  if(a===axis||Math.abs(d[a])<1e-8)continue;
  const sign=Math.sign(d[a]),limit=a==='y'&&sign>0?ceilingLimit(s.box,s.normal):Infinity;
  const end=sign>0?Math.min(s.box.max[a],limit):s.box.min[a],v=(end-s.point[a])/d[a];
  if(v<t){t=Math.max(0,v);next=normalAt(a,sign);headroom=Number.isFinite(limit)&&limit<s.box.max[a];}
 }
 return {distance:t,normal:next,headroom};
}
// A fixed, short spatial step handles both outside and inside corners. The
// nearest exposed surface wins; common coplanar seams do not flip the body.
export function stepSurface(s,{move,turn=0,sprint=false,dt=0}){
 if(!s.visualForward)s.visualForward=s.forward.clone();
 s.forward.applyAxisAngle(s.normal,turn).normalize();const input=Math.min(1,Math.hypot(move.x,move.y));
 s.speed+=(input*(sprint?1.08:.67)-s.speed)*(1-Math.exp(-dt*(input?14:22)));
 if(input<.075||s.speed<.008)return {distance:0,detached:false};
 let d=s.forward.clone().multiplyScalar(move.y).addScaledVector(s.forward.clone().cross(s.normal),move.x).normalize();
 let remain=s.speed*dt,traveled=0;
 const finish=()=>{if(traveled>.0001)s.visualForward=followSurfaceFacing(s.visualForward,d,s.normal,dt);return {distance:traveled,detached:false};};
 for(let i=0;i<64&&remain>1e-6;i++){
  const step=Math.min(remain,.008),edge=edgeAhead(s,d),origin=s.point.clone().addScaledVector(s.normal,PROBE),h=ray(origin,d,step,s.box);
  if(h&&h.distance<=edge.distance+PROBE&&h.normal.dot(d)<-.3){
   if(!walkable(h.box))return finish();
   const moved=Math.max(0,h.distance);traveled+=moved;remain-=moved;
   d.applyQuaternion(transition(s,h.box,h.point,h.normal)).normalize();remain=Math.max(0,remain-.0001);continue;
  }
  if(edge.distance>step){s.point.addScaledVector(d,step);traveled+=step;remain-=step;continue;}
  s.point.addScaledVector(d,edge.distance);traveled+=edge.distance;remain-=edge.distance;
  if(edge.headroom){
   // Slide sideways along the wall at the cap; a pure upward input is
   // stationary and must not report fake travel or keep the feet stepping.
   s.point.y=ceilingLimit(s.box,s.normal);d.y=0;
   if(d.lengthSq()<.0001)return finish();
   d.normalize();continue;
  }
  if(s.point.y<=EPS&&edge.normal.y<-.5)return {distance:traveled,detached:true,position:s.point.clone().addScaledVector(s.normal,BODY_RADIUS+.004),forward:projectedForward(UP,Math.abs(s.normal.y)<.5?s.normal:s.forward)};
  const seam=s.point.clone().addScaledVector(d,PROBE),neighbor=boxes.find(b=>b!==s.box&&walkable(b)&&faceContains(b,seam,s.normal,.001)&&exposed(b,seam,s.normal));
  if(neighbor){s.box=neighbor;s.point.copy(snap(neighbor,seam,s.normal));remain=Math.max(0,remain-PROBE);continue;}
  if(!exposed(s.box,s.point,edge.normal)||!validRoom(s.point.clone().addScaledVector(edge.normal,BODY_RADIUS)))return finish();
  d.applyQuaternion(transition(s,s.box,s.point,edge.normal)).normalize();remain=Math.max(0,remain-.0001);
 }
 return finish();
}
// Look slightly ahead of tight concave corners (the desk underside) so
// a lagging camera cannot stare into the next solid during the turn.
export function surfaceCameraDirection(s,pitch){
 const f=s.forward.clone(),n=s.normal,q=f.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(n,Math.sin(pitch));
 const ahead=ray(s.point.clone().addScaledVector(n,.020),f,.12,s.box);
 if(ahead&&walkable(ahead.box)&&ahead.normal.dot(f)<-.35){
  const t=1-Math.min(1,ahead.distance/.12),w=t*t*(3-2*t);
  const nextF=f.clone().applyQuaternion(rotationBetweenSurfaces(n,ahead.normal));
  q.lerp(nextF.clone().multiplyScalar(.96).addScaledVector(ahead.normal,.24),w*.94).normalize();
 }
 return q.normalize();
}
export function constrainSurfaceView(view,normal,forward,minDot=.10){
 const aim=V(0,0,-1).applyQuaternion(view),dot=aim.dot(normal);
 if(dot>=minDot)return view;
 const tangent=aim.clone().addScaledVector(normal,-dot);
 if(tangent.lengthSq()<.055||tangent.dot(forward)<-.2)tangent.copy(forward);
 aim.copy(tangent.normalize()).multiplyScalar(Math.sqrt(1-minDot*minDot)).addScaledVector(normal,minDot);
 const up=UP.clone().applyQuaternion(view),right=aim.clone().cross(up);
 if(right.lengthSq()<.01)right.copy(forward).cross(normal);
 right.normalize();const newUp=right.clone().cross(aim).normalize();
 return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,newUp,aim.negate()));
}
export function surfaceFootFrame(s){
 const n=s.normal.clone(),f=projectedForward(n,V(0,0,-1)),r=f.clone().cross(n).normalize();
 const origin=s.normal.clone().multiplyScalar(s.point.dot(s.normal));
 const toLocal=p=>{const d=p.clone().sub(origin);return V(r.dot(d),n.dot(d),-f.dot(d));};
 const toWorld=p=>origin.clone().addScaledVector(r,p.x).addScaledVector(n,p.y).addScaledVector(f,-p.z);
 const sample=(x,z)=>{const p=toWorld(V(x,0,z));return faceContains(s.box,p,n,.002)&&exposed(s.box,p,n)?0:null;};
 const facing=s.visualForward||s.forward,heading=Math.atan2(-facing.dot(r),facing.dot(f));
 return {key:s.box.index+':'+n.toArray().join(','),toLocal,toWorld,sample,heading};
}

// Keep world horizon upright instead of inheriting the insect's body roll.
// Near vertical, bias the look outward from the wall to keep landmarks visible.
export function uprightSurfaceAim(s,pitch){
 // Wall climbing keeps a view into the room instead of staring at
 // the ceiling. Looking around rotates toward the side of the wall,
 // not through it; looking down never flips the yaw by 180 degrees.
 if(Math.abs(s.normal.y)<.5){
  const horizontal=s.normal.clone().applyAxisAngle(UP,s.wallLookYaw||0).normalize();
  const elevation=THREE.MathUtils.clamp(pitch*.80+s.forward.y*.16,-.62,.62);
  return horizontal.multiplyScalar(Math.cos(elevation)).addScaledVector(UP,Math.sin(elevation));
 }
 const look=surfaceCameraDirection(s,pitch);
 const maxY=Math.sin(Math.PI*50/180),y=THREE.MathUtils.clamp(look.y,-maxY,maxY);
 let horizontal=V(look.x,0,look.z);
 if(horizontal.lengthSq()<.015){horizontal=V(s.normal.x,0,s.normal.z);if(horizontal.lengthSq()<.015)horizontal=V(s.forward.x,0,s.forward.z);}
 if(horizontal.lengthSq()<.001)horizontal.set(0,0,-1);
 return horizontal.normalize().multiplyScalar(Math.sqrt(1-y*y)).addScaledVector(UP,y);
}
export function uprightSurfaceQuaternion(s,pitch){
 const aim=uprightSurfaceAim(s,pitch);
 return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(),aim,UP));
}
export function smoothSurfaceView(previous,desired,dt,mobile=false){
 const limit=(mobile?105:145)*Math.PI/180*Math.max(dt,0);
 const angle=previous.angleTo(desired),step=Math.min(limit,angle*(1-Math.exp(-Math.max(0,dt)*9)));
 return previous.clone().rotateTowards(desired,step);
}
export function sameSurfaceGesture(entry,move){
 const a=Math.hypot(entry?.x||0,entry?.y||0),b=Math.hypot(move.x,move.y);
 return a>.12&&b>.12&&(entry.x*move.x+entry.y*move.y)/(a*b)>.70;
}
// Continue the same stick gesture from a wall onto the floor. The body
// now faces away from the wall; remapping only the held gesture prevents
// the old downward input from immediately walking back into the wall.
export function floorExitMove(exit,move){
 if(!sameSurfaceGesture(exit,move))return move;
 return {x:0,y:Math.min(1,Math.hypot(move.x,move.y))};
}
export function screenSurfaceMove(s,move,view,external=false){
 // Hold the same tangent input across a corner while the view catches up.
 // Releasing or changing direction ends the handoff immediately.
 const prior=s.screenGesture;
 if(prior&&!sameSurfaceGesture(prior.raw,move))s.screenContinuation=null;
 else if(prior&&prior.normal.dot(s.normal)<.5)s.screenContinuation={raw:prior.raw,local:prior.local};
 const remember=local=>{s.screenGesture={raw:{...move},normal:s.normal.clone(),local:{...local}};return local;};
 if(s.screenContinuation&&sameSurfaceGesture(s.screenContinuation.raw,move)){
  const c=s.screenContinuation,scale=Math.min(1,Math.hypot(move.x,move.y))/Math.max(.001,Math.hypot(c.raw.x,c.raw.y));
  return remember({x:c.local.x*scale,y:c.local.y*scale});
 }
 return remember(mapScreenSurfaceMove(s,move,view,external));
}
function mapScreenSurfaceMove(s,move,view,external){
 // A continuous gesture follows the transported body forward over the edge.
 // Once released, a fresh gesture follows the camera the player actually sees.
 const heldEntry=s.entryMove&&sameSurfaceGesture(s.entryMove,move);
 if(s.entryMove&&!heldEntry)s.entryMove=null;
 if(heldEntry){move={x:0,y:Math.min(1,Math.hypot(move.x,move.y))};if(Math.abs(s.normal.y)>.5)return move;}
 const r=s.forward.clone().cross(s.normal).normalize();
 if(Math.abs(s.normal.y)<.5){
  // Screen up always climbs; screen right is wall-tangent.
  const right=s.normal.clone().cross(UP).normalize().multiplyScalar(external?-1:1);
  const d=UP.clone().multiplyScalar(move.y).addScaledVector(right,move.x);
  return {x:d.dot(r),y:d.dot(s.forward)};
 }
 // A horizontal face can be reached while the view is still rotating.
 // Use the rendered view, not the destination heading/camera target.
 const f=V(0,0,-1).applyQuaternion(view);f.y=0;
 if(f.lengthSq()<.01){const right=V(1,0,0).applyQuaternion(view);right.y=0;f.copy(UP).cross(right);}
 if(f.lengthSq()<.001)f.copy(s.forward);f.normalize();
 const right=f.clone().cross(UP).normalize();
 const d=f.multiplyScalar(move.y).addScaledVector(right,move.x);
 return {x:d.dot(r),y:d.dot(s.forward)};
}
export function surfaceEyePosition(s,previous,dt){
 const clear=p=>validRoom(p)&&!boxes.some(b=>inside(p,b,EPS));
 const eye=surfacePosition(s,.022).addScaledVector(s.forward,.003);
 const safe=clear(eye)?eye:surfacePosition(s,.022);
 const motion=previous.clone().sub(safe);
 const lag=Math.min(.026,motion.length()*Math.exp(-Math.max(0,dt)*20));
 const candidate=motion.lengthSq()>1e-9?safe.clone().addScaledVector(motion.normalize(),lag):safe;
 return clear(candidate)?candidate:safe;
}

export const WALL_LOOK_LIMIT=Math.PI*55/180;
export function turnWallLook(s,delta){
 s.wallLookYaw=THREE.MathUtils.clamp((s.wallLookYaw||0)+delta,-WALL_LOOK_LIMIT,WALL_LOOK_LIMIT);
 return s.wallLookYaw;
}

// Restrict the camera boom to the same solid geometry as the crawler.
export function clearCrawlCamera(anchor,desired){
 const target=desired.clone();target.x=THREE.MathUtils.clamp(target.x,HOUSE.minX+.018,HOUSE.maxX-.018);
 target.y=THREE.MathUtils.clamp(target.y,.018,HOUSE.height-.018);
 target.z=THREE.MathUtils.clamp(target.z,-ROOM.depth*.5+.018,ROOM.depth*.5-.018);
 const d=target.clone().sub(anchor),length=d.length();if(length<.001)return target;
 d.divideScalar(length);let nearest=length;
 for(const b of boxes){const h=hitBox(anchor,d,b,length);if(h)nearest=Math.min(nearest,Math.max(0,h.distance-.016));}
 return anchor.clone().addScaledVector(d,nearest);
}
