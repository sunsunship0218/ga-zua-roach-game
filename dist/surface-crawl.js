import * as THREE from './vendor/three.module.min.js';
import {FURNITURE,BODY_RADIUS,ROOM_MIN_X,ROOM_LIMIT_X,ROOM_LIMIT_Z} from './collision.js';
// Crawling is constrained to the exposed faces of actual collision parts.
// No additional gravity or rigidbody: contact, tangent and normal are explicit.
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),UP=V(0,1,0),AXES=['x','y','z'];
const EPS=.0008,PROBE=.002;
const boxes=FURNITURE.map((b,index)=>({...b,index,min:V(b.x-b.hw,b.bottom,b.z-b.hd),max:V(b.x+b.hw,b.top,b.z+b.hd)}));
const walkable=b=>b.material!=='wall'&&!b.id.startsWith('nest-');
const inside=(p,b,eps=0)=>AXES.every(a=>p[a]>b.min[a]+eps&&p[a]<b.max[a]-eps);
const validRoom=p=>p.x>=ROOM_MIN_X-.04&&p.x<=ROOM_LIMIT_X+.04&&Math.abs(p.z)<=ROOM_LIMIT_Z+.04&&p.y>=-EPS;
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
 const origin=position.clone().add(V(0,airborne?.012:.009,0));const h=ray(origin,d,len+BODY_RADIUS+.016);
 if(!h||!walkable(h.box)||Math.abs(h.normal.y)>.1||d.dot(h.normal)>-.34)return null;
 return {box:h.box,normal:h.normal,point:h.point,forward:projectedForward(h.normal,UP),speed:0};
}
export function topContact(position,forward){
 const n=UP.clone();const b=boxes.find(o=>walkable(o)&&faceContains(o,position,n,.004)&&exposed(o,position,n));
 return b?{box:b,normal:n,point:snap(b,position,n),forward:projectedForward(n,forward),speed:0}:null;
}
export function surfaceBasis(state){const n=state.normal.clone(),f=state.forward.clone(),r=f.clone().cross(n).normalize();return {normal:n,forward:f,right:r,quaternion:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r,n,f.clone().negate()))};}
export function surfacePosition(s,offset=.006){return s.point.clone().addScaledVector(s.normal,offset);}
function transition(s,b,p,n){const q=rotationBetweenSurfaces(s.normal,n);s.forward.applyQuaternion(q).normalize();s.normal.copy(n);s.point.copy(snap(b,p,n));s.box=b;return q;}
function edgeAhead(s,d){const axis=faceAxis(s.normal);let t=Infinity,next=null;for(const a of AXES){if(a===axis||Math.abs(d[a])<1e-8)continue;const sign=Math.sign(d[a]),v=((sign>0?s.box.max[a]:s.box.min[a])-s.point[a])/d[a];if(v<t){t=Math.max(0,v);next=normalAt(a,sign);}}return {distance:t,normal:next};}
// A fixed, short spatial step handles both outside and inside corners. The
// nearest exposed surface wins; common coplanar seams do not flip the body.
export function stepSurface(s,{move,turn=0,sprint=false,dt=0}){
 s.forward.applyAxisAngle(s.normal,turn).normalize();const input=Math.min(1,Math.hypot(move.x,move.y));
 s.speed+=(input*(sprint?1.08:.67)-s.speed)*(1-Math.exp(-dt*(input?14:22)));
 if(input<.075||s.speed<.008)return {distance:0,detached:false};
 let d=s.forward.clone().multiplyScalar(move.y).addScaledVector(s.forward.clone().cross(s.normal),move.x).normalize();
 let remain=s.speed*dt,traveled=0;
 for(let i=0;i<64&&remain>1e-6;i++){
  const step=Math.min(remain,.008),edge=edgeAhead(s,d),origin=s.point.clone().addScaledVector(s.normal,PROBE),h=ray(origin,d,step,s.box);
  if(h&&h.distance<=edge.distance+PROBE&&h.normal.dot(d)<-.3){
   if(!walkable(h.box))return {distance:traveled,detached:false};
   const moved=Math.max(0,h.distance);traveled+=moved;remain-=moved;
   d.applyQuaternion(transition(s,h.box,h.point,h.normal)).normalize();remain=Math.max(0,remain-.0001);continue;
  }
  if(edge.distance>step){s.point.addScaledVector(d,step);traveled+=step;remain-=step;continue;}
  s.point.addScaledVector(d,edge.distance);traveled+=edge.distance;remain-=edge.distance;
  if(s.point.y<=EPS&&edge.normal.y<-.5)return {distance:traveled,detached:true,position:s.point.clone().addScaledVector(s.normal,BODY_RADIUS+.004),forward:projectedForward(UP,s.forward.clone().applyQuaternion(rotationBetweenSurfaces(s.normal,UP)))};
  const seam=s.point.clone().addScaledVector(d,PROBE),neighbor=boxes.find(b=>b!==s.box&&walkable(b)&&faceContains(b,seam,s.normal,.001)&&exposed(b,seam,s.normal));
  if(neighbor){s.box=neighbor;s.point.copy(snap(neighbor,seam,s.normal));remain=Math.max(0,remain-PROBE);continue;}
  if(!exposed(s.box,s.point,edge.normal)||!validRoom(s.point.clone().addScaledVector(edge.normal,BODY_RADIUS)))return {distance:traveled,detached:false};
  d.applyQuaternion(transition(s,s.box,s.point,edge.normal)).normalize();remain=Math.max(0,remain-.0001);
 }
 return {distance:traveled,detached:false};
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
 const heading=Math.atan2(-s.forward.dot(r),s.forward.dot(f));
 return {key:s.box.index+':'+n.toArray().join(','),toLocal,toWorld,sample,heading};
}
