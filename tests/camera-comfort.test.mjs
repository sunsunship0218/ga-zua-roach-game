import assert from 'node:assert/strict';
import {CAMERA_PROFILES,chooseCameraMode,nextCameraMode,cameraEffects} from '../dist/camera-comfort.js';
assert.equal(chooseCameraMode(null), 'comfort');
assert.equal(chooseCameraMode(null,true), 'stable');
assert.equal(chooseCameraMode('cinematic'), 'cinematic');
assert.equal(nextCameraMode('comfort'),'cinematic');assert.equal(nextCameraMode('cinematic'),'stable');assert.equal(nextCameraMode('stable'),'comfort');
const shot={roll:.36,pitch:.24,flow:1,surge:1},lens={fov:13,shakeY:.002,shakePitch:.03,shakeRoll:.02,blur:4.7};
for(const mode of ['comfort','stable']){
 const e=cameraEffects(CAMERA_PROFILES[mode],shot,lens);
 assert.deepEqual(e,{fov:0,shakeY:0,pitch:0,roll:0,blur:0,flow:0});
}
const e=cameraEffects(CAMERA_PROFILES.cinematic,shot,lens);assert.ok(e.roll>.35&&e.pitch>.24&&e.fov===13&&e.flow===1);
assert.ok(CAMERA_PROFILES.stable.lookSensitivity<CAMERA_PROFILES.comfort.lookSensitivity&&CAMERA_PROFILES.comfort.lookSensitivity<CAMERA_PROFILES.cinematic.lookSensitivity);
console.log('PASS: default comfort fixed FOV/horizon, no shake/blur/automatic attitude; reduced-motion and opt-in cinema');
