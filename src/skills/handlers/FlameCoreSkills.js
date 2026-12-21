import { chest } from '../../systems/FireEffects.js';
import { hasRelic } from '../../config/artifacts.js';
import { SKILLS } from '../../config/skills.js';
import { TAGS } from '../../config/tags.js';
import { StatusEffects } from '../../systems/StatusEffectSystem.js';

export const SOLAR_FLAME_VERTICAL_OFFSET = 230;
const SOLAR_FLAME_SECONDARY_OFFSET_X = 110;
const SOLAR_FLAME_SECONDARY_OFFSET_Y = 36;
export function syncSolarFlameAttachedVisuals(system){ const s=system.scene, st=system.passiveState.solarFlame; if(!s?.player||!st?.visuals?.length) return; st.visuals[0]?.setPosition?.(s.player.x,s.player.y-SOLAR_FLAME_VERTICAL_OFFSET); st.visuals[1]?.setPosition?.(s.player.x+SOLAR_FLAME_SECONDARY_OFFSET_X,s.player.y-SOLAR_FLAME_VERTICAL_OFFSET-SOLAR_FLAME_SECONDARY_OFFSET_Y); }
const MAGIC_TAGS=[TAGS.MAGIC,TAGS.SPELL,TAGS.FIRE,TAGS.BUILD_FIRE];
const levels=(values,build,milestones={})=>values.map((value,index)=>({ ...build(value,index+1), ...(milestones[index+1]?{milestoneText:milestones[index+1]}:{}) }));
const burnOptions=(data,ctx,sourceId,stacks=1)=>({isDebuff:true,debuffCategory:'damage',sourceOwner:'player',sourceSkillId:ctx.skillId,durationMs:data.burnMs,intervalMs:data.burnIntervalMs,value:data.burnDamage,stacks,maxStacks:5,sourceId,damageMultiplier:ctx.damageMultiplier,baseDamageMultiplierWithoutProfession:ctx.baseDamageMultiplierWithoutProfession,professionMultiplier:ctx.professionMultiplier,professionApplied:true,tags:[TAGS.MAGIC,TAGS.SPELL,TAGS.FIRE,TAGS.DOT]});

