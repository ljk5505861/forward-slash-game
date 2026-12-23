import assert from 'node:assert/strict';
import {prepareHeroSheet} from '../src/entities/enemyPalette.js';

const data=new Uint8ClampedArray([93,101,147,255, 37,27,44,255, 185,83,71,180,
  244,184,79,255, 196,180,204,255, 35,29,49,0]);
const source={width:3,height:2};
let current=source, writes=0;
globalThis.HTMLCanvasElement=class {
  getContext(){
    return {
      drawImage(image){assert.equal(image,source);},
      getImageData(){return {data};},
      putImageData(){writes++;}
    };
  }
};
globalThis.document={createElement:()=>new HTMLCanvasElement()};
const textures={
  exists:key=>key==='duel-hero',
  get:()=>({getSourceImage:()=>current}),
  remove:key=>assert.equal(key,'duel-hero'),
  addImage(key,canvas){assert.equal(key,'duel-hero');current=canvas;}
};
prepareHeroSheet(textures);
assert.deepEqual([current.width,current.height],[3,2]);
assert(data[0]<data[1] && data[1]<data[2] && data[2]<147,'deep blue cloth');
assert(data[8]>185 && data[9]<83,'scarf');
assert(data[12]>240 && data[13]>160,'gold eyes');
assert(data[17]>data[16] && data[18]-data[16]<=12,'steel');
assert.deepEqual([...data.filter((_,i)=>i%4===3)],[255,255,180,255,255,0]);
assert.deepEqual([...data.slice(-4)],[35,29,49,0]);
prepareHeroSheet(textures);
assert.equal(writes,1);
console.log('PASS hero palette, highlights, transparency and scene restart');
