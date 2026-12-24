// First-person anatomical detail. All dimensions are in the authored GLB's
// local units; the existing scaled macro head controls projection and rig.
import * as THREE from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';
import {FP_WINGS} from './roach-wing-geometry.js';
import {createWingMotion,advanceWingMotion} from './fp-wing-motion.js';

function fp(mesh){
 mesh.layers.set(1);mesh.userData.firstPerson=true;
 mesh.castShadow=mesh.receiveShadow=false;mesh.frustumCulled=false;return mesh;
}
function ellipsoid(parent,material,position,scale,segments=20){
 const m=fp(new THREE.Mesh(new THREE.SphereGeometry(1,segments,Math.max(8,segments/2)),material));
 m.position.set(...position);m.scale.set(...scale);parent.add(m);return m;
}
function palpSegment(parent,from,to,r0,r1,material){
 const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),v=b.clone().sub(a);
 const m=fp(new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,v.length(),10,1),material));
 m.position.copy(a).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
 parent.add(m);return m;
}
// Merge parts that move together into one indexed mesh. Palp detail costs
// one draw call per articulated palp rather than one per tiny segment.
function mergeRigidParts(parent,material){
 const parts=parent.children.filter(o=>o.isMesh),geometries=[];
 if(parts.length<2)return;
 for(const part of parts){part.updateMatrix();geometries.push(part.geometry.clone().applyMatrix4(part.matrix));}
 const merged=mergeGeometries(geometries,false);
 for(const g of geometries)g.dispose();
 if(!merged)return;
 for(const part of parts){parent.remove(part);part.geometry.dispose();}
 parent.add(fp(new THREE.Mesh(merged,material)));
}
// The original macro GLB is a deliberately cropped *open* head mesh.
// Continue its posterior rim into the actual artist's body geometry, instead
// of inventing a triangular cap or leaving the head floating over the floor.
export function createMacroTorso(world,head){
 let source=null;
 world.traverse(o=>{if(!source&&o.isSkinnedMesh&&o.material?.name==='smokey_br')source=o;});
 if(!source)return {visible(){}};
 const bodyIndex=source.skeleton.bones.findIndex(b=>b.name==='body');
 if(bodyIndex<0)return {visible(){}};
 const src=source.geometry,skin=src.attributes.skinIndex,weights=src.attributes.skinWeight;
 const bodyWeight=i=>{let w=0;for(let j=0;j<4;j++)if(skin.getComponent(i,j)===bodyIndex)w+=weights.getComponent(i,j);return w;};
 const indices=[];
 for(let i=0;i<src.index.count;i+=3){
  const a=src.index.getX(i),b=src.index.getX(i+1),c=src.index.getX(i+2);
  if(bodyWeight(a)>.45&&bodyWeight(b)>.45&&bodyWeight(c)>.45)indices.push(a,b,c);
 }
 if(!indices.length)return {visible(){}};
 const geometry=src.clone();geometry.setIndex(indices);geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight');geometry.morphAttributes={};
 // The high-resolution macro head uses the same source mesh coordinates
 // before the reduced-scale world armature transform. Match its rest space.
 const torso=fp(new THREE.Mesh(geometry,source.material));torso.name='FP authored connected thorax and abdomen';
 torso.position.y=.13061696;head.add(torso);
 return {visible(value){torso.visible=value;},mesh:torso};
}
function ommatidiaMap(){
 // Tiny low-contrast hexagonal relief, not large black-white eyes or pupils.
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
 ctx.fillStyle='#777';ctx.fillRect(0,0,256,256);
 const r=6,dx=Math.sqrt(3)*r,dy=1.5*r;
 for(let row=-1;row<32;row++)for(let col=-1;col<27;col++){
  const x=col*dx+row%2*dx*.5,y=row*dy;
  const grad=ctx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'#a1a1a1');grad.addColorStop(.72,'#888');grad.addColorStop(1,'#707070');
  ctx.fillStyle=grad;ctx.beginPath();for(let i=0;i<6;i++){const a=Math.PI/3*i-Math.PI/6;ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}ctx.closePath();ctx.fill();
 }
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);return t;
}
export function createMacroAnatomy(head,{software=false}={}){
 const group=new THREE.Group();group.name='Macro lateral compound eyes and chewing mouthparts';group.layers.set(1);
 // The mesh primitive is under the original armature offset.
 group.position.y=.13061696;head.add(group);
 const eyes=new THREE.MeshPhysicalMaterial({color:0x211614,roughness:.55,metalness:0,clearcoat:.08,clearcoatRoughness:.48});
 if(!software){eyes.bumpMap=ommatidiaMap();eyes.bumpScale=.000032;}
 const cuticle=new THREE.MeshStandardMaterial({color:0x643822,roughness:.47,metalness:0});
 const mandibleMat=new THREE.MeshStandardMaterial({color:0x452718,roughness:.37,metalness:0});
 const jointMat=new THREE.MeshStandardMaterial({color:0x876047,roughness:.56,metalness:0});
 const jaws=[],palps=[];
 for(const s of [-1,1]){
  // Compound eyes wrap around the lateral head; mostly recessed in the
  // capsule. No large forward-facing pupils.
  const eye=ellipsoid(group,eyes,[s*.157,.288,.485],[.048,.061,.085],24);
  eye.rotation.z=-s*.24;eye.rotation.y=s*.23;
  const jaw=new THREE.Group();jaw.position.set(s*.060,.195,.592);jaw.layers.set(1);group.add(jaw);
  const base=ellipsoid(jaw,mandibleMat,[s*.015,-.003,.019],[.041,.028,.047],16);
  base.rotation.y=-s*.23;
  const tip=ellipsoid(jaw,mandibleMat,[-s*.019,-.009,.058],[.027,.018,.032],14);tip.rotation.y=-s*.52;
  mergeRigidParts(jaw,mandibleMat);jaws.push({jaw,s});
  // Five short maxillary palp segments; three smaller labial segments.
  for(const [n,x,y,z,length] of [[5,.099,.181,.568,.111],[3,.040,.174,.607,.061]]){
   const pivot=new THREE.Group();pivot.layers.set(1);pivot.position.set(s*x,y,z);group.add(pivot);
   let p=[0,0,0];for(let i=0;i<n;i++){
    const u=(i+1)/n,next=[s*length*(.53*u-.18*u*u),-.026*u,length*u];
    const r0=(.014-.006*i/n)*(n===3?.68:1),r1=r0*.82;
    palpSegment(pivot,p,next,r0,r1,i%2?jointMat:cuticle);
    if(i<n-1)ellipsoid(pivot,jointMat,next,[r1,r1*.85,r1],12);
    p=next;
   }
   mergeRigidParts(pivot,cuticle);palps.push({pivot,s,phase:n===5?0:1.2});
  }
 }
 // Labrum is a modest plate above the paired mandibles, not a long beak.
 ellipsoid(group,cuticle,[0,.219,.615],[.066,.023,.033],18);
 function tick({clock=0,flying=false}={}){
  for(const {jaw,s} of jaws)jaw.rotation.y=s*(.045+.035*Math.sin(clock*2.6+s));
  for(const {pivot,s,phase} of palps){
   pivot.rotation.y=s*(.10+.065*Math.sin(clock*(flying?4.2:2.8)+phase+s));
   pivot.rotation.x=.045*Math.sin(clock*3.1+phase+s);
  }
 }
 return {tick,group};
}

