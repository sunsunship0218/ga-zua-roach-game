import * as THREE from './vendor/three.module.min.js';
import {FURNITURE,ROOM_MIN_X,ROOM_LIMIT_X,ROOM_LIMIT_Z} from './collision.js';

export const TRIPODS=[['frL','midR','backL'],['frR','midL','backR']];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>x*x*(3-2*x);
const mod=x=>((x%1)+1)%1;

// Foot-specific surface height, rather than the player's expanded collision
// radius. A falling or out-of-reach target is not snapped to the floor below.
export function footSupport(x,z,bodyFloor,reach=.015){
 if(x<ROOM_MIN_X-.015||x>ROOM_LIMIT_X+.015||Math.abs(z)>ROOM_LIMIT_Z+.015)return null;
 let floor=0;
 for(const p of FURNITURE){
  if(Math.abs(x-p.x)>p.hw||Math.abs(z-p.z)>p.hd)continue;
  if(p.top<=bodyFloor+reach)floor=Math.max(floor,p.top);
  else if(p.bottom<bodyFloor+.005)return null;
 }
 return Math.abs(floor-bodyFloor)<=reach?floor:null;
}

// Original implementation: closed-form two-bone and FABRIK multi-joint IK.
// All target and joint coordinates are in one world-space coordinate system.
export function solveLegPositions(rest,target){
 const points=rest.map(p=>p.clone()),root=points[0].clone(),lengths=[];
 for(let i=1;i<points.length;i++)lengths.push(points[i].distanceTo(points[i-1]));
 const total=lengths.reduce((a,b)=>a+b,0),dir=target.clone().sub(root),d0=dir.length();
 if(d0<1e-8)return points;
 dir.multiplyScalar(1/d0);
 const dist=clamp(d0,.000001,total*.998),goal=root.clone().addScaledVector(dir,dist);
 if(lengths.length===2){
  const [a,b]=lengths,d=clamp(dist,Math.abs(a-b)+total*.001,total*.998);
  const axial=(a*a+d*d-b*b)/(2*d),perp=Math.sqrt(Math.max(0,a*a-axial*axial));
  const pole=rest[1].clone().sub(root).addScaledVector(dir,-rest[1].clone().sub(root).dot(dir));
  if(pole.lengthSq()<1e-12)pole.set(0,1,0).addScaledVector(dir,-dir.y);
  if(pole.lengthSq()<1e-12)pole.set(1,0,0);
  points[1].copy(root).addScaledVector(dir,axial).addScaledVector(pole.normalize(),perp);
  points[2].copy(root).addScaledVector(dir,d);
 }else{
  for(let k=0;k<14;k++){
   points[points.length-1].copy(goal);
   for(let i=points.length-2;i>=0;i--){const d=points[i].clone().sub(points[i+1]).normalize();points[i].copy(points[i+1]).addScaledVector(d,lengths[i]);}
   points[0].copy(root);
   for(let i=1;i<points.length;i++){const d=points[i].clone().sub(points[i-1]).normalize();points[i].copy(points[i-1]).addScaledVector(d,lengths[i-1]);}
   if(points.at(-1).distanceTo(goal)<total*.002)break;
  }
 }
 return points;
}

