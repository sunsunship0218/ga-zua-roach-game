// Audio is a subscriber to the gameplay event; hearing never depends on playback.
export function createScreamAudio(button){
 let ctx=null,buffer=null,loading=null,muted=false,active=new Set();
 async function unlock(){
  try{
   if(!ctx){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;ctx=new AudioCtx();}
   if(ctx.state!=='running')await ctx.resume();
   if(!buffer&&!loading){loading=fetch('./assets/scream.mp3').then(r=>{if(!r.ok)throw Error('sound');return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).then(b=>buffer=b).catch(()=>null);}
   await loading;
  }catch{}
 }
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);
 button.addEventListener('click',()=>{muted=!muted;button.textContent=muted?'開啟音效':'關閉音效';button.setAttribute('aria-pressed',String(muted));if(muted){for(const s of active){try{s.stop()}catch{}}active.clear();}});
 return {play(event,player,yaw){
  if(muted||!ctx||ctx.state!=='running'||!buffer)return;
  try{const src=ctx.createBufferSource();src.buffer=buffer;src.playbackRate.value=event.source==='A'?1.17:.90;
   const gain=ctx.createGain();const distance=Math.hypot(event.x-player.x,event.z-player.z);gain.gain.value=.30/(1+distance*.7);
   src.connect(gain);if(ctx.createStereoPanner){const pan=ctx.createStereoPanner();pan.pan.value=Math.max(-1,Math.min(1,((event.x-player.x)*Math.cos(yaw)-(event.z-player.z)*Math.sin(yaw))/2));gain.connect(pan);pan.connect(ctx.destination);}else gain.connect(ctx.destination);
   active.add(src);src.onended=()=>active.delete(src);src.start();console.info('ScreamAudio started: NPC '+event.source+' event '+event.id);
  }catch{}
 }};
}
