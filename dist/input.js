// Input adapters translate keyboard, pointer and virtual joystick events into common actions.
export function preferredMode(coarse, touchPoints, width, tabletLike=false){
 return coarse||width<=600||(touchPoints>0&&(width<=1024||tabletLike))?'touch':'desktop';
}
export function composeMove(keys,joyX=0,joyY=0){
 const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+joyX;
 const y=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+joyY;
 const len=Math.hypot(x,y);
 return len<.075?{x:0,y:0}:{x:x/Math.max(1,len),y:y/Math.max(1,len)};
}
export function composeVertical(keys,up=false,down=false){return Number(keys.has('KeyE')||up)-Number(keys.has('KeyQ')||down);}
export function createInputRouter({root,canvas,onFlight,onView,onReset,onLook,onMode,isActive=()=>true}){
 const $=id=>document.getElementById(id),keys=new Set(),valid=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyQ','KeyE','ShiftLeft','ShiftRight']);
 const coarse=matchMedia('(pointer: coarse)'),noHover=matchMedia('(hover: none)');
 let manual=false,mode='desktop',joyX=0,joyY=0,joyId=null,lookId=null,sprintId=null,lastX=0,lastY=0;
 const verticalPointers=new Map();
 const verticalButtons=[['ascend',1],['descend',-1]];
 for(const [id,axis] of verticalButtons){const b=$(id);b.addEventListener('pointerdown',e=>{if(!isActive()||verticalPointers.has(axis))return;e.preventDefault();e.stopPropagation();verticalPointers.set(axis,e.pointerId);b.setPointerCapture(e.pointerId);b.classList.add('active');});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{if(verticalPointers.get(axis)===e.pointerId){verticalPointers.delete(axis);b.classList.remove('active');}});}
 function clearVertical(){verticalPointers.clear();for(const [id] of verticalButtons)$(id).classList.remove('active');}
 const joystick=$('joystick'),knob=$('joystickKnob'),modeButton=$('inputMode');
 const sprintButton=$('sprint');sprintButton.addEventListener('pointerdown',e=>{if(!isActive()||sprintId!==null)return;e.preventDefault();sprintId=e.pointerId;sprintButton.setPointerCapture(e.pointerId);sprintButton.classList.add('active');});for(const ev of ['pointerup','pointercancel','lostpointercapture'])sprintButton.addEventListener(ev,e=>{if(e.pointerId===sprintId){sprintId=null;sprintButton.classList.remove('active');}});
 function showMode(next){
  if(mode===next&&document.body.dataset.input===next)return;
  mode=next;document.body.dataset.input=next;
  modeButton.textContent=next==='touch'?'鍵鼠操作':'手機操作';
  if(next!=='touch'){clearJoy();clearVertical();}
  onMode?.(next);
 }
 function detect(){if(!manual)showMode(preferredMode(coarse.matches,navigator.maxTouchPoints||0,innerWidth,noHover.matches));}
 function press(k){keys.add(k);document.querySelector('[data-key="'+k+'"]')?.classList.add('active');}
 function release(k){keys.delete(k);document.querySelector('[data-key="'+k+'"]')?.classList.remove('active');}
 function clearJoy(){joyId=null;joyX=joyY=0;knob.style.transform='translate(-50%, -50%)';}
 function clear(){for(const k of [...keys])release(k);clearJoy();clearVertical();lookId=null;sprintId=null;$('sprint').classList.remove('active');}
 function moveJoy(e){
  const rect=joystick.getBoundingClientRect(),r=Math.min(rect.width,rect.height)*.30;
  let x=(e.clientX-(rect.x+rect.width/2))/r,y=(e.clientY-(rect.y+rect.height/2))/r;
  const norm=Math.max(1,Math.hypot(x,y));x/=norm;y/=norm;joyX=x;joyY=-y;knob.style.transform='translate(calc(-50% + '+(x*r)+'px), calc(-50% + '+(y*r)+'px))';
 }
 joystick.addEventListener('pointerdown',e=>{if(!isActive()||joyId!==null)return;e.preventDefault();e.stopPropagation();joyId=e.pointerId;joystick.setPointerCapture(joyId);moveJoy(e);});
 joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyId){e.preventDefault();moveJoy(e);}});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(ev,e=>{if(e.pointerId===joyId)clearJoy();});
 canvas.addEventListener('pointerdown',e=>{if(!isActive()||lookId!==null)return;e.preventDefault();root.focus();lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(lookId);});
 canvas.addEventListener('pointermove',e=>{if(e.pointerId!==lookId)return;onLook(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(e.pointerId===lookId)lookId=null;});
 addEventListener('keydown',e=>{
  if(!isActive())return;
  if(valid.has(e.code)){e.preventDefault();if(!manual&&mode==='touch'&&!coarse.matches)showMode('desktop');press(e.code);}
  else if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat)onFlight();}
  else if(e.code==='KeyV'&&!e.repeat){e.preventDefault();onView();}
 });
 addEventListener('keyup',e=>{if(valid.has(e.code)){e.preventDefault();release(e.code);}});
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);root.focus();});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>release(k));});
 for(const id of ['flight','mobileFlight'])$(id).addEventListener('click',()=>{onFlight();root.focus();});
 $('view').addEventListener('click',onView);
 $('reset').addEventListener('click',()=>{clear();onReset();root.focus();});
 modeButton.addEventListener('click',()=>{manual=true;clear();showMode(mode==='touch'?'desktop':'touch');});
 document.addEventListener('pointerdown',e=>{if(!manual&&e.pointerType==='touch'&&mode!=='touch')showMode('touch');},{capture:true});
 for(const media of [coarse,noHover])media.addEventListener?.('change',detect);
 addEventListener('resize',detect);detect();
 return {move:()=>composeMove(keys,joyX,joyY),sprint:()=>sprintId!==null||keys.has('ShiftLeft')||keys.has('ShiftRight'),vertical:()=>composeVertical(keys,verticalPointers.has(1),verticalPointers.has(-1)),clearVertical,look:()=>({x:Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')),y:Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))}),clear,get mode(){return mode;}};
}
