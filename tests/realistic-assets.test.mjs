import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const dir=new URL('../dist/assets/authored/realistic/',import.meta.url);
const metrics=JSON.parse(fs.readFileSync(new URL('metrics.json',dir)));
const names=['bed','chair','nightstand','dresser','fridge','oven','sink','lamp','desk','wardrobe','cabinet','upper','island','microwave'];
let bytes=0,triangles=0;
for(const name of names){
 const glb=fs.readFileSync(new URL(name+'.glb',dir));
 assert.equal(glb.toString('ascii',0,4),'glTF');assert.equal(glb.readUInt32LE(8),glb.length);
 const n=glb.readUInt32LE(12),g=JSON.parse(glb.toString('utf8',20,20+n));
 assert.equal(g.asset.version,'2.0');assert.ok(g.meshes.length>0);assert.ok(g.materials.length>0);
 assert.ok(!g.animations?.length,'static furniture');
 const binSize=glb.readUInt32LE(20+n);
 for(const v of g.bufferViews){assert.ok((v.byteOffset??0)+v.byteLength<=binSize);assert.equal(v.buffer,0);}
 for(const im of g.images??[]){assert.ok(['image/jpeg','image/png'].includes(im.mimeType));assert.notEqual(im.bufferView,undefined);}
 for(const t of g.textures??[])assert.ok(Number.isInteger(t.source));
 for(const m of g.meshes)for(const p of m.primitives){const a=g.accessors[p.attributes.POSITION];assert.ok(a.count>2);assert.ok([...a.min,...a.max].every(Number.isFinite));triangles+=g.accessors[p.indices].count/3;}
 assert.equal(metrics[name].bytes,glb.length);bytes+=glb.length;
 if(['desk','bed','oven','chair','nightstand','wardrobe','lamp'].includes(name))assert.ok(g.materials.some(m=>m.normalTexture),'keep measured normal detail '+name);
}
assert.ok(bytes<6.5*1024*1024);assert.ok(triangles<95000);
assert.ok(fs.readFileSync(new URL('credits.txt',dir),'utf8').includes('CC BY'));
console.log('PASS: 14 embedded GLBs; '+bytes+' bytes, '+triangles+' triangles, bounded mobile asset budget and scanned PBR maps');
