import { instantStepCooldown } from '../skills/handlers/AfterimageAdvancedSkills.js';
import '../skills/handlers/index.js';
import { SKILLS } from '../config/skills.js';
import { getLaserEyesConfigForMode } from '../skills/handlers/SuperheroFlowSkills.js';
import { NINEFOLD_DAO_ID, CULTIVATION_REALMS, CULTIVATION_THRESHOLDS, CULTIVATION_REALM_STATS, getCultivationSnapshot, getCultivationSpellModifiers, getCultivationUniversalModifiers } from '../skills/handlers/CultivationCoreSkill.js';
import { ALCHEMY_ID, MATERIAL_MULTIPLIERS, getAlchemyState, getAlchemyRecipe, getAlchemyDaoBuffModifiers } from '../skills/handlers/CultivationAlchemySkill.js';
import { sheathScale, DOMAIN_HIT_MS, domainBladeCount, domainDamage, SOUL_THRESHOLDS, SWORD_MYTHIC, getSwordFlowReadSnapshot, mainSwordStatsReadOnly, tombStatsReadOnly } from '../skills/handlers/SwordFlowState.js';
import { getHumanGodActualStats, getHumanGodSolarMultiplier } from '../skills/handlers/HumanGodSkill.js';

const QUALITY_NAMES={COMMON:'普通',RARE:'稀有',EPIC:'史诗',MYTHIC:'神话'};
const MYTHIC_NAMES={ [SWORD_MYTHIC.NONE]:'无', [SWORD_MYTHIC.MAIN]:'御剑术', [SWORD_MYTHIC.TOMB]:'剑冢' };
const BLOCKED=['该技能会在战斗中自动生效','技能说明缺失','造成伤害','提高属性','强化技能','效果增强','能力提升','提升当前技能关键数值','解锁新的战斗表现','关键数值方向明确变化'];

