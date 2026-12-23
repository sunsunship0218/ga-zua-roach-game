// Mobile input -> flight command. Does not own rendering, collisions or
// world position. All angles are radians and velocities are m/s.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const smooth=t=>{const n=clamp(t,0,1);return n*n*(3-2*n);};
const lerp=(a,b,t)=>a+(b-a)*t;

export const MOBILE_LAUNCH_SPEED=1.38,MOBILE_LAUNCH_VERTICAL=2.15;
// Low speed is for positioning; cruise has forward momentum and wider turns.
// The blend is continuous and follows measured speed, not a button/mode.
export function mobileCruiseBlend(speed){return smooth((speed-.55)/1.10);}
export function mobileFlightCurve(axis){
 const a=clamp(axis,-1,1);
 return .70*a+.30*a*a*a;
}
export function mobileFlightSteering({heading,rate,pitch,move,speed=0,dt}){
 const x=mobileFlightCurve(move.x),y=mobileFlightCurve(move.y);
 const cruise=mobileCruiseBlend(speed);
 const nextRate=rate+(lerp(5.5,4.2,cruise)*x-rate)*(1-Math.exp(-dt*(Math.abs(x)>.025?lerp(30,19,cruise):38)));
 const targetPitch=y*(y<0?1.12:1.04);
 return {heading:heading-(rate+nextRate)*.5*dt,rate:nextRate,
  pitch:pitch+(targetPitch-pitch)*(1-Math.exp(-dt*(Math.abs(y)>.025?22:20))),
  throttle:move.y*.55};
}
// A neutral stick reduces forward propulsion rather than forcing cruise.
// Up requests climb and thrust; down brakes and descends even while held.
// There is still forward travel, and released wings cannot sustain height.
export function mobileAirCommand({move,pitch,speed,flapping,blocked=false}){
 const y=mobileFlightCurve(move.y),forward=Math.max(0,y),brake=Math.max(0,-y);
 const climb=Math.sin(pitch),cruise=mobileCruiseBlend(speed);
 const targetSpeed=clamp(.90+1.42*forward+.14*Math.abs(move.x)-.70*brake,.19,2.32);
 const glideAcceleration=-(.72+2.20*brake)+.30*forward+.30*Math.max(0,-climb);
 let targetVertical=flapping
  ?clamp(.67+climb*lerp(1.24,1.52,cruise)-.25*brake,-1.75,1.90)
  :clamp(-.48+climb*.58-.28*brake,-1.55,-.14);
 if(blocked)targetVertical=Math.min(targetVertical,-.46);
 return {targetSpeed,targetVertical,nose:pitch,glideAcceleration};
}
// The initial impulse uses the aiming heading and preserves the greater of
// crawl speed and launch speed. No mixing a slow ground vector into air speed.
export function createMobileFlightController(){
 let rate=0;
 function reset(){rate=0;}
 function launch({cameraYaw,vx=0,vz=0}){
  reset();
  return {heading:cameraYaw,speed:Math.max(MOBILE_LAUNCH_SPEED,Math.hypot(vx,vz))};
 }
 function steer({heading,pitch,move,speed,dt}){
  const result=mobileFlightSteering({heading,rate,pitch,move,speed,dt});
  rate=result.rate;return result;
 }
 return {launch,steer,reset};
}
