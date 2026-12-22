import {nextNpcVoice} from './npc-voices.js';
// Shared Behavior Tree + per-NPC Blackboard. Units: meters, seconds, fear 0..100.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const copy=p=>({x:p.x,z:p.z});
const turn=(n,a,dt)=>{n.yaw+=Math.atan2(Math.sin(a-n.yaw),Math.cos(a-n.yaw))*Math.min(1,dt*10);};
export const NEST={x:0,z:1.85,r:.25};
export const NPC_PROFILES=[
 {id:'A',name:'膽小',start:{x:-.15,z:-.72},threshold:57,hearing:3.4,vision:1.38,courage:.25,run:1.46,patrol:[{x:-.55,z:-.9},{x:.1,z:-1.5},{x:-.15,z:-.72}]},
 {id:'B',name:'勇敢',start:{x:1.00,z:-.80},threshold:86,hearing:3.6,vision:1.48,courage:.8,run:1.68,patrol:[{x:1.05,z:-.8},{x:.8,z:-1.55},{x:1.15,z:-.3}]}
];
export function createRound(){return {status:'playing',time:0,goalLatched:false,npcs:NPC_PROFILES.map(profile=>({
 profile,x:profile.start.x,z:profile.start.z,yaw:0,state:'Daily Routine',action:'wait',speed:0,previousSpeed:0,
 bb:{fear:0,seen:false,lastSeen:null,lastSeenAt:-100,heard:null,heardUntil:0,lastFlight:-1,panicUntil:0,attackAt:0,attackReady:0,patrolIndex:0,waitUntil:3.5,searchArrivedAt:0,nextVoiceAt:0,recentVoices:[],voiceGroup:null,lastVoiceAt:-100,voiceProtectUntil:0},animTime:0
 })),events:[],history:[],seq:0};}
