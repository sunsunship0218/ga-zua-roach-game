import * as THREE from './vendor/three.module.min.js';
// A small depth-aware nine-tap gather. The camera-attached viewmodel is
// deliberately rendered after this pass so antennae/head remain sharp.
export function createMacroDOF(renderer){
 if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))return null;
 const depth=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
 depth.minFilter=depth.magFilter=THREE.NearestFilter;
 const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,depthTexture:depth,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
 const material=new THREE.ShaderMaterial({
  depthTest:false,depthWrite:false,toneMapped:true,
  uniforms:{tColor:{value:rt.texture},tDepth:{value:depth},texel:{value:new THREE.Vector2(1,1)},nearZ:{value:.0006},farZ:{value:35},focus:{value:1},maxBlur:{value:4},flightFlow:{value:0}},
  vertexShader:`
   varying vec2 uvP;
   void main(){uvP=uv;gl_Position=vec4(position.xy,0.0,1.0);}
  `,
  fragmentShader:`
   uniform sampler2D tColor,tDepth;
   uniform vec2 texel;
   uniform float nearZ,farZ,focus,maxBlur,flightFlow;
   varying vec2 uvP;
   float viewDepth(vec2 uv){float z=texture2D(tDepth,uv).r;return nearZ*farZ/max(nearZ,farZ-z*(farZ-nearZ));}
   void gather(inout vec3 total,inout float weight,vec2 uv,float centerDepth){
    uv=clamp(uv,texel*.5,vec2(1.0)-texel*.5);
    float z=viewDepth(uv);
    // Reject samples across major depth discontinuities to prevent the
    // blurred background bleeding onto the sharply focused subject.
    float w=1.0-smoothstep(.06+centerDepth*.12,.20+centerDepth*.36,abs(z-centerDepth));
    total+=texture2D(tColor,uv).rgb*w;weight+=w;
   }
   void main(){
    float d=viewDepth(uvP);
    vec3 sharp=texture2D(tColor,uvP).rgb;
    float coc=clamp(abs(d-focus)/max(d,.30)*1.25-.14,0.0,1.0);
    vec2 r=texel*maxBlur*coc;
    vec3 total=sharp*2.0;float weight=2.0;
    if(coc>.04 && maxBlur>.01){
     gather(total,weight,uvP+vec2(r.x,0.),d);
     gather(total,weight,uvP-vec2(r.x,0.),d);
     gather(total,weight,uvP+vec2(0.,r.y),d);
     gather(total,weight,uvP-vec2(0.,r.y),d);
     gather(total,weight,uvP+vec2(r.x,r.y)*.7071,d);
     gather(total,weight,uvP-vec2(r.x,r.y)*.7071,d);
     gather(total,weight,uvP+vec2(r.x,-r.y)*.7071,d);
     gather(total,weight,uvP+vec2(-r.x,r.y)*.7071,d);
    }
    vec3 color=mix(sharp,total/weight,smoothstep(.04,.4,coc));
    // Two inward optical-flow samples at the periphery only. Keep the
    // aiming area and close-up character faces readable while speeding.
    vec2 radial=uvP-vec2(.5,.48);
    float edge=smoothstep(.25,.65,length(radial*vec2(1.0,1.15)))*flightFlow;
    if(edge>.015){
     vec2 motion=radial*edge*.014;
     vec3 trail=(texture2D(tColor,clamp(uvP-motion,vec2(0.),vec2(1.))).rgb+texture2D(tColor,clamp(uvP-motion*2.,vec2(0.),vec2(1.))).rgb)*.5;
     color=mix(color,trail,edge*.42);
    }
    gl_FragColor=vec4(color,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `
 });
 const postScene=new THREE.Scene(),postCamera=new THREE.Camera();
 const screen=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);screen.frustumCulled=false;postScene.add(screen);
 const size=new THREE.Vector2();let width=1,height=1;
 function draw(scene,camera,focus,blur,flow=0,ao=null,quality={}){
  renderer.getDrawingBufferSize(size);
  if(size.x!==width||size.y!==height){width=Math.max(2,size.x);height=Math.max(2,size.y);rt.setSize(width,height);material.uniforms.texel.value.set(1/width,1/height);}
  Object.assign(material.uniforms.nearZ,{value:camera.near});material.uniforms.farZ.value=camera.far;
  material.uniforms.focus.value=focus;material.uniforms.maxBlur.value=blur*renderer.getPixelRatio();material.uniforms.flightFlow.value=flow;
  renderer.setRenderTarget(rt);
  try{renderer.render(scene,camera);}finally{renderer.setRenderTarget(null);}
  material.uniforms.tColor.value=rt.texture;
  if(ao){try{material.uniforms.tColor.value=ao.draw(renderer,rt,quality);}finally{renderer.setRenderTarget(null);}}
  const shadow=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
  try{renderer.render(postScene,postCamera);}finally{renderer.shadowMap.autoUpdate=shadow;}
 }
 return {draw,dispose(){rt.dispose();screen.geometry.dispose();material.dispose();}};
}
