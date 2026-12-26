import { SKILLS } from '../config/skills.js';
import { getLaserEyesConfigForMode } from '../skills/handlers/SuperheroFlowSkills.js';
import { getRarity } from '../config/rarities.js';
import { ARTIFACTS } from '../config/artifacts.js';
import { PROFESSIONS } from '../config/professions.js';
import { getSkillSelectionPreview } from './skillDetailContent.js';
import { skillMilestoneText } from '../systems/UpgradeSystem.js';

export const SELECTION_ICON_STYLE=Object.freeze({colors:[0xff6533,0x66ccff,0x42c978,0xd8b4ff,0xffd166,0x58d7ff]});
export const resolveSelectionMode=(options=[],explicitMode=null)=>explicitMode||(options?.some(option=>option.artifactId||option.kind==='artifact'||option.type==='fallback')?'icon':'card');
const text=(value,fallback='')=>(value===0?'0':(value==null?fallback:String(value)));
const lines=value=>Array.isArray(value)?value.map(item=>text(item)).filter(Boolean):text(value).split('\n').filter(Boolean);
const unique=(items=[])=>[...new Set(items.map(item=>text(item).trim()).filter(Boolean))];
const seconds=ms=>`${Number.isInteger(ms/1000)?ms/1000:(ms/1000).toFixed(1)} 秒`;
const cooldownText=(skill={},levelData={})=>{ if(skill.id==='instant_step')return ''; if(skill.passive||skill.targetType==='passive'||(levelData.cooldownMs??skill.cooldownMs)>=999000) return '持续生效'; const ms=levelData.cooldownMs??skill.cooldownMs; return ms?`冷却：${seconds(ms)}`:'持续生效'; };
const meaningfulKeys=['新增','传播','穿透','击退','护盾','治疗','召唤','连锁','暴击','状态','扩散','爆炸','次数','数量','额外释放','重复命中','全部','返回','跳转'];
export const isMeaningfulMilestoneChange=(changeText='')=>meaningfulKeys.some(key=>text(changeText).includes(key));
export const extractMilestoneChanges=(skill={},fromLevel=0)=>{ const max=skill.maxLevel||skill.levels?.length||0,out=[]; for(let level=Math.max(1,fromLevel+1);level<=max;level+=1){ const data=skill.levels?.[level-1]; const explicit=lines(data?.milestoneText||data?.milestones); const inferred=explicit.length?explicit:(data?.milestone===false?[]:lines(data?.changes).filter(isMeaningfulMilestoneChange)); unique(inferred).forEach(change=>out.push(`Lv.${level}：${change.replace(/^新增：?/,'')}`)); } return out; };
const attrLabels={attack_15:['攻击强化','属性升级','攻击力 +15%'],hp_20:['生命强化','属性升级','最大生命 +20'],as_10:['速度强化','属性升级','攻击速度 +10%'],skill_15:['技能强化','属性升级','技能伤害 +15%'],cdr_8:['冷却强化','属性升级','冷却缩减 +8%'],crit_5:['暴击强化','属性升级','暴击率 +5%']};
const choiceSummaries = {
  fireball: '火球追击最近的敌人并附加灼烧',
  healing: '永久提高防御',
  poison_cloud: '毒针贯穿前方敌人并使其中毒',
  sword_wave: '召出飞剑自动斩击敌人',
  shadow_fist: '提高攻击速度和闪避率',
  spirit_wolves: '召唤两只灵狼协助战斗',
  spirit_bird: '灵鸟治疗生命比例最低的友方',
  spirit_slime: '灵泥附着自身或召唤物提供强化',
  fire_seed: '火种分裂并给敌人叠加灼烧',
  burn_burst: '投出燃烧弹，持续灼烧区域内的敌人',
  solar_flame: '太阳持续灼烧敌人并强化火种',
  sword_sheath: '温养飞剑，出匣后贯穿敌阵',
  sword_tomb: '魂斩残血敌人，吸魂强化剑术',
  giant_force: '增加力量，力量还会提高生命上限',
  spinning_blade: '普攻发出贯穿冲击波，触碰敌人时造成伤害',
  bloodthirst: '直接物理伤害可以吸血',
  last_stand: '提高物理伤害、暴击率和暴击伤害',
  thorn_armor: '受击时按防御对攻击者造成反伤',
  guardian_shield: '获得护盾，破碎后自动充能',
  traceless: '提高闪避率，闪避时回复生命',
  phantom_step: '闪避后生成自动攻击的残影',
  instant_step: '攻速提升闪避，瞬身可减冷却，最低0.5秒',
  myriad_afterimage: '常驻残影可复制普攻或已有技能',
  parasitic_gu: '寄生蛊叠毒并吸收毒伤来分裂',
  poison_chain: '毒链施毒并禁锢普通和精英敌人',
  poison_king: '毒王撕咬上毒，吸收毒伤成长',
  lightning_enchant: '青雷周期性强化武器攻击',
  lightning_mark: '武器命中叠加雷印，叠满引发雷爆',
  lightning_tribulation: '每轮武器攻击命中后降下雷电',
  gravity_crush: '在密集敌群上方落下重力柱',
  gravity_reversal: '将敌群拉向空中再重重摔落',
  gravity_orb: '引力弹爆炸并拉动附近敌人',
  black_hole: '黑洞牵引并持续伤害敌人',
  neutron_star: '周期性发射单体脉冲并横扫敌群',
  white_dwarf: '星体环绕减伤并撞击敌人',
  super_speed: '提高移动速度和攻击速度',
  laser_eyes: '持续发射贯穿敌人的光束',
  freezing_breath: '喷出寒气，冻结普通和精英敌人',
  human_god: '持续强化力量、防御、生命和速度',
  ninefold_dao: '自动积累修为，突破修仙境界',
  alchemy: '收集击杀材料炼丹，回复生命和法力',
  sky_covering_palm: '向密集敌群拍下巨掌',
  soul_destroying_needle: '飞针重创威胁最高的敌人',
  mantra_heavenly_book: '自动施放真言，可随时切换',
  charged_slam: '连续普攻后震击目标周围的敌人',
  kinetic_release: '移动、普攻和闪避蓄满动能后释放冲击波',
  spell_tide: '每施放三次主动技能，缩短主动技能冷却',
  powered_armor: '提高生命上限、防御和减伤',
  shoulder_missile: '发射导弹轰击密集的敌群',
  overload_core: '普攻和施法充能，过载时普攻追加能量炮',
};
function choiceEffect(id,d){
  const pct=value=>Math.round(value*10000)/100+'%';
  switch(id){
    case 'healing':return `永久提高${d.defense}点防御${d.damageReduction?'，并获得'+pct(d.damageReduction)+'伤害减免':''}。`;
    case 'giant_force':return `基础力量增加${d.strength}点${d.bonusStrength?'，额外力量增加'+d.bonusStrength+'点':''}，每点总力量增加${d.hpPerStrength}点最大生命，体型随力量增大。${d.attackRangeMultiplier?'普攻范围增加'+pct(d.attackRangeMultiplier)+'。':''}`;
    case 'fireball':return `发射${d.shots}颗火球，每颗造成${d.damage}点伤害，灼烧每跳造成${d.burnDamage}点伤害。`;
    case 'poison_cloud':return `毒针最多命中${d.maxHits}名敌人，造成${d.damage}点伤害，中毒每跳造成${d.poisonDamage}点伤害。`;
    case 'fire_seed':return `火种命中造成${d.damage}点伤害，分裂为${d.splitCount}颗小火种，每颗造成${d.splitDamage}点伤害。`;
    case 'burn_burst':return `燃烧区域持续${d.durationMs/1000}秒，每${d.intervalMs/1000}秒造成${d.zoneDamage}点伤害，爆发伤害${d.burstDamage}点。`;
    case 'solar_flame':return `太阳持续照射，每${d.intervalMs/1000}秒造成${d.damage}点法系伤害。`;
    case 'sword_wave':case 'sword_sheath':return d.desc+`基础伤害${d.damage}点。`;
    case 'sword_tomb':return `每${d.intervalMs/1000}秒发动魂斩，伤害${d.damage}点，斩杀线${pct(d.executeRatio)}。击杀后吸收魂魄。`;
    case 'spirit_slime':return `伴生时玩家属性提高${pct(d.playerBonusRatio)}。附身${d.attachCount}只召唤物时，召唤物威力提高${pct(d.summonPowerBonus)}，最大生命提高${pct(d.summonMaxHpBonus)}。`;
    case 'parasitic_gu':return `寄生蛊生命${d.hp}点，每次攻击造成${d.attackDamage}点伤害并叠加${d.poisonStacks}层毒，只能靠毒伤回血。`;
    case 'poison_king':return `毒王生命${d.hp}点，撕咬造成${d.biteDamage}点伤害并施加${d.poisonStacks}层中毒。`;
    case 'gravity_crush':return `重力柱造成${d.damage}点范围魔法伤害。`;
    case 'gravity_reversal':return `使敌群升空并悬停${d.hoverDurationMs/1000}秒，坠落造成${d.landingDamage}点伤害。`;
    case 'gravity_orb':return `引力弹命中造成${d.impactDamage}点伤害，爆炸造成${d.blastDamage}点伤害。`;
    case 'black_hole':return `黑洞吸引敌人，每${d.tickIntervalMs/1000}秒造成${d.tickDamage}点伤害，核心伤害为${d.coreDamageMultiplier}倍。`;
    case 'neutron_star':return `每轮发射${d.singlePulseCount}次单体脉冲，每次造成${d.singlePulseDamage}点伤害，横扫伤害${d.sweepDamage}点。`;
    case 'white_dwarf':return `常驻减伤${pct(d.damageReduction)}，护体减伤${pct(d.guardReduction)}，护体每${d.guardRechargeMs/1000}秒恢复。接触伤害${d.contactDamage}点。`;
    case 'sky_covering_palm':case 'soul_destroying_needle':return d.desc+`基础伤害${d.damage}点。`;
    case 'mantra_heavenly_book':return `六种真言可切换，共用${d.cooldownMs/1000}秒冷却。生恢复${pct(d.lifeRatio)}生命，灵恢复${pct(d.spiritRatio)}法力，斩造成${d.slashDamage}点伤害。`;
    case 'powered_armor':return `最大生命增加${d.maxHpBonus}点，防御增加${d.defenseBonus}点${d.damageReduction?'，减伤'+pct(d.damageReduction):''}。`;
    case 'shoulder_missile':return `向密集敌群发射${d.missileCount}枚导弹，单枚基础伤害${d.damage}点，爆炸半径${d.radius}。`;
    case 'overload_core':return `普攻或主动施法充能，达到${d.threshold}点后过载${d.durationMs/1000}秒，攻速提高${pct(d.attackSpeedBonus)}，移速提高${pct(d.moveSpeedBonus)}，普攻追加${pct(d.energyCannonDamageRatio)}伤害的能量炮。`;
    default:return d.desc;
  }
}

