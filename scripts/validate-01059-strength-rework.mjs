import assert from 'node:assert/strict';
import { GAME_VERSION } from '../src/config/version.js';
import { SKILLS } from '../src/config/skills.js';
import '../src/skills/handlers/index.js';
import { createPlayerRuntime, getEffectiveAttack, getTotalStrength } from '../src/config/balance.js';
import { getGiantForceStrength, GiantForceSkill } from '../src/skills/handlers/StrengthCoreSkills.js';
import CombatSystem from '../src/systems/CombatSystem.js';
import SkillSystem from '../src/systems/SkillSystem.js';
import { CombatEvents } from '../src/core/CombatEvents.js';
import { WEAPONS } from '../src/config/weapons.js';

import { makeScene, enemy, runPassives, visual, Bus } from './strength-scene.mjs';
import './validate-011116-rift.mjs';
function countedRandom(value,fn){ const old=Math.random; let count=0; Math.random=()=>{count++;return value;}; try{return fn(()=>count);} finally{Math.random=old;} }

assert.equal(GAME_VERSION,'0.11.49');
assert.equal(Object.keys(SKILLS).length,50,'formal skill count');
const strength=['giant_force','spinning_blade','bloodthirst','last_stand'];
assert.deepEqual(Object.keys(SKILLS).filter(id=>SKILLS[id].tags?.includes('buildStrength')).sort(),strength.sort());
assert.equal(SKILLS.frenzy,undefined); assert.equal(SKILLS.blood_rage_burst,undefined);
for(const id of strength){ assert.equal(SKILLS[id].maxLevel,9); assert.equal(SKILLS[id].levels.length,9); assert.equal(SKILLS[id].requiredSkillId,undefined); assert.ok(SKILLS[id].levels[2].milestoneText); assert.ok(SKILLS[id].levels[5].milestoneText); assert.ok(SKILLS[id].levels[8].milestoneText); }
assert.equal(SKILLS.last_stand.ultimateSkill,true); assert.equal(SKILLS.poison_king.ultimateSkill,true);
let p=createPlayerRuntime(); assert.equal(getTotalStrength(p),0); assert.equal(getEffectiveAttack(p),10); p.strengthBonuses.test=10; assert.equal(getEffectiveAttack(p),20); delete p.strengthBonuses.test; assert.equal(getEffectiveAttack(p),10);
assert.equal(getGiantForceStrength(SKILLS.giant_force.levels[0]),4); assert.equal(getGiantForceStrength(SKILLS.giant_force.levels[5]),23); assert.equal(getGiantForceStrength(SKILLS.giant_force.levels[8]),38);

{ const s=makeScene(); s.player.setScale(1.2); s.player.scaleCalls=0; const system={scene:s,passiveUpdaters:[],passiveState:{},getData(){return null;},getLevel(){return 0;}}; const off=GiantForceSkill.bind(system); for(let i=0;i<20;i++) system.passiveUpdaters.forEach(fn=>fn()); assert.equal(s.player.scaleX,1.2); assert.equal(s.player.scaleCalls,0); off(); }
{ const s=makeScene(); s.player.setScale(1.2); s.player.scaleCalls=0; let owned=true; const data=SKILLS.giant_force.levels[0]; const system={scene:s,passiveUpdaters:[],passiveState:{},getData(){return owned?data:null;},getLevel(){return owned?1:0;}}; GiantForceSkill.bind(system); const scaleCalls=s.player.scaleCalls,hud=s.hud.count,bar=s.playerHealthBar.count; for(let i=0;i<100;i++) system.passiveUpdaters.forEach(fn=>fn()); assert.equal(s.player.scaleCalls,scaleCalls); assert.equal(s.hud.count,hud); assert.equal(s.playerHealthBar.count,bar); s.playerData.strengthBonuses.external=10; system.passiveUpdaters.forEach(fn=>fn()); assert.equal(s.hud.count,hud+1); assert.equal(s.player.body.width,32); assert.equal(s.player.body.height,71); assert.ok(s.player.scaleX>1.2); owned=false; system.passiveUpdaters.forEach(fn=>fn()); assert.equal(s.player.scaleX,1.2); assert.equal(s.player.body.offset.x,3); assert.equal(s.player.body.offset.y,4); }
{ const s=makeScene(); s.playerData.hp=250; s.skillSystem.addOrLevel('giant_force'); runPassives(s); assert.equal(getEffectiveAttack(s.playerData),14); assert.equal(s.playerData.maxHp,512); assert.equal(s.playerData.hp,256); assert.equal(s.playerInfoPanel.nodes.length,0); assert.ok(s.playerHealthBar.count>0); }

