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
// Free look is an elliptical cone in the insect's local frame; neither
// angle is sent to the flight controller.
export const FREE_LOOK_YAW=Math.PI/3,FREE_LOOK_PITCH=40*Math.PI/180;
export function clampFreeLook(yaw,pitch){
 const n=Math.max(1,Math.hypot(yaw/FREE_LOOK_YAW,pitch/FREE_LOOK_PITCH));
 return {yaw:yaw/n,pitch:pitch/n};
}
export function boundedStickVisual(origin,rect,stickWidth,stickHeight){
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 const half=rect.width*.5,px=Math.min(half*.5,stickWidth*.5+8),py=Math.min(rect.height*.29,stickHeight*.5+8);
 return {x:clamp(origin.x,rect.x+px,rect.x+half-px),
 y:clamp(origin.y,rect.y+Math.max(rect.height*.30,py),rect.y+rect.height-py)};
}
export const applyFlightYaw=(yaw,axis,dt)=>yaw-axis*2.35*dt;
export function createInputRouter({root,canvas,onFlight,onView,onReset,onLook,onMode,isActive=()=>true,isFlying=()=>false}){
 const $=id=>document.getElementById(id),keys=new Set(),valid=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']);
 const coarse=matchMedia('(pointer: coarse)'),noHover=matchMedia('(hover: none)');
 let manual=false,mode='desktop',joyX=0,joyY=0,joyId=null,lookId=null,lastX=0,lastY=0;
 let touchFlap=false,keyFlap=false,joyOrigin=null,joyRadius=36;
 let holdTimer=null,lookStart=null;
 const joystick=$('joystick'),knob=$('joystickKnob'),modeButton=$('inputMode'),flightButton=$('flight');
 function cancelHoldTimer(){if(holdTimer!==null){clearTimeout(holdTimer);holdTimer=null;}}
 function clearHold(){cancelHoldTimer();touchFlap=false;keyFlap=false;lookStart=null;flightButton.classList.remove('held');}
 function setFlap(active,type){
  if(type==='key')keyFlap=active;else touchFlap=active;
  flightButton.classList.toggle('held',touchFlap||keyFlap);
  if(active&&isActive())onFlight();
 }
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
 // A floating stick uses a moving anchor: when the thumb travels beyond its
 // radius, the centre follows it. Reversing direction doesn't require
 // dragging all the way back to the original touch point.
 function clearJoy(){joyId=null;joyOrigin=null;joyX=joyY=0;joystick.classList.remove('tracking');joystick.style.left='';joystick.style.top='';knob.style.transform='translate(-50%, -50%)';}
 function clear(){for(const k of [...keys])release(k);clearJoy();clearHold();lookId=null;}
 function renderJoy(dx,dy){
  // Only the visual anchor is bounded. The logical anchor preserves the
  // original neutral point, dead zone and reversal even at the screen edge.
  const bounds=canvas.getBoundingClientRect(),stick=joystick.getBoundingClientRect();
  const anchor=boundedStickVisual(joyOrigin,bounds,stick.width,stick.height);
  joystick.style.left=anchor.x+'px';joystick.style.top=anchor.y+'px';
  knob.style.transform='translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px))';
 }
 function moveJoy(e){
  let dx=e.clientX-joyOrigin.x,dy=e.clientY-joyOrigin.y;
  const dist=Math.hypot(dx,dy);
  if(dist>joyRadius){
   const scale=joyRadius/dist;
   dx*=scale;dy*=scale;joyOrigin={x:e.clientX-dx,y:e.clientY-dy};
  }
  joyX=dx/joyRadius;joyY=-dy/joyRadius;renderJoy(dx,dy);
 }
 function beginJoy(e,owner){
  joyId=e.pointerId;joyOrigin={x:e.clientX,y:e.clientY};
  const rect=joystick.getBoundingClientRect();joyRadius=Math.max(24,Math.min(rect.width,rect.height)*.32);
  joystick.classList.add('tracking');owner.setPointerCapture(joyId);moveJoy(e);
 }
 // The floating stick is visual only; the canvas owns pointer capture.
 canvas.addEventListener('pointerdown',e=>{
  if(!isActive())return;e.preventDefault();root.focus();
  const b=canvas.getBoundingClientRect();
  if(mode==='touch'&&e.clientX<b.x+b.width*.5){
   if(joyId===null)beginJoy(e,canvas);return;
  }
  if(lookId!==null)return;lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(lookId);
  if(mode==='touch'){
   lookStart={x:lastX,y:lastY};
   // A short camera swipe never triggers takeoff. Holding the right half
   // for a beat applies wing thrust; the same thumb can then steer.
   holdTimer=setTimeout(()=>{holdTimer=null;if(lookId===e.pointerId&&isActive())setFlap(true,'touch');},170);
  }
 });
 canvas.addEventListener('pointermove',e=>{
  if(!isActive())return;
  if(e.pointerId===joyId&&joyOrigin){e.preventDefault();moveJoy(e);return;}
  if(mode==='desktop'&&e.pointerType==='mouse'){onLook(e.movementX||0,e.movementY||0,mode);return;}
  moveLook(e);
 });
 function moveLook(e){if(!isActive()||e.pointerId!==lookId)return;if(lookStart&&Math.hypot(e.clientX-lookStart.x,e.clientY-lookStart.y)>9)cancelHoldTimer();onLook(e.clientX-lastX,e.clientY-lastY,mode);lastX=e.clientX;lastY=e.clientY;}
 function endLook(e){if(e.pointerId===lookId){lookId=null;lookStart=null;cancelHoldTimer();setFlap(false,'touch');}}
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{endLook(e);if(e.pointerId===joyId&&joyOrigin)clearJoy();});
 // Always-visible control supplies thrust, not a flight-mode toggle.
 // Keep pointer capture on the button so dragging the thumb also turns the view.
 flightButton.addEventListener('pointerdown',e=>{
  if(!isActive()||lookId!==null)return;e.preventDefault();e.stopPropagation();root.focus();
  lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;lookStart=null;
  flightButton.setPointerCapture(lookId);setFlap(true,'touch');
 });
 flightButton.addEventListener('pointermove',moveLook);
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])flightButton.addEventListener(ev,endLook);
 flightButton.addEventListener('contextmenu',e=>e.preventDefault());
 flightButton.addEventListener('click',e=>{if(e.detail===0&&isActive()&&lookId===null){onFlight();root.focus();}});
 addEventListener('keydown',e=>{
  if(!isActive())return;
  if(valid.has(e.code)){e.preventDefault();if(!manual&&mode==='touch'&&!coarse.matches)showMode('desktop');press(e.code);}
  else if(e.code==='Space'&&!(typeof HTMLButtonElement!=='undefined'&&e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat&&!keyFlap)setFlap(true,'key');}
  else if(e.code==='KeyV'&&!e.repeat){e.preventDefault();onView();}
 });
 addEventListener('keyup',e=>{if(e.code==='Space'){setFlap(false,'key');return;}if(valid.has(e.code)){e.preventDefault();release(e.code);}});
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);root.focus();});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>release(k));});
 $('view').addEventListener('click',onView);
 $('reset').addEventListener('click',()=>{clear();onReset();root.focus();});
 modeButton.addEventListener('click',()=>{manual=true;clear();showMode(mode==='touch'?'desktop':'touch');});
 document.addEventListener('pointerdown',e=>{if(!manual&&e.pointerType==='touch'&&mode!=='touch')showMode('touch');},{capture:true});
 for(const media of [coarse,noHover])media.addEventListener?.('change',detect);
 addEventListener('resize',detect);detect();
 return {move:()=>composeMove(keys,joyX,joyY),sprint:()=>mode==='touch'&&Math.hypot(joyX,joyY)>.88||keys.has('ShiftLeft')||keys.has('ShiftRight'),get flightHeld(){return touchFlap||keyFlap;},get lookHeld(){return lookId!==null;},look:()=>({x:Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')),y:Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))}),clear,get mode(){return mode;}};
}
