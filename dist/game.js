import * as THREE from './vendor/three.module.min.js';
import {createCinematicCamera,baseFov,chooseFocus} from './cinematic-camera.js';
import {NPC_POSE_GROUP_SCALE} from './valid-npc-map.js';
import {balancedViewPitch,balancedCameraEffects,ceilingAwarePitch,gameplayNearPlane,portraitViewmodelOffset,cameraRelativeBearing,followViewYaw} from './camera-balance.js';
import {createMacroDOF} from './macro-dof.js';
import {createMobileRenderBudget,createIdleFrameGate} from './mobile-render-budget.js';
import {warmFirstPersonWings} from './render-warmup.js';
import {createAO,loadHDR,loadSurfaces,qualityProfile} from './render-quality.js';
import {createFlightCinema} from './flight-cinema.js';
import {createFlightStreaks} from './flight-streaks.js';
import {createInputRouter} from './input.js';
import {createFreeLookController} from './free-look.js';
import {createMobileFlightController,MOBILE_LAUNCH_VERTICAL,mobileAirCommand} from './mobile-flight-controller.js';
import {skyAltitude} from './sky-flight.js';
import {createWingBoost,applyWingBoost} from './wing-boost.js';
import {createGroundMotor,createGroundSense} from './insect-motion.js';
import {createHeadPerformance} from './head-performance.js';
import {followGroundFacing,groundHeadFacing} from './movement-facing.js';
import {TAKEOFF_SPEED,TAKEOFF_VERTICAL,steerInput,airCommand,advanceAirMotion,flightViewPitch,wingState,launchVerticalVelocity} from './air-flight.js';
import {moveHorizontal,lowObstacleAhead,verticalBounds,ROOM_FLIGHT_TOP,settleSupport,supportSurface,clampGameplayEye} from './collision.js';
import {renderBedroom} from './bedroom-render.js';
import {sideContact,stalledFlightWallContact,topContact,stepSurface,surfacePosition,surfaceBasis,surfaceFootFrame,uprightSurfaceAim,smoothSurfaceView,screenSurfaceMove,surfaceEyePosition,sameSurfaceGesture,floorExitMove,turnWallLook} from './surface-crawl.js';
import {createCrawlCamera,frameCrawlOrientation,createCrawlViewTransition} from './crawl-camera.js';
import {ENDINGS} from './ending-system.js';
import {HOT_POT,potIsHot,potDescentBrake,potCrawlSupport,potElapsed,potDirector,potPose,potCameraPose,potCameraTransition,potSplashLens,POT_DEATH_END,POT_CUT_AT,POT_STRUGGLE_END} from './hot-pot.js';
import {fireElapsed,endingDirection} from './fire-timeline.js';
import {createFireVFX} from './fire-vfx.js';
import {DOORWAY,COOK_STATION,inKitchen} from './bedroom.js';
import {createRound,updateRound,resolveRhythmDefense,isHidden,isNest,NEST} from './npc-ai.js';
import {createSlipperVisual,loadSlipperAsset} from './slipper-visual.js';
import {RHYTHM_DEFENSE,DEFENSE_ENCOUNTER,attackWindup} from './rhythm-defense.js';
import {createRhythmCombo,COMBO_BEATS} from './rhythm-combo.js';
import {comboPerformance,strikePerformance,recoilPerformance,lowStance,applyStrikePose,PERFORMANCE_RECOVERY} from './rhythm-performance.js';
import {RHYTHM_CHART} from './rhythm-chart.js';
import {createRhythmOverlay} from './rhythm-overlay.js';
import {createParryVFX} from './parry-vfx.js';
import {advanceSquashTime,createSquashShot,squashDirector,squashPose,squashCameraPose,squashAttackPose,squashStrikeTarget,squashTwitch,SQUASH_CUT,SQUASH_IMPACT,SQUASH_CARD_AT,SQUASH_DURATION} from './squash-ending.js';
import {createSquashVFX} from './squash-vfx.js';
import {createNpcAnimator} from './npc-animation.js';
import {createNpcPerformance,selectNpcPerformance} from './npc-performance.js';
import {activityTarget,applyActivityPose,seatedOffset} from './npc-activity-contact.js';
import {applyDrawSlipperPose} from './npc-draw-slipper.js';
import {PICKUP_TIME} from './npc-slipper.js';
import {createScreamAudio} from './scream-audio.js';
import {createGait,advanceGait,gaitClipPhase} from './footsteps.js';
import {loadRoachVisual} from './roach-model.js';
import {loadFurniture,loadNpcMannequins,makeNpcVisual} from './authored-assets.js';
const $=id=>document.getElementById(id), root=$('game'), hint=$('hint');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x65757e);scene.fog=new THREE.Fog(0x65757e,6,18);
const style={name:'微距恐怖喜劇',sky:0x354958,floor:0x8a6e55,wall:0x9a9b92,key:0xffd2a0,fill:0x77bdda,hemi:0xadc8de,ground:0x454650,keyPower:3.5,fillPower:.85,ambient:1.2,exposure:1.08,dir:[-3,4,-2],shadow:.40};
const camera=new THREE.PerspectiveCamera(73,1,gameplayNearPlane(false),35);scene.add(camera);
// CPU 3D renderer for environments without GPU/WebGL support.
function softwareRenderer(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false}),blurCanvas=document.createElement('canvas'),blurCtx=blurCanvas.getContext('2d',{alpha:false});let w=1,h=1,pixelRatio=1;
 const v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3(),light=new THREE.Vector3(-.5,1,.6).normalize(),cameraPos=new THREE.Vector3(),toCamera=new THREE.Vector3(),rgb=new THREE.Color(),fog=new THREE.Color(0x65757e);const proj=new THREE.Matrix4();
 const texturePixels=new WeakMap(),skinVertex=new THREE.Vector3(),texTint=new THREE.Color();
 const sampleTexture=(map,uv,a,b,c)=>{
  if(!map||!uv)return null;
  let pixels=texturePixels.get(map);
  if(!pixels){try{const temp=document.createElement('canvas');temp.width=temp.height=128;const context=temp.getContext('2d',{willReadFrequently:true});context.drawImage(map.image,0,0,128,128);pixels=context.getImageData(0,0,128,128).data;texturePixels.set(map,pixels);}catch{return null;}}
  const x=(uv.getX(a)+uv.getX(b)+uv.getX(c))/3,y=(uv.getY(a)+uv.getY(b)+uv.getY(c))/3;
  const u=THREE.MathUtils.clamp(Math.round(x*127),0,127),v=THREE.MathUtils.clamp(Math.round((map.flipY?1-y:y)*127),0,127),i=(v*128+u)*4;
  return texTint.setRGB(pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255,THREE.SRGBColorSpace);
 };
 const projectView=(point,camera)=>{v.copy(point).applyMatrix4(camera.projectionMatrix);return [v.x*w/2+w/2,-v.y*h/2+h/2,point.z];};
 const clipNear=(pts,near)=>{const out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],ai=a.z<=-near,bi=b.z<=-near;if(ai)out.push(a);if(ai!==bi)out.push(a.clone().lerp(b,(-near-a.z)/(b.z-a.z)));}return out;};
 const drawPoly=(pts,color,alpha)=>{ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.fill();if(alpha===1){ctx.strokeStyle=color;ctx.lineWidth=.55;ctx.stroke();}};
 const render=(scene,camera)=>{
  camera.updateMatrixWorld();scene.updateMatrixWorld(true);camera.getWorldPosition(cameraPos);proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  ctx.globalAlpha=1;ctx.fillStyle='#'+scene.background.getHexString();ctx.fillRect(0,0,w,h);
  const polys=[],lines=[],shadows=[];const keyDir=new THREE.Vector3(...style.dir).normalize(),ambientColor=new THREE.Color(style.hemi),keyColor=new THREE.Color(style.key),fillColor=new THREE.Color(style.fill),lit=new THREE.Color(),secondary=new THREE.Vector3(.6,.4,.5).normalize();fog.set(style.sky);
  scene.traverseVisible(o=>{
   if(o.isSprite&&o.userData.fireSprite){
    const pos=o.getWorldPosition(new THREE.Vector3()).applyMatrix4(camera.matrixWorldInverse),map=o.material.map;
    if(pos.z>=-camera.near||!map?.userData.ready)return;
    const scale=o.getWorldScale(new THREE.Vector3()),point=projectView(pos,camera);
    const factor=h*camera.projectionMatrix.elements[5]/(-pos.z*2);
    polys.push({sprite:map.image,x:point[0],y:point[1],w:Math.min(w*2,scale.x*factor),h:Math.min(h*2,scale.y*factor),z:-pos.z,alpha:o.material.opacity,rotation:o.material.rotation,add:o.material.blending===THREE.AdditiveBlending,sortBias:0});return;
   }
   if(!(o.isMesh||o.isLineSegments))return;
   const pos=o.geometry.attributes.position,index=o.geometry.index,mt=o.material,world=o.matrixWorld,view=new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse,world);
   if(o.isLineSegments){for(let i=0;i<pos.count;i+=2){let a=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(view),b=new THREE.Vector3().fromBufferAttribute(pos,i+1).applyMatrix4(view);if(a.z>-camera.near&&b.z>-camera.near)continue;if(a.z>-camera.near)a.lerp(b,(-camera.near-a.z)/(b.z-a.z));if(b.z>-camera.near)b.lerp(a,(-camera.near-b.z)/(a.z-b.z));const p=projectView(a,camera),q=projectView(b,camera);lines.push({p,q});}return;}
   if(o.userData.npcShadow&&camera.position.y>.08){const center=o.getWorldPosition(new THREE.Vector3()),scale=o.getWorldScale(new THREE.Vector3()),sx=center.x-keyDir.x*center.y/keyDir.y,sz=center.z-keyDir.z*center.y/keyDir.y;
   const points=Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return new THREE.Vector3(sx+Math.cos(a)*Math.max(scale.x,scale.z),.0007,sz+Math.sin(a)*Math.max(scale.x,scale.z,scale.y*.7));});
   const clipped=clipNear(points.map(p=>p.applyMatrix4(camera.matrixWorldInverse)),camera.near);if(clipped.length>=3)shadows.push(clipped.map(p=>projectView(p,camera)));}
   let hotPotForeground=false;if(camera.userData.hotPotShot)for(let a=o;a;a=a.parent)if(a.userData.hotPotProp){hotPotForeground=true;break;}
   const len=index?index.count:pos.count,pr=[],wr=[];
   for(let i=0;i<pos.count;i++){
    if(o.isSkinnedMesh){o.getVertexPosition(i,skinVertex);pr.push(skinVertex.clone().applyMatrix4(view));wr.push(skinVertex.clone().applyMatrix4(world));}
    else{pr.push(new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(view));wr.push(new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(world));}
   }
   for(let i=0;i<len;i+=3){const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;const clipped=clipNear([pr[ia],pr[ib],pr[ic]],camera.near);if(clipped.length<3)continue;
    a.copy(wr[ia]);b.copy(wr[ib]);c.copy(wr[ic]);ab.subVectors(b,a);ac.subVectors(c,a);n.crossVectors(ab,ac).normalize();toCamera.subVectors(cameraPos,a);
    if(mt.side!==THREE.DoubleSide&&n.dot(toCamera)<=0)continue;
    if(mt.isMeshBasicMaterial)rgb.copy(mt.color);else{
    lit.copy(ambientColor).multiplyScalar(.15+.24*style.ambient);
    // Color is linear; combine the real 3D face normal with key and fill directions.
    const key=.28*style.keyPower*Math.max(0,n.dot(keyDir)),fill=.22*style.fillPower*Math.max(0,n.dot(secondary));lit.r+=keyColor.r*key+fillColor.r*fill;lit.g+=keyColor.g*key+fillColor.g*fill;lit.b+=keyColor.b*key+fillColor.b*fill;
    rgb.copy(mt.color);if(mt.map){const tint=sampleTexture(mt.map,o.geometry.attributes.uv,ia,ib,ic);if(tint)rgb.multiply(tint);}else if(o.userData.authoredRoach)rgb.set(0x643724);rgb.multiply(lit).multiplyScalar(style.exposure);
    if(mt.roughness<.5){const half=keyDir.clone().add(toCamera.clone().normalize()).normalize(),spec=Math.pow(Math.max(0,n.dot(half)),30)*.26;rgb.r+=spec*keyColor.r;rgb.g+=spec*keyColor.g;rgb.b+=spec*keyColor.b;}
   }rgb.lerp(fog,THREE.MathUtils.clamp((toCamera.length()-(camera.userData.overview?17:6))/12,0,.6));const points=clipped.map(p=>projectView(p,camera));polys.push({pts:points,z:-clipped.reduce((sum,p)=>sum+p.z,0)/clipped.length,color:'#'+rgb.getHexString(),alpha:mt.opacity??1,floor:o.userData.floor,floorLayer:o.userData.floorLayer||0,sortBias:(o.userData.sortBias||0)+(hotPotForeground?100:0),firstPerson:o.userData.firstPerson});
   }
  });
  const drawItem=p=>{
   if(!p.sprite){drawPoly(p.pts,p.color,p.alpha);return;}
   ctx.save();ctx.globalAlpha=p.alpha;ctx.globalCompositeOperation=p.add?'lighter':'source-over';ctx.translate(p.x,p.y);ctx.rotate(-p.rotation);ctx.drawImage(p.sprite,-p.w/2,-p.h/2,p.w,p.h);ctx.restore();
  };
  // Ground precedes grid; remaining geometry uses camera depth.
  polys.sort((a,b)=>(b.z-b.sortBias)-(a.z-a.sortBias));
  for(const p of polys.filter(p=>p.floor).sort((a,b)=>a.floorLayer-b.floorLayer||b.z-a.z))drawItem(p);
  ctx.globalAlpha=.55;ctx.strokeStyle='#53656d';ctx.lineWidth=.85;ctx.beginPath();for(const {p,q} of lines){ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);}ctx.stroke();
  ctx.globalAlpha=style.shadow;ctx.fillStyle='#080e15';ctx.beginPath();for(const pts of shadows){ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();}ctx.fill('nonzero');
  // CPU fallback: depth-sort distant geometry into a single soft background.
  // Real GPU devices use depth-texture based DOF instead.
  const lens=camera.userData.macroLens,cutoff=lens?.focus+.65,soft=lens?.blur>0&&typeof ctx.filter==='string';
  if(soft){
   for(const p of polys)if(!p.floor&&!p.firstPerson&&p.z>cutoff)drawItem(p);
   if(blurCanvas.width!==canvas.width||blurCanvas.height!==canvas.height){blurCanvas.width=canvas.width;blurCanvas.height=canvas.height;}
   blurCtx.drawImage(canvas,0,0);ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.filter='blur('+Math.min(2.6,lens.blur*.65)*pixelRatio+'px)';ctx.drawImage(blurCanvas,0,0);ctx.restore();
   for(const p of polys)if(!p.floor&&!p.firstPerson&&p.z<=cutoff)drawItem(p);
  }else for(const p of polys)if(!p.floor&&!p.firstPerson)drawItem(p);
  for(const p of polys)if(p.firstPerson)drawItem(p);ctx.globalAlpha=1;
 };
 return {domElement:canvas,setPixelRatio(r){pixelRatio=Math.min(r,1.25);},setSize(W,H){w=W;h=H;canvas.width=Math.round(W*pixelRatio);canvas.height=Math.round(H*pixelRatio);ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);canvas.style.width=W+'px';canvas.style.height=H+'px';},render,shadowMap:{}};
}
let renderer,software=false;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){software=true;renderer=softwareRenderer();}
let macroDOF=null,ambientOcclusion=null;if(!software){try{
 macroDOF=createMacroDOF(renderer);
 if(macroDOF)ambientOcclusion=createAO(scene,camera);
}catch(e){console.warn('Postprocessing unavailable',e);}}
const cinematic=createCinematicCamera(),flightCinema=createFlightCinema();
const groundMotor=createGroundMotor(),groundSense=createGroundSense(),headPerformance=createHeadPerformance();
let flightShot={flow:0,roll:0,pitch:0,bodyRoll:0,bodyPitch:0,surge:0};
let cinematicEnabled=!matchMedia('(prefers-reduced-motion: reduce)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;root.append(renderer.domElement);const flightStreaks=createFlightStreaks(root);
const ambient=new THREE.HemisphereLight(0xdfefff,0x6b6456,2.0);scene.add(ambient);
const sun=new THREE.DirectionalLight(0xfff1dc,3.0);sun.position.set(-7,12,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.2,far:32});sun.shadow.normalBias=.025;scene.add(sun);sun.shadow.camera.left=-10;sun.shadow.camera.right=10;sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.003;sun.shadow.bias=-.00015;
const fill=new THREE.DirectionalLight(0xa8d2f9,1);fill.position.set(8,5,-6);scene.add(fill);
const mat=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const gray=mat(0xb3b8bd), joint=mat(0x92999e), floorMat=mat(0x78868b), wall=mat(0x9da8aa), stripe=mat(0xe7bd6c), dark=mat(0x434e55), brown=mat(0x5c2617,.42), shell=mat(0xa4572b,.34), headmat=mat(0x361b13,.5), black=mat(0x140d0c,.5);
function applyLighting(){
 scene.background.set(style.sky);scene.fog.color.set(style.sky);floorMat.color.set(style.floor);wall.color.set(style.wall);
 ambient.color.set(style.hemi);ambient.groundColor.set(style.ground);ambient.intensity=style.ambient;
 sun.color.set(style.key);sun.intensity=style.keyPower;sun.position.set(...style.dir);sun.shadow.radius=3;
 fill.color.set(style.fill);fill.intensity=style.fillPower;renderer.toneMappingExposure=style.exposure;
}
applyLighting();
const initialTouch=matchMedia('(pointer:coarse)').matches;
let hdrEnvironment=null;
const hdrReady=software?Promise.resolve(null):loadHDR(scene,renderer).then(env=>{
 hdrEnvironment=env;
 ambient.intensity=.28;sun.intensity=1.15;fill.intensity=.35;
 // Interior sources: warm light comes from just inside the visible window,
 // avoiding the solid exterior wall blocking the entire directional key.
 sun.castShadow=false;
 const windowLight=new THREE.SpotLight(0xffd3a1,24,10,Math.PI/3,.67,2);
 windowLight.position.set(.72,2.19,-3.22);
 windowLight.target.position.set(-1.25,.45,.65);
 windowLight.castShadow=true;
 const mapSize=qualityProfile(initialTouch).shadowMap;
 windowLight.shadow.mapSize.set(mapSize,mapSize);
 windowLight.shadow.camera.near=.08;windowLight.shadow.camera.far=10;
 windowLight.shadow.normalBias=.003;windowLight.shadow.bias=-.00016;
 windowLight.layers.enable(1);scene.add(windowLight,windowLight.target);
 const bedside=new THREE.PointLight(0xffbb77,2.8,4.4,2);
 bedside.position.set(-1.39,1.02,-2.64);bedside.layers.enable(1);scene.add(bedside);
 const kitchenLight=new THREE.PointLight(0xa5d1e8,5.5,6,2);
 kitchenLight.position.set(6.0,2.51,-.3);kitchenLight.layers.enable(1);scene.add(kitchenLight);
 renderer.toneMappingExposure=1.13;
 console.info('HDR PMREM environment ready');
 return env;
}).catch(e=>{console.warn('HDR environment fallback',e);return null;});
const surfacesReady=software?Promise.resolve({}):loadSurfaces(renderer,{touch:initialTouch}).catch(e=>{console.warn('PBR surface fallback',e);return {};});
console.info('3D renderer:',software?'CPU':'WebGL');
const sphere=new THREE.SphereGeometry(1,software?9:24,software?6:16), cube=new THREE.BoxGeometry(1,1,1);
function mesh(parent,geo,m,x,y,z,sx=1,sy=1,sz=1){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const ball=(p,m,x,y,z,sx,sy,sz)=>mesh(p,sphere,m,x,y,z,sx,sy,sz);
const box=(p,m,x,y,z,sx,sy,sz)=>mesh(p,cube,m,x,y,z,sx,sy,sz);
function rod(p,m,a,b,r1,r2=r1){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);const o=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,v.length(),software?7:12),m);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
// Chapter 1: a furnished bedroom. Solid meshes share the level collider data.
const [furnitureAssets,npcAssets,surfaces,slipperAsset]=await Promise.all([loadFurniture(),loadNpcMannequins(),surfacesReady,loadSlipperAsset(),hdrReady]);
const bedroom=renderBedroom({THREE,scene,box,ball,mat,floorMat,wall,dark,stripe,software,authored:furnitureAssets,surfaces});
const ceilingMesh=bedroom.ceiling;
const fireVFX=createFireVFX(THREE,scene);
const nestGlow=new THREE.MeshBasicMaterial({color:0x91d79e,transparent:true,opacity:.72,side:THREE.DoubleSide});
const nestRing=new THREE.Mesh(new THREE.RingGeometry(.19,.24,48),nestGlow);nestRing.rotation.x=-Math.PI/2;nestRing.position.set(NEST.x,.004,NEST.z-.03);scene.add(nestRing);
// Existing CC0 humanoid animation, sampled from Quaternius UAL Idle_Loop / Sprint_Loop.
const animationData=await fetch('./assets/ual-poses.json').then(r=>{if(!r.ok)throw Error('Animation not available');return r.json();});

