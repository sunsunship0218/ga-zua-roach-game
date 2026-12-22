import {ROOM_FLIGHT_TOP} from './collision.js';
// Metres above the floor. A short takeoff then manual vertical input.
export const FLIGHT = Object.freeze({min:.04,max:ROOM_FLIGHT_TOP,takeoff:.88,verticalSpeed:1.35});
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function takeoffTarget(height){return clamp(Math.max(FLIGHT.takeoff,height+.16),FLIGHT.min,FLIGHT.max);}
// Mouse delta in CSS pixels; moving up reduces screen Y and raises the roach.
export function mouseFlightTarget(target,dy){return clamp(target-dy*.007,FLIGHT.min,FLIGHT.max);}
export function updateFlightHeight(height,target,axis,dt,surface=0,ceiling=FLIGHT.max){
 const max=Math.min(FLIGHT.max,ceiling);
 const min=Math.min(max,Math.max(FLIGHT.min,surface+.04));
 if(axis!==0)target+=clamp(axis,-1,1)*FLIGHT.verticalSpeed*dt;
 target=clamp(target,min,max);
 return {target,height:clamp(height+(target-height)*(1-Math.exp(-dt*5.5)),surface,max)};
}
