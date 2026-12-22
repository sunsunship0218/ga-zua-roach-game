import {DESK} from '../dist/bedroom.js';
import assert from 'node:assert/strict';
import {SPATIAL_PROFILES,inverseDistanceGain,isOccluded,acousticTarget,setListenerPose,createSpatialMixer} from '../dist/spatial-audio.js';
assert.equal(inverseDistanceGain(.2,SPATIAL_PROFILES.voice),1);
assert.ok(inverseDistanceGain(4,SPATIAL_PROFILES.voice)<inverseDistanceGain(1,SPATIAL_PROFILES.voice));
assert.ok(inverseDistanceGain(4,SPATIAL_PROFILES.step)<inverseDistanceGain(4,SPATIAL_PROFILES.voice));
// Listener under the table; above it is obstructed, lateral line in the room clear.
const under={x:DESK.x,y:.03,z:DESK.z},above={x:DESK.x,y:1.6,z:DESK.z};
assert.equal(isOccluded(under,above),true);
assert.equal(isOccluded({x:0,y:1,z:0},{x:0,y:1,z:-2}),false);
assert.equal(acousticTarget(under,above).cutoff,1250);
assert.equal(acousticTarget(under,above).transmission,.52);
const P=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(v){this.value=v;}});
const vec=(p)=>Object.fromEntries(['X','Y','Z'].map(axis=>[p+axis,P()]));
const node=(props={})=>({connect(){},disconnect(){},...props});
const listener={...vec('position'),...vec('forward'),...vec('up')};
const ctx={currentTime:0,sampleRate:24000,listener,destination:{},
 createGain:()=>node({gain:P()}),createDynamicsCompressor:()=>node({threshold:P(),knee:P(),ratio:P(),attack:P(),release:P()}),
 createConvolver:()=>node(),createBuffer:(ch,n)=>{const d=Array.from({length:ch},()=>new Float32Array(n));return {getChannelData(i){return d[i];}}},
 createPanner:()=>node(vec('position')),createBiquadFilter:()=>node({Q:P(),frequency:P()})
};
const mixer=createSpatialMixer(ctx);
mixer.pose({x:0,y:2,z:1},{x:1,y:0,z:0},{x:0,y:1,z:0});
assert.equal(listener.positionY.value,2);assert.equal(listener.forwardX.value,1);
const emitter=mixer.source(node(),{x:1,y:1.6,z:-1},'voice');
assert.equal(emitter.panner.panningModel,'HRTF');assert.equal(emitter.panner.refDistance,.68);assert.equal(emitter.panner.distanceModel,'inverse');
emitter.move({x:-1,y:1.7,z:3});assert.equal(emitter.panner.positionX.value,-1);assert.equal(emitter.panner.positionY.value,1.7);assert.equal(emitter.panner.positionZ.value,3);
emitter.dispose();mixer.mute(true);assert.equal(mixer.master.gain.value,0);mixer.mute(false);assert.equal(mixer.master.gain.value,1);
console.log('PASS: HRTF panner follows animated source, real 3D listener, distance, furniture obstruction, mute and room bus');
