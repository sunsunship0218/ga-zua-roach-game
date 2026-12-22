import assert from 'node:assert/strict';
import {createInputRouter} from '../dist/input.js';
class Element extends EventTarget {
 constructor(){super();this.style={};this.classList={add(){},remove(){},toggle(){}};}
 setPointerCapture(){} focus(){} getBoundingClientRect(){return{x:0,y:0,width:120,height:120};}
}
const nodes=new Map();
const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
const doc=new EventTarget();Object.assign(doc,{getElementById:get,querySelector:()=>null,querySelectorAll:()=>[],body:{dataset:{}}});
globalThis.document=doc;
globalThis.matchMedia=()=>({matches:true,addEventListener(){}});
globalThis.innerWidth=390;
const win=new EventTarget();globalThis.addEventListener=(...args)=>win.addEventListener(...args);
let flying=false,flaps=0,modes=0;
const root=new Element(),canvas=new Element();
const router=createInputRouter({root,canvas,onFlight:()=>{flying=true;flaps++;},onFlightMode(){modes++;},onView(){},onReset(){},onLook(){},onMode(){},isFlying:()=>flying});
const event=(el,type,pointerId,x=60,y=60)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId,clientX:x,clientY:y,pointerType:'touch'});el.dispatchEvent(e);};
const key=(type,code,repeat=false)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{code,repeat});win.dispatchEvent(e);};
event(get('mobileFlight'),'pointerdown',1);
assert.ok(flying&&router.flightHeld);assert.equal(flaps,1);
event(get('joystick'),'pointerdown',2,60,22);assert.deepEqual(router.move(),{x:0,y:1});
event(get('mobileFlight'),'pointerup',1);assert.ok(flying&&!router.flightHeld);assert.equal(flaps,1);
event(get('sprint'),'pointerdown',3);assert.equal(modes,1);assert.equal(router.sprint(),false);
event(get('sprint'),'pointerup',3);
event(get('joystick'),'pointerup',2);
event(canvas,'pointerdown',4,40,65);event(canvas,'pointermove',4,70,65);assert.ok(router.move().x>.8);event(canvas,'pointerup',4);assert.deepEqual(router.move(),{x:0,y:0});
event(get('mobileFlight'),'pointerdown',5);event(get('mobileFlight'),'pointercancel',5);assert.ok(!router.flightHeld);assert.equal(flaps,2);
key('keydown','Space');assert.ok(router.flightHeld);assert.equal(flaps,3);key('keydown','Space',true);assert.equal(flaps,3);
key('keyup','Space');assert.ok(!router.flightHeld);
key('keydown','Tab');assert.equal(modes,2);
key('keydown','KeyW');assert.equal(router.move().y,1);key('keyup','KeyW');
console.log('PASS: continuous touch/Space flap, mode switch, floating joystick, independent camera, release and cancellation');
