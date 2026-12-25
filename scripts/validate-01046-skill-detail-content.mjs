import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import { SKILLS } from '../src/config/skills.js';
import { getSkillDetailData, validateSkillDetailContent } from '../src/ui/skillDetailContent.js';
import { SWORD_MYTHIC } from '../src/skills/handlers/SwordFlowState.js';

const read=p=>fs.readFileSync(new URL(`../${p}`, import.meta.url),'utf8');
const snapshot=state=>JSON.stringify(state);
const detailAt=(id,level)=>getSkillDetailData(id,{skill:{id,level}});

const keys=Object.keys(SKILLS);
assert.equal(keys.length,50,'正式技能数量');
assert.deepEqual(validateSkillDetailContent(),[]);
for(const id of keys){
  const cfg=SKILLS[id];
  for(let level=1;level<=cfg.maxLevel;level+=1){
    const detail=detailAt(id,level);
    assert.ok(detail.description?.length>8,`${id} description`);
    assert.ok(detail.currentEffects?.length>0,`${id} level ${level} current effects`);
    assert.match(detail.currentEffects.join(' '),/\d/,`${id} level ${level} current effects must contain real values`);
    assert.equal(detail.milestones.length,3,`${id} milestones`);
    assert.deepEqual(detail.milestones.map(item=>item.level),[3,6,9],`${id} milestone levels`);
    detail.milestones.forEach(item=>assert.ok(item.text.length>6&&!item.text.includes('解锁新的战斗表现'),`${id} milestone ${item.level}`));
    if(level<cfg.maxLevel){
      assert.ok(detail.nextLevelPreview?.length>0,`${id} level ${level} next preview`);
      assert.ok(!detail.nextLevelPreview.includes('已达到最高等级'),`${id} level ${level} premature max label`);
      assert.match(detail.nextLevelPreview.join(' '),/[\d是否全部]/,`${id} level ${level} next preview must contain a concrete change`);
    } else assert.deepEqual(detail.nextLevelPreview,['已达到最高等级'],`${id} max level preview`);
  }
}

const slimeLv1=detailAt('spirit_slime',1).currentEffects.join('|');
for(const text of [
  '玩家伴生属性加成：5%',
  '泥弹伤害比例：20%',
  '泥弹攻击间隔：1.5秒',
  '附身数量上限：1只',
  '召唤物输出/治疗强化：30%',
  '召唤物最大生命强化：40%',
  '召唤物伤害减免：15%',
  '召唤物行动速度强化：10%',
  '召唤物受到治疗强化：20%'
]) assert.ok(slimeLv1.includes(text),text);
const slimeLv2Preview=detailAt('spirit_slime',2).nextLevelPreview.join('|');
assert.ok(slimeLv2Preview.includes('附身数量上限：1只 → 2只'));
const slimeLv8Preview=detailAt('spirit_slime',8).nextLevelPreview.join('|');
assert.ok(slimeLv8Preview.includes('附身数量上限：2只 → 全部'));
const slimeLv9=detailAt('spirit_slime',9).currentEffects.join('|');
assert.ok(slimeLv9.includes('附身数量上限：全部'));
assert.ok(!slimeLv9.includes('999只'));

const giant=detailAt('giant_force',1).currentEffects.join('|');
assert.ok(giant.includes('基础力量+4'));
assert.ok(giant.includes('每点总力量增加3最大生命'));
const bloodthirst=detailAt('bloodthirst',1).currentEffects.join('|');
assert.ok(bloodthirst.includes('普通攻击吸血：5%'));
assert.ok(bloodthirst.includes('持续时间：5秒'));
const sheath=detailAt('sword_sheath',1).currentEffects.join('|');
assert.ok(sheath.includes('温养时间：6秒'));
assert.ok(sheath.includes('剑体尺寸倍率：0.95倍'));
assert.ok(detailAt('last_stand',1).currentEffects.join('|').includes('物理暴击率+15%'));
assert.ok(detailAt('poison_king',1).currentEffects.join('|').includes('撕咬伤害')||detailAt('poison_king',1).currentEffects.join('|').includes('生命'));
assert.equal(SKILLS.immovable_mountain,undefined);
const solar=detailAt('solar_flame',1).currentEffects.join('|');
assert.ok(solar.includes('燃爆伤害：78'));
assert.ok(solar.includes('燃爆范围：100'));
assert.ok(solar.includes('法力消耗：0'));
assert.ok(detailAt('fire_seed',1).currentEffects.join('|').includes('法力消耗：5'));
assert.ok(detailAt('sword_tomb',1).nextLevelPreview.join('|').includes('斩杀线：10% → 11%'));

const detailSource=read('src/ui/skillDetailContent.js');
assert.ok(!detailSource.includes('tryPromoteSwordTomb'));
assert.ok(!detailSource.includes('refreshSwordQuality'));
assert.ok(!detailSource.includes('mainSwordStats('));
assert.ok(detailSource.includes('mainSwordStatsReadOnly'));
assert.ok(detailSource.includes('tombStatsReadOnly'));
assert.ok(detailSource.includes('data.executeRatio'));
assert.ok(!detailSource.includes('executeThreshold'));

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
console.log('Skill detail content passed for '+keys.length+' skills');