// First-person-only wing animation. Bake the authored open pose offline,
// then attach the exact two meshes to fixed anatomical hinges. No skeleton,
// vertex rewrites, collision, physics or world-space binding in this pass.
export function createMacroWings(world,head,{torso=null}={}){
 const source=world.getObjectByName('wings');
 if(!source?.material)return {tick(){},reset(){},meshes:[],rig:{visible:false}};
 const rig=new THREE.Group();rig.name='FP rigid wing animation';rig.layers.set(1);head.add(rig);
 // Match the authored torso's bind-space offset, not the unshifted head origin.
 if(torso)rig.position.copy(torso.position);
 const wingMaterial=source.material.clone();
 // Tame harsh macro specular streaks without touching the external asset.
 wingMaterial.roughness=Math.max(.52,wingMaterial.roughness);
 const wings=FP_WINGS.map(part=>{
  const hinge=new THREE.Group();hinge.name='FP wing hinge '+part.side;hinge.layers.set(1);
  hinge.position.set(...part.pivot);
  // Embed each root slightly into the thorax so the seam remains covered as it rotates.
  if(torso)hinge.position.x-=part.side*.025;
  rig.add(hinge);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(part.positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(part.uvs,2));
  geo.setIndex(part.indices);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=fp(new THREE.Mesh(geo,wingMaterial));mesh.name='FP baked wing '+part.side;hinge.add(mesh);
  return {hinge,side:part.side,mesh};
 });
 const motion=createWingMotion();
 function applyPose(){
  rig.visible=motion.visible;
  // Fade only the tucked edge near zero extension; keep opaque authored PBR in flight.
  wingMaterial.opacity=motion.opacity*source.material.opacity;
  wingMaterial.transparent=motion.opacity<1||source.material.transparent;
  wingMaterial.depthWrite=motion.opacity>=1&&source.material.depthWrite;
  for(const {hinge,side} of wings){
   // Rigid hinge rotation only: no resizing, vertex rewriting or physics.
   hinge.rotation.z=side*motion.roll;
  }
 }
 function tick(input,extension,dt){
  advanceWingMotion(motion,input,extension,dt);
  applyPose();
 }
 function reset(){Object.assign(motion,createWingMotion());applyPose();}
 reset();
 return {tick,reset,rig,motion,meshes:wings.map(w=>w.mesh)};
}
