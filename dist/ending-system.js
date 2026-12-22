// Ending rules are independent of the Behavior Tree and sound playback.
// A new ending can subscribe to the same semantic events without adding BT branches.
import {inKitchen} from './bedroom.js';
export const ENDINGS=Object.freeze({fire:{id:'fire',title:'燒毀！',image:'./assets/fire-ending-photo.png'}});
export function createEndingState(){return {screamSources:new Set(),relayAt:-Infinity,kitchenEntered:false,ending:null};}
export function consumeEndingEvents(world,events,emit){
 const state=world.endingState;if(state.ending||world.status!=='playing')return;
 for(const e of events){
  if(e.type==='ScreamEvent')state.screamSources.add(e.source);
  else if(e.type==='HeardScreamEvent')state.relayAt=e.time;
  else if(e.type==='KitchenPanicEvent'&&world.goalLatched)state.kitchenEntered=true;
 }
 if(!world.goalLatched&&world.time-state.relayAt<8&&state.screamSources.size>=2&&world.npcs.every(n=>n.state==='Panic')){
  world.goalLatched=true;emit('BothPanicEvent',{});
 }
 // Comedic, off-screen fictional disaster triggered by panic reaching the kitchen.
 // No player action or real-world ignition mechanic is involved.
 if(world.goalLatched&&(state.kitchenEntered||world.npcs.some(kitchenPanic))){
  state.ending=ENDINGS.fire;world.ending=ENDINGS.fire.id;world.status='won';
  emit('EndingEvent',{ending:world.ending});emit('WinEvent',{ending:world.ending});
 }
}
export function kitchenPanic(n){return n.state==='Panic'&&inKitchen(n);}
