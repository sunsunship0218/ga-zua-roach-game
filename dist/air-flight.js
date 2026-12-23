// Arcade insect flight, in real world metres/seconds. Unlike ground
// movement, all airborne propulsion is along the insect's heading.
// Left/right is steering, not strafe. Reverse input brakes and dives.
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const approach=(v,t,rate,dt)=>v+clamp(t-v,-rate*dt,rate*dt);
export const TAKEOFF_SPEED=.78,TAKEOFF_VERTICAL=.96;
export function steerHeading(heading,desired,dt,speed=1){
 if(dt<=0)return heading;
 const delta=wrap(desired-heading),limit=(3.7-.55*clamp(speed/2.4,0,1))*dt;
 return heading+clamp(delta*(1-Math.exp(-dt*11)),-limit,limit);
}
export function steerInput(yaw,axis,dt){return yaw-axis*2.8*dt;}
export function wingState({flying,gliding,altitude,speed,flapping}){
 if(!flying||flapping||altitude<.075)return false;
 return speed>(gliding?.30:.55);
}
export function airCommand({speed,throttle=0,pitch=0,flapping,blocked=false}){
 const forward=Math.max(0,throttle),brake=Math.max(0,-throttle);
 // No reverse flight, and no stationary hovering. Even neutral input
 // carries the cockroach forward through the air.
 const nose=clamp(pitch+.10*forward-.62*brake,-1.18,1.08);
 const climb=Math.sin(nose);
 const cruise=1.52+.88*forward-.68*brake;
 // Pitch trades speed for altitude. Dives carry more forward energy.
 const targetSpeed=flapping?clamp(cruise-.47*climb,.28,2.55):speed;
 // Released wings conserve existing momentum, with drag and a little
 // gravity-driven acceleration while diving. They do not generate thrust.
 const glideAcceleration=-.20-.85*brake+.10*forward-.45*Math.max(0,climb)+.55*Math.max(0,-climb);
 let targetVertical;
 if(flapping){
  targetVertical=clamp(.67+.16*forward-.35*brake+Math.max(.86,speed)*1.02*climb,-1.95,1.90);
 }else{
  targetVertical=clamp(-.59-.32*brake+Math.max(.45,speed)*.84*climb,-1.95,-.12);
 }
 // Prevent rising vertically while blocked by a wall/furniture. Turning
 // away restores forward flow and lift on the next successful movement.
 if(blocked)targetVertical=Math.min(targetVertical,-.46);
 return {targetSpeed,targetVertical,nose,glideAcceleration};
}
export function advanceAirMotion({heading,speed,desiredYaw,throttle,pitch,flapping,blocked},dt){
 const nextHeading=steerHeading(heading,desiredYaw,dt,speed);
 const command=airCommand({speed,throttle,pitch,flapping,blocked});
 const nextSpeed=flapping?Math.max(0,approach(speed,command.targetSpeed,command.targetSpeed>speed?3.9:2.8,dt)):clamp(speed+command.glideAcceleration*dt,0,2.55);
 // A turn changes the forward velocity vector; the insect never strafes.
 return {heading:nextHeading,speed:nextSpeed,x:-Math.sin(nextHeading)*nextSpeed,z:-Math.cos(nextHeading)*nextSpeed,vertical:command.targetVertical,nose:command.nose};
}
export function flightViewPitch(aim,vertical,horizontal,altitude){
 const trajectory=Math.atan2(vertical,Math.max(.28,horizontal));
 // A little trajectory-follow keeps the first-person head pointed along
 // the flight path while the player retains upward/downward steering.
 return clamp(aim*.72+trajectory*.40-.08*clamp(altitude/2.7,0,1),-1.35,1.35);
}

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
