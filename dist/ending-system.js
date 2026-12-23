// Ending progression listens to semantic gameplay events, never voice playback.
// The fictional fire is an off-screen comedic ending, not a fire simulation.
import {inKitchen,NEST} from './bedroom.js';
export const ENDINGS=Object.freeze({fire:{id:'fire',title:'燒毀！',image:'./assets/fire-ending-photo.png'}});
const CHAIN_WINDOW=8,SECOND_SCARE_DELAY=.6;
export function createEndingState(){
 return {stage:'scare',screamAt:new Map(),relayAt:-Infinity,goalAt:-Infinity,
  kitchenEntered:false,kitchenAt:null,kitchenFlightID:null,kitchenApproachArmed:false,kitchenScareAt:null,ending:null};
}
export function kitchenPanic(n){return n.state==='Panic'&&inKitchen(n);}
function arrivedAtNest(e){return !e.flying&&Number.isFinite(e.y)&&e.y<.07&&Math.hypot(e.x-NEST.x,e.z-NEST.z)<NEST.r;}
export function consumeEndingEvents(world,events,emit){
 const state=world.endingState;if(state.ending||world.status!=='playing')return;
 const currentIds=new Set(world.npcs.map(n=>n.profile.id));
 for(const e of events){
  if(e.type==='ScreamEvent'&&currentIds.has(e.source))state.screamAt.set(e.source,e.time);
  else if(e.type==='HeardScreamEvent'&&currentIds.has(e.source)&&currentIds.has(e.target)&&e.source!==e.target)state.relayAt=e.time;
 }
 // Only recent distinct screams, an actual NPC-to-NPC relay and BOTH panicking
 // may unlock phase two. Old screams cannot silently accumulate.
 if(!world.goalLatched&&world.time-state.relayAt<CHAIN_WINDOW&&world.npcs.length>=2&&world.npcs.every(n=>
    n.state==='Panic'&&world.time-(state.screamAt.get(n.profile.id)??-Infinity)<CHAIN_WINDOW)){
  world.goalLatched=true;state.goalAt=world.time;state.stage='pursue';emit('BothPanicEvent',{});
 }
 if(state.stage==='pursue'&&!state.kitchenEntered){
  // Arrival merely arms the second objective. It can NEVER win the round.
  const arrivant=world.npcs.find(kitchenPanic);
  if(arrivant){state.kitchenEntered=true;state.kitchenAt=world.time;emit('KitchenReadyEvent',{source:arrivant.profile.id});}
 }
 for(const e of events){
  if(e.type==='KitchenScareEvent'&&state.stage==='pursue'&&state.kitchenEntered&&
     e.time-state.kitchenAt>=SECOND_SCARE_DELAY&&e.flying&&inKitchen(e)&&
     world.npcs.some(n=>n.profile.id===e.source&&kitchenPanic(n))){
    state.stage='escape';state.kitchenScareAt=e.time;emit('EscapeObjectiveEvent',{source:e.source});
  }else if(e.type==='NestReturnEvent'&&state.stage==='escape'&&e.time>state.kitchenScareAt&&arrivedAtNest(e)){
    state.ending=ENDINGS.fire;state.stage='complete';world.ending=ENDINGS.fire.id;world.status='won';
    emit('EndingEvent',{ending:world.ending});emit('WinEvent',{ending:world.ending});
  }
 }
}
