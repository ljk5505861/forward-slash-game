import assert from 'node:assert/strict';
import { SKILLS } from '../src/config/skills.js';
import '../src/skills/handlers/index.js';
import { CombatEvents } from '../src/core/CombatEvents.js';
import { makeScene, enemy, runPassives, visual, Bus } from './strength-scene.mjs';

assert.deepEqual(SKILLS.bloodthirst.levels.map(l=>[l.lifeSteal,l.empoweredLifeSteal,l.durationMs,l.cooldownMs]),[[.05,.10,5000,10000],[.06,.11,5000,10000],[.07,.14,5000,10000],[.08,.15,5500,9500],[.09,.17,5500,9000],[.10,.20,6000,8000],[.11,.21,6000,8000],[.12,.22,6000,8000],[.12,.24,6000,8000]]);
assert.equal(SKILLS.bloodthirst.levels[8].lowHpLifeSteal,.30); assert.equal(SKILLS.bloodthirst.levels[8].lowHpThreshold,.35);
function triggerBlood(s,level,{hp=400,maxHp=500,active=false}={}){ s.playerData.skills=[{id:'bloodthirst',level}]; s.playerData.hp=hp; s.playerData.maxHp=maxHp; runPassives(s); if(active){ s.eventBus.emit(CombatEvents.PLAYER_DAMAGED,{enemy:enemy(),hpDamage:10,source:'enemy'}); runPassives(s); } }
function physicalHitHeal(level,active,hp,maxHp=500,meta={}){ const s=makeScene(),e=enemy({hp:1000}); s.enemies=[e]; triggerBlood(s,level,{hp,maxHp,active}); s.combatSystem.damageEnemy(e,100,{source:'skill',tags:['physical'],noKnockback:true,allowLifeSteal:false,...meta}); return {s,e}; }
assert.equal(physicalHitHeal(1,false,400).s.playerData.hp,405);
assert.equal(physicalHitHeal(1,true,400).s.playerData.hp,410);
assert.equal(physicalHitHeal(3,false,400).s.playerData.hp,407);
assert.equal(physicalHitHeal(3,true,400).s.playerData.hp,414);
assert.equal(physicalHitHeal(6,false,400).s.playerData.hp,410);
assert.equal(physicalHitHeal(6,true,400).s.playerData.hp,420);
assert.equal(physicalHitHeal(9,false,400).s.playerData.hp,412);
assert.equal(physicalHitHeal(9,true,400).s.playerData.hp,424);
assert.equal(physicalHitHeal(9,true,174).s.playerData.hp,204);
assert.equal(physicalHitHeal(9,true,175).s.playerData.hp,199);
assert.equal(physicalHitHeal(9,false,100).s.playerData.hp,112);
assert.equal(physicalHitHeal(9,false,490,500,{allowLifeSteal:false}).s.playerData.hp,500);
{ const s=makeScene(),e=enemy({hp:50}); s.enemies=[e]; triggerBlood(s,9,{hp:400,maxHp:500}); s.combatSystem.damageEnemy(e,100,{source:'skill',tags:['physical'],noKnockback:true,allowLifeSteal:false}); assert.equal(s.playerData.hp,406); }
{ const s=makeScene(),e=enemy({hp:1000}); s.enemies=[e]; triggerBlood(s,9,{hp:400,maxHp:500}); s.combatSystem.damageEnemy(e,100,{source:'skill',tags:['fire'],noKnockback:true}); assert.equal(s.playerData.hp,400); }
{ const s=makeScene(),e=enemy({hp:100000}); s.enemies=[e]; triggerBlood(s,9,{hp:100,maxHp:100000}); s.combatSystem.damageEnemy(e,10000,{source:'skill',tags:['physical'],noKnockback:true,allowLifeSteal:false}); assert.equal(s.playerData.hp,1300); }

function sceneWithHero(){
  const s=makeScene(), layers=[], points=[];
  s.events=new Bus();
  const frame={cutWidth:176,cutHeight:176,source:{image:{}}};
  s.player.visual={active:true,visible:true,alpha:1,frame,x:s.player.x,y:s.player.y,depth:21};
  const ctx={clearRect(){},drawImage(){},fillRect(){}};
  s.textures={
    createCanvas:()=>({getContext:()=>ctx,refresh(){}}),
    remove(){s.maskRemoved=true;}
  };
  s.add.image=()=>{
    const layer={...visual(),setAlpha(a){this.alpha=a;return this;},setRotation(){return this;},setFlip(){return this;}};
    layers.push(layer);
    return layer;
  };
  s.add.graphics=()=>({...visual(),clear(){points.length=0;},lineStyle(){return this;},
    lineBetween(){},fillStyle(){return this;},fillCircle(x,y){points.push([x,y]);}});
  function tick(ms){
    s.now+=ms;
    runPassives(s);
    s.events.emit('postupdate');
  }
  return {s,layers,points,tick};
}
for(const direct of [true,false]){
  const {s,layers,tick}=sceneWithHero();
  triggerBlood(s,9,{hp:50,maxHp:200});
  const hurt=hpDamage=>s.eventBus.emit(CombatEvents.PLAYER_DAMAGED,{enemy:enemy(),hpDamage});
  hurt(0);
  tick(0);
  assert.equal(layers.length,0);
  if(direct)s.combatSystem.damagePlayer(enemy(),10,{source:'enemy',undodgeable:true});
  else hurt(10);
  tick(0);
  const aura=layers.at(-1);
  assert.equal(s.playerData.physicalLifeStealBonuses.bloodthirst,.30);
  assert.ok(aura.visible && Math.abs(aura.alpha-.324)<1e-6);
  s.player.visual.x=s.player.x+=30;
  tick(1000);
  assert.equal(aura.x,s.player.x);
  assert.ok(aura.alpha<.2);
  s.playerData.hp=70;
  tick(1);
  assert.ok(aura.alpha<.08);
  assert.equal(s.playerData.physicalLifeStealBonuses.bloodthirst,.24);
  tick(4999);
  assert.equal(aura.visible,false);
  assert.equal(s.playerData.physicalLifeStealBonuses.bloodthirst,.12);
  hurt(10);
  tick(8000);
  assert.ok(layers.every(l=>!l.visible));
  hurt(10);
  tick(0);
  assert.equal(layers.length,5);
  assert.ok(aura.visible);
  s.skillSystem.removeSkillRuntime('bloodthirst');
  assert.ok(s.maskRemoved && layers.every(l=>l.destroyed));
  assert.equal(s.events.map.get('postupdate').length,0);
}
{
  const {s,points,tick,layers}=sceneWithHero();
  triggerBlood(s,1,{hp:500});
  const e=enemy({hp:1000});
  const hit=()=>s.eventBus.emit(CombatEvents.ENEMY_HIT,{source:'attack',tags:['physical'],damage:100,enemy:e});
  hit();
  tick(50);
  assert.equal(points.length,0);
  s.playerData.hp=300;
  hit();
  e.x=999;
  tick(191.5);
  assert.equal(points.length,3); // Three concentric fills for a single drop.
  assert.equal(points[0][0],(380+s.player.x)/2);
  tick(191.5);
  assert.deepEqual(points[0],[s.player.x,s.player.y+9]);
  tick(160);
  assert.equal(points.length,0);
  assert.ok(layers.every(l=>!l.visible));
  s.events.emit('shutdown');
  assert.ok(layers.every(l=>l.destroyed));
}
console.log('Bloodthirst healing, threshold, return path and cleanup passed');
