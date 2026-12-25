import assert from 'node:assert/strict';
import { GiantForceSkill, configureStrengthCoreSkills } from '../src/skills/handlers/StrengthCoreSkills.js';
import { playerHealthBarY, playerHitTextY } from '../src/ui/PlayerHealthBar.js';
import { SKILLS } from '../src/config/skills.js';
configureStrengthCoreSkills();

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' != '+b);
for(const levels of [[9],[1,2,3,4,5,6,7,8,9]]){
  // Like the Phaser player rectangle, this actor has no getBottom().
  const player={
    y:881,originY:0.5,scaleX:1,scaleY:1,artHeight:92.7,
    get displayHeight(){return 78*this.scaleY;},
    setScale(x,y){this.scaleX=x;this.scaleY=y;},
    body:{top:849,height:71},
  };
  const playerData={hp:500,maxHp:500};
  let level=0;
  const sys={scene:{player,playerData},passiveUpdaters:[],
    getLevel:()=>level,getData:()=>SKILLS.giant_force.levels[level-1]};
  const off=GiantForceSkill.bind(sys);
  function check(scale){
    near(player.scaleX,scale);
    near(player.scaleY,scale);
    near(player.y+player.displayHeight/2,920);
    near(playerHealthBarY(player),920-92.7*scale-12);
    near(playerHitTextY(player,106),playerHealthBarY(player)-26);
  }
  for(level of levels){
    sys.passiveUpdaters[0]();
    check([1,1.02,1.03,1.09,1.12,1.15,1.23,1.27,1.32,1.38][level]);
  }
  assert.equal(playerData.maxHp,652);
  assert.equal(playerData.attackRangeMultiplierBonuses.giant_force,0.05);
  playerData.strength=30;
  sys.passiveUpdaters[0]();
  check(1.5);
  off();
  check(1);
  assert.equal(playerData.maxHp,500);
  assert.equal(sys.passiveUpdaters.length,0);
}
console.log('Strength growth, foot position, health bar and cleanup passed');
