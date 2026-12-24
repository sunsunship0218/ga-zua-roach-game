// DOM presentation only. One stationary hit target and one translating note.
export function createRhythmOverlay({panel,track,note,button,result,prompt}){
 function hide(){panel.hidden=true;panel.dataset.grade='';panel.dataset.phase='';note.hidden=true;button.disabled=false;}
 function show(view,mode){
  panel.hidden=false;panel.dataset.phase='active';panel.dataset.grade=view.grade||'';
  prompt.textContent=mode==='touch'?'點按':'SPACE';
  result.textContent=view.grade?view.grade.toUpperCase():'';
  note.hidden=!view.showNote;
  const x=14+80*(1-view.progress);note.style.left=x+'%';
  // A pulse only communicates the approaching impact window.
  track.style.setProperty('--approach',String(Math.max(0,1-Math.abs(view.remaining)/.22)));
  button.disabled=!!view.grade;
 }
 function feedback(grade){panel.hidden=false;panel.dataset.phase='result';panel.dataset.grade=grade;result.textContent=grade.toUpperCase();note.hidden=true;button.disabled=true;prompt.textContent='';}
 hide();return {hide,show,feedback};
}
