// First-person anatomical detail. All dimensions are in the authored GLB's
// local units; the existing scaled macro head controls projection and rig.
import * as THREE from './vendor/three.module.min.js';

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
 const eyes=new THREE.MeshPhysicalMaterial({color:0x211614,roughness:.42,metalness:0,clearcoat:.24,clearcoatRoughness:.36});
 if(!software){eyes.bumpMap=ommatidiaMap();eyes.bumpScale=.010;}
 const cuticle=new THREE.MeshStandardMaterial({color:0x643822,roughness:.47,metalness:0});
 const mandibleMat=new THREE.MeshStandardMaterial({color:0x452718,roughness:.37,metalness:0});
 const jointMat=new THREE.MeshStandardMaterial({color:0x876047,roughness:.56,metalness:0});
 const jaws=[],palps=[];
 for(const s of [-1,1]){
  // Compound eyes wrap around the lateral head; mostly recessed in the
  // capsule. No large forward-facing pupils.
  const eye=ellipsoid(group,eyes,[s*.174,.314,.478],[.065,.084,.103],32);
  eye.rotation.z=-s*.24;eye.rotation.y=s*.23;
  const jaw=new THREE.Group();jaw.position.set(s*.066,.247,.615);jaw.layers.set(1);group.add(jaw);
  const base=ellipsoid(jaw,mandibleMat,[s*.015,-.003,.019],[.052,.040,.065],20);
  base.rotation.y=-s*.23;
  const tip=ellipsoid(jaw,mandibleMat,[-s*.019,-.009,.058],[.036,.025,.043],18);tip.rotation.y=-s*.52;
  jaws.push({jaw,s});
  // Five short maxillary palp segments; three smaller labial segments.
  for(const [n,x,y,z,length] of [[5,.115,.229,.595,.145],[3,.047,.219,.638,.078]]){
   const pivot=new THREE.Group();pivot.layers.set(1);pivot.position.set(s*x,y,z);group.add(pivot);
   let p=[0,0,0];for(let i=0;i<n;i++){
    const u=(i+1)/n,next=[s*length*(.53*u-.18*u*u),-.026*u,length*u];
    const r0=(.014-.006*i/n)*(n===3?.68:1),r1=r0*.82;
    palpSegment(pivot,p,next,r0,r1,i%2?jointMat:cuticle);
    if(i<n-1)ellipsoid(pivot,jointMat,next,[r1,r1*.85,r1],12);
    p=next;
   }
   palps.push({pivot,s,phase:n===5?0:1.2});
  }
 }
 // Labrum is a modest plate above the paired mandibles, not a long beak.
 ellipsoid(group,cuticle,[0,.282,.627],[.086,.028,.045],24);
 function tick({clock=0,flying=false}={}){
  for(const {jaw,s} of jaws)jaw.rotation.y=s*(.045+.035*Math.sin(clock*2.6+s));
  for(const {pivot,s,phase} of palps){
   pivot.rotation.y=s*(.10+.065*Math.sin(clock*(flying?4.2:2.8)+phase+s));
   pivot.rotation.x=.045*Math.sin(clock*3.1+phase+s);
  }
 }
 return {tick,group};
}

// Use the exact authored wing geometry, skin weights, textures and current
// bone animation. Copy the deformed mesh into the macro head's local frame;
// this is not a synthetic screen overlay or a second independent animation.
export function createMacroWings(world,head){
 const sources=[],matrix=new THREE.Matrix4(),v=new THREE.Vector3();
 world.traverse(o=>{if(o.isSkinnedMesh&&o.material?.name==='wings')sources.push(o);});
 const copies=sources.map(source=>{
  const geo=source.geometry.clone();geo.deleteAttribute('skinIndex');geo.deleteAttribute('skinWeight');geo.morphAttributes={};
  const mesh=fp(new THREE.Mesh(geo,source.material));mesh.name='FP authored animated wing membrane';mesh.visible=false;
  head.add(mesh);return {source,mesh};
 });
 function tick(visible){
  for(const {source,mesh} of copies)mesh.visible=visible;
  if(!visible||!copies.length)return;
  world.updateWorldMatrix(true,true);
  for(const {source,mesh} of copies){
   matrix.copy(world.matrixWorld).invert().multiply(source.matrixWorld);
   const pos=mesh.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){source.getVertexPosition(i,v).applyMatrix4(matrix);pos.setXYZ(i,v.x,v.y,v.z);}
   pos.needsUpdate=true;mesh.geometry.computeVertexNormals();
  }
 }
 return {tick};
}
