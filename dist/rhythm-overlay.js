// One judgement per beat: two visual notes converge on the same stationary target.
import {NOTE_TRAVEL} from './rhythm-combo.js';
export const RHYTHM_CENTER=50,RHYTHM_TRAVEL=44;
const clamp=x=>Math.max(0,Math.min(1,x));
export function mirrorNotePositions(progress){
 const distance=RHYTHM_TRAVEL*(1-clamp(progress));
 return {left:RHYTHM_CENTER-distance,right:RHYTHM_CENTER+distance};
}
export function createRhythmOverlay({panel,track,note,leftNote,button,result,prompt}){
 const active={left:leftNote,right:note};
 const future=Array.from({length:2},()=>Object.fromEntries(['left','right'].map(side=>{
  const n=active[side].cloneNode(false);n.removeAttribute('id');n.className='rhythmUpcoming rhythm-'+side;n.hidden=true;track.appendChild(n);return [side,n];
 })));
 function setPair(pair,visible,progress=0){
  const p=mirrorNotePositions(progress);
  for(const side of ['left','right']){pair[side].hidden=!visible;pair[side].style.left=p[side]+'%';}
 }
 function clearFuture(){for(const p of future)setPair(p,false);}
 function hide(){clearFuture();panel.hidden=true;panel.dataset.grade='';panel.dataset.phase='';panel.dataset.combo='';setPair(active,false);button.disabled=false;track.style.setProperty('--approach','0');}
 function show(view,mode){
  panel.hidden=false;panel.dataset.phase=view.untilStart>0?'ready':'active';panel.dataset.grade=view.feedback||'';
  prompt.textContent=mode==='touch'?'點擊':'SPACE';
  result.textContent=view.untilStart>0?'準備':view.feedback?view.feedback.toUpperCase():'';
  panel.dataset.combo=(view.index+1)+' / '+view.total;
  setPair(active,view.showNote,view.progress);
  future.forEach((pair,i)=>{const f=view.notes?.[i];setPair(pair,view.untilStart<=0&&!!f&&f.remaining<=NOTE_TRAVEL,f?1-f.remaining/NOTE_TRAVEL:0);});
  track.style.setProperty('--approach',String(Math.max(0,1-Math.abs(view.remaining)/.22)));
  button.disabled=view.untilStart>0||!!view.grade;
 }
 function feedback(grade){clearFuture();panel.hidden=false;panel.dataset.phase='result';panel.dataset.combo='';panel.dataset.grade=grade;result.textContent=grade.toUpperCase();setPair(active,false);button.disabled=true;prompt.textContent='';}
 hide();return {hide,show,feedback};
}
