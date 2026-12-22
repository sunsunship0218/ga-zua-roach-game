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
