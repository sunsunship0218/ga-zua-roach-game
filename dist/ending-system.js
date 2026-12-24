// Ending progression listens to gameplay events; no real fire simulation.
import {inKitchen} from './bedroom.js';
import {fireTimeline,fireElapsed} from './fire-timeline.js';
import {potEntry,potElapsed,potIsHot,POT_DURATION,POT_MUSIC_START} from './hot-pot.js';
export const ENDINGS=Object.freeze({squash:{id:'squash',title:'\u62cd\u6241\uff01',image:'./assets/squash-ending-photo.webp'},fire:{id:'fire',title:'燒毀！',image:'./assets/fire-ending-photo.png'},pot:{id:'pot',title:'今晚加菜！呷飯囉！',image:'./assets/pot-ending-photo.png'}});
const CHAIN_WINDOW=8;
export function createEndingState(){
 return {stage:'scare',screamAt:new Map(),relayAt:-Infinity,goalAt:-Infinity,
  kitchenEntered:false,kitchenAt:null,accidentAt:null,potAt:null,potEntry:null,potMusic:false,squashHit:null,ending:null};
}
// Return true for the entire pot cinematic so NPC AI cannot interrupt it.
export function advancePotEnding(world,p,emit){
 const state=world.endingState;
 if(world.status!=='playing')return false;
 if(state.potAt===null&&potIsHot(world)){
  const hit=potEntry(p.previous,p);
  if(hit){state.potAt=world.time;state.potEntry=hit;state.stage='pot';emit('PotSplashEvent',hit);}
 }
 if(state.potAt===null)return false;
 const age=potElapsed(world);
 if(!state.potMusic&&age>=POT_MUSIC_START){state.potMusic=true;emit('PotMusicEvent',{});}
 if(age>=POT_DURATION){state.ending=ENDINGS.pot;state.stage='complete';world.ending='pot';world.status='lost';emit('EndingEvent',{ending:'pot'});}
 return true;
}
export function kitchenPanic(n){return n.state==='Panic'&&inKitchen(n);}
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
  // Only the cook completing the animated accident starts the timed ending sequence.
  if(e.type==='KitchenAccidentEvent'&&state.stage==='pursue'&&state.kitchenEntered&&
     e.source==='C'&&e.time>=state.kitchenAt&&world.npcs.some(n=>n.profile.id==='C'&&n.bb?.accidentDone)){
    state.stage='burn';state.accidentAt=e.time;emit('FireSequenceEvent',{source:e.source});
  }
 }
 if(state.stage==='burn'&&fireTimeline(fireElapsed(world)).complete){
  state.ending=ENDINGS.fire;state.stage='complete';world.ending=ENDINGS.fire.id;world.status='won';
  emit('HouseBurnedEvent',{});emit('EndingEvent',{ending:world.ending});emit('WinEvent',{ending:world.ending});
 }
}
