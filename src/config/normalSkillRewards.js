import { BUILD_TAGS } from './tags.js';
import { SKILLS } from './skills.js';
import { weightedPick } from '../utils/rewardWeighting.js';

// Only normal runs use this table. Percentages are conditional on a new-skill
// choice; upgrades bypass rarity restrictions.
export const NORMAL_SKILL_RARITY_TIERS = Object.freeze([
  { minLevel:1, weights:{COMMON:70,FINE:25,RARE:5,EPIC:0,LEGENDARY:0,MYTHIC:0} },
  { minLevel:4, weights:{COMMON:45,FINE:30,RARE:20,EPIC:5,LEGENDARY:0,MYTHIC:0} },
  { minLevel:7, weights:{COMMON:25,FINE:30,RARE:30,EPIC:15,LEGENDARY:0,MYTHIC:0} },
  { minLevel:10, weights:{COMMON:15,FINE:20,RARE:30,EPIC:25,LEGENDARY:7,MYTHIC:3} },
  { minLevel:13, weights:{COMMON:10,FINE:15,RARE:25,EPIC:30,LEGENDARY:12,MYTHIC:8} },
].map(tier=>Object.freeze({...tier,weights:Object.freeze(tier.weights)})));

export function normalSkillRarityWeights(level){
  const safeLevel=Number.isFinite(level)?Math.max(1,Math.floor(level)):1;
  return NORMAL_SKILL_RARITY_TIERS.findLast(tier=>safeLevel>=tier.minLevel).weights;
}

// Per draw, before pool exhaustion and the existing full-slot guarantee.
const upgradeChances = [0, .15, .25, .35, .50, .65, .85];

export function qualityTarget(level){
  if(level >= 10) return ['LEGENDARY','MYTHIC'];
  return [level >= 4 ? 'EPIC' : 'RARE'];
}

function pickRarity(fresh, weights, target, misses, random){
  const available = Object.entries(weights)
    .filter(([rarity,weight])=>weight && fresh.some(o=>SKILLS[o.skillId].rarity===rarity))
    .map(([rarity,weight])=>({rarity,weight}));
  if(misses){
    const high = available.filter(o=>target.includes(o.rarity));
    const low = available.filter(o=>!target.includes(o.rarity));
    const sum = list=>list.reduce((total,o)=>total+o.weight,0);
    if(high.length && low.length){
      const chance = sum(high)/sum(available) + .05*Math.min(4,misses);
      return weightedPick(random()<chance ? high : low,{random}).rarity;
    }
  }
  return weightedPick(available,{random}).rarity;
}

export function rollNormalSkillCandidates(candidates,level,{random=Math.random,count=3,skills=[],misses=0}={}){
  const weights=normalSkillRarityWeights(level);
  const target=qualityTarget(level);
  const owned=new Map();
  for(const {id} of skills){
    for(const tag of SKILLS[id]?.tags || []){
      if(BUILD_TAGS.includes(tag)) owned.set(tag,(owned.get(tag)||0)+1);
    }
  }
  // Count locked members too. A level gate must not make a partial build complete.
  const missing=new Set(candidates.filter(o=>o.type==='newSkill').flatMap(o=>SKILLS[o.skillId].tags));
  const complete=[...owned.keys()].filter(tag=>!missing.has(tag));
  const upgradeChance=upgradeChances[Math.min(6,skills.length)];
  let pool=candidates.filter(o=>o.type==='skillLevel'||weights[SKILLS[o.skillId].rarity]>0);
  pool=pool.map(o=>{
    const tags=SKILLS[o.skillId].tags;
    const matches=Math.max(0,...tags.map(tag=>owned.get(tag)||0));
    const factor=o.type==='newSkill' ? Math.min(7,1+2*matches)
      : complete.some(tag=>tags.includes(tag)) ? 2 : 1;
    return {...o,weight:o.weight*factor};
  });
  const picked=[];
  while(pool.length && picked.length<count){
    const upgrades=pool.filter(o=>o.type==='skillLevel');
    const fresh=pool.filter(o=>o.type==='newSkill');
    let choice;
    if(!fresh.length || (upgrades.length && random()<upgradeChance)){
      choice=weightedPick(upgrades,{random});
    }else{
      const rarity=pickRarity(fresh,weights,target,misses,random);
      choice=weightedPick(fresh.filter(o=>SKILLS[o.skillId].rarity===rarity),{random});
    }
    picked.push(choice);
    pool=pool.filter(o=>o.skillId!==choice.skillId);
  }
  return picked;
}