const FIELD_META=[
  ['damage','伤害','number'],['landingDamage','坠落伤害','number'],['impactDamage','命中伤害','number'],['blastDamage','爆炸伤害','number'],['tickDamage','持续伤害','number'],['splitDamage','分裂伤害','number'],['zoneDamage','区域每次伤害','number'],['burstDamage','爆发伤害','number'],['contactDamage','接触伤害','number'],['burnBurstDamage','燃爆伤害','number'],['biteDamage','撕咬伤害','number'],['burstDamagePerStack','每层爆发伤害','number'],['burnDamage','灼烧每跳伤害','number'],['poisonDamage','中毒每跳伤害','number'],['basePoisonDamage','基础中毒伤害','number'],['flatDamage','固定伤害','number'],
  ['attackBonus','攻击加成','number'],['knockbackBonus','额外击退距离','distance'],['defense','防御','number'],['defenseBonus','防御加成','number'],['maxShieldBonus','最大护盾增加','number'],['flatShield','固定护盾','number'],['hp','生命值','number'],['healPerSecondCap','每秒治疗上限','number'],['manaCost','法力消耗','number'],
  ['cooldownMs','冷却时间','seconds'],['riseDurationMs','上升时间','seconds'],['hoverDurationMs','悬浮时间','seconds'],['fallDurationMs','坠落时间','seconds'],['postGravityDurationMs','Lv6落地压制持续时间','seconds'],['devourDurationMs','吞噬时间','seconds'],['warningMs','预警时间','seconds'],['tickIntervalMs','跳伤间隔','seconds'],['pullDurationMs','拉动时间','seconds'],['residualDurationMs','残留区域时间','seconds'],['secondaryImplosionDelayMs','二次坍缩延迟','seconds'],['attackIntervalMs','攻击间隔','seconds'],['intervalMs','攻击/结算间隔','seconds'],['warmupMs','温养时间','seconds'],['durationMs','持续时间','seconds'],['internalCooldownMs','内部冷却','seconds'],['baseCooldownMs','基础生成间隔','seconds'],['minCooldownMs','最短生成间隔','seconds'],['echoDelayMs','残影出手间隔','seconds'],['phaseDurationMs','虚化时间','seconds'],['activeCooldownReduceMs','主动技能减冷却','seconds'],['gainIntervalMs','叠层间隔','seconds'],['graceMs','保留时间','seconds'],['armorBreakMs','破甲持续时间','seconds'],['streakWindowMs','连续闪避窗口','seconds'],['streakReductionMs','每次连闪减冷却','seconds'],['highSpeedIntervalMs','高速积层间隔','seconds'],['eventThrottleMs','同类事件间隔','seconds'],['decayIntervalMs','层数衰减间隔','seconds'],['reviveIntervalMs','重新播种间隔','seconds'],['extendMs','中毒延长时间','seconds'],['poisonMs','中毒持续时间','seconds'],['poisonIntervalMs','中毒跳伤间隔','seconds'],['burnMs','灼烧持续时间','seconds'],['burnIntervalMs','灼烧跳伤间隔','seconds'],['basePoisonMs','基础中毒持续时间','seconds'],['basePoisonIntervalMs','基础中毒间隔','seconds'],['burnBurstCooldownMs','燃爆触发间隔','seconds'],['secondDelayMs','第二把剑延迟','seconds'],['mudShotIntervalMs','泥弹攻击间隔','seconds'],['guardRechargeMs','护体恢复时间','seconds'],['contactCooldownMs','同一敌人接触冷却','seconds'],['postGuardDurationMs','额外减伤持续时间','seconds'],
  ['radius','范围','distance'],['halfWidth','反转半宽','distance'],['riseHeight','升空高度','distance'],['blastRadius','爆炸范围','distance'],['pullDistance','普通怪拉动距离','distance'],['coreHalfWidth','核心半宽','distance'],['outerPullSpeed','外围吸引速度','speed'],['corePullSpeed','核心吸引速度','speed'],['pullDeadZonePx','中心吸引停止距离','distance'],['shockwaveRadiusBonus','震荡额外范围','distance'],['range','射程','distance'],['burstRadius','爆发范围','distance'],['contactKnockback','接触推离强度','distance'],['burnBurstRadius','燃爆范围','distance'],['spreadRadius','传播范围','distance'],['parasiteBurstRadius','寄生爆发范围','distance'],['kingRadiusBonus','毒王额外范围','distance'],['width','宽度','distance'],['projectileSpeed','飞行速度','number'],
  ['shots','发射数量','count'],['guardCharges','护体次数','count'],['strikeCount','下压次数','count'],['orbCount','投射物数量','count'],['swords','飞剑数量','count'],['suns','太阳数量','count'],['pierce','命中目标数','count'],['splitCount','每次分裂数量','count'],['maxSplitGeneration','最大分裂代数','count'],['maxSeedsPerCast','单次最多火种','count'],['maxStacks','最大层数','count'],['poisonStacks','施加中毒层数','count'],['burnStacks','施加灼烧层数','count'],['retainBurnStacksAfterBurst','燃爆后保留层数','count'],['heavyHitEvery','重击触发所需攻击数','count'],['maxAfterimages','最大残影数','count'],['maxCopyAfterimages','参与继承的残影数','count'],['maxLinks','最大连接目标','count'],['maxCount','最大召唤数量','count'],['baseCount','基础召唤数量','count'],['stacksPerExtra','每增加一只所需层数','count'],['maxGrowth','成长上限','number'],['volley','每轮剑数','count'],['spreadTargets','传播目标数','count'],['insectPoisonStacks','毒虫施加中毒层数','count'],['burstStackThreshold','爆发所需感染层数','count'],['burstMaxStacks','爆发计算层数上限','count'],['burstPoisonStacks','爆发附加中毒层数','count'],['attachCount','附身数量上限','countAll'],
  ['damageReduction','伤害减免','percent'],['guardReduction','护体减伤','percent'],['moveSlow','移动减速','percent'],['postMoveSlow','Lv6移动减速','percent'],['postAttackSlow','Lv6攻击减速','percent'],['eliteLiftScale','精英升空比例','percent'],['eliteHoverScale','精英悬浮比例','percent'],['bossDamageScale','Boss伤害比例','percent'],['eliteExecuteThreshold','精英处决阈值','percent'],['eliteDevourDamageRatio','高生命精英额外伤害','percent'],['bossDevourDamageRatio','Boss额外伤害比例','percent'],['attackSlow','攻击速度降低','percent'],['residualMoveSlow','残留移动减速','percent'],['residualAttackSlow','残留攻击减速','percent'],['outerMoveSlow','外围移动减速','percent'],['outerAttackSlow','外围攻击减速','percent'],['coreMoveSlow','核心移动减速','percent'],['coreAttackSlow','核心攻击减速','percent'],['shockwaveDamageRatio','震荡伤害比例','percent'],['suppressedDamageBonus','重力压制增伤','percent'],['followupDamageRatio','后续下压伤害比例','percent'],['sameTargetSecondOrbDamageRatio','同目标第二颗伤害比例','percent'],['secondaryImplosionDamageRatio','二次坍缩伤害比例','percent'],['secondaryImplosionPullRatio','二次坍缩拉动比例','percent'],['resonanceDamageBonus','共振额外伤害','percent'],['dodgeChance','闪避率','percent'],['critChance','暴击率','percent'],['critMultiplierBonus','额外暴击伤害','percent'],['lifeSteal','普通攻击吸血','percent'],['heavyLifeSteal','重击额外吸血','percent'],['heavyHitLifeSteal','重击吸血','percent'],['triggerRatio','触发生命线','percent'],['rearmRatio','重新待命生命线','percent'],['damageBonus','伤害加成','percent'],['heavyDamageBonus','重击伤害加成','percent'],['lifeStealBonus','吸血加成','percent'],['heavyLifeStealBonus','重击吸血加成','percent'],['attackSpeedBonus','攻击速度加成','percent'],['moveSpeedBonus','移动速度加成','percent'],['afterimageDamageBonus','残影伤害加成','percent'],['dodgeBonus','闪避加成','percent'],['physicalVulnerability','目标受到物理伤害增加','percent'],['defensePerStack','每层防御加成','number'],['damageReductionPerStack','每层伤害减免','percent'],['postGuardDamageReduction','Lv3额外减伤','percent'],['emergencyGuardReduction','Lv9临界稳定减伤','percent'],['emergencyProjectedHpRatio','Lv9临界稳定触发生命比例','percent'],['healingReceivedBonus','受到治疗加成','percent'],['absorbRatio','毒伤吸收比例','percent'],['sufferedRatio','本次承伤附加','percent'],['regenRatio','护盾再生比例','percent'],['damageRatio','伤害比例','percent'],['executeRatio','斩杀线','percent'],['copyDamageRatio','继承伤害比例','percent'],['guGrowthContributionRatio','寄生成长贡献比例','percent'],['consumeRatio','感染吞噬比例','percent'],['absorbBonus','寄生吸收加成','percent'],['growthCapBonus','寄生成长上限加成','percent'],['guDamageBonus','寄生伤害加成','percent'],['insectDamageBonus','毒虫伤害加成','percent'],['insectAttackSpeedBonus','毒虫攻速加成','percent'],['insectExtendBonus','毒虫延长加成','percent'],['spreadChance','传播概率','percent'],['kingChanceBonus','毒王传播概率加成','percent'],['healRatio','伤害转治疗比例','percent'],['secondarySunDamageMultiplier','第二太阳伤害比例','percent'],['explosionScale','爆炸伤害比例','percent'],['secondGenerationScale','后续分裂伤害比例','percent'],['lifeStealScale','残影吸血比例','percent'],['playerBonusRatio','玩家伴生属性加成','percent'],['mudShotDamageRatio','泥弹伤害比例','percent'],['summonPowerBonus','召唤物输出/治疗强化','percent'],['summonMaxHpBonus','召唤物最大生命强化','percent'],['summonDamageReduction','召唤物伤害减免','percent'],['summonActionSpeedBonus','召唤物行动速度强化','percent'],['summonHealingReceivedBonus','召唤物受到治疗强化','percent'],
  ['heavyHitMultiplier','重击伤害倍率','multiplier'],['coreDamageMultiplier','核心伤害倍率','multiplier'],['defenseScale','防御系数','multiplier'],['defenseIgnore','防御无视','percent'],['shieldDefenseScale','护盾防御系数','multiplier'],['endShieldMultiplier','结束护盾倍率','multiplier'],['sizeScale','剑体尺寸倍率','multiplier'],['shadowSwordDamageRatio','影剑伤害比例','percent'],['shadowSwordIntervalMultiplier','影剑攻击间隔倍率','multiplier'],['damagePerGrowth','每点成长伤害','number'],
  ['extraSeedOnBurning','灼烧目标额外生成火种','boolean'],['endShockwave','结束时再次释放震荡','boolean'],['inheritHalfStatusStacks','继承一半异常层数','boolean'],['allAfterimages','全部残影参与继承','boolean']
];

