import * as THREE from './vendor/three.module.min.js';

// Use a conservative actor-local sphere, not a rest-pose skinned bound.
// Covers running, crouching and fully extended strikes; Three tests both
// the player and shadow camera frusta without scanning skinned vertices.
export function setNpcRenderBounds(parent,root){
 parent.updateWorldMatrix(true,true);
 const centre=parent.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.95,0));
 const worldSphere=new THREE.Sphere(centre,1.55);
 const inverse=new THREE.Matrix4();
 root.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  inverse.copy(o.matrixWorld).invert();
  o.boundingSphere=worldSphere.clone().applyMatrix4(inverse);
  o.frustumCulled=true;
 });
}