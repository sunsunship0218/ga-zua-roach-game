// Free look is an elliptical cone in the insect's local frame; neither
// angle is sent to the flight controller.
export const FREE_LOOK_YAW=Math.PI/3,FREE_LOOK_PITCH=40*Math.PI/180;
export function clampFreeLook(yaw,pitch){
 const n=Math.max(1,Math.hypot(yaw/FREE_LOOK_YAW,pitch/FREE_LOOK_PITCH));
 return {yaw:yaw/n,pitch:pitch/n};
}

// Render-only camera offsets. The flight controller never reads these.
export function createFreeLookController(){
 let target={yaw:0,pitch:0},view={yaw:0,pitch:0};
 function reset(){target={yaw:0,pitch:0};view={yaw:0,pitch:0};}
 function drag(dx,dy){target=clampFreeLook(target.yaw-dx*.0065,target.pitch-dy*.0065);}
 function tick(dt,held){
  if(!held)target={yaw:0,pitch:0};
  const k=1-Math.exp(-Math.max(0,dt)*(held?24:8.5));
  view={yaw:view.yaw+(target.yaw-view.yaw)*k,pitch:view.pitch+(target.pitch-view.pitch)*k};
  return view;
 }
 return {reset,drag,tick};
}
