import {crawlSurface,crawlSoundProfile} from './insect-motion.js';
import {createSpatialMixer} from './spatial-audio.js';
import {WING_PATHS,createWingMixer} from './wing-audio.js';
import {NPC_VOICE_CLIPS} from './npc-voices.js';
import {STEP_CLIPS,stepSound,selectStep} from './footsteps.js';
import {RHYTHM_CHART} from './rhythm-chart.js';
// Audio is a subscriber to gameplay events; hearing never depends on playback.
export function createScreamAudio(button){
 let ctx=null,spatial=null,muted=false,epoch=0;
 const voices=new Map();
 const buffers=new Map(),decoding=new Map(),active=new Map(),activeSteps=new Set(),lastStep=new Map();
 const wingMixer=createWingMixer();
 const selfSteps=new Set(),cueSources=new Set(),crawlBuffers=[];
 const paths={...WING_PATHS,...(RHYTHM_CHART.musicAvailable?{rhythmMusic:'./assets/parry-pulse.mp3'}:{}),potSplash:'./assets/pot-splash.wav',potMusic:'./assets/pot-director.wav',scream:'./assets/scream.mp3',...Object.fromEntries(Object.keys(NPC_VOICE_CLIPS).map(k=>[k,'./assets/voices-real/'+k+'.mp3'])),...Object.fromEntries([...STEP_CLIPS.run,...STEP_CLIPS.walk].map(k=>[k,'./assets/steps/'+k+'.mp3']))};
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
   if(!ctx){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;ctx=new AudioCtx();spatial=createSpatialMixer(ctx);}
   if(ctx.state!=='running')await ctx.resume();
   await Promise.all(Object.keys(paths).map(decode));
  }catch{}
 }
 function stopSource(source,fade=false){const old=active.get(source);if(old){try{
  if(fade){const t=ctx.currentTime;old.gain.gain.cancelScheduledValues(t);old.gain.gain.setValueAtTime(old.gain.gain.value,t);old.gain.gain.linearRampToValueAtTime(0,t+.06);old.src.stop(t+.065);}else old.src.stop();
 }catch{}active.delete(source);}}
 function stop(){if(ctx)wingMixer.stop(ctx,true);for(const src of selfSteps){try{src.stop();}catch{}}selfSteps.clear();for(const x of cueSources){try{x.stop();}catch{}}cueSources.clear();spatial?.mute(true);epoch++;for(const source of [...active.keys()])stopSource(source);for(const step of activeSteps){try{step.src.stop()}catch{}step.emitter.dispose();}activeSteps.clear();lastStep.clear();}
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);
 button.addEventListener('click',()=>{muted=!muted;button.textContent=muted?'開啟音效':'關閉音效';button.setAttribute('aria-pressed',String(muted));if(muted)stop();});
 function start(event,player,yaw,buffer){
  if(!buffer||muted||!ctx||!spatial||ctx.state!=='running')return;
  const scream=event.type==='ScreamEvent';
  // Each character has its own voice channel. A new panic scream interrupts their chatter.
  const priority=scream?4:['face','attack'].includes(event.level)?3:event.level==='high'?2:1;
  const old=active.get(event.source);
  if(old){if(!scream&&priority<=old.priority)return;stopSource(event.source,true);}
  try{
   const src=ctx.createBufferSource();src.buffer=buffer;
   src.playbackRate.value=1+(Math.random()-.5)*.045;
   const gain=ctx.createGain();
   gain.gain.value=scream?.80:.86;src.connect(gain);
   const emitter=spatial.source(gain,voices.get(event.source)||{x:event.x,y:1.55,z:event.z},'voice');
   active.set(event.source,{src,gain,emitter,priority,level:event.level,clip:event.clip});src.onended=()=>{emitter.dispose();if(active.get(event.source)?.src===src)active.delete(event.source);};src.start();
   console.info((scream?'ScreamAudio':'NPCVoiceAudio')+' started: NPC '+event.source+' '+(event.clip||'scream')+' event '+event.id);
  }catch{}
 }
 function footstep(n,speed,contact={x:n.x,y:.025,z:n.z}){
  if(muted||!ctx||!spatial||ctx.state!=='running')return;
  if(speed<.035)return;
  const params=stepSound(speed),recent=lastStep.get(n.profile.id)||[];
  const key=selectStep(params.bank,recent),buffer=buffers.get(key);if(!buffer)return;
  lastStep.set(n.profile.id,[key,...recent].slice(0,3));
  try{const src=ctx.createBufferSource();src.buffer=buffer;src.playbackRate.value=params.rate;
   const gain=ctx.createGain();gain.gain.value=params.gain;src.connect(gain);
   // A short impact stays at the physical foot contact, not at the moving NPC centre.
   const emitter=spatial.source(gain,contact,'step'),step={src,emitter,position:{...contact}};
   activeSteps.add(step);src.onended=()=>{emitter.dispose();activeSteps.delete(step);};src.start();console.info('FootstepAudio started: NPC '+n.profile.id+' '+key+' '+speed.toFixed(2)+' m/s');
  }catch{}
 }
 // Very quiet short friction transients generated once, then reused:
 // unlike human shoes, the player's feet sound like six tiny hard contacts.
 // Different floor materials change the filter and decay, not a recording
 // of a human foot sped up. No audio while stationary or airborne.
 function crawlStep({x,y,z,speed,side}){
  if(muted||!ctx||!spatial||ctx.state!=='running'||speed<.03||selfSteps.size>=4)return;
  try{
   if(!crawlBuffers.length){
    const length=Math.ceil(ctx.sampleRate*.043);
    for(let i=0;i<4;i++){
     const buffer=ctx.createBuffer(1,length,ctx.sampleRate),a=buffer.getChannelData(0);
     let seed=(0x7819+i*61)>>>0,prev=0;
     for(let j=0;j<length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=(seed/4294967296)*2-1;
      const t=j/ctx.sampleRate,edge=noise-prev*.72;prev=noise;
      // Three quick overlapping taps, individually attenuated.
      let envelope=0;
      for(const [k,delay] of [0,.0045,.009].entries()){
       const age=t-delay;if(age>=0)envelope+=Math.min(age/.0012,1)*Math.exp(-age/(.0048+k*.001))*(1-k*.21);
      }
      a[j]=edge*envelope*.28;
     }
     crawlBuffers.push(buffer);
    }
   }
   const surface=crawlSurface(x,y,z),profile=crawlSoundProfile(surface,speed);
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
   source.buffer=crawlBuffers[Math.floor(Math.random()*crawlBuffers.length)];
   source.playbackRate.value=profile.rate*(.91+Math.random()*.18);
   filter.type='bandpass';filter.frequency.value=profile.hz*(.91+Math.random()*.18);filter.Q.value=profile.q;gain.gain.value=profile.gain;
   source.connect(filter);filter.connect(gain);
   const pan=ctx.createStereoPanner?.();
   if(pan){pan.pan.value=side*.16;gain.connect(pan);pan.connect(spatial.master);}else gain.connect(spatial.master);
   selfSteps.add(source);source.onended=()=>{selfSteps.delete(source);try{source.disconnect();filter.disconnect();gain.disconnect();pan?.disconnect();}catch{}};
   source.start();
  }catch{}
 }
 function clatter(e){
  if(muted||!ctx||!spatial||ctx.state!=='running')return;
  try{
   const gain=ctx.createGain(),now=ctx.currentTime;
   gain.gain.setValueAtTime(.12,now);gain.gain.exponentialRampToValueAtTime(.001,now+.46);
   const emitter=spatial.source(gain,{x:e.x,y:1,z:e.z},'step');
   for(const [i,f] of [720,1230,1890].entries()){
    const o=ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(f*.68,now+.32);
    o.connect(gain);o.start(now+i*.02);o.stop(now+.47+i*.02);if(i===2)o.onended=()=>emitter.dispose();
   }
  }catch{}
 }
 // Cinematic music is non-spatial, but obeys the same mute/reset state.
 function potCue(key){
  if(muted||!ctx||ctx.state!=='running')return;
  const current=epoch;
  const play=buffer=>{
   if(!buffer||muted||!ctx||current!==epoch)return;
   const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;
   gain.gain.value=key==='potSplash'?.72:.51;src.connect(gain);gain.connect(ctx.destination);
   cueSources.add(src);src.onended=()=>{cueSources.delete(src);try{src.disconnect();gain.disconnect();}catch{}};
   src.start();console.info('PotEndingAudio:',key);
  };
  if(buffers.has(key))play(buffers.get(key));else decode(key).then(play);
 }
 // The rhythm prototype reuses recorded, non-musical foot contacts as
 // timing cues. No backing music is synthesized. All cues share the
 // AudioContext's sample timeline, with a monotonic visual-only fallback.
 function rhythmClock(){
  const audio=ctx?.state==='running'&&!muted?ctx:null;
  const now=()=>{
   if(!audio)return performance.now()/1000;
   const stamp=audio.getOutputTimestamp?.();
   return stamp&&stamp.performanceTime>0&&Number.isFinite(stamp.contextTime)
    ?stamp.contextTime+(performance.now()-stamp.performanceTime)/1000:audio.currentTime;
  };
  function cue(at,impact=false){
   if(!audio||muted||audio.state!=='running')return;
   const buffer=buffers.get(impact?'run0':'walk0');if(!buffer)return;
   try{const src=audio.createBufferSource(),gain=audio.createGain();src.buffer=buffer;gain.gain.value=impact?.48:.24;
    src.connect(gain);gain.connect(audio.destination);cueSources.add(src);
    src.onended=()=>{cueSources.delete(src);src.disconnect();gain.disconnect();};
    src.start(Math.max(audio.currentTime,at),0,Math.min(buffer.duration,impact?.19:.12));
   }catch{}
  }
  // Use only the existing downloaded instrumental. Its playback starts
  // at the same audio-clock origin as the chart. Playback rate retimes
  // existing recording only; its measured beat offsets are scaled identically.
  let track=null;
  function stopTrack(){if(track){try{track.stop(audio.currentTime+.02);}catch{}track=null;}}
  function playTrack(at,duration,rate=1){
   const buffer=audio&&buffers.get('rhythmMusic');
   if(!buffer||muted||audio.state!=='running')return false;
   try{const src=audio.createBufferSource(),gain=audio.createGain();src.buffer=buffer;
    const start=Math.max(audio.currentTime,at),length=Math.min(duration,buffer.duration),realLength=length/rate;
    src.playbackRate.value=rate;track=src;
    gain.gain.setValueAtTime(.62,start);gain.gain.setValueAtTime(.62,start+Math.max(0,realLength-.08));
    gain.gain.linearRampToValueAtTime(0,start+realLength);
    src.connect(gain);gain.connect(audio.destination);cueSources.add(src);
    src.onended=()=>{cueSources.delete(src);src.disconnect();gain.disconnect();};
    src.start(start,0,length);return true;
   }catch{return false;}
  }
  const preroll=audio?Math.max(.12,audio.currentTime-now()+.06):0;
  return {now,cue,playTrack,stopTrack,preroll,audio:!!audio};
 }
 return {stop,footstep,crawlStep,clatter,potCue,rhythmClock,
  spatialFrame(position,direction,up,sourcePositions,enabled){
   if(!spatial)return;
   spatial.pose(position,direction,up);spatial.mute(muted||!enabled);
   for(const [id,pos] of sourcePositions){voices.set(id,pos);active.get(id)?.emitter.move(pos);}
   for(const step of activeSteps)step.emitter.move(step.position);
  },
  wing(state){wingMixer.update(ctx,buffers,!muted&&ctx?.state==='running',state,spatial?.master);},syncActions(npcs){
  for(const n of npcs){const old=active.get(n.profile.id);if(!old)continue;
   const longPanic=['a_pant','b_pant'].includes(old.clip);
   if(n.evacuated||(n.state==='Daily Routine'&&n.action!=='cookAlert')||(longPanic&&n.action==='panicWait'&&old.level!=='pant')||(old.level==='pant'&&n.action==='flee'))stopSource(n.profile.id,true);
  }
 },play(event,player,yaw){
  if(muted||!ctx||!spatial||ctx.state!=='running')return;
  const key=event.type==='ScreamEvent'?(event.clip||(event.source==='A'?'a_entry':'b_entry')):event.clip;
  if(buffers.has(key)){start(event,player,yaw,buffers.get(key));return;}
  // Initial download/decode may finish just after the first encounter.
  const current=epoch,at=performance.now();decode(key).then(b=>{if(epoch===current&&performance.now()-at<650)start(event,player,yaw,b);});
 }};
}
