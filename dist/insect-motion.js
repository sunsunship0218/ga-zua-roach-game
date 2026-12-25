import {FURNITURE,ROOM_MIN_X,ROOM_LIMIT_X,ROOM_LIMIT_Z} from './collision.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mix=(a,b,dt,hz)=>a+(b-a)*(1-Math.exp(-dt*hz));
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const approach=(a,b,d)=>a+clamp(b-a,-d,d);
export const LAUNCH_PREP=.085;

// On a fresh movement input the insect darts, settles into a steady crawl,
// and brakes quickly on release. The camera is still entirely player driven.
export function createGroundMotor(){
 let previousActive=false,burst=0,previousDirection=null;
 function reset(){previousActive=false;burst=0;previousDirection=null;}
 function tick(dt,{vx=0,vz=0,move={x:0,y:0},yaw=0,sprint=false,preparing=false}={}){
  const len=Math.min(1,Math.hypot(move.x,move.y)),active=len>.075;
  const ca=Math.cos(yaw),sa=Math.sin(yaw),d=Math.max(.001,Math.hypot(move.x,move.y));
  const x=(ca*move.x-sa*move.y)/d,z=(-ca*move.y-sa*move.x)/d;
  const angle=Math.atan2(-x,-z),turn=previousDirection===null?0:Math.abs(delta(angle,previousDirection));
  if(active&&(!previousActive||turn>1.1&&Math.hypot(vx,vz)<.35))burst=.18;
  if(!active)burst=0;
  const pulse=active?Math.sin(Math.PI*.5*clamp(burst/.18,0,1)):0;
  const top=(sprint?1.10:.68)+pulse*(sprint?.18:.24);
  const target=active?top*len*(preparing?.60:1):0;
  const tx=x*target,tz=z*target;
  const accel=active?(turn>1.1?15:11+7*pulse):20;
  const dx=tx-vx,dz=tz-vz,change=Math.hypot(dx,dz),amount=Math.min(1,accel*Math.max(0,dt)/Math.max(change,1e-6));
  let nx=vx+dx*amount,nz=vz+dz*amount;
  if(!active&&Math.hypot(nx,nz)<.014)nx=nz=0;
  if(dt>0){previousActive=active;if(active)previousDirection=angle;burst=Math.max(0,burst-dt);}
  return {x:nx,z:nz,burst:pulse,moving:active};
 }
 return {tick,reset};
}

function rayBox(x,y,z,dx,dz,b,range){
 if(y<b.bottom-.003||y>b.top+.003)return Infinity;
 let lo=0,hi=range;
 for(const [p,d,c,h] of [[x,dx,b.x,b.hw],[z,dz,b.z,b.hd]]){
  if(Math.abs(d)<1e-8){if(Math.abs(p-c)>h)return Infinity;continue;}
  let a=(c-h-p)/d,b1=(c+h-p)/d;if(a>b1)[a,b1]=[b1,a];
  lo=Math.max(lo,a);hi=Math.min(hi,b1);if(lo>hi)return Infinity;
 }
 return lo;
}
export function antennaProbe({x,z,y,yaw,side,range=.060}){
 const heading=yaw-side*.52,dx=-Math.sin(heading),dz=-Math.cos(heading);
 // Socket is just ahead of the physical roach body on its own side.
 const sx=x-.012*Math.sin(yaw)+side*.004*Math.cos(yaw);
 const sz=z-.012*Math.cos(yaw)-side*.004*Math.sin(yaw),sy=y+.020;
 let hit=Infinity;
 // Actual level AABBs include small desk/chair legs, not just NPC obstacles.
 for(const box of FURNITURE)hit=Math.min(hit,rayBox(sx,sy,sz,dx,dz,box,range));
 if(dx>1e-6)hit=Math.min(hit,(ROOM_LIMIT_X+.015-sx)/dx);
 else if(dx< -1e-6)hit=Math.min(hit,(ROOM_MIN_X-.015-sx)/dx);
 if(dz>1e-6)hit=Math.min(hit,(ROOM_LIMIT_Z+.015-sz)/dz);
 else if(dz< -1e-6)hit=Math.min(hit,(-ROOM_LIMIT_Z-.015-sz)/dz);
 const distance=clamp(hit,0,range);
 return {distance,contact:clamp((range-distance)/(range*.75),0,1),side};
}