const numberText=value=>{ const n=Number(value); if(!Number.isFinite(n)) return String(value); if(n===Number.MAX_SAFE_INTEGER) return '全部'; return Number.isInteger(n)?String(n):String(Math.round(n*100)/100); };
const percentText=value=>`${Math.round((Number(value)||0)*1000)/10}%`;
const secondsText=value=>`${numberText((Number(value)||0)/1000)}秒`;
const fmt=(type,value)=>{ if(type==='seconds') return secondsText(value); if(type==='speed') return `${numberText(value)}像素/秒`; if(type==='percent') return percentText(value); if(type==='multiplier') return `${numberText(value)}倍`; if(type==='boolean') return value?'是':'否'; if(type==='countAll') return Number(value)>=999?'全部':`${numberText(value)}只`; return numberText(value); };
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

function tierText(tiers=[]){
  return tiers.map(t=>{ const heavy=t[3]?`、重击伤害+${percentText(t[3])}`:''; return `生命≤${percentText(t[0])}：攻速+${percentText(t[1])}、伤害+${percentText(t[2])}${heavy}`; }).join('；');
}
function fireSeedBonusText(value={}){ return `分裂数量+${numberText(value.splitCountBonus||0)}、额外分裂代数+${numberText(value.maxGenerationBonus||0)}、飞行速度×${numberText(value.speedMultiplier||1)}`; }
function specialLines(data={}){
  const lines=[];
  if(Array.isArray(data.tiers)) lines.push(`狂怒分档：${tierText(data.tiers)}`);
  if(data.fireSeedBonus) lines.push(`火种强化：${fireSeedBonusText(data.fireSeedBonus)}`);
  if(data.elitePullScale!==undefined) lines.push(`精英吸引比例：${percentText(data.elitePullScale)}`);
  if(data.bossPullImmune) lines.push('Boss位置吸引：免疫');
  return lines;
}
function linesFromData(data={}){
  return [...FIELD_META.filter(([key])=>data[key]!==undefined).map(([key,label,type])=>`${label}：${fmt(type,data[key])}`),...specialLines(data)];
}
function diff(a={},b={}){
  const lines=FIELD_META.filter(([key])=>b[key]!==undefined&&!same(a[key],b[key])).map(([key,label,type])=>`${label}：${a[key]===undefined?'未解锁':fmt(type,a[key])} → ${fmt(type,b[key])}`);
  if(!same(a.tiers,b.tiers)&&Array.isArray(b.tiers)) lines.push(`狂怒分档：${Array.isArray(a.tiers)?tierText(a.tiers):'未解锁'} → ${tierText(b.tiers)}`);
  if(!same(a.fireSeedBonus,b.fireSeedBonus)&&b.fireSeedBonus) lines.push(`火种强化：${a.fireSeedBonus?fireSeedBonusText(a.fireSeedBonus):'未解锁'} → ${fireSeedBonusText(b.fireSeedBonus)}`);
  return lines;
}

