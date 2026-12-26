import { playerHitTextY } from '../ui/PlayerHealthBar.js';
import { getEnemyAttackDelay, isGravityReversalControlled } from './EnemyGravityControl.js';
import { isEnemyFrozen } from './EnemyColdControl.js';
import { CombatEvents } from '../core/CombatEvents.js';
import { getWeapon } from '../config/weapons.js';
import { syncEnemyUi } from '../entities/createEnemy.js';
import { TAGS } from '../config/tags.js';
import { mergeTags } from '../utils/tagUtils.js';
import { StatusEffects } from './StatusEffectSystem.js';
import { destroyEnemyStatusIndicators } from '../ui/EnemyStatusIndicators.js';
import { TUNING } from '../config/tuning.js';
import { splitHellHead } from '../enemies/behaviors/HellEnvoyBehavior.js';
import { abyssDamageMultiplier, claimAbyssVictory } from '../enemies/behaviors/AbyssApostleBehavior.js';
import { MOUNTAIN_GENERAL_TUNING, THORNLESS_ROSE_TUNING, UNCROWNED_KING_TUNING, FORESEER_TUNING, ABYSS_APOSTLE_TUNING } from '../config/enemies.js';
import { getEffectiveAttack, getEffectiveDefense, getEffectiveDamageReduction, getEffectiveCritMultiplier, sumRuntimeBonuses } from '../config/balance.js';
const Phaser = globalThis.Phaser || { Math:{ Distance:{ Between:(x1,y1,x2,y2)=>Math.hypot(x2-x1,y2-y1) } } };

const BEHAVIOR_ATTACKERS = new Set(['abyssApostle', 'emperor', 'foreseer', 'foreseerOrb', 'uncrownedKing', 'thornlessRose', 'mountainGeneral', 'goldenHallGuard', 'hellEnvoy', 'eliteBerserker', 'shieldGuard', 'meat', 'charger', 'archer', 'bomber', 'healer', 'midBoss', 'berserkerBoss']);
const RANGED_ATTACKERS = new Set(['archer','bomber','foreseer','foreseerOrb']);
export const NORMAL_ENEMY_ATTACK_SOURCES = new Set(['enemyMelee','archerArrow','healerFallback','meatMelee','doctorMelee',
  'masterMelee','shieldGuardMelee','warDrumMelee','eliteBerserkerMelee','hellEnvoyMelee',
  'goldenGuardThrust','goldenGuardHeavyThrust','mountainGeneralPunch','thornlessRoseStab',
  'uncrownedKingStab','foreseerBeam','foreseerOrbBeam','emperorSword','abyssTentacle']);
const NON_LIFESTEAL_SOURCES = new Set(['burn','poison','burn_burst','reflect','shield_break','afterimage']);
const NON_DIRECT_PLAYER_DAMAGE_TYPES = new Set(['dot','ground','environment','burn','poison','bomb']);
const sumBonuses = sumRuntimeBonuses;
const PHYSICAL_DAMAGE_TAKEN_BONUS_CAP = 1;
export const MIN_PLAYER_ATTACK_INTERVAL_MS = 180;
export const PLAYER_BASE_ATTACK_RECOVERY_MS = 500;
export const NORMAL_ATTACK_KNOCKBACK_DURATION_MS = 440;
export const NORMAL_MODE_KNOCKBACK_DURATION_MS = 500;
export const NORMAL_ATTACK_KNOCKBACK_LIFT_PX = 24;
export const ATTACK_RECOVERY_RATIO = 0.25;
export const ENEMY_LANDING_STUN_MS = 200;
export const TEST_ENEMY_LANDING_STUN_MS = 100;
export const isAttackRecovering = (entity,time=entity?.scene?.getGameplayTime?.()??0) => !!entity && (entity.attackRecoveryUntil||0)>time;
export const isEnemyLandingStunned = (enemy,time=enemy?.scene?.getGameplayTime?.()??0) => !!enemy && (enemy.landingRecoveryUntil||0)>time;
export const BOSS_KNOCKBACK_MULTIPLIER = 0.8;
export const bossKnockbackDistance = TUNING.combat?.bossKnockbackDistance ?? 10;
const BOSS_SKILL_STATES = new Set(['windup','slamWind','charge','jump','jumping','skillActive','recovery','cool']);
export const FRONTLINE_SWITCH_THRESHOLD = 18;
export const isUncrownedShadowActive = (enemy,time) => enemy?.behavior==='uncrownedKing'&&enemy.uncrownedShadowUntil>time;
export const isBossUsingSkill = (enemy,time=enemy?.scene?.getGameplayTime?.()||0) => enemy?.behavior==='uncrownedKing'&&['shadow','shadowAttackWindup','shadowAttackRecovery'].includes(enemy.behaviorState)?isUncrownedShadowActive(enemy,time):['mountainGeneral','thornlessRose','uncrownedKing','foreseer','abyssApostle'].includes(enemy?.behavior)?!!enemy.bossSkillKnockbackImmune:!!(enemy?.isBoss && (enemy.casting || enemy.charging || enemy.dashing || enemy.jumping || enemy.skillActive || enemy.isCasting || enemy.isCharging || enemy.isDashing || enemy.isJumping || BOSS_SKILL_STATES.has(enemy.attackState) || BOSS_SKILL_STATES.has(enemy.behaviorState)));
const isDirectEnemyAttack=(enemy,meta={})=>{
  if(!enemy||meta.directAttack===false) return false;
  if(meta.directAttack===true) return true;
  const source=meta.source||'';
  const attackType=meta.attackType||source;
  return !NON_DIRECT_PLAYER_DAMAGE_TYPES.has(source)
    &&!NON_DIRECT_PLAYER_DAMAGE_TYPES.has(attackType);
};

