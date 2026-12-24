import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const b=fs.readFileSync(new URL('../dist/assets/authored/blue-white-slipper.glb',import.meta.url));
assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
assert.ok(b.length<2.2*1024*1024);
const n=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+n));
assert.equal(g.asset.extras.license,'CC0-1.0');
assert.equal(g.asset.extras.author,'Kin Chen');
assert.equal(g.meshes.length,2);
assert.equal(g.nodes.length,2);
assert.ok(!g.extensionsRequired?.length);
assert.equal(g.materials.length,3,'original sole has two separately assigned materials, plus blue strap');
for(const m of g.materials){assert.ok(m.normalTexture&&m.pbrMetallicRoughness.baseColorTexture);assert.equal(m.pbrMetallicRoughness.metallicFactor,0);assert.ok(m.pbrMetallicRoughness.roughnessFactor>=.39);}
assert.equal(g.meshes[0].primitives.length,2,'preserve material boundaries instead of faulty flattened atlas');
assert.equal(g.images.length,4,'one independently baked albedo and normal per authored mesh');
assert.ok(g.images.every(i=>i.mimeType==='image/png'&&Number.isInteger(i.bufferView)));
const sole=g.meshes[0].primitives[0],strap=g.meshes[1].primitives[0];
const bounds=p=>g.accessors[p.attributes.POSITION];
const aa=g.meshes[0].primitives.map(bounds),a={min:[0,1,2].map(i=>Math.min(...aa.map(x=>x.min[i]))),max:[0,1,2].map(i=>Math.max(...aa.map(x=>x.max[i])))},s=bounds(strap);
assert.ok(Math.abs(a.min[1]+.005)<1e-5);
assert.ok(Math.abs(a.max[2]-a.min[2]-.28)<1e-5);
assert.ok(s.max[1]>=.055&&s.min[2]<-.035&&s.max[2]>-.035,'source strap covers the forefoot region before child rotation');
const tris=g.meshes.reduce((count,m)=>count+m.primitives.reduce((sum,p)=>sum+g.accessors[p.indices].count/3,0),0);
assert.equal(tris,6190);
assert.ok(g.meshes.every(m=>m.primitives.every(p=>Number.isInteger(p.attributes.TEXCOORD_0))));
console.log('PASS: original CC0 single slipper, '+tris+' triangles, '+b.length+' bytes, original PBR maps and aligned sole/grip.');

import * as THREE from '../dist/vendor/three.module.min.js';
import {slipperGripOffset,SLIPPER_GRIP,SLIPPER_HIT,slipperContactFrame} from '../dist/slipper-contact.js';
const original=fs.readFileSync(new URL('../asset-sources/blue-white-slipper-original.blend',import.meta.url));
assert.equal(createHash('sha256').update(original).digest('hex'),'01900c5132d7460ba4589c6d2bc023fac1a4706ad5d273e347fe5c5c7846d844');
for(const angle of [0,.5,1.2,2.4,3.14]){
 const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(angle,.6,-angle*.4)),hand=new THREE.Vector3(.4,.9,.2);
 const origin=hand.clone().sub(slipperGripOffset(THREE,q));const anchor=new THREE.Vector3(...SLIPPER_GRIP).applyQuaternion(q).add(origin);
 assert.ok(anchor.distanceTo(hand)<1e-9,'heel anchor remains attached at every angle');
}
console.log('PASS: original Blender source checksum and continuous grip anchor.');
// The original toe is negative Z; the renderer flips the asset child.
assert.ok(SLIPPER_GRIP[2]<-s.max[2]-.05);
assert.ok(SLIPPER_HIT[2]>.025);
for(const y of [.03,.8,1.5]){
 const actor={x:.3,z:-.2},target={x:.7,y,z:.6},f=slipperContactFrame(THREE,actor,target);
 const toe=new THREE.Vector3(0,0,1).applyQuaternion(f.rotation);
 const contact=new THREE.Vector3(...SLIPPER_HIT).applyQuaternion(f.rotation).add(f.sole);
 assert.ok(contact.clone().sub(f.wrist).dot(toe)>.15);
 if(y<.35)assert.ok(Math.hypot(contact.x-target.x,contact.z-target.z)<1e-8);
}
console.log('PASS: heel grip behind strap; broad forefoot hits first.');
