import * as THREE from './vendor/three.module.min.js';
const $=id=>document.getElementById(id), root=$('game'), hint=$('hint');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x65757e);scene.fog=new THREE.Fog(0x65757e,17,38);
const camera=new THREE.PerspectiveCamera(45,1,.1,60);
// CPU 3D renderer for environments without GPU/WebGL support.
function softwareRenderer(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});let w=1,h=1,pixelRatio=1;
 const v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3(),light=new THREE.Vector3(-.5,1,.6).normalize(),cameraPos=new THREE.Vector3(),toCamera=new THREE.Vector3(),rgb=new THREE.Color(),fog=new THREE.Color(0x65757e);const proj=new THREE.Matrix4();
 const project=(x,y,z,m)=>{v.set(x,y,z).applyMatrix4(m);return [v.x*w/2+w/2, -v.y*h/2+h/2,v.z];};
 const drawPoly=(pts,color,alpha)=>{ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.fill();if(alpha===1){ctx.strokeStyle=color;ctx.lineWidth=.55;ctx.stroke();}};
 const render=(scene,camera)=>{
  camera.updateMatrixWorld();scene.updateMatrixWorld(true);camera.getWorldPosition(cameraPos);proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  ctx.globalAlpha=1;ctx.fillStyle='#65757e';ctx.fillRect(0,0,w,h);
  const polys=[],lines=[];
  scene.traverseVisible(o=>{
   if(!(o.isMesh||o.isLineSegments))return;
   const pos=o.geometry.attributes.position,index=o.geometry.index,mt=o.material,world=o.matrixWorld,mp=new THREE.Matrix4().multiplyMatrices(proj,world);
   if(o.isLineSegments){for(let i=0;i<pos.count;i+=2){const p=project(pos.getX(i),pos.getY(i),pos.getZ(i),mp),q=project(pos.getX(i+1),pos.getY(i+1),pos.getZ(i+1),mp);if(p[2]<1&&q[2]<1)lines.push({p,q,z:(p[2]+q[2])/2});}return;}
   const len=index?index.count:pos.count,pr=[],wr=[];
   for(let i=0;i<pos.count;i++){pr.push(project(pos.getX(i),pos.getY(i),pos.getZ(i),mp));wr.push(new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(world));}
   for(let i=0;i<len;i+=3){const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;const p=pr[ia],q=pr[ib],r=pr[ic];if([p,q,r].some(x=>x[2]>1||x[2]<-1))continue;
    a.copy(wr[ia]);b.copy(wr[ib]);c.copy(wr[ic]);ab.subVectors(b,a);ac.subVectors(c,a);n.crossVectors(ab,ac).normalize();toCamera.subVectors(cameraPos,a);
    if(mt.side!==THREE.DoubleSide&&n.dot(toCamera)<=0)continue;
    const shade=mt.isMeshBasicMaterial?1:.70+.44*Math.max(0,n.dot(light));rgb.copy(mt.color).multiplyScalar(shade).lerp(fog,THREE.MathUtils.clamp((toCamera.length()-18)/30,0,.6));polys.push({pts:[p,q,r],z:(p[2]+q[2]+r[2])/3,color:'#'+rgb.getHexString(),alpha:mt.opacity??1,floor:o.userData.floor});
   }
  });
  // Ground precedes grid; remaining geometry uses camera depth.
  polys.sort((a,b)=>b.z-a.z);
  for(const p of polys)if(p.floor)drawPoly(p.pts,p.color,p.alpha);
  ctx.globalAlpha=.55;ctx.strokeStyle='#53656d';ctx.lineWidth=.85;ctx.beginPath();for(const {p,q} of lines){ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);}ctx.stroke();
  for(const p of polys)if(!p.floor)drawPoly(p.pts,p.color,p.alpha);ctx.globalAlpha=1;
 };
 return {domElement:canvas,setPixelRatio(r){pixelRatio=Math.min(r,1.25);},setSize(W,H){w=W;h=H;canvas.width=Math.round(W*pixelRatio);canvas.height=Math.round(H*pixelRatio);ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);canvas.style.width=W+'px';canvas.style.height=H+'px';},render,shadowMap:{}};
}
let renderer,software=false;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){software=true;renderer=softwareRenderer();}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;root.append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xdfefff,0x6b6456,2.0));
const sun=new THREE.DirectionalLight(0xfff1dc,3.0);sun.position.set(-7,12,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.2,far:32});sun.shadow.normalBias=.025;scene.add(sun);
const fill=new THREE.DirectionalLight(0xa8d2f9,1);fill.position.set(8,5,-6);scene.add(fill);
const mat=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const gray=mat(0xb3b8bd), joint=mat(0x92999e), floorMat=mat(0x78868b), wall=mat(0x9da8aa), stripe=mat(0xe7bd6c), dark=mat(0x434e55), brown=mat(0x5c2617,.42), shell=mat(0xa4572b,.34), headmat=mat(0x361b13,.5), black=mat(0x140d0c,.5);
const sphere=new THREE.SphereGeometry(1,software?12:24,software?8:16), cube=new THREE.BoxGeometry(1,1,1);
function mesh(parent,geo,m,x,y,z,sx=1,sy=1,sz=1){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const ball=(p,m,x,y,z,sx,sy,sz)=>mesh(p,sphere,m,x,y,z,sx,sy,sz);
const box=(p,m,x,y,z,sx,sy,sz)=>mesh(p,cube,m,x,y,z,sx,sy,sz);
function rod(p,m,a,b,r1,r2=r1){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);const o=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,v.length(),software?7:12),m);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
// Prototype grid and arena.
box(scene,floorMat,0,-.12,0,22,.24,22).userData.floor=true;
const grid=new THREE.GridHelper(22,22,0x50616a,0x66767c);grid.position.y=.008;scene.add(grid);
for(const side of [-1,1]){box(scene,dark,side*10.3,.15,0,.24,.3,20.8);box(scene,stripe,side*10.13,.015,0,.08,.02,20.4);box(scene,dark,0,.15,side*10.3,20.8,.3,.24);box(scene,stripe,0,.015,side*10.13,20.4,.02,.08);}
box(scene,wall,0,1,-10.7,22,2,.45);
for(let x=-8;x<=8;x+=4){box(scene,dark,x,.57,-10.4,.07,1.1,.06);}
for(let i=0;i<3;i++){box(scene,wall,-6.5+i*1.25,.25+i*.24,-4,1.15,.5+i*.48,1.5);}
box(scene,wall,6,.5,-5,2,1,1.8);box(scene,dark,6,1.03,-5,2.1,.08,1.9);
// Existing CC0 humanoid animation, sampled from Quaternius UAL Idle_Loop / Sprint_Loop.
const animationData=await fetch('./assets/ual-poses.json').then(r=>{if(!r.ok)throw Error('Animation not available');return r.json();});
const human=new THREE.Group();human.position.set(1.25,0,-1.75);scene.add(human);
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
let npcMode='idle',npcAngle=0,npcAlert=0,npcCalm=0,npcAnim=0,npcBlend=0;
const npcState=$('npcState'),humanLabel=$('humanLabel');
function npcSet(s){if(npcMode===s)return;npcMode=s;const names={idle:'待機',alert:'發現蟑螂！',run:'逃跑中！'};npcState.textContent=names[s];humanLabel.textContent='人類 · '+names[s];npcState.style.color=s==='idle'?'#c5d4d9':'#ffb969';}
function resetNPC(){human.position.set(1.25,0,-1.75);npcAngle=0;human.rotation.y=0;npcAlert=npcCalm=npcAnim=npcBlend=0;npcSet('idle');}
function npcFree(x,z){return Math.abs(x)<9.1&&Math.abs(z)<9.1&&!(x>-7.55&&x<-3.0&&z>-5.25&&z<-2.75)&&!(x>4.55&&x<7.45&&z>-6.3&&z<-3.7);}
function updateNPC(dt){
 const dx=roach.position.x-human.position.x,dz=roach.position.z-human.position.z,dist=Math.hypot(dx,dz),toRoach=Math.atan2(dx,dz),facing=Math.cos(toRoach-npcAngle);
 if(npcMode==='idle' && (dist<1.35 || dist<3.4 && facing>-.30)){npcAlert=0;npcSet('alert');}
 if(npcMode==='alert'){
   npcAlert+=dt;if(npcAlert>.33){npcSet('run');npcCalm=0;}
 }
 if(npcMode==='run'){
   npcCalm=dist>5.2?npcCalm+dt:0;
   if(npcCalm>1.0){npcSet('idle');}
   else {
     const away=toRoach+Math.PI,step=4.2*dt;
     let choice=npcAngle,best=-Infinity,canMove=false;
     for(const off of [0,.35,-.35,.8,-.8,1.35,-1.35,1.9,-1.9,2.6,-2.6,Math.PI]){
       const a=away+off,vx=Math.sin(a),vz=Math.cos(a),x=human.position.x+vx*step,z=human.position.z+vz*step;
       if(!npcFree(x,z))continue;
       const horizonX=human.position.x+vx*1.2,horizonZ=human.position.z+vz*1.2;
       const score=Math.cos(off)*2.0+Math.cos(a-npcAngle)*.7+(npcFree(horizonX,horizonZ)?1.5:-2.5)+Math.min(2,9.1-Math.max(Math.abs(x),Math.abs(z)))*.45;
       if(score>best){best=score;choice=a;canMove=true;}
     }
     if(canMove){human.position.x+=Math.sin(choice)*step;human.position.z+=Math.cos(choice)*step;}
     npcAngle+=Math.atan2(Math.sin(choice-npcAngle),Math.cos(choice-npcAngle))*Math.min(1,dt*12);human.rotation.y=npcAngle;
   }
 }
 npcBlend=THREE.MathUtils.lerp(npcBlend,npcMode==='run'?1:0,1-Math.exp(-dt*10));npcAnim+=dt;clipPose('Idle_Loop',npcAnim,idlePose);clipPose('Sprint_Loop',npcAnim*1.08,runPose);for(let i=0;i<pose.length;i++)pose[i].copy(idlePose[i]).lerp(runPose[i],npcBlend);applyPose();
}
const roach=new THREE.Group();roach.position.set(-.8,.18,1.5);scene.add(roach);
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
const shadow=new THREE.Mesh(new THREE.CircleGeometry(0.65,48),new THREE.MeshBasicMaterial({color:0x10191b,transparent:true,opacity:.15,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.016;scene.add(shadow);
const ring=new THREE.Mesh(new THREE.RingGeometry(.73,.76,56),new THREE.MeshBasicMaterial({color:0xe9b86d,transparent:true,opacity:.65,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.022;scene.add(ring);
const keys=new Set(),valid=new Set(['KeyW','KeyA','KeyS','KeyD']);let flying=false,altitude=0,heading=0,clock=0;
const mode=$('mode'),flight=$('flight');function updateMode(){mode.textContent=flying?'飛行模式':'地面模式';mode.classList.toggle('flying',flying);flight.classList.toggle('active',flying);flight.setAttribute('aria-pressed',String(flying));$('flightLabel').textContent=flying?'按一下降落':'起飛 / 降落';}
function toggleFlight(){flying=!flying;updateMode();}
function press(k){keys.add(k);document.querySelector('[data-key="'+k+'"]')?.classList.add('active');}
function release(k){keys.delete(k);document.querySelector('[data-key="'+k+'"]')?.classList.remove('active');}
addEventListener('keydown',e=>{if(valid.has(e.code)){e.preventDefault();press(e.code);}else if(e.code==='Space' && !(e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat)toggleFlight();}});
addEventListener('keyup',e=>{if(valid.has(e.code)){e.preventDefault();release(e.code);}});
addEventListener('blur',()=>{for(const k of [...keys])release(k);});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);root.focus();});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>release(k));});
flight.addEventListener('click',()=>{toggleFlight();root.focus();});
$('reset').addEventListener('click',()=>{roach.position.set(-.8,.18,1.5);flying=false;altitude=heading=0;resetNPC();for(const k of [...keys])release(k);updateMode();root.focus();});
$('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}root.focus();});
renderer.domElement.addEventListener('pointerdown',()=>root.focus());
const target=new THREE.Vector3(),camTarget=new THREE.Vector3(0,0,0),offset=new THREE.Vector3(0,6.0,8.9);
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);offset.set(0,innerWidth<600?7.9:6,innerWidth<600?10.9:8.9);}addEventListener('resize',resize);resize();
function label(el,world){const v=world.clone().project(camera);el.style.display=(Math.abs(v.x)>1||Math.abs(v.y)>1||v.z>1)?'none':'block';el.style.left=((v.x+1)*innerWidth*.5)+'px';el.style.top=((1-v.y)*innerHeight*.5)+'px';}
let prev=performance.now();function frame(now){
 const dt=Math.max(0,Math.min((now-prev)/1000,.05));prev=now;clock+=dt;
 let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));const moving=!!(x||z);
 if(moving){const norm=Math.hypot(x,z);x/=norm;z/=norm;const speed=flying?4.6:3.1;const nx=THREE.MathUtils.clamp(roach.position.x+x*speed*dt,-9.6,9.6),nz=THREE.MathUtils.clamp(roach.position.z+z*speed*dt,-9.6,9.6);if(flying||Math.hypot(nx-human.position.x,nz-human.position.z)>.65){roach.position.x=nx;roach.position.z=nz;}const desired=Math.atan2(-x,-z),diff=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));heading+=diff*Math.min(1,dt*14);}
 altitude=THREE.MathUtils.lerp(altitude,flying?1.8:0,1-Math.exp(-dt*5));if(!flying&&altitude<.005)altitude=0;
 roach.position.y=.18+altitude+(flying?Math.sin(clock*8)*.055:0);roach.rotation.y=heading;body.rotation.x=flying?-.06:0;
 for(const {g,s,i} of legs){g.rotation.y=moving&&!flying?Math.sin(clock*22+i*Math.PI+s*Math.PI*.5)*.37:0;g.rotation.z=flying?-s*.40:(moving?Math.max(0,Math.sin(clock*22+i*Math.PI+s*Math.PI*.5))*s*.18:0);}
 for(const {a,s} of antennae)a.rotation.y=s*Math.sin(clock*4)*.09;
 for(const {wing,s} of wings){wing.rotation.y=THREE.MathUtils.lerp(wing.rotation.y,s*(flying?.80:0),1-Math.exp(-dt*10));wing.rotation.z=s*(flying?.33:0);}
 for(const {f,s} of flyWings){f.visible=flying||altitude>.2;f.rotation.y=s*.78;f.rotation.z=s*Math.sin(clock*54)*.52;}
 updateNPC(dt);
 shadow.position.x=ring.position.x=roach.position.x;shadow.position.z=ring.position.z=roach.position.z;shadow.material.opacity=.17-altitude*.045;shadow.scale.setScalar(1+altitude*.13);
 target.set(roach.position.x*.70,.65+altitude*.3,roach.position.z*.70);camTarget.lerp(target,1-Math.exp(-dt*3));camera.position.copy(camTarget).add(offset);camera.lookAt(camTarget);
 renderer.render(scene,camera);label($('humanLabel'),new THREE.Vector3(human.position.x,3.35,human.position.z));label($('roachLabel'),roach.position.clone().add(new THREE.Vector3(0,.70,0)));
 $('alt').textContent=altitude.toFixed(2);$('coords').textContent=roach.position.x.toFixed(1)+', '+roach.position.z.toFixed(1);requestAnimationFrame(frame);
}
hint.hidden=true;root.focus();updateMode();requestAnimationFrame(frame);
