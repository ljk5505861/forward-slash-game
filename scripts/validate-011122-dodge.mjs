import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { EntryMovementSkill } from '../src/skills/handlers/AfterimageEntryRuntime.js';

const events = new EventEmitter(), bus = new EventEmitter();
const ghosts = new Set();
let now = 0, level = 1;
const context = {clearRect(){},save(){},drawImage(){},fillRect(){},restore(){}};
const visual = {active:true,frame:{cutWidth:128,source:{}},setAlpha(a){this.alpha=a;},alpha:1};
const scene = {
  player:{x:180,y:875,alpha:1,visual}, playerData:{}, events,
  eventBus:{on(name,fn){bus.on(name,fn);return ()=>bus.off(name,fn);}},
  getGameplayTime:()=>now,
  textures:{createCanvas:key=>({key,context,refresh(){}}),remove(){}},
  add:{
    image(){
      const g={setVisible(b){this.visible=b;return this;},setOrigin(){return this;},setDepth(){return this;},
        setPosition(){return this;},setScale(){return this;},setAlpha(){},destroy(){ghosts.delete(this);}};
      ghosts.add(g);
      return g;
    },
    graphics:()=>({setDepth(){return this;},clear(){},fillStyle(){return this;},fillTriangle(){},destroy(){}})
  }
};
const system = {scene,passiveUpdaters:[],getLevel:()=>level,getData:()=>level ? {dodgeChance:.05,attackSpeedBonus:.1} : null};
function tick(time,forced){
  now=time;
  if(forced!==undefined)bus.emit('PLAYER_DODGED',{forced});
  events.emit('postupdate');
  return [...ghosts].filter(g=>g.visible).length;
}
for (level of [1,9]) {
  const remove=EntryMovementSkill.bind(system);
  assert.equal(tick(0,true),0);
  assert.equal(tick(10,false),level===9?3:1);
  assert.ok(tick(90,false)>0);
  assert.ok(tick(190)>0);
  assert.ok(visual.alpha<1);
  assert.equal(tick(270),0);
  assert.equal(visual.alpha,1);
  assert.equal(scene.player.x,180);
  tick(300,false);
  if(level===9)events.emit('shutdown');
  remove();
  assert.equal(visual.alpha,1);
  assert.equal(ghosts.size,0);
  assert.equal(bus.listenerCount('PLAYER_DODGED'),0);
  assert.equal(events.listenerCount('postupdate'),0);
  assert.equal(system.passiveUpdaters.length,0);
}
level=0;
const unbind=EntryMovementSkill.bind(system);
assert.equal(tick(0,false),0);
level=1;
system.passiveUpdaters[0]();
assert.equal(tick(10,false),1);
level=0;
system.passiveUpdaters[0]();
assert.equal(ghosts.size,0);
assert.equal(visual.alpha,1);
unbind();
console.log('Dodge view passed');
