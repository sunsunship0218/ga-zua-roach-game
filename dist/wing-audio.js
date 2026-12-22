// First-person wing sound, independent of NPC voice channels.
// Continuous sources; change mix rather than restarting on every flap.
export const WING_PATHS={wingBuzz:'./assets/wing-buzz.wav',wingFlutter:'./assets/wing-flutter.wav'};
export function wingMix({flying,gliding,flapping,speed=0}){
 if(!flying)return {buzz:0,flutter:0,rate:1};
 // Keep the quieter late-preview timbre in every flying state. Change
 // overall level with thrust rather than shifting to the heavier mix.
 if(gliding&&!flapping)return {buzz:.0275,flutter:.0175,rate:.90};
 return {buzz:flapping?.055:.0415,flutter:flapping?.035:.0265,rate:flapping?.92:.90};
}
export function createWingMixer(){
 let sources=null;
 function stop(ctx,immediate=false){
  if(!sources)return;
  const t=ctx.currentTime;
  for(const {src,gain} of sources){
   try{if(immediate)src.stop();else{gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.027);src.stop(t+.16);}}catch{}
  }
  sources=null;
 }
 function update(ctx,buffers,enabled,state,output=ctx?.destination){
  if(!ctx)return;
  if(!enabled||!state.flying){stop(ctx,!enabled);return;}
  if(!sources){
   const available=Object.keys(WING_PATHS).map(k=>buffers.get(k));
   if(available.some(b=>!b))return;
   sources=available.map((buffer,i)=>{
    const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;src.loop=true;
    gain.gain.value=0;src.connect(gain);gain.connect(output);src.start(0,i*.28);
    return {src,gain};
   });
   console.info('WingAudio started: player flight');
  }
  const mix=wingMix(state),t=ctx.currentTime;
  sources.forEach(({src,gain},i)=>{
   gain.gain.setTargetAtTime(i?mix.flutter:mix.buzz,t,.065);
   src.playbackRate.setTargetAtTime(mix.rate,t,.09);
  });
 }
 return {update,stop};
}
