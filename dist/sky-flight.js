import {ROOM_FLIGHT_TOP} from './collision.js';
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
// Unified intent for keyboard and touch, in metres/sec.
// Closed wings = precise, camera-relative translation; open wings = forward glide.
// Hysteresis: actual forward speed, clearance and continuing movement
// determine the flight state; no explicit mode toggle.
export function autoGlide({flying,gliding,altitude,forwardSpeed,move}){
 if(!flying||altitude<.12||move.y<.35)return false;
 return gliding?forwardSpeed>.68:forwardSpeed>1.05&&move.y>.68&&altitude>.22;
}
export function skyMove(move,flying,gliding,flap,sprint=false,pitch=0){
 if(!flying)return {x:move.x,y:move.y,yaw:0,vertical:0,speed:.68*(sprint?1.6:1),response:15};
 if(!gliding)return {x:move.x,y:move.y,yaw:0,vertical:flap?1.9:-.56,speed:1.28*(sprint?1.25:1),response:9};
 // Carry momentum forward while actively moving; releasing the stick
 // brings the player back to hover/descent, rather than forced drift.
 const lift=clamp(Math.sin(pitch)*move.y*.9,-.85,.65);
 return {x:move.x,y:move.y,yaw:0,vertical:clamp(-.40+lift+(flap?1.8:0),-1.85,1.9),speed:1.65*(flap?1.30:1),response:5.5};
}
export const TAKEOFF_VELOCITY=1.25;
export function skyAltitude(height,velocity,targetVelocity,dt,floor=0,ceiling=ROOM_FLIGHT_TOP){
 if(dt<=0)return {height,velocity,landed:false};
 const upper=Math.max(floor,Math.min(ROOM_FLIGHT_TOP,ceiling));
 const nextVelocity=velocity+(targetVelocity-velocity)*(1-Math.exp(-dt*(targetVelocity>velocity?8:5)));
 let nextHeight=height+(velocity+nextVelocity)*.5*dt;
 if(nextHeight>=upper)return {height:upper,velocity:Math.min(0,nextVelocity),landed:false};
 if(nextHeight<=floor&&nextVelocity<=0)return {height:floor,velocity:0,landed:true};
 return {height:clamp(nextHeight,floor,upper),velocity:nextVelocity,landed:false};
}
export function smoothMotion(vx,vz,intent,yaw,dt){
 const len=Math.max(1,Math.hypot(intent.x,intent.y)),ca=Math.cos(yaw),sa=Math.sin(yaw);
 const tx=(ca*intent.x-sa*intent.y)/len*intent.speed,tz=(-ca*intent.y-sa*intent.x)/len*intent.speed;
 const blend=1-Math.exp(-dt*intent.response);
 return {x:vx+(tx-vx)*blend,z:vz+(tz-vz)*blend};
}
export function skyCameraPitch(base,height,gliding,vertical,top=ROOM_FLIGHT_TOP){
 const t=clamp((height-.75)/(top-.75),0,1),smooth=t*t*(3-2*t);
 return clamp(base-.48*smooth+(gliding?clamp(vertical/1.9,-1,1)*.10:0),-1.35,1.35);
}
