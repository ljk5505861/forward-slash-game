import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import { SKILLS } from '../src/config/skills.js';
import { rollNormalSkillCandidates } from '../src/config/normalSkillRewards.js';
import UpgradeSystem, { RewardSources } from '../src/systems/UpgradeSystem.js';

const make = ids => new UpgradeSystem({
  runMode:'normal', playerData:{level:13, skills:ids.map(id=>({id,level:1})), artifacts:[]},
  upgradePanel:{show(config){ this.config=config; }}
});
let seed=537;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const ids=Object.keys(SKILLS);
for(const [n,chance] of [0,.15,.25,.35,.50,.65,.85].entries()){
  const sys=make(ids.slice(0,n));
  let first=0;
  for(let i=0;i<3000;i++){
    const options=sys.rollOptions({random});
    assert.equal(new Set(options.map(o=>o.skillId)).size,3);
    first+=Number(options[0].type==='skillLevel');
    if(n===6) assert(options.some(o=>o.type==='skillLevel'));
  }
  assert(Math.abs(first/3000-chance)<.035);
  console.log(n, 'skills, first option upgrade %', (first/30).toFixed(1));
}
const sword=['sword_wave','sword_sheath','sword_tomb'];
const pool=sword.map(skillId=>({skillId,type:'newSkill',weight:1}));
for(let n=1;n<=2;n++){
  const skills=make(sword.slice(0,n)).scene.playerData.skills;
  const opts=rollNormalSkillCandidates(pool.slice(n),13,{skills,random});
  assert(opts.every(o=>o.weight===1+2*n));
}
const full=make(sword).scene.playerData.skills;
const upgrades=pool.map(o=>({...o,type:'skillLevel'}));
assert(rollNormalSkillCandidates(upgrades,1,{skills:full,random}).every(o=>o.weight===2));
const candidates=Object.values(SKILLS).map(s=>({type:'newSkill',skillId:s.id,weight:1}));
for(const [level,expected,high] of [[1,.25,['RARE']],[4,.25,['EPIC']],[7,.35,['EPIC']],[10,.3,['LEGENDARY','MYTHIC']],[13,.4,['LEGENDARY','MYTHIC']]]){
  let hits=0;
  for(let i=0;i<4000;i++){
    const [o]=rollNormalSkillCandidates(candidates,level,{random,misses:4,count:1});
    if(high.includes(SKILLS[o.skillId].rarity)) hits++;
  }
  assert(Math.abs(hits/4000-expected)<.035);
}
const sys=make([]);
const offer=()=>sys.openReward('',RewardSources.STAGE_SKILL_REWARD,{});
let list=[pool[0]];
sys.rollOptions=({misses})=>{sys.bonus=misses;return list};
for(let i=0;i<6;i++)offer();
assert.equal(sys.qualityMisses,4);
list=[upgrades[0]];offer();
assert.equal(sys.qualityMisses,4);
list=[candidates.find(o=>SKILLS[o.skillId].rarity==='MYTHIC')];
offer();assert.equal(sys.qualityMisses,0);
list=[pool[0]];
sys.scene.upgradePanel.config.onRefresh();
assert.equal(sys.bonus,4);
assert.equal(sys.qualityMisses,0);
offer();assert.equal(sys.qualityMisses,1);
sys.reset();assert.equal(sys.qualityMisses,0);
sys.scene.runMode='test';offer();assert.equal(sys.qualityMisses,0);
