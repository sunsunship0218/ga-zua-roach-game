import assert from 'node:assert/strict';
import {createMacroDOF} from '../dist/macro-dof.js';
const calls=[];
const renderer={
 extensions:{has:()=>true},shadowMap:{autoUpdate:true},
 getDrawingBufferSize(v){v.set(390,760);},getPixelRatio(){return 1.25;},
 setRenderTarget(t){calls.push(['target',t]);},
 render(scene,camera){calls.push(['render',scene,camera]);}
};
const fx=createMacroDOF(renderer);assert.ok(fx);
const camera={near:.0006,far:35},scene={};fx.draw(scene,camera,.6,3.2,.7);
const target=calls[0][1];assert.equal(target.width,390);assert.equal(target.height,760);assert.ok(target.depthTexture);
assert.equal(calls[1][1],scene);assert.equal(calls[2][1],null);
const material=calls[3][1].children[0].material;
assert.equal(material.uniforms.focus.value,.6);
assert.equal(material.uniforms.maxBlur.value,4);assert.equal(material.uniforms.flightFlow.value,.7);
assert.equal(material.uniforms.tDepth.value,target.depthTexture);
assert.match(material.fragmentShader,/tonemapping_fragment/);assert.match(material.fragmentShader,/colorspace_fragment/);
assert.equal(renderer.shadowMap.autoUpdate,true);fx.dispose();
assert.equal(createMacroDOF({extensions:{has:()=>false}}),null);
console.log('PASS: depth target, focus/blur uniforms, render order, cleanup and unsupported GPU fallback');
