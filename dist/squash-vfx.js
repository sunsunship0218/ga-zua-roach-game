// Small stylized insect-fluid splash. All meshes are pooled and only shown
// for this ending. No added soundtrack or generated textures.
import {squashPose,SQUASH_IMPACT,SQUASH_HITSTOP} from './squash-ending.js';
export function createSquashVFX(THREE,scene){
 const root=new THREE.Group();root.visible=false;scene.add(root);
 const spread=new THREE.Shape();
 for(let i=0;i<64;i++){const a=i/64*Math.PI*2,rad=.029+.010*Math.sin(a*5+.8)+.008*Math.cos(a*3+.5)+.004*Math.sin(a*11),x=Math.cos(a)*rad,z=Math.sin(a)*rad;if(i===0)spread.moveTo(x,z);else spread.lineTo(x,z);}
 spread.closePath();
 const mat=new THREE.MeshBasicMaterial({color:0x8a7336,transparent:true,opacity:.70,depthWrite:false,side:THREE.DoubleSide});
 const stain=new THREE.Mesh(new THREE.ShapeGeometry(spread),mat);stain.rotation.x=-Math.PI/2;root.add(stain);
 const dropletMaterial=new THREE.MeshStandardMaterial({color:0x88703a,roughness:.52,metalness:0});
 const g=new THREE.SphereGeometry(1,8,6);
 const drops=Array.from({length:18},(_,i)=>{const o=new THREE.Mesh(g,dropletMaterial);root.add(o);return o;});
 function reset(){root.visible=false;}
 function tick(elapsed,shot){
  if(!shot||elapsed<0){reset();return;}
  root.visible=true;root.position.set(shot.target.x,shot.floor+.004,shot.target.z);
  const t=Math.max(0,elapsed-SQUASH_IMPACT-SQUASH_HITSTOP),body=squashPose(elapsed,shot);
  stain.visible=elapsed>=SQUASH_IMPACT;stain.scale.setScalar(.05+Math.min(1,t/.26)*1.10);
  for(let i=0;i<drops.length;i++){
   const d=drops[i],a=i*2.399963,v=.16+(i%6)*.075,up=.22+(i%5)*.08,flight=Math.min(t,.45);
   d.visible=elapsed>=SQUASH_IMPACT+SQUASH_HITSTOP;const radius=Math.min(.105,v*flight);
   d.position.set(Math.cos(a)*radius,Math.max(.002,body.y-shot.floor+up*flight-1.6*flight*flight),Math.sin(a)*radius);
   const size=.0016+(i%4)*.001;d.scale.set(size*1.5,d.position.y<=.007?size*.35:size,size);
  }
 }
 return {tick,reset};
}