function nextPreview(cfg,level,data,next){
  if(!next) return ['已达到最高等级'];
  const changes=diff(data,next);
  if(changes.length) return changes;
  const text=next.desc||cfg.levels?.[level]?.milestoneText||cfg.description;
  return text?[`下一等级机制：${text}`]:[];
}
function milestones(cfg,level){
  return [3,6,9].map(target=>{
    const current=cfg.levels?.[target-1]||{};
    const previous=cfg.levels?.[Math.max(0,target-2)]||{};
    const explicit=cfg.milestones?.[target]||current.milestoneText;
    const changes=diff(previous,current);
    const derived=changes.length?changes.join('，'):(current.desc||cfg.description);
    const text=explicit?(explicit.length>6?explicit:`${explicit}：${derived}`):derived;
    return { level:target, unlocked:level>=target, text };
  });
}


function cultivationDetail(cfg,level,context={}){
  const snap=getCultivationSnapshot(context.scene||context.scene?.skillSystem);
  const active=snap.active; const idx=active?snap.realmIndex:0; const st=CULTIVATION_REALM_STATS[idx]; const spell=active?getCultivationSpellModifiers(context.scene):CULTIVATION_REALM_STATS[idx].spell; const universal=getCultivationUniversalModifiers(context.scene);
  const nextStats=idx<8?CULTIVATION_REALM_STATS[idx+1]:null;
  const lines=[
    `当前境界：${active?snap.realm:'炼气'}`,
    `当前修为：${Math.floor(active?snap.progress:0)}`,
    `下一境界所需修为：${active&&snap.isComplete?'大道圆满':(snap.nextThreshold??CULTIVATION_THRESHOLDS[0])}`,
    `当前实际自动修为/秒：${numberText(active?snap.autoRate:(cfg.levels[level-1]?.autoRate||0))}`,
    `距离下一次周天：${level>=3?numberText(Math.max(0,(30000-(active?snap.cycleProgressMs:0))/1000))+'秒':'未解锁'}`,
    `当前修为获取倍率：${numberText(active?snap.gainMultiplier:(level>=6?1.25:1))}倍`,
    `已完成突破次数：${active?snap.breakthroughCount:0}`,
    `当前最大生命加成：${percentText(st.maxHpPct)}`,
    `当前最大法力加成：+${st.maxMana}`,
    `当前额外法力恢复：${st.manaRegen}/秒`,
    `当前通用减伤：${percentText(st.damageReduction)}`,
    `当前修仙法术伤害倍率：${numberText(spell.damageMultiplier)}倍`,
    `当前修仙法术范围倍率：${numberText(spell.rangeMultiplier)}倍`,
    `当前修仙法术冷却倍率：${numberText(spell.cooldownMultiplier)}倍`,
    `当前修仙法术耗蓝倍率：${numberText(spell.manaCostMultiplier)}倍`,
    `当前通用主动技能伤害倍率：${numberText(universal.activeSkillDamageMultiplier)}倍`,
    `当前通用主动技能冷却倍率：${numberText(universal.activeSkillCooldownMultiplier)}倍`,
    `说明：普通攻击不受该倍率影响；普通主动技能使用通用主动倍率；修仙主动技能使用修仙法术专属倍率，不重复叠加通用主动倍率。`,
    `下一境界：${idx<8?CULTIVATION_REALMS[idx+1]:'无'}`,
    `下一境界属性：${nextStats?`生命${percentText(nextStats.maxHpPct)}、法力+${nextStats.maxMana}、回蓝${nextStats.manaRegen}/秒、减伤${percentText(nextStats.damageReduction)}`:'大道圆满'}`,
    `Lv3周天运转：${level>=3?'已解锁':'未解锁'}`,
    `Lv6大道自然：${level>=6?'已解锁':'未解锁'}`,
    `Lv9九转归一：${level>=9?'已解锁':'未解锁'}`
  ];
  return { name:cfg.name,level,maxLevel:cfg.maxLevel,description:cfg.description,currentEffects:lines,mechanics:['独立修为系统只读详情；查看不会增加修为、触发突破或重置周天。'],milestones:milestones(cfg,level),nextLevelPreview:nextPreview(cfg,level,cfg.levels[level-1]||{},cfg.levels[level]||null),progress:`${level}/${cfg.maxLevel}` };
}