export function formatSkillSelectionOption(option={},playerData={},runMode=null){
  const skill=getLaserEyesConfigForMode(option.skillId?SKILLS[option.skillId]:null,runMode);
  const isCopyChoice=option.type==='myriadCopySkill';
  if(!skill&&isCopyChoice){ const title=lines(option.title)[0]||'普通攻击'; const currentMark=title.includes('（当前）'); const details=lines(option.title).slice(1); return {...option,kind:'skill',title,subtitle:currentMark?'当前':'普通攻击',iconText:title[0]||'普',iconColor:0xd8ccff,rarity:'普通攻击',rarityId:'COMMON',rarityColor:0x5278c8,levelText:currentMark?'当前':'可复制',optionLines:[currentMark?'当前':'普通攻击','可复制'],detailLines:unique([title,...details,'锁定玩家普通攻击供残影复制']),confirmText:''}; }
  if(!skill){ const fallback=attrLabels[option.id]||[text(option.title,'属性提升').split('\n')[0]||'属性提升','属性升级',lines(option.title).slice(1).join(' / ')||'属性提升']; return {...option,kind:'attribute',title:fallback[0],subtitle:fallback[1],iconText:fallback[0][0],rarity:'属性',rarityColor:0x62e883,levelText:'',optionLines:[fallback[1]],detailLines:[fallback[0],fallback[2]],confirmText:''}; }
  const owned=(playerData.skills||[]).find(item=>item.id===skill.id),current=owned?.level||0;
  const target=isCopyChoice?Math.max(1,current):(option.type==='skillLevel'?Math.min(skill.maxLevel||current+1,current+1):1);
  const data=skill.levels?.[Math.max(0,target-1)]||skill.levels?.[0]||{},rarity=getRarity(skill.rarity)||{};
  const action=isCopyChoice?'复制':option.type==='skillLevel'?'升级':'获得';
  const milestoneRows=[3,6,9].map(level=>({
    level, text:skillMilestoneText(skill,level),
    active:current>=level,
    activatesNow:!isCopyChoice&&option.type==='skillLevel'&&current<level&&target>=level
  })).filter(row=>row.text);
  const milestoneLines=milestoneRows.map(row=>`${target>=row.level?'◆':'◇'} Lv.${row.level}：${row.text}${row.activatesNow?'（本次激活）':''}`);
  const displayTitle=isCopyChoice?(lines(option.title)[0]||skill.name||option.skillId||'未知技能'):(skill.name||option.skillId||'未知技能');
  const currentMark=isCopyChoice&&displayTitle.includes('（当前）');
  const preview=getSkillSelectionPreview(skill.id,target,runMode);
  // Neutron star embeds a future-level preview in desc; the structured milestone block owns it.
  const effectDescription=skill.id==='neutron_star' ? text(data.desc).split('Lv3同目标第二发加成')[0].trim() : data.desc;
  const detail=unique([displayTitle,isCopyChoice?`锁定当前 Lv.${target} 的实际技能效果供残影复制`:action,effectDescription||skill.description,cooldownText(skill,data),...milestoneLines]);
  return {...option,kind:'skill',choiceEffect:choiceEffect(skill.id,data),choiceSummary:choiceSummaries[skill.id],title:displayTitle,subtitle:currentMark?'当前':(rarity.name||skill.rarity||'普通'),iconText:skill.short||skill.name?.[0]||'技',iconColor:skill.color,rarity:rarity.name||skill.rarity||'普通',rarityId:skill.rarity,rarityColor:rarity.color||0x5278c8,rarityUiColor:rarity.uiColor,levelText:isCopyChoice?(currentMark?'当前':`Lv.${target}`):option.type==='skillLevel'?`Lv.${current} → Lv.${target}`:'获得',optionLines:[currentMark?'当前':(rarity.name||skill.rarity||'普通'),isCopyChoice?`Lv.${target}`:option.type==='skillLevel'?`Lv.${current} → Lv.${target}`:'获得'],detailLines:detail,purposeLines:unique([skill.description||data.desc]),effectLines:unique([isCopyChoice?`锁定当前 Lv.${target} 的实际技能效果供残影复制`:'',effectDescription,cooldownText(skill,data)]).filter(line=>line!==(skill.description||data.desc)),milestoneRows,preview,targetLevel:target,currentLevel:current,confirmText:''};
}
export function formatArtifactSelectionOption(option={}){
  if(option.type==='fallback'){ const titleLines=lines(option.title||'保底奖励'),name=titleLines[0].split('｜')[0]; return {...option,kind:'artifact',title:name,detailLines:[name,...titleLines.slice(1)],iconFrame:option.id,levelText:'',confirmText:''}; }
  const artifact=ARTIFACTS[option.artifactId];
  const name=artifact?.name||option.title||'遗物',effect=artifact?.description||option.description||''; return {...option,kind:'artifact',title:name,detailLines:[name,effect],summaryLines:[effect],iconFrame:option.artifactId,levelText:'',confirmText:''};
}
const bonusText=(bonuses={})=>unique([bonuses.attackMultiplier?`基础伤害 +${Math.round((bonuses.attackMultiplier-1)*100)}%`:'',bonuses.maxHp?`最大生命 +${bonuses.maxHp}`:'',bonuses.skillDamageMultiplier?`技能伤害 +${Math.round(bonuses.skillDamageMultiplier*100)}%`:'',bonuses.cooldownReduction?`冷却缩减 +${Math.round(bonuses.cooldownReduction*100)}%`:'',bonuses.attackSpeedMultiplier?`攻击速度 +${Math.round(bonuses.attackSpeedMultiplier*100)}%`:'',bonuses.critChance?`暴击率 +${Math.round(bonuses.critChance*100)}%`:'']).join('，');
export function formatProfessionSelectionOption(id){ const profession=typeof id==='string'?PROFESSIONS[id]:id||{}; return {...profession,kind:'profession',title:profession.name||profession.id||'未知职业',subtitle:profession.base?'二阶职业':'一阶职业',iconText:(profession.name||'?')[0],iconColor:profession.color,optionLines:[profession.base?'二阶职业':'一阶职业'],detailLines:[profession.name||profession.id||'未知职业',profession.base?`方向：${PROFESSIONS[profession.base]?.name||profession.base}`:'选择职业不会改变当前武器和普通攻击',profession.mechanic||profession.description||'职业效果',profession.description||''],confirmText:''}; }
export class SelectionState{ constructor(){this.reset();} reset(){this.selectedIndex=-1;this.selectedOption=null;this.confirmed=false;this.isOpen=false;} open(){this.reset();this.isOpen=true;} select(index,option){ if(!this.isOpen||this.confirmed) return false; this.selectedIndex=index;this.selectedOption=option;return true;} selectOrConfirm(index,option,callback){ if(!this.isOpen||this.confirmed) return 'locked'; if(this.selectedIndex===index){this.confirmed=true;const result=callback?.(this.selectedOption,index);if(result===false){this.confirmed=false;return 'rejected';}return 'confirmed';}this.selectedIndex=index;this.selectedOption=option;return 'selected';} confirm(callback){if(!this.isOpen||this.confirmed||this.selectedIndex<0)return false;this.confirmed=true;callback?.(this.selectedOption,this.selectedIndex);return true;} close(){this.reset();} }
