import {ROOM,HOUSE,LEVEL_PARTS,HIDE_ZONES} from './bedroom.js';
// All solid AABBs are derived from the very same rendered bedroom parts.
export const BODY_RADIUS=.018,BODY_HEIGHT=.024,ROOM_HEIGHT=ROOM.height;
export const ROOM_LIMIT_X=HOUSE.maxX-.08,ROOM_MIN_X=HOUSE.minX+.08,ROOM_LIMIT_Z=ROOM.depth/2-.08;
export const ROOM_FLIGHT_TOP=ROOM_HEIGHT-.04;
const EPS=.0005;
export const FURNITURE=LEVEL_PARTS.map(p=>({...p,hw:p.width/2,hd:p.depth/2}));
export function underFurniture(x,z,height){return height<.12&&HIDE_ZONES.some(b=>Math.abs(x-b.x)<b.hw&&Math.abs(z-b.z)<b.hd);}
export function npcSpaceFree(x,z,radius=.20){
 if(x<HOUSE.minX+.32||x>HOUSE.maxX-.32||Math.abs(z)>ROOM.depth/2-.32)return false;
 return !FURNITURE.some(b=>b.npc&&b.bottom<1.70&&b.top>.10&&Math.abs(x-b.x)<b.hw+radius&&Math.abs(z-b.z)<b.hd+radius);
}
export function segmentFurnitureBlocked(a,b){
 return FURNITURE.some(o=>{
  if(o.hw<.08||o.hd<.08)return false;
  let lo=.015,hi=.985;
  for(const [axis,min,max] of [['x',o.x-o.hw,o.x+o.hw],['y',o.bottom,o.top],['z',o.z-o.hd,o.z+o.hd]]){
   const d=b[axis]-a[axis];if(Math.abs(d)<1e-6){if(a[axis]<min||a[axis]>max)return false;continue;}
   let p=(min-a[axis])/d,q=(max-a[axis])/d;if(p>q)[p,q]=[q,p];
   lo=Math.max(lo,p);hi=Math.min(hi,q);if(lo>hi)return false;
  }
  return true;
 });
}
const overlapsXZ=(x,z,b)=>Math.abs(x-b.x)<b.hw+BODY_RADIUS-EPS&&Math.abs(z-b.z)<b.hd+BODY_RADIUS-EPS;
// A held upward flight input may climb past the edge of a low, real
// solid instead of being forced into a dive. Never applies to room walls.
export function lowObstacleAhead(x,z,height,dx,dz){
 const len=Math.hypot(dx,dz);if(len<.001)return false;
 const nx=x+dx/len*.10,nz=z+dz/len*.10;
 return FURNITURE.some(b=>b.top<=1.32&&b.top>height+.005&&height+BODY_HEIGHT>b.bottom&&overlapsXZ(nx,nz,b));
}
export function blocked(x,z,height){
 return FURNITURE.some(b=>overlapsXZ(x,z,b)&&height<b.top-EPS&&height+BODY_HEIGHT>b.bottom+EPS);
}
const roomClamp=(v,limit)=>Math.max(-limit,Math.min(limit,v));
// Substeps and separate axes prevent tunnelling and allow sliding along edges.
export function moveHorizontal(x,z,height,dx,dz){
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.018));
 for(let i=0;i<steps;i++){
  const nx=Math.max(ROOM_MIN_X,Math.min(ROOM_LIMIT_X,x+dx/steps));
  if(!blocked(nx,z,height))x=nx;
  const nz=roomClamp(z+dz/steps,ROOM_LIMIT_Z);
  if(!blocked(x,nz,height))z=nz;
 }
 return {x,z};
}
// Find the nearest solid floor and ceiling at this horizontal position.
export function verticalBounds(x,z,height,max=ROOM_FLIGHT_TOP){
 let floor=0,ceiling=max;
 for(const b of FURNITURE){
  if(!overlapsXZ(x,z,b))continue;
  if(height>=b.top-EPS)floor=Math.max(floor,b.top);
  else if(height+BODY_HEIGHT<=b.bottom+EPS)ceiling=Math.min(ceiling,b.bottom-BODY_HEIGHT);
 }
 return {floor,ceiling:Math.max(floor,ceiling)};
}

// Ground crawling can leave a tabletop edge. Gravity, rather than a visual
// teleport, lowers the insect to the next support (chair, bed or floor).
export function settleSupport(height,velocity,floor,dt){
 if(height<=floor+.001)return {height:floor,velocity:0,landed:true};
 if(dt<=0)return {height,velocity,landed:false};
 const v=Math.max(-4,velocity-9.8*dt),y=height+(velocity+v)*.5*dt;
 return y<=floor?{height:floor,velocity:0,landed:true}:{height:y,velocity:v,landed:false};
}

// Identify a landed surface by the same geometry used for support.
export function supportSurface(x,z,height){
 return FURNITURE.find(b=>Math.abs(height-b.top)<.002&&overlapsXZ(x,z,b))?.id??(height<.002?'floor':'unknown');
}

// Camera motion is presentation-only. A near-floor bob/inspection angle
// must never move the actual viewing point through a tabletop or ceiling.
export function clampGameplayEye(position,body){
 const {floor,ceiling}=verticalBounds(body.x,body.z,body.y);
 const margin=.004;
 return {x:Math.max(ROOM_MIN_X,Math.min(ROOM_LIMIT_X,position.x)),
  y:Math.max(floor+margin,Math.min(Math.min(ROOM_HEIGHT-margin,ceiling+BODY_HEIGHT-margin),position.y)),
  z:roomClamp(position.z,ROOM_LIMIT_Z)};
}
