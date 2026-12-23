// Additive character performance only. Nothing in this module changes
// player input, collision, camera pose/FOV, foot placement or NPC behavior.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const channels=['x','y','z','pitch','yaw','roll','antennaPitch','antennaYaw','antennaSpread'];
const limits={x:.0026,y:.0018,z:.0034,pitch:.15,yaw:.16,roll:.10,antennaPitch:.24,antennaYaw:.30,antennaSpread:.17};
function spring(state,target,dt,frequency,damping){
 // Short integrated substeps provide the same overlap/recovery at mobile or
 // desktop frame rates. A mildly underdamped response supplies follow-through.
 const count=Math.max(1,Math.ceil(dt*120)),h=dt/count;
 for(let i=0;i<count;i++){
  state.v+=(frequency*frequency*(target-state.x)-2*damping*frequency*state.v)*h;
  state.x+=state.v*h;
 }
}
export function createHeadPerformance(){
 let previous=null,startTime=0,landTime=0;
 const state=Object.fromEntries(channels.map(k=>[k,{x:0,v:0}]));
 const out=()=>Object.fromEntries(channels.map(k=>[k,state[k].x]));
 function reset(){previous=null;startTime=landTime=0;for(const k of channels){state[k].x=0;state[k].v=0;}}
 function tick(dt,{vx=0,vz=0,yaw=0,heading=yaw,vertical=0,flying=false,grounded=true,phase=0,launchPrep=0,enabled=true}={}){
  dt=clamp(dt,0,.15);if(dt<=0)return out();
  const speed=Math.hypot(vx,vz),active=speed>.023;
  const ax=previous?clamp((vx-previous.vx)/dt,-14,14):0,az=previous?clamp((vz-previous.vz)/dt,-14,14):0;
  const forward=-vx*Math.sin(yaw)-vz*Math.cos(yaw),lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw);
  const aForward=clamp((-ax*Math.sin(yaw)-az*Math.cos(yaw))/9,-1,1);
  const aSide=clamp((ax*Math.cos(yaw)-az*Math.sin(yaw))/9,-1,1);
  const turning=previous?clamp(wrap(yaw-previous.yaw)/dt/5,-1,1):0;
  const bodyTurning=previous?clamp(wrap(heading-previous.heading)/dt/7,-1,1):0;
  if(active&&!previous?.active&&!flying)startTime=.13;
  if(previous?.flying&&!flying&&grounded)landTime=.17;
  const start=startTime/.13,land=landTime/.17;
  startTime=Math.max(0,startTime-dt);landTime=Math.max(0,landTime-dt);
  const gait=clamp(speed/.85,0,1),forwardLean=clamp(forward/.85,-1,1),sideLean=clamp(lateral/.85,-1,1);
  const pulse=Math.sin(phase*Math.PI*2)*gait,alternating=Math.cos(phase*Math.PI*2)*gait;
  // A small slower secondary sway spans several rapid steps, making the
  // head look alive at steady speed without imposing high-frequency camera shake.
  const drift=Math.sin(phase*Math.PI*.5)*gait,driftCross=Math.cos(phase*Math.PI*.5)*gait;
  // The hard cuticle moves as a single rigid shell instead of being stretched.
  // Velocity gives steady lean; acceleration/deceleration gives an asymmetric
  // dip/recovery. Independent antenna springs lag behind the shell.
  const air=flying?.23:1,walking=flying||!grounded?0:1,amount=enabled?1:.40;
  const aim={
   x:air*(-.00145*aSide-.00085*sideLean+.00065*turning+.00065*drift*walking),
   y:walking*(-.00055*gait-.00075*start-.00065*land+.00032*pulse+.00042*driftCross),
   z:air*(-.00155*forwardLean+.00130*aForward-.0008*start),
   pitch:air*(-.055*forwardLean-.100*aForward-.067*start+.050*land+.018*pulse+.023*driftCross*walking)-.055*launchPrep,
   yaw:air*(.075*turning+.055*bodyTurning-.042*aSide),
   roll:air*(-.055*sideLean-.040*aSide-.014*alternating+.023*drift*walking),
   antennaPitch:air*(.15*aForward-.055*forwardLean+.045*land)+.060*launchPrep,
   antennaYaw:air*(-.160*turning-.095*bodyTurning+.080*aSide+.065*drift*walking),
   antennaSpread:air*(.10*gait+.045*start)
  };
  for(const k of channels){
   const antenna=k.startsWith('antenna'),f=antenna?15:23,d=antenna?.65:.72;
   spring(state[k],clamp(aim[k]*amount,-limits[k]*.90,limits[k]*.90),dt,f,d);
   const bounded=clamp(state[k].x,-limits[k]*amount,limits[k]*amount);
   if(bounded!==state[k].x){state[k].x=bounded;state[k].v=0;}
  }
  previous={vx,vz,yaw,heading,active,flying};
  return out();
 }
 return {tick,reset,get pose(){return out();}};
}
