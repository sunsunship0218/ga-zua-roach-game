import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {setNpcRenderBounds} from '../dist/npc-render-bounds.js';
import {warmFirstPersonWings} from '../dist/render-warmup.js';
const scene=new THREE.Scene(),actor=new THREE.Group(),root=new THREE.Group();
actor.scale.setScalar(.53);root.scale.setScalar(1/.53);scene.add(actor);actor.add(root);
const skinned=new THREE.SkinnedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
root.add(skinned);skinned.frustumCulled=false;
setNpcRenderBounds(actor,root);
assert.equal(skinned.frustumCulled,true);
for(const pose of [[0,0,0],[.9,1.7,0],[-.5,2.1,.3],[.5,.15,.7]]){
 assert(skinned.boundingSphere.clone().applyMatrix4(skinned.matrixWorld).containsPoint(new THREE.Vector3(...pose)));
}
actor.position.set(0,0,10);actor.updateWorldMatrix(true,true);
const camera=new THREE.PerspectiveCamera(73,390/844,.006,35);
camera.updateMatrixWorld();
const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
assert.equal(frustum.intersectsObject(skinned),false);
actor.position.set(0,0,-2);actor.updateWorldMatrix(true,true);assert.equal(frustum.intersectsObject(skinned),true);
const fp=new THREE.Group(),rig=new THREE.Group();rig.name='FP rigid wing animation';rig.visible=false;fp.add(rig);
const map=new THREE.Texture(),mat=new THREE.MeshStandardMaterial({map,transparent:true,depthWrite:false});
rig.add(new THREE.Mesh(new THREE.BoxGeometry(),mat),new THREE.Mesh(new THREE.BoxGeometry(),mat));
let variants=[],uploads=0;
await warmFirstPersonWings({initTexture(t){assert.equal(t,map);uploads++},async compileAsync(o,c,s){assert.equal(o,rig);assert.equal(c.layers.mask,2);assert.equal(s,scene);variants.push([mat.transparent,mat.depthWrite]);}},scene,camera,fp);
assert.equal(uploads,1);assert.deepEqual(variants,[[true,false],[false,true]]);
assert.equal(mat.transparent,true);assert.equal(mat.depthWrite,false);assert.equal(rig.visible,false);assert.equal(camera.layers.mask,1);
await assert.rejects(warmFirstPersonWings({initTexture(){},async compileAsync(){throw Error('compile failure')}},scene,camera,fp));
assert.equal(mat.transparent,true);assert.equal(mat.depthWrite,false);
console.log('PASS: conservative animated NPC frustum and first-flight shader warmup');