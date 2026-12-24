// Presentation-facing independent of input, camera and traversal axes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const turnStep=(angle,dt,rate=24,max=16)=>clamp(angle*(1-Math.exp(-Math.max(0,dt)*rate)),-max*Math.max(0,dt),max*Math.max(0,dt));
export function followGroundFacing(heading,vx,vz,dt){
 if(Math.hypot(vx,vz)<=.025)return heading;
 return heading+turnStep(wrap(Math.atan2(-vx,-vz)-heading),dt);
}
export function followSurfaceFacing(current,target,normal,dt){
 const from=current.clone().addScaledVector(normal,-current.dot(normal)).normalize();
 const to=target.clone().addScaledVector(normal,-target.dot(normal));
 if(to.lengthSq()<1e-8)return from;
 to.normalize();
 const angle=Math.atan2(normal.dot(from.clone().cross(to)),from.dot(to));
 return from.applyAxisAngle(normal,turnStep(angle,dt)).normalize();
}
// The real body makes the full turn; the close-up camera-relative head
// uses only a small directional cue so it cannot swing through the lens.
export function groundHeadFacing(current,heading,viewYaw,dt,enabled){
 const delta=wrap(heading-viewYaw);
 const target=enabled?clamp(delta,-.32,.32):0;
 return current+(target-current)*(1-Math.exp(-Math.max(0,dt)*18));
}
