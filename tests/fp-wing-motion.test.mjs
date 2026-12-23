import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createMacroWings} from '../dist/roach-firstperson.js';
import {createWingMotion,advanceWingMotion} from '../dist/fp-wing-motion.js';
const flying={flying:true,flapping:true},glide={flying:true,gliding:true};
for(const fps of [30,60,120]){
 const dt=1/fps,s=createWingMotion();
 assert.equal(s.visible,false);
 let p=s.roll;
 for(let i=0;i<fps/3;i++){
  const ext=Math.min(1,(i+1)*dt*9);
  advanceWingMotion(s,flying,ext,dt);
  assert(s.visible);
  assert(Math.abs(s.roll-p)<.65,'no sudden open-pose jump');
  p=s.roll;
 }
 assert.equal(s.mode,'flapping');
 const phase=s.phase,power=s.power;
 advanceWingMotion(s,glide,1,0);
 assert.equal(s.phase,phase);assert.equal(s.power,power);
 for(let i=0;i<fps/3;i++)advanceWingMotion(s,glide,1,dt);
 assert.equal(s.power,0);assert.equal(s.mode,'gliding');
 assert(s.visible);
 for(let i=0;i<fps/3;i++){
  const ext=Math.max(0,1-(i+1)*dt*5);
  advanceWingMotion(s,{},ext,dt);
  assert.equal(s.visible,ext>0,'remain present until folding is complete');
 }
 assert.equal(s.mode,'folded');assert.equal(s.roll,-1.12);
}
console.log('PASS: continuous wing phase, opening, power/glide blend, landing, and 30/60/120 FPS');

const world=new THREE.Group(),source=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshPhysicalMaterial());
source.name='wings';world.add(source);
const head=new THREE.Group(),camera=new THREE.PerspectiveCamera(73,1.45,.0006,35);
head.rotation.y=Math.PI;head.scale.setScalar(.034);head.position.set(0,-.037,-.034);
const wings=createMacroWings(world,head),hinges=wings.rig.children,roots=hinges.map(h=>h.position.clone());
for(let i=0;i<=100;i++){
 const extension=i/100;
 wings.tick(flying,extension,1/60);head.updateMatrixWorld(true);
 for(let k=0;k<hinges.length;k++){
  const hinge=hinges[k],mesh=hinge.children[0];
  assert(hinge.position.equals(roots[k]),'fixed anatomical pivot');
  assert(hinge.scale.equals(new THREE.Vector3(1,1,1)),'no wing stretching');
  assert.equal(mesh.material.opacity,wings.motion.opacity);
  assert.notEqual(mesh.material,source.material,'world material is not modified');
  const pos=mesh.geometry.attributes.position;
  for(let j=0;j<pos.count;j++){
   const vertex=new THREE.Vector3().fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld);
   assert(vertex.z < -camera.near,'base camera near-plane clearance throughout the transition');
  }
 }
}
assert.equal(source.material.opacity,1);assert.equal(wings.motion.opacity,1);
assert.equal(hinges[0].children[0].material.transparent,false);
wings.reset();assert.equal(wings.rig.visible,false);assert.equal(wings.motion.opacity,0);
console.log('PASS: actual wing mesh fixed hinges, unchanged length, independent material, camera clearance');