function alchemyDetail(cfg,level,context={}){
  const scene=context.scene; const st=getAlchemyState(scene)||{}; const recipe=st.crafting&&st.currentRecipe?st.currentRecipe:getAlchemyRecipe(scene||context.scene?.skillSystem); const snap=getCultivationSnapshot(scene); const daoBuff=getAlchemyDaoBuffModifiers(scene);
  const progress=st.crafting?Math.floor(((st.craftProgressMs||0)/Math.max(1,st.craftDurationMs||1))*100):0;
  const hasDao=!!snap.active; const actualCultivation=recipe.tribulation?0:(recipe.cultivation||0)*((level>=9&&(st.nineTurnCounter||0)===8)?9:1);
  return { name:cfg.name,level,maxLevel:cfg.maxLevel,description:cfg.description,currentEffects:[
    `当前尸骨精华：${Math.floor(st.boneEssence||0)}`,
    `当前精血：${Math.floor(st.bloodEssence||0)}`,
    `当前丹药：${recipe.name}`,
    `当前配方消耗：尸骨${recipe.bone}、精血${recipe.blood}`,
    `当前炼丹进度：${st.crafting?progress+'%':'未炼丹'}`,
    `当前炼丹时间：${((cfg.levels[level-1]?.craftDurationMs||1500)/1000)}秒`,
    `当前材料获取倍率：${MATERIAL_MULTIPLIERS[level-1]}倍`,
    `当前丹药修为值：${recipe.tribulation?'不增加修为':recipe.cultivation}`,
    `当前九转计数：${st.nineTurnCounter||0}/9`,
    `Lv3 精血提纯：${level>=3?'已解锁':'未解锁'}`,
    `Lv6 血骨相济：${level>=6?'已解锁':'未解锁'}`,
    `Lv9 九转丹成：${level>=9?'已解锁':'未解锁'}`,
    hasDao?`当前境界：${snap.realm}，本炉实际修为+${actualCultivation}`:'未拥有九转大道：丹药只恢复生命与法力',
    recipe.tribulation?'炼制渡劫仙丹，不再增加修为':'渡劫前丹药可增加修为',
    `仙丹道韵：主动技能×${daoBuff.activeSkillDamageMultiplier}，修仙技能×${daoBuff.cultivationSkillDamageMultiplier}`,
    '定位：开放式丹药辅助技能；普通流派可通过回血、回蓝和渡劫仙丹道韵获益，修仙技能收益更高。'
  ],mechanics:['详情为只读快照：不会增加材料、推进炼丹、触发丹药完成或调用 grantCultivation()。'],milestones:milestones(cfg,level),nextLevelPreview:nextPreview(cfg,level,cfg.levels[level-1]||{},cfg.levels[level]||null),progress:`${level}/${cfg.maxLevel}`};
}

