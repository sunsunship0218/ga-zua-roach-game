// Lightweight soft-rubber presentation rig. The shoe's heel is rigidly held;
// its midsole and forefoot bend with inertial lag, then damp back to rest.
// These dynamics never alter gameplay collision or the rhythm clock.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const FLEX_HINGES=Object.freeze([-.135,-.055,.065]);
export function slipperWeights(z){
 // Make the held heel rigid; blend the rest of the original geometry by length.
 const middle=smooth(z,-.105,-.015),tip=smooth(z,.065,.135);
 return [1-middle,middle*(1-tip),middle*tip];
}
export function createRubberSpring(){
 let bend=0,tip=0,bendRate=0,tipRate=0,previousContact=0,impactAge=10;
 function reset(){bend=tip=bendRate=tipRate=previousContact=0;impactAge=10;}
 function step(dt,{normalAcceleration=0,angularAcceleration=0,angularVelocity=0,contact=0,active=true}={}){
  if(!active){reset();return {bend:0,tip:0};}
  const d=clamp(dt,0,.05),c=clamp(contact,0,1);
  if(c>.94&&previousContact<=.94){impactAge=0;tipRate-=1.5;}
  previousContact=c;impactAge+=d;
  const goal=clamp(normalAcceleration*.009+angularAcceleration*.0025+angularVelocity*.012,-.34,.34);
  // Semi-implicit spring steps stay stable on slower phones with frame spikes.
  const n=Math.max(1,Math.ceil(d*180)),h=d/n;
  for(let i=0;i<n;i++){
   bendRate+=(185*(goal-bend)-13*bendRate)*h;bend=clamp(bend+bendRate*h,-.37,.37);
   tipRate+=(250*(bend*.75-tip)-11*tipRate)*h;tip=clamp(tip+tipRate*h,-.28,.28);
  }
  // At impact the loaded forefoot is pressed flat. The free end can only
  // recoil away from the floor. This preserves the physical hit anchor.
  const flatten=smooth(c,.82,.99);
  const bounce=-.15*Math.sin(Math.min(1,impactAge/.22)*Math.PI)*Math.exp(-impactAge*8);
  return {bend:bend*(1-flatten),tip:tip*(1-flatten)+flatten*Math.min(0,bounce)};
 }
 return {step,reset};
}
export function createSlipperFlexRig(THREE,group){
 group.updateMatrixWorld(true);
 const source=[];group.traverse(o=>{if(o.isMesh)source.push(o);});
 const inverse=group.matrixWorld.clone().invert(),parts=source.map(o=>{
  const geometry=o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld));
  const pos=geometry.attributes.position,indices=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4);
  for(let i=0;i<pos.count;i++){const w=slipperWeights(pos.getZ(i));for(let j=0;j<3;j++){indices[i*4+j]=j;weights[i*4+j]=w[j];}}
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const mesh=new THREE.SkinnedMesh(geometry,o.material);mesh.name=o.name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;return mesh;
 });
 const bones=FLEX_HINGES.map((z,i)=>{const b=new THREE.Bone();b.name=['Heel','Midsole','Forefoot'][i];b.position.z=z-(i?FLEX_HINGES[i-1]:0);return b;});
 group.clear();group.add(bones[0],...parts);bones[0].add(bones[1]);bones[1].add(bones[2]);group.updateMatrixWorld(true);
 const skeleton=new THREE.Skeleton(bones);for(const mesh of parts)mesh.bind(skeleton);
 const spring=createRubberSpring(),lastPos=new THREE.Vector3(),lastQ=new THREE.Quaternion(),lastV=new THREE.Vector3(),vel=new THREE.Vector3(),acc=new THREE.Vector3(),delta=new THREE.Quaternion(),inv=new THREE.Quaternion(),matrix=new THREE.Matrix4();
 let initialized=false,lastAngular=0,lastOwner=null,lastMode='',pose={bend:0,tip:0};
 function apply(){bones[1].rotation.x=pose.bend;bones[2].rotation.x=pose.tip;}
 function tick(dt,mode,owner,contact=0){
  const active=mode!=='rest',pos=group.position,q=group.quaternion;
  if(!active){initialized=false;spring.reset();pose={bend:0,tip:0};apply();lastOwner=owner;lastMode=mode;return;}
  if(!initialized||owner!==lastOwner||mode!==lastMode){lastPos.copy(pos);lastQ.copy(q);lastV.set(0,0,0);lastAngular=0;initialized=true;lastOwner=owner;lastMode=mode;if(mode!=='deflected')spring.reset();}
  if(dt<=0)return;
  const d=clamp(dt,.001,.05),alpha=1-Math.exp(-d*45);
  vel.copy(pos).sub(lastPos).multiplyScalar(1/d);acc.copy(vel).sub(lastV).multiplyScalar(alpha/d).applyQuaternion(inv.copy(q).invert());
  lastV.lerp(vel,alpha);delta.copy(lastQ).invert().multiply(q);if(delta.w<0){delta.x*=-1;delta.y*=-1;delta.z*=-1;delta.w*=-1;}
  const angle=2*Math.atan2(delta.x,Math.max(.001,delta.w)),angular=angle/d,angularAccel=(angular-lastAngular)*alpha/d;lastAngular+=(angular-lastAngular)*alpha;
  lastPos.copy(pos);lastQ.copy(q);
  pose=spring.step(d,{normalAcceleration:clamp(acc.y,-55,55),angularAcceleration:clamp(angularAccel,-110,110),angularVelocity:clamp(angular,-16,16),contact});apply();
 }
 function worldPoint(local,out){
  group.updateMatrixWorld(true);const weights=slipperWeights(local.z);out.set(0,0,0);
  for(let j=0;j<3;j++)if(weights[j]){matrix.multiplyMatrices(bones[j].matrixWorld,skeleton.boneInverses[j]);out.addScaledVector(local.clone().applyMatrix4(matrix),weights[j]);}
  return out;
 }
 return {tick,worldPoint,get pose(){return {...pose};},bones,parts};
}