const FLAME_CORE_SKILLS={
  fire_seed:{ 3:'初次分裂数量提高至3颗',6:'小火种可再分裂1代',9:'命中灼烧目标时额外生成1颗小火种', id:'fire_seed',name:'火种',rarity:'RARE',handler:'fire_seed',maxLevel:9,coreSkill:true,tags:[...MAGIC_TAGS,TAGS.PROJECTILE,TAGS.ACTIVE_SKILL,'split'],cooldownMs:3600,targetType:'nearestAhead',color:0xff9a3d,short:'种',manaCost:5,description:'投出会分裂的小火种，优先寻找未命中过的敌人并叠加灼烧。',levels:levels([
    [28,14,2,1,9,3600,360],[31,15,2,1,9,3500,370],[34,16,3,1,10,3400,380],[38,17,3,1,10,3300,390],[42,18,3,1,11,3200,400],[46,18,3,2,13,3100,410],[50,19,3,2,14,3000,420],[55,20,3,2,15,2900,430],[60,21,3,2,16,2800,440]
  ],([damage,splitDamage,splitCount,maxSplitGeneration,maxSeedsPerCast,cooldownMs,projectileSpeed])=>({damage,splitDamage,secondGenerationScale:0.65,splitCount,maxSplitGeneration,maxSeedsPerCast,cooldownMs,projectileSpeed,burnDamage:5,burnMs:3200,burnIntervalMs:600,extraSeedOnBurning:false,desc:`投出火种，命中后分裂为${splitCount}颗小火种。`}),{3:'初次分裂数量提高至3颗',6:'小火种可再分裂1代',9:'命中灼烧目标时额外生成1颗小火种'}).map((l,i)=>i===8?{...l,extraSeedOnBurning:true}:l),
  },
  burn_burst:{ 3:'燃烧区域范围大幅扩大',6:'燃烧区域持续时间大幅延长',9:'余烬不灭：燃爆后保留1层灼烧', id:'burn_burst',name:'燃爆',rarity:'EPIC',handler:'burn_burst',maxLevel:9,coreSkill:true,tags:[...MAGIC_TAGS,TAGS.DOT,TAGS.ACTIVE_SKILL,'area'],cooldownMs:6200,targetType:'nearestAhead',color:0xffc15a,short:'爆',manaCost:8,description:'投掷燃烧弹形成持续燃烧区域；敌人灼烧满5层后触发统一燃爆。',levels:levels([
    [7,105,3600,650,44,6200],[8,112,3900,650,48,6000],[8,150,4200,620,52,5800],[9,156,4500,620,56,5600],[10,162,4800,600,60,5400],[10,168,6500,600,64,5200],[11,174,6800,580,68,5000],[12,180,7100,560,72,4800],[13,188,7400,540,78,4600]
  ],([zoneDamage,radius,durationMs,intervalMs,burstDamage,cooldownMs])=>({zoneDamage,radius,durationMs,intervalMs,burstDamage,burstRadius:96,burnDamage:5,burnMs:3400,burnIntervalMs:600,burnStacks:1,burnBurstCooldownMs:450,cooldownMs,retainBurnStacksAfterBurst:0,desc:`投掷燃烧弹，形成持续${(durationMs/1000).toFixed(1)}秒的燃烧区域。`}),{3:'燃烧区域范围大幅扩大',6:'燃烧区域持续时间大幅延长',9:'余烬不灭：燃爆后保留1层灼烧'}).map((l,i)=>i===8?{...l,retainBurnStacksAfterBurst:1}:l),
  },
  solar_flame:{ 3:'太阳伤害提高30%',6:'太阳伤害的1%转化为治疗（有每秒上限）',9:'双日凌空，第二太阳造成60%伤害', id:'solar_flame',name:'太阳',rarity:'MYTHIC',handler:'solar_flame',passive:true,ultimateSkill:true,maxLevel:9,coreSkill:true,tags:[...MAGIC_TAGS,TAGS.DOT,TAGS.CELESTIAL,TAGS.BUILD_CELESTIAL,'domain','mythicSkill'],cooldownMs:999999,targetType:'passive',color:0xfff08a,short:'日',manaCost:0,description:'获得后永久存在的太阳领域，照射敌人、叠加灼烧并强化火种。',levels:levels([
    [8,0.0,1,900,0,0],[9,0.0,1,880,0,0],[10,0.3,1,860,0,0],[11,0.3,1,840,0,0],[12,0.3,1,820,0,0],[13,0.3,1,800,0.01,18],[14,0.3,1,780,0.01,18],[15,0.3,1,760,0.01,18],[16,0.3,2,740,0.01,18]
  ],([damage,damageBonus,suns,intervalMs,healRatio,healPerSecondCap])=>({damage,damageBonus,suns,secondarySunDamageMultiplier:0.6,intervalMs,healRatio,healPerSecondCap,burnDamage:5,burnMs:3400,burnIntervalMs:600,burnBurstDamage:78,burnBurstRadius:100,burnBurstCooldownMs:450,fireSeedBonus:{splitCountBonus:1,maxGenerationBonus:1,speedMultiplier:1.25},desc:`太阳永久照射敌人，每${intervalMs/1000}秒造成法系持续伤害。`}),{3:'太阳伤害提高30%',6:'太阳伤害的1%转化为治疗（有每秒上限）',9:'双日凌空，第二太阳造成60%伤害'}),
  }
};
export function configureFlameCoreSkills(){ Object.entries(FLAME_CORE_SKILLS).forEach(([id,config])=>{ const skill={...config}; skill.milestones={3:config[3],6:config[6],9:config[9]}; SKILLS[id]=skill; }); }
function nearest(s,from,exclude=new Set()){ const all=s.targeting.all().filter(e=>!exclude.has(e)); return (all[0]?all:s.targeting.all()).sort((a,b)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(b.x-from.x,b.y-from.y))[0]; }
export const FireSeedSkill = {
  cast(system, cfg, data, level, ctx) {
    const s = system.scene;
    const state = { created: 0, hit: new Set() };
    const boost = system.getFireSeedBoost?.() || {
      splitCountBonus: 0,
      maxGenerationBonus: 0,
      speedMultiplier: 1,
    };
    const maxGen =
      data.maxSplitGeneration + (boost.maxGenerationBonus || 0) + (hasRelic(s, 'lasting_fire_core') ? 1 : 0);
    const extraSplit = hasRelic(s, 'split_fire_stone') ? 2 : 0;
    const cap =
      hasRelic(s, 'lasting_fire_core') || extraSplit || hasRelic(s, 'ignition_star_core')
        ? Math.max(data.maxSeedsPerCast, 32)
        : data.maxSeedsPerCast;
    const launch = (target, gen, from, arc = 15) => {
      if (!target || state.created >= cap) return;
      state.created++;
      const speed = data.projectileSpeed * (boost.speedMultiplier || 1);
      const duration = Math.round(((gen ? 220 : 280) * 360) / speed);
      s.fireEffects.seed(from, target, duration, gen, arc, () => {
        const raw =
          gen === 0
            ? data.damage
            : Math.round(data.splitDamage * Math.pow(data.secondGenerationScale || 0.65, Math.max(0, gen - 1)));
        const wasBurning = s.statusEffects.getStackCount(target, StatusEffects.BURN) > 0,
          inHole = !!s.gravityRuntime?.blackHole;
        const center = { x: target.x, y: target.y },
          origin = { x: target.x, y: chest(target) };
        system.hit(target, system.damageValue(raw, ctx), cfg, level, ctx, system.baseDamageValue(raw, ctx), [
          TAGS.MAGIC,
          TAGS.SPELL,
          TAGS.FIRE,
          TAGS.PROJECTILE,
        ]);
        if (s.targeting.valid(target))
          s.statusEffects.add(StatusEffects.BURN, target, burnOptions(data, ctx, `fire_seed_${ctx.castId}`));
        state.hit.add(target);
        if (gen >= maxGen) return;
        let count =
          data.splitCount +
          extraSplit +
          (hasRelic(s, 'ignition_star_core') && inHole ? 2 : 0) +
          (boost.splitCountBonus || 0) +
          (data.extraSeedOnBurning && wasBurning ? 1 : 0);
        for (let i = 0; i < count && state.created < cap; i++) {
          const next = nearest(s, center, state.hit);
          if (!next) break;
          launch(next, gen + 1, origin, -22 + (58 * i) / Math.max(1, count - 1));
        }
      });
    };
    const first = s.targeting.nearestAhead(760);
    if (!first) return false;
    launch(first, 0, { x: s.player.x + 30, y: s.player.y + s.player.height / 2 - 58 });
  },
};
// Score the enemies' ground positions before release. Once thrown, the
// zone has only world coordinates, never a moving target reference.
export function burnLanding(scene, radius) {
  const px = scene.player.x;
  const ahead = scene.targeting
    .all()
    .filter((e) => e.x >= px - 20 && e.x <= px + 760)
    .sort((a, b) => a.x - b.x);
  if (!ahead.length) return null;
  let left = 0,
    best = 0,
    x = ahead[0].x;
  for (let right = 0; right < ahead.length; right++) {
    while (ahead[right].x - ahead[left].x > radius * 2) left++;
    const count = right - left + 1;
    if (count > best) {
      best = count;
      x = (ahead[left].x + ahead[right].x) / 2;
    }
  }
  return { x, y: scene.balance.groundTopY };
}