const joints=Object.fromEntries(animationData.joints.map((j,i)=>[j,i]));
function clipPose(name,phase,out){const clip=animationData.clips[name],sample=THREE.MathUtils.clamp(phase,0,1)*(clip.frames.length-1),i=Math.floor(sample),j=Math.min(i+1,clip.frames.length-1),t=sample-i;
 for(let n=0;n<out.length;n++){const a=clip.frames[i][n],b=clip.frames[j][n];out[n].set(THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t),THREE.MathUtils.lerp(a[2],b[2],t)).multiplyScalar(1.9);}
}

function makeHuman(npc,index){
 const human=new THREE.Group();human.position.set(npc.x,0,npc.z);human.scale.setScalar(NPC_POSE_GROUP_SCALE);scene.add(human);
 const bodyMat=npc.profile.id==='C'?mat(0x8bb8a4):npc.profile.id==='A'?mat(0xb5b9c0):mat(0xb6b3ad),jointMat=mat(npc.profile.id==='C'?0x537d68:npc.profile.id==='A'?0x798b9b:0x9b8879);
 const pose=animationData.joints.map(()=>new THREE.Vector3()),sample=pose.map(()=>new THREE.Vector3());
const head=ball(human,bodyMat,0,0,0,.245,.30,.235);
const neckPart=ball(human,jointMat,0,0,0,.13,.14,.13);
const chest=ball(human,bodyMat,0,0,0,.37,.45,.22);
const abdomen=ball(human,bodyMat,0,0,0,.30,.29,.19);
const pelvis=ball(human,bodyMat,0,0,0,.31,.23,.22);
const limbs=[];
for(const side of ['l','r']){
 const parts={side};
 for(const [name,material,radius] of [['shoulder',jointMat,.14],['elbow',jointMat,.115],['hand',bodyMat,.10],['hip',jointMat,.14],['knee',jointMat,.13],['ankle',jointMat,.095]])parts[name]=ball(human,material,0,0,0,radius,radius,radius);
 for(const [name,radius,depth] of [['upperArm',.136,.132],['lowerArm',.105,.095],['thigh',.171,.158],['calf',.125,.115],['foot',.122,.105]])parts[name]=ball(human,bodyMat,0,0,0,radius,.3,depth);
 limbs.push(parts);
}
const up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),center=new THREE.Vector3();
function segment(o,a,b,radius,depth,extra=0){dir.subVectors(b,a);const len=dir.length();o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(up,dir.normalize());o.scale.set(radius,len*.5+extra,depth);}
function applyPose(){
 const J=name=>pose[joints[name]],pel=J('pelvis'),sp=J('spine_02'),neck=J('neck_01'),h=J('Head');dir.subVectors(h,neck).normalize();head.position.copy(h).addScaledVector(dir,.145);head.quaternion.setFromUnitVectors(up,dir);neckPart.position.copy(neck).lerp(h,.35);pelvis.position.copy(pel);pelvis.position.y-=.04;
 segment(chest,sp,neck,.36,.225,.16);segment(abdomen,pel,sp,.29,.20,.12);
 for(const p of limbs){
 const s=p.side,sh=J('upperarm_'+s),el=J('lowerarm_'+s),ha=J('hand_'+s),hi=J('thigh_'+s),kn=J('calf_'+s),an=J('foot_'+s),toe=J('ball_'+s);
 for(const [o,v] of [[p.shoulder,sh],[p.elbow,el],[p.hip,hi],[p.knee,kn],[p.ankle,an]])o.position.copy(v);
 dir.subVectors(ha,el).normalize();p.hand.position.copy(ha).addScaledVector(dir,.07);p.hand.quaternion.setFromUnitVectors(up,dir);p.hand.scale.set(.09,.13,.08);
 segment(p.upperArm,sh,el,.136,.132,.025);segment(p.lowerArm,el,ha,.105,.095,.02);segment(p.thigh,hi,kn,.171,.158,.035);segment(p.calf,kn,an,.125,.115,.027);segment(p.foot,an,toe,.122,.105,.09);
 }
}

 human.traverse(o=>{if(o.isMesh)o.userData.npcShadow=true;});
 const visual=makeNpcVisual(npcAssets[index],human,bodyMat,jointMat);
 if(visual)for(const o of human.children)if(o!==visual.root)o.visible=false;
 // Small real-time utensil prop; its handle follows the actual wrist, not an NPC root.
 const spoon=new THREE.Group();scene.add(spoon);spoon.visible=false;const steel=mat(0xb6b6af,.45,.68);
 const spoonStem=new THREE.Mesh(new THREE.CylinderGeometry(.006,.007,1,8),steel);spoon.add(spoonStem);
 const spoonBowl=new THREE.Mesh(new THREE.SphereGeometry(.032,12,8),steel);spoonBowl.scale.set(1,.26,.80);spoon.add(spoonBowl);
 let owner=null,gait=createGait(),lastPosition=null,animator=createNpcAnimator(animationData.clips,{offset:index*.63}),performance=createNpcPerformance();
 function tick(n,dt){
  if(owner!==n){owner=n;gait=createGait();lastPosition={x:n.x,z:n.z};animator=createNpcAnimator(animationData.clips,{offset:index*.63});performance=createNpcPerformance();}
  const distance=Math.hypot(n.x-lastPosition.x,n.z-lastPosition.z);lastPosition={x:n.x,z:n.z};
  human.position.set(n.x,0,n.z);human.rotation.y=n.yaw;human.visible=!n.evacuated;
  const motion=advanceGait(gait,distance,dt);
  const picking=n.action==='drawSlipper';
  const pickupProgress=picking?(world.slipper.pickingBy===n.profile.id?Math.max(0,Math.min(1,(world.time-world.slipper.pickStartedAt)/PICKUP_TIME)):1):0;
  let visualClips=animator.tick({action:n.action,state:n.state,pickupProgress,attackKind:n.bb.attackKind,attackTime:n.bb.attackAt,motion},dt);
  const strikeActive=n.action==='attack'&&n.bb.attackKind==='slipper'&&!!n.bb.attackTarget;
  const performanceState=rhythmPose?.source===n.profile.id?rhythmPose.performance: strikeActive?strikePerformance(THREE.MathUtils.clamp(1-(n.bb.attackAt-world.time)/attackWindup('slipper',world.rhythmDefenseEnabled),0,1)):null;
  const strikeTarget=rhythmPose?.source===n.profile.id?rhythmPose.target:n.bb.attackTarget;
  if(performanceState&&strikeTarget){
   const low=lowStance(strikeTarget.y,{crouch:1});
   // Use authored kneeling and standing bases; avoid an unrelated punch loop.
   const weight=1-performanceState.release;
   visualClips=visualClips.map(([c,p,w])=>[c,p,w*(1-weight)]);
   const finishingSquash=rhythmResult?.squash&&rhythmPose?.source===n.profile.id;
   // During anticipation stay on both feet; only commit the knee and weight at the hit.
   const drop=finishingSquash?1:THREE.MathUtils.smoothstep(performanceState.strike,.12,.92);
   const crouch=low*(.24+.76*performanceState.crouch);
   visualClips.push(['Idle_Loop',.15,weight*(1-crouch)],['Crouch_Idle_Loop',.25,weight*crouch*(1-drop)],['Fixing_Kneeling',finishingSquash?.48:.20,weight*crouch*drop]);
   const merged=new Map();for(const [c,p,w] of visualClips){if(w<=.00001)continue;const old=merged.get(c);merged.set(c,old?[c,(old[1]*old[2]+p*w)/(old[2]+w),old[2]+w]:[c,p,w]);}
   visualClips=[...merged.values()];
  }
  const seat=seatedOffset(visualClips,n.yaw);human.position.x+=seat.x;human.position.z+=seat.z;
  const activity=n.state==='Daily Routine'&&n.routine?.phase==='perform'?n.routine.task?.activity:null;
  if(activity&&motion.speed<.04){const weight=seat.weight>.01?seat.weight:.9;human.position.x+=(activity.anchor.x-n.x)*weight;human.position.z+=(activity.anchor.z-n.z)*weight;}
  // Both skinned model and software pose fallback consume exactly the same
  // normalized clip blend. No repeated reaction loop or instant pose swap.
  for(const point of pose)point.set(0,0,0);
  for(const [clip,phase,weight] of visualClips){
   clipPose(clip,phase,sample);
   for(let i=0;i<pose.length;i++)pose[i].addScaledVector(sample[i],weight);
  }
  // Attack windup: raise one leg for a stomp if the insect is on the floor.
  if(n.action==='attack'&&n.bb.attackKind==='stomp'){
   const phase=THREE.MathUtils.clamp(1-(n.bb.attackAt-world.time)/attackWindup('stomp',world.rhythmDefenseEnabled),0,1),lift=.62*Math.sin(Math.PI*Math.pow(phase,.65));
   for(const j of ['foot_r','ball_r','calf_r']){pose[joints[j]].y+=lift;pose[joints[j]].z+=.30*Math.sin(Math.PI*phase);}
  }
  // The task's pose is data-driven and blends in/out independently of motion.
  const intent=selectNpcPerformance(n,motion.speed>.035,world.slipper.holder===n.profile.id);
  const gesture=performance.tick(intent.name,dt,intent.strength),g=gesture.pose,gw=gesture.weight;
  if(gw>0&&!picking&&n.action!=='stumble'&&n.action!=='attack'){
   for(const [side,index] of [['l',0],['r',6]]){
    const sh=pose[joints['upperarm_'+side]],el=pose[joints['lowerarm_'+side]],ha=pose[joints['hand_'+side]];
    el.lerp(sh.clone().add(new THREE.Vector3(...g.slice(index,index+3))),gw);
    ha.lerp(el.clone().add(new THREE.Vector3(...g.slice(index+3,index+6))),gw);
   }
   pose[joints.Head].addScaledVector(new THREE.Vector3(...g.slice(12,15)),gw);
  }
  // Draw from body-relative hip contact; the ground display prop stays put.
  const pickupOverlay=picking?applyDrawSlipperPose(THREE,pose,joints,human,pickupProgress):null;
  let contactOverlay=null,contact=null;
  if(activity&&!picking&&n.action!=='stumble'&&n.action!=='attack'&&motion.speed<.04){
   contact=activityTarget(activity.id,world.time-n.routine.selectedAt);
   if(contact){human.updateMatrixWorld(true);contactOverlay=applyActivityPose(THREE,pose,joints,human,contact,Math.max(.0,gw));}
  }
  // The same authored stance and bounded arm IK drive ordinary and QTE strikes.
  let strikeOverlay=null;
  if(performanceState&&strikeTarget){human.updateMatrixWorld(true);strikeOverlay=applyStrikePose(THREE,pose,joints,human,strikeTarget,performanceState);
   if(rhythmResult?.squash&&rhythmPose?.source===n.profile.id&&rhythmResult.age>=.82){const neck=pose[joints.neck_01],head=pose[joints.Head],length=head.distanceTo(neck),lookAt=human.worldToLocal(new THREE.Vector3(strikeTarget.x,strikeTarget.y,strikeTarget.z));head.lerp(neck.clone().add(lookAt.sub(neck).normalize().multiplyScalar(length)),THREE.MathUtils.smoothstep(rhythmResult.age,.82,1.4)*.55);}
  }
  // The existing accident animation remains a separate high-priority action.
  if(n.action==='stumble'){
   const t=Math.max(0,Math.min(1,(world.time-n.bb.accidentStart)/1.05)),sweep=Math.sin(Math.PI*t);
   for(const side of ['l','r']){
    const sign=side==='l'?1:-1,sh=pose[joints['upperarm_'+side]],el=pose[joints['lowerarm_'+side]],ha=pose[joints['hand_'+side]];
    el.copy(sh).add(new THREE.Vector3(sign*(.28+.35*sweep),-.12+.28*sweep,.31));
    ha.copy(el).add(new THREE.Vector3(sign*(.10+.24*sweep),.34*sweep,.36));
   }
  }
  applyPose();
  if(visual&&human.visible){visual.tick(visualClips,pose,joints,n.action,n.bb.attackKind,strikeOverlay||pickupOverlay||contactOverlay?1:gw,strikeOverlay||pickupOverlay||contactOverlay);visual.face(n,dt,world.time);}
  spoon.visible=!!(contact?.utensil&&contactOverlay&&contactOverlay.weight>.75&&human.visible);
  if(spoon.visible){const wrist=new THREE.Vector3();if(!visual?.handPosition(wrist))limbs[1].hand.getWorldPosition(wrist);
   const tip=new THREE.Vector3(contact.utensil.x,contact.utensil.y,contact.utensil.z),delta=wrist.clone().sub(tip);
   spoonStem.position.copy(wrist).add(tip).multiplyScalar(.5);spoonStem.scale.set(1,Math.max(.02,delta.length()),1);spoonStem.quaternion.setFromUnitVectors(up,delta.normalize());spoonBowl.position.copy(tip);}

  return motion;
 }
 const mouth=new THREE.Vector3(),leftFoot=new THREE.Vector3(),rightFoot=new THREE.Vector3();
 return {human,tick,orientSlipperGrip(rotation,weight){visual?.orientSlipperGrip(rotation,weight);},handPosition(out){if(!visual?.handPosition(out))limbs[1].hand.getWorldPosition(out);return out;},voicePosition(){if(!visual?.headPosition(mouth)){head.getWorldPosition(mouth);mouth.y-=.07;}else mouth.y+=.04;return mouth;},contactPosition(side){
  limbs[0].foot.getWorldPosition(leftFoot);limbs[1].foot.getWorldPosition(rightFoot);
  const foot=side==='l'?leftFoot:rightFoot;return {x:foot.x,y:.025,z:foot.z};
 }};
}
let rhythmPose=null;
let world=createRound({seed:Math.floor(Math.random()*2**32),rhythmDefense:true});
const models=world.npcs.map(makeHuman);
const slipperVisual=createSlipperVisual(THREE,scene,slipperAsset),parryVFX=createParryVFX(THREE,scene),squashVFX=createSquashVFX(THREE,scene);
const audioSystem=createScreamAudio($('mute')), goal=$('goal'), nestWay=$('nestWay'), nestLabel=$('nestLabel'), hideState=$('hideState');
const rhythmOverlay=createRhythmOverlay({panel:$('rhythmDefense'),track:$('rhythmTrack'),note:$('rhythmNote'),leftNote:$('rhythmNoteLeft'),button:$('rhythmTarget'),result:$('rhythmResult'),prompt:$('rhythmPrompt')});
let rhythmSession=null,rhythmClock=null,rhythmFeedbackUntil=0,parryHitstopUntil=0,rhythmFocusWeight=0;
let rhythmFocusActor=null,rhythmPending=null,rhythmResult=null,squashSnapshot=null;
function clearRhythm(){
 rhythmSession=null;rhythmClock=null;rhythmPose=null;rhythmPending=null;rhythmResult=null;rhythmFeedbackUntil=0;parryVFX.reset();squashVFX.reset();rhythmOverlay.hide();document.body.dataset.rhythm='idle';
}
function startRhythm(){
 if(!world.rhythmDefense||rhythmSession||paused)return;
 audioSystem.stop();input.clear();wingBoost.reset();groundMotor.reset();freeLook.reset();
 velocityX=velocityZ=0;rhythmClock=audioSystem.rhythmClock();
 rhythmSession=createRhythmCombo(rhythmClock.now()+rhythmClock.preroll+DEFENSE_ENCOUNTER.ready);
 const music=RHYTHM_CHART.musicAvailable&&rhythmClock.playTrack(rhythmSession.start,RHYTHM_CHART.playDuration,DEFENSE_ENCOUNTER.playbackRate);
 // Visual or existing non-musical cue fallback if the user mutes audio,
 // or the licensed/generated recording has not yet loaded.
 if(!music)for(const at of COMBO_BEATS)rhythmClock.cue(rhythmSession.start+at);
 document.body.dataset.rhythm='active';rhythmFocusActor=world.rhythmDefense.source;
 rhythmPose={...world.rhythmDefense,performance:comboPerformance(world.rhythmDefense.phase,rhythmSession.view(rhythmClock.now()))};
 rhythmOverlay.show(rhythmSession.view(rhythmClock.now()),inputMode);
 console.info('RhythmDefense: start',world.rhythmDefense.id,music?'suno-track':rhythmClock.audio?'audio-clock':'visual-clock');
}
function rhythmPress(e){
 if(!world.rhythmDefense||!rhythmSession||paused)return false;
 const delay=(performance.now()-e.timeStamp)/1000;
 const eventTime=rhythmClock.now()-(delay>=0&&delay<.20?delay:0);
 return rhythmSession.press(eventTime);
}
function tickRhythm(now){
 if(paused)return;
 if(world.rhythmDefense){
  if(!rhythmSession)startRhythm();
  if(!rhythmSession)return;
  const t=rhythmClock.now(),v=rhythmSession.view(t);
  rhythmPose={...world.rhythmDefense,performance:comboPerformance(world.rhythmDefense.phase,v)};
  rhythmOverlay.show(v,inputMode);
  const hit=rhythmSession.advance(t);
  // For each contact, sample the held prop before applying feedback.
  if(hit)rhythmPending={hit,id:world.rhythmDefense.id};
 }else if(rhythmResult?.squash){
  // Presentation time must not skip the strike on a slow first exterior frame.
  const t=advanceSquashTime(rhythmResult.age,now-rhythmResult.lastFrame);rhythmResult.lastFrame=now;rhythmResult.age=t;
  if(t>=SQUASH_IMPACT&&!rhythmResult.impactPlayed){rhythmResult.impactPlayed=true;rhythmResult.cueClock?.cue(rhythmResult.cueClock.now(),true);}
  const impactTarget=squashStrikeTarget(t,rhythmResult.squash);
  rhythmPose={...rhythmResult.pose,target:impactTarget,performance:squashAttackPose(rhythmResult.pose.performance,t)};
  if(t>=SQUASH_CUT)rhythmOverlay.hide();
  if(t>=SQUASH_DURATION){world.endingState.stage='complete';clearRhythm();setPaused(true);showEnding('squash');}
 }else if(rhythmResult){
  const elapsed=Math.max(0,(now-rhythmResult.start)/1000-RHYTHM_DEFENSE.hitstop);
  rhythmPose={...rhythmResult.pose,performance:{...recoilPerformance(rhythmResult.grade,elapsed),power:rhythmResult.pose.performance.power}};
  if(elapsed>=PERFORMANCE_RECOVERY){
   const lost=world.status!=='playing';clearRhythm();
   if(lost){setPaused(true);showEnding(world.ending);}
  }
 }
}
function finishRhythm(now){
 if(!rhythmPending)return;
 const {hit,id}=rhythmPending;rhythmPending=null;
 const pose=rhythmPose;
 if(!hit.final){const contact=slipperVisual.contact(new THREE.Vector3());parryVFX.trigger({grade:hit.grade,minor:true,x:contact.x,y:contact.y,z:contact.z},now/1000);rhythmClock.cue(rhythmClock.now(),true);parryHitstopUntil=now+36;console.info('RhythmCombo: '+(hit.index+1)+'/3 '+hit.grade);return;}
 const grade=hit.result;
 console.info('RhythmCombo: '+(hit.index+1)+'/3 '+hit.grade);
 if(!resolveRhythmDefense(world,id,grade))return;
 const event=world.events.find(e=>e.type==='SlipperParriedEvent');
 if(event){const contact=slipperVisual.contact(new THREE.Vector3());parryVFX.trigger({...event,x:contact.x,y:contact.y,z:contact.z},now/1000);rhythmClock.cue(rhythmClock.now(),true);}
 parryHitstopUntil=now+RHYTHM_DEFENSE.hitstop*1000;
 if(grade==='miss'){rhythmClock.stopTrack();climbSurface=null;surfaceTurn=0;roach.quaternion.identity();}
 const actor=world.npcs.find(n=>n.profile.id===pose.source);
 rhythmResult={grade,pose,start:now,age:0,lastFrame:now,cueClock:grade==='miss'?rhythmClock:null,impactPlayed:false,squash:grade==='miss'?createSquashShot(pose.target,actor,heading):null};
 rhythmSession=null;rhythmClock=null;rhythmFeedbackUntil=now+(grade==='miss'?SQUASH_CUT:PERFORMANCE_RECOVERY+RHYTHM_DEFENSE.hitstop)*1000;
 document.body.dataset.rhythm='result';rhythmOverlay.feedback(grade);
 console.info('RhythmDefense: '+grade);
}
const fearCards=[$('fearCardA'),$('fearCardB'),$('fearCardC')],fearBars=[$('fearA'),$('fearB'),$('fearC')];
const putText=(el,t)=>{if(el.textContent!==t)el.textContent=t;};
function updateHUD(p){
 const telegraph=world.npcs.find(n=>n.bb.attackAt>world.time&&n.bb.attackTarget);
 const warn=$('attackWarning');warn.hidden=!(started&&!paused&&world.status==='playing'&&!world.rhythmDefense&&!rhythmResult&&telegraph);
 if(telegraph)putText(warn,telegraph.bb.attackKind==='slipper'?'\u26a0 \u5c0f\u5fc3\u62d6\u978b':'\u26a0 \u5c0f\u5fc3\u653b\u64ca');
 for(const [i,n] of world.npcs.entries()){
  fearCards[i].classList.toggle('panic',n.state==='Panic');
  fearCards[i].classList.toggle('done',i===2?world.endingState.accidentAt!==null:world.goalLatched);
  fearBars[i].style.width=n.bb.fear+'%';
 }
 hideState.hidden=!isHidden(p);
 putText(goal,world.endingState.stage==='burn'?'快逃！':world.goalLatched?'嚇正在煮飯的人':'同時嚇到兩人');
 nestWay.hidden=world.endingState.stage!=='pursue'||world.status!=='playing';
 nestLabel.hidden=true;
}
function resetNPC(){world=createRound({seed:Math.floor(Math.random()*2**32),rhythmDefense:true});for(let i=0;i<models.length;i++){models[i].human.position.set(world.npcs[i].x,0,world.npcs[i].z);models[i].human.rotation.y=0;}$('roundEnd').hidden=true;}
const roach=new THREE.Group();roach.position.set(0,.006,.80);roach.scale.setScalar(.034);roach.userData.hotPotProp=true;scene.add(roach);
const body=new THREE.Group();roach.add(body);
const legacyBody=new THREE.Group();body.add(legacyBody);
ball(legacyBody,brown,0,0,.15,.31,.16,.61);
for(let i=0;i<5;i++){ball(legacyBody,i%2?brown:headmat,0,-.045,.04+i*.10,.29-i*.021,.10,.22);}
ball(legacyBody,brown,0,.026,-.25,.28,.15,.26);ball(legacyBody,headmat,0,0,-.48,.19,.135,.19);
ball(legacyBody,black,-.147,.055,-.53,.065,.069,.077);ball(legacyBody,black,.147,.055,-.53,.065,.069,.077);
const wings=[],flyWings=[],legs=[],antennae=[];
for(const s of [-1,1]){
 const wing=new THREE.Group();wing.position.set(s*.024,.09,-.19);legacyBody.add(wing);ball(wing,shell,s*.145,.018,.36,.149,.085,.51);wings.push({wing,s});
 const f=new THREE.Group();f.position.set(s*.10,.07,-.15);legacyBody.add(f);
 const fm=new THREE.MeshStandardMaterial({color:0xe7b87a,roughness:.42,transparent:true,opacity:.72,side:THREE.DoubleSide});
 ball(f,fm,s*.34,0,.34,.36,.018,.45);f.visible=false;flyWings.push({f,s});
 const a=new THREE.Group();a.position.set(s*.105,.07,-.58);const curve=new THREE.CatmullRomCurve3([[0,0,0],[s*.09,.06,-.24],[s*.20,.085,-.50],[s*.35,.015,-.82],[s*.45,-.03,-1.0]].map(v=>new THREE.Vector3(...v)));mesh(a,new THREE.TubeGeometry(curve,software?12:24,.013,software?5:7,false),headmat,0,0,0);legacyBody.add(a);antennae.push({a,s});
 for(let i=0;i<3;i++){const g=new THREE.Group();g.position.set(s*.19,-.03,-.27+i*.28);legacyBody.add(g);const spread=[-.21,.02,.26][i];
 rod(g,brown,[0,0,0],[s*.24,.08,spread],.032,.023);
 rod(g,headmat,[s*.24,.08,spread],[s*.42,-.12,spread+.09],.022,.013);
 rod(g,headmat,[s*.42,-.12,spread+.09],[s*.51,-.14,spread+.20],.013,.007);
 for(let j=0;j<2;j++){const x=s*(.30+j*.055),y=.02-j*.055,z=spread+.035+j*.03;rod(g,headmat,[x,y,z],[x+s*.08,y+.03,z+.03],.009,.003);}
 legs.push({g,s,i});}
}
const shadow=new THREE.Mesh(new THREE.CircleGeometry(0.65,48),new THREE.MeshBasicMaterial({color:0x10191b,transparent:true,opacity:.15,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.0007;scene.add(shadow);
const ring=new THREE.Mesh(new THREE.RingGeometry(.73,.76,56),new THREE.MeshBasicMaterial({color:0xe9b86d,transparent:true,opacity:.65,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.0009;scene.add(ring);
const viewmodel=new THREE.Group();camera.add(viewmodel);
const legacyHead=new THREE.Group();viewmodel.add(legacyHead);
const fpAntennae=[];
const chitin=mat(0x4d2115,.28,.08),chitinRim=mat(0x69351c,.38,.04),eyeMat=mat(0x140e10,.17,.16);
const fpHead=ball(legacyHead,chitin,0,-.0205,-.0188,.0092,.0071,.0104);fpHead.castShadow=false;fpHead.receiveShadow=false;
const fpPlate=ball(legacyHead,chitinRim,0,-.023,-.0115,.012,.006,.011);fpPlate.castShadow=false;fpPlate.receiveShadow=false;
for(const sign of [-1,1]){
 const compound=ball(legacyHead,eyeMat,sign*.0074,-.0183,-.0218,.0032,.0034,.0035);compound.castShadow=false;compound.receiveShadow=false;
 const socket=ball(legacyHead,chitinRim,sign*.0037,-.0146,-.023,.00135,.001,.0013);socket.castShadow=false;socket.receiveShadow=false;
}
for(const s of [-1,1]){
 const a=new THREE.Group();a.position.set(s*.0037,-.0146,-.023);legacyHead.add(a);
 const points=[[0,0,0],[s*.004,.004,-.004],[s*.010,.010,-.012],[s*.020,.015,-.023],[s*.028,.017,-.034],[s*.033,.014,-.043]].map(p=>new THREE.Vector3(...p));
 const curve=new THREE.CatmullRomCurve3(points);const geo=new THREE.TubeGeometry(curve,32,.00025,7,false);const attr=geo.attributes.position;const cv=new THREE.Vector3(),vv=new THREE.Vector3();for(let i=0;i<=32;i++){curve.getPointAt(i/32,cv);for(let j=0;j<=7;j++){const k=i*8+j;vv.fromBufferAttribute(attr,k).sub(cv).multiplyScalar(1-.72*i/32).add(cv);attr.setXYZ(k,vv.x,vv.y,vv.z);}}geo.computeVertexNormals();
 const antenna=mesh(a,geo,headmat,0,0,0);antenna.castShadow=false;antenna.receiveShadow=false;fpAntennae.push({a,s});
}
// Render the real 3D first-person body as a separate depth pass. Otherwise
// the camera-attached head and antennae intersect the floor at crawler height.
viewmodel.traverse(o=>{o.userData.firstPerson=true;o.layers.set(1);});
for(const light of [ambient,sun,fill])light.layers.enable(1);
let authoredRoach=null;
// Retain the existing procedural model only when the asset request fails.
// The software renderer also supports skinning and a simplified texture sample.
const roachReady=loadRoachVisual(body,viewmodel,{software}).then(visual=>{
 authoredRoach=visual;legacyBody.visible=false;legacyHead.visible=false;
 console.info('Smokey Brown Cockroach: authored model and all three clips loaded');
}).catch(error=>console.warn('Authored roach could not load; existing model retained',error));

let lastShadowRender=-Infinity;
function renderView(now,wide){
 const touch=inputMode==='touch'||initialTouch,q=qualityProfile(touch,mobileRenderBudget.tier);
 const lens=camera.userData.macroLens;
 const blur=(!wide?(lens?.blur||0):0)*q.lensScale,flow=(!wide?(lens?.flow||0):0)*q.lensScale;
 // Retain authored lighting; throttle shadow refresh only under sustained load.
 if(!software){
  renderer.shadowMap.autoUpdate=!touch;
  if(touch&&now-lastShadowRender>=q.shadowInterval){renderer.shadowMap.needsUpdate=true;lastShadowRender=now;}
 }
 const ao=fireElapsed(world)<0&&q.ao?ambientOcclusion:null;
 if(macroDOF&&(ao||blur>0||flow>0)){
  try{macroDOF.draw(scene,camera,lens?.focus||1,blur,flow,ao,{
    touch,wide,tier:mobileRenderBudget.tier
  });}
  catch(e){
   console.warn('AO/DOF fallback',e);renderer.setRenderTarget(null);
   if(ambientOcclusion){ambientOcclusion.dispose();ambientOcclusion=null;}
   try{macroDOF.draw(scene,camera,lens?.focus||1,blur,flow);}
   catch(error){console.warn('Macro DOF fallback',error);macroDOF.dispose();macroDOF=null;renderer.setRenderTarget(null);renderer.render(scene,camera);}
  }
 }else renderer.render(scene,camera);
 if(software||wide||camera.userData.crawlExternal||(currentDirection().directing&&!camera.userData.potPOV))return;
 const background=scene.background,autoClear=renderer.autoClear,shadowUpdate=renderer.shadowMap.autoUpdate;
 try{renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;scene.background=null;camera.layers.set(1);renderer.clearDepth();renderer.render(scene,camera);}
 finally{camera.layers.set(0);scene.background=background;renderer.autoClear=autoClear;renderer.shadowMap.autoUpdate=shadowUpdate;}
}
let flying=false,gliding=false,altitude=0,verticalVelocity=0,velocityX=0,velocityZ=0,bank=0,groundPitch=.42,heading=0,clock=0,yaw=0,pitch=.42,camYaw=0,camPitch=.42,overview=false,flightID=0,flightAge=99,perchedOn=null,perchOffset=null;
let airHeading=0,airSpeed=0,blockedFor=0,groundFallVelocity=0;
const freeLook=createFreeLookController(),mobilePilot=createMobileFlightController(),wingBoost=createWingBoost();
let started=false,paused=true;
let reviewingEnding=false,potEntryCamera=null;
const endingPreload=Object.values(ENDINGS).map(e=>{const img=new Image();img.src=e.image;return img;});
const unlocked=()=>{try{const list=JSON.parse(localStorage.getItem('gaga-endings-v1')||'[]');return Array.isArray(list)?list.filter(id=>Object.hasOwn(ENDINGS,id)):[];}catch{return [];}};
function unlockEnding(id){try{localStorage.setItem('gaga-endings-v1',JSON.stringify([...new Set([...unlocked(),id])]));}catch{}$('collection').hidden=false;}
function refreshCollection(){
 const list=unlocked();$('collection').hidden=list.length===0;
 $('endingList').replaceChildren(...Object.values(ENDINGS).filter(e=>list.includes(e.id)).map(e=>{
  const b=document.createElement('button');b.className='menu-button';b.textContent=e.title;b.addEventListener('click',()=>{$('endingCollection').hidden=true;showEnding(e.id,true);});return b;
 }));
}
function showEnding(id,review=false){
 const ending=id&&Object.hasOwn(ENDINGS,id)?ENDINGS[id]:null,overlay=$('roundEnd');
 reviewingEnding=review;overlay.classList.toggle('fire-result',!!ending);overlay.classList.toggle('pot-result',id==='pot');overlay.classList.toggle('squash-result',id==='squash');
 $('roundTitle').textContent=ending?.title||'被抓到了！';
 $('roundImage').hidden=!ending;
 if(ending){$('roundImage').src=id==='squash'?(squashSnapshot||ending.image):ending.image;$('roundImage').alt=ending.title;}else $('roundImage').removeAttribute('src');
 $('roundText').hidden=!!ending;$('roundText').textContent=ending?'':'挑戰失敗';
 $('retry').textContent=review?'返回':'再玩一次';$('home').hidden=review;
 $('potCredits').hidden=true;overlay.hidden=false;
 if(ending&&!review)unlockEnding(id);refreshCollection();
}
refreshCollection();
$('collection').addEventListener('click',()=>{refreshCollection();$('endingCollection').hidden=false;});
$('collectionBack').addEventListener('click',()=>{$('endingCollection').hidden=true;});
function currentDirection(){if(rhythmResult?.squash)return squashDirector(rhythmResult.age||0);if(world.ending==='squash'&&world.endingState.stage==='complete')return squashDirector(SQUASH_DURATION);const age=potElapsed(world);return age>=0?potDirector(age):endingDirection(fireElapsed(world));}

let climbSurface=null,surfaceTurn=0,surfaceCameraRecovery=0,surfaceExitMove=null;
const crawlCamera=createCrawlCamera(),crawlViewTransition=createCrawlViewTransition();let crawlDip=0,cornerDip=0,macroFacingYaw=0;
function updateMode(){document.body.dataset.flight=flying?(gliding?'glide':'powered'):'ground';}
function flap(){
 if(paused||world.status!=='playing'||currentDirection().directing||world.rhythmDefense)return;
 if(!flying)takeoff();
 else wingBoost.press();
}
function attachSurface(s,entryMove=null){
 s.entryMove=entryMove&&Math.hypot(entryMove.x,entryMove.y)>.12?{...entryMove}:null;surfaceExitMove=null;
 crawlCamera.reset();climbSurface=s;surfaceTurn=0;perchedOn=null;perchOffset=null;flying=gliding=false;wingBoost.reset();freeLook.reset();mobilePilot.reset();groundMotor.reset();
 velocityX=velocityZ=verticalVelocity=airSpeed=blockedFor=groundFallVelocity=0;pitch=camPitch=.20;
 surfaceCameraRecovery=.3;updateMode();console.info('CrawlSurface:',s.box.id,s.normal.toArray().join(','));
}
function leaveSurface(position,forward){
 climbSurface=null;surfaceTurn=0;surfaceCameraRecovery=.65;groundMotor.reset();
 roach.position.copy(position);altitude=Math.max(0,position.y);groundFallVelocity=0;
 if(Math.hypot(forward.x,forward.z)>.001)yaw=camYaw=heading=Math.atan2(-forward.x,-forward.z);
 velocityX=velocityZ=0;updateMode();
}
function takeoff(){
 if(flying)return;
 const s=climbSurface,point=s?surfacePosition(s,.031):roach.position,launchHeight=s?Math.max(0,point.y):altitude,mobile=inputMode==='touch';
 const bounds=verticalBounds(point.x,point.z,launchHeight);
 const impulse=launchVerticalVelocity({height:launchHeight,...bounds,normalY:s?s.normal.y:null,impulse:mobile?MOBILE_LAUNCH_VERTICAL:TAKEOFF_VERTICAL});
 if(impulse===null)return;
 if(s){const n=s.normal,forward=Math.abs(n.y)<.5?n:s.forward;leaveSurface(point,forward);}
 // Both devices launch on press; underside release starts away from the solid.
 {
  freeLook.reset();mobilePilot.reset();wingBoost.press();flying=true;gliding=false;verticalVelocity=impulse;groundPitch=pitch;pitch=Math.min(pitch,impulse<0?-.24:.18);
  // Diagonal launch: carry ground speed forward; never lift in place.
  groundFallVelocity=0;
  const groundSpeed=Math.hypot(velocityX,velocityZ);
  if(mobile){
   const launch=mobilePilot.launch({cameraYaw:yaw,vx:velocityX,vz:velocityZ});
   airHeading=yaw=launch.heading;airSpeed=launch.speed;
  }else{airHeading=yaw;airSpeed=Math.max(TAKEOFF_SPEED,groundSpeed);}
  blockedFor=0;
  velocityX=-Math.sin(airHeading)*airSpeed;velocityZ=-Math.cos(airHeading)*airSpeed;
  flightID++;flightAge=0;perchedOn=null;perchOffset=null;groundMotor.reset();updateMode();
 }
}
function perch(n){
 const dx=roach.position.x-n.x,dz=roach.position.z-n.z,len=Math.hypot(dx,dz)||1,scale=Math.max(.12,len)/len;
 perchedOn=n.profile.id;
 perchOffset={x:(dx*Math.cos(n.yaw)-dz*Math.sin(n.yaw))*scale,z:(dx*Math.sin(n.yaw)+dz*Math.cos(n.yaw))*scale};
 if(Math.abs(dx)+Math.abs(dz)<.001)perchOffset={x:.12,z:0};
}
function land(n=null){
 freeLook.reset();mobilePilot.reset();flying=false;gliding=false;wingBoost.reset();groundMotor.reset();verticalVelocity=0;velocityX=velocityZ=airSpeed=blockedFor=groundFallVelocity=0;yaw=camYaw=airHeading;pitch=groundPitch;
 if(n)perch(n);else {console.info('LandingSurface:',supportSurface(roach.position.x,roach.position.z,altitude),altitude.toFixed(3)+' m');const s=topContact(new THREE.Vector3(roach.position.x,altitude,roach.position.z),new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)));if(s&&s.box.id!=='island-top')attachSurface(s);}updateMode();
}
let potClimbing=false;
function playerState(){return {x:roach.position.x,z:roach.position.z,y:altitude,flying,flightID,flightAge,perchedOn,potClimbing};}
function toggleView(){if(currentDirection().directing||world.rhythmDefense||rhythmResult)return;overview=!overview;cinematic.reset();flightCinema.reset();$('view').textContent=overview?'蟑螂視角':'俯視視角';if(!paused)root.focus();}
function reset(){crawlCamera.reset();crawlViewTransition.reset();crawlDip=cornerDip=0;macroFacingYaw=0;climbSurface=null;surfaceTurn=0;surfaceCameraRecovery=0;surfaceExitMove=null;camera.up.set(0,1,0);roach.quaternion.identity();squashSnapshot=null;roach.scale.setScalar(.034);potClimbing=false;clearRhythm();parryVFX.reset();parryHitstopUntil=0;rhythmFocusWeight=0;rhythmFocusActor=null;freeLook.reset();mobilePilot.reset();potEntryCamera=null;$('potSplashLens').setAttribute('hidden','');camera.userData.potPOV=false;$('potCredits').hidden=true;$('endingCollection').hidden=true;body.rotation.set(0,0,0);authoredRoach?.reset();audioSystem.stop();cinematic.reset();flightCinema.reset();groundMotor.reset();groundSense.reset();wingBoost.reset();headPerformance.reset();roach.position.set(0,.006,.80);flying=gliding=false;altitude=verticalVelocity=velocityX=velocityZ=bank=heading=yaw=camYaw=airHeading=airSpeed=blockedFor=groundFallVelocity=0;pitch=camPitch=groundPitch=.42;flightID=0;flightAge=99;perchedOn=null;perchOffset=null;resetNPC();$('fireCurtain').style.setProperty('--cut-fade','0');$('fireCurtain').style.setProperty('--cut-bars','0');document.body.dataset.fireCinema='false';document.body.style.setProperty('--cinema-ui-opacity','1');updateMode();}
function setPaused(value){paused=value;if(value){clearRhythm();audioSystem.stop();wingBoost.reset();groundMotor.reset();}document.body.dataset.paused=String(value);$('pauseScreen').hidden=!value||!started||world.status!=='playing';input.clear();if(!paused)root.focus();}
function begin(){reviewingEnding=false;started=true;$('startScreen').hidden=true;reset();setPaused(false);}
$('start').addEventListener('click',begin);
$('pause').addEventListener('click',()=>{if(started&&world.status==='playing')setPaused(true);});
$('resume').addEventListener('click',()=>setPaused(false));
function showCinematicToggle(){$('cinematic').textContent=cinematicEnabled?'鏡頭特效：開':'鏡頭特效：關';$('cinematic').setAttribute('aria-pressed',String(cinematicEnabled));}
$('cinematic').addEventListener('click',()=>{cinematicEnabled=!cinematicEnabled;if(!cinematicEnabled){cinematic.reset();flightCinema.reset();}showCinematicToggle();});showCinematicToggle();
$('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}});
if(!document.fullscreenEnabled)$('full').hidden=true;
$('home').addEventListener('click',()=>{started=false;reviewingEnding=false;reset();setPaused(true);$('startScreen').hidden=false;});
$('retry').addEventListener('click',()=>{if(reviewingEnding){reviewingEnding=false;$('roundEnd').hidden=true;$('endingCollection').hidden=false;return;}begin();});
addEventListener('keydown',e=>{if(e.code==='Escape'&&started&&world.status==='playing'&&!e.repeat)setPaused(!paused);});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&world.status==='playing')setPaused(true);});
const mobileRenderBudget=createMobileRenderBudget();
let viewportWidth=0,viewportHeight=0,renderRatio=0,inputMode='desktop';
function resize(){
 const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight),ratio=Math.min(devicePixelRatio,software?1.25:qualityProfile(inputMode==='touch'||initialTouch,mobileRenderBudget.tier).pixelRatio);
 if(viewportWidth===w&&viewportHeight===h&&renderRatio===ratio)return;
 viewportWidth=w;viewportHeight=h;renderRatio=ratio;camera.aspect=w/h;camera.updateProjectionMatrix();
 renderer.setPixelRatio(ratio);renderer.setSize(w,h);
}
const input=createInputRouter({root,canvas:renderer.domElement,onFlight:flap,onView:toggleView,onReset:()=>{reset();setPaused(false);},onLook:(dx,dy,mode)=>{if(paused||overview||currentDirection().directing)return;if(mode==='touch'&&flying){
  freeLook.drag(dx,dy);
 }else{
  const sensitivity=mode==='touch'?.00365:.0042;
  if(climbSurface){turnWallLook(climbSurface,-dx*sensitivity);}else yaw-=dx*sensitivity;pitch=THREE.MathUtils.clamp(pitch-dy*sensitivity,flying?-1.35:-.9,1.43);
 }},onMode:(mode)=>{inputMode=mode;mobileRenderBudget.reset();freeLook.reset();mobilePilot.reset();resize();},isActive:()=>!paused&&world.status==='playing'&&!currentDirection().directing&&!world.rhythmDefense&&!rhythmResult});
// Capture the one rhythm action before Space can reach the flight adapter.
addEventListener('keydown',e=>{if(world.rhythmDefense&&!paused&&e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)rhythmPress(e);}},true);
$('rhythmTarget').addEventListener('pointerdown',e=>{if(!world.rhythmDefense||paused)return;e.preventDefault();e.stopPropagation();rhythmPress(e);});
const rhythmHand=new THREE.Vector3(),rhythmLook=new THREE.Vector3();
const audioForward=new THREE.Vector3(),audioUp=new THREE.Vector3();
const target=new THREE.Vector3(),camTarget=new THREE.Vector3(),look=new THREE.Vector3(),eye=new THREE.Vector3(),offset=new THREE.Vector3(0,2.5,3.5);
addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);new ResizeObserver(resize).observe(root);resize();
function label(el,world){const local=world.clone().applyMatrix4(camera.matrixWorldInverse),v=world.clone().project(camera);el.style.display=(local.z>=0||Math.abs(v.x)>1||Math.abs(v.y)>1||v.z>1)?'none':'block';el.style.left=((v.x+1)*viewportWidth*.5)+'px';el.style.top=((1-v.y)*viewportHeight*.5)+'px';}
let prev=performance.now();const idleFrameGate=createIdleFrameGate();function frame(now){
 if(!idleFrameGate.tick(now,paused)){prev=now;requestAnimationFrame(frame);return;}
 tickRhythm(now);
 const frameMs=now-prev,hitstop=now<parryHitstopUntil,dt=paused||hitstop?0:Math.max(0,Math.min(frameMs/1000,.15));prev=now;clock+=dt;if(!world.rhythmDefense)flightAge+=dt;
 const active=!paused&&!hitstop&&world.status==='playing'&&!currentDirection().directing&&!world.rhythmDefense&&!rhythmResult;
 if(mobileRenderBudget.tick(frameMs,!paused&&!hitstop&&!software&&(inputMode==='touch'||initialTouch)))resize();
 const previousPlayer=playerState();
 const rawMove=active?input.move():{x:0,y:0};
 if(surfaceExitMove&&!sameSurfaceGesture(surfaceExitMove,rawMove))surfaceExitMove=null;
 const wing=active&&flying?wingBoost.tick(dt,input.flightHeld,blockedFor>.085,Math.max(0,-rawMove.y)):{flapping:false,weight:0};
 const flapping=wing.flapping;
 const prep=0;
 const lookInput=active?input.look():{x:0,y:0};
 const mobileFlight=inputMode==='touch'&&flying;
 let throttle=rawMove.y;
 if(active&&mobileFlight){
  const control=mobilePilot.steer({heading:airHeading,pitch,move:rawMove,speed:airSpeed,dt});
  airHeading=yaw=control.heading;pitch=control.pitch;throttle=control.throttle;
 }else{
  mobilePilot.reset();
  if(climbSurface){turnWallLook(climbSurface,lookInput.x*dt*1.9);}else yaw+=lookInput.x*dt*1.9;
  if(active&&flying)yaw=steerInput(yaw,rawMove.x,dt);
  pitch=THREE.MathUtils.clamp(pitch+lookInput.y*dt*1.5,flying?-1.35:-.9,1.43);
 }
 // Camera offset is presentation only, with no input path back to flight.
 if(!mobileFlight)freeLook.reset();
 const renderLook=mobileFlight?freeLook.tick(dt,input.lookHeld&&active):{yaw:0,pitch:0};
 let verticalTarget=0,groundDistance=0,surfaceSpeed=0,groundYawUpdated=false;
 if(active&&dt>0&&climbSurface){
  const old=climbSurface.box.index+':'+climbSurface.normal.toArray().join(','),s=climbSurface;
  const localMove=screenSurfaceMove(s,rawMove,camera.quaternion,true);
  const r=stepSurface(s,{move:localMove,turn:surfaceTurn,sprint:input.sprint(),dt});surfaceTurn=0;groundDistance=r.distance;surfaceSpeed=s.speed;
  if(r.detached){surfaceExitMove={...rawMove};leaveSurface(r.position,r.forward);altitude=0;}
  else{const pos=surfacePosition(s);roach.position.copy(pos);altitude=s.point.y;
   const changed=old!==s.box.index+':'+s.normal.toArray().join(',');if(changed)console.info('CrawlSurface:',s.box.id,s.normal.toArray().join(','));
   if(s.box.id==='island-top'&&s.normal.y>.5&&Math.hypot(pos.x-HOT_POT.x,pos.z-HOT_POT.z)<HOT_POT.outer+.12)leaveSurface(new THREE.Vector3(pos.x,s.point.y,pos.z),s.forward);
  }
 }else if(active&&dt>0){
  if(flying){
   const blocked=blockedFor>.085;
   const base=mobileFlight?mobileAirCommand({move:rawMove,pitch,speed:airSpeed,flapping,blocked}):airCommand({speed:airSpeed,throttle,pitch,flapping,blocked});
   const command=applyWingBoost(base,wing.weight);
   const air=advanceAirMotion({heading:airHeading,speed:airSpeed,desiredYaw:yaw,throttle,pitch,flapping,blocked,command,
    acceleration:mobileFlight?7.2:6.4,deceleration:mobileFlight?6.2:2.8},dt);
   airHeading=air.heading;airSpeed=air.speed;
   velocityX=air.x;velocityZ=air.z;verticalTarget=air.vertical;
   if(potIsHot(world)){
    const intentionalDescent=verticalTarget<-.38&&(mobileFlight?rawMove.y<-.24:pitch<-.36||throttle<-.25);
    const brake=potDescentBrake({x:roach.position.x,y:altitude,z:roach.position.z},{x:velocityX,z:velocityZ},intentionalDescent);
    velocityX*=brake;velocityZ*=brake;
   }
  }else{
   // Advance the yaw once before interpreting ground input. The movement
   // frame and the rendered view no longer disagree during a quick swipe.
   camYaw=followViewYaw(camYaw,yaw,dt);groundYawUpdated=true;
   const vel=groundMotor.tick(dt,{vx:velocityX,vz:velocityZ,move:floorExitMove(surfaceExitMove,rawMove),yaw:surfaceExitMove?yaw:(overview?0:camYaw),sprint:input.sprint()});velocityX=vel.x;velocityZ=vel.z;
  }
  if(flying){
   const stalled=stalledFlightWallContact({position:new THREE.Vector3(roach.position.x,altitude,roach.position.z),heading:airHeading,speed:airSpeed,blockedFor,flightAge,flightHeld:input.flightHeld});
   if(stalled){attachSurface(stalled);roach.position.copy(surfacePosition(stalled));altitude=stalled.point.y;surfaceSpeed=stalled.speed;}
  }
  if(Math.hypot(velocityX,velocityZ)>.013){
   if(perchedOn){perchedOn=null;perchOffset=null;}
   const x0=roach.position.x,z0=roach.position.z,requested=Math.hypot(velocityX,velocityZ)*dt;
   const next=moveHorizontal(x0,z0,altitude,velocityX*dt,velocityZ*dt);
   const wasFlying=flying,requestedMove=new THREE.Vector3(velocityX*dt,verticalTarget*dt,velocityZ*dt),actuallyBlocked=Math.hypot(next.x-x0,next.z-z0)<requested*.72;
   const attachment=actuallyBlocked&&(wasFlying?(!input.flightHeld&&flightAge>.35):!surfaceExitMove&&Math.hypot(rawMove.x,rawMove.y)>.12)?sideContact(new THREE.Vector3(x0,altitude,z0),requestedMove,{airborne:wasFlying}):null;
   if(attachment){attachSurface(attachment,wasFlying?null:rawMove);roach.position.copy(surfacePosition(attachment));altitude=attachment.point.y;surfaceSpeed=attachment.speed;}
   else{
   // Measure actual displacement after collision, not requested thrust.
   const dx=next.x-x0,dz=next.z-z0,covered=Math.hypot(dx,dz);
   if(flying){
    velocityX=dx/dt;velocityZ=dz/dt;airSpeed=covered/dt;
    blockedFor=covered<requested*.40?blockedFor+dt:Math.max(0,blockedFor-dt*3);
    if(blockedFor>.085){
     const climbing=flapping&&pitch>-.10&&throttle>-.20&&lowObstacleAhead(x0,z0,altitude,requested>0?-Math.sin(airHeading):0,requested>0?-Math.cos(airHeading):0);
     verticalTarget=climbing?Math.max(verticalTarget,1.28):Math.min(verticalTarget,-.46);
     if(climbing&&verticalBounds(next.x,next.z,altitude).ceiling<1.32){
      // Countertop overhang can pin a tiny flying body beneath its lip.
      // Retreat only through free space until the vertical path is open.
      const back=moveHorizontal(next.x,next.z,altitude,Math.sin(airHeading)*1.65*dt,Math.cos(airHeading)*1.65*dt);
      next.x=back.x;next.z=back.z;
     }
    }
   }else{
    groundDistance=covered;velocityX=dx/dt;velocityZ=dz/dt;
   }
   roach.position.x=next.x;roach.position.z=next.z;
   }
  }
 }
 const nextGlide=wingState({flying,gliding,altitude,speed:airSpeed,flapping});
 if(nextGlide!==gliding){gliding=nextGlide;updateMode();}
 const viewYaw=flying?airHeading:yaw;
 if(!groundYawUpdated)camYaw=followViewYaw(camYaw,viewYaw,dt,mobileFlight?28:18);
 const targetPitch=flying?ceilingAwarePitch(balancedViewPitch(pitch,flightViewPitch(pitch,verticalVelocity,airSpeed,altitude),cinematicEnabled),altitude,verticalBounds(roach.position.x,roach.position.z,altitude).ceiling,mobileFlight):pitch;
 camPitch=THREE.MathUtils.lerp(camPitch,targetPitch,1-Math.exp(-dt*(mobileFlight?23:12)));
 const eyeYaw=camYaw+(mobileFlight?renderLook.yaw:0),eyePitch=THREE.MathUtils.clamp(camPitch+(mobileFlight?renderLook.pitch:0),-1.43,1.43);
 bank=THREE.MathUtils.lerp(bank,flying?-rawMove.x*.075:0,1-Math.exp(-dt*7));
 const moving=climbSurface?groundDistance>.0001:Math.hypot(velocityX,velocityZ)>.025;
 // Ground body follows actual displacement, while camera and input
 // remain independent. Keep the last heading after stopping.
 if(flying)heading=airHeading;
 else if(!climbSurface)heading=followGroundFacing(heading,velocityX,velocityZ,dt);
 macroFacingYaw=groundHeadFacing(macroFacingYaw,heading,camYaw,dt,!flying&&!climbSurface&&!overview);
 let landingHeight=0,ceiling=ROOM_FLIGHT_TOP,candidate=null;
 if(climbSurface){landingHeight=altitude;ceiling=ROOM_FLIGHT_TOP;}else if(perchedOn&&perchOffset){
  const n=world.npcs.find(n=>!n.evacuated&&n.profile.id===perchedOn);
  roach.position.x=n.x+perchOffset.x*Math.cos(n.yaw)+perchOffset.z*Math.sin(n.yaw);roach.position.z=n.z-perchOffset.x*Math.sin(n.yaw)+perchOffset.z*Math.cos(n.yaw);landingHeight=.70;
 }else{
  const bounds=verticalBounds(roach.position.x,roach.position.z,altitude);landingHeight=bounds.floor;ceiling=bounds.ceiling;
  if(flying&&verticalVelocity<=0&&altitude>=.70&&landingHeight<.70){
   candidate=world.npcs.find(n=>!n.evacuated&&Math.hypot(n.x-roach.position.x,n.z-roach.position.z)<.17)||null;
   if(candidate)landingHeight=.70;
  }
 }
 if(!climbSurface&&!flying&&active&&potIsHot(world)&&!perchedOn){
  const r=Math.hypot(roach.position.x-HOT_POT.x,roach.position.z-HOT_POT.z);
  const surface=potCrawlSupport({x:roach.position.x,y:altitude,z:roach.position.z},landingHeight);
  if(surface>landingHeight+.001)potClimbing=true;
  else if(r>HOT_POT.outer+.09||altitude<landingHeight+.003)potClimbing=false;
  landingHeight=surface;
 }else if(flying||!potIsHot(world))potClimbing=false;
 if(flying&&active){
  const next=skyAltitude(altitude,verticalVelocity,verticalTarget,dt,landingHeight,ceiling,mobileFlight);
  altitude=next.height;verticalVelocity=next.velocity;
  if(next.landed)land(candidate);
 }else if(!climbSurface&&!flying&&active){const support=settleSupport(altitude,groundFallVelocity,landingHeight,dt);altitude=support.height;groundFallVelocity=support.velocity;}
 const insect=groundSense.tick(dt,{x:roach.position.x,z:roach.position.z,y:altitude,yaw:camYaw,
  speed:climbSurface?surfaceSpeed:Math.hypot(velocityX,velocityZ),distance:groundDistance,surface:!!climbSurface,flying,prep,flightAge,enabled:cinematicEnabled});
 if(climbSurface){roach.position.copy(surfacePosition(climbSurface));roach.quaternion.copy(surfaceBasis(climbSurface).quaternion);}else{roach.position.y=.006+altitude+(flying?Math.sin(clock*8)*.008:0);roach.rotation.set(0,heading,0);}
 body.position.y=flying?0:insect.bodyBob/.034;
 body.rotation.x=flying?Math.atan2(verticalVelocity,Math.max(.35,airSpeed))*.55+insect.launch*.10:insect.bodyPitch;
 if(active&&!authoredRoach&&insect.step)audioSystem.crawlStep({...insect.step,x:roach.position.x,z:roach.position.z,y:altitude});
 for(const {g,s,i} of legs){g.rotation.y=moving&&!flying?Math.sin(insect.phase*Math.PI*2+i*Math.PI+s*Math.PI*.5)*.37:0;g.rotation.z=flying?-s*.40:(moving?Math.max(0,Math.sin(insect.phase*Math.PI*2+i*Math.PI+s*Math.PI*.5))*s*.18:0);}
 for(const {a,s} of antennae)a.rotation.y=s*(Math.sin(clock*4+s)*.09+(s<0?insect.left:insect.right)*.24);
 for(const {a,s} of fpAntennae){const amplitude=cinematicEnabled?.72:.30;const contact=s<0?insect.left:insect.right;a.rotation.y=s*(Math.sin(clock*5+s)*.19*amplitude+contact*.32);a.rotation.z=s*(Math.sin(clock*4+s*.4)*.075*amplitude-contact*.16);}
 for(const {wing,s} of wings){wing.rotation.y=THREE.MathUtils.lerp(wing.rotation.y,s*(flying?.80:prep*.65),1-Math.exp(-dt*10));wing.rotation.z=s*(flying?.33:prep*.28);}
 for(const {f,s} of flyWings){f.visible=flying||altitude>landingHeight+.035;f.rotation.y=s*.78;f.rotation.z=s*Math.sin(clock*54)*(gliding&&!flapping?.12:.52);}
 const headPose=headPerformance.tick(active?dt:0,{vx:velocityX,vz:velocityZ,yaw:camYaw,heading,vertical:verticalVelocity,flying,grounded:!flying&&Math.abs(altitude-landingHeight)<.003,phase:insect.phase,launchPrep:prep,enabled:cinematicEnabled});
 const deathAge=potElapsed(world),dying=deathAge>=0&&deathAge<POT_STRUGGLE_END,squashing=!!rhythmResult?.squash;
 const footContacts=authoredRoach?.tick(active||squashing||(deathAge>=0&&deathAge<POT_DEATH_END)?dt:0,{flying:squashing?false:deathAge>=0?dying:flying,gliding:squashing||deathAge>=0?false:gliding,flapping:!squashing&&(dying||flapping),moving:active&&moving,speed:climbSurface?surfaceSpeed:Math.hypot(velocityX,velocityZ),surface:climbSurface?surfaceFootFrame(climbSurface):null,clock,cinematic:cinematicEnabled,launchPrep:prep,sense:insect,viewPitch:camPitch,groundDistance,bodyBob:insect.bodyBob,headPose,supportHeight:landingHeight,grounded:!!climbSurface||(!flying&&Math.abs(altitude-landingHeight)<.003),heading,squashTwitch:squashing?squashTwitch(rhythmResult.age):null});
 if(active&&footContacts?.length)audioSystem.crawlStep(footContacts[0]);
 audioSystem.wing({flying:active&&flying,gliding,flapping,speed:Math.hypot(velocityX,velocityZ)});
 const p={...playerState(),previous:previousPlayer};if(!paused&&world.status==='playing'&&!world.rhythmDefense){
 let remaining=dt;while(remaining>0&&world.status==='playing'&&!world.rhythmDefense){const step=Math.min(.025,remaining);updateRound(world,p,step);for(const e of world.events)if(e.type==='ScreamEvent'||e.type==='VoiceEvent')audioSystem.play(e,p,camYaw);else if(e.type==='KitchenAccidentEvent')audioSystem.clatter(e);else if(e.type==='PotSplashEvent'){if(!overview){potEntryCamera={x:camera.position.x,y:camera.position.y,z:camera.position.z,fov:camera.fov,rotation:camera.quaternion.clone()};}audioSystem.stop();audioSystem.potCue('potSplash');}else if(e.type==='PotMusicEvent')audioSystem.potCue('potMusic');remaining-=step;}
 if(world.rhythmDefense)startRhythm();
 audioSystem.syncActions(world.npcs);
 if(world.status!=='playing'){setPaused(true);showEnding(world.ending);}
 }
 for(let i=0;i<models.length;i++){
  const n=world.npcs[i],step=models[i].tick(n,world.rhythmDefense&&n.profile.id!==world.rhythmDefense.source?dt*.12:dt);
  if(!paused&&!currentDirection().directing)for(const contact of step.contacts){
   const position=models[i].contactPosition(contact.side);
   audioSystem.footstep(n,contact.speed,position);
   if(cinematicEnabled&&!overview)cinematic.footstep({distance:Math.hypot(position.x-p.x,position.z-p.z),altitude:p.y,speed:contact.speed,side:contact.side});
  }
 }
 slipperVisual.tick(world,models,rhythmPose,dt);
 finishRhythm(now);
 bedroom.kitchenAction(world);
 const fireShot=fireVFX.tick(world,inputMode==='touch'||software),potAge=potElapsed(world),potActive=potAge>=0,direction=currentDirection();
 const squash= rhythmResult?.squash?rhythmResult:null,squashWide=!!squash&&squash.age>=SQUASH_CUT;
 squashVFX.tick(squash?.age??-1,squash?.squash);
 const potPOV=potActive&&!!potEntryCamera&&potAge<POT_CUT_AT,wide=(overview&&!world.rhythmDefense&&!rhythmResult)||direction.wide||(potActive&&!potPOV);
 const wet=potSplashLens(potAge),wetLens=$('potSplashLens');wetLens.toggleAttribute('hidden',wet.opacity<=0);wetLens.style.opacity=String(wet.opacity);wetLens.style.transform='translateY('+(wet.slide*100)+'%)';
 camera.userData.potPOV=potPOV;
 if(squash){const p=squashPose(squash.age,squash.squash);roach.position.set(p.x,p.y,p.z);roach.scale.set(.034*p.scaleX,.034*p.scaleY,.034*p.scaleZ);roach.rotation.y=p.yaw;body.position.y=0;body.rotation.set(0,0,0);}else if(world.ending!=='squash')roach.scale.setScalar(.034);
 if(potActive){const pose=potPose(potAge,world.endingState.potEntry);roach.position.set(pose.x,pose.y,pose.z);roach.rotation.y=heading+pose.yaw;body.position.y=0;body.rotation.set(pose.pitch,0,pose.roll);$('potCredits').hidden=direction.credits<=0||world.status!=='playing';$('potCredits').style.opacity=String(direction.credits);if(direction.creditCard){putText($('potCreditRole'),direction.creditCard.role);putText($('potCreditName'),direction.creditCard.name);}}
 if(direction.directing&&document.body.dataset.fireCinema!=='true')input.clear();
 document.body.dataset.fireCinema=direction.directing?'true':'false';
 const curtain=$('fireCurtain');
 curtain.style.setProperty('--cut-fade',String(direction.fade));
 curtain.style.setProperty('--cut-bars',String(direction.bars));
 document.body.style.setProperty('--cinema-ui-opacity',String(direction.ui));
 // Warm grading only during the staged ending; restore immediately on restart.
 const heat=fireShot.active?fireShot.coverage:0;
 style.key=heat>0?new THREE.Color(0xffd2a0).lerp(new THREE.Color(0xff8b43),heat*.75).getHex():0xffd2a0;
 sun.color.set(style.key);style.keyPower=3.5+heat*1.3;sun.intensity=style.keyPower;
 updateHUD(p);shadow.position.x=ring.position.x=roach.position.x;shadow.position.z=ring.position.z=roach.position.z;shadow.material.opacity=.12;shadow.scale.setScalar(.038);ring.scale.setScalar(.048);
 // Retain the last rendered view before resetting per-frame presentation.
 const previousCrawlPose={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,near:camera.near,external:!!camera.userData.crawlExternal,flying:!!camera.userData.crawlFlightPOV,lens:camera.userData.macroLens};
 let requestedCornerDip=0;
 ceilingMesh.visible=!wide||!!squash;bedroom.walls.front.visible=!wide||!!squash;bedroom.walls.right.visible=!wide||!!squash;bedroom.partition.visible=!wide||!!squash;bedroom.cutaway.visible=wide&&!squash;camera.near=gameplayNearPlane(wide);camera.userData.overview=wide;camera.userData.hotPotShot=potActive&&!potPOV;camera.userData.crawlExternal=false;scene.fog.near=wide?17:6;scene.fog.far=wide?32:18;roach.visible=!potPOV&&(wide||!!authoredRoach);if(authoredRoach)authoredRoach.worldModel.visible=true;shadow.visible=wide&&!potActive&&!squash;ring.visible=wide&&!potActive&&!squash;viewmodel.visible=!wide;
 flightShot=flightCinema.tick(dt,{enabled:cinematicEnabled,flying,overview:false,mobile:inputMode==='touch',yaw:camYaw,vx:velocityX,vz:velocityZ,vy:verticalVelocity});
 // Apply visual attitude to the actual roach model in the overview as well.
 if(!potActive&&!squash){body.rotation.z=cinematicEnabled?(flying?flightShot.roll:insect.headRoll):0;if(flying&&cinematicEnabled)body.rotation.x+=flightShot.pitch*.75;}
 const previousView=previousCrawlPose.quaternion,previousEye=previousCrawlPose.position;camera.up.set(0,1,0);
 if(squashWide){const shot=squashCameraPose(squash.age,squash.squash,camera.aspect);camera.fov=shot.fov;camera.position.set(shot.x,shot.y,shot.z);camera.lookAt(shot.focus.x,shot.focus.y,shot.focus.z);camera.near=.004;camera.userData.macroLens={blur:0,focus:.22};}
 else if(potPOV){
  const shot=potCameraTransition(potAge,potEntryCamera,potCameraPose(camera.aspect));
  camera.fov=shot.fov;camera.position.set(shot.x,shot.y,shot.z);camera.quaternion.copy(potEntryCamera.rotation);
  camera.userData.macroLens={blur:0,focus:.18};
 }else if(wide){
  camera.fov=baseFov(camera.aspect,true);camera.userData.macroLens={blur:0,focus:2};
  if(potActive){
   // The fixed exterior shot starts behind the fully obscuring splash.
   const shot=potCameraPose(camera.aspect);
   camera.fov=shot.fov;camera.position.set(shot.x,shot.y,shot.z);
   camera.lookAt(shot.focus.x,shot.focus.y,shot.focus.z);
  }else if(direction.wide){
   // No interpolating a first-person pose through ceilings or furniture.
   // The new shot is revealed only after the blackout.
   const push=cinematicEnabled?direction.push:0,shotY=camera.aspect<1?13.9:10.9;
   camera.position.set(3.5-.12*push,shotY*(1-.047*push),8.9*(1-.047*push));
   camera.lookAt(2,.24,-.15);
  }else{
   camera.position.set(3.5+roach.position.x*.04,10.9,8.9+roach.position.z*.04);camera.lookAt(2,.24,-.15);
  }
 }
 else if(climbSurface&&!world.rhythmDefense&&!rhythmResult){
  const shot=crawlCamera.tick(dt,climbSurface,camera.aspect,camPitch,previousEye,previousView);
  camera.position.copy(shot.position);
  const framed=frameCrawlOrientation(previousView,shot.quaternion,dt,camera.aspect);camera.quaternion.copy(framed.quaternion);if(previousCrawlPose.external)requestedCornerDip=framed.dip;
  camera.fov=THREE.MathUtils.lerp(camera.fov,shot.fov,1-Math.exp(-dt*13));
  camera.near=.006;camera.userData.macroLens={blur:0,focus:shot.position.distanceTo(roach.position)};
  camera.userData.crawlExternal=shot.external;
 }else if(climbSurface){
  crawlCamera.reset();
  const pos=surfaceEyePosition(climbSurface,previousEye,dt);camera.position.copy(pos);
  look.copy(uprightSurfaceAim(climbSurface,THREE.MathUtils.clamp(camPitch,-.65,.70)));
  if(world.rhythmDefense&&rhythmFocusActor){const idx=world.npcs.findIndex(a=>a.profile.id===rhythmFocusActor);if(idx>=0)look.lerp(models[idx].voicePosition().clone().sub(pos).normalize(),.8).normalize();}
  camera.lookAt(pos.clone().add(look));camera.fov=baseFov(camera.aspect);camera.near=.004;camera.userData.macroLens={blur:0,focus:.25};
 }else{
 const cameraBob=cinematicEnabled?(flying?Math.sin(clock*8)*.0028:0):0;
 const inspectBody=THREE.MathUtils.smoothstep(-camPitch,.12,.65);
 const eyeForward=.003+.002*inspectBody;
 eye.set(roach.position.x-eyeForward*Math.sin(camYaw),altitude+.015+cameraBob+.012*inspectBody,roach.position.z-eyeForward*Math.cos(camYaw));camera.position.copy(eye);
 look.set(-Math.sin(eyeYaw)*Math.cos(eyePitch),Math.sin(eyePitch),-Math.cos(eyeYaw)*Math.cos(eyePitch));
 const focusPoints=[];for(const m of models){const head=m.voicePosition();focusPoints.push(head,{x:head.x,y:head.y-.47,z:head.z},{x:head.x,y:.18,z:head.z});}
 const focusTarget=world.rhythmDefense&&rhythmFocusActor?Math.max(.12,Math.hypot(world.rhythmDefense.target.x-world.npcs.find(n=>n.profile.id===rhythmFocusActor).x,world.rhythmDefense.target.z-world.npcs.find(n=>n.profile.id===rhythmFocusActor).z)+.4):chooseFocus(eye,look,focusPoints,altitude);
 const lens=cinematic.tick(dt,{enabled:cinematicEnabled,overview:false,mobile:inputMode==='touch',flying,speed:Math.hypot(velocityX,velocityZ),vertical:verticalVelocity,flightAge,focusTarget});
 const effect=balancedCameraEffects(flightShot,lens,{mobile:inputMode==='touch',enabled:cinematicEnabled});
 camera.userData.macroLens={...effect,focus:lens.focus,blur:world.rhythmDefense?0:effect.blur};camera.fov=baseFov(camera.aspect)+effect.fov;
 // A clipped vertical impulse never pushes the physical camera through the floor.
 const safeEye=clampGameplayEye({x:camera.position.x,y:camera.position.y+effect.shakeY,z:camera.position.z},{x:roach.position.x,y:altitude,z:roach.position.z});
 camera.position.set(safeEye.x,safeEye.y,safeEye.z);
 // Look toward the real held prop, not a cutaway camera. Blend only the
 // presentation direction; player aim and flight remain untouched.
 rhythmFocusWeight+=((world.rhythmDefense||rhythmFeedbackUntil>now)?1-rhythmFocusWeight:-rhythmFocusWeight)*(1-Math.exp(-dt*10));
 if(rhythmFocusActor&&rhythmFocusWeight>.002){
  const idx=world.npcs.findIndex(n=>n.profile.id===rhythmFocusActor);
  if(idx>=0){const n=world.npcs[idx],height=rhythmPose?.target?.y??altitude;const away=new THREE.Vector3(camera.position.x-n.x,0,camera.position.z-n.z).normalize();const retreat=(.12+.14*(1-THREE.MathUtils.smoothstep(height,.20,.75)))*rhythmFocusWeight;const safe=moveHorizontal(camera.position.x,camera.position.z,camera.position.y,away.x*retreat,away.z*retreat);camera.position.x=safe.x;camera.position.z=safe.z;camera.fov=Math.min(112,camera.fov+9*rhythmFocusWeight);rhythmHand.set(n.x,THREE.MathUtils.clamp(height+.62,.50,1.55),n.z);rhythmLook.copy(rhythmHand).sub(camera.position).normalize();look.lerp(rhythmLook,rhythmFocusWeight*.92).normalize();}
 }
 camera.lookAt(camera.position.clone().add(look));
 camera.rotateX(effect.pitch*(1-rhythmFocusWeight));camera.rotateZ(effect.roll*(1-rhythmFocusWeight));
 }
 // Return to the normal FPS pose without a position cut. Cinematics
 // and the explicit overview always win over the crawl presentation.
 if(wide||direction.directing||world.rhythmDefense||rhythmResult){crawlCamera.reset();cornerDip=0;}
 else if(!climbSurface){
  const shot=crawlCamera.tick(dt,null,camera.aspect,camPitch,camera.position,camera.quaternion);
  if(shot){camera.position.copy(shot.position);surfaceCameraRecovery=0;}
 }
 if(!climbSurface&&surfaceCameraRecovery>0&&!direction.directing&&!wide){const desired=camera.quaternion.clone();camera.quaternion.copy(smoothSurfaceView(previousView,desired,dt,inputMode==='touch'));if(camera.quaternion.angleTo(desired)<.015)surfaceCameraRecovery=0;}
 // Large first/third-person reversals cannot be interpolated safely
 // through furniture. Only reveal the live camera after the covered cut.
 const desiredCrawlPose={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,near:camera.near,external:!!camera.userData.crawlExternal,flying,lens:camera.userData.macroLens};
 const transitional=crawlViewTransition.tick(dt,previousCrawlPose,desiredCrawlPose,!paused&&!wide&&!direction.directing&&!world.rhythmDefense&&!rhythmResult);
 const displayed=transitional.pose;
 camera.position.copy(displayed.position);camera.quaternion.copy(displayed.quaternion);camera.fov=displayed.fov;camera.near=displayed.near;camera.userData.crawlExternal=displayed.external;camera.userData.crawlFlightPOV=displayed.flying;camera.userData.macroLens=displayed.lens;
 cornerDip=Math.max(cornerDip,requestedCornerDip)*Math.exp(-dt*12);
 crawlDip=Math.max(transitional.opacity,cornerDip);
 const external=wide||camera.userData.crawlExternal;
 viewmodel.visible=!external;
 if(camera.userData.crawlExternal){roach.visible=true;camera.near=.006;}
 // Reframe the physical first-person head on narrow screens so it doesn't cover the control area.
 const framing=portraitViewmodelOffset(camera.aspect);viewmodel.position.set(headPose.x,framing.y+headPose.y+(flying?0:insect.headBob*.35),framing.z+headPose.z);viewmodel.rotation.set(flightShot.bodyPitch*.70+(flying?-insect.launch*.035:insect.headPitch*.25)+headPose.pitch,headPose.yaw+macroFacingYaw,flightShot.bodyRoll*.70+(flying?0:insect.headRoll*.35)+headPose.roll);
 if(rhythmPose){const r=rhythmPose.performance;viewmodel.rotation.x-=.085*r.load*(1-r.strike);viewmodel.rotation.z+=.16*r.recoil;viewmodel.position.y+=.003*r.recoil;}
 curtain.style.setProperty('--crawl-fade',String(crawlDip));
 camera.updateMatrixWorld();
 // Keep the macro rig in camera-local space during flight. A blended world
 // body mount can intersect the near plane on steep dives.
 authoredRoach?.frameHead(flying?.42:camPitch,external);
 authoredRoach?.frameWingClearance(camera,external,dt);
 camera.getWorldDirection(audioForward);audioUp.set(0,1,0).applyQuaternion(camera.quaternion);
 parryVFX.tick(now/1000,camera);
 audioSystem.spatialFrame(camera.position,audioForward,audioUp,models.map((m,i)=>[world.npcs[i].profile.id,m.voicePosition()]),!paused&&world.status==='playing');
 camera.updateProjectionMatrix();renderView(now,wide);
 if(squashWide&&!squashSnapshot&&squash.age>=SQUASH_CARD_AT&&squash.age<2.5){try{squashSnapshot=renderer.domElement.toDataURL('image/webp',.86);}catch{}}
 flightStreaks.draw(direction.directing||wide?0:(camera.userData.macroLens?.flow||0),clock,flightShot.roll,inputMode==='touch');
 if(world.endingState.stage==='pursue'){
 const inside=inKitchen(roach.position);
 // Guide via the door when crossing rooms, not straight through a wall.
 let target=COOK_STATION;
 if(!inside)target={x:DOORWAY.x+.36,z:DOORWAY.z};
 else if(inside&&roach.position.x<6.4&&roach.position.z>-.05)target={x:6.64,z:.82};
 else if(inside&&roach.position.x<6.4)target={x:6.64,z:roach.position.z< -1.65?-2.1:.82};
 label(nestLabel,new THREE.Vector3(target.x,.20,target.z));
 const dx=target.x-roach.position.x,dz=target.z-roach.position.z;const arrow=cameraRelativeBearing(dx,dz,audioForward,eyeYaw);$('nestPointer').style.transform='rotate('+arrow+'rad)';putText($('nestDist'),Math.hypot(dx,dz).toFixed(1)+' m');
 }
 requestAnimationFrame(frame);
}
hint.hidden=true;updateMode();
const startButton=$('start'),startLabel=startButton.dataset.readyLabel||startButton.textContent;
startButton.disabled=true;startButton.textContent='\u8f09\u5165\u4e2d\u2026';
await roachReady;
if(!software&&authoredRoach){
 // Load the actual world render path while the start overlay covers the scene.
 // A cutaway overview exposes both rooms, so textures/skinning shaders do
 // not first upload when an NPC or a kitchen prop enters the player's view.
 const bootCamera=camera.clone(),bootMeshes=[ceilingMesh,bedroom.walls.front,bedroom.walls.right,bedroom.partition,viewmodel];
 const bootVisibility=bootMeshes.map(o=>o.visible);
 try{
  for(const o of bootMeshes)o.visible=false;
  camera.position.set(3.5,10.9,8.9);camera.lookAt(2,.24,-.15);
  camera.fov=baseFov(camera.aspect,true);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  renderView(performance.now(),true);
 }catch(e){console.warn('World shader warmup unavailable',e);}
 finally{
  bootMeshes.forEach((o,i)=>{o.visible=bootVisibility[i]});
  camera.copy(bootCamera,false);camera.updateMatrixWorld(true);
 }
 try{await warmFirstPersonWings(renderer,scene,camera,authoredRoach.fpModel);}
 catch(e){console.warn('First-flight shader warmup unavailable',e);}
}
startButton.disabled=false;startButton.removeAttribute('aria-busy');startButton.textContent=startLabel;
prev=performance.now();requestAnimationFrame(frame);
