import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import StatusEffectSystem from '../src/systems/StatusEffectSystem.js';
import {makeScene,enemy,visual,runPassives,Bus} from './strength-scene.mjs';

globalThis.Path2D=class { lineTo(){} closePath(){} };
function setup(level){
  const s=makeScene(), foe=enemy();
  s.events=new Bus();
  s.statusEffects=new StatusEffectSystem(s);
  s.player.active=true;
  const stats={refresh:0,shards:0,cracks:0};
  const ctx={
    setTransform(){},beginPath(){},arc(){},clip(){},translate(){},rotate(){},scale(){},save(){},restore(){},
    clearRect(){stats.shards=stats.cracks=0;},
    createRadialGradient(){return {addColorStop(){}};},
    fill(){if(this.fillStyle==='#218cec')stats.shards++;},
    stroke(){if(this.strokeStyle==='#184565')stats.cracks++;}
  };
  let key;
  s.textures={
    createCanvas(id){assert.equal(key,undefined); key=id;return {key,context:ctx,refresh(){stats.refresh++;}};},
    remove(id){assert.equal(id,key); key=undefined;}
  };
  s.add.image=()=>stats.view=visual();
  for(let j=0;j<level;j++)s.skillSystem.addOrLevel('guardian_shield');
  function draw(){s.events.emit('postupdate');}
  function tick(time){
    s.now=time;
    s.statusEffects.update(time);
    runPassives(s);
    draw();
  }
  const hit=n=>{s.combatSystem.damagePlayer(foe,n,{directAttack:true});draw();};
  tick(0);
  return {s,stats,hit,tick};
}
{
  const {s,stats,hit,tick}=setup(1);
  tick(4999);
  assert.equal(stats.view,undefined);
  tick(5000);
  assert.ok(stats.view.visible);
  assert.equal(s.playerData.shield,12);
  tick(5500);
  const n=stats.refresh;
  s.player.x+=25;
  tick(5600);
  assert.equal(stats.refresh,n);
  assert.equal(stats.view.x,s.player.x);
  hit(3);
  tick(6000);
  const first=stats.cracks;
  assert.ok(first>0);
  hit(6);
  tick(6500);
  assert.ok(stats.cracks>first);
  tick(13000);
  assert.equal(stats.view.visible,false);
  assert.equal(stats.shards,0);
  tick(18000);
  assert.equal(stats.cracks,0);
  assert.ok(stats.view.visible);
  hit(30);
  assert.equal(stats.shards,14);
  tick(18440);
  assert.equal(stats.view.visible,false);
  s.skillSystem.removeSkillRuntime('guardian_shield');
  assert.ok(stats.view.destroyed);
  assert.equal(s.events.map.get('postupdate').length,0);
  s.skillSystem.ensurePassiveBound('guardian_shield');
  tick(23440);
  assert.ok(stats.view.visible);
  s.events.emit('shutdown');
  assert.ok(stats.view.destroyed);
}
{
  const {s,stats,hit,tick}=setup(9);
  tick(3400);
  assert.equal(s.playerData.shield,47);
  tick(12000);
  assert.ok(stats.view.visible);
  hit(50);
  tick(12999);
  assert.equal(stats.view.visible,false);
  tick(13000);
  assert.equal(s.playerData.shield,62);
  assert.equal(stats.shards,14);
  tick(13400);
  assert.equal(stats.shards,0);
  assert.equal(stats.cracks,0);
  hit(80);
  tick(14400);
  assert.equal(stats.view.visible,false);
}
{
  const {s,stats,hit,tick}=setup(1);
  s.playerData.artifacts=['double_shield_clasp'];
  tick(5000);
  const previous=stats.view;
  hit(20);
  assert.equal(s.playerData.shield,6);
  assert.equal(previous,stats.view);
  assert.equal(stats.shards,0);
  assert.equal(stats.cracks,0);
}
console.log('Guardian shield visuals, damage, expiry, regen, relic and cleanup passed');
