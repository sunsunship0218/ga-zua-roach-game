// Lightweight world-space feedback, no image assets, extra render pass or lights.
export function createParryVFX(THREE,scene){
 const root=new THREE.Group();root.visible=false;scene.add(root);
 const material=new THREE.MeshBasicMaterial({color:0xffd17c,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});
 const ring=new THREE.Mesh(new THREE.RingGeometry(.026,.031,24),material);root.add(ring);
 const lines=new Float32Array(18*6),geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(lines,3));
 const sparkMat=new THREE.LineBasicMaterial({color:0xffdc96,transparent:true,opacity:0,depthWrite:false});
 const sparks=new THREE.LineSegments(geometry,sparkMat);root.add(sparks);sparks.frustumCulled=false;
 let started=null,perfect=false,minor=false;
 function trigger(e,time){root.position.set(e.x,e.y,e.z);started=time;perfect=e.grade==='perfect';minor=!!e.minor;root.visible=true;material.color.setHex(perfect?0xffbd53:0xcbeeff);sparkMat.color.copy(material.color);}
 function reset(){started=null;root.visible=false;}
 function tick(time,camera){
  const age=started===null?Infinity:Math.max(0,time-started),duration=minor?.17:perfect?.32:.22;
  if(age>duration){reset();return;}
  const t=age/duration;root.visible=true;ring.quaternion.copy(camera.quaternion);ring.scale.setScalar((minor?.64:1)*(1+t*(perfect?6:3.5)));
  material.opacity=(1-t)**1.4*.98;sparkMat.opacity=(1-t)**1.4;
  for(let i=0;i<18;i++){
   const a=i*2.399963,z=Math.sin(i*1.83)*.72,h=Math.sqrt(1-z*z),dx=Math.cos(a)*h,dy=Math.sin(a)*h;
   const speed=(minor?.55:1)*(perfect?.19:.10)*(0.65+(i%5)*.15),r=.016+t*speed,tail=Math.max(.006,r-.025*(1-t));
   lines.set([dx*tail,dy*tail,z*tail,dx*r,dy*r,z*r],i*6);
  }
  geometry.attributes.position.needsUpdate=true;
 }
 return {trigger,tick,reset};
}
