// Foot-contact markers measured from the existing Quaternius UAL animation.
// Sprint contact frames 0 and 11 of 20; walk contact frames 0 and 20 of 40.
export const STEP_CONTACTS=Object.freeze({Sprint_Loop:[0,.55],Walk_Loop:[0,.5]});
export const STEP_CLIPS=Object.freeze({run:['run0','run1','run2','run3','run4','run5','run6','run7','run8','run9'],walk:['walk0','walk1','walk2','walk3','walk4','walk5']});
export function footfallCount(before,after,duration,clip,moving){
 if(!moving||!STEP_CONTACTS[clip]||duration<=0||after<=before)return 0;
 let count=0;
 for(const phase of STEP_CONTACTS[clip]){
  const offset=phase*duration;
  count+=Math.floor((after-offset)/duration+1e-8)-Math.floor((before-offset)/duration+1e-8);
 }
 return Math.min(3,count);
}

// One continuous distance-driven gait. Phase is measured in steps rather
// than in seconds of a particular animation clip, so gait changes do not
// create extra contacts or reset the cadence.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const runWeight=speed=>smooth(.65,1.36,speed);
export const strideLength=speed=>.24+.23*runWeight(speed);
export function createGait(){return {phase:.60,speed:0,moving:false};}
export function advanceGait(gait,distance,dt){
 const speed=dt>0?distance/dt:0;
 if(dt<=0)return {contacts:[],speed:gait.speed,weight:runWeight(gait.speed),phase:gait.phase,moving:false};
 if(distance<.0005||speed<.035){gait.speed=0;gait.moving=false;return {contacts:[],speed:0,weight:0,phase:gait.phase,moving:false};}
 gait.speed=speed;gait.moving=true;
 const old=gait.phase,contacts=[];
 // Alternate slightly uneven steps, while preserving an exact distance
 // budget. Faster characters naturally cover more steps per second.
 let remain=distance;
 for(let i=0;i<5&&remain>1e-7;i++){
  const index=Math.floor(gait.phase+1e-8),next=index+1;
  const stride=strideLength(speed)*(index%2?.95:1.05);
  const needed=(next-gait.phase)*stride;
  if(remain+1e-8<needed){gait.phase+=remain/stride;break;}
  remain=Math.max(0,remain-needed);gait.phase=next;
  contacts.push({side:next%2?'r':'l',speed,phase:next});
 }
 return {contacts,speed,weight:runWeight(speed),phase:gait.phase,moving:gait.phase>old};
}
// Walk's left-foot contact is at .5 of its clip; sprint's is at 0.
// Map the shared phase onto each clip so the feet stay aligned while blending.
export function gaitClipPhase(phase,clip){
 const f=((phase%2)+2)%2;
 if(clip==='Walk_Loop')return (.5+f*.5)%1;
 return f<1?f*.55:.55+(f-1)*.45;
}
export function stepSound(speed,random=Math.random){
 const w=runWeight(speed),intensity=smooth(.08,1.68,speed);
 return {bank:random()<w?'run':'walk',gain:(.16+.42*intensity)*(.92+random()*.16),rate:(.88+.24*intensity)*(.97+random()*.06)};
}
export function selectStep(bank,recent,random=Math.random){
 const pool=STEP_CLIPS[bank].filter(k=>!recent.includes(k));
 return pool[Math.floor(random()*pool.length)];
}
