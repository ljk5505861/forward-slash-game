import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import {makeScene,enemy,visual,runPassives,Bus} from './strength-scene.mjs';

const s=makeScene(), foe=enemy(), system=s.skillSystem;
s.events=new Bus();
s.player.visual={...visual(),visible:true,alpha:1,x:180,y:880,frame:{cutWidth:4,source:{}}};
let reads=0, coats=0, sparks=0, coat, textureKey;
const context={
  clearRect(){},drawImage(){},putImageData(){},
  createImageData(){return {data:new Uint8ClampedArray(64)};},
  getImageData(){reads++;return {data:new Uint8ClampedArray(64).fill(100)};}
};
s.textures={
  createCanvas(key){
    assert.equal(textureKey,undefined);
    textureKey=key;
    return {key,context,refresh(){}};
  },
  remove(key){assert.equal(key,textureKey);textureKey=undefined;}
};
s.add.image=()=>{
  coats++;
  coat={...visual(),setRotation(){return this;},setAlpha(a){this.alpha=a;return this;}};
  return coat;
};
s.add.graphics=()=>({...visual(),clear(){sparks=0;},fillStyle(){return this;},fillTriangle(){sparks++;},fillCircle(){}});
const draw=ms=>{s.now=ms;s.events.emit('postupdate');};
const hit=()=>s.combatSystem.damagePlayer(foe,40,{directAttack:true});
runPassives(s);
assert.equal(coats,0);
system.addOrLevel('healing');
runPassives(s);
assert.equal(s.playerData.defenseBonuses.healing,3);
s.shieldAll=true;
hit();
s.shieldAll=false;
s.combatSystem.damagePlayer(foe,40,{directAttack:false});
draw(0);
assert.equal(coat.visible,false);
assert.equal(reads,0);
hit();
draw(20);
s.isGameplayPaused=()=>true;
s.player.visual.x+=10;
draw(21);
assert.equal(coat.x,180);
s.isGameplayPaused=()=>false;
assert.equal(coat.alpha,.8);
assert.equal(sparks,0);
draw(250);
assert.equal(coat.visible,false);
for(let i=1;i<9;i++) system.addOrLevel('healing');
runPassives(s);
assert.equal(s.playerData.defenseBonuses.healing,25);
assert.equal(s.playerData.damageReductionBonuses.healing,.1);
hit();
draw(300);
assert.equal(coat.alpha,.94);
assert.equal(sparks,6);
hit();
draw(550);
assert.equal(coat.visible,false);
assert.equal(sparks,6);
draw(595);
assert.equal(sparks,0);
assert.equal(coats,1);
assert.equal(reads,1);
hit();
draw(600);
system.removeSkillRuntime('healing');
assert.ok(coat.destroyed);
assert.equal(textureKey,undefined);
system.ensurePassiveBound('healing');
assert.equal(coats,2);
s.events.emit('shutdown');
assert.equal(textureKey,undefined);
assert.ok(coat.destroyed);
assert.equal(s.events.map.get('postupdate').length,0);
console.log('Iron wall damage, shield, levels, repeated hits, removal and shutdown passed');
