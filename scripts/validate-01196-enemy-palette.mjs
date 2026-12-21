import assert from 'node:assert/strict';
import {gradeEnemyPixels,prepareEnemySheets} from '../src/entities/enemyPalette.js';

function sample(group,r,g,b){
  const tile=group*3;
  const i=4*(Math.floor(tile/8)*200*1920+tile%8*240);
  const pixels=new Uint8ClampedArray(i+4);
  pixels.set([r,g,b,177],i);
  gradeEnemyPixels(pixels,1920,false);
  assert.equal(pixels[i+3],177);
  return pixels.slice(i);
}
const warrior=new Uint8ClampedArray([168,132,156,255, 68,46,64,140, 244,225,212,0]);
gradeEnemyPixels(warrior,704,true);
assert(warrior[0]<135 && Math.abs(warrior[0]-warrior[2])<8,'neutral steel');
assert(warrior[4]<50 && warrior[6]<40,'dark shadows');
assert.deepEqual([...warrior.slice(7)],[140,244,225,212,0]);
const hood=sample(1,168,152,128);
assert(hood[1]>hood[0] && hood[0]>hood[2]);
const gold=sample(14,216,152,104);
assert(gold[0]>210 && gold[1]>140 && gold[2]<80);
const skin=sample(5,200,128,128);
assert(skin[0]>skin[1] && skin[1]>skin[2]);
const white=sample(3,232,192,184);
assert(white[2]>200 && white[0]-white[2]<15);
// A game restart must reuse the already graded sheets.
globalThis.HTMLCanvasElement=class {};
const canvas=new HTMLCanvasElement();
prepareEnemySheets({exists:()=>true,get:()=>({getSourceImage:()=>canvas})});
console.log('PASS enemy palette, alpha and cache reuse');
