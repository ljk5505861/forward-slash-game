import { ENEMIES } from '../config/enemies.js';
import { createEnemyStatusIndicators, updateEnemyStatusIndicators, ENEMY_UI_LAYOUT } from '../ui/EnemyStatusIndicators.js';

const enemyTop=enemy=>enemy.y-enemy.height/2;

// Atlas cells are ordered left-to-right. Similar enemies share a silhouette.
const PIXEL_FRAMES = {
  grunt:1, armored_guard:2, charger:3, archer:4, bomber:5, healer:6, elite:7,
  elite_golden_guard:8, elite_gambler:9, elite_hell_envoy:9,
  hell_head:11, hell_small:3, elite_thunder_mage:9, elite_berserker:10,
  elite_war_drum_priest:6, elite_sharpshooter:4,
  foreseer_orb:11, foreseer:9, mountain_general:12, thornless_rose:13,
  uncrowned_king:14, emperor:14, abyss_apostle:15, berserker_boss:10, mid_boss:12, boss:15,
};

function attachEnemyVisual(scene, enemy, config) {
  const frame = PIXEL_FRAMES[config.id];
  if (frame === undefined || !scene.textures?.exists('cozy-combat') || !scene.add?.image) return;
  const size = Math.round(Math.max(config.height, config.width) * 1.12);
  const visual = scene.add.image(enemy.x, enemy.y, 'cozy-combat', frame)
    .setDisplaySize(size, size)
    .setOrigin(0.5, 1 - config.height / 2 / size);
  enemy.visual = visual;
  const scale = visual.scaleX;
  const syncVisual = () => {
    if (!visual.active) return;
    visual.setPosition(enemy.x, enemy.y).setAlpha(enemy.alpha)
      .setVisible(enemy.active && enemy.visible).setRotation(enemy.rotation)
      .setScale(scale * enemy.scaleX, scale * enemy.scaleY)
      .setFlipX(scene.player?.x > enemy.x);
    if (visual.depth !== enemy.depth + 0.5) visual.setDepth(enemy.depth + 0.5);
    // Preserve legacy charge/rage colors as a backdrop instead of hiding them.
    enemy.isFilled = enemy.fillColor !== enemy.baseColor;
    enemy.isStroked = enemy.isFilled;
  };
  scene.events.on('postupdate', syncVisual);
  enemy.once('destroy', () => {
    scene.events.off('postupdate', syncVisual);
    if (visual.active) visual.destroy();
  });
  syncVisual();
}

export default function createEnemy(scene, config, x, groundTopY) {
  const enemy = scene.add.rectangle(x, groundTopY - config.height / 2, config.width, config.height, config.color, 1).setStrokeStyle(6, config.stroke, 1).setDepth(20);
  scene.physics.add.existing(enemy); enemy.body.setAllowGravity(false); enemy.body.setImmovable(true); enemy.body.setSize(config.bodyWidth || Math.round(config.width * 0.86), config.bodyHeight || Math.round(config.height * 0.92)); enemy.body.setOffset((config.width - enemy.body.width) / 2, config.height - enemy.body.height);
  const baseConfig=ENEMIES[config.id]||config;
  const specialDamageScale=(config.damage||1)/(baseConfig.damage||1);
  const normalDamageMultiplier=scene.runMode==='normal'?0.5:1;
  const scaledSpecialDamage=value=>value===undefined?undefined:Math.max(1,Math.round(value*specialDamageScale))*normalDamageMultiplier;
  Object.assign(enemy, {
    enemyId:config.id,
    name:config.name,
    kind:config.kind,
    isBoss:config.kind === 'boss',
    isMidBoss:config.bossType === 'mid',
    isFinalBoss:config.bossType === 'final' || (config.kind === 'boss' && config.id === 'boss'),
    isElite:config.kind === 'elite',
    behavior:config.behavior,
    speed:config.speed||0,
    defense:config.defense||0,
    damageReduction:config.damageReduction||0,
    baseColor:config.color,
    isDefeated:false,
    hp:config.hp,
    maxHp:config.hp,
    damage:config.damage*normalDamageMultiplier,
    chargeDamage:scaledSpecialDamage(config.chargeDamage),
    bombDamage:scaledSpecialDamage(config.bombDamage),
    slamDamage:scaledSpecialDamage(config.slamDamage),
    healAmount:config.healAmount,
    preferredRange:config.preferredRange,
    chargeTriggerRange:config.chargeTriggerRange,
    chargeWindupMs:config.chargeWindupMs,
    chargeCooldownMs:config.chargeCooldownMs,
    chargeRecoveryMs:config.chargeRecoveryMs,
    chargeSpeed:config.chargeSpeed,
    bombWarningMs:config.bombWarningMs,
    attackIntervalMs:config.attackIntervalMs,
    baseAttackIntervalMs:config.attackIntervalMs,
    attackRange:config.attackRange,
    nextAttackAt:0,
    lockedAttackTarget:null,
    enraged:false,
    burnTick:null,
    poisonChainPrisonUntil:0,
    level:config.level||1,
  });
  const top=enemyTop(enemy);
  enemy.hpBarBg = scene.add.rectangle(x, top-ENEMY_UI_LAYOUT.hpBarOffsetY, config.width, 8, 0x221111).setDepth(21);
  enemy.hpBar = scene.add.rectangle(x - config.width / 2, top-ENEMY_UI_LAYOUT.hpBarOffsetY, config.width, 8, 0xff4444).setOrigin(0, 0.5).setDepth(22);
  enemy.nameText = scene.add.text(x, top-ENEMY_UI_LAYOUT.nameOffsetY, config.name, { fontFamily:'Arial', fontSize:'18px', color:'#fff', stroke:'#000', strokeThickness:3 }).setOrigin(0.5).setDepth(22);
  enemy.levelText = scene.add.text(x, top-ENEMY_UI_LAYOUT.levelOffsetY, `Lv.${enemy.level}`, { fontFamily:'Arial', fontSize:'15px', color:'#dbeafe', stroke:'#000', strokeThickness:3 }).setOrigin(0.5).setDepth(22);
  createEnemyStatusIndicators(scene, enemy);
  attachEnemyVisual(scene, enemy, config);
  return enemy;
}
export function syncEnemyUi(enemy) { if (!enemy?.active) return; const w = enemy.width; const top=enemyTop(enemy); enemy.hpBarBg?.setPosition(enemy.x, top-ENEMY_UI_LAYOUT.hpBarOffsetY); enemy.hpBar?.setPosition(enemy.x - w / 2, top-ENEMY_UI_LAYOUT.hpBarOffsetY).setDisplaySize(w * Math.max(0, enemy.hp / enemy.maxHp), 8); enemy.nameText?.setPosition(enemy.x, top-ENEMY_UI_LAYOUT.nameOffsetY); enemy.levelText?.setPosition(enemy.x, top-ENEMY_UI_LAYOUT.levelOffsetY); const status=enemy.scene?.statusEffects; updateEnemyStatusIndicators(enemy, status?.getStackCount?.(enemy,'BURN')||0, status?.getStackCount?.(enemy,'POISON')||0); }
