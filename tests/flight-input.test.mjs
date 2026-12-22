import assert from 'node:assert/strict';
import {createInputRouter,flightMove} from '../dist/input.js';
class Element extends EventTarget {
 constructor(){super();this.style={};this.classList={add(){},remove(){}};}
 setPointerCapture(){} focus(){} getBoundingClientRect(){return{x:0,y:0,width:120,height:120};}
}
const nodes=new Map();
const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
const doc=new EventTarget();Object.assign(doc,{getElementById:get,querySelector:()=>null,querySelectorAll:()=>[],body:{dataset:{}}});
globalThis.document=doc;
globalThis.matchMedia=()=>({matches:true,addEventListener(){}});
globalThis.innerWidth=390;
globalThis.addEventListener=()=>{};
let flying=false,toggles=0;
const root=new Element(),canvas=new Element();
const router=createInputRouter({root,canvas,onFlight:()=>{flying=!flying;toggles++;},onView(){},onReset(){},onLook(){},onMode(){},isFlying:()=>flying});
const event=(el,type,pointerId,x=60,y=60)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId,clientX:x,clientY:y,pointerType:'touch'});el.dispatchEvent(e);};
event(get('mobileFlight'),'pointerdown',1);
await new Promise(r=>setTimeout(r,220));
assert.ok(flying&&router.flightHeld);assert.equal(toggles,1);
event(get('joystick'),'pointerdown',2,60,22);
assert.deepEqual(flightMove(router.move(),flying,router.flightHeld,router.mode),{x:0,y:1,vertical:1,yaw:0});
event(get('joystick'),'pointermove',2,96,60);
assert.deepEqual(flightMove(router.move(),flying,router.flightHeld,router.mode),{x:0,y:1,vertical:0,yaw:1});
event(get('joystick'),'pointermove',2,96,24);
let diagonal=flightMove(router.move(),flying,router.flightHeld,router.mode);
assert.ok(diagonal.yaw>.7&&diagonal.vertical>.7&&diagonal.x===0&&diagonal.y===1);
event(get('joystick'),'pointermove',2,60,98);
assert.deepEqual(flightMove(router.move(),flying,router.flightHeld,router.mode),{x:0,y:1,vertical:-1,yaw:0});
event(get('mobileFlight'),'pointerup',1);
assert.ok(flying&&!router.flightHeld);assert.equal(toggles,1);
assert.deepEqual(flightMove(router.move(),flying,router.flightHeld,router.mode),{x:0,y:0,vertical:-1,yaw:0});
event(get('joystick'),'pointermove',2,60,22);
assert.deepEqual(flightMove(router.move(),flying,router.flightHeld,router.mode),{x:0,y:0,vertical:1,yaw:0});
event(get('joystick'),'pointermove',2,24,60);
assert.deepEqual(flightMove(router.move(),flying,router.flightHeld,router.mode),{x:0,y:0,vertical:0,yaw:-1});
event(get('joystick'),'pointerup',2);
event(get('mobileFlight'),'pointerdown',3);
event(get('mobileFlight'),'pointerup',3);
assert.ok(!flying);assert.equal(toggles,2);
event(get('mobileFlight'),'pointerdown',4);
event(get('mobileFlight'),'pointercancel',4);
await new Promise(r=>setTimeout(r,220));
assert.ok(!flying&&!router.flightHeld);
console.log('PASS: stable altitude/yaw axis without hold, hold thrust, hover, descent, tap and cancellation');
