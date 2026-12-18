import assert from 'node:assert/strict';
import {rightArm, separateHeroSword} from '../src/entities/duelMotion.js';

const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
for(let reach=0;reach<=6;reach++){
  const {elbow,wrist}=rightArm(reach);
  assert.ok(Math.abs(distance([19,32],elbow)-6)<1e-6);
  assert.ok(Math.abs(distance(elbow,wrist)-7)<1e-6);
}
assert.ok(rightArm(6).wrist[0]>rightArm(0).wrist[0]+3);
assert.ok(rightArm(6).wrist[1]<rightArm(0).wrist[1]-4);

// Track which source pixels are copied to the rotating sword or cleared from the body.
const copied=[], cleared=[];
separateHeroSword({clearRect:(...rect)=>cleared.push(rect)},{
  drawImage:(_,x,y,w,h)=>copied.push([x,y,w,h])
});
for(const areas of [copied,cleared]){
  const contains=(x,y)=>areas.some(([left,top,w,h])=>x>=left && x<left+w && y>=top && y<top+h);
  for(let x=25;x<34;x++) for(let y=42;y<48;y++) assert.ok(!contains(x,y),'boot overlaps weapon');
  assert.ok(contains(32,39) && contains(39,44),'guard and blade move together');
}
console.log('PASS hero grip: constant limb lengths, moving wrist, boots outside sword mask');
