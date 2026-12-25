// Authored local-space pose keys for small ambient tasks. These are animation
// intent only, never movement, collision, fear or gameplay decisions.
// Each key: left elbow, left wrist, right elbow, right wrist, head offset.
// Elbows are relative to shoulder; wrists relative to elbow (macro rig units).
const still=[-.08,-.60,.04,-.03,-.47,.02,.08,-.60,.04,.03,-.47,.02,0,0,0];
const keys={
 argue:{duration:2.2,frames:[still,
  [-.14,-.43,.19,.06,.13,.39,.20,-.30,.24,-.06,.28,.34,.04,-.025,.05],
  [-.21,-.37,.23,.10,.14,.34,.14,-.48,.18,-.03,-.07,.44,-.04,.025,.02],still]},
 defend:{duration:2.2,frames:[still,
  [-.21,-.36,.22,.10,.19,.35,.20,-.37,.21,-.12,.19,.35,0,.035,-.01],still]},
 investigateListen:{duration:2.4,frames:[still,
  [-.09,-.52,.08,-.04,-.46,.12,.22,-.21,.13,-.14,.43,.19,.045,.045,.015],
  [-.10,-.48,.10,-.04,-.40,.14,.24,-.24,.17,-.13,.40,.19,.065,.025,.035],still]},
 investigateWalk:{duration:2.8,frames:[still,[...still.slice(0,-3),-.06,.025,.035],[...still.slice(0,-3),.09,.02,.025],still]},
 searchScan:{duration:2.6,frames:[
  [-.10,-.44,.26,-.05,-.31,.28,.12,-.46,.24,.01,-.31,.28,0,-.055,.11],
  [-.15,-.40,.29,-.05,-.30,.30,.18,-.43,.23,-.02,-.33,.27,-.10,-.07,.10],
  [-.10,-.44,.26,-.05,-.31,.28,.12,-.46,.24,.01,-.31,.28,.10,-.07,.10]]},
 assistApproach:{duration:2.0,frames:[still,
  [-.09,-.55,.08,-.03,-.45,.09,.13,-.33,.37,.03,.04,.44,0,.02,.025],still]},
 assistSignal:{duration:2.0,frames:[still,
  [-.14,-.48,.14,-.03,.13,.38,.17,-.26,.37,.01,.19,.43,0,.035,.035],
  [-.13,-.43,.19,-.06,.19,.37,.16,-.31,.37,-.03,.12,.43,.025,.025,.05],still]},
 holdSlipper:{duration:2.0,frames:[
  [-.08,-.60,.04,-.03,-.47,.02,.12,-.50,.22,.03,.10,.43,0,0,0],
  [-.08,-.60,.04,-.03,-.47,.02,.12,-.50,.22,.03,.10,.43,0,0,0]]},
 talk:{duration:2.2,frames:[
  still,[-.16,-.43,.19,.07,.08,.38,.13,-.48,.17,-.05,-.10,.38,.035,.025,.02],
  [-.13,-.48,.24,-.02,-.10,.39,.17,-.34,.28,-.08,.16,.29,-.03,.015,.025],still]},
 listen:{duration:2.2,frames:[still,[...still.slice(0,-3),.015,-.025,.045],still]},
 inspect:{duration:3.2,frames:[
  still,[-.10,-.49,.25,-.03,-.30,.25,.14,-.44,.19,-.02,-.05,.48,0,-.025,.08],
  [-.10,-.49,.25,-.03,-.30,.25,.11,-.40,.32,-.03,.02,.42,.015,-.04,.11],still]},
 tidy:{duration:2.8,frames:[
  still,[-.11,-.46,.25,.05,-.04,.44,.13,-.45,.28,-.03,-.04,.47,0,-.03,.06],
  [-.14,-.44,.29,.15,-.02,.42,.10,-.44,.30,-.15,-.02,.43,0,-.03,.08],still]},
 look:{duration:3.8,frames:[still,[...still.slice(0,-3),-.09,.015,.025],
  [...still.slice(0,-3),.09,.015,.025],still]},
 relax:{duration:4.0,frames:[still,[-.12,-.55,.08,-.05,-.45,.08,.12,-.55,.08,.05,-.45,.08,.025,-.02,.04],still]},
 stir:{duration:1.5,frames:[
  [-.12,-.52,.27,-.07,.02,.43,.12,-.52,.27,.07,.02,.35,0,-.03,.07],
  [-.12,-.52,.27,-.07,.02,.43,.12,-.52,.27,.17,-.07,.42,0,-.025,.06],
  [-.12,-.52,.27,-.07,.02,.43,.12,-.52,.27,.07,.02,.50,0,-.03,.07],
  [-.12,-.52,.27,-.07,.02,.43,.12,-.52,.27,-.03,.06,.42,0,-.025,.06],
  [-.12,-.52,.27,-.07,.02,.43,.12,-.52,.27,.07,.02,.35,0,-.03,.07]]},
 prep:{duration:1.2,frames:[
  [-.09,-.50,.29,-.03,.01,.40,.11,-.43,.34,.04,.14,.36,0,-.03,.07],
  [-.09,-.50,.29,-.03,.01,.40,.11,-.53,.27,.04,-.03,.43,0,-.035,.07],
  [-.09,-.50,.29,-.03,.01,.40,.11,-.43,.34,.04,.14,.36,0,-.03,.07]]},
 check:{duration:3,frames:[
  [-.12,-.52,.27,-.07,.02,.43,.12,-.52,.27,.07,.02,.43,0,-.025,.05],
  [-.12,-.52,.27,-.07,.02,.43,.15,-.32,.26,-.04,.32,.25,.035,.02,.04],
  [-.12,-.52,.27,-.07,.02,.43,.12,-.52,.27,.07,.02,.43,0,-.025,.05]]}
};
// Presentation intent is explicit and independent from the shared BT action.
// Movement keeps the authored gait; upper-body variants use a lighter overlay.
export function selectNpcPerformance(n,moving,holding){
 if((n.action==='pickupSlipper'||n.action==='drawSlipper')||n.action==='attack'||n.action==='stumble')return {name:'idle',strength:0};
 if(holding&&n.state==='React to Cockroach')return {name:'holdSlipper',strength:1};
 if(n.state==='Investigate')return {name:moving?'investigateWalk':'investigateListen',strength:moving?.45:1};
 if(n.state==='Search')return {name:moving?'idle':'searchScan',strength:moving?0:1};
 if(n.state==='Assist')return {name:moving?'assistApproach':'assistSignal',strength:moving?.65:1};
 if(n.state==='Daily Routine'&&!moving&&n.action!=='cookAlert')
  return {name:n.action==='cook'?(n.routine?.performance==='idle'?'stir':n.routine?.performance):n.routine?.performance,strength:1};
 return {name:'idle',strength:0};
}
export const PERFORMANCE_NAMES=Object.freeze(Object.keys(keys));
const smooth=t=>t*t*(3-2*t);
export function samplePerformance(name,time){
 const clip=keys[name];if(!clip)return null;
 const phase=((time%clip.duration)+clip.duration)%clip.duration;
 const sample=phase/clip.duration*(clip.frames.length-1),i=Math.floor(sample),j=Math.min(i+1,clip.frames.length-1),t=smooth(sample-i);
 return clip.frames[i].map((v,k)=>v+(clip.frames[j][k]-v)*t);
}
export function createNpcPerformance(){
 let last=null,time=0,weight=0;
 const pose=still.slice();
 function tick(name,dt,strength=1){
  if(name!==last){time=0;last=name;}
  time+=Math.max(0,dt);const target=samplePerformance(name,time),blend=1-Math.exp(-Math.max(0,dt)*10);
  weight+=((target?Math.max(0,Math.min(1,strength)):0)-weight)*blend;
  if(target)for(let i=0;i<pose.length;i++)pose[i]+=(target[i]-pose[i])*blend;
  if(weight<.0001)weight=0;
  return {pose,weight};
 }
 return {tick};
}
