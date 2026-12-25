import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import { SKILLS } from '../src/config/skills.js';
import { getSkillDetailData } from '../src/ui/skillDetailContent.js';
import { SWORD_MYTHIC } from '../src/skills/handlers/SwordFlowState.js';

const snapshot=state=>JSON.stringify(state);
const fakeSystem={
  passiveState:{ swordFlow:{ totalSouls:91,effectiveSouls:91,soulBreakdown:{normal:1,elite:2,boss:3},affinities:{fire:4,poison:5},mainQuality:'EPIC',mythicOwner:SWORD_MYTHIC.NONE,sheath:{readyAt:1},tomb:{nextAt:2},domain:{views:['keep']} } },
  getLevel(id){ return id==='sword_wave'||id==='sword_tomb'?9:0; },
  getData(id,level){ return SKILLS[id]?.levels?.[level-1]; },
};
const fakeScene={ skillSystem:fakeSystem,playerData:{skills:[{id:'sword_wave',level:9},{id:'sword_tomb',level:9}]} };
const before=snapshot(fakeSystem.passiveState.swordFlow);
getSkillDetailData('sword_wave',{scene:fakeScene});
const tombDetail=getSkillDetailData('sword_tomb',{scene:fakeScene});
assert.equal(snapshot(fakeSystem.passiveState.swordFlow),before,'detail reads must not mutate SwordFlowState');
const tombText=tombDetail.currentEffects.join('|');
assert.ok(tombText.includes('当前斩杀线：18%'),'sword tomb uses executeRatio');
assert.ok(tombText.includes('当前精英斩杀线：10.8%'),'elite execute ratio is executeRatio × 0.6');
for(const word of ['当前总魂魄','当前有效魂魄','当前魂斩伤害','当前魂斩间隔','当前火魂','当前毒魂','当前封神进度','神话名额','万魂剑域']) assert.ok(tombText.includes(word),word);
const swordText=getSkillDetailData('sword_wave',{scene:fakeScene}).currentEffects.join('|');
for(const word of ['当前品质','当前魂魄进度','神话名额','当前伤害','飞行速度','攻击间隔','剑体','剑光','暴击','火魂','毒魂']) assert.ok(swordText.includes(word),word);

assert.ok(!swordText.includes('剑光判定与继承'));
assert.ok(getSkillDetailData('sword_wave',{scene:fakeScene}).mechanics.join('').includes('剑尖刺中'));
fakeSystem.passiveState.swordFlow.mythicOwner=SWORD_MYTHIC.TOMB;
const domain=getSkillDetailData('sword_tomb',{scene:fakeScene});
assert.ok(domain.currentEffects.join('').includes('环绕剑5柄'));
assert.ok(domain.mechanics.join('').includes('0.52秒'));
fakeSystem.passiveState.swordFlow.effectiveSouls=245;
assert.ok(getSkillDetailData('sword_tomb',{scene:fakeScene}).currentEffects.join('').includes('环绕剑10柄'));
fakeSystem.passiveState.swordFlow.effectiveSouls=91;
fakeSystem.passiveState.swordFlow.mythicOwner=SWORD_MYTHIC.NONE;
assert.equal(snapshot(fakeSystem.passiveState.swordFlow),before);
console.log('Sword detail checks passed');
