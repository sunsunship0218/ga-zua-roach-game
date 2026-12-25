// Facial animation is a presentation controller; no changes to BT or fear.
const clamp=x=>Math.max(0,Math.min(1,x));
const pair=(r,l,v)=>({[r]:v,[l]:v});
const EYE_WIDE=v=>pair('ReyeOpen_h','LeyeOpen_h',v),BROW_UP=v=>({...pair('RbrowUp_h','LbrowUp_h',v),...pair('RRbrowUp_h','LLbrowUp_h',v*.65)});
const BROW_DOWN=v=>({...pair('RbrowDown_h','LbrowDown_h',v),...pair('RRbrowDown_h','LLbrowDown_h',v*.55)});
const SQUINT=v=>pair('Rsquint_h','Lsquint_h',v),DISGUST=v=>pair('Rdisgust_h','Ldisgust_h',v),SAD=v=>pair('RmouthSad_h','LmouthSad_h',v);
const RECIPES={
 neutral:{},concern:{...EYE_WIDE(.24),...BROW_UP(.28),MouthOpen_h:.12},
 startled:{...EYE_WIDE(.86),...BROW_UP(.82),Shout_h:.56,MouthOpen_h:.35},
 panic:{...EYE_WIDE(.65),...BROW_UP(.57),...SAD(.34),Shout_h:.65,MouthOpen_h:.24},
 angry:{...SQUINT(.38),...BROW_DOWN(.8),...DISGUST(.38),JawCompress_h:.55},
 disgust:{...SQUINT(.36),...BROW_DOWN(.34),...DISGUST(.64),...SAD(.28)},
 relieved:{...pair('RsmileClose_h','LsmileClose_h',.26)}
};
export function facialIntent({state='',action='',fear=0,startle=false,voiceAge=Infinity}={}){
 let kind='neutral';if(startle||action==='startle'||action==='stumble')kind='startled';
 else if(state==='Panic'||action==='flee'||action==='panicWait')kind='panic';
 else if(action==='attack'||action==='pickupSlipper'||action==='drawSlipper'||state==='Kitchen Defense')kind='angry';
 else if(action==='alert'||action==='cookAlert'||state==='Investigate'||state==='Search')kind='concern';
 else if(state==='React to Cockroach')kind=fear>25?'disgust':'concern';
 const intensity=kind==='neutral'?0:kind==='startled'||kind==='angry'?1:Math.max(.42,Math.min(1,fear/75+.25));
 const target=Object.fromEntries(Object.entries(RECIPES[kind]).map(([k,v])=>[k,v*intensity]));
 // Existing voice event supplies mouth activity, not a generated speech track.
 if(voiceAge>=0&&voiceAge<.88){
  const amplitude=(1-Math.min(1,voiceAge/.88))*(.45+.55*Math.sin(voiceAge*26)**2);
  target.MouthOpen_h=Math.max(target.MouthOpen_h||0,amplitude*.68);
 }
 return {kind,target};
}
export function createNpcFace(root,seed=0){
 const entries=[];root.traverse(o=>{if(!o.morphTargetDictionary||!o.morphTargetInfluences)return;for(const [name,index] of Object.entries(o.morphTargetDictionary)){const k=name.split('.').at(-1);entries.push({o,index,key:k.startsWith('t_')?k.slice(2):k});}});
 let t=seed*.83,blinkAt=2.25+seed*.37,blinkEnd=-1,sequence=0,kind='neutral';
 function tick(dt,context){
  const step=Math.max(0,Math.min(.1,dt));t+=step;if(t>=blinkAt){blinkEnd=t+.15;blinkAt=t+2.8+Math.sin(++sequence*2.13+seed)*.7;}
  const info=facialIntent(context);kind=info.kind;const blink=t<blinkEnd?Math.sin(Math.PI*Math.max(0,1-(blinkEnd-t)/.15)):0;
  for(const e of entries){let value=info.target[e.key]||0;if(e.key==='ReyeClose_h'||e.key==='LeyeClose_h')value=Math.max(value,blink*(kind==='startled'?.25:1));
   if(e.key==='ReyeOpen_h'||e.key==='LeyeOpen_h')value*=1-blink;
   const current=e.o.morphTargetInfluences[e.index]||0,rate=kind==='startled'?26:13;e.o.morphTargetInfluences[e.index]=clamp(current+(value-current)*(1-Math.exp(-step*rate)));}
  return kind;
 }
 return {tick,get count(){return entries.length;},get expression(){return kind;}};
}
