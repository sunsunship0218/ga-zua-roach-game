// Offline retarget of the existing Quaternius UAL clips onto a VALID rig.
// No synthetic character or motion generation; preserve source skin/texture data.
import fs from 'node:fs';
import path from 'node:path';
import * as T from '../dist/vendor/three.module.min.js';
import {VALID_BONE_MAP,VALID_NPCS} from '../dist/valid-npc-map.js';
const Q=()=>new T.Quaternion(),V=()=>new T.Vector3();
const read=f=>{const b=fs.readFileSync(f),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n));return {j,bin:b.subarray(28+n)};};
function hierarchy(j){
 const nodes=j.nodes.map(n=>{const o=new T.Object3D();o.name=n.name||'';if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);if(n.matrix)o.applyMatrix4(new T.Matrix4().fromArray(n.matrix));return o;});
 j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
 const scene=new T.Group();j.scenes[j.scene??0].nodes.forEach(i=>scene.add(nodes[i]));scene.updateMatrixWorld(true);
 return {scene,nodes,byName:new Map(nodes.map((n,i)=>[n.name,{n,i}])),rest:nodes.map(n=>({q:n.getWorldQuaternion(Q()),p:n.getWorldPosition(V()),local:n.quaternion.clone(),pos:n.position.clone()}))};
}
function floats(g,i){
 const a=g.j.accessors[i],v=g.j.bufferViews[a.bufferView],size={SCALAR:1,VEC3:3,VEC4:4}[a.type];
 if(a.componentType!==5126||v.buffer!==0||!size)throw Error('Expected float animation accessor');
 const data=new Float32Array(a.count*size);for(let k=0;k<a.count;k++)for(let c=0;c<size;c++)data[k*size+c]=g.bin.readFloatLE((v.byteOffset||0)+(a.byteOffset||0)+k*(v.byteStride||size*4)+c*4);return data;
}
function makeSourceClip(g,a,src){
 const tracks=a.channels.map(c=>{const s=a.samplers[c.sampler],target=src.nodes[c.target.node],p=c.target.path,prop=p==='translation'?'position':p==='rotation'?'quaternion':'scale',name=target.uuid+'.'+prop,ts=floats(g,s.input),vs=floats(g,s.output);return p==='rotation'?new T.QuaternionKeyframeTrack(name,ts,vs):new T.VectorKeyframeTrack(name,ts,vs);});
 return new T.AnimationClip(a.name,-1,tracks);
}
function writeGLB(file,g,parts){
 const bytes=Buffer.concat(parts);g.j.buffers[0].byteLength=bytes.length;
 let json=Buffer.from(JSON.stringify(g.j));let pad=(4-json.length%4)%4;json=Buffer.concat([json,Buffer.alloc(pad,32)]);const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+bytes.length,8);
 const jh=Buffer.alloc(8),bh=Buffer.alloc(8);jh.writeUInt32LE(json.length);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bytes.length);bh.writeUInt32LE(0x004e4942,4);fs.writeFileSync(file,Buffer.concat([header,jh,json,bh,bytes]));
}
const keep=new Set(['MouthOpen_h','Shout_h','JawCompress_h','Rdisgust_h','Ldisgust_h','ReyeClose_h','LeyeClose_h','ReyeOpen_h','LeyeOpen_h','Rsquint_h','Lsquint_h','RbrowUp_h','LbrowUp_h','RRbrowUp_h','LLbrowUp_h','RbrowDown_h','LbrowDown_h','RRbrowDown_h','LLbrowDown_h','RmouthSad_h','LmouthSad_h','RsmileClose_h','LsmileClose_h','RneckTension_h','LneckTension_h','AE_AA_h','AO_a_h','UW_U_h','FV_h','MPB_Up_h','MPB_Down_h','t_MouthOpen_h','t_Shout_h','t_JawCompress_h','t_AE_AA_h','t_AO_a_h','t_UW_U_h','t_FV_h','t_MPB_h']);
function pruneMorphs(j){for(const m of j.meshes){const names=m.extras?.targetNames;if(!names)continue;const idx=names.flatMap((n,i)=>keep.has(n.split('.').at(-1))?[i]:[]);if(!idx.length)continue;m.extras.targetNames=idx.map(i=>names[i]);if(m.weights)m.weights=idx.map(i=>m.weights[i]);for(const p of m.primitives)if(p.targets)p.targets=idx.map(i=>p.targets[i]);}}
const source=read('dist/assets/authored/npc-mannequin.glb');
for(const name of VALID_NPCS){
 const g=read('asset-sources/valid/'+name+'.glb'),src=hierarchy(source.j),dst=hierarchy(g.j);
 const pairs=Object.entries(VALID_BONE_MAP).map(([a,b])=>({a:src.byName.get(a),b:dst.byName.get(b)})).filter(p=>p.a&&p.b);
 const map=new Map(pairs.map(p=>[p.b.n,p]));const srcHip=src.byName.get('pelvis'),dstHip=dst.byName.get('Hips');
 const legRatio=(dst.rest[dstHip.i].p.y/Math.max(.1,src.rest[srcHip.i].p.y));
 const srcFeet=['ball_l','ball_r'].map(n=>src.byName.get(n)),dstFeet=['LeftToeBase','RightToeBase'].map(n=>dst.byName.get(n));
 const parts=[g.bin];let offset=g.bin.length;
 function append(values,type,count,extrema){const a=new Float32Array(values),bytes=Buffer.from(a.buffer);const bv=g.j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1;parts.push(bytes);offset+=bytes.length;return g.j.accessors.push({bufferView:bv,componentType:5126,count,type,...extrema})-1;}
 const clips=[];const mix=new T.AnimationMixer(src.scene);
 for(const sourceAnim of source.j.animations){
  mix.stopAllAction();for(let i=0;i<src.nodes.length;i++){src.nodes[i].quaternion.copy(src.rest[i].local);src.nodes[i].position.copy(src.rest[i].pos);}
  const clip=makeSourceClip(source,sourceAnim,src),action=mix.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;
  const count=Math.ceil(clip.duration*30)+1,times=Array.from({length:count},(_,i)=>Math.min(clip.duration,i/30)),rot=new Map(pairs.map(p=>[p.b.i,[]])),hips=[];
  for(const time of times){
   action.time=time;mix.update(0);src.scene.updateMatrixWorld(true);
   dstHip.n.position.copy(dst.rest[dstHip.i].pos).add(srcHip.n.getWorldPosition(V()).sub(src.rest[srcHip.i].p).multiplyScalar(legRatio));
   function apply(o,parentQ){
    const p=map.get(o);
    if(p){const world=p.a.n.getWorldQuaternion(Q()).multiply(src.rest[p.a.i].q.clone().invert()).multiply(dst.rest[p.b.i].q);
     o.quaternion.copy(parentQ.clone().invert().multiply(world).normalize());const arr=rot.get(p.b.i),q=o.quaternion;if(arr.length&&q.x*arr.at(-4)+q.y*arr.at(-3)+q.z*arr.at(-2)+q.w*arr.at(-1)<0)arr.push(-q.x,-q.y,-q.z,-q.w);else arr.push(...q.toArray());}
    const w=parentQ.clone().multiply(o.quaternion);for(const child of o.children)apply(child,w);
   }
   apply(dst.scene,Q());dst.scene.updateMatrixWorld(true);
   const sf=Math.min(...srcFeet.map(f=>f.n.getWorldPosition(V()).y-src.rest[f.i].p.y)),df=Math.min(...dstFeet.map(f=>f.n.getWorldPosition(V()).y-dst.rest[f.i].p.y));
   dstHip.n.position.y+=T.MathUtils.clamp(sf*legRatio-df,-.14,.14);hips.push(...dstHip.n.position.toArray());
  }
  const timeIndex=append(times,'SCALAR',count,{min:[0],max:[times.at(-1)]});const out={name:clip.name,channels:[],samplers:[]};
  for(const [i,r] of rot){const o=append(r,'VEC4',count,{});out.channels.push({sampler:out.samplers.length,target:{node:i,path:'rotation'}});out.samplers.push({input:timeIndex,output:o,interpolation:'LINEAR'});}
  const h=append(hips,'VEC3',count,{});out.channels.push({sampler:out.samplers.length,target:{node:dstHip.i,path:'translation'}});out.samplers.push({input:timeIndex,output:h,interpolation:'LINEAR'});clips.push(out);
  mix.uncacheClip(clip);
 }
 g.j.animations=clips;pruneMorphs(g.j);g.j.asset.copyright='VALID: Copyright (c) 2022 Tiffany Do, MIT; UAL animation: Quaternius CC0';
 const outfile='dist/assets/authored/valid/'+name+'.glb';writeGLB(outfile,g,parts);console.log(name,pairs.length,'bones',clips.length,'clips',fs.statSync(outfile).size,'bytes',g.j.meshes[0].extras.targetNames.length,'face targets');
}
