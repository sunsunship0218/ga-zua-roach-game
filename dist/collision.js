// Lightweight 3D AABB collision for the existing room furniture.
// Heights are metres from the floor; the roach's altitude is its foot level.
export const BODY_RADIUS=.018, BODY_HEIGHT=.024, ROOM_LIMIT=2.92, ROOM_HEIGHT=2.70;
// Leave clearance for the animated wings, head and camera at the ceiling.
export const ROOM_FLIGHT_TOP=ROOM_HEIGHT-.04;
const EPS=.0005;
const solid=(x,z,w,d,bottom,top)=>({x,z,hw:w/2,hd:d/2,bottom,top});
export const FURNITURE=[
 solid(-2.1,-1.45,1.25,.68,.7275,.7725),
 ...[-2.63,-1.57].flatMap(x=>[-1.72,-1.18].map(z=>solid(x,z,.06,.06,0,.72))),
 solid(1.9,-1.45,.67,.58,0,.4225),
 solid(.8,-1.55,.42,.42,.4275,.4725),
 ...[.64,.96].flatMap(x=>[-1.71,-1.39].map(z=>solid(x,z,.045,.045,0,.44))),
];
const overlapsXZ=(x,z,b)=>Math.abs(x-b.x)<b.hw+BODY_RADIUS-EPS&&Math.abs(z-b.z)<b.hd+BODY_RADIUS-EPS;
export function blocked(x,z,height){
 return FURNITURE.some(b=>overlapsXZ(x,z,b)&&height<b.top-EPS&&height+BODY_HEIGHT>b.bottom+EPS);
}
const roomClamp=v=>Math.max(-ROOM_LIMIT,Math.min(ROOM_LIMIT,v));
// Substeps and separate axes prevent tunnelling and allow sliding along edges.
export function moveHorizontal(x,z,height,dx,dz){
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.018));
 for(let i=0;i<steps;i++){
  const nx=roomClamp(x+dx/steps);
  if(!blocked(nx,z,height))x=nx;
  const nz=roomClamp(z+dz/steps);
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
