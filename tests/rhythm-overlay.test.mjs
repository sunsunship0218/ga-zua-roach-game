import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRhythmOverlay,mirrorNotePositions,RHYTHM_CENTER} from '../dist/rhythm-overlay.js';
import {createRhythmCombo,COMBO_HITS,NOTE_TRAVEL} from '../dist/rhythm-combo.js';
for(let i=0;i<=100;i++){
 const a=mirrorNotePositions(i/100);
 assert.ok(Math.abs(a.left+a.right-100)<1e-8);
 assert.ok(a.left<=RHYTHM_CENTER&&a.right>=RHYTHM_CENTER);
}
assert.deepEqual(mirrorNotePositions(0),{left:6,right:94});
assert.deepEqual(mirrorNotePositions(1),{left:50,right:50});
const el=()=>({hidden:false,dataset:{},style:{setProperty(k,v){this[k]=v;}},cloneNode:el,removeAttribute(){},appendChild(n){(this.children??=[]).push(n);}});
const panel=el(),track=el(),note=el(),leftNote=el(),button=el(),result=el(),prompt=el();
const overlay=createRhythmOverlay({panel,track,note,leftNote,button,result,prompt});
assert.equal(track.children.length,4);
const session=createRhythmCombo(0),hit=COMBO_HITS[0];
for(const fps of [30,60,144]){
 for(let t=hit-NOTE_TRAVEL;t<hit;t+=1/fps){
  const v=session.view(t);overlay.show(v,'touch');
  assert.equal(note.hidden,leftNote.hidden);assert.ok(Math.abs(parseFloat(note.style.left)+parseFloat(leftNote.style.left)-100)<1e-6);
 }
}
overlay.show(session.view(hit),'touch');assert.equal(note.style.left,'50%');assert.equal(leftNote.style.left,'50%');assert.equal(button.disabled,false);
assert.ok(session.press(hit));assert.equal(session.press(hit),false);overlay.show(session.view(hit),'touch');assert.equal(note.hidden,true);assert.equal(leftNote.hidden,true);assert.equal(button.disabled,true);
assert.equal(session.advance(hit).grade,'perfect');
overlay.feedback('perfect');assert.equal(note.hidden,true);assert.equal(leftNote.hidden,true);assert.ok(track.children.every(n=>n.hidden));assert.equal(result.textContent,'PERFECT');
overlay.hide();assert.ok(panel.hidden);assert.equal(track.style['--approach'],'0');
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
assert.match(html,/#rhythmTarget\{[^}]*left:50%/);
assert.match(html,/#rhythmPrompt\{[^}]*left:50%/);
assert.ok(html.includes('id="rhythmNoteLeft"'));
console.log('PASS: paired symmetric notes, center hit on the same beat, one input per beat, ready/result/reset and 30/60/144 FPS.');