function humanGodDetail(cfg, level, context = {}) {
  const system = context.scene?.skillSystem;
  const multiplier = system ? getHumanGodSolarMultiplier(system) : 1;
  const data = cfg.levels[level - 1];
  const stats = getHumanGodActualStats(data, multiplier);
  const sunlight = multiplier === 1.4 ? '双日强化：当前拥有2颗太阳，人间之神属性提高40%。' : multiplier === 1.25 ? '日照强化：当前拥有1颗太阳，人间之神属性提高25%。' : '获得“太阳”后，本技能提供的全部属性将受到日照强化。';
  return { name:cfg.name, level, maxLevel:cfg.maxLevel, description:cfg.description, currentEffects:[
    `力量：+${stats.strength}`, `防御：+${stats.defense}`, `最大生命：+${stats.maxHpBonus}`,
    `移动速度：+${percentText(stats.moveSpeedBonus)}`, `攻击速度：+${percentText(stats.attackSpeedBonus)}`, `伤害减免：+${percentText(stats.damageReduction)}`, sunlight
  ], mechanics:[data.desc, sunlight], milestones:milestones(cfg,level), nextLevelPreview:nextPreview(cfg,level,data,cfg.levels[level]||null), progress:`${level}/${cfg.maxLevel}` };
}

export function getSkillDetailData(skillId,context={}){
  const cfg=getLaserEyesConfigForMode(SKILLS[skillId],context.scene?.runMode); if(!cfg) return null;
  const owned=context.scene?.playerData?.skills?.find(s=>s.id===skillId)||context.skill||{level:1};
  const level=Math.max(1,Math.min(cfg.maxLevel||1,owned.level||1));
  if(skillId===NINEFOLD_DAO_ID) return cultivationDetail(cfg,level,context);
  if(skillId===ALCHEMY_ID) return alchemyDetail(cfg,level,context);
  if(skillId==='human_god') return humanGodDetail(cfg,level,context);
  if(skillId==='sword_wave') return swordDetail(cfg,level,context);
  if(skillId==='sword_tomb') return tombDetail(cfg,level,context);
  const data=cfg.levels?.[level-1]||{};
  const next=cfg.levels?.[level]||null;
  const displayData={...data};
  if(displayData.manaCost===undefined&&cfg.manaCost!==undefined) displayData.manaCost=cfg.manaCost;
  const currentEffects=linesFromData(displayData);
  const mechanics=[data.desc||cfg.description];
  if(skillId==='instant_step'){
    const seconds=instantStepCooldown(context.scene,data)/1000;
    mechanics[0]='先计算通用冷却缩减，最终冷却不低于0.5秒。';
    mechanics.push(level>=3?'至少2影，额外攻速达100%时召出3影。':'默认1影，额外攻速达50%召2影，达100%召3影。');
    currentEffects.splice(0,currentEffects.length,
      `每影${data.attacksPerAfterimage}击，每击为普攻的${Math.round(data.damageRatio*100)}%`,
      `每10%额外攻速增加1%闪避，最多${Math.round(data.convertDodgeCap*100)}%`,
      `基础冷却${data.cooldownMs/1000}秒，减冷却后${seconds}秒`);
    if(level>=6)currentEffects.push('每影首次造成伤害再减0.4秒，单轮最多减1.2秒');
  }
  return { name:cfg.name,level,maxLevel:cfg.maxLevel||1,description:cfg.description,currentEffects:currentEffects.length?currentEffects:[data.desc||cfg.description],mechanics,milestones:milestones(cfg,level),nextLevelPreview:nextPreview(cfg,level,data,next),progress:`${level}/${cfg.maxLevel||1}` };
}
function nextSoulThreshold(souls){ const next=SOUL_THRESHOLDS.find(value=>value>souls); return next===undefined?null:next; }
function swordDetail(cfg,level,{scene}={}){
  const sys=scene?.skillSystem; const data=sys?.getData?.('sword_wave',level)||cfg.levels[level-1]; const snapshot=sys?getSwordFlowReadSnapshot(sys):{}; const stats=sys?mainSwordStatsReadOnly(sys,data,snapshot):{}; const st=stats.state||snapshot||{}; const nextNeed=nextSoulThreshold(st.effectiveSouls||0);
  return { name:cfg.name,level,maxLevel:cfg.maxLevel,description:cfg.description,currentEffects:[`当前品质：${QUALITY_NAMES[stats.quality]||'普通'}`,`当前魂魄进度：${Math.floor(st.effectiveSouls||0)}/${nextNeed??SOUL_THRESHOLDS.at(-1)}`,`下一品质所需魂魄：${nextNeed??'已达到最高品质'}`,`当前伤害：${stats.damage??data.damage}`,`当前伤害倍率：${numberText((stats.damage||data.damage)/(data.damage||1))}倍`,`当前飞行速度倍率：${numberText(stats.speed||1)}倍`,`当前攻击间隔：${secondsText(stats.intervalMs??data.attackIntervalMs)}`,`剑匣剑体继承倍率：${numberText(sheathScale(stats.bodySize||1))}倍`,`剑匣剑光继承倍率：${numberText(sheathScale(stats.glowSize||1))}倍`,`当前额外暴击率：${percentText(stats.critChance||0)}`,`当前额外暴击伤害：${percentText(stats.critMultiplierBonus||0)}`,`当前神话名额归属：${MYTHIC_NAMES[st.mythicOwner]||'无'}`,`当前是否进入神话全敌连斩：${stats.mythic?'是':'否'}`,`当前火魂数量：${stats.fireSoul||0}`,`当前毒魂数量：${stats.poisonSoul||0}`],mechanics:['神话金剑与同级普通剑等大。每把金剑依次追击出手时在场的敌人，剑尖刺中才造成伤害，剑光不扩大判定范围，每个目标每轮最多命中一次。'],milestones:milestones(cfg,level),nextLevelPreview:nextPreview(cfg,level,data,cfg.levels[level]||null),progress:`${level}/${cfg.maxLevel}` };
}
function tombDetail(cfg,level,{scene}={}){
  const sys=scene?.skillSystem; const st=sys?getSwordFlowReadSnapshot(sys):{}; const data=sys?.getData?.('sword_tomb',level)||cfg.levels[level-1]; const stats=sys?tombStatsReadOnly(sys,data,st):{}; const executeRatio=data.executeRatio||0; const eliteExecuteRatio=executeRatio*0.6;
  return { name:cfg.name,level,maxLevel:cfg.maxLevel,description:cfg.description,currentEffects:[`当前总魂魄：${Math.floor(st.totalSouls||0)}`,`当前有效魂魄：${Math.floor(st.effectiveSouls||0)}`,`当前斩杀线：${percentText(executeRatio)}`,`当前精英斩杀线：${percentText(eliteExecuteRatio)}`,`Boss斩杀规则：不受百分比直接斩杀，改为承受3.2倍魂斩伤害`,`当前魂斩伤害：${stats.damage??data.damage}`,`当前魂斩间隔：${secondsText(stats.intervalMs??data.intervalMs)}`,`魂斩攻击范围：${data.range}`,`当前火魂数量：${st.affinities?.fire||0}`,`当前毒魂数量：${st.affinities?.poison||0}`,`魂魄提纯：${level>=6?'已解锁':'未解锁'}`,`火魂和毒魂附加效果：${level>=6?'已解锁':'未解锁'}`,`当前封神进度：${Math.floor(st.effectiveSouls||0)}/${SOUL_THRESHOLDS[3]}`,`当前神话名额归属：${MYTHIC_NAMES[st.mythicOwner]||'无'}`,...(st.mythicOwner===SWORD_MYTHIC.TOMB?[`万魂剑域：已形成，环绕剑${domainBladeCount(st.effectiveSouls)}柄`,`剑刃触敌伤害：${domainDamage(stats.damage,st)}`]:['万魂剑域：未形成'])],mechanics:['神话剑冢以金线连接魂斩目标。环绕剑随有效魂魄从5柄增至10柄。',`剑刃触敌才造成剑域伤害，同一敌人受到剑域伤害的最短间隔为${DOMAIN_HIT_MS/1000}秒。`],milestones:milestones(cfg,level),nextLevelPreview:nextPreview(cfg,level,data,cfg.levels[level]||null),progress:`${level}/${cfg.maxLevel}` };
}
export function validateSkillDetailContent(){
  const problems=[];
  Object.entries(SKILLS).forEach(([id,cfg])=>{
    if(!cfg.description||(id!=='white_dwarf'&&BLOCKED.some(text=>cfg.description.includes(text)))) problems.push(`${id}:description`);
    for(let level=1;level<=(cfg.maxLevel||1);level+=1){
      const detail=getSkillDetailData(id,{skill:{id,level}});
      const current=(detail?.currentEffects||[]).join(' ');
      if(!current||!/\d/.test(current)) problems.push(`${id}:level${level}:currentEffects`);
      if(detail?.milestones?.length!==3||detail.milestones.some(item=>!item.text||BLOCKED.some(text=>item.text.includes(text)))) problems.push(`${id}:level${level}:milestones`);
      if(level<(cfg.maxLevel||1)){
        const preview=(detail?.nextLevelPreview||[]).join(' ');
        if(!preview||preview.includes('已达到最高等级')||!/[\d是否全部]/.test(preview)) problems.push(`${id}:level${level}:nextLevelPreview`);
      }
    }
  });
  return [...new Set(problems)];
}

export function getSkillSelectionPreview(skillId,level=1,runMode=null){
  const cfg=getLaserEyesConfigForMode(SKILLS[skillId],runMode);
  if(!cfg)return null;
  level=Math.max(1,Math.min(cfg.maxLevel||1,level));
  const raw=cfg.levels?.[level-1]||{},previous=cfg.levels?.[level-2]||{};
  const data={...raw};
  if(data.manaCost===undefined&&cfg.manaCost!==undefined)data.manaCost=cfg.manaCost;
  if(!cfg.passive&&data.cooldownMs===undefined&&Number.isFinite(cfg.cooldownMs)&&cfg.cooldownMs<999000)data.cooldownMs=cfg.cooldownMs;
  if(data.cooldownMs>=999000)delete data.cooldownMs;
  const changes=level>1?diff(previous,raw):[];
  if(level>1&&!changes.length&&raw.desc&&raw.desc!==previous.desc)changes.push(raw.desc);
  return {level,maxLevel:cfg.maxLevel||1,description:cfg.description||raw.desc||'',effect:raw.desc||'',
    parameters:linesFromData(data),changes,milestones:milestones(cfg,level),passive:!!cfg.passive};
}
