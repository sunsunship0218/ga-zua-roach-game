import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createMacroWings} from '../dist/roach-firstperson.js';
import {createViewmodelClearance} from '../dist/viewmodel-clearance.js';
import {gameplayNearPlane,portraitViewmodelOffset} from '../dist/camera-balance.js';
const camera=new THREE.PerspectiveCamera(73,1,gameplayNearPlane(false),35);
camera.position.set(2,.8,1);camera.rotation.set(.4,.9,.3);
const vm=new THREE.Group(),head=new THREE.Group(),world=new THREE.Group();
camera.add(vm);vm.add(head);
head.rotation.y=Math.PI;head.scale.setScalar(.034);head.position.set(0,-.037,-.034);
const source=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshPhysicalMaterial({roughness:.3}));
source.name='wings';world.add(source);
const torso=new THREE.Group();torso.position.y=.13061696;head.add(torso);
const wing=createMacroWings(world,head,{torso}),guard=createViewmodelClearance(vm,wing.meshes);
const hinges=wing.rig.children.map(h=>h.position.clone());
let clipped=0,cases=0,maxShift=0;
for(const aspect of [.46,.8,1.78])for(const pitch of [-.20,0,.20])
 for(const yaw of [-.16,0,.16])for(const roll of [-.15,0,.15])for(const extension of [.01,.25,.5,.75,1]){
  const framing=portraitViewmodelOffset(aspect);
  const baseZ=framing.z+.0034;
  vm.position.set(0,framing.y,baseZ);vm.rotation.set(pitch,yaw,roll);
  camera.aspect=aspect;camera.updateProjectionMatrix();camera.updateWorldMatrix(true,false);
  wing.tick({flying:true,flapping:true},extension,.016);guard.reset();
  if(guard.maxCameraZ(camera)>-camera.near)clipped++;
  const shift=guard.apply(camera,true,1/60);maxShift=Math.max(shift,maxShift);
  assert(guard.maxCameraZ(camera)<=-camera.near-.0015+1e-8,'all authored wing vertices stay ahead of the near plane');
  assert.equal(vm.position.z,baseZ-shift,'only common render mount shifts');
  wing.rig.children.forEach((h,i)=>assert(h.position.equals(hinges[i])));
  assert.equal(source.material.roughness,.3,'external material unchanged');
  cases++;
 }
assert(clipped>0,'regression fixture actually reproduces clipping');
assert(maxShift<.021,'bounded common model offset');
console.log('PASS:',cases,'attitudes, previous clipped:',clipped,'after: 0, max correction:',maxShift.toFixed(5),'m');