countedRandom(0.99,getCount=>{ const s=makeScene(),e=enemy(); s.enemies=[e]; s.combatSystem.performDefaultAttack(e,WEAPONS.short_sword); assert.equal(getCount(),1); });
{ const s=makeScene(),e=enemy({hp:100}); s.enemies=[e]; s.playerData.critChance=1; countedRandom(0,()=>s.combatSystem.performDefaultAttack(e,WEAPONS.short_sword)); assert.equal(s.eventBus.count(CombatEvents.PLAYER_CRIT),1); assert.equal(s.eventBus.count(CombatEvents.PLAYER_HIT),1); assert.equal(s.floatTexts.length,1); }
countedRandom(0.99,getCount=>{ const s=makeScene(),e=enemy({x:330}); s.enemies=[e]; const profile={type:'hunterArrow',id:'arrow',projectileSpeed:999999,damageMultiplier:1,intervalMultiplier:1}; s.combatSystem.performHunterArrowAttack(e,profile,WEAPONS.short_sword); assert.equal(getCount(),0); s.tweenConfigs.at(-1).onComplete(); assert.equal(getCount(),1); assert.ok(e.isKnockbackActive); });
countedRandom(0.99,getCount=>{ const s=makeScene(); s.enemies=[enemy({x:300}),enemy({x:340}),enemy({x:380})]; const profile={type:'swordSlash',id:'slash',range:300,pierce:3,damageMultiplier:1,intervalMultiplier:1}; s.combatSystem.performSwordSlashAttack(profile,WEAPONS.short_sword); assert.equal(getCount(),3); });
{ const s=makeScene(),e=enemy({x:330,hp:1000}); s.enemies=[e]; s.playerData.physicalCritChanceBonuses.test=.95; s.playerData.physicalCritMultiplierBonuses.test=10; const profile={type:'arcaneBolt',id:'arcane',projectileSpeed:999999,damageMultiplier:1,intervalMultiplier:1}; countedRandom(.5,()=>{ s.combatSystem.performArcaneBoltAttack(e,profile,WEAPONS.short_sword); s.tweenConfigs.at(-1).onComplete(); }); assert.equal(s.eventBus.count(CombatEvents.PLAYER_CRIT),0,'physical crit bonuses do not affect arcane attacks'); }


{ const s=makeScene(); s.playerData.skills=[{id:'bloodthirst',level:9}]; s.playerData.hp=50; s.playerData.maxHp=200; runPassives(s); s.combatSystem.damagePlayer(enemy(),10,{source:'enemy',undodgeable:true}); runPassives(s); const aura=s.visuals.find(v=>v.r===52&&!v.destroyed); assert.ok(aura); assert.equal(s.playerData.physicalLifeStealBonuses.bloodthirst,.30); s.player.x+=30; s.now+=1000; runPassives(s); assert.equal(aura.x,s.player.x); s.now+=6000; runPassives(s); assert.equal(aura.destroyed,true); const active=s.visuals.filter(v=>v.r===52&&!v.destroyed).length; s.now+=8000; runPassives(s); assert.equal(s.visuals.filter(v=>v.r===52&&!v.destroyed).length,active); }

{ const s=makeScene(); s.playerData.skills=[{id:'last_stand',level:9}]; runPassives(s); assert.equal(s.playerData.physicalCritChanceBonuses.last_stand,.50); const e=enemy({hp:500,defense:50,damageReduction:.5}); s.enemies=[e]; countedRandom(0,()=>s.combatSystem.damageEnemy(e,100,{source:'skill',skillId:'physical',tags:['physical'],canCrit:true,noKnockback:true})); assert.equal(s.eventBus.count(CombatEvents.PLAYER_CRIT),1); assert.equal(e.hp,272); }

console.log('validate-01059-strength-rework behavior passed on v0.10.60');
