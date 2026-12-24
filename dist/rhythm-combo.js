// A single exclusive defense encounter with three note judgments.
// All timestamps are from the already measured recording. No music synthesis.
import {RHYTHM_DEFENSE,DEFENSE_ENCOUNTER,judgeRhythmPress} from './rhythm-defense.js';
import {RHYTHM_CHART} from './rhythm-chart.js';
export const COMBO_BEATS=Object.freeze(RHYTHM_CHART.beats.map(t=>t/DEFENSE_ENCOUNTER.playbackRate));
export const COMBO_HITS=Object.freeze(COMBO_BEATS.slice(1));
export const COMBO_JUDGMENT=Object.freeze({...RHYTHM_DEFENSE,perfect:DEFENSE_ENCOUNTER.perfect,good:DEFENSE_ENCOUNTER.good,earlyGuard:DEFENSE_ENCOUNTER.earlyGuard});
const EPS=1e-7,clamp=x=>Math.max(0,Math.min(1,x));
export const NOTE_TRAVEL=DEFENSE_ENCOUNTER.noteTravel;
export function createRhythmCombo(start,hits=COMBO_HITS,config=COMBO_JUDGMENT){
 if(!hits.length||hits.some((h,i)=>!Number.isFinite(h)||h<=0||(i>0&&h-hits[i-1]<=config.earlyGuard+config.good)))throw Error('Invalid combo chart');
 let index=0,grade=null,closed=false,last=null;
 const grades=[];
 return {
  start,
  press(t){
   if(closed||grade!==null)return false;
   const error=t-start-hits[index];
   if(error<-config.earlyGuard-EPS||error>config.good+EPS)return false;
   grade=judgeRhythmPress(error,config);return true;
  },
  advance(t){
   if(closed)return null;
   const hitAt=start+hits[index];
   if(grade===null&&t>hitAt+config.good+EPS)grade='miss';
   if(grade===null||t<hitAt-EPS)return null;
   const beatGrade=grade;grades.push(beatGrade);
   const final=beatGrade==='miss'||index===hits.length-1;
   const result=final?(grades.includes('miss')?'miss':grades.every(g=>g==='perfect')?'perfect':'good'):null;
   last={index,grade:beatGrade,hitAt,at:t,elapsed:t-start,final,result};
   if(final)closed=true;else{index++;grade=null;}
   return last;
  },
  view(t){
   const elapsed=Math.max(0,t-start),hitAt=start+hits[index],remaining=hitAt-t;
   return {elapsed,index,total:hits.length,hitAt,remaining,grade,closed,untilStart:Math.max(0,start-t),
    progress:clamp(1-remaining/NOTE_TRAVEL),showNote:!closed&&grade===null&&remaining<=NOTE_TRAVEL,
    notes:hits.slice(index+1).map((h,i)=>({index:index+i+1,remaining:start+h-t})),
    feedback:last&&t-last.at<.36?last.grade:null,last};
  }
 };
}