export function isNest(p){return dist(p,NEST)<NEST.r&&p.y<.07;}
export function isHidden(p){return !p.flying&&(isNest(p)||(p.y<.12&&p.x>-2.69&&p.x<-1.51&&p.z>-1.79&&p.z<-1.11));}
function segmentBlocked(a,b){ // box obscures a floor-level roach.
 const box={minX:1.56,maxX:2.24,minZ:-1.75,maxZ:-1.15};
 if(b.y>.43)return false;
 for(let t=.1;t<1;t+=.1){const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(x>box.minX&&x<box.maxX&&z>box.minZ&&z<box.maxZ)return true;}
 return false;
}
function canSee(n,p){if(isHidden(p))return false;const d=dist(n,p);if(d<.22)return true;if(d>n.profile.vision+(p.flying?.20:0))return false;const facing=Math.cos(angle(n,p)-n.yaw);return facing>-.15&&!segmentBlocked(n,p);}
function free(world,n,x,z){return Math.abs(x)<2.68&&Math.abs(z)<2.68&&!(x>-2.84&&x<-1.36&&z>-2.03&&z<-.90)&&!(x>1.36&&x<2.44&&z>-1.98&&z<-.93)&&dist({x,z},NEST)>.34&&world.npcs.every(o=>o===n||dist(o,{x,z})>.32);}
function navigate(world,n,target,speed,dt,away=false){
 const base=angle(n,target)+(away?Math.PI:0);
 // Accelerate and brake within the same BT action, so locomotion isn't a
 // constant speed as soon as an NPC decides to flee or investigate.
 const desired=away?speed:Math.min(speed,Math.sqrt(2*3.8*Math.max(0,dist(n,target)-.10)));
 const previous=n.previousSpeed||0,actual=previous+clamp(desired-previous,-4.8*dt,3.3*dt);
 const step=away?actual*dt:Math.min(actual*dt,dist(n,target));let choice=0,best=-1e9,found=false;
 for(const offset of [0,.35,-.35,.75,-.75,1.25,-1.25,1.75,-1.75,2.5,-2.5,Math.PI]){
  const a=base+offset,dx=Math.sin(a),dz=Math.cos(a),x=n.x+step*dx,z=n.z+step*dz;if(!free(world,n,x,z))continue;
  const horizon=free(world,n,n.x+dx*.34,n.z+dz*.34);const score=Math.cos(offset)*2+Math.cos(a-n.yaw)*.8+(horizon?1:-2);
  if(score>best){best=score;choice=a;found=true;}
 }
 if(found){n.x+=Math.sin(choice)*step;n.z+=Math.cos(choice)*step;turn(n,choice,dt);n.speed=dt>0?step/dt:0;}else turn(n,base,dt);
}
function emit(world,type,payload){const e={type,id:++world.seq,time:world.time,...payload};world.events.push(e);world.history.unshift(e);world.history=world.history.slice(0,10);return e;}
function change(n,state,action){n.state=state;n.action=action;}
function panic(world,n,p,dt){const bb=n.bb;
 if(n.state!=='Panic'){bb.panicUntil=world.time+7.5;bb.attackAt=0;const flyingPanic=n.profile.id==='B'&&p.flying;const clip=n.profile.id==='A'?'a_entry':flyingPanic?'b_entry_zh':'b_entry';bb.nextVoiceAt=world.time+(flyingPanic?3.0:n.profile.id==='A'?1.45:1.75);bb.voiceProtectUntil=bb.nextVoiceAt;bb.lastVoiceAt=world.time;bb.recentVoices=[flyingPanic?'b_run':clip,...bb.recentVoices].slice(0,2);emit(world,'ScreamEvent',{source:n.profile.id,x:n.x,z:n.z,radius:3.5,intensity:1,clip});}
 change(n,'Panic','flee');const target=bb.lastSeen||bb.heard||p;
 if(dist(n,p)>1.8&&!bb.seen){n.action='panicWait';turn(n,angle(n,p),dt*.5);}else navigate(world,n,target,n.profile.run,dt,true);
}
function react(world,n,p,dt){const bb=n.bb,d=dist(n,p);
 if(n.profile.courage<.5){change(n,'React to Cockroach','alert');turn(n,angle(n,p),dt);if(d<.6)navigate(world,n,p,.65,dt,true);return;}
 if(bb.attackAt){change(n,'React to Cockroach','attack');turn(n,angle(n,p),dt);if(world.time>=bb.attackAt){bb.attackAt=0;bb.attackReady=world.time+1.1;if(canSee(n,p)&&dist(n,p)<(p.perchedOn===n.profile.id?.32:.26)&&(!p.flying||p.y<.42||p.perchedOn===n.profile.id)){world.status='lost';emit(world,'HitEvent',{source:n.profile.id});}}return;}
 if(d<.28&&world.time>=bb.attackReady){bb.attackAt=world.time+.46;change(n,'React to Cockroach','attack');emit(world,'AttackEvent',{source:n.profile.id});return;}
 change(n,'React to Cockroach','chase');navigate(world,n,p,p.flying?.88:1.02,dt);
}
function investigate(world,n,p,dt){const bb=n.bb;change(n,'Investigate','investigate');if(dist(n,bb.heard)>.22)navigate(world,n,bb.heard,.68,dt);else {n.action='lookAround';n.yaw+=dt*1.3;}}
function search(world,n,p,dt){const bb=n.bb;change(n,'Search','search');if(dist(n,bb.lastSeen)>.25)navigate(world,n,bb.lastSeen,.6,dt);else {n.action='lookAround';n.yaw+=dt*1.5;}}
function daily(world,n,p,dt){const bb=n.bb;change(n,'Daily Routine','wait');if(world.time<bb.waitUntil){n.action=n.profile.id==='B'&&dist(n,{x:.8,z:-1.55})<.22?'sit':'wait';return;}const point=n.profile.patrol[bb.patrolIndex];if(dist(n,point)<.16){bb.patrolIndex=(bb.patrolIndex+1)%n.profile.patrol.length;bb.waitUntil=world.time+2.2;n.action='wait';return;}n.action='walk';navigate(world,n,point,.38,dt);}
// Root → Priority Selector: conditions are evaluated in priority order, same for both characters.
export const PRIORITY_SELECTOR=[
 {name:'Panic',condition:(w,n)=>w.time<n.bb.panicUntil||n.bb.fear>=n.profile.threshold,tick:panic},
 {name:'React to Cockroach',condition:(w,n)=>n.bb.seen||!!n.bb.attackAt,tick:react},
 {name:'Investigate',condition:(w,n)=>!!n.bb.heard&&w.time<n.bb.heardUntil,tick:investigate},
 {name:'Search',condition:(w,n)=>!!n.bb.lastSeen&&w.time-n.bb.lastSeenAt<4.5,tick:search},
 {name:'Daily Routine',condition:()=>true,tick:daily}
];
export function updateRound(world,p,dt){
 if(world.status!=='playing')return;world.time+=dt;world.events=[];
 for(const n of world.npcs){
  const bb=n.bb,d=dist(n,p);n.previousSpeed=n.speed;n.speed=0;bb.seen=canSee(n,p);
  if(bb.seen){bb.lastSeen=copy(p);bb.lastSeenAt=world.time;
   const proximity=clamp(1.3-d,.15,1.1),rate=p.flying?(n.profile.courage<.5?60:38)*proximity:(n.profile.courage<.5?20:7)*proximity;
   bb.fear+=rate*dt;
   if(p.flying&&p.flightAge<.65&&bb.lastFlight!==p.flightID&&d<1.42){bb.lastFlight=p.flightID;bb.fear+=n.profile.courage<.5?68:55;}
   if(p.perchedOn===n.profile.id)bb.fear+=95*dt;
  }else bb.fear-=dt*(n.state==='Panic'?5:12);
  bb.fear=clamp(bb.fear,0,100);
 }
 for(const n of world.npcs){const selected=PRIORITY_SELECTOR.find(node=>node.condition(world,n,p));selected.tick(world,n,p,dt);}
 // A sustained reaction may emit additional voice lines. These do not feed fear back into the BT.
 for(const n of world.npcs){const voice=nextNpcVoice(n,p,world.time);if(voice)emit(world,'VoiceEvent',{source:n.profile.id,x:n.x,z:n.z,...voice});}
 // Deliver each scream event independently of sound playback. One event per panic entry.
 for(const e of [...world.events])if(e.type==='ScreamEvent'){
  for(const n of world.npcs)if(n.profile.id!==e.source&&dist(n,e)<=Math.min(n.profile.hearing,e.radius)){
   const bb=n.bb;bb.heard={x:e.x,z:e.z};bb.heardUntil=world.time+4.2;
   bb.fear=clamp(bb.fear+(n.profile.courage<.5?46:38),0,100);
   emit(world,'HeardScreamEvent',{source:e.source,target:n.profile.id,x:e.x,z:e.z,parent:e.id});
  }
 }
 if(!world.goalLatched&&world.npcs.every(n=>n.state==='Panic')){world.goalLatched=true;emit(world,'BothPanicEvent',{});}
 if(world.status==='playing'&&world.goalLatched&&isNest(p)&&!p.flying){world.status='won';emit(world,'WinEvent',{});}
}
