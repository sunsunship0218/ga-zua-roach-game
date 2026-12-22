import {NPC_VOICE_CLIPS} from './npc-voices.js';
// Audio is a subscriber to gameplay events; hearing never depends on playback.
export function createScreamAudio(button){
 let ctx=null,muted=false,epoch=0;
 const buffers=new Map(),decoding=new Map(),active=new Map();
 const paths={scream:'./assets/scream.mp3',...Object.fromEntries(Object.keys(NPC_VOICE_CLIPS).map(k=>[k,'./assets/voices/'+k+'.mp3']))};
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
 function stopSource(source){const old=active.get(source);if(old){try{old.stop()}catch{}active.delete(source);}}
 function stop(){epoch++;for(const source of [...active.keys()])stopSource(source);}
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);
 button.addEventListener('click',()=>{muted=!muted;button.textContent=muted?'開啟音效':'關閉音效';button.setAttribute('aria-pressed',String(muted));if(muted)stop();});
 function start(event,player,yaw,buffer){
  if(!buffer||muted||!ctx||ctx.state!=='running')return;
  const scream=event.type==='ScreamEvent';
  // Each character has its own voice channel. A new panic scream interrupts their chatter.
  if(active.has(event.source)){if(!scream)return;stopSource(event.source);}
  try{
   const src=ctx.createBufferSource();src.buffer=buffer;
   src.playbackRate.value=scream?(event.source==='A'?1.17:.90):(event.level==='high'?1.10:1.01)+(Math.random()-.5)*.08;
   const gain=ctx.createGain(),distance=Math.hypot(event.x-player.x,event.z-player.z);
   gain.gain.value=(scream?.38:.52)/(1+distance*.60);
   src.connect(gain);
   if(ctx.createStereoPanner){const pan=ctx.createStereoPanner();pan.pan.value=Math.max(-1,Math.min(1,((event.x-player.x)*Math.cos(yaw)-(event.z-player.z)*Math.sin(yaw))/2));gain.connect(pan);pan.connect(ctx.destination);}else gain.connect(ctx.destination);
   active.set(event.source,src);src.onended=()=>{if(active.get(event.source)===src)active.delete(event.source);};src.start();
   console.info((scream?'ScreamAudio':'NPCVoiceAudio')+' started: NPC '+event.source+' '+(event.clip||'scream')+' event '+event.id);
  }catch{}
 }
 return {stop,play(event,player,yaw){
  if(muted||!ctx||ctx.state!=='running')return;
  const key=event.type==='ScreamEvent'?'scream':event.clip;
  if(buffers.has(key)){start(event,player,yaw,buffers.get(key));return;}
  // Initial download/decode may finish just after the first encounter.
  const current=epoch,at=performance.now();decode(key).then(b=>{if(epoch===current&&performance.now()-at<650)start(event,player,yaw,b);});
 }};
}