export default class CombatSystem {
  constructor(scene){ this.scene=scene; this.nextPlayerAttackAt=0; this.playerAttackRecoveryUntil=0; this.lastHealthRegenAt=scene.getGameplayTime?.()??0; this.healthRegenRemainder=0; this.lifeStealRemainder=0; this.knockbackTargets=new Set(); this.ensureBuildRuntime(); }
  ensureBuildRuntime(){ const p=this.scene.playerData; p.dodgeChance??=0; p.heavyHitEvery??=0; p.heavyHitCounter??=0; p.heavyHitMultiplier??=1.8; p.heavyHitLifeSteal??=0; p.nextAttackIsHeavy??=false; p.attackDamageBonuses??={}; p.normalAttackDamageBonuses??={}; p.heavyHitDamageBonuses??={}; p.attackSpeedMultiplierBonuses??={}; p.lifeStealBonuses??={}; p.heavyHitLifeStealBonuses??={}; p.defenseBonuses??={}; p.damageReductionBonuses??={}; p.healingReceivedMultiplierBonuses??={}; p.moveSpeedMultiplierBonuses??={}; p.dodgeChanceBonuses??={}; p.afterimageDamageBonuses??={}; }
  reset(){ this.pendingEnemyAttacks?.splice(0); this.pendingEnemyAttacks=null; this.nextPlayerAttackAt=0; this.playerAttackRecoveryUntil=0; this.lastHealthRegenAt=this.scene.getGameplayTime?.()??0; this.healthRegenRemainder=0; this.lifeStealRemainder=0; this.clearAllKnockbacks(); this.scene.enemies?.forEach(e=>{ e.lockedAttackTarget=null; e.attackRecoveryUntil=0; }); const p=this.scene.playerData; if(p){ p.heavyHitCounter=0; p.nextAttackIsHeavy=false; ['combat_temporary','combat_runtime'].forEach(key=>{ delete p.defenseBonuses?.[key]; delete p.damageReductionBonuses?.[key]; delete p.healingReceivedMultiplierBonuses?.[key]; }); } }
  shiftTimers(pausedDuration, pausedAt){ if(this.lastHealthRegenAt<=pausedAt)this.lastHealthRegenAt+=pausedDuration; for(const key of ['nextPlayerAttackAt','playerAttackRecoveryUntil']) if(this[key]>pausedAt) this[key]+=pausedDuration; this.scene.enemies?.forEach(e=>{ if(!e.isDefeated) for(const key of ['nextAttackAt','attackRecoveryUntil','landingRecoveryUntil']) if(e[key]>pausedAt) e[key]+=pausedDuration; }); }
  healWithRemainder(amount,field,source){
    const s=this.scene,p=s.playerData;
    if(p.hp<=0||p.hp>=p.maxHp||amount<=0){ this[field]=0; return {requested:0,healed:0}; }
    const multiplier=Math.max(0,1+sumBonuses(p.healingReceivedMultiplierBonuses));
    this[field]=(this[field]||0)+amount*multiplier;
    const requested=Math.floor(this[field]+1e-8);
    this[field]=Math.max(0,this[field]-requested);
    if(requested<=0)return {requested:0,healed:0};
    const healed=s.healPlayer?.(requested,source,{healingMultiplierApplied:true})||0;
    if(healed<=0||p.hp>=p.maxHp)this[field]=0;
    return {requested,healed};
  }
  updateHealthRegen(time=this.scene.getGameplayTime?.()??0){
    const s=this.scene,p=s.playerData,stage=s.stageSystem;
    const elapsed=Math.max(0,time-this.lastHealthRegenAt);this.lastHealthRegenAt=time;
    const beforeShop=stage?.flowState==='GROUP_COMBAT'&&stage.isBossPrepGroup?.()
      &&stage.currentWave>=stage.wavesPerGroup()&&stage.waveSpawnFinished
      &&!stage.waveQueue?.length&&stage.activeEnemyCount()===0;
    const rate=Math.max(0,(Number(p.healthRegenPerSecond)||0)+sumBonuses(p.healthRegenPerSecondBonuses));
    if(s.runMode!=='normal'||s.isGameplayPaused?.()||p.hp<=0||p.hp>=p.maxHp||rate<=0||s.skillSystem?.passiveState?.lastStand?.active
      ||beforeShop||stage?.flowState==='SHOP'||s.pendingShop||s.shopSystem?.currentShopReason){
      this.healthRegenRemainder=0;return 0;
    }
    return elapsed>0?this.healWithRemainder(rate*elapsed/1000,'healthRegenRemainder','regeneration').healed:0;
  }
  isPlayerAttackRecovering(time=this.scene.getGameplayTime?.()??0){ return this.playerAttackRecoveryUntil>time; }
  startEnemyAttackRecovery(enemy,time=this.scene.getGameplayTime?.()??0,baseDuration=null){
    if(this.scene.runMode!=='normal'||!enemy||enemy.active===false||enemy.isDefeated) return 0;
    const interval=getEnemyAttackDelay(enemy,enemy.attackIntervalMs,time);
    // Authored normal-attack recovery retains its base duration; new recovery uses one quarter of the cycle.
    const duration=baseDuration===null?interval*ATTACK_RECOVERY_RATIO:
      Math.min(interval,Math.max(0,baseDuration)*interval/(enemy.baseAttackIntervalMs||enemy.attackIntervalMs||interval));
    enemy.attackRecoveryUntil=time+duration;
    enemy.body?.setVelocityX?.(0);
    return duration;
  }
  update(time){
    const s=this.scene; this.updateHealthRegen(time);
    if(s.isGameplayPaused?.()||s.playerData.hp<=0) return;
    const enemies=s.targeting.all(),weapon=getWeapon(s.playerData.weaponId);
    const range=weapon.attackRange*(1+sumBonuses(s.playerData.attackRangeMultiplierBonuses));
    const target=s.targeting.nearestAhead(range),releases=[];
    this.pendingEnemyAttacks=s.runMode==='normal'?releases:null;
    try {
      if(s.runMode==='normal') {
        // Run the actual release checks before either side's basic hit can interrupt them.
        this.collectingEnemyAttacks=true;
        try {
          enemies.forEach(e=>this.updateEnemyAttack(e,time));
          s.enemyBehaviors?.update(time);
        } finally { this.collectingEnemyAttacks=false; }
        if(this.pendingEnemyAttacks!==releases) return; // A callback reset/ended the run.
      }
      if(s.isGameplayPaused?.()||s.playerData.hp<=0) return;
      if(target&&s.targeting.valid(target)&&time>=this.nextPlayerAttackAt&&!this.isPlayerAttackRecovering(time)) {
        const interval=this.getPlayerAttackInterval(weapon);
        const recovery=s.runMode==='normal'?this.getPlayerAttackRecoveryDuration():0;
        this.nextPlayerAttackAt=time+Math.max(interval,recovery);
        if(s.runMode==='normal'){ this.playerAttackRecoveryUntil=time+recovery; s.player?.body?.setVelocityX?.(0); }
        this.prepareHeavyHit(); this.performAttack(target,weapon);
      }
      for(const hit of releases) {
        if(s.isGameplayPaused?.()||s.playerData.hp<=0) break;
        // The strike was already released while alive/in range. New knockback cannot retract it.
        this.damageAttackTarget(hit.target,hit.amount,hit.meta,true);
      }
      if(s.runMode!=='normal') enemies.forEach(e=>this.updateEnemyAttack(e,time));
    } finally { this.pendingEnemyAttacks=null; this.collectingEnemyAttacks=false; }
  }
  prepareHeavyHit(){ const p=this.scene.playerData; const every=Math.max(0,Math.floor(p.heavyHitEvery||0)); p.nextAttackIsHeavy=false; if(every<=0) return false; p.heavyHitCounter=(p.heavyHitCounter||0)+1; if(p.heavyHitCounter<every) return false; p.heavyHitCounter=0; p.nextAttackIsHeavy=true; return true; }
  consumeHeavyHit(){ const p=this.scene.playerData; const heavy=!!p.nextAttackIsHeavy; p.nextAttackIsHeavy=false; return heavy; }
  getPlayerAttackSpeedMultiplier(){ const p=this.scene.playerData; return Math.max(0.2,(p.attackSpeedMultiplier||1)+sumBonuses(p.attackSpeedMultiplierBonuses)); }
  // Normal-mode player recovery has its own half-second opening baseline, independent of enemy recovery.
  getPlayerAttackRecoveryDuration(){ return PLAYER_BASE_ATTACK_RECOVERY_MS/this.getPlayerAttackSpeedMultiplier(); }
  getPlayerAttackInterval(weapon){ const interval=weapon.attackIntervalMs/this.getPlayerAttackSpeedMultiplier(); return Math.max(MIN_PLAYER_ATTACK_INTERVAL_MS, interval); }
  performAttack(target, weapon){ return this.performDefaultAttack(target, weapon); }
  attackDamageFactors(weapon, heavy=false){ const s=this.scene,p=s.playerData; const professionMult=s.professionSystem?.getDamageMultiplier?.({ type:'normalAttack' })||1; const attackBonus=1+sumBonuses(p.attackDamageBonuses)+(heavy?0:sumBonuses(p.normalAttackDamageBonuses)); const heavyDamageBonus=heavy?1+sumBonuses(p.heavyHitDamageBonuses):1; const heavyMult=heavy?Math.max(1,(p.heavyHitMultiplier||1)*heavyDamageBonus):1; const baseAttack=getEffectiveAttack(p); const nonCritBaseDamage=Math.round(baseAttack*weapon.damageMultiplier*attackBonus*heavyMult); return { professionMult, nonCritBaseDamage }; }
  calcNonCritAttackBaseDamage(weapon, heavyOverride=false){ return this.attackDamageFactors(weapon,!!heavyOverride).nonCritBaseDamage; }
  calcAttackDamage(weapon, heavyOverride=null, physical=true){ const s=this.scene,p=s.playerData; const heavy=heavyOverride ?? this.consumeHeavyHit(); const factors=this.attackDamageFactors(weapon,heavy); const crit=Math.random()<Math.max(0,Math.min(0.95,(p.critChance||0)+(physical?sumBonuses(p.physicalCritChanceBonuses):0))); const critMult=crit?getEffectiveCritMultiplier(p,{physical}):1; const baseBeforeProfession=Math.round(factors.nonCritBaseDamage*critMult); return { crit, critResolved:true, heavy, professionMult:factors.professionMult, baseBeforeProfession, nonCritBaseDamage:factors.nonCritBaseDamage, damage:Math.round(baseBeforeProfession*factors.professionMult) }; }
  applyAttackDamage(enemy, result, tags=['physical'], extra={}){ const s=this.scene; const sourceTags=mergeTags([TAGS.NORMAL_ATTACK], tags, result.heavy?[TAGS.HEAVY_HIT]:[]); const hpBefore=Math.max(0,Number(enemy?.hp)||0); const damaged=this.damageEnemy(enemy,result.damage,{ source:'attack', damageKind:result.heavy?'heavyHit':'normalAttack', heavyHit:result.heavy, tags:sourceTags, canTriggerArtifacts:true, allowLifeSteal:true, professionMultiplier:result.professionMult, baseAmountBeforeProfession:result.baseBeforeProfession, critResolved:true, crit:result.crit, professionApplied:true, ...extra }); const actualDamage=Math.max(0,hpBefore-Math.max(0,Number(enemy?.hp)||0)); if(!damaged) return; s.professionSystem?.onDirectHit?.({ enemy, source:'attack', baseDamage:result.baseBeforeProfession }); if(result.heavy) s.eventBus.emit(CombatEvents.PLAYER_HEAVY_HIT,{ enemy, damage:result.damage, tags:sourceTags }); s.eventBus.emit(CombatEvents.PLAYER_HIT,{ enemy, damage:result.damage, actualDamage, crit:result.crit, heavyHit:result.heavy, forcedCrit:false, tags:sourceTags, source:'attack' }); }
  emitAttackResolved(payload={}){ this.scene.eventBus.emit(CombatEvents.PLAYER_ATTACK_RESOLVED,{ ...payload, source:'attackResolved' }); }
  performDefaultAttack(enemy, weapon){ const s=this.scene; if(!s.targeting.valid(enemy)) return; const heavy=this.consumeHeavyHit(); const baseDamage=this.calcNonCritAttackBaseDamage(weapon,heavy); s.eventBus.emit(CombatEvents.PLAYER_ATTACK,{ enemy, weapon, baseDamage }); this.applyAttackDamage(enemy,this.calcAttackDamage(weapon,heavy),['physical',TAGS.MELEE],{knockback:weapon.knockback}); this.emitAttackResolved({ enemy, targets:[enemy], weapon, baseDamage, profile:null, heavy }); }
  snapshotBurnBeforeDeath(enemy){
    const effects=this.scene.statusEffects?.getEffects?.(enemy,StatusEffects.BURN)||[];
    if(!effects.length) return null;
    const now=this.scene.getGameplayTime?.()||0;
    const primary=[...effects].sort((a,b)=>(b.stacks||1)-(a.stacks||1)||((b.expiresAt||now)-now)-((a.expiresAt||now)-now)||((a.id||0)-(b.id||0)))[0];
    const spreadDepths=effects.map(effect=>effect.eternalSpreadDepth).filter(Number.isFinite);
    return {
      stacks:effects.reduce((sum,e)=>sum+(e.stacks||1),0),
      value:primary?.value||0,
      intervalMs:primary?.intervalMs||0,
      damageMultiplier:primary?.damageMultiplier||1,
      baseDamageMultiplierWithoutProfession:primary?.baseDamageMultiplierWithoutProfession||primary?.damageMultiplier||1,
      professionMultiplier:primary?.professionMultiplier||1,
      professionApplied:!!primary?.professionApplied,
      eternalSpreadDepth:spreadDepths.length?Math.max(...spreadDepths):0
    };
  }
  damageEnemy(enemy, amount, meta={}){ if(!this.scene.targeting.valid(enemy)) return false; if(!this.scene.targeting.isEnemyFullyInsideViewport(enemy)) return false; if(isUncrownedShadowActive(enemy,this.scene.getGameplayTime?.()||0)) return false; const resolved=meta.damageAlreadyResolved===true; const physical=!resolved&&(meta.tags||[]).includes('physical'); let work=resolved?Math.round(amount):(physical?Math.round(amount*(1+sumBonuses(this.scene.playerData?.physicalDamageBonuses))):amount); const critChance=Math.max(0,Math.min(0.95,(this.scene.playerData?.critChance||0)+(meta.bonusCritChance||0)+(physical?sumBonuses(this.scene.playerData?.physicalCritChanceBonuses):0))); const physicalCritBonus=physical?(sumBonuses(this.scene.playerData?.physicalCritChanceBonuses)+sumBonuses(this.scene.playerData?.physicalCritMultiplierBonuses)):0; const canCrit=!resolved&&(!!meta.canCrit||physicalCritBonus>0); const crit=resolved?false:(meta.critResolved?!!meta.crit:(canCrit && Math.random()<critChance)); const critMultiplier=getEffectiveCritMultiplier(this.scene.playerData,{physical,bonusCritMultiplier:meta.bonusCritMultiplier}); const critAmount=resolved?work:(meta.critResolved?work:(crit?Math.round(work*critMultiplier):work)); const professionApplied=meta.professionApplied===true; const generalProfessionMult=professionApplied?(Number.isFinite(Number(meta.professionMultiplier))?Number(meta.professionMultiplier):1):(resolved?1:(this.scene.professionSystem?.getGeneralDamageMultiplier?.({ type:meta.source==='skill'?'activeSkill':meta.source, damaging:true, tags:meta.tags||[] })||1)); const targetProfessionMult=this.scene.professionSystem?.getTargetDamageMultiplier?.(enemy)||1; const professionMult=generalProfessionMult*targetProfessionMult; const baseBeforeProfession=Math.max(0, Math.round(meta.baseAmountBeforeProfession ?? (meta.professionApplied && professionMult>0 ? critAmount/professionMult : critAmount))); const boosted=resolved?Math.round(work*targetProfessionMult):(professionApplied?Math.round(critAmount*targetProfessionMult):Math.round(critAmount*professionMult)); const physicalTakenBonus=physical?Math.max(0,Math.min(PHYSICAL_DAMAGE_TAKEN_BONUS_CAP,sumBonuses(enemy.physicalDamageTakenBonuses))):0; const physicalTakenMultiplier=1+physicalTakenBonus; const enemyReduction=resolved?0:Math.max(0,Math.min(0.95,enemy.damageReduction||0)); const critIgnore=physical&&crit?sumBonuses(this.scene.playerData?.physicalCritDefenseIgnoreBonuses):0; const explicitIgnore=Number(meta.defenseIgnore||0); const ignore=resolved?0:Math.max(0,Math.min(.9,critIgnore+explicitIgnore)); const flatPenetration=this.scene.runMode==='normal'&&physical?Math.max(0,(Number(this.scene.playerData.armorPenetration)||0)+sumBonuses(this.scene.playerData.armorPenetrationBonuses)):0; const effectiveDefense=resolved?0:Math.max(0,(enemy.defense||0)*(1-ignore)-flatPenetration); const reducedBeforeTaken=Math.max(0, Math.round(boosted*(1-enemyReduction)-effectiveDefense)); const baseReducedBeforeTaken=Math.max(0, Math.round(baseBeforeProfession*(1-enemyReduction)-effectiveDefense)); let reduced=resolved?Math.max(0,Math.round(boosted)):Math.max(0,Math.round(reducedBeforeTaken*physicalTakenMultiplier)); if(physical&&crit) reduced=Math.round(reduced*(1+sumBonuses(this.scene.playerData?.physicalCritFinalMultiplierBonuses)));  const bloodMultiplier=this.scene.runMode==='normal'?abyssDamageMultiplier(enemy,this.scene.getGameplayTime?.()||0):1; reduced=Math.round(reduced*bloodMultiplier); const baseReduced=resolved?reduced:Math.max(0,Math.round(baseReducedBeforeTaken*physicalTakenMultiplier*bloodMultiplier)); const hpBefore=enemy.hp, professionImpact={x:enemy.x,y:enemy.y,target:enemy}; enemy.hp=Math.max(0, enemy.hp-reduced); const actualDamage=hpBefore-enemy.hp; const actualWithoutProfession=Math.min(hpBefore,baseReduced); const professionBonus=professionMult>1 ? Math.min(actualDamage, Math.max(0, actualDamage-actualWithoutProfession)) : 0; if(actualDamage>0){ const damageTextX=(enemy.nameText?.x ?? enemy.x)+((enemy._damageTextOffsetToggle=!enemy._damageTextOffsetToggle)?-4:4); const damageTextY=enemy.nameText?.y ?? enemy.y-100;
      const jidao=physical && crit && ['attack','normalAttack','skill'].includes(meta.source) && this.scene.skillSystem?.passiveState?.jidaoView;
      if(jidao) jidao.hit(enemy,actualDamage,damageTextY);
      else this.scene.floatText(damageTextX, damageTextY+(meta.damageTextOffsetY??0), `-${actualDamage}`, meta.damageTextColor||(meta.source==='burn'?'#ff8a33':meta.source==='poison'?'#63ff72':crit?'#ffcc33':'#fff'));
      syncEnemyUi(enemy); this.scene.eventBus.emit(CombatEvents.ENEMY_HIT,{ enemy, damage:actualDamage, professionBonusDamage:professionBonus, crit, ...meta }); if(crit) this.scene.eventBus.emit(CombatEvents.PLAYER_CRIT,{ enemy, damage:actualDamage, forcedCrit:false, source:meta.source, skillId:meta.skillId }); if(!meta.noKnockback&&(meta.applyKnockback||meta.source==='attack'||meta.source==='normalAttack')) this.applyKnockback(enemy, meta); this.applyLifeSteal(actualDamage, meta); this.scene.professionSystem?.onDamageDealt?.(actualDamage,meta); this.scene.professionSystem?.applySummonSplash?.(professionImpact,actualDamage,meta); } else syncEnemyUi(enemy); if(enemy.hp<=0){
      if(meta.burnSnapshotBeforeDeath===undefined) meta.burnSnapshotBeforeDeath=this.snapshotBurnBeforeDeath(enemy);
      if(meta.burnStacksBeforeDeath===undefined) meta.burnStacksBeforeDeath=meta.burnSnapshotBeforeDeath?.stacks ?? (this.scene.statusEffects?.getStackCount?.(enemy,StatusEffects.BURN)||0);
      if(meta.poisonStacksBeforeDeath===undefined) meta.poisonStacksBeforeDeath=this.scene.statusEffects?.getStackCount?.(enemy,StatusEffects.POISON)||0;
    } if(enemy.hp<=0) this.handleDeathReactions(enemy, meta); if(enemy.hp<=0) this.killEnemy(enemy, meta); return actualDamage > 0; }
  clearKnockback(enemy){ if(!enemy) return; enemy.knockbackTween?.stop?.(); enemy.knockbackTween?.remove?.(); enemy.knockbackTween=null; enemy.isKnockbackActive=false; enemy.knockbackUntil=0; enemy.landingRecoveryUntil=0; delete enemy.knockbackGroundY; this.knockbackTargets?.delete?.(enemy); }
  pauseKnockbacks(){ this.knockbackTargets?.forEach(enemy=>{ if(enemy?.isKnockbackActive) enemy.knockbackTween?.pause?.(); }); }
  resumeKnockbacks(){ this.knockbackTargets?.forEach(enemy=>{ if(enemy?.isKnockbackActive) enemy.knockbackTween?.resume?.(); }); }
  clearAllKnockbacks(){ [...(this.knockbackTargets||[])].forEach(enemy=>this.clearKnockback(enemy)); this.scene.enemies?.forEach(enemy=>{ enemy.landingRecoveryUntil=0; }); this.knockbackTargets?.clear?.(); }
  applyKnockback(enemy, meta={}){ if(!enemy?.body||enemy.isDefeated||isGravityReversalControlled(enemy)) return false; const base=meta.knockback ?? 0; if(base<=0) return false; if(this.scene.runMode==='normal'&&enemy.behavior==='emperor'){ this.clearKnockback(enemy); return false; } if(isBossUsingSkill(enemy,this.scene.getGameplayTime?.()||0)){ this.clearKnockback(enemy); return false; } const mult=enemy.isBoss?BOSS_KNOCKBACK_MULTIPLIER:(enemy.isElite?0.35:(enemy.enemyId==='armored_guard'?0.6:1)); const requestedDistance=Math.max(2,Math.round(base*mult)); const baseDistance=['mountainGeneral','thornlessRose','uncrownedKing','foreseer','abyssApostle'].includes(enemy.behavior)?requestedDistance:(enemy.isBoss?Math.min(requestedDistance,bossKnockbackDistance):requestedDistance); const dx=baseDistance*(this.scene.runMode==='normal'?2:1); const minX=enemy.width/2+8; const maxX=(this.scene.balance.stageWorldWidth||50000)-enemy.width/2-8; const startX=enemy.x; const groundY=enemy.knockbackGroundY ?? enemy.y; const direction=Math.sign(startX-(this.scene.player?.x ?? startX)) || Math.sign(enemy.body?.velocity?.x||0) || Math.sign(enemy.body?.vx||0) || (enemy.flipX?-1:1) || 1; const endX=Math.max(minX,Math.min(maxX,startX+direction*dx)); const legacyDuration=enemy.behavior==='abyssApostle'?ABYSS_APOSTLE_TUNING.knockbackDuration:enemy.behavior==='foreseer'?FORESEER_TUNING.knockbackDuration:enemy.behavior==='uncrownedKing'?UNCROWNED_KING_TUNING.knockbackDuration:enemy.behavior==='thornlessRose'?THORNLESS_ROSE_TUNING.knockbackDuration:enemy.behavior==='mountainGeneral'?MOUNTAIN_GENERAL_TUNING.knockbackDuration:NORMAL_ATTACK_KNOCKBACK_DURATION_MS; const duration=this.scene.runMode==='normal'?NORMAL_MODE_KNOCKBACK_DURATION_MS:legacyDuration; const lift=enemy.isBoss?0:NORMAL_ATTACK_KNOCKBACK_LIFT_PX; const startY=enemy.y; this.clearKnockback(enemy); enemy.knockbackGroundY=groundY; enemy.isKnockbackActive=true; this.knockbackTargets.add(enemy); enemy.knockbackUntil=(this.scene.getGameplayTime?.()??0)+duration; enemy.body?.setVelocityX?.(0); const state={ t:0 }; const sync=()=>syncEnemyUi(enemy); enemy.knockbackTween=this.scene.tweens.add({ targets:state, t:1, duration, ease:this.scene.runMode==='normal'?'Linear':'Sine.easeOut', onUpdate:()=>{ if(enemy.isDefeated||!enemy.active){ this.clearKnockback(enemy); return; } const t=Math.max(0,Math.min(1,state.t)); enemy.x=startX+(endX-startX)*t; enemy.y=startY+(groundY-startY)*t-Math.sin(Math.PI*t)*lift; enemy.body?.reset?.(enemy.x,enemy.y); enemy.body?.setVelocityX?.(0); sync(); }, onComplete:()=>{ if(enemy.isDefeated||!enemy.active){ this.clearKnockback(enemy); return; } enemy.x=endX; enemy.y=groundY; enemy.body?.reset?.(enemy.x,enemy.y); enemy.body?.setVelocityX?.(0); sync(); this.clearKnockback(enemy); if(lift>0) enemy.landingRecoveryUntil=(this.scene.getGameplayTime?.()??0)+(this.scene.runMode==='normal'?ENEMY_LANDING_STUN_MS:TEST_ENEMY_LANDING_STUN_MS); } }); return true; }
  applyLifeSteal(actualDamage, meta={}){ const s=this.scene,p=s.playerData; const source=meta.source||''; const allowed=meta.allowLifeSteal ?? ((source==='attack'||source==='skill')&&!NON_LIFESTEAL_SOURCES.has(source)); if(p.hp<=0||p.hp>=p.maxHp){ this.lifeStealRemainder=0; return 0; } if(!allowed||actualDamage<=0) return 0; const baseRate=Math.max(0,(p.lifeSteal||0)+sumBonuses(p.lifeStealBonuses)); const heavyRate=meta.heavyHit?Math.max(0,(p.heavyHitLifeSteal||0)+sumBonuses(p.heavyHitLifeStealBonuses)):0; const echoScale=meta.afterimage?Math.max(0,meta.lifeStealScale??0.25):1; const rate=(baseRate+heavyRate)*echoScale; if(rate<=0){ this.lifeStealRemainder=0; return 0; } let requested,healed; if(s.runMode==='normal'){ ({requested,healed}=this.healWithRemainder(actualDamage*rate,'lifeStealRemainder','lifeSteal')); } else { requested=Math.floor(actualDamage*rate); if(requested<=0) return 0; healed=s.healPlayer?.(requested,'lifeSteal')||0; } if(healed>0) s.eventBus.emit(CombatEvents.LIFESTEAL_TRIGGERED,{ amount:healed, requested, actualDamage, rate, source, heavyHit:!!meta.heavyHit, afterimage:!!meta.afterimage }); return healed; }
  canDodge(meta={}){ if(meta.undodgeable||meta.dodgeable===false) return false; const type=meta.attackType||meta.source||''; return !['dot','ground','environment','burn','poison'].includes(type); }
  damagePlayer(enemy, rawDamage, meta={}){
    const s=this.scene;
    if(s.isGameplayPaused?.()||s.playerData.hp<=0) return;
    const directAttack=isDirectEnemyAttack(enemy,meta);
    // A released attack is visible even if dodge, a skill or a shield prevents all HP loss.
    if(directAttack || meta.attackType==='ground' || meta.attackType==='bomb') enemy?.playAttack?.(meta.attackType);
    if(this.canDodge(meta)&&Math.random()<Math.max(0,Math.min(0.70,(s.playerData.dodgeChance||0)+sumBonuses(s.playerData.dodgeChanceBonuses)))){
      s.floatText(s.player.x,playerHitTextY(s.player,86),'闪避','#b7f7ff');
      s.eventBus.emit(CombatEvents.PLAYER_DODGED,{ enemy, rawDamage, attackType:meta.attackType||meta.source||'unknown', forced:false, directAttack, ...meta });
      return;
    }
    const totalDefense=getEffectiveDefense(s.playerData);
    const totalDamageReduction=getEffectiveDamageReduction(s.playerData);
    const base=Math.max(1,Math.round(rawDamage*(1-totalDamageReduction)-totalDefense));
    const damageTakenMultiplier=s.runMode==='normal'?1+(s.playerData.damageTakenBonus||0):1;
    const damage=Math.max(1,Math.round(base*(1-(s.playerData.temporaryDamageReduction||0))*damageTakenMultiplier));
    const intercepted=s.skillSystem?.beforePlayerDamage({ enemy, damage, rawDamage, directAttack, ...meta });
    if(intercepted?.blocked){
      const blocked=intercepted.absorbed||damage;
      s.floatText(s.player.x,playerHitTextY(s.player,92),'吞弹抵挡','#58d7ff');
      s.eventBus.emit(CombatEvents.PLAYER_DAMAGED,{
        enemy,
        damage,
        hpDamage:0,
        shieldAbsorbed:0,
        totalShieldBefore:s.playerData.shield||0,
        totalShieldAfter:s.playerData.shield||0,
        shieldDepleted:false,
        directAttack,
        skillBlocked:blocked,
        blocked:true,
        blockedBySkillId:intercepted.blockedBySkillId||'bullet_eater',
        ...meta
      });
      s.hud?.update();
      return;
    }
    const totalShieldBefore=Math.max(0,s.playerData.shield||0);
    const shieldResult=s.statusEffects?.absorbShield(damage,{ enemy, rawDamage, damage, directAttack, ...meta })||{absorbed:0,remainingDamage:damage};
    const absorbed=shieldResult.absorbed;
    let hpDmg=shieldResult.remainingDamage;
    const hpIntercept=s.skillSystem?.beforePlayerHpDamage({ enemy, damage, rawDamage, hpDamage:hpDmg, shieldAbsorbed:absorbed, directAttack, ...meta });
    if(hpIntercept){
      hpDmg=Math.max(0,Math.min(hpDmg,hpIntercept.hpDamage??hpDmg));
    }
    s.playerData.hp=Math.max(0,s.playerData.hp-hpDmg);
    // These attacks explicitly displace the player on a successful hit.
    if(['mountainGeneralSweep','thornlessRoseDash','uncrownedKingCleave','emperorKick'].includes(meta.source)&&s.playerData.hp>0&&meta.knockbackDistance>0){
      const half=(s.player.body?.width||s.player.width||0)/2;
      const direction=meta.knockbackDirection??(Math.sign(s.player.x-(enemy?.x??s.player.x+1))||-1);
      const x=Math.max(half+8,Math.min(s.balance.stageWorldWidth-half-8,s.player.x+direction*meta.knockbackDistance));
      s.player.setX(x); s.player.body?.reset?.(x,s.player.y);
    }
    const totalShieldAfter=Math.max(0,s.playerData.shield||0);
    const shieldDepleted=totalShieldBefore>0&&totalShieldAfter<=0;
    s.floatText(s.player.x,playerHitTextY(s.player,106),absorbed&&hpDmg?`盾-${absorbed} -${hpDmg}`:absorbed?`盾-${absorbed}`:`-${hpDmg}`,absorbed?'#8fd7ff':'#ff7777');
    s.eventBus.emit(CombatEvents.PLAYER_DAMAGED,{
      enemy,
      damage,
      hpDamage:hpDmg,
      shieldAbsorbed:absorbed,
      totalShieldBefore,
      totalShieldAfter,
      shieldDepleted,
      brokenShieldEffects:shieldResult.brokenEffects||[],
      directAttack,
      ...meta
    });
    if(s.playerData.hp/s.playerData.maxHp<=0.3) s.eventBus.emit(CombatEvents.PLAYER_LOW_HP,{hp:s.playerData.hp});
    s.hud?.update();
    if(s.playerData.hp<=0) s.finishRun(false);
  }
  killEnemy(enemy, meta={}){
    if(!enemy||enemy.isDefeated) return;
    const s=this.scene;
    enemy.isDefeated=true;
    const settleBoss=!(s.runMode==='normal'&&enemy.behavior==='abyssApostle')||claimAbyssVictory(enemy);
    enemy.lockedAttackTarget=null; enemy.attackRecoveryUntil=0; this.clearKnockback(enemy);
    if(['thornlessRose','uncrownedKing','foreseer','foreseerOrb','emperor','abyssApostle'].includes(enemy.behavior)) s.enemyBehaviors?.destroyEnemy?.(enemy);
    s.statusEffects?.clearTarget(enemy); destroyEnemyStatusIndicators(enemy);
    enemy.body&&(enemy.body.enable=false);
    s.enemies=s.enemies.filter(e=>e!==enemy);
    s.killCount += enemy.isBoss ? 0 : 1;
    splitHellHead(s,enemy);
    const gold=enemy.noGoldReward?0:enemy.isMidBoss?40:enemy.isElite?15:(enemy.isBoss?0:1);
    if(gold) s.awardGold?.(gold, enemy.isMidBoss?'midBoss':enemy.isElite?'eliteEnemy':'normalEnemy');
    if(s.runMode==='normal'&&!enemy.noGoldReward){
      const p=s.playerData;
      const extra=enemy.isBoss?(settleBoss?(p.bossKillGoldBonus||0):0)
        :enemy.isElite?(p.eliteKillGoldBonus||0):(p.normalKillGoldBonus||0);
      if(extra) s.awardGold?.(extra,'shopBounty');
      if(p.killGoldBonusRate>0){
        const total=(gold+extra)*p.killGoldBonusRate+(p.killGoldRemainder||0);
        const gain=Math.floor(total);
        p.killGoldRemainder=total-gain;
        if(gain) s.awardGold?.(gain,'greed');
      }
    }
    s.eventBus.emit(CombatEvents.ENEMY_KILLED,{ enemy, ...meta, canGrantGold:!enemy.noGoldReward });
    if(enemy.isBoss&&settleBoss){
      const flowBossType=enemy.flowBossType||(enemy.enemyId==='berserker_boss'?'boss1':(enemy.isMidBoss?'boss2':'boss3'));
      const bossType=enemy.isFinalBoss?'final':(enemy.isMidBoss?'mid':flowBossType);
      s.eventBus.emit(CombatEvents.BOSS_KILLED,{ enemy, bossType, flowBossType });
      s.stageSystem?.clearBossMinions?.(); s.stageSystem?.onBossKilled?.(flowBossType);
      if(enemy.isMidBoss) s.runStats?.endMidBossFight?.();
    }
    [enemy.hpBarBg, enemy.hpBar, enemy.nameText, enemy.levelText].forEach(o=>o?.destroy());
    s.tweens.add({ targets:enemy, alpha:0, duration:s.balance.enemyFadeMs, onComplete:()=>enemy.destroy() });
  }
  handleDeathReactions(enemy, meta={}){ const s=this.scene; if(enemy._deathReacted) return; enemy._deathReacted=true; const all=s.targeting.all().filter(e=>e!==enemy); if(s.statusEffects?.has(enemy,'BURN')&&!meta.noDeathExplosion){ all.filter(e=>Phaser.Math.Distance.Between(e.x,e.y,enemy.x,enemy.y)<=95).forEach(e=>this.damageEnemy(e,8,{source:'burn_burst',tags:[TAGS.FIRE,TAGS.DOT],noDeathExplosion:true})); } const spreadingPoison=s.statusEffects?.getEffects(enemy,'POISON').find(e=>e.canSpread); if(spreadingPoison&&!meta.noPoisonSpread){ const r=spreadingPoison.spreadRadius||105; all.filter(e=>Phaser.Math.Distance.Between(e.x,e.y,enemy.x,enemy.y)<=r).forEach(e=>s.statusEffects.add('POISON',e,{durationMs:spreadingPoison.spreadDurationMs||2200,intervalMs:650,value:spreadingPoison.spreadDamage||5,sourceId:'poison_spread',canSpread:false,damageMultiplier:spreadingPoison.damageMultiplier||1,baseDamageMultiplierWithoutProfession:spreadingPoison.baseDamageMultiplierWithoutProfession||spreadingPoison.damageMultiplier||1,professionMultiplier:spreadingPoison.professionMultiplier||1,professionApplied:!!spreadingPoison.professionApplied})); } }
  getPlayerAttackTarget(){ const s=this.scene; return { type:'player', get x(){ return s.player.x; }, get y(){ return s.player.y; }, isAlive:()=>s.playerData.hp>0, takeDamage:(amount,meta={})=>this.damagePlayer(meta.enemy||null,amount,meta) }; }
  getSpiritBirdAttackTarget(){ const bird=this.scene.spiritBirdRuntime?.getAttackTarget?.(); if(!bird||!bird.isAlive?.()) return null; return bird; }
  getPoisonKingAttackTarget(){ const king=this.scene.poisonKingRuntime?.getAttackTarget?.(); if(!king||!king.isAlive?.()) return null; return king; }
  getAttackableTargets(enemy, options={}){ const targets=[]; const player=this.getPlayerAttackTarget(); if(options.includePlayer!==false&&player.isAlive()) targets.push(player); const wolves=this.scene.skillSystem?.passiveState?.spiritWolves?.wolves||[]; if(options.includeSpiritWolves!==false) wolves.filter(w=>w?.isAlive?.()).forEach(w=>targets.push(w)); const king=this.getPoisonKingAttackTarget(); if(options.includePoisonKing!==false&&king?.isAlive?.()) targets.push(king); if(options.includeSpiritBird!==false){ const birds=this.scene.spiritBirdRuntime?.getAll?.()||[this.getSpiritBirdAttackTarget()]; birds.filter(b=>b?.isAlive?.()).forEach(b=>targets.push(b)); } const mantra=this.scene.skillSystem?.passiveState?.mantraHeavenlyBook?.absorb?.ally; if(options.includeMantraAlly!==false&&mantra?.isAlive?.()) targets.push(mantra); return targets; }
  isValidEnemyAttackTarget(target){ return !!target?.isAlive?.()&&target.isAlive()&&target.active!==false&&!target.isDefeated; }
  getSelectableEnemyAttackTargets(enemy, options={}){ return this.getAttackableTargets(enemy,options).filter(target=>this.isValidEnemyAttackTarget(target)); }
  getFrontmostEnemyAttackTarget(enemy, options={}){ return this.getSelectableEnemyAttackTargets(enemy,options).map((target,index)=>({target,index})).sort((a,b)=>(b.target.x-a.target.x)||((Math.hypot((enemy?.x||0)-a.target.x,(enemy?.y||0)-a.target.y))-(Math.hypot((enemy?.x||0)-b.target.x,(enemy?.y||0)-b.target.y)))||(a.index-b.index))[0]?.target||null; }
  getOrLockEnemyTarget(enemy, options={}){ if(!enemy) return null; const candidate=this.getFrontmostEnemyAttackTarget(enemy,options); const locked=enemy.lockedAttackTarget; if(!this.isValidEnemyAttackTarget(locked)){ enemy.lockedAttackTarget=candidate; return candidate; } if(!candidate){ enemy.lockedAttackTarget=null; return null; } if(candidate===locked) return locked; if(candidate.x>locked.x+FRONTLINE_SWITCH_THRESHOLD){ enemy.lockedAttackTarget=candidate; return candidate; } return locked; }
  getEnemyAttackDistance(enemy,target,melee=!RANGED_ATTACKERS.has(enemy?.behavior)){
    const dx=(enemy?.x||0)-target.x,dy=(enemy?.y||0)-target.y;
    return this.scene.runMode==='normal'&&melee&&target.type==='player'?Math.abs(dx):Math.hypot(dx,dy);
  }
  chooseEnemyAttackTarget(enemy, range=enemy?.attackRange||0, options={}){ const target=this.getOrLockEnemyTarget(enemy,options); if(!target?.isAlive?.()) return null; return this.getEnemyAttackDistance(enemy,target,options.melee)<=range?target:null; }
  damageAttackTarget(target, amount, meta={},released=false){
    if(!released&&(isGravityReversalControlled(meta.enemy)||isEnemyFrozen(meta.enemy,this.scene.getGameplayTime?.()||0))) return 0;
    if(!target?.isAlive?.()) return 0;
    if(this.collectingEnemyAttacks&&this.pendingEnemyAttacks&&meta.attackType==='melee'&&NORMAL_ENEMY_ATTACK_SOURCES.has(meta.source)) {
      this.pendingEnemyAttacks.push({target,amount,meta:{...meta}});
      return 0;
    }
    // Emperor's kick uses the wolves' existing queued slide, not an additional instant displacement.
    const displaces=['mountainGeneralSweep','thornlessRoseDash','uncrownedKingCleave','emperorKick'].includes(meta.source)&&target.type!=='player'
      &&!(meta.source==='emperorKick'&&target.type==='spiritWolf');
    // Save runtime identity before takeDamage can replace or clear a getter-only target.
    const entity=displaces?(target.type==='poison_king'?this.scene.poisonKingRuntime?.get?.():target):null;
    const before=target.hp ?? (target.type==='player'?this.scene.playerData.hp:0);
    if(target.type!=='player') meta.enemy?.playAttack?.(meta.attackType,target.x);
    target.takeDamage(amount,{singleTarget:true,...meta,targetType:target.type});
    const after=target.hp ?? (target.type==='player'?this.scene.playerData.hp:before);
    const damage=Math.max(0,before-after);
    if(damage>0&&entity&&meta.enemy?.active!==false&&!meta.enemy?.isDefeated
      &&this.isValidEnemyAttackTarget(target)&&!this.scene.isGameplayPaused?.()
      &&(meta.source!=='emperorKick'||target.type==='poison_king'||this.getAttackableTargets(meta.enemy).includes(target))
      &&(target.type!=='poison_king'||this.scene.poisonKingRuntime?.get?.()===entity))
      this.knockbackEnemyAttackTarget(target,meta,entity);
    return damage;
  }
  knockbackEnemyAttackTarget(target,meta,entity){
    if(!entity)return;
    const oldX=target.x,half=(entity.view?.width||entity.width||0)/2;
    const x=Math.max(half+8,Math.min(this.scene.balance.stageWorldWidth-half-8,oldX+meta.knockbackDirection*meta.knockbackDistance));
    const delta=x-oldX;
    if(typeof entity.x==='number')entity.x=x;
    const visuals=new Set([entity.view,entity.hpBarBg,entity.hpBar?.container||entity.hpBar,entity.domain,...(entity.visual?.nodes||[])]);
    visuals.forEach(view=>{ if(!view||view.active===false||!Number.isFinite(view.x))return; if(view.setX)view.setX(view.x+delta); else view.x+=delta; });
    entity.body?.reset?.(x,entity.y??target.y);
  }
  damageTargetsInRadius(x,y,radius,amount,meta={},options={}){ return this.getAttackableTargets(meta.enemy,options).filter(target=>target.isAlive?.()&&Math.hypot(target.x-x,target.y-y)<=radius).map(target=>({ target, damage:this.damageAttackTarget(target,amount,{...meta,singleTarget:false,targetType:target.type}) })); }
  updateEnemyAttack(enemy,time){ const s=this.scene; if(!s.targeting.valid(enemy)||enemy.isKnockbackActive||isEnemyLandingStunned(enemy,time)||isAttackRecovering(enemy,time)||isGravityReversalControlled(enemy)||isEnemyFrozen(enemy,time)) { if(isEnemyFrozen(enemy,time)) enemy.body?.setVelocityX?.(0); return; } if(BEHAVIOR_ATTACKERS.has(enemy.behavior)) return; if(enemy.isBoss && !enemy.enraged && enemy.hp <= enemy.maxHp/2){ enemy.enraged=true; enemy.attackIntervalMs=enemy.enragedAttackIntervalMs; s.hud?.setStatus('Boss 半血狂暴：攻击速度提升！'); } const target=this.chooseEnemyAttackTarget(enemy,enemy.attackRange); if(!target) return; if(time < enemy.nextAttackAt) return; enemy.nextAttackAt=time+getEnemyAttackDelay(enemy,enemy.attackIntervalMs,time); this.startEnemyAttackRecovery(enemy,time); this.damageAttackTarget(target, enemy.damage, { enemy, source:'enemyMelee', attackType:'melee', dodgeable:true, singleTarget:true }); }
}
