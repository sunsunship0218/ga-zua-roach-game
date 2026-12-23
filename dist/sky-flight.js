import {ROOM_FLIGHT_TOP} from './collision.js';
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
// Ground-only, camera-relative crawling intent.
export function groundMove(move,sprint=false){
 return {x:move.x,y:move.y,speed:.68*(sprint?1.6:1),response:15};
}
export function skyAltitude(height,velocity,targetVelocity,dt,floor=0,ceiling=ROOM_FLIGHT_TOP,responsive=false){
 if(dt<=0)return {height,velocity,landed:false};
 const upper=Math.max(floor,Math.min(ROOM_FLIGHT_TOP,ceiling));
 const nextVelocity=velocity+(targetVelocity-velocity)*(1-Math.exp(-dt*(targetVelocity>velocity?(responsive?13:8):(responsive?11:5))));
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
