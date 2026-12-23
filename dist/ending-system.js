// Ending progression listens to gameplay events; no real fire simulation.
import {inKitchen,NEST} from './bedroom.js';
export const ENDINGS=Object.freeze({fire:{id:'fire',title:'燒毀！',image:'./assets/fire-ending-photo.png'}});
const CHAIN_WINDOW=8;
export function createEndingState(){
 return {stage:'scare',screamAt:new Map(),relayAt:-Infinity,goalAt:-Infinity,
  kitchenEntered:false,kitchenAt:null,accidentAt:null,ending:null};
}
export function kitchenPanic(n){return n.state==='Panic'&&inKitchen(n);}
function arrivedAtNest(e){return !e.flying&&Number.isFinite(e.y)&&e.y<.07&&Math.hypot(e.x-NEST.x,e.z-NEST.z)<NEST.r;}
export function consumeEndingEvents(world,events,emit){
 const state=world.endingState;if(state.ending||world.status!=='playing')return;
 const actors=world.npcs.filter(n=>n.profile.id==='A'||n.profile.id==='B');
 const ids=new Set(actors.map(n=>n.profile.id));
 for(const e of events){
  if(e.type==='ScreamEvent'&&ids.has(e.source))state.screamAt.set(e.source,e.time);
  else if(e.type==='HeardScreamEvent'&&ids.has(e.source)&&ids.has(e.target)&&e.source!==e.target)state.relayAt=e.time;
 }
 if(!world.goalLatched&&world.time-state.relayAt<CHAIN_WINDOW&&actors.length===2&&actors.every(n=>
    n.state==='Panic'&&world.time-(state.screamAt.get(n.profile.id)??-Infinity)<CHAIN_WINDOW)){
  world.goalLatched=true;state.goalAt=world.time;state.stage='pursue';emit('BothPanicEvent',{});
 }
 if(state.stage==='pursue'&&!state.kitchenEntered){
  const arrivant=actors.find(kitchenPanic);
  if(arrivant){state.kitchenEntered=true;state.kitchenAt=world.time;emit('KitchenReadyEvent',{source:arrivant.profile.id});}
 }
 for(const e of events){
  // Only the cook completing the animated accident unlocks escape.
  if(e.type==='KitchenAccidentEvent'&&state.stage==='pursue'&&state.kitchenEntered&&
     e.source==='C'&&e.time>=state.kitchenAt&&world.npcs.some(n=>n.profile.id==='C'&&n.bb?.accidentDone)){
    state.stage='escape';state.accidentAt=e.time;emit('EscapeObjectiveEvent',{source:e.source});
  }else if(e.type==='NestReturnEvent'&&state.stage==='escape'&&e.time>state.accidentAt&&arrivedAtNest(e)){
    state.ending=ENDINGS.fire;state.stage='complete';world.ending=ENDINGS.fire.id;world.status='won';
    emit('EndingEvent',{ending:world.ending});emit('WinEvent',{ending:world.ending});
  }
 }
}
