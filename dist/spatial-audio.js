import {FURNITURE} from './collision.js';
// World distances are metres. Native Web Audio HRTF is the same panner
// used internally by Three.js PositionalAudio.
export const SPATIAL_PROFILES={
 voice:{refDistance:.68,rolloffFactor:.70,maxDistance:12},
 step:{refDistance:.42,rolloffFactor:.92,maxDistance:12}
};
export const distanceBetween=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export function inverseDistanceGain(distance,profile){
 const d=Math.max(profile.refDistance,Math.min(profile.maxDistance,distance));
 return profile.refDistance/(profile.refDistance+profile.rolloffFactor*(d-profile.refDistance));
}
// A segment-box intersection is enough for the small room: no expensive
// scene raycasts per audio frame. Only substantial furniture occludes.
export function isOccluded(a,b,boxes=FURNITURE){
 return boxes.some(o=>{
  if(o.hw<.1||o.hd<.1)return false;
  let lo=.015,hi=.985;
  for(const [axis,min,max] of [['x',o.x-o.hw,o.x+o.hw],['y',o.bottom,o.top],['z',o.z-o.hd,o.z+o.hd]]){
   const d=b[axis]-a[axis];
   if(Math.abs(d)<1e-6){if(a[axis]<min||a[axis]>max)return false;continue;}
   let p=(min-a[axis])/d,q=(max-a[axis])/d;if(p>q)[p,q]=[q,p];
   lo=Math.max(lo,p);hi=Math.min(hi,q);if(lo>hi)return false;
  }
  return true;
 });
}
export function acousticTarget(listener,source){
 const d=distanceBetween(listener,source),occluded=isOccluded(listener,source);
 const cutoff=Math.max(4000,15000/(1+.38*d));
 return {distance:d,occluded,cutoff:occluded?Math.min(cutoff,1250):cutoff,transmission:occluded?.52:1};
}
function vector(target,prefix,v){
 const x=target[prefix+'X'],y=target[prefix+'Y'],z=target[prefix+'Z'];
 if(x&&y&&z){x.value=v.x;y.value=v.y;z.value=v.z;return true;}return false;
}
export function setListenerPose(listener,position,forward,up){
 if(!vector(listener,'position',position))listener.setPosition(position.x,position.y,position.z);
 if(!vector(listener,'forward',forward)||!vector(listener,'up',up))
  listener.setOrientation(forward.x,forward.y,forward.z,up.x,up.y,up.z);
}
function setSourcePosition(panner,p){
 if(!vector(panner,'position',p))panner.setPosition(p.x,p.y,p.z);
}
export function createSpatialMixer(ctx){
 const master=ctx.createGain();master.gain.value=1;
 const limiter=ctx.createDynamicsCompressor();
 limiter.threshold.value=-4;limiter.knee.value=6;limiter.ratio.value=5;
 limiter.attack.value=.005;limiter.release.value=.15;
 master.connect(limiter);limiter.connect(ctx.destination);
 // Short, quiet tiled-room early reflections and decay (not a sampled IR).
 const convolver=ctx.createConvolver(),wet=ctx.createGain();
 const sampleRate=ctx.sampleRate,frames=Math.round(sampleRate*.28),ir=ctx.createBuffer(2,frames,sampleRate);
 for(let ch=0;ch<2;ch++){
  const data=ir.getChannelData(ch);let random=12345+ch*971,prev=0;
  for(let i=Math.floor(sampleRate*.009);i<frames;i++){
   random=(Math.imul(random,1664525)+1013904223)>>>0;
   const noise=random/4294967296*2-1;prev=prev*.60+noise*.40;
   data[i]=prev*.35*Math.pow(1-i/frames,3.6);
  }
  for(const [delay,gain] of [[.012,.55],[.023,.32],[.037,.18],[.056,.12]]){
   const i=Math.round((delay+ch*.0013)*sampleRate);if(i<frames)data[i]+=gain;
  }
 }
 convolver.buffer=ir;wet.gain.value=.10;convolver.connect(wet);wet.connect(master);
 let listener={x:0,y:.03,z:.8},forward={x:0,y:0,z:-1},up={x:0,y:1,z:0};
 let silent=false;
 function pose(position,direction,vertical){
  listener={x:position.x,y:position.y,z:position.z};forward=direction;up=vertical;
  setListenerPose(ctx.listener,listener,forward,up);
 }
 function mute(value){
  if(silent===value)return;silent=value;
  master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setTargetAtTime(value?0:1,ctx.currentTime,.015);
 }
 function source(input,position,kind){
  const profile=SPATIAL_PROFILES[kind],panner=ctx.createPanner();
  try{panner.panningModel='HRTF';}catch{panner.panningModel='equalpower';}
  panner.distanceModel='inverse';
  Object.assign(panner,profile);
  const low=ctx.createBiquadFilter(),block=ctx.createGain();low.type='lowpass';low.Q.value=.5;
  input.connect(low);low.connect(block);block.connect(panner);panner.connect(master);panner.connect(convolver);
  let initialized=false,disposed=false;
  function move(position){
   if(disposed)return;
   const target=acousticTarget(listener,position);
   setSourcePosition(panner,position);
   if(!initialized){low.frequency.value=target.cutoff;block.gain.value=target.transmission;initialized=true;}
   else{
    const now=ctx.currentTime;
    low.frequency.setTargetAtTime(target.cutoff,now,.065);block.gain.setTargetAtTime(target.transmission,now,.065);
   }
  }
  function dispose(){if(disposed)return;disposed=true;for(const node of [input,low,block,panner])try{node.disconnect();}catch{}}
  move(position);
  return {move,dispose,panner};
 }
 console.info('SpatialAudio ready: HRTF + room reflections');
 return {master,pose,mute,source};
}
