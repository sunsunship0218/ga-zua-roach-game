// Camera presentation profiles never change the flight forces/heading/velocity.
// Stable horizon + fixed FOV are the default; the previous effects are opt-in.
const freeze=o=>Object.freeze(o);
export const CAMERA_PROFILES=Object.freeze({
 comfort:freeze({label:'舒適',cinematic:false,roll:0,headMotion:.35,antennaMotion:.45,lookSensitivity:.0034,keyboardLook:1.55,bodyMotion:1}),
 cinematic:freeze({label:'電影',cinematic:true,roll:1,headMotion:1,antennaMotion:1,lookSensitivity:.0042,keyboardLook:1.9,bodyMotion:1}),
 stable:freeze({label:'穩定',cinematic:false,roll:0,headMotion:0,antennaMotion:.15,lookSensitivity:.00285,keyboardLook:1.3,bodyMotion:1})
});
export function chooseCameraMode(saved,reducedMotion=false){
 return Object.hasOwn(CAMERA_PROFILES,saved)?saved:reducedMotion?'stable':'comfort';
}
export function nextCameraMode(mode){return mode==='comfort'?'cinematic':mode==='cinematic'?'stable':'comfort';}
export function cameraEffects(profile,shot,lens){
 if(!profile.cinematic)return {fov:0,shakeY:0,pitch:0,roll:0,blur:0,flow:0};
 return {fov:lens.fov,shakeY:lens.shakeY,pitch:lens.shakePitch+shot.pitch,roll:shot.roll*profile.roll+lens.shakeRoll,blur:lens.blur,flow:shot.flow};
}