// Perception, posture and step audio are fueled by distance actually traveled.
// Body texture/pose moves slightly, not a forced first-person camera shake.
export function createGroundSense(){
 let left=0,right=0,phase=0,lastContact=-1e9,previousHeading=null,headTurn=0,headPitch=0,clock=0,previousSpeed=0,bodyBob=0;
 function reset(){left=right=phase=headTurn=headPitch=clock=previousSpeed=bodyBob=0;lastContact=-1e9;previousHeading=null;}
 function tick(dt,{x,z,y,yaw,speed=0,distance=0,surface=false,flying=false,prep=0,flightAge=99,enabled=true}){
  if(dt>0)clock+=dt;
  const lp=flying||surface?0:antennaProbe({x,z,y,yaw,side:-1}).contact,rp=flying||surface?0:antennaProbe({x,z,y,yaw,side:1}).contact;
  left=mix(left,lp,dt,lp>left?30:12);right=mix(right,rp,dt,rp>right?30:12);
  const turning=previousHeading===null||dt<=0?0:clamp(delta(yaw,previousHeading)/dt,-6,6);
  const accel=dt>0?clamp((speed-previousSpeed)/dt,-15,15):0;
  if(dt>0){previousHeading=yaw;previousSpeed=speed;}
  const mobileSafe=enabled?1:0;
  headTurn=mix(headTurn,flying?0:clamp(-turning*.009,-.045,.045)*mobileSafe,dt,14);
  headPitch=mix(headPitch,flying?0:clamp(-accel*.0035,-.035,.035)*mobileSafe,dt,16);
  let step=null;
  const moving=!flying&&distance>1e-6;
  if(moving){
   // A cycle is one alternation of the two tripod groups, about 3–6cm.
   // Speed grows via stride as well as cadence; no audio while blocked.
   const stride=.030+.029*clamp(speed/1.15,0,1);
   const old=phase;phase+=distance/stride;
   const count=Math.floor(phase*2)-Math.floor(old*2);
   if(count>0&&clock-lastContact>.055){
    step={side:Math.floor(phase*2)%2?1:-1,speed};lastContact=clock;
   }
  }
  const gait=moving?clamp(speed/.65,0,1):0;
  const oscillation=Math.sin(phase*Math.PI*2),alternating=Math.cos(phase*Math.PI*2);
  // Leg contacts supply the gait; the thorax follows a small damped response
  // rather than reproducing a full high-frequency sine at each render frame.
  bodyBob=mix(bodyBob,.00045*oscillation*gait*mobileSafe,dt,12);
  const prePitch=.16*prep*Math.sin(Math.PI*.7*prep),preCompress=-.0011*Math.sin(Math.PI*prep);
  const launch=flying&&flightAge<.30?Math.exp(-Math.max(0,flightAge)*12):0;
  return {left,right,step,phase,headTurn,headPitch:headPitch+prePitch*.26-launch*.035,
   headRoll:alternating*.014*gait*mobileSafe,
   headBob:(.00045*oscillation*gait+preCompress)*mobileSafe,
   bodyBob:bodyBob+preCompress*mobileSafe,
   bodyPitch:headPitch+prePitch+launch*.10,
   launch,clock};
 }
 return {tick,reset};
}

export function createInsectLaunch(){
 let elapsed=null,duration=LAUNCH_PREP;
 function request(clearance=1,prep=LAUNCH_PREP){if(elapsed!==null||clearance<.028)return false;duration=Math.max(.02,prep);elapsed=0;return true;}
 function tick(dt){if(elapsed===null)return {prep:0,launch:false};
  elapsed+=Math.max(0,dt);if(elapsed>=duration){elapsed=null;return {prep:1,launch:true};}
  return {prep:elapsed/duration,launch:false};
 }
 return {request,tick,reset(){elapsed=null;},get preparing(){return elapsed!==null;}};
}

// Match rendered room surfaces (rug overlays bedroom floor). For a known
// furniture top we keep the quieter hard-surface footsteps.
export function crawlSurface(x,y,z){
 if(y>.025)return 'wood';
 if(x>4.07)return 'tile';
 if(Math.abs(x+.45)<1.34&&Math.abs(z-.20)<.88)return 'rug';
 return 'wood';
}
export function crawlSoundProfile(surface,speed){
 const m=surface==='tile'?{hz:3600,q:.85,gain:.038,rate:1.18}:surface==='rug'?{hz:1250,q:.72,gain:.014,rate:.87}:{hz:2200,q:.90,gain:.027,rate:1.0};
 return {...m,gain:m.gain*clamp(.35+speed*.65,.35,1.10)};
}
