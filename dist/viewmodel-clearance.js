// First-person render-only near-plane guard. The whole viewmodel shifts
// together, so the wing hinges never detach from the head/torso.
import * as THREE from './vendor/three.module.min.js';
export function createViewmodelClearance(root,meshes){
 const matrix=new THREE.Matrix4();
 let offset=0;
 function maxCameraZ(camera){
  let max=-Infinity;
  for(const mesh of meshes){
   mesh.updateWorldMatrix(true,false);
   matrix.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
   const e=matrix.elements,p=mesh.geometry.attributes.position;
   // Exact support of the small rigid meshes (683 vertices total).
   // No allocations, skinning, bounding-box overestimation or vertex edits.
   for(let i=0;i<p.count;i++){
    const z=e[2]*p.getX(i)+e[6]*p.getY(i)+e[10]*p.getZ(i)+e[14];
    max=Math.max(max,z);
   }
  }
  return max;
 }
 function apply(camera,visible,dt){
  // root is the direct camera child. Caller sets the base pose each frame.
  camera.updateWorldMatrix(true,false);
  const required=visible?Math.max(0,maxCameraZ(camera)+camera.near+.0015):0;
  // Correct immediately if needed, recover slowly rather than jumping with each wingbeat.
  offset=Math.max(required,offset*Math.exp(-Math.max(0,dt)*12));
  if(required===0&&offset<.00001)offset=0;
  root.position.z-=offset;
  root.updateMatrix();
  return offset;
 }
 function reset(){offset=0;}
 return {apply,reset,maxCameraZ,get offset(){return offset;}};
}
