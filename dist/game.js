import * as THREE from './vendor/three.module.min.js';
const $=id=>document.getElementById(id), root=$('game'), hint=$('hint');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x65757e);scene.fog=new THREE.Fog(0x65757e,6,18);
const lighting={
 horror:{name:'微距恐怖喜劇',sky:0x354958,floor:0x546269,wall:0x5a737d,key:0xffd2a0,fill:0x77bdda,hemi:0xadc8de,ground:0x454650,keyPower:3.5,fillPower:.85,ambient:1.2,exposure:1.08,dir:[-3,4,-2],shadow:.40},
 warm:{name:'深夜暖光',sky:0x4e4647,floor:0x766b5f,wall:0xb4a18d,key:0xffc084,fill:0x8d9dbb,hemi:0xffd7ab,ground:0x51443b,keyPower:3.8,fillPower:.65,ambient:1.4,exposure:1.05,dir:[-2,6,1],shadow:.26},
 lab:{name:'冷色實驗室',sky:0x788c9c,floor:0x8398a6,wall:0xa5bcca,key:0xd7eaff,fill:0xabc8ee,hemi:0xd7efff,ground:0x667982,keyPower:2.8,fillPower:1.7,ambient:2.1,exposure:1.18,dir:[-4,7,4],shadow:.18}
};
let style=lighting.horror;
const camera=new THREE.PerspectiveCamera(73,1,.0006,35);scene.add(camera);
// CPU 3D renderer for environments without GPU/WebGL support.
function softwareRenderer(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});let w=1,h=1,pixelRatio=1;
 const v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3(),light=new THREE.Vector3(-.5,1,.6).normalize(),cameraPos=new THREE.Vector3(),toCamera=new THREE.Vector3(),rgb=new THREE.Color(),fog=new THREE.Color(0x65757e);const proj=new THREE.Matrix4();
 const projectView=(point,camera)=>{v.copy(point).applyMatrix4(camera.projectionMatrix);return [v.x*w/2+w/2,-v.y*h/2+h/2,point.z];};
 const clipNear=(pts,near)=>{const out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],ai=a.z<=-near,bi=b.z<=-near;if(ai)out.push(a);if(ai!==bi)out.push(a.clone().lerp(b,(-near-a.z)/(b.z-a.z)));}return out;};
 const drawPoly=(pts,color,alpha)=>{ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.fill();if(alpha===1){ctx.strokeStyle=color;ctx.lineWidth=.55;ctx.stroke();}};
 const render=(scene,camera)=>{
  camera.updateMatrixWorld();scene.updateMatrixWorld(true);camera.getWorldPosition(cameraPos);proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  ctx.globalAlpha=1;ctx.fillStyle='#'+scene.background.getHexString();ctx.fillRect(0,0,w,h);
  const polys=[],lines=[],shadows=[];const keyDir=new THREE.Vector3(...style.dir).normalize(),ambientColor=new THREE.Color(style.hemi),keyColor=new THREE.Color(style.key),fillColor=new THREE.Color(style.fill),lit=new THREE.Color(),secondary=new THREE.Vector3(.6,.4,.5).normalize();fog.set(style.sky);
  scene.traverseVisible(o=>{
   if(!(o.isMesh||o.isLineSegments))return;
   const pos=o.geometry.attributes.position,index=o.geometry.index,mt=o.material,world=o.matrixWorld,view=new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse,world);
   if(o.isLineSegments){for(let i=0;i<pos.count;i+=2){let a=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(view),b=new THREE.Vector3().fromBufferAttribute(pos,i+1).applyMatrix4(view);if(a.z>-camera.near&&b.z>-camera.near)continue;if(a.z>-camera.near)a.lerp(b,(-camera.near-a.z)/(b.z-a.z));if(b.z>-camera.near)b.lerp(a,(-camera.near-b.z)/(a.z-b.z));const p=projectView(a,camera),q=projectView(b,camera);lines.push({p,q});}return;}
   const len=index?index.count:pos.count,pr=[],wr=[];
   for(let i=0;i<pos.count;i++){pr.push(new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(view));wr.push(new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(world));}
   for(let i=0;i<len;i+=3){const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;if(o.userData.npcShadow){const shadowPoints=[wr[ia],wr[ib],wr[ic]].map(p=>new THREE.Vector3(p.x-keyDir.x*p.y/keyDir.y,.0007,p.z-keyDir.z*p.y/keyDir.y));if(shadowPoints.every(p=>Math.abs(p.x)<3&&Math.abs(p.z)<3)){const q=clipNear(shadowPoints.map(p=>p.applyMatrix4(camera.matrixWorldInverse)),camera.near);if(q.length>=3)shadows.push(q.map(p=>projectView(p,camera)));}}
   const clipped=clipNear([pr[ia],pr[ib],pr[ic]],camera.near);if(clipped.length<3)continue;
    a.copy(wr[ia]);b.copy(wr[ib]);c.copy(wr[ic]);ab.subVectors(b,a);ac.subVectors(c,a);n.crossVectors(ab,ac).normalize();toCamera.subVectors(cameraPos,a);
    if(mt.side!==THREE.DoubleSide&&n.dot(toCamera)<=0)continue;
    if(mt.isMeshBasicMaterial)rgb.copy(mt.color);else{
    lit.copy(ambientColor).multiplyScalar(.15+.24*style.ambient);
    // Color is linear; combine the real 3D face normal with key and fill directions.
    const key=.28*style.keyPower*Math.max(0,n.dot(keyDir)),fill=.22*style.fillPower*Math.max(0,n.dot(secondary));lit.r+=keyColor.r*key+fillColor.r*fill;lit.g+=keyColor.g*key+fillColor.g*fill;lit.b+=keyColor.b*key+fillColor.b*fill;
    rgb.copy(mt.color).multiply(lit).multiplyScalar(style.exposure);
    if(mt.roughness<.5){const half=keyDir.clone().add(toCamera.clone().normalize()).normalize(),spec=Math.pow(Math.max(0,n.dot(half)),30)*.26;rgb.r+=spec*keyColor.r;rgb.g+=spec*keyColor.g;rgb.b+=spec*keyColor.b;}
   }rgb.lerp(fog,THREE.MathUtils.clamp((toCamera.length()-6)/12,0,.6));const points=clipped.map(p=>projectView(p,camera));polys.push({pts:points,z:-clipped.reduce((sum,p)=>sum+p.z,0)/clipped.length,color:'#'+rgb.getHexString(),alpha:mt.opacity??1,floor:o.userData.floor});
   }
  });
  // Ground precedes grid; remaining geometry uses camera depth.
  polys.sort((a,b)=>b.z-a.z);
  for(const p of polys)if(p.floor)drawPoly(p.pts,p.color,p.alpha);
  ctx.globalAlpha=.55;ctx.strokeStyle='#53656d';ctx.lineWidth=.85;ctx.beginPath();for(const {p,q} of lines){ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);}ctx.stroke();
  ctx.globalAlpha=style.shadow;ctx.fillStyle='#080e15';ctx.beginPath();for(const pts of shadows){ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();}ctx.fill('nonzero');
  for(const p of polys)if(!p.floor)drawPoly(p.pts,p.color,p.alpha);ctx.globalAlpha=1;
 };
 return {domElement:canvas,setPixelRatio(r){pixelRatio=Math.min(r,1.25);},setSize(W,H){w=W;h=H;canvas.width=Math.round(W*pixelRatio);canvas.height=Math.round(H*pixelRatio);ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);canvas.style.width=W+'px';canvas.style.height=H+'px';},render,shadowMap:{}};
}
let renderer,software=false;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){software=true;renderer=softwareRenderer();}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;root.append(renderer.domElement);
const ambient=new THREE.HemisphereLight(0xdfefff,0x6b6456,2.0);scene.add(ambient);
const sun=new THREE.DirectionalLight(0xfff1dc,3.0);sun.position.set(-7,12,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.2,far:32});sun.shadow.normalBias=.025;scene.add(sun);sun.shadow.camera.left=-5;sun.shadow.camera.right=5;sun.shadow.camera.top=5;sun.shadow.camera.bottom=-5;sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.003;sun.shadow.bias=-.00015;
const fill=new THREE.DirectionalLight(0xa8d2f9,1);fill.position.set(8,5,-6);scene.add(fill);
const mat=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const gray=mat(0xb3b8bd), joint=mat(0x92999e), floorMat=mat(0x78868b), wall=mat(0x9da8aa), stripe=mat(0xe7bd6c), dark=mat(0x434e55), brown=mat(0x5c2617,.42), shell=mat(0xa4572b,.34), headmat=mat(0x361b13,.5), black=mat(0x140d0c,.5);
function applyLighting(name){
 style=lighting[name]||lighting.horror;
 scene.background.set(style.sky);scene.fog.color.set(style.sky);floorMat.color.set(style.floor);wall.color.set(style.wall);
 ambient.color.set(style.hemi);ambient.groundColor.set(style.ground);ambient.intensity=style.ambient;
 sun.color.set(style.key);sun.intensity=style.keyPower;sun.position.set(...style.dir);sun.shadow.radius=3;
 fill.color.set(style.fill);fill.intensity=style.fillPower;renderer.toneMappingExposure=style.exposure;
}
$('lighting').addEventListener('change',e=>{applyLighting(e.target.value);root.focus();});applyLighting('horror');
$('renderBackend').textContent=software?'CPU 3D 相容模式':'GPU WebGL 3D';
const sphere=new THREE.SphereGeometry(1,software?12:24,software?8:16), cube=new THREE.BoxGeometry(1,1,1);
function mesh(parent,geo,m,x,y,z,sx=1,sy=1,sz=1){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const ball=(p,m,x,y,z,sx,sy,sz)=>mesh(p,sphere,m,x,y,z,sx,sy,sz);
const box=(p,m,x,y,z,sx,sy,sz)=>mesh(p,cube,m,x,y,z,sx,sy,sz);
function rod(p,m,a,b,r1,r2=r1){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);const o=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,v.length(),software?7:12),m);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
// Real-world dimensions: 6 m test room, 30 cm floor tiles, 2.7 m ceiling height.
box(scene,floorMat,0,-.04,0,6,.08,6).userData.floor=true;
const grid=new THREE.GridHelper(6,20,0x536269,0x66767c);grid.position.y=.00035;scene.add(grid);
for(const side of [-1,1]){
 box(scene,wall,side*3.08,1.35,0,.16,2.7,6.25).userData.floor=true;
 box(scene,dark,side*2.985,.045,0,.035,.09,6).userData.floor=true;
 box(scene,stripe,side*2.94,.0006,0,.025,.001,6).userData.floor=true;
 box(scene,dark,0,.045,side*2.985,6,.09,.035).userData.floor=true;
 box(scene,stripe,0,.0006,side*2.94,6,.001,.025).userData.floor=true;
}
box(scene,wall,0,1.35,-3.08,6.2,2.7,.16).userData.floor=true;
box(scene,wall,0,1.35,3.08,6.2,2.7,.16).userData.floor=true;
for(let x=-2.4;x<=2.5;x+=1.2)box(scene,dark,x,1.35,-2.99,.018,2.7,.012).userData.floor=true;
// A standard work table, with 75 cm top, and a small box.
box(scene,dark,-2.1,.75,-1.45,1.25,.045,.68);
for(const x of [-2.63,-1.57])for(const z of [-1.72,-1.18])box(scene,wall,x,.36,z,.06,.72,.06);
box(scene,wall,1.9,.20,-1.45,.64,.40,.55);box(scene,dark,1.9,.41,-1.45,.67,.025,.58);
const fleckMat=mat(0x879597);
for(let i=0;i<65;i++){const x=Math.sin(i*127.1)*2.75,z=Math.sin(i*311.7)*2.75;if(Math.abs(x)>.15||Math.abs(z)>.2)box(scene,fleckMat,x,.0006,z,.003+(i%3)*.001,.001,.004);}
// Existing CC0 humanoid animation, sampled from Quaternius UAL Idle_Loop / Sprint_Loop.
const animationData=await fetch('./assets/ual-poses.json').then(r=>{if(!r.ok)throw Error('Animation not available');return r.json();});
const human=new THREE.Group();human.position.set(.15,0,-.80);human.scale.setScalar(.53);scene.add(human);
const joints=Object.fromEntries(animationData.joints.map((j,i)=>[j,i]));
const pose=animationData.joints.map(()=>new THREE.Vector3());
const idlePose=pose.map(()=>new THREE.Vector3()),runPose=pose.map(()=>new THREE.Vector3());
function clipPose(name,time,out){const clip=animationData.clips[name],sample=(time%clip.duration)/clip.duration*(clip.frames.length-1),i=Math.floor(sample),j=Math.min(i+1,clip.frames.length-1),t=sample-i;
 for(let n=0;n<out.length;n++){const a=clip.frames[i][n],b=clip.frames[j][n];out[n].set(THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t),THREE.MathUtils.lerp(a[2],b[2],t)).multiplyScalar(1.9);}
}
const head=ball(human,gray,0,0,0,.245,.30,.235);
const neckPart=ball(human,joint,0,0,0,.13,.14,.13);
const chest=ball(human,gray,0,0,0,.37,.45,.22);
const abdomen=ball(human,gray,0,0,0,.30,.29,.19);
const pelvis=ball(human,gray,0,0,0,.31,.23,.22);
const limbs=[];
for(const side of ['l','r']){
 const parts={side};
 for(const [name,material,radius] of [['shoulder',joint,.14],['elbow',joint,.115],['hand',gray,.10],['hip',joint,.14],['knee',joint,.13],['ankle',joint,.095]])parts[name]=ball(human,material,0,0,0,radius,radius,radius);
 for(const [name,radius,depth] of [['upperArm',.136,.132],['lowerArm',.105,.095],['thigh',.171,.158],['calf',.125,.115],['foot',.122,.105]])parts[name]=ball(human,gray,0,0,0,radius,.3,depth);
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
let npcMode='idle',npcAngle=0,npcAlert=0,npcCalm=0,npcAnim=0,npcBlend=0;
const npcState=$('npcState'),humanLabel=$('humanLabel');
function npcSet(s){if(npcMode===s)return;npcMode=s;const names={idle:'待機',alert:'發現蟑螂！',run:'逃跑中！'};npcState.textContent=names[s];humanLabel.textContent='人類 · '+names[s];npcState.style.color=s==='idle'?'#c5d4d9':'#ffb969';}
function resetNPC(){human.position.set(.15,0,-.80);npcAngle=0;human.rotation.y=0;npcAlert=npcCalm=npcAnim=npcBlend=0;npcSet('idle');}
function npcFree(x,z){return Math.abs(x)<2.70&&Math.abs(z)<2.70&&!(x>-2.84&&x<-1.37&&z>-2.01&&z<-.91)&&!(x>1.41&&x<2.39&&z>-1.93&&z<-.97);}
function updateNPC(dt){
 const dx=roach.position.x-human.position.x,dz=roach.position.z-human.position.z,dist=Math.hypot(dx,dz),toRoach=Math.atan2(dx,dz),facing=Math.cos(toRoach-npcAngle);
 if(npcMode==='idle' && (dist<.18 || dist<(flying?1.35:1.05) && facing>-.30)){npcAlert=0;npcSet('alert');}
 if(npcMode==='alert'){
   npcAlert+=dt;if(npcAlert>.33){npcSet('run');npcCalm=0;}
 }
 if(npcMode==='run'){
   npcCalm=dist>1.9?npcCalm+dt:0;
   if(npcCalm>.6){npcSet('idle');}
   else {
     const away=toRoach+Math.PI,step=1.8*dt;
     let choice=npcAngle,best=-Infinity,canMove=false;
     for(const off of [0,.35,-.35,.8,-.8,1.35,-1.35,1.9,-1.9,2.6,-2.6,Math.PI]){
       const a=away+off,vx=Math.sin(a),vz=Math.cos(a),x=human.position.x+vx*step,z=human.position.z+vz*step;
       if(!npcFree(x,z))continue;
       const horizonX=human.position.x+vx*.5,horizonZ=human.position.z+vz*.5;
       const score=Math.cos(off)*2.0+Math.cos(a-npcAngle)*.7+(npcFree(horizonX,horizonZ)?1.5:-2.5)+Math.min(.75,2.70-Math.max(Math.abs(x),Math.abs(z)))*.45;
       if(score>best){best=score;choice=a;canMove=true;}
     }
     if(canMove){human.position.x+=Math.sin(choice)*step;human.position.z+=Math.cos(choice)*step;}
     npcAngle+=Math.atan2(Math.sin(choice-npcAngle),Math.cos(choice-npcAngle))*Math.min(1,dt*12);human.rotation.y=npcAngle;
   }
 }
 npcBlend=THREE.MathUtils.lerp(npcBlend,npcMode==='run'?1:0,1-Math.exp(-dt*10));npcAnim+=dt;clipPose('Idle_Loop',npcAnim,idlePose);clipPose('Sprint_Loop',npcAnim*1.08,runPose);for(let i=0;i<pose.length;i++)pose[i].copy(idlePose[i]).lerp(runPose[i],npcBlend);applyPose();
}
const roach=new THREE.Group();roach.position.set(0,.006,.80);roach.scale.setScalar(.034);scene.add(roach);
const body=new THREE.Group();roach.add(body);
ball(body,brown,0,0,.15,.31,.16,.61);
for(let i=0;i<5;i++){ball(body,i%2?brown:headmat,0,-.045,.04+i*.10,.29-i*.021,.10,.22);}
ball(body,brown,0,.026,-.25,.28,.15,.26);ball(body,headmat,0,0,-.48,.19,.135,.19);
ball(body,black,-.147,.055,-.53,.065,.069,.077);ball(body,black,.147,.055,-.53,.065,.069,.077);
const wings=[],flyWings=[],legs=[],antennae=[];
for(const s of [-1,1]){
 const wing=new THREE.Group();wing.position.set(s*.024,.09,-.19);body.add(wing);ball(wing,shell,s*.145,.018,.36,.149,.085,.51);wings.push({wing,s});
 const f=new THREE.Group();f.position.set(s*.10,.07,-.15);body.add(f);
 const fm=new THREE.MeshStandardMaterial({color:0xe7b87a,roughness:.42,transparent:true,opacity:.72,side:THREE.DoubleSide});
 ball(f,fm,s*.34,0,.34,.36,.018,.45);f.visible=false;flyWings.push({f,s});
 const a=new THREE.Group();a.position.set(s*.105,.07,-.58);const curve=new THREE.CatmullRomCurve3([[0,0,0],[s*.09,.06,-.24],[s*.20,.085,-.50],[s*.35,.015,-.82],[s*.45,-.03,-1.0]].map(v=>new THREE.Vector3(...v)));mesh(a,new THREE.TubeGeometry(curve,software?12:24,.013,software?5:7,false),headmat,0,0,0);body.add(a);antennae.push({a,s});
 for(let i=0;i<3;i++){const g=new THREE.Group();g.position.set(s*.19,-.03,-.27+i*.28);body.add(g);const spread=[-.21,.02,.26][i];
 rod(g,brown,[0,0,0],[s*.24,.08,spread],.032,.023);
 rod(g,headmat,[s*.24,.08,spread],[s*.42,-.12,spread+.09],.022,.013);
 rod(g,headmat,[s*.42,-.12,spread+.09],[s*.51,-.14,spread+.20],.013,.007);
 for(let j=0;j<2;j++){const x=s*(.30+j*.055),y=.02-j*.055,z=spread+.035+j*.03;rod(g,headmat,[x,y,z],[x+s*.08,y+.03,z+.03],.009,.003);}
 legs.push({g,s,i});}
}
const shadow=new THREE.Mesh(new THREE.CircleGeometry(0.65,48),new THREE.MeshBasicMaterial({color:0x10191b,transparent:true,opacity:.15,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.0007;scene.add(shadow);
const ring=new THREE.Mesh(new THREE.RingGeometry(.73,.76,56),new THREE.MeshBasicMaterial({color:0xe9b86d,transparent:true,opacity:.65,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.0009;scene.add(ring);
const viewmodel=new THREE.Group();camera.add(viewmodel);
const fpAntennae=[];
const chitin=mat(0x4d2115,.28,.08),chitinRim=mat(0x69351c,.38,.04),eyeMat=mat(0x140e10,.17,.16);
const fpHead=ball(viewmodel,chitin,0,-.0205,-.0188,.0092,.0071,.0104);fpHead.castShadow=false;fpHead.receiveShadow=false;
const fpPlate=ball(viewmodel,chitinRim,0,-.023,-.0115,.012,.006,.011);fpPlate.castShadow=false;fpPlate.receiveShadow=false;
for(const sign of [-1,1]){
 const compound=ball(viewmodel,eyeMat,sign*.0074,-.0183,-.0218,.0032,.0034,.0035);compound.castShadow=false;compound.receiveShadow=false;
 const socket=ball(viewmodel,chitinRim,sign*.0037,-.0146,-.023,.00135,.001,.0013);socket.castShadow=false;socket.receiveShadow=false;
}
for(const s of [-1,1]){
 const a=new THREE.Group();a.position.set(s*.0037,-.0146,-.023);viewmodel.add(a);
 const points=[[0,0,0],[s*.004,.004,-.004],[s*.010,.010,-.012],[s*.020,.015,-.023],[s*.028,.017,-.034],[s*.033,.014,-.043]].map(p=>new THREE.Vector3(...p));
 const curve=new THREE.CatmullRomCurve3(points);const geo=new THREE.TubeGeometry(curve,32,.00025,7,false);const attr=geo.attributes.position;const cv=new THREE.Vector3(),vv=new THREE.Vector3();for(let i=0;i<=32;i++){curve.getPointAt(i/32,cv);for(let j=0;j<=7;j++){const k=i*8+j;vv.fromBufferAttribute(attr,k).sub(cv).multiplyScalar(1-.72*i/32).add(cv);attr.setXYZ(k,vv.x,vv.y,vv.z);}}geo.computeVertexNormals();
 const antenna=mesh(a,geo,headmat,0,0,0);antenna.castShadow=false;antenna.receiveShadow=false;fpAntennae.push({a,s});
}
const keys=new Set(),valid=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyQ','KeyE']);
let flying=false,altitude=0,heading=0,clock=0,yaw=0,pitch=.42,camYaw=0,camPitch=.42,overview=false,dragging=false,lastX=0,lastY=0;
const mode=$('mode'),flight=$('flight');
function updateMode(){mode.textContent=flying?'飛行模式':'地面模式';mode.classList.toggle('flying',flying);flight.classList.toggle('active',flying);flight.setAttribute('aria-pressed',String(flying));$('flightLabel').textContent=flying?'按一下降落':'起飛 / 降落';}
function toggleFlight(){flying=!flying;updateMode();}
function toggleView(){overview=!overview;$('view').textContent=overview?'返回蟑螂視角':'比例俯視圖';$('viewmode').textContent=overview?'比例俯視':'第一人稱';root.focus();}
function press(k){keys.add(k);document.querySelector('[data-key="'+k+'"]')?.classList.add('active');}
function release(k){keys.delete(k);document.querySelector('[data-key="'+k+'"]')?.classList.remove('active');}
addEventListener('keydown',e=>{if(valid.has(e.code)){e.preventDefault();press(e.code);}else if(e.code==='Space' && !(e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat)toggleFlight();}else if(e.code==='KeyV'&&!e.repeat){e.preventDefault();toggleView();}});
addEventListener('keyup',e=>{if(valid.has(e.code)){e.preventDefault();release(e.code);}});
addEventListener('blur',()=>{for(const k of [...keys])release(k);dragging=false;});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);root.focus();});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>release(k));});
flight.addEventListener('click',()=>{toggleFlight();root.focus();});$('view').addEventListener('click',toggleView);
$('reset').addEventListener('click',()=>{roach.position.set(0,.006,.80);flying=false;altitude=heading=yaw=camYaw=0;pitch=camPitch=.42;resetNPC();for(const k of [...keys])release(k);updateMode();root.focus();});
$('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}root.focus();});
const canvas=renderer.domElement;
canvas.addEventListener('pointerdown',e=>{root.focus();dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!dragging||overview)return;yaw-=(e.clientX-lastX)*.004;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-lastY)*.004,-.9,1.43);lastX=e.clientX;lastY=e.clientY;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>dragging=false);
const target=new THREE.Vector3(),camTarget=new THREE.Vector3(),look=new THREE.Vector3(),eye=new THREE.Vector3(),offset=new THREE.Vector3(0,2.5,3.5);
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}addEventListener('resize',resize);resize();
function label(el,world){const local=world.clone().applyMatrix4(camera.matrixWorldInverse),v=world.clone().project(camera);el.style.display=(local.z>=0||Math.abs(v.x)>1||Math.abs(v.y)>1||v.z>1)?'none':'block';el.style.left=((v.x+1)*innerWidth*.5)+'px';el.style.top=((1-v.y)*innerHeight*.5)+'px';}
let prev=performance.now();function frame(now){
 const dt=Math.max(0,Math.min((now-prev)/1000,.05));prev=now;clock+=dt;
 yaw+=((keys.has('ArrowLeft')||keys.has('KeyQ')?1:0)-(keys.has('ArrowRight')||keys.has('KeyE')?1:0))*dt*1.9;
 pitch=THREE.MathUtils.clamp(pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*dt*1.5,-.9,1.43);
 camYaw+=Math.atan2(Math.sin(yaw-camYaw),Math.cos(yaw-camYaw))*(1-Math.exp(-dt*15));camPitch=THREE.MathUtils.lerp(camPitch,pitch,1-Math.exp(-dt*12));
 const strafe=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),moving=!!(strafe||forward);
 if(moving){const norm=Math.hypot(strafe,forward),angle=overview?0:camYaw;
 const x=(Math.cos(angle)*strafe-Math.sin(angle)*forward)/norm,z=(-Math.cos(angle)*forward-Math.sin(angle)*strafe)/norm;
 const speed=flying?1.22:.48,nx=THREE.MathUtils.clamp(roach.position.x+x*speed*dt,-2.92,2.92),nz=THREE.MathUtils.clamp(roach.position.z+z*speed*dt,-2.92,2.92);
 if(altitude>.43||!(Math.abs(nx-1.9)<.35&&Math.abs(nz+1.45)<.30)){roach.position.x=nx;roach.position.z=nz;}}
 heading=overview&&moving?Math.atan2(-strafe,forward):camYaw;
 altitude=THREE.MathUtils.lerp(altitude,flying?.55:0,1-Math.exp(-dt*3.7));if(!flying&&altitude<.001)altitude=0;
 roach.position.y=.006+altitude+(flying?Math.sin(clock*8)*.008:0);roach.rotation.y=heading;body.rotation.x=flying?-.06:0;
 for(const {g,s,i} of legs){g.rotation.y=moving&&!flying?Math.sin(clock*22+i*Math.PI+s*Math.PI*.5)*.37:0;g.rotation.z=flying?-s*.40:(moving?Math.max(0,Math.sin(clock*22+i*Math.PI+s*Math.PI*.5))*s*.18:0);}
 for(const {a,s} of antennae)a.rotation.y=s*Math.sin(clock*4)*.09;
 for(const {a,s} of fpAntennae){a.rotation.y=s*Math.sin(clock*5+s)*.19;a.rotation.z=s*Math.sin(clock*4+s*.4)*.075;}
 for(const {wing,s} of wings){wing.rotation.y=THREE.MathUtils.lerp(wing.rotation.y,s*(flying?.80:0),1-Math.exp(-dt*10));wing.rotation.z=s*(flying?.33:0);}
 for(const {f,s} of flyWings){f.visible=flying||altitude>.03;f.rotation.y=s*.78;f.rotation.z=s*Math.sin(clock*54)*.52;}
 updateNPC(dt);shadow.position.x=ring.position.x=roach.position.x;shadow.position.z=ring.position.z=roach.position.z;shadow.material.opacity=.12;shadow.scale.setScalar(.038);ring.scale.setScalar(.048);
 roach.visible=overview;shadow.visible=overview;ring.visible=overview;viewmodel.visible=!overview;
 if(overview){camera.fov=60;camera.position.set(roach.position.x*.4,3.4,roach.position.z*.4+3.1);camera.lookAt(0,.55,0);}
 else{
 camera.fov=73;eye.set(roach.position.x-.018*Math.sin(camYaw),roach.position.y+.007+(moving&&!flying?Math.sin(clock*23)*.00065:0),roach.position.z-.018*Math.cos(camYaw));camera.position.copy(eye);
 look.set(-Math.sin(camYaw)*Math.cos(camPitch),Math.sin(camPitch),-Math.cos(camYaw)*Math.cos(camPitch));camera.lookAt(eye.clone().add(look));
 }
 camera.updateProjectionMatrix();renderer.render(scene,camera);
 label(humanLabel,new THREE.Vector3(human.position.x,1.83,human.position.z));if(overview)label($('roachLabel'),roach.position.clone().add(new THREE.Vector3(0,.08,0)));else $('roachLabel').style.display='none';
 $('alt').textContent=(altitude*100).toFixed(1);$('coords').textContent=roach.position.x.toFixed(2)+', '+roach.position.z.toFixed(2);requestAnimationFrame(frame);
}
hint.hidden=true;root.focus();updateMode();requestAnimationFrame(frame);
