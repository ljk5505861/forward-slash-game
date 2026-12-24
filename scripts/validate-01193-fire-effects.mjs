import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import {SKILLS} from '../src/config/skills.js';
import {FireEffects,syncScorch} from '../src/systems/FireEffects.js';
import {burnLanding,BurnBurstSkill,FireSeedSkill,SolarFlameSkill} from '../src/skills/handlers/FlameCoreSkills.js';
import SkillSystem from '../src/systems/SkillSystem.js';

let now=0,shutdown;
const enemy=x=>({x,y:880,height:80,artHeight:80,hp:200});
let enemies=[90,370,475,580].map(enemy);
const images=[];
function image(x,y,key,name){
  const o={x,y,frame:{name},active:true,setDepth(){return this},setOrigin(){return this},setScale(sx,sy=sx){this.scaleX=sx;this.scaleY=sy;return this},
    setAlpha(){return this},setRotation(){return this},setFrame(name){this.frame.name=name;return this},
    setPosition(x,y){this.x=x;this.y=y;return this},setVisible(v){this.visible=v;return this},destroy(){this.active=false}};
  images.push(o);
  return o;
}
const scene={
  getGameplayTime:()=>now, player:{x:0,y:880,height:80},balance:{groundTopY:920},
  targeting:{all:()=>enemies.filter(e=>e.hp>0),nearestAhead:()=>enemies.find(e=>e.hp>0),valid:e=>e?.hp>0},
  statusEffects:{add(_,e){assert.ok(e.hp>0);e.burns=(e.burns||0)+1},getStackCount:()=>0},
  combatSystem:{damageEnemy(e,d){e.hp-=d}},
  events:{once(_,cb){shutdown=cb}},textures:{get:()=>({has:()=>true})},add:{image}
};
const fx=scene.fireEffects=new FireEffects(scene);
const system={scene,active:[],damageValue:v=>v,baseDamageValue:v=>v,hit(e,d){e.hp-=d},passiveState:{},passiveUpdaters:[]};
function advance(time){now=time;fx.update(now);SkillSystem.prototype.updateActive.call(system,now);}
const cfg=SKILLS.burn_burst;
assert.deepEqual(burnLanding(scene,105),{x:475,y:920});
BurnBurstSkill.cast(system,cfg,cfg.levels[0],1,{castId:1});
scene.player.x=200;
enemies[1].x=850;enemies[2].hp=0;
const newcomer=enemy(475);
enemies.push(newcomer);
advance(359);
assert.equal(newcomer.hp,200);
advance(360);
const zone=images.find(o=>o.frame.name==='zone0');
assert.equal(zone.x,475);
assert.equal(zone.y+12,920);
assert.equal(newcomer.hp,193);
assert.equal(enemies[1].hp,200);
advance(1010);
assert.equal(newcomer.hp,186);
assert.equal(zone.x,475);
assert.equal(zone.scaleX,0.7);
advance(3961);
assert.ok(!zone.active);
enemies=[];
assert.equal(BurnBurstSkill.cast(system,cfg,cfg.levels[0],1,{}),false);

const seed=SKILLS.fire_seed;
enemies=[enemy(300),enemy(390)];
FireSeedSkill.cast(system,seed,seed.levels[0],1,{castId:2});
advance(4061);
assert.ok(images.some(o=>o.active&&o.frame.name==='seed3'));
advance(4240);
assert.equal(enemies[0].hp,200);
advance(4241);
assert.equal(enemies[0].hp,172);
assert.equal(images.filter(o=>o.active&&o.frame.name==='seed0').length,2);
assert.ok(images.some(o=>o.active&&o.frame.name==='seedSpark0'));
advance(4461);
assert.equal(enemies[1].hp,172);
assert.equal(enemies[1].burns,2);
FireSeedSkill.cast(system,seed,seed.levels[0],1,{castId:3});
enemies[0].hp=0;
advance(4741);
assert.equal(enemies[0].hp,0);
assert.equal(fx.running.size,0);
FireSeedSkill.cast(system,seed,seed.levels[0],1,{castId:4});
fx.clear('fire_seed');
advance(5200);
assert.equal(enemies[1].hp,172);

const original=()=>{};
const victim={visual:{scene,renderCanvas:original}};
syncScorch(victim,true);
const rendering=victim.visual.renderCanvas;
assert.notEqual(rendering,original);
syncScorch(victim,true);
assert.equal(victim.visual.renderCanvas,rendering);
syncScorch(victim,false);
assert.equal(victim.visual.renderCanvas,original);
enemies=[];
system.getLevel=()=>9;
system.getData=()=>SKILLS.solar_flame.levels[8];
for(let i=0;i<2;i++){
  const off=SolarFlameSkill.bind(system);
  assert.equal(system.passiveUpdaters.length,1);
  system.passiveUpdaters[0]();
  const suns=system.passiveState.solarFlame.visuals;
  assert.ok(suns[1].visible);
  scene.player.x+=50;
  SolarFlameSkill.syncAttachedVisuals(system);
  assert.equal(suns[0].x,scene.player.x);
  assert.equal(suns[1].x,scene.player.x+110);
  off();
  assert.ok(suns.every(o=>!o.active));
  assert.equal(system.passiveUpdaters.length,0);
}
enemies=[enemy(500)];
BurnBurstSkill.cast(system,cfg,cfg.levels[8],9,{castId:5});
assert.equal(images.at(-1).scaleX,0.7);
enemies.push(enemy(688),enemy(689));
advance(5560);
assert.deepEqual(enemies.map(e=>e.hp),[187,187,200]);
advance(5710);
assert.equal(images.at(-1).scaleX,(188/105)*0.7);
fx.burst('ignite','ring',500,880);
assert.equal(images.at(-1).scaleX,0.7);
fx.burst('fireball','impact',500,880);
assert.equal(images.at(-1).scaleX,1);
fx.fireball(enemy(510));
shutdown();
assert.equal(fx.running.size,0);
assert.ok(images.every(o=>!o.active));
console.log('Fire skills, fixed zone, split timing, scorch and cleanup passed');
