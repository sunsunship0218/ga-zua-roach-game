import {WING_PATHS,createWingMixer} from './wing-audio.js';
import {NPC_VOICE_CLIPS} from './npc-voices.js';
import {STEP_CLIPS} from './footsteps.js';
// Audio is a subscriber to gameplay events; hearing never depends on playback.
export function createScreamAudio(button){
 let ctx=null,muted=false,epoch=0;
 const buffers=new Map(),decoding=new Map(),active=new Map(),activeSteps=new Set(),lastStep=new Map();
 const wingMixer=createWingMixer();
 const paths={...WING_PATHS,scream:'./assets/scream.mp3',...Object.fromEntries(Object.keys(NPC_VOICE_CLIPS).map(k=>[k,'./assets/voices-real/'+k+'.mp3'])),...Object.fromEntries([...STEP_CLIPS.run,...STEP_CLIPS.walk].map(k=>[k,'./assets/steps/'+k+'.mp3']))};
 // Fetch small local files early. AudioContext still unlocks only on an actual gesture.
 const bytes=new Map(Object.entries(paths).map(([key,path])=>[key,fetch(path).then(r=>{if(!r.ok)throw Error('sound');return r.arrayBuffer();}).catch(()=>null)]));
 function decode(key){
  if(buffers.has(key))return Promise.resolve(buffers.get(key));
  if(!ctx||!bytes.has(key))return Promise.resolve(null);
  if(!decoding.has(key))decoding.set(key,bytes.get(key).then(b=>b?ctx.decodeAudioData(b.slice(0)):null).then(b=>{if(b)buffers.set(key,b);return b;}).catch(()=>null));
  return decoding.get(key);
 }
 async function unlock(){
  try{
   if(!ctx){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;ctx=new AudioCtx();}
   if(ctx.state!=='running')await ctx.resume();
   await Promise.all(Object.keys(paths).map(decode));
  }catch{}
 }
 function stopSource(source,fade=false){const old=active.get(source);if(old){try{
  if(fade){const t=ctx.currentTime;old.gain.gain.cancelScheduledValues(t);old.gain.gain.setValueAtTime(old.gain.gain.value,t);old.gain.gain.linearRampToValueAtTime(0,t+.06);old.src.stop(t+.065);}else old.src.stop();
 }catch{}active.delete(source);}}
 function stop(){if(ctx)wingMixer.stop(ctx,true);epoch++;for(const source of [...active.keys()])stopSource(source);for(const s of activeSteps){try{s.stop()}catch{}}activeSteps.clear();lastStep.clear();}
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);
 button.addEventListener('click',()=>{muted=!muted;button.textContent=muted?'開啟音效':'關閉音效';button.setAttribute('aria-pressed',String(muted));if(muted)stop();});
 function start(event,player,yaw,buffer){
  if(!buffer||muted||!ctx||ctx.state!=='running')return;
  const scream=event.type==='ScreamEvent';
  // Each character has its own voice channel. A new panic scream interrupts their chatter.
  const priority=scream?4:['face','attack'].includes(event.level)?3:event.level==='high'?2:1;
  const old=active.get(event.source);
  if(old){if(!scream&&priority<=old.priority)return;stopSource(event.source,true);}
  try{
   const src=ctx.createBufferSource();src.buffer=buffer;
   src.playbackRate.value=1+(Math.random()-.5)*.045;
   const gain=ctx.createGain(),distance=Math.hypot(event.x-player.x,event.z-player.z);
   gain.gain.value=(scream?.54:.64)/(1+distance*.60);
   src.connect(gain);
   if(ctx.createStereoPanner){const pan=ctx.createStereoPanner();pan.pan.value=Math.max(-1,Math.min(1,((event.x-player.x)*Math.cos(yaw)-(event.z-player.z)*Math.sin(yaw))/2));gain.connect(pan);pan.connect(ctx.destination);}else gain.connect(ctx.destination);
   active.set(event.source,{src,gain,priority,level:event.level,clip:event.clip});src.onended=()=>{if(active.get(event.source)?.src===src)active.delete(event.source);};src.start();
   console.info((scream?'ScreamAudio':'NPCVoiceAudio')+' started: NPC '+event.source+' '+(event.clip||'scream')+' event '+event.id);
  }catch{}
 }
 function footstep(n,player,yaw,running){
  if(muted||!ctx||ctx.state!=='running')return;
  const available=STEP_CLIPS[running?'run':'walk'].filter(key=>key!==lastStep.get(n.profile.id));
  const key=available[Math.floor(Math.random()*available.length)],buffer=buffers.get(key);if(!buffer)return;
  lastStep.set(n.profile.id,key);
  try{const src=ctx.createBufferSource();src.buffer=buffer;src.playbackRate.value=.94+Math.random()*.12;
   const gain=ctx.createGain(),dist=Math.hypot(n.x-player.x,n.z-player.z,player.y||0);gain.gain.value=(running?.44:.21)/(1+dist*.8);src.connect(gain);
   if(ctx.createStereoPanner){const pan=ctx.createStereoPanner();pan.pan.value=Math.max(-1,Math.min(1,((n.x-player.x)*Math.cos(yaw)-(n.z-player.z)*Math.sin(yaw))/2));gain.connect(pan);pan.connect(ctx.destination);}else gain.connect(ctx.destination);
   activeSteps.add(src);src.onended=()=>activeSteps.delete(src);src.start();console.info('FootstepAudio started: NPC '+n.profile.id+' '+key);
  }catch{}
 }
 return {stop,footstep,wing(state){wingMixer.update(ctx,buffers,!muted&&ctx?.state==='running',state);},syncActions(npcs){
  for(const n of npcs){const old=active.get(n.profile.id);if(!old)continue;
   const longPanic=['a_pant','b_pant'].includes(old.clip);
   if(n.state==='Daily Routine'||(longPanic&&n.action==='panicWait'&&old.level!=='pant')||(old.level==='pant'&&n.action==='flee'))stopSource(n.profile.id,true);
  }
 },play(event,player,yaw){
  if(muted||!ctx||ctx.state!=='running')return;
  const key=event.type==='ScreamEvent'?(event.clip||(event.source==='A'?'a_entry':'b_entry')):event.clip;
  if(buffers.has(key)){start(event,player,yaw,buffers.get(key));return;}
  // Initial download/decode may finish just after the first encounter.
  const current=epoch,at=performance.now();decode(key).then(b=>{if(epoch===current&&performance.now()-at<650)start(event,player,yaw,b);});
 }};
}
