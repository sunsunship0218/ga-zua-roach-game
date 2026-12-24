import assert from 'node:assert/strict';
import {createInputRouter,clampFreeLook,FREE_LOOK_YAW,FREE_LOOK_PITCH} from '../dist/input.js';
class Element extends EventTarget {
 constructor(){super();this.style={};this.classList={add(){},remove(){},toggle(){}};}
 setPointerCapture(){} focus(){} getBoundingClientRect(){return{x:0,y:0,width:this.width||120,height:this.height||120};}
}
const nodes=new Map();
const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
const doc=new EventTarget();Object.assign(doc,{getElementById:get,querySelector:()=>null,querySelectorAll:()=>[],body:{dataset:{}}});
globalThis.document=doc;
globalThis.matchMedia=()=>({matches:true,addEventListener(){}});
globalThis.innerWidth=390;
const win=new EventTarget();globalThis.addEventListener=(...args)=>win.addEventListener(...args);
let flying=false,flaps=0,modes=0,climbing=false;
const root=new Element(),canvas=new Element();canvas.width=390;canvas.height=760;
const router=createInputRouter({root,canvas,onFlight:()=>{flying=true;flaps++;},onFlightMode(){modes++;},onView(){},onReset(){},onLook(){},onMode(){}});
const event=(el,type,pointerId,x=60,y=60)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId,clientX:x,clientY:y,pointerType:'touch'});el.dispatchEvent(e);};
const key=(type,code,repeat=false)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{code,repeat});win.dispatchEvent(e);};
event(canvas,'pointerdown',1,290,500);
await new Promise(r=>setTimeout(r,310));
assert.ok(!flying&&!router.flightHeld);assert.equal(flaps,0);
event(canvas,'pointerdown',2,60,300);event(canvas,'pointermove',2,60,240);assert.deepEqual(router.move(),{x:0,y:1});
event(canvas,'pointerup',1,290,500);assert.ok(!flying&&!router.flightHeld);assert.equal(flaps,0);
event(canvas,'pointerup',2);
event(canvas,'pointerdown',4,40,200);assert.deepEqual(router.move(),{x:0,y:0});
event(canvas,'pointermove',4,180,200);assert.equal(router.move().x,1);
assert.ok(parseFloat(get('joystick').style.left)<=135,'visual stick stays inside left half');
assert.equal(router.move().x,1,'visual bound does not alter movement strength');
const edge=clampFreeLook(4,4);assert.ok(Math.hypot(edge.yaw/FREE_LOOK_YAW,edge.pitch/FREE_LOOK_PITCH)<=1+1e-9);
// At full extension, a short reversal should reduce the stick input.
event(canvas,'pointermove',4,150,200);assert.ok(router.move().x<.25);
event(canvas,'pointermove',4,100,200);assert.ok(router.move().x<-.9);
event(canvas,'pointercancel',4);assert.deepEqual(router.move(),{x:0,y:0});
// A camera drag is not a hold, and cannot trigger flight.
event(canvas,'pointerdown',5,290,500);event(canvas,'pointermove',5,330,500);
await new Promise(r=>setTimeout(r,310));assert.equal(flaps,0);
event(canvas,'pointerup',5);
event(canvas,'pointerdown',6,290,500);
await new Promise(r=>setTimeout(r,310));assert.equal(flaps,0);assert.ok(!router.flightHeld);
event(canvas,'pointercancel',6);assert.ok(!router.flightHeld);
key('keydown','Space');assert.ok(router.flightHeld);assert.equal(flaps,1);key('keydown','Space',true);assert.equal(flaps,1);
key('keyup','Space');assert.ok(!router.flightHeld);
key('keydown','KeyW');assert.equal(router.move().y,1);key('keyup','KeyW');
event(get('flight'),'pointerdown',7,340,700);assert.equal(router.flightHeld,true);assert.equal(flaps,2);
event(canvas,'pointerdown',8,55,640);event(canvas,'pointermove',8,55,580);assert.equal(router.move().y,1);
event(get('flight'),'pointermove',7,330,690);assert.equal(router.lookHeld,true);
event(get('flight'),'pointerup',7);assert.equal(router.flightHeld,false);assert.equal(router.lookHeld,false);
event(canvas,'pointercancel',8);assert.deepEqual(router.move(),{x:0,y:0});
console.log('PASS: visible hold-flight button, two-hand movement, swipe camera, Space, follower stick, release and cancellation');

// Slow camera drag on the ground is not takeoff; wall view never launches
// unintentionally, but the explicit flight button remains immediate.
flying=false;event(canvas,'pointerdown',9,290,500);
for(let i=1;i<=10;i++){event(canvas,'pointermove',9,290+i,500);await new Promise(r=>setTimeout(r,25));}
await new Promise(r=>setTimeout(r,80));assert.equal(flaps,2);assert.ok(!flying);
event(canvas,'pointerup',9);
climbing=true;event(canvas,'pointerdown',10,290,500);await new Promise(r=>setTimeout(r,320));assert.equal(flaps,2);
event(canvas,'pointerup',10);event(get('flight'),'pointerdown',11,340,700);assert.equal(flaps,3);
event(get('flight'),'pointerup',11);assert.ok(!router.flightHeld);

// Rotation invalidates the touch anchors, independent of whether a browser
// sends a pointercancel. Ordinary same-orientation resize keeps the gesture.
event(canvas,'pointerdown',12,50,650);event(canvas,'pointermove',12,50,590);
event(get('flight'),'pointerdown',13,340,700);
assert.equal(router.move().y,1);assert.ok(router.flightHeld&&router.lookHeld);
canvas.height=740;win.dispatchEvent(new Event('resize'));
assert.equal(router.move().y,1);assert.ok(router.flightHeld);
canvas.width=844;canvas.height=390;win.dispatchEvent(new Event('resize'));
assert.deepEqual(router.move(),{x:0,y:0});assert.ok(!router.flightHeld&&!router.lookHeld);
event(canvas,'pointermove',12,50,500);event(get('flight'),'pointermove',13,350,690);
assert.deepEqual(router.move(),{x:0,y:0});assert.ok(!router.flightHeld&&!router.lookHeld);
event(canvas,'pointerdown',14,150,280);event(canvas,'pointermove',14,150,230);
assert.equal(router.move().y,1);event(canvas,'pointerup',14);
assert.deepEqual(router.move(),{x:0,y:0});
console.log('PASS: orientation change clears stale touch ownership and fresh input works.');

// Delayed canvas layout should not preserve a captured pointer.
globalThis.innerWidth=390;globalThis.innerHeight=844;router.move();
event(canvas,'pointerdown',15,100,250);event(canvas,'pointermove',15,100,200);
assert.equal(router.move().y,1);
globalThis.innerWidth=844;globalThis.innerHeight=390;
assert.deepEqual(router.move(),{x:0,y:0});
