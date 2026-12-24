// Keep v24's physical flight and cinematic cues. Scale presentation only;
// the character's actual body attitude remains independent of the camera.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function balancedViewPitch(aim,oldDynamicPitch,enabled=true){
 return enabled?aim+(oldDynamicPitch-aim)*.43:aim;
}
export function balancedCameraEffects(shot,lens,{mobile,enabled}){
 if(!enabled)return {fov:0,pitch:0,roll:0,shakeY:0,blur:0,flow:0,head:0};
 const limit=mobile?.131:.175; // 7.5° phone, 10° desktop.
 return {
  fov:clamp(lens.fov*.42+shot.surge*(mobile?.45:.65),-.5,mobile?3.8:5.5),
  pitch:clamp(shot.pitch*.32+lens.shakePitch*.45,-.10,.10),
  roll:clamp(shot.roll*.45+lens.shakeRoll*.42,-limit,limit),
  shakeY:lens.shakeY*.40,
  blur:lens.blur*.65,
  flow:shot.flow*.40,
  head:.70
 };
}

// Mobile left-stick pitch controls flight, not the player's eyes. When
// approaching a ceiling, keep landmarks in frame instead of staring into
// plaster. Explicit right-hand free look is added after this base cue.
export function ceilingAwarePitch(pitch,height,ceiling,mobile){
 if(!mobile||pitch<=0)return pitch;
 const t=clamp((ceiling-height-.10)/.60,0,1),blend=t*t*(3-2*t);
 const max=.12+.46*blend;
 return Math.min(pitch,max);
}


// A macro near plane is needed only in first-person. In the overhead view,
// the old 0.6 mm near plane wasted depth-buffer precision at 12 m and
// produced changing triangles on the carpet and furniture seams.
export const gameplayNearPlane=wide=>wide?.06:.0015;

// Portrait phones have less lateral room; move the complete macro body away
// from the optical centre, preserving its proportions and shared wing hinges.
export function portraitViewmodelOffset(aspect){
 const narrow=clamp((.90-aspect)/.45,0,1);
 return {y:-.015*narrow,z:-.019*narrow};
}

// The HUD compass follows the rendered view, including wall free-look and
// overview/cinematic transitions. Body heading alone can mislead the player.
export function cameraRelativeBearing(dx,dz,view,fallbackYaw=0){
 if(Math.hypot(dx,dz)<1e-6)return 0;
 const yaw=Math.hypot(view.x,view.z)>.001?Math.atan2(-view.x,-view.z):fallbackYaw;
 const a=yaw-Math.atan2(-dx,-dz);
 return Math.atan2(Math.sin(a),Math.cos(a));
}

// Use the same smoothed yaw for movement and the camera presented this frame.
export function followViewYaw(current,target,dt,rate=18){
 const delta=Math.atan2(Math.sin(target-current),Math.cos(target-current));
 return current+delta*(1-Math.exp(-Math.max(0,dt)*rate));
}
