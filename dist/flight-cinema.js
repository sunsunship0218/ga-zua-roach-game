// Presentation-only aircraft-style attitude, driven by existing roach physics.
// Flight controls and collision remain in sky-flight.js.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const approach=(v,t,dt,hz)=>v+(t-v)*(1-Math.exp(-dt*hz));
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function createFlightCinema(){
 let yaw=null,speed=0,roll=0,pitch=0,surge=0,flow=0,bodyRoll=0,bodyPitch=0;
 function reset(){yaw=null;speed=roll=pitch=surge=flow=bodyRoll=bodyPitch=0;}
 function tick(dt,s){
  const horizontal=Math.hypot(s.vx,s.vz),velocity=Math.hypot(horizontal,s.vy*.82);
  const rate=yaw===null||dt<=0?0:clamp(angleDelta(s.yaw,yaw)/dt,-5,5);
  const acceleration=dt>0?clamp((velocity-speed)/dt,-6,6):0;
  if(dt>0){yaw=s.yaw;speed=velocity;}
  const flying=s.enabled&&s.flying&&!s.overview,scale=s.mobile?.83:1;
  const lateral=s.vx*Math.cos(s.yaw)-s.vz*Math.sin(s.yaw);
  // Camera banks into a turn and into lateral flight even while hovering.
  // Use actual mouse/touch yaw velocity, not a discrete "glide" state.
  const rollMax=.36*scale;
  const turnGain=.108*(s.mobile?(.18+.82*clamp(horizontal/1.25,0,1)):(.50+.50*clamp(horizontal/.8,0,1)));
  const rollTarget=flying?clamp(rate*turnGain-lateral*.24*(1-.82*clamp(Math.abs(rate)/2,0,1)),-rollMax,rollMax):0;
  // Aircraft-like nose attitude follows actual climb/dive rate, not input alone.
  const travelAngle=Math.atan2(s.vy,Math.max(.45,horizontal));
  const pitchTarget=flying?clamp(travelAngle*.20+acceleration*.008,-.23*scale,.24*scale):0;
  const surgeTarget=flying?clamp(acceleration*.24,-1,1):0;
  const flowTarget=flying?clamp((velocity-.68)/1.42,0,1):0;
  roll=approach(roll,rollTarget,dt,rollTarget===0?4.4:7.5);
  pitch=approach(pitch,pitchTarget,dt,5.7);
  surge=approach(surge,surgeTarget,dt,8);
  flow=approach(flow,flowTarget,dt,flowTarget>flow?5.5:3.6);
  bodyRoll=approach(bodyRoll,-roll*.18,dt,4.2);
  bodyPitch=approach(bodyPitch,-pitch*.17,dt,4.2);
  if(!s.enabled||s.overview){roll=pitch=surge=flow=bodyRoll=bodyPitch=0;}
  return {roll,pitch,surge,flow,bodyRoll,bodyPitch};
 }
 return {tick,reset};
}
