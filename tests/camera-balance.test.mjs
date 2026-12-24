import assert from 'node:assert/strict';
import {balancedViewPitch,balancedCameraEffects,ceilingAwarePitch,gameplayNearPlane,portraitViewmodelOffset,cameraRelativeBearing,followViewYaw} from '../dist/camera-balance.js';
const shot={roll:.36,pitch:.24,surge:1,flow:1},lens={fov:13,shakeY:.002,shakePitch:.03,shakeRoll:.02,blur:4.7};
const desktop=balancedCameraEffects(shot,lens,{mobile:false,enabled:true}),phone=balancedCameraEffects(shot,{...lens,fov:8.5},{mobile:true,enabled:true});
assert.ok(phone.roll>0&&phone.roll<=.131&&desktop.roll>phone.roll&&desktop.roll<=.175);
assert.ok(phone.fov>0&&phone.fov<=3.8&&desktop.fov<=5.5);
assert.ok(phone.pitch>0&&phone.pitch<.1&&phone.shakeY<lens.shakeY);
assert.ok(phone.blur>0&&phone.blur<lens.blur&&phone.flow===.4);
assert.equal(balancedCameraEffects(shot,lens,{mobile:true,enabled:false}).roll,0);
assert.equal(balancedCameraEffects(shot,lens,{mobile:true,enabled:false}).flow,0);
assert.ok(balancedViewPitch(0,.5)>0&&balancedViewPitch(0,.5)<.25);
assert.equal(balancedViewPitch(.5,1,false),.5);
console.log('PASS: cinema retained at bounded camera roll/pitch/FOV/blur; camera effects can be disabled');

assert.equal(ceilingAwarePitch(.9,2.64,2.66,true),.12);
assert.ok(Math.abs(ceilingAwarePitch(.9,.5,2.66,true)-.58)<1e-9);
assert.ok(ceilingAwarePitch(.9,2.2,2.66,true)>.12);
assert.equal(ceilingAwarePitch(-.9,2.64,2.66,true),-.9);
assert.equal(ceilingAwarePitch(.9,2.64,2.66,false),.9);
console.log('PASS: mobile climb camera retains landmarks near ceiling without changing input pitch');

assert.equal(gameplayNearPlane(false),.0015);assert.equal(gameplayNearPlane(true),.06);

// Portrait framing is presentation only, continuous across orientation.
for(const a of [1.78,1,.9])assert.deepEqual(portraitViewmodelOffset(a),{y:-0,z:-0});
const portrait=portraitViewmodelOffset(390/844),middle=portraitViewmodelOffset(.675);
assert.ok(portrait.z<-.018&&portrait.y<-.014);
assert.ok(middle.z>portrait.z&&middle.z<0&&middle.y>portrait.y);
assert.deepEqual(portraitViewmodelOffset(.3),{y:-.015,z:-.019});

// North/front, right, left and behind, regardless of view tilt.
const front={x:0,y:.5,z:-.86},left={x:-.86,y:.5,z:0};
assert.ok(Math.abs(cameraRelativeBearing(0,-1,front))<1e-8);
assert.ok(Math.abs(cameraRelativeBearing(1,0,front)-Math.PI/2)<1e-8);
assert.ok(Math.abs(cameraRelativeBearing(-1,0,front)+Math.PI/2)<1e-8);
assert.ok(Math.abs(Math.abs(cameraRelativeBearing(0,1,front))-Math.PI)<1e-8);
assert.ok(Math.abs(cameraRelativeBearing(0,-1,left)-Math.PI/2)<1e-8);
assert.ok(Math.abs(cameraRelativeBearing(1,0,{x:0,y:1,z:0},0)-Math.PI/2)<1e-8);
assert.equal(cameraRelativeBearing(0,0,front),0);

// Camera yaw smoothing must remain a single time-based update, even across
// the angle wrap and large mobile frame intervals.
for(const dt of [1/15,1/30,1/60,1/144]){
 const current=Math.PI-.03,target=-Math.PI+.20;
 const next=followViewYaw(current,target,dt);
 assert.ok(next>current&&next<Math.PI+.20);
 const twice=followViewYaw(followViewYaw(current,target,dt/2),target,dt/2);
 assert.ok(Math.abs(next-twice)<1e-9);
}
