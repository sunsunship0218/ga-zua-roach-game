// Kenney Particle Pack CC0 textures, animated as camera-facing Three.js
// sprites. Purely authored ending visuals: no physical fire propagation.
import {fireTimeline,fireElapsed} from './fire-timeline.js';
const DIR='./assets/fire-vfx/';
const clamp=x=>Math.max(0,Math.min(1,x));
const hash=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
export function createFireVFX(THREE,scene){
 const group=new THREE.Group();group.visible=false;scene.add(group);
 // Theatrical coverage cues in scene coordinates, independent of objects/materials.
 const cues=[
  [6.7,1,-3.02,0,.55],[5.2,.6,-2.8,.9,.90],[7.1,.3,-.9,1.7,1.22],
  [5.5,.3,.05,2.7,1.35],[5.9,.18,2.20,3.5,1.25],[3.2,.25,1.8,4.25,1.30],
  [1.7,.22,-1.6,4.9,1.5],[-.6,.10,.8,5.6,1.40],[-2.5,.3,-1.65,6.1,1.45],[-2.65,.13,2.3,6.7,1.4],
  [.35,.18,2.65,7.0,1.36],[7.45,.16,2.4,7.2,1.33]
 ];
 const textures={};
 function tint(key,path,color){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.userData.ready=false;
  const img=new Image();img.onload=()=>{
   const c=canvas.getContext('2d');c.drawImage(img,0,0,256,256);
   // Normalize the supplied mask's usable edge and retain translucent detail.
   const src=c.getImageData(0,0,256,256);let l=256,r=0,t=256,b=0;
   for(let y=0;y<256;y++)for(let x=0;x<256;x++)if(src.data[(y*256+x)*4+3]>22){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
   const copy=document.createElement('canvas');copy.width=copy.height=256;copy.getContext('2d').putImageData(src,0,0);
   c.clearRect(0,0,256,256);if(r>l&&b>t)c.drawImage(copy,l,t,r-l+1,b-t+1,10,10,236,236);
   const pixels=c.getImageData(0,0,256,256);
   for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=Math.round(255*Math.pow(pixels.data[i]/255,key==='smoke'?.82:.58));
   c.putImageData(pixels,0,0);c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,256,256);
   tex.userData.ready=true;tex.needsUpdate=true;
  };img.src=DIR+path;textures[key]=tex;
 }
 tint('red','flame_02.png','#ff6322');tint('gold','fire_01.png','#ffad3c');tint('core','fire_02.png','#fff2b0');
 tint('smoke','smoke_04.png','#3b3539');tint('ember','spark_04.png','#ffbd60');
 function create(kind,seed){
  const m=new THREE.SpriteMaterial({map:textures[kind],transparent:true,opacity:0,depthWrite:false,toneMapped:false,
   blending:['smoke','red'].includes(kind)?THREE.NormalBlending:THREE.AdditiveBlending});
  const s=new THREE.Sprite(m);s.userData.fireSprite=true;s.userData.fireKind=kind;s.visible=false;group.add(s);return {s,kind,seed};
 }
 const emitters=cues.map((cue,i)=>({cue,particles:['red','gold','core','red','gold','smoke','smoke','ember','ember'].map((k,j)=>create(k,1+i*13+j))}));
 const lights=[new THREE.PointLight(0xff7b2b,0,8,2),new THREE.PointLight(0xff8c39,0,8,2)];
 lights[0].position.set(6.5,1.4,-1.5);lights[1].position.set(-.5,1.3,.3);scene.add(...lights);
 function tick(world,lowBudget=false){
  const t=fireTimeline(fireElapsed(world));group.visible=t.active;
  if(!t.active){for(const l of lights)l.intensity=0;return t;}
  const age=t.elapsed;
  lights[0].intensity=16*clamp(age/1.6)*(0.9+.1*Math.sin(age*5));
  lights[1].intensity=19*clamp((age-4.0)/3.8)*(0.9+.1*Math.sin(age*5+2));
  for(const {cue,particles} of emitters){
   const [x,y,z,delay,size]=cue,grow=clamp((age-delay)/1.6);
   for(let i=0;i<particles.length;i++){
    const {s,kind,seed}=particles[i],smoke=kind==='smoke',ember=kind==='ember';
    s.visible=grow>.005&&(!lowBudget||i!==3&&i!==8)&&s.material.map.userData.ready;
    if(!s.visible)continue;
    const cycle=smoke?2.5:ember?1.15:1.35;
    const q=((Math.max(0,age-delay)/cycle+hash(seed))%1);
    const flicker=.82+.18*Math.sin(age*11+seed),fade=Math.sin(Math.PI*q),spread=size*(smoke?.24:ember?.27:.15);
    s.position.set(x+(hash(seed+13)-.5)*size*.7+Math.sin(q*6+seed)*spread,
      Math.min(2.65,y+(smoke?.62+1.55*q:ember?.22+1.6*q:.20+q*1.05)*size*grow),
      z+(hash(seed+29)-.5)*size*.65+Math.cos(q*5+seed)*spread*.55);
    const diameter=size*grow*(smoke?1.10+q*1.05:ember?.10:.68+q*.35);
    s.scale.set(diameter,diameter*(smoke?1.05:ember?.8:1.95),1);
    s.material.rotation=smoke?seed+q*.6:ember?seed+age:Math.sin(age*4+seed)*.28;
    s.material.opacity=grow*fade*flicker*(smoke?.80:ember?.95:kind==='core'?.85:1);
   }
  }
  return t;
 }
 return {tick,group};
}
