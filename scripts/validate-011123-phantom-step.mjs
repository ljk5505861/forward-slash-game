import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { CombatEvents } from '../src/core/CombatEvents.js';
import { SKILLS } from '../src/config/skills.js';
import { PhantomStepSkill, configureAfterimageCoreSkills } from '../src/skills/handlers/AfterimageCoreSkills.js';
import AfterimageSystem from '../src/systems/AfterimageSystem.js';

configureAfterimageCoreSkills();
for (const level of [1, 3, 6, 9]) {
  const events = new EventEmitter(), hits = [];
  let now = 0;
  const target = {x:300, y:880};
  const scene = {
    player: {x:180, y:880}, playerData: {hp:500, attack:100, attackSpeedMultiplierBonuses:{}}, currentTarget:target,
    getGameplayTime:()=>now, targeting:{valid:t=>t===target},
    eventBus:{
      on(name,fn){events.on(name,fn); return ()=>events.off(name,fn);},
      emit:(...args)=>events.emit(...args)
    },
    add:{rectangle:()=>({setStrokeStyle(){return this;},setDepth(){return this;},destroy(){}})},
    combatSystem:{damageEnemy(t,amount,meta){
      assert.equal(t,target);
      assert.equal(meta.skillId,'phantom_step');
      hits.push(amount);
      return true;
    }}
  };
  const images = scene.afterimages = new AfterimageSystem(scene);
  const data = SKILLS.phantom_step.levels[level-1];
  const system = {scene,passiveUpdaters:[],getLevel:()=>level,getData:()=>data};
  const remove = PhantomStepSkill.bind(system);
  const dodge = ()=>events.emit(CombatEvents.PLAYER_DODGED,{forced:false});
  dodge();
  assert.equal(images.getAll().length,level===1?1:2);
  for(let i=0;i<2;i++)dodge();
  const count = {1:2,3:3,6:4,9:5}[level];
  assert.equal(images.getAll().length,count);
  now=5800;
  dodge();
  assert.deepEqual(hits,level===9?[95,95,95,95,95]:[]);
  assert.equal(scene.playerData.attackSpeedMultiplierBonuses.phantom_step||0,level===9 ? 0.1 : 0);
  system.passiveUpdaters[0]();
  assert.equal(hits.length,count+(level===9?5:0));
  images.update(6000);
  assert.equal(images.getAll().length,level===9?5:0);
  images.update(11800);
  assert.equal(images.getAll().length,0);
  remove();
  assert.equal(system.passiveUpdaters.length,0);
  assert.equal(events.listenerCount(CombatEvents.PLAYER_DODGED),0);
  assert.equal(scene.playerData.attackSpeedMultiplierBonuses.phantom_step,undefined);
}
console.log('Phantom step passed');
