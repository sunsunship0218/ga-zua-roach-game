import * as THREE from './vendor/three.module.min.js';
import {clearCrawlCamera,surfacePosition} from './surface-crawl.js';
import {FURNITURE} from './collision.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),UP=V(0,1,0);
const clamp=THREE.MathUtils.clamp;
// A compact local third-person boom: no cutaway walls or overview camera.
export function crawlCameraPose(s,aspect,pitch=0,preferred=0){
 const n=s.normal,wall=Math.abs(n.y)<.5,portrait=aspect<.9;
 const focus=surfacePosition(s,.014);let anchor=surfacePosition(s,.027);
 const angle=s.wallLookYaw||0,tilt=clamp(pitch,-.65,.7);
 const distance=portrait?.28:.23;
 let offset;
 if(wall){
  const direction=n.clone().applyAxisAngle(UP,angle);
  offset=direction.multiplyScalar(distance).addScaledVector(UP,.055+tilt*.12);
 }else{
  const back=s.forward.clone().negate().applyAxisAngle(UP,angle);
  offset=back.multiplyScalar(distance*.80).addScaledVector(n,.16+tilt*.08);
 }
 const fov=portrait?76:58;
 const body=surfacePosition(s);
 const usable=p=>!FURNITURE.some(b=>Math.abs(p.x-b.x)<b.hw-.001&&Math.abs(p.z-b.z)<b.hd-.001&&p.y>b.bottom+.001&&p.y<b.top-.001);
 // Near a parallel cabinet/wall, the usual 27 mm ray origin can itself lie
 // inside the opposite obstruction. Use a smaller still-exposed offset.
 if(wall&&!usable(anchor)){
  for(const depth of [.015,.009,.003]){const open=surfacePosition(s,depth);if(usable(open)){anchor=open;break;}}
 }
 const primary=clearCrawlCamera(anchor,focus.clone().add(offset));
 const result=(position,orbit=0)=>({position,focus,anchor,fov,orbit});
 // Keep the nominal upright view in open space. In a tight parallel gap,
 // look obliquely along the exposed wall instead of collapsing to near-FPS.
 // Retain a usable alternate until the nominal boom is genuinely clear.
 const nominalLength=primary.distanceTo(body);
 if(!wall||nominalLength>=(preferred ? .18 : .12))return result(primary);
 const tangent=n.clone().cross(UP).normalize();
 const options=[
  tangent.clone().multiplyScalar(distance*.94).addScaledVector(n,.045).addScaledVector(UP,.045+tilt*.05),
  tangent.clone().multiplyScalar(-distance*.94).addScaledVector(n,.045).addScaledVector(UP,.045+tilt*.05),
  tangent.clone().multiplyScalar(distance*.96).addScaledVector(n,.018),
  tangent.clone().multiplyScalar(-distance*.96).addScaledVector(n,.018),
  UP.clone().multiplyScalar(distance*.90).addScaledVector(n,.027),
  UP.clone().multiplyScalar(-distance*.90).addScaledVector(n,.027)
 ];
 const probe=i=>clearCrawlCamera(anchor,focus.clone().add(options[i-1]));
 let best=primary,bestLength=nominalLength,bestOrbit=0;
 // Stable fallback side between frames, and early-out once it frames enough.
 if(preferred>=1&&preferred<=options.length){
  const p=probe(preferred),d=p.distanceTo(body);
  if(usable(p)&&d>=.14)return result(p,preferred);
  if(usable(p)&&d>bestLength+.015){best=p;bestLength=d;bestOrbit=preferred;}
 }
 // Index signs are fixed: looking across zero cannot flip a retained boom.
 const order=angle>0?[2,1,4,3,5,6]:[1,2,3,4,5,6];
 for(const i of order){
  if(i===preferred)continue;
  const p=probe(i),d=p.distanceTo(body);
  if(!usable(p))continue;
  if(d>=.18)return result(p,i);
  if(d>bestLength+.015){best=p;bestLength=d;bestOrbit=i;}
 }
 return result(best,bestOrbit);
}
// Bound the transition in position, keep an upright horizon and avoid
// taking control of yaw/heading. Follow moving contacts without long lag.
export function createCrawlCamera(){
 let weight=0,previous=null,previousFocus=null,exitOffset=null,orbit=0;
 return {
  reset(){weight=0;previous=null;previousFocus=null;exitOffset=null;orbit=0;},
  tick(dt,s,aspect,pitch,basePosition,baseQuaternion){
   const target=s?1:0,a=1-Math.exp(-Math.max(0,dt)*13);
   weight+=(target-weight)*a;
   if(!s&&weight<.015){weight=0;previous=null;previousFocus=null;orbit=0;return null;}
   if(s){
    exitOffset=null;
    const pose=crawlCameraPose(s,aspect,pitch,orbit);orbit=pose.orbit;
    // Smooth only the boom's relative offset. Following the moving contact
    // exactly avoids pitch/zoom pumping whenever crawl speed or dt changes.
    const start=previous&&previousFocus?previous.clone().add(pose.focus).sub(previousFocus):basePosition;
    const candidate=start.clone().lerp(pose.position,a);
    const lag=candidate.clone().sub(pose.position);
    if(lag.length()>.09)candidate.copy(pose.position).add(lag.setLength(.09));
    let position=clearCrawlCamera(pose.anchor,candidate);
    // If the interpolation itself crosses the obstacle, use the already
    // collision-checked alternate rather than a one-frame lens collapse.
    if(pose.orbit&&position.distanceTo(pose.focus)<.075&&pose.position.distanceTo(pose.focus)>.14)position=pose.position.clone();
    // When the boom is blocked, still frame the real insect from free space.
    // A shortened boom may be only centimetres long at a concave corner.
    // Aim closer to the physical body and scale the vertical-view bias
    // with boom length; a fixed 25 mm bias can point away from the roach.
    const close=1-THREE.MathUtils.smoothstep(position.distanceTo(pose.focus),.025,.09);
    const focus=pose.focus.clone().lerp(surfacePosition(s),close);
    let aim=focus.sub(position);
    if(aim.lengthSq()<.00001)aim.copy(s.normal).negate();
    if(Math.abs(aim.clone().normalize().y)>.98)aim.addScaledVector(s.forward,aim.length()*.08);
    const quaternion=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(),aim,UP));
    previous=position.clone();previousFocus=pose.focus.clone();
    return {position,quaternion,fov:pose.fov,external:true,weight};
   }
   orbit=0;
   // Exit towards the original FPS, shortening the boom through free space.
   if(!exitOffset){exitOffset=previous.clone().sub(basePosition);if(exitOffset.length()>.06)exitOffset.setLength(.06);}
   exitOffset.multiplyScalar(1-a);
   const position=clearCrawlCamera(basePosition,basePosition.clone().add(exitOffset));
   return {position,quaternion:baseQuaternion,fov:null,external:false,weight};
  }
 };
}

