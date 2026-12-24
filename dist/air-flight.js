// Arcade insect flight, in real world metres/seconds. Unlike ground
// movement, all airborne propulsion is along the insect's heading.
// Left/right is steering, not strafe. Reverse input brakes and dives.
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const approach=(v,t,rate,dt)=>v+clamp(t-v,-rate*dt,rate*dt);
export const TAKEOFF_SPEED=1.38,TAKEOFF_VERTICAL=2.15;
// An attached underside must release into the space below it, not try to
// take off into the solid ceiling. Reject cramped launches before detaching.
export function launchVerticalVelocity({height,floor,ceiling,normalY=null,impulse=TAKEOFF_VERTICAL}){
 const down=normalY!==null&&(normalY<-.5||(Math.abs(normalY)<.5&&ceiling-height<.028));
 if(down)return height-floor>=.028?-Math.min(1.4,impulse*.65):null;
 return ceiling-height>=.028?impulse:null;
}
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
export function advanceAirMotion({heading,speed,desiredYaw,throttle,pitch,flapping,blocked,command:overrideCommand,acceleration=3.9,deceleration=2.8},dt){
 const nextHeading=steerHeading(heading,desiredYaw,dt,speed);
 const command=overrideCommand||airCommand({speed,throttle,pitch,flapping,blocked});
 const nextSpeed=flapping?Math.max(0,approach(speed,command.targetSpeed,command.targetSpeed>speed?acceleration:deceleration,dt)):clamp(speed+command.glideAcceleration*dt,0,2.55);
 // A turn changes the forward velocity vector; the insect never strafes.
 return {heading:nextHeading,speed:nextSpeed,x:-Math.sin(nextHeading)*nextSpeed,z:-Math.cos(nextHeading)*nextSpeed,vertical:command.targetVertical,nose:command.nose};
}
export function flightViewPitch(aim,vertical,horizontal,altitude){
 const trajectory=Math.atan2(vertical,Math.max(.28,horizontal));
 // A little trajectory-follow keeps the first-person head pointed along
 // the flight path while the player retains upward/downward steering.
 return clamp(aim*.72+trajectory*.40-.08*clamp(altitude/2.7,0,1),-1.35,1.35);
}
