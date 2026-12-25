import assert from 'node:assert/strict';
import { SKILLS } from '../src/config/skills.js';
import '../src/skills/handlers/index.js';
import { SpinningBladeSkill } from '../src/skills/handlers/StrengthCoreSkills.js';
import { CombatEvents } from '../src/core/CombatEvents.js';
import { WEAPONS } from '../src/config/weapons.js';
assert.equal(SKILLS.spinning_blade.levels[0].ratio,.40); assert.equal(SKILLS.spinning_blade.levels[5].empoweredRatio,.90); assert.equal(SKILLS.spinning_blade.levels[8].explosionRatio,.50);
assert.equal('knockback' in SKILLS.spinning_blade.levels[8],false); assert.equal('applyKnockback' in SKILLS.spinning_blade.levels[8],false);

import { makeScene, enemy, runPassives } from './strength-scene.mjs';
const attack = CombatEvents.PLAYER_ATTACK_RESOLVED;
function tick(s, ms) {
  s.now += ms;
  runPassives(s);
}
function setup(level, ...targets) {
  const s = makeScene();
  s.enemies = targets;
  s.playerData.skills = [{id:'spinning_blade',level}];
  const hits = [];
  const damage = s.combatSystem.damageEnemy.bind(s.combatSystem);
  s.combatSystem.damageEnemy = (e, amount, meta) => {
    hits.push({e,amount,...meta});
    return damage(e,amount,meta);
  };
  return {s,hits,fire:()=>s.eventBus.emit(attack,{baseDamage:100})};
}
{
  const e=enemy({x:320,hp:200}), {s}=setup(1,e), order=[];
  s.eventBus.on(CombatEvents.ENEMY_HIT,m=>order.push(m.damageKind));
  s.combatSystem.performDefaultAttack(e,WEAPONS.short_sword);
  tick(s,31);
  assert.deepEqual(order,['normalAttack']);
  tick(s,1);
  assert.deepEqual(order.slice(0,2),['normalAttack','shockwave']);
}
{
  const normal=enemy({x:330}),elite=enemy({x:360,isElite:true}),boss=enemy({x:390,isBoss:true});
  const {s,hits}=setup(9,normal,elite,boss);
  let kb=0;
  s.combatSystem.applyKnockback=()=>kb++;
  fireAndAdvance(s);
  assert.equal(kb,0);
  assert.deepEqual([normal.x,elite.x,boss.x],[330,360,390]);
  assert(hits.filter(m=>m.damageKind==='shockwave'||m.damageKind==='empoweredShockwave').every(m=>!('knockback' in m)&&m.applyKnockback!==true));
  assert(hits.some(m=>m.damageKind==='shockwaveExplosion'&&m.noKnockback===true));
}
function fireAndAdvance(s){
  s.eventBus.emit(attack,{baseDamage:10});
  tick(s,32);
  tick(s,2000);
  tick(s,200);
}
{
  const e=enemy({x:330,hp:10000}), {s}=setup(9,e), system=s.skillSystem;
  for(let i=0;i<20;i++)fireAndAdvance(s);
  assert.equal(system.passiveState.spinningBladeVisuals.size,0);
  assert.equal(e.x,330);
  assert.equal(e.y,850);
  assert.equal(e.isKnockbackActive||false,false);
  system.removeSkillRuntime('spinning_blade');
  assert.equal(system.passiveState.spinningBladeVisuals,undefined);
}
{
  // The first target has very high defense. Check both edges of its blast.
  const front=enemy({x:330,hp:1000,defense:9999}),back=enemy({x:360,hp:1000});
  const inside=enemy({x:425}),outside=enemy({x:426}),below=enemy({x:330,y:945}),far=enemy({x:330,y:946});
  const {s,hits}=setup(9,back,front,inside,outside,below,far);
  fireAndAdvance(s);
  assert.deepEqual(hits.filter(m=>m.damageKind==='shockwaveExplosion').map(m=>m.e),[front,back,inside,below]);
  assert(inside.hp<outside.hp&&below.hp<far.hp);
}
{
  const e=enemy({x:400,hp:10000}), {s,hits,fire}=setup(6,e);
  for(let i=0;i<3;i++){
    fire();
    tick(s,32);
    assert.equal(hits.length,i);
    tick(s,400);
    tick(s,1500);
  }
  assert.deepEqual(hits.map(m=>m.amount),[65,65,90]);
  assert.equal(hits[2].damageKind,'empoweredShockwave');
  fire();
  e.active=false;
  tick(s,32);
  tick(s,900);
  assert.equal(hits.length,3);
}
{
  const e=enemy({x:330,hp:1000}), {s,hits,fire}=setup(9,e);
  e.visual={rotation:0,active:true};
  fire();
  tick(s,32);
  assert(e.visual.rotation>0);
  fire();
  s.skillSystem.removeSkillRuntime('spinning_blade');
  assert.equal(e.visual.rotation,0);
  assert(s.visuals[0].destroyed);
  tick(s,100);
  assert.equal(hits.length,2);
  s.skillSystem.ensurePassiveBound('spinning_blade');
  fire();
  tick(s,32);
  assert.equal(hits.length,4);
}
console.log('Rift contact, empowerment, burst and cleanup passed');
