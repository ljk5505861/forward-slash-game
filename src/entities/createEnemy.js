import { roster } from './enemyArt.js';
import { attachEnemyMotion } from './enemyMotion.js';
import { attachMotion } from './duelMotion.js';
import { ENEMIES } from '../config/enemies.js';
import { createEnemyStatusIndicators, updateEnemyStatusIndicators, ENEMY_UI_LAYOUT } from '../ui/EnemyStatusIndicators.js';

const enemyTop=enemy=>enemy.y+enemy.height/2-(enemy.artHeight??enemy.height);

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
  const modern=scene.runMode==='normal' && roster[config.id] && scene.textures.createCanvas;
  const animate = modern ? attachEnemyMotion(scene,enemy) :
    config.id==='grunt' ? attachMotion(scene,enemy,'grunt') : null;
  const scale = visual.scaleX;
  // Single-frame enemies lean into a strike, or recoil on a ranged hit.
  // Only the sprite moves. Targeting, hitboxes and UI keep their world position.
  let contactAt=-Infinity, direction=0;
  if(!animate) enemy.playAttack=type=>{
    contactAt=scene.getGameplayTime();
    const facing=scene.player.x>enemy.x?1:-1;
    direction=(type==='projectile'||type==='spell'||type==='ground'||type==='bomb')?-facing:facing;
  };
  let lastX=enemy.x, lastY=enemy.y, lastVelocity=0, lastSpeed=1, lastRemainder=0;
  const syncVisual = (_time, delta) => {
    if (!visual.active) return;
    const world=scene.physics?.world, body=enemy.body;
    const speed=scene.getGameSpeed?.() ?? 1;
    const velocity=body?.velocity?.x || 0;
    const behavior=speed>1 && config.kind==='normal' ? scene.enemyBehaviors?.items?.get(enemy) : null;
    const walking=config.kind==='normal' && speed>1 && world?.fixedStep && !world.isPaused
      && !scene.isGameplayPaused?.() && enemy.active && enemy.visible && !enemy.isDefeated
      && enemy.fillColor===enemy.baseColor && enemy.alpha===1 && enemy.rotation===0
      && enemy.scaleX===1 && enemy.scaleY===1 && body?.enable && body.moves
      && velocity!==0 && body.velocity.y===0 && !body.blocked.left && !body.blocked.right
      && !enemy.isKnockbackActive && !enemy.gravityPull && !enemy.gravityReversalState
      && !enemy.isCharging && !enemy.isDashing && !enemy.isCasting
      && (!behavior?.state || behavior.state==='idle') && !behavior?.target && Number.isFinite(delta);
    let x=enemy.x;
    if (walking && lastSpeed===speed && lastVelocity===velocity && lastY===enemy.y) {
      // Phaser 4.1 World keeps the unconsumed real time in _elapsed.
      // Interpolate one fixed step behind the committed body, in display space only.
      const stepMs=1000/world.fps*world.timeScale;
      const stepDistance=velocity/world.fps;
      const steps=Math.round((lastRemainder+delta-world._elapsed)/stepMs);
      const expected=stepDistance*steps;
      // A reset, collider, changed velocity or direct position write must snap.
      if (steps>=0 && Math.abs(enemy.x-lastX-expected)<1e-6
        && Math.abs(body.position.x-body.prevFrame.x-expected)<1e-6) {
        const fraction=Math.max(0,Math.min(1,world._elapsed/stepMs));
        const interpolated=enemy.x-stepDistance*(1-fraction);
        // Starting or resuming a walk must never move the art backwards.
        x=velocity>0?Math.max(visual.x,interpolated):Math.min(visual.x,interpolated);
      }
    }
    if (config.kind==='normal' && enemy.active && !enemy.isDefeated && (speed>1 || lastSpeed>1)) {
      positionEnemyUi(enemy,x);
      enemy.statusIndicatorContainer?.setPosition(x-enemy.width/2,enemyTop(enemy)-ENEMY_UI_LAYOUT.statusRowOffsetY);
    }
    lastX=enemy.x; lastY=enemy.y; lastVelocity=walking?velocity:0;
    lastSpeed=speed; lastRemainder=world?._elapsed ?? 0;
    visual.setPosition(x, enemy.y).setAlpha(enemy.alpha)
      .setVisible(enemy.active && enemy.visible).setRotation(enemy.rotation)
      .setScale(scale * enemy.scaleX, scale * enemy.scaleY)
      .setFlipX(scene.player?.x > enemy.x);
    if(animate) animate();
    else if(direction){
      const age=scene.getGameplayTime()-contactAt;
      if(age>=180) direction=0;
      else {
        const amount=direction*(1-age/180)**2;
        visual.setPosition(x+amount*Math.min(14,size*0.14),enemy.y)
          .setRotation(enemy.rotation+amount*0.21);
      }
    }
    const striking=modern && /^(close|attack|thrust|fire|kick)/.test(visual.frame.name);
    const depth=enemy.depth+(striking?1.25:0.5);
    if (visual.depth !== depth) visual.setDepth(depth);
    // Preserve legacy charge/rage colors as a backdrop instead of hiding them.
    enemy.isFilled = !modern && enemy.fillColor !== enemy.baseColor;
    enemy.isStroked = enemy.isFilled;
  };
  scene.events.on('postupdate', syncVisual);
  enemy.once('destroy', () => {
    scene.events.off('postupdate', syncVisual);
    if(!animate) delete enemy.playAttack;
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
  attachEnemyVisual(scene, enemy, config);
  const top=enemyTop(enemy);
  enemy.hpBarBg = scene.add.rectangle(x, top-ENEMY_UI_LAYOUT.hpBarOffsetY, config.width, 8, 0x221111).setDepth(21);
  enemy.hpBar = scene.add.rectangle(x - config.width / 2, top-ENEMY_UI_LAYOUT.hpBarOffsetY, config.width, 8, 0xff4444).setOrigin(0, 0.5).setDepth(22);
  enemy.nameText = scene.add.text(x, top-ENEMY_UI_LAYOUT.nameOffsetY, config.name, { fontFamily:'Arial', fontSize:'18px', color:'#fff', stroke:'#000', strokeThickness:3 }).setOrigin(0.5).setDepth(22);
  enemy.levelText = scene.add.text(x, top-ENEMY_UI_LAYOUT.levelOffsetY, `Lv.${enemy.level}`, { fontFamily:'Arial', fontSize:'15px', color:'#dbeafe', stroke:'#000', strokeThickness:3 }).setOrigin(0.5).setDepth(22);
  createEnemyStatusIndicators(scene, enemy);
  return enemy;
}
function positionEnemyUi(enemy,x) {
  const top=enemyTop(enemy);
  enemy.hpBarBg?.setPosition(x,top-ENEMY_UI_LAYOUT.hpBarOffsetY);
  enemy.hpBar?.setPosition(x-enemy.width/2,top-ENEMY_UI_LAYOUT.hpBarOffsetY);
  enemy.nameText?.setPosition(x,top-ENEMY_UI_LAYOUT.nameOffsetY);
  enemy.levelText?.setPosition(x,top-ENEMY_UI_LAYOUT.levelOffsetY);
}
export function syncEnemyUi(enemy) {
  if (!enemy?.active) return;
  positionEnemyUi(enemy,enemy.x);
  enemy.hpBar?.setDisplaySize(enemy.width * Math.max(0,enemy.hp/enemy.maxHp),8);
  const status=enemy.scene?.statusEffects;
  updateEnemyStatusIndicators(enemy,status?.getStackCount?.(enemy,'BURN')||0,status?.getStackCount?.(enemy,'POISON')||0);
}
