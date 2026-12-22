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
// Mobile flight keeps a stable, drone-like stick mapping. Holding the original
// flight button supplies forward thrust; the stick controls altitude and yaw even when released.
export function flightMove(move,flying,flightHeld,mode='desktop',sprint=false){
 if(mode==='touch'&&flying)return {x:0,y:flightHeld||sprint?1:0,vertical:move.y,yaw:move.x};
 return {x:move.x,y:flightHeld?0:move.y,vertical:flying&&flightHeld?move.y:0,yaw:0};
}
export const applyFlightYaw=(yaw,axis,dt)=>yaw-axis*2.8*dt;
export function createInputRouter({root,canvas,onFlight,onView,onReset,onLook,onMode,isActive=()=>true,isFlying=()=>false}){
 const $=id=>document.getElementById(id),keys=new Set(),valid=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']);
 const coarse=matchMedia('(pointer: coarse)'),noHover=matchMedia('(hover: none)');
 let manual=false,mode='desktop',joyX=0,joyY=0,joyId=null,lookId=null,sprintId=null,lastX=0,lastY=0;
 let flightPointer=null,flightTimer=null,flightHeld=false;
 const flightButton=$('mobileFlight');
 function clearHold(){
  if(flightTimer!==null)clearTimeout(flightTimer);
  flightTimer=null;flightPointer=null;flightHeld=false;flightButton.classList.remove('held');
 }
 flightButton.addEventListener('pointerdown',e=>{
  if(!isActive()||flightPointer!==null)return;e.preventDefault();e.stopPropagation();
  flightPointer=e.pointerId;flightButton.setPointerCapture(e.pointerId);
  flightTimer=setTimeout(()=>{
   flightTimer=null;if(flightPointer!==e.pointerId||!isActive())return;
   flightHeld=true;flightButton.classList.add('held');
   if(!isFlying())onFlight();
  },180);
 });
 function endFlight(e){
  if(e.pointerId!==flightPointer)return;
  const tap=e.type==='pointerup'&&!flightHeld;
  clearHold();if(tap&&isActive()){onFlight();root.focus();}
 }
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])flightButton.addEventListener(ev,endFlight);
 flightButton.addEventListener('click',e=>{if(e.detail===0&&isActive()&&flightPointer===null){onFlight();root.focus();}});
 flightButton.addEventListener('contextmenu',e=>e.preventDefault());
 const joystick=$('joystick'),knob=$('joystickKnob'),modeButton=$('inputMode');
 const sprintButton=$('sprint');sprintButton.addEventListener('pointerdown',e=>{if(!isActive()||sprintId!==null)return;e.preventDefault();sprintId=e.pointerId;sprintButton.setPointerCapture(e.pointerId);sprintButton.classList.add('active');});for(const ev of ['pointerup','pointercancel','lostpointercapture'])sprintButton.addEventListener(ev,e=>{if(e.pointerId===sprintId){sprintId=null;sprintButton.classList.remove('active');}});
 function showMode(next){
  if(mode===next&&document.body.dataset.input===next)return;
  mode=next;document.body.dataset.input=next;
  modeButton.textContent=next==='touch'?'鍵鼠操作':'手機操作';
  if(next!=='touch'){clearJoy();clearHold();}
  onMode?.(next);
 }
 function detect(){if(!manual)showMode(preferredMode(coarse.matches,navigator.maxTouchPoints||0,innerWidth,noHover.matches));}
 function press(k){keys.add(k);document.querySelector('[data-key="'+k+'"]')?.classList.add('active');}
 function release(k){keys.delete(k);document.querySelector('[data-key="'+k+'"]')?.classList.remove('active');}
 function clearJoy(){joyId=null;joyX=joyY=0;knob.style.transform='translate(-50%, -50%)';}
 function clear(){for(const k of [...keys])release(k);clearJoy();clearHold();lookId=null;sprintId=null;$('sprint').classList.remove('active');}
 function moveJoy(e){
  const rect=joystick.getBoundingClientRect(),r=Math.min(rect.width,rect.height)*.30;
  let x=(e.clientX-(rect.x+rect.width/2))/r,y=(e.clientY-(rect.y+rect.height/2))/r;
  const norm=Math.max(1,Math.hypot(x,y));x/=norm;y/=norm;joyX=x;joyY=-y;knob.style.transform='translate(calc(-50% + '+(x*r)+'px), calc(-50% + '+(y*r)+'px))';
 }
 joystick.addEventListener('pointerdown',e=>{if(!isActive()||joyId!==null)return;e.preventDefault();e.stopPropagation();joyId=e.pointerId;joystick.setPointerCapture(joyId);moveJoy(e);});
 joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyId){e.preventDefault();moveJoy(e);}});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(ev,e=>{if(e.pointerId===joyId)clearJoy();});
 canvas.addEventListener('pointerdown',e=>{if(!isActive()||lookId!==null)return;e.preventDefault();root.focus();lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(lookId);});
 canvas.addEventListener('pointermove',e=>{
  if(!isActive())return;
  if(e.pointerId===lookId){onLook(e.clientX-lastX,e.clientY-lastY,mode);lastX=e.clientX;lastY=e.clientY;}
  else if(lookId===null&&mode==='desktop'&&isFlying()&&e.pointerType==='mouse')onLook(e.movementX||0,e.movementY||0,mode);
 });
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
 $('flight').addEventListener('click',()=>{onFlight();root.focus();});
 $('view').addEventListener('click',onView);
 $('reset').addEventListener('click',()=>{clear();onReset();root.focus();});
 modeButton.addEventListener('click',()=>{manual=true;clear();showMode(mode==='touch'?'desktop':'touch');});
 document.addEventListener('pointerdown',e=>{if(!manual&&e.pointerType==='touch'&&mode!=='touch')showMode('touch');},{capture:true});
 for(const media of [coarse,noHover])media.addEventListener?.('change',detect);
 addEventListener('resize',detect);detect();
 return {move:()=>composeMove(keys,joyX,joyY),sprint:()=>sprintId!==null||keys.has('ShiftLeft')||keys.has('ShiftRight'),get flightHeld(){return flightHeld;},look:()=>({x:Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')),y:Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))}),clear,get mode(){return mode;}};
}
