// Mobile input -> flight command. Does not own rendering, collisions or
// world position. All angles are radians and all velocities are m/s.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const smooth=t=>{const n=clamp(t,0,1);return n*n*(3-2*n);};

// Phone-only arcade fly-by-wire: one angular rate controller rather than
// accumulating a destination angle and smoothing that angle a second time.
export const MOBILE_LAUNCH_SPEED=1.10,MOBILE_LAUNCH_VERTICAL=1.44;
export function mobileFlightCurve(axis){
 const a=clamp(axis,-1,1);
 return .62*a+.38*a*a*a;
}
export function mobileFlightSteering({heading,rate,pitch,move,dt}){
 const x=mobileFlightCurve(move.x),y=mobileFlightCurve(move.y);
 const nextRate=rate+(4.3*x-rate)*(1-Math.exp(-dt*(Math.abs(x)>.025?23:32)));
 const targetPitch=y*(y<0?1.12:1.04);
 return {heading:heading-(rate+nextRate)*.5*dt,rate:nextRate,
  pitch:pitch+(targetPitch-pitch)*(1-Math.exp(-dt*(Math.abs(y)>.025?19:14))),
  throttle:move.y*.55};
}
// A cockroach's first strong wingbeats are brief, then the ordinary
// speed/altitude relationship takes over. No vertical hovering.
export function mobileLaunchLift(base,age,flapping,blocked){
 if(!flapping||blocked)return base;
 const weight=1-clamp(age/.22,0,1);
 return base+(Math.max(base,1.52)-base)*weight*weight;
}

// Launch from the current first-person facing, not from a separate crawl
// heading. Carry measured ground momentum as a short velocity blend so
// a stick already held sideways does not rotate the actor twice.
export function createMobileFlightController(){
 let rate=0,carry={x:0,z:0};
 function reset(){rate=0;carry={x:0,z:0};}
 function launch({cameraYaw,vx=0,vz=0}){
  reset();carry={x:vx,z:vz};
  return {heading:cameraYaw,speed:Math.max(MOBILE_LAUNCH_SPEED,Math.hypot(vx,vz))};
 }
 function steer({heading,pitch,move,dt}){
  const result=mobileFlightSteering({heading,rate,pitch,move,dt});
  rate=result.rate;return result;
 }
 function velocity({x,z,age,blocked=false}){
  if(blocked||age>=.15)return {x,z};
  const weight=.45*(1-smooth(age/.15))*clamp(Math.hypot(carry.x,carry.z)/.7,0,1);
  return {x:x+(carry.x-x)*weight,z:z+(carry.z-z)*weight};
 }
 return {launch,steer,velocity,reset};
}
