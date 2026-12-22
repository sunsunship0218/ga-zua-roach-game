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