export const BurnBurstSkill = {
  cast(system, cfg, data, level, ctx) {
    const s = system.scene,
      land = burnLanding(s, data.radius);
    if (!land) return false;
    const flight = 360,
      start = s.getGameplayTime() + flight;
    s.fireEffects.bomb(land.x, land.y, data.radius, data.durationMs, flight);
    const active = {
      skillId: cfg.id,
      cfg,
      data,
      level,
      ctx,
      nextAt: start,
      endAt: start + data.durationMs,
      tick: () => {
        s.targeting
          .all()
          .filter((e) => Math.hypot(e.x - land.x, e.y + e.height / 2 - land.y) <= data.radius)
          .forEach((e) => {
            if (!s.targeting.valid(e)) return;
            s.combatSystem.damageEnemy(e, system.damageValue(data.zoneDamage, ctx), {
              source: 'skill',
              skillId: cfg.id,
              tags: [TAGS.MAGIC, TAGS.SPELL, TAGS.FIRE, TAGS.DOT],
              level,
              professionApplied: true,
              professionMultiplier: ctx.professionMultiplier,
              baseAmountBeforeProfession: system.baseDamageValue(data.zoneDamage, ctx),
              noKnockback: true,
            });
            if (s.targeting.valid(e))
              s.statusEffects.add(StatusEffects.BURN, e, {
                ...burnOptions(data, ctx, `burn_burst_zone_${ctx.castId}`),
                igniteBurstEnabled: true,
                burnBurstDamage: system.damageValue(data.burstDamage, ctx),
                burnBurstBaseDamage: system.baseDamageValue(data.burstDamage, ctx),
                burnBurstRadius: data.burstRadius,
                burnBurstCooldownMs: data.burnBurstCooldownMs,
                retainBurnStacksAfterBurst: data.retainBurnStacksAfterBurst,
                skillId: cfg.id,
                level,
              });
          });
        if (s.getGameplayTime() + data.intervalMs > active.endAt) active.ended = true;
      },
    };
    system.active.push(active);
  },
};
export const SolarFlameSkill = {
  syncAttachedVisuals: syncSolarFlameAttachedVisuals,
  bind(system) {
    const s = system.scene;
    const updater = () => {
      const lvl = system.getLevel('solar_flame'),
        data = system.getData('solar_flame', lvl);
      if (!data) return;
      const now = s.getGameplayTime();
      const st = (system.passiveState.solarFlame ??= {
        nextAt: 0,
        visuals: [],
        healWindowStart: now,
        healedThisWindow: 0,
      });
      if (!st.visuals.length)
        st.visuals = [s.fireEffects.image('sun', 0, 0), s.fireEffects.image('twin', 0, 0)];
      syncSolarFlameAttachedVisuals(system);
      st.visuals[1].setVisible(data.suns > 1);
      st.visuals.forEach((image, i) => s.fireEffects.sun(image, i, now, st.lastPulse ?? -Infinity));
      if (now < st.nextAt) return;
      st.lastPulse = now;
      st.nextAt = now + data.intervalMs;
      if (now - st.healWindowStart >= 1000) {
        st.healWindowStart = now;
        st.healedThisWindow = 0;
      }
      const targets = s.targeting.all().slice(0, 8);
      for (let sun = 0; sun < (data.suns || 1); sun++) {
        const mult = sun === 0 ? 1 : data.secondarySunDamageMultiplier;
        targets.forEach((e) => {
          if (!s.targeting.valid(e)) return;
          s.fireEffects.ray(st.visuals[sun], e, data.suns > 1);
          const raw = data.damage * (1 + (data.damageBonus || 0)) * mult;
          const before = e.hp;
          s.combatSystem.damageEnemy(e, system.damageValue(raw, { damageMultiplier: 1 }), {
            source: 'skill',
            skillId: 'solar_flame',
            tags: [TAGS.MAGIC, TAGS.SPELL, TAGS.FIRE, TAGS.DOT],
            level: lvl,
            professionApplied: true,
            professionMultiplier: 1,
            baseAmountBeforeProfession: Math.round(raw),
            noKnockback: true,
          });
          const actual = Math.max(0, before - (e.hp || 0));
          if (s.targeting.valid(e))
            s.statusEffects.add(StatusEffects.BURN, e, {
              durationMs: data.burnMs,
              intervalMs: data.burnIntervalMs,
              value: data.burnDamage,
              stacks: 1,
              maxStacks: 5,
              sourceId: 'solar_flame',
              isDebuff: true,
              debuffCategory: 'damage',
              sourceOwner: 'player',
              sourceSkillId: 'solar_flame',
              tags: [TAGS.MAGIC, TAGS.SPELL, TAGS.FIRE, TAGS.DOT],
              igniteBurstEnabled: true,
              burnBurstDamage: data.burnBurstDamage,
              burnBurstBaseDamage: data.burnBurstDamage,
              burnBurstRadius: data.burnBurstRadius,
              burnBurstCooldownMs: data.burnBurstCooldownMs,
              retainBurnStacksAfterBurst: 0,
              skillId: 'solar_flame',
              level: lvl,
            });
          if (data.healRatio && actual > 0) {
            const cap = Math.max(0, data.healPerSecondCap - (st.healedThisWindow || 0));
            const heal = Math.min(cap, Math.floor(actual * data.healRatio));
            if (heal > 0) {
              st.healedThisWindow += s.healPlayer(heal, 'solar_flame', { skillId: 'solar_flame' });
            }
          }
        });
      }
    };
    system.passiveUpdaters.push(updater);
    return () => {
      const index = system.passiveUpdaters.indexOf(updater);
      if (index >= 0) system.passiveUpdaters.splice(index, 1);
      const st = system.passiveState.solarFlame;
      st?.visuals?.forEach((v) => v.destroy?.());
      delete system.passiveState.solarFlame;
    };
  },
};
