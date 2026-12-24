// One stationary hit target on one lane. Future notes enter on the same track.
import {NOTE_TRAVEL} from './rhythm-combo.js';
export function createRhythmOverlay({panel,track,note,button,result,prompt}){
 const future=Array.from({length:2},()=>{const n=note.cloneNode(false);n.removeAttribute('id');n.className='rhythmUpcoming';n.hidden=true;track.appendChild(n);return n;});
 function clearFuture(){for(const n of future)n.hidden=true;}
 function hide(){clearFuture();panel.hidden=true;panel.dataset.grade='';panel.dataset.phase='';panel.dataset.combo='';note.hidden=true;button.disabled=false;}
 function show(view,mode){
  panel.hidden=false;panel.dataset.phase=view.untilStart>0?'ready':'active';panel.dataset.grade=view.feedback||'';
  prompt.textContent=mode==='touch'?'點按':'SPACE';
  result.textContent=view.untilStart>0?'\u6e96\u5099':view.feedback?view.feedback.toUpperCase():'';
  panel.dataset.combo=(view.index+1)+' / '+view.total;
  note.hidden=!view.showNote;
  const x=14+80*(1-view.progress);note.style.left=x+'%';
  future.forEach((n,i)=>{const f=view.notes?.[i];n.hidden=view.untilStart>0||!f||f.remaining>NOTE_TRAVEL;if(f)n.style.left=(14+80*Math.max(0,Math.min(1,f.remaining/NOTE_TRAVEL)))+'%';});
  // A pulse only communicates the approaching impact window.
  track.style.setProperty('--approach',String(Math.max(0,1-Math.abs(view.remaining)/.22)));
  button.disabled=view.untilStart>0||!!view.grade;
 }
 function feedback(grade){clearFuture();panel.hidden=false;panel.dataset.phase='result';panel.dataset.combo='';panel.dataset.grade=grade;result.textContent=grade.toUpperCase();note.hidden=true;button.disabled=true;prompt.textContent='';}
 hide();return {hide,show,feedback};
}