// Keep the target within the visible cone during surface changes. A very
// large reframe is preferable to a long forced orbit looking at empty space.
export function frameCrawlOrientation(previous,target,dt,aspect){
 const angle=previous.angleTo(target),margin=(aspect<.9?.09:.16);
 const step=Math.min(angle,Math.max(angle-margin,angle*(1-Math.exp(-dt*14))));
 const blended=previous.clone().rotateTowards(target,step);
 const aim=V(0,0,-1).applyQuaternion(blended);
 return {quaternion:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(),aim,UP)),dip:angle>1.05?.42:0};
}

// A large gameplay-view reversal is a cut, not an object orbit: sweeping
// a macro camera through walls makes players dizzy and loses the character.
// Fade from the last safe rendered pose, cut only while fully covered, and
// reveal the live destination. Simulation/input never pause for this shot.
export function createCrawlViewTransition(){
 const OUT=.09,IN=.16,ANGLE=40*Math.PI/180;
 let phase=null,elapsed=0,held=null,opacity=0,startOpacity=0;
 const reset=()=>{phase=null;elapsed=0;held=null;opacity=startOpacity=0;};
 const smooth=t=>{const x=clamp(t,0,1);return x*x*(3-2*x);};
 return {
  reset,
  tick(dt,previous,target,enabled=true){
   if(!enabled){reset();return {pose:target,opacity:0};}
   dt=Math.max(0,dt);
   const reverse=previous.external!==target.external&&previous.quaternion.angleTo(target.quaternion)>ANGLE;
   if(phase!=='out'&&reverse){
    held=previous;phase='out';elapsed=0;startOpacity=opacity;
    // Keep at least one rendered frame at the original pose even on a slow phone.
    elapsed=Math.min(dt,OUT*.5);
    opacity=startOpacity+(1-startOpacity)*smooth(elapsed/OUT);
    return {pose:held,opacity};
   }
   if(phase==='out'){
    elapsed+=dt;
    if(elapsed<OUT){opacity=startOpacity+(1-startOpacity)*smooth(elapsed/OUT);return {pose:held,opacity};}
    phase='in';elapsed=0;held=null;opacity=1;
    return {pose:target,opacity};
   }
   if(phase==='in'){
    elapsed+=dt;opacity=1-smooth(elapsed/IN);
    if(elapsed>=IN)reset();
   }
   return {pose:target,opacity};
  }
 };
}
