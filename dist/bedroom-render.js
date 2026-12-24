import {ROOM,KITCHEN,HOUSE,DOORWAY,DESK,BED,CHAIR,ISLAND,KITCHEN_RUNS,BEDROOM_PARTS,KITCHEN_PARTS} from './bedroom.js';
import {HOT_POT,COOK_PAN,potElapsed,potPose} from './hot-pot.js';
import {applySurface} from './render-quality.js';
import {placeFurniture} from "./authored-assets.js";
export function renderBedroom({THREE,scene,box,ball,mat,floorMat,wall,dark,stripe,software,authored={},surfaces={}}){
 const {width,depth,height}=ROOM,w=width/2,d=depth/2;
 const materials={
  deskWood:mat(0x946c48,.54),metal:mat(0x3f4850,.47),book:mat(0x385c72),book2:mat(0xb97548),
  lamp:mat(0xd8bd95,.47),chair:mat(0x746154),bedWood:mat(0x604a39),linen:mat(0xd9dbcc),
  duvet:mat(0x527c83),pillow:mat(0xe8decc),nightstand:mat(0x91775d),wardrobe:mat(0x907358),
  dresser:mat(0x89725c),nest:mat(0x304044)
 };
 const base=(p,m,x,y,z,sx,sy,sz,layer=0)=>{const o=box(p,m,x,y,z,sx,sy,sz);o.userData.floor=true;o.userData.floorLayer=layer;return o;};
 const floor=base(scene,floorMat,0,surfaces.wood?-.04:-.044,0,width,.08,depth);
 const woodFloor=applySurface(floor,surfaces.wood,'wood');
 // Plank seams at low height, no costly floor texture or separate collision.
 const seam=mat(0x584b43,.95),planks=[mat(0x9a785e),mat(0x886d59),mat(0x906f53),mat(0x9c795b)];
 if(!woodFloor)for(let x=-w+.115,i=0;x<w;x+=.23,i++){
  base(scene,planks[i%4],x,-.002,0,.227,.004,depth,1);
  if(i%2===0)for(let z=-d+1.1+(i%3)*.32;z<d;z+=1.8)base(scene,seam,x,.0002,z,.22,.0004,.006,2);
 }
 const walls={};
 for(const [name,x,z,sx,sz] of [['left',-w-.08,0,.16,depth+.32],['right',HOUSE.maxX+.08,0,.16,depth+.32],['back',2,-d-.08,12+.32,.16],['front',2,d+.08,12+.32,.16]]){
  const g=new THREE.Group();scene.add(g);walls[name]=g;
  applySurface(base(g,wall,x,height/2,z,sx,height,sz),surfaces.plaster,"plaster");
  const xx=name==='left'?-w+.018:name==='right'?HOUSE.maxX-.018:2,zz=name==='back'?-d+.018:name==='front'?d-.018:0;
  base(g,dark,xx,.048,zz,name==='left'||name==='right'?.036:12,.096,name==='left'||name==='right'?depth:.036);
 }
 const ceiling=base(scene,wall,2,height+.04,0,12+.16,.08,depth+.16);ceiling.castShadow=false;applySurface(ceiling,surfaces.plaster,"plaster");
 // Authored models fit the original AABBs; the old visible primitives
 // are retained only as a failed-load fallback. Colliders are not edited.
 const put=(name,parent,opts)=>placeFurniture(authored,name,parent,opts);
 const replaced=new Set();
 function replace(name,ids,opts,parent=scene){
  if(!put(name,parent,opts))return false;
  for(const id of ids)replaced.add(id);return true;
 }
 const pref=prefix=>BEDROOM_PARTS.filter(p=>p.id.startsWith(prefix)).map(p=>p.id);
 const real=name=>authored[name]?.userData.realistic;
 const bedOk=replace('bed',[...pref('bed-'),'mattress','headboard'],{x:BED.x,z:BED.z,w:BED.width,h:1.06,d:BED.depth});
 const deskOk=replace('desk',[...pref('desk-').filter(id=>!id.startsWith('desk-book'))],{x:DESK.x,z:DESK.z,w:DESK.width,h:DESK.top,d:DESK.depth});
 const chairOk=replace('chair',pref('chair-'),{x:CHAIR.x,z:CHAIR.z,w:.46,h:.95,d:.46,yaw:Math.PI});
 const nightOk=replace('nightstand',pref('nightstand-'),{x:-1.39,z:-2.64,w:.58,h:.58,d:.58,yaw:0});
 const dresserOk=replace('dresser',['dresser','dresser-top'],{x:-3.38,z:1.35,w:.84,h:.946,d:1.44,yaw:Math.PI/2});
 const lampOk=replace('lamp',pref('lamp-'),{x:1.61,z:-3.01,w:.23,h:.49,d:.40,y:.76});
 replace('books',['desk-books','desk-book-top'],{x:-.03,z:-3.02,w:.32,h:.073,d:.23,y:.76});
 const fridgeOk=replace('fridge',['fridge'],{x:7.52,z:2.63,w:.78,h:1.93,d:1.16,yaw:-Math.PI/2});
 const ovenOk=real('oven')&&replace('oven',['stovetop'],{x:6.70,z:-3.13,w:.66,h:.945,d:.68,yaw:0});
 const sinkOk=real('sink')&&replace('sink',KITCHEN_PARTS.filter(p=>p.id.startsWith('sink-')).map(p=>p.id),{x:7.59,z:-.52,w:.68,h:1.076,d:1.10,yaw:-Math.PI/2});
 const wardrobeOk=real('wardrobe')&&replace('wardrobe',['wardrobe'],{x:3.35,z:-.55,w:.96,h:2.13,d:1.90,yaw:-Math.PI/2});
 for(const p of KITCHEN_RUNS)if(real('cabinet'))replace('cabinet',[p.id+'-base',p.id+'-top'],{x:p.x,z:p.z,w:p.w,h:p.top??.915,d:p.d,yaw:p.yaw});
 if(real('island'))replace('island',['island-top','island-base','island-toe'],{x:ISLAND.x,z:ISLAND.z,w:ISLAND.width,h:ISLAND.top,d:ISLAND.depth,yaw:Math.PI/2});
 if(real('upper'))replace('upper',['upper-cabinet'],{x:6.85,z:-3.25,w:2.02,h:.75,d:.42,y:1.48});
 if(real('microwave'))replace('microwave',['microwave'],{x:4.98,z:-3.10,w:.56,h:.325,d:.40,y:.915});
 const rugOk=!!put('rug',scene,{x:-.45,z:.20,w:2.68,h:.005,d:1.76,y:.001,yaw:Math.PI/2,floor:true});
 replace('plant',['plant-pot'],{x:-1.39,z:-2.64,w:.27,h:.40,d:.27,y:.58});
 // Original floor and structural colliders remain unchanged.
 for(const p of BEDROOM_PARTS){
  if(replaced.has(p.id))continue;
  const o=box(scene,materials[p.material],p.x,(p.bottom+p.top)/2,p.z,p.width,p.top-p.bottom,p.depth);
  // A small CPU painter bias keeps bedding layers readable in the fallback
  // renderer; GPU depth testing still uses the exact physical geometry.
  if(p.id==='duvet'||p.id.startsWith('pillow-'))o.userData.sortBias=.40;
 }
 const trim=mat(0x53463c,.75),handle=mat(0xc6c0a9,.30,.72),rug=mat(0x827d6e,.95),rugBorder=mat(0x675d51,.95);
 if(!rugOk){base(scene,rugBorder,-.45,.00065,.20,2.68,.0013,1.76,3);
 base(scene,rug,-.45,.00145,.20,2.56,.0009,1.64,4);
 for(let i=0;i<6;i++)base(scene,rugBorder,-.45,.002,.20-.65+i*.26,2.52,.0005,.009,5);}
 // Bed linen details, kept within their parent collision volumes.

 // Wardrobe faces and handles (front faces the room centre).
 if(!wardrobeOk)for(const z of [-1.02,-.08]){
  box(scene,materials.wardrobe,2.86,1.065,z,.025,2.01,.89);
  box(scene,handle,2.835,1.07,z+(z<-.5?.33:-.33),.032,.24,.035);
 }
 if(!dresserOk)for(let i=0;i<3;i++){
  box(scene,materials.dresser,-2.974,.16+i*.28,1.35,.022,.25,1.30);
  box(scene,handle,-2.95,.16+i*.28,1.35,.035,.025,.23);
 }
 // Window above the desk with a light sky, mullions and curtains.
 const win=walls.back,z=-d+.018,sky=new THREE.MeshBasicMaterial({color:0x9cbac9});
 const frame=mat(0xc4b5a0),glass=mat(0x9cbac9,.30),curtain=mat(0x667982,.92);
 const wx=DESK.x,wy=1.69,ww=2.00,wh=1.18;
 base(win,trim,wx,wy,z,ww+.10,wh+.10,.03,1);
 base(win,sky,wx,wy,z+.025,ww,wh,.025,2);
 for(const xx of [wx-ww*.5,wx,wx+ww*.5])base(win,frame,xx,wy,z+.055,.043,wh+.05,.032,3);
 for(const yy of [wy-wh*.5,wy,wy+wh*.5])base(win,frame,wx,yy,z+.055,ww+.06,.043,.032,3);
 base(win,materials.deskWood,wx,wy-wh*.5-.055,z+.02,ww+.15,.07,.20,3);
 for(const side of [-1,1]){
  const cx=wx+side*(ww*.5+.25);
  for(let j=0;j<5;j++)base(win,curtain,cx-.18+j*.09,1.78,z+.09+(j%2)*.045,.095,1.55,.055,4);
 }
 base(win,trim,wx,2.575,z+.12,ww+.90,.035,.035,4);
 // Front-wall door; hide the entire front wall for the overhead view.
 const door=walls.front,doorMat=mat(0x846d55),doorFrame=mat(0x594d42);
 base(door,doorFrame,2.50,1.04,d-.018,1.02,2.08,.045,1);base(door,doorMat,2.50,1.02,d-.046,.90,2.02,.035,2);
 for(const yy of [.52,1.48])base(door,trim,2.50,yy,d-.067,.76,.012,.012,3);
 ball(door,handle,2.17,.99,d-.085,.036,.036,.028);
 // Framed minimal print by the bed.
 const left=walls.left,print=mat(0xa1ae9f),ink=mat(0x4e6567);
 base(left,trim,-w+.021,1.62,-1.62,.035,.64,.57,1);base(left,print,-w+.043,1.62,-1.62,.018,.57,.50,2);
 base(left,ink,-w+.055,1.60,-1.65,.008,.21,.23,3);
 // Separate tiled room with an actual opening between the two rooms.
 const partition=new THREE.Group(),cutaway=new THREE.Group();scene.add(partition,cutaway);cutaway.visible=false;
 const kitchenMats={wall,metal:materials.metal,cabinet:mat(0x8b9c94,.70),counter:mat(0xb7aaa0,.45),fridge:mat(0xc9cbd0,.37),sink:mat(0x8f9899,.3,.2),stove:mat(0x20252a,.3)};
 const tile=[mat(0xb6b8ad,.85),mat(0x9faea5,.85)],grout=mat(0x596460,.9);
 const kitchenFloor=base(scene,grout,KITCHEN.x,surfaces.tile?-.04:-.044,0,KITCHEN.width,.08,depth);
 const tileFloor=applySurface(kitchenFloor,surfaces.tile,'tile');
 if(!tileFloor)for(let i=0;i<8;i++)for(let j=0;j<14;j++)base(scene,tile[(i+j)%2],4.25+i*.5,-.002,-3.25+j*.5,.494,.004,.494,1);
 for(const p of KITCHEN_PARTS){
  const group=p.id.startsWith('partition-')?partition:scene;
  if(!replaced.has(p.id)){
   const o=box(group,kitchenMats[p.material],p.x,(p.bottom+p.top)/2,p.z,p.width,p.top-p.bottom,p.depth);
   if(p.material==='wall')applySurface(o,surfaces.plaster,'plaster');
 }
  if(p.id==='partition-back'||p.id==='partition-front')box(cutaway,wall,p.x,.16,p.z,p.width,.32,p.depth);
 }
 // Door jamb and lintel reinforce the open portal.
 const portalFrame=mat(0xb8a58c,.62);
 for(const z of [DOORWAY.z-DOORWAY.width/2-.028,DOORWAY.z+DOORWAY.width/2+.028])box(partition,portalFrame,DOORWAY.x,DOORWAY.height/2,z,.15,DOORWAY.height,.055);
 box(partition,portalFrame,DOORWAY.x,DOORWAY.height+.0275,DOORWAY.z,.15,.055,DOORWAY.width);
 // Warm, unobtrusive frame makes the route visible at tiny player height.
 // Materials/lighting identify rooms; no arrow overlays or invisible obstacles.
 // Refrigerator split and handles.
 if(!fridgeOk){box(scene,trim,7.116,1.12,2.63,.018,.022,1.12);
 for(const y of [.83,1.46])box(scene,handle,7.087,y,2.28,.033,.23,.035);}
 if(!ovenOk)for(const x of [6.53,6.87])for(const z of [-3.26,-3.00])ball(scene,trim,x,.948,z,.108,.006,.108);
 // Sink and faucet shapes are decorative and never trigger the ending.

 // A visible cooking station and stylized accident animation. The prop
 // animation is scripted and the smoke is a purely fictional particle effect.
 const stoveX=HOT_POT.x,stoveZ=HOT_POT.z;
 // The existing cook's pan remains on the stove for the fire gag.
 const workPan=new THREE.Group();scene.add(workPan);workPan.position.set(COOK_PAN.x,COOK_PAN.base,COOK_PAN.z);
 const wr=COOK_PAN.outer,workHeight=COOK_PAN.rim-COOK_PAN.base,wl=COOK_PAN.liquid-COOK_PAN.base;
 const wp=[[0,0],[wr*.78,0],[wr*.90,.023],[wr,workHeight-.012],[wr,workHeight],[wr-.012,workHeight],[COOK_PAN.opening,workHeight-.012],[COOK_PAN.opening*.90,.018],[0,.018]].map(([x,y])=>new THREE.Vector2(x,y));
 const wm=new THREE.Mesh(new THREE.LatheGeometry(wp,software?20:40),mat(0x53565a,.34,.82));wm.castShadow=true;wm.receiveShadow=true;workPan.add(wm);
 const ws=new THREE.Mesh(new THREE.CircleGeometry(COOK_PAN.opening*.99,32),mat(0x9c6030,.39,.07));ws.rotation.x=-Math.PI/2;ws.position.y=wl;workPan.add(ws);
 for(const side of [-1,1])box(workPan,trim,side*(wr+.028),workHeight-.04,0,.060,.025,.045);
 // Thin black induction hob on the island is an authored visual landmark.
 box(scene,trim,stoveX,.952,stoveZ,.58,.022,.58);
 const pan=new THREE.Group();pan.userData.hotPotProp=true;scene.add(pan);
 const panMat=mat(0x53565a,.34,.82),lidMat=mat(0xadb0ae,.31,.75);
 // Hollow pot, an open rim and a visible soup surface at the exact trigger plane.
 const r=HOT_POT.outer,h=HOT_POT.rim-HOT_POT.base,liquidY=HOT_POT.liquid-HOT_POT.base;
 const profile=[[0,0],[r*.78,0],[r*.90,.023],[r,h-.012],[r,h],[r-.012,h],[HOT_POT.opening,h-.012],[HOT_POT.opening*.90,.018],[0,.018]].map(([x,y])=>new THREE.Vector2(x,y));
 const potMesh=new THREE.Mesh(new THREE.LatheGeometry(profile,software?24:48),panMat);
 potMesh.castShadow=true;potMesh.receiveShadow=true;pan.add(potMesh);
 const soupMat=mat(0x9c6030,.39,.07),soup=new THREE.Mesh(new THREE.CircleGeometry(HOT_POT.opening*.99,software?24:48),soupMat);
 soup.rotation.x=-Math.PI/2;soup.position.y=liquidY;pan.add(soup);
 for(const side of [-1,1]){
  box(pan,trim,side*(r+.038),h-.04,0,.080,.028,.045);
 }
 const lid=new THREE.Group();pan.add(lid);
 ball(lid,lidMat,0,.096,0,HOT_POT.outer*.88,.024,HOT_POT.outer*.86);ball(lid,trim,0,.13,0,.027,.021,.027);
 // Lid is propped beside the hot pot, leaving the opening genuinely visible.
 const bubbles=Array.from({length:7},(_,i)=>ball(pan,mat(i%2?0xe9b571:0xc08c46,.36),0,liquidY,0,.017,.008,.017));
 const drops=Array.from({length:15},(_,i)=>ball(scene,mat(i%3?0xd39142:0xeec184,.42),0,0,0,.008,.011,.008));for(const d of drops)d.userData.hotPotProp=true;
 const ripples=Array.from({length:2},()=>{const m=new THREE.Mesh(new THREE.RingGeometry(.88,1,40),new THREE.MeshBasicMaterial({color:0xe8ad67,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.y=liquidY+.002;m.visible=false;pan.add(m);return m;});
 const warm=new THREE.MeshBasicMaterial({color:0xe9a55a});const indicator=ball(scene,warm,stoveX,.965,stoveZ,.15,.008,.15);
 // Soft transparent billboards keep the boiling landmark readable without
 // the hard bubble silhouettes that obscured the first-person flight path.
 const steamPixels=new Uint8Array(32*32*4);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){const k=(y*32+x)*4,d=Math.hypot((x-15.5)/16,(y-15.5)/16),a=Math.max(0,1-d*d);
  steamPixels[k]=230;steamPixels[k+1]=238;steamPixels[k+2]=232;steamPixels[k+3]=Math.round(190*a*a*a);}
 const steamTexture=new THREE.DataTexture(steamPixels,32,32,THREE.RGBAFormat);steamTexture.needsUpdate=true;
 const steam=Array.from({length:8},()=>{const o=new THREE.Sprite(new THREE.SpriteMaterial({map:steamTexture,transparent:true,opacity:.48,depthWrite:false}));scene.add(o);o.userData.hotPotProp=true;return o;});
 const flashMat=new THREE.MeshBasicMaterial({color:0xffa64a,transparent:true,opacity:.75,depthWrite:false});
 const flash=ball(scene,flashMat,COOK_PAN.x,1.12,COOK_PAN.z,.18,.22,.18);
 function kitchenAction(world){
  const cook=world.npcs.find(n=>n.profile.role==='cook'),t=cook?.bb.accidentStart;
  const age=t===null||t===undefined?-1:world.time-t;
  const f=age<0?0:Math.min(1,Math.max(0,(age-.28)/.77));
  pan.position.set(stoveX,HOT_POT.base,stoveZ);pan.rotation.set(0,0,0);
  workPan.position.set(COOK_PAN.x+.10*f,COOK_PAN.base+.06*Math.sin(Math.PI*f),COOK_PAN.z+.18*f);
  workPan.rotation.set(-1.24*f,0,.30*f);
  lid.position.set(HOT_POT.outer+.105,.12,.04);lid.rotation.z=1.32;
  const accident=world.endingState.accidentAt,after=accident===null?-1:world.time-accident;
  indicator.visible=after<0;
  const potAge=potElapsed(world);
  for(let i=0;i<bubbles.length;i++){
   const q=(world.time*(potAge>=0?1.7:.85)+i/bubbles.length)%1,a=i*2.399;
   const o=bubbles[i];o.visible=after<0;o.position.set(Math.cos(a)*(.085+(i%3)*.014),liquidY+.004*Math.sin(q*Math.PI),Math.sin(a)*(.085+(i%3)*.014));o.scale.setScalar(.003+.009*Math.sin(q*Math.PI));
  }
  const hit=world.endingState.potEntry;
  for(let i=0;i<drops.length;i++){
   const d=drops[i],q=potAge-i%3*.018,a=i*2.399,speed=.16+(i%5)*.038,up=.60+(i%4)*.105;
   d.visible=!!hit&&q>=0&&q<.46;
   if(d.visible){d.position.set(hit.x+Math.cos(a)*(.014+q*speed),HOT_POT.liquid+.008+up*q-1.95*q*q,hit.z+Math.sin(a)*(.014+q*speed));const scale=.62+(i%4)*.19;d.scale.set(.008*scale,.011*scale,.008*scale);}
  }
  for(let i=0;i<ripples.length;i++){
   const r=ripples[i],q=potAge-i*.10;
   r.visible=!!hit&&q>=0&&q<.62;
   if(r.visible){const radius=.016+q*.18;r.position.set((hit.x-stoveX)*(1-q/.62),liquidY+.002+i*.0005,(hit.z-stoveZ)*(1-q/.62));r.scale.setScalar(radius);r.material.opacity=.52*(1-q/.62);}
  }
  for(let i=0;i<steam.length;i++){
   const o=steam[i],q=(world.time*.65+i/steam.length)%1;
   o.visible=after<0;o.position.set(stoveX+Math.sin(i+q*3)*.045+(potAge>=0?.065:0),1.09+q*.70,stoveZ+Math.cos(i)*.035-(potAge>=0?.085:0));const size=potAge>=0?.045+q*.08:.075+q*.15;o.scale.set(size*1.25,size*1.9,1);o.material.opacity=(1-q)*.65;
  }
  flash.visible=after>=0&&after<.45;flash.scale.setScalar(.13+Math.max(0,after)*.5);flash.material.opacity=Math.max(0,.75-after*1.6);
 }
 return {ceiling,walls,partition,cutaway,kitchenAction};
}
