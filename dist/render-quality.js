import * as THREE from './vendor/three.module.min.js';
import {RGBELoader} from './vendor/loaders/RGBELoader.js';
import {N8AOPostPass} from './vendor/N8AO.js';

export const QUALITY_PROFILES=Object.freeze({
 desktop:Object.freeze({samples:16,denoiseSamples:8,denoiseIterations:2,halfRes:true,pixelRatio:1.5,shadowMap:1536,ao:true,lensScale:1}),
 touch:Object.freeze({samples:8,denoiseSamples:4,denoiseIterations:1,halfRes:true,pixelRatio:1.15,shadowMap:1024,shadowInterval:33,ao:true,lensScale:.7})
});
const touchTiers=[QUALITY_PROFILES.touch,
 Object.freeze({...QUALITY_PROFILES.touch,samples:4,lensScale:.25,pixelRatio:1.0,shadowInterval:50}),
 Object.freeze({...QUALITY_PROFILES.touch,ao:false,lensScale:0,pixelRatio:.90,shadowInterval:66}),
 Object.freeze({...QUALITY_PROFILES.touch,ao:false,lensScale:0,pixelRatio:.75,shadowInterval:83})];
export function qualityProfile(touch,tier=0){return touch?touchTiers[Math.max(0,Math.min(3,tier))]:QUALITY_PROFILES.desktop;}

// Original CC0 measured HDR radiance, prefiltered by Three's PMREM engine
// for roughness-dependent image-based lighting. It is never the background.
export async function loadHDR(scene,renderer){
 const hdr=await new RGBELoader().loadAsync('./assets/render/studio_small_03_1k.hdr');
 const pmrem=new THREE.PMREMGenerator(renderer);
 try {
  const env=pmrem.fromEquirectangular(hdr);
  scene.environment=env.texture;
  scene.environmentIntensity=.70;
  scene.environmentRotation.y=.8;
  return env;
 }finally{hdr.dispose();pmrem.dispose();}
}

const surfaceData={
 wood:{meters:1.7,roughness:.86,normal:.52,color:0xece0cc},
 plaster:{meters:2,roughness:1,normal:.38,color:0xe9e7dc},
 tile:{meters:2,roughness:.80,normal:.46,color:0xe4e9e3}
};
export async function loadSurfaces(renderer,{touch=false}={}){
 const loader=new THREE.TextureLoader();
 const maxAnisotropy=Math.min(touch?4:8,renderer.capabilities.getMaxAnisotropy());
 const materials={};
 await Promise.all(Object.entries(surfaceData).map(async([name,s])=>{
  const textures=await Promise.all(['base','normal','rough'].map(async key=>{
   const t=await loader.loadAsync('./assets/render/'+name+'-'+key+'.webp');
   t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=maxAnisotropy;
   if(key==='base')t.colorSpace=THREE.SRGBColorSpace;
   return t;
  }));
  materials[name]=new THREE.MeshStandardMaterial({
   color:s.color,map:textures[0],normalMap:textures[1],roughnessMap:textures[2],
   normalScale:new THREE.Vector2(s.normal,s.normal),roughness:s.roughness,metalness:0
  });
 }));
 return materials;
}

// BoxGeometry is shared by the physics-aligned room meshes. Only clone
// visible surface geometry here, maintaining actual world metre UV density.
export function applySurface(mesh,material,kind){
 if(!mesh||!material)return false;
 const geo=mesh.geometry.clone(),uv=geo.attributes.uv,n=geo.attributes.normal;
 const meters=surfaceData[kind].meters,scale=mesh.scale;
 for(let i=0;i<uv.count;i++){
  const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i));
  const width=(x>.5?scale.z:scale.x)/meters,height=(y>.5?scale.z:scale.y)/meters;
  uv.setXY(i,uv.getX(i)*width,uv.getY(i)*height);
 }
 uv.needsUpdate=true;
 mesh.geometry=geo;mesh.material=material;return true;
}

export function createAO(scene,camera){
 const pass=new N8AOPostPass(scene,camera,2,2);
 const c=pass.configuration;
 c.gammaCorrection=false; // Existing DOF output applies ACES + sRGB once.
 c.halfRes=true;c.depthMips=false;c.accumulate=false;
 c.transparencyAware=false;pass.autoDetectTransparency=false;
 c.aoRadius=.25;c.distanceFalloff=1;c.intensity=2.1;c.denoiseRadius=6;
 let active=null;
 const output=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
 function draw(renderer,input,{touch=false,wide=false,tier=0}={}){
  const q=qualityProfile(touch,tier);
  if(q!==active){
   c.aoSamples=q.samples;c.denoiseSamples=q.denoiseSamples;c.denoiseIterations=q.denoiseIterations;active=q;
  }
  c.aoRadius=wide?.45:.25;
  if(output.width!==input.width||output.height!==input.height){
   const w=Math.max(input.width,2),h=Math.max(input.height,2);pass.setSize(w,h);output.setSize(w,h);
  }
  pass.setDepthTexture(input.depthTexture);
  const xr=renderer.xr.enabled;
  try{pass.render(renderer,input,output);}finally{renderer.xr.enabled=xr;}
  return output.texture;
 }
 return {draw,pass,output,dispose(){
  output.dispose();
  // N8AO's inherited dispose() does not release every internal render
  // target in this version. Explicitly release its owned GPU resources.
  const disposed=new Set();
  for(const value of Object.values(pass)){
   if(value&&typeof value.dispose==='function'&&value!==scene&&value!==camera&&!disposed.has(value)){
    disposed.add(value);value.dispose();
   }
  }
 }};
}