// World-space planted-foot scheduler. Tripods are offset by half a cycle;
// more duty overlap at low speeds, larger strides at escape speeds.
export function createTripodPlanner(){
 let phase=.48,previous=null,settle=0,previousFrame=null;
 const states=new Map();
 function reset(){phase=.48;previous=null;previousFrame=null;settle=0;states.clear();}
 function step(dt,{legs,position,heading=0,speed=0,flying=false,bodyFloor=0,grounded=true,sampleSurface=footSupport}){
  const output=new Map();
  const prev=previous,travel=prev?position.clone().sub(prev.position):new THREE.Vector3();
  const turn=prev?Math.atan2(Math.sin(heading-prev.heading),Math.cos(heading-prev.heading)):0;
  const moved=Math.hypot(travel.x,travel.z);
  const moving=grounded&&(moved>1e-5||Math.abs(turn)>.004);
  previous={position:position.clone(),heading};
  if(flying||!grounded){states.clear();settle=0;phase=.48;return output;}
  const shortest=Math.min(...legs.map(l=>l.reach));
  const stride=shortest*(1.32+1.50*clamp(speed/1.15,0,1)),swing=.34+.12*clamp(speed/.70,0,1);
  const cycleTime=stride/Math.max(.035,speed);
  const oldPhase=phase;
  if(moving){phase+=(moved+Math.abs(turn)*.012)/stride;settle=0;}
  else settle=clamp(settle+dt/.075,0,1);
  const velocity=dt>0?travel.clone().multiplyScalar(1/dt):new THREE.Vector3();velocity.y=0;
  for(const leg of legs){
   const group=TRIPODS[0].includes(leg.id)?0:1;
   const neutral=leg.neutral.clone(),surface=(x,z)=>sampleSurface(x,z,bodyFloor,leg.reach*.52);
   const ground=point=>{
    const y=surface(point.x,point.z);
    point.y=(y===null?bodyFloor:y)+leg.soleOffset;return point;
   };
   const reachable=(point,hip=leg.hip)=>{
    ground(point);
    const span=Math.sqrt(Math.max(1e-12,(leg.reach*.92)**2-(point.y-hip.y)**2));
    const dx=point.x-hip.x,dz=point.z-hip.z,d=Math.hypot(dx,dz);
    if(d>span){point.x=hip.x+dx*span/d;point.z=hip.z+dz*span/d;ground(point);}
    return point;
   };
   function landing(swingTime=0){
    // Predict where the hip will be at touchdown, not where it was at
    // liftoff. A stance lead offsets the body's following half-step.
    const future=velocity.clone().multiplyScalar(swingTime);
    const lead=velocity.clone().multiplyScalar(cycleTime*.26);lead.clampLength(0,leg.reach*.47);
    const predictedHip=leg.hip.clone().add(future);
    const p=neutral.clone().add(future).add(lead);
    if(surface(p.x,p.z)===null){
     p.copy(neutral);
     // A foothold over the edge is pulled toward the supported body, not
     // allowed to reach through a wall or drop meters beneath the insect.
     for(let i=0;i<5&&surface(p.x,p.z)===null;i++)p.lerp(position,.25);
    }
    return reachable(p,predictedHip);
   }
   let state=states.get(leg.id);
   if(!state){const anchor=reachable(neutral.clone());state={point:anchor.clone(),from:anchor.clone(),to:anchor.clone(),swing:false,emergency:0,emergencyDuration:0};states.set(leg.id,state);}
   let landed=null;const local=mod(phase+group*.5);
   const swingNow=local<swing;
   if(moving){
    const crossed=Math.floor(phase+group*.5)!==Math.floor(oldPhase+group*.5);
    if(swingNow&&(!state.swing||crossed)&&!state.emergency){
     state.from.copy(state.point);state.to.copy(landing(Math.max(dt,(swing-local)*cycleTime)));state.swing=true;
    }
    if(state.emergency>0){
     const duration=state.emergencyDuration;
     state.emergency+=dt/duration;const u=clamp(state.emergency,0,1);
     state.point.copy(state.from).lerp(state.to,smooth(u));state.point.y+=Math.sin(Math.PI*u)*clamp(leg.reach*.12,.001,.003);
     if(u>=1){state.point.copy(state.to);landed=state.point.clone();state.emergency=0;state.swing=false;}
    }else if(state.swing&&swingNow){
     const u=clamp(local/swing,0,1);
     state.point.copy(state.from).lerp(state.to,smooth(u));
     state.point.y+=Math.sin(Math.PI*u)*clamp(leg.reach*.15,.0012,.004);
    }else if(state.swing){state.point.copy(state.to);landed=state.point.clone();state.swing=false;}
    // If the body outruns a stance anchor, start a real swing instead of
    // teleporting a planted foot. The skeleton remains length-constrained.
    if(!state.swing&&state.point.distanceTo(leg.hip)>leg.reach*.97){
     state.from.copy(state.point);state.emergencyDuration=clamp(leg.reach/Math.max(.1,speed)*.52,.008,.045);state.to.copy(landing(state.emergencyDuration));state.swing=true;state.emergency=.0001;
    }
   }else if(state.swing){
    const end=ground(state.point.clone());state.point.y=THREE.MathUtils.lerp(state.point.y,end.y,settle);
    if(settle>=1){state.point.copy(end);landed=state.point.clone();state.swing=false;state.emergency=0;}
   }
   output.set(leg.id,{target:state.point.clone(),swing:state.swing,group,landed});
  }
  return output;
 }
 // The front legs are only about 8.5 mm long at game scale. At 30 FPS
 // the body travels several leg lengths per rendered frame. Advance the
 // same world-anchored planner in spatially bounded substeps so swing and
 // touchdown cannot skip whole cycles. Render only the final solved pose.
 function tick(dt,frame){
  const now={...frame,heading:frame.heading||0,bodyFloor:frame.bodyFloor||0};
  const old=previousFrame;
  previousFrame=now;
  if(!old||!(dt>0)||now.flying||now.grounded===false||old.flying||old.grounded===false)return step(dt,now);
  const distance=Math.hypot(now.position.x-old.position.x,now.position.z-old.position.z);
  const turn=Math.atan2(Math.sin(now.heading-old.heading),Math.cos(now.heading-old.heading));
  if(distance<1e-5&&Math.abs(turn)<.004)return step(dt,now);
  const shortest=Math.min(...now.legs.map(l=>l.reach));
  const count=clamp(Math.ceil(Math.max(dt*240,(distance+Math.abs(turn)*.012)/(shortest*.22))),1,64);
  let result;const landed=new Map();
  for(let i=1;i<=count;i++){
   const u=i/count;
   const legs=now.legs.map((l,j)=>({...l,hip:old.legs[j].hip.clone().lerp(l.hip,u),neutral:old.legs[j].neutral.clone().lerp(l.neutral,u)}));
   result=step(dt/count,{...now,legs,position:old.position.clone().lerp(now.position,u),heading:old.heading+turn*u,bodyFloor:THREE.MathUtils.lerp(old.bodyFloor,now.bodyFloor,u)});
   for(const [id,leg] of result)if(leg.landed)landed.set(id,leg.landed);
  }
  for(const [id,point] of landed)result.get(id).landed=point;
  return result;
 }
 return {tick,reset,get phase(){return phase;},get states(){return states;}};
}
