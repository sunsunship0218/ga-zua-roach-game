// Visual-only first-person wing controller. Flight motor and world rig are independent.
const TAU=2*Math.PI;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const smoothstep=t=>t*t*(3-2*t);
const approach=(v,target,maxDelta)=>v<target?Math.min(target,v+maxDelta):Math.max(target,v-maxDelta);
export function createWingMotion(){return {phase:0,power:0,extension:0,mode:'folded',roll:-1.12,visible:false,opacity:0};}
export function advanceWingMotion(state,input,extension,dt){
 const step=clamp(Number.isFinite(dt)?dt:0,0,.1);
 const previous=state.extension;
 state.extension=clamp(extension||0,0,1);
 const target=input.flying&&input.flapping&&!input.gliding?1:0;
 state.power=approach(state.power,target,step*8);
 // Preserve phase through a boost/glide transition; never swap clock-based waves.
 state.phase=(state.phase+TAU*(1.15+6.85*state.power)*step)%TAU;
 const open=smoothstep(state.extension),amplitude=.009+.043*state.power;
 state.roll=-1.12*(1-open)+(.045+amplitude*Math.sin(state.phase))*open;
 state.opacity=smoothstep(clamp(state.extension/.33,0,1));
 state.visible=state.extension>0;
 state.mode=!state.visible?'folded':state.extension<previous?'folding':
  state.extension<1?'opening':target?'flapping':'gliding';
 return state;
}
