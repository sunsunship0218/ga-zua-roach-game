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
export const applyFlightYaw=(yaw,axis,dt)=>yaw-axis*2.35*dt;
export function createInputRouter({root,canvas,onFlight,onFlightMode=()=>{},onView,onReset,onLook,onMode,isActive=()=>true,isFlying=()=>false}){
 const $=id=>document.getElementById(id),keys=new Set(),valid=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']);
 const coarse=matchMedia('(pointer: coarse)'),noHover=matchMedia('(hover: none)');
 let manual=false,mode='desktop',joyX=0,joyY=0,joyId=null,lookId=null,sprintId=null,lastX=0,lastY=0;
 let flightPointer=null,touchFlap=false,keyFlap=false,joyOrigin=null;
 const flightButton=$('mobileFlight');
 function clearHold(){flightPointer=null;touchFlap=false;keyFlap=false;flightButton.classList.remove('held');}
 function setFlap(active,type){
  if(type==='key')keyFlap=active;else touchFlap=active;
  flightButton.classList.toggle?.('held',touchFlap||keyFlap);
  if(active&&isActive())onFlight();
 }
 flightButton.addEventListener('pointerdown',e=>{
  if(!isActive()||flightPointer!==null)return;e.preventDefault();e.stopPropagation();
  flightPointer=e.pointerId;flightButton.setPointerCapture(e.pointerId);setFlap(true,'touch');root.focus();
 });
 function endFlight(e){if(e.pointerId!==flightPointer)return;flightPointer=null;setFlap(false,'touch');}
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])flightButton.addEventListener(ev,endFlight);
 flightButton.addEventListener('click',e=>{if(e.detail===0&&isActive()&&flightPointer===null){onFlight();root.focus();}});
 flightButton.addEventListener('contextmenu',e=>e.preventDefault());
 const joystick=$('joystick'),knob=$('joystickKnob'),modeButton=$('inputMode');
 const sprintButton=$('sprint');
 sprintButton.addEventListener('pointerdown',e=>{
  if(!isActive()||sprintId!==null)return;e.preventDefault();e.stopPropagation();
  if(isFlying()){onFlightMode();root.focus();return;}
  sprintId=e.pointerId;sprintButton.setPointerCapture(e.pointerId);sprintButton.classList.add('active');
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])sprintButton.addEventListener(ev,e=>{if(e.pointerId===sprintId){sprintId=null;sprintButton.classList.remove('active');}});
 sprintButton.addEventListener('click',e=>{if(e.detail===0&&isActive()&&isFlying())onFlightMode();});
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
 function clearJoy(){joyId=null;joyOrigin=null;joyX=joyY=0;joystick.style.transform='';knob.style.transform='translate(-50%, -50%)';}
 function clear(){for(const k of [...keys])release(k);clearJoy();clearHold();lookId=null;sprintId=null;$('sprint').classList.remove('active');}
 function moveJoy(e){
  const rect=joystick.getBoundingClientRect(),r=Math.min(rect.width,rect.height)*.30;
  let x=(e.clientX-(joyOrigin?.x??rect.x+rect.width/2))/r,y=(e.clientY-(joyOrigin?.y??rect.y+rect.height/2))/r;
  const norm=Math.max(1,Math.hypot(x,y));x/=norm;y/=norm;joyX=x;joyY=-y;knob.style.transform='translate(calc(-50% + '+(x*r)+'px), calc(-50% + '+(y*r)+'px))';
 }
 joystick.addEventListener('pointerdown',e=>{if(!isActive()||joyId!==null)return;e.preventDefault();e.stopPropagation();joyId=e.pointerId;joystick.setPointerCapture(joyId);moveJoy(e);});
 joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyId){e.preventDefault();moveJoy(e);}});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(ev,e=>{if(e.pointerId===joyId)clearJoy();});
 canvas.addEventListener('pointerdown',e=>{
  if(!isActive())return;e.preventDefault();root.focus();
  const b=canvas.getBoundingClientRect();
  if(mode==='touch'&&joyId===null&&e.clientX<b.x+b.width*.5&&e.clientY>b.y+b.height*.25){
   const j=joystick.getBoundingClientRect();joyId=e.pointerId;joyOrigin={x:e.clientX,y:e.clientY};
   joystick.style.transform='translate('+(e.clientX-j.x-j.width/2)+'px,'+(e.clientY-j.y-j.height/2)+'px)';
   canvas.setPointerCapture(joyId);moveJoy(e);return;
  }
  if(lookId!==null)return;lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(lookId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!isActive())return;
  if(e.pointerId===joyId&&joyOrigin){e.preventDefault();moveJoy(e);return;}
  if(mode==='desktop'&&e.pointerType==='mouse'){onLook(e.movementX||0,e.movementY||0,mode);return;}
  if(e.pointerId===lookId){onLook(e.clientX-lastX,e.clientY-lastY,mode);lastX=e.clientX;lastY=e.clientY;}
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(e.pointerId===lookId)lookId=null;if(e.pointerId===joyId&&joyOrigin)clearJoy();});
 addEventListener('keydown',e=>{
  if(!isActive())return;
  if(valid.has(e.code)){e.preventDefault();if(!manual&&mode==='touch'&&!coarse.matches)showMode('desktop');press(e.code);}
  else if(e.code==='Space'&&!(typeof HTMLButtonElement!=='undefined'&&e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat&&!keyFlap)setFlap(true,'key');}
  else if(e.code==='Tab'&&isFlying()){e.preventDefault();if(!e.repeat)onFlightMode();}
  else if(e.code==='KeyV'&&!e.repeat){e.preventDefault();onView();}
 });
 addEventListener('keyup',e=>{if(e.code==='Space'){setFlap(false,'key');return;}if(valid.has(e.code)){e.preventDefault();release(e.code);}});
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);root.focus();});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>release(k));});
 $('flight').addEventListener('click',()=>{onFlight();root.focus();});
 $('view').addEventListener('click',onView);
 $('reset').addEventListener('click',()=>{clear();onReset();root.focus();});
 modeButton.addEventListener('click',()=>{manual=true;clear();showMode(mode==='touch'?'desktop':'touch');});
 document.addEventListener('pointerdown',e=>{if(!manual&&e.pointerType==='touch'&&mode!=='touch')showMode('touch');},{capture:true});
 for(const media of [coarse,noHover])media.addEventListener?.('change',detect);
 addEventListener('resize',detect);detect();
 return {move:()=>composeMove(keys,joyX,joyY),sprint:()=>sprintId!==null||keys.has('ShiftLeft')||keys.has('ShiftRight'),get flightHeld(){return touchFlap||keyFlap;},look:()=>({x:Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')),y:Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))}),clear,get mode(){return mode;}};
}
