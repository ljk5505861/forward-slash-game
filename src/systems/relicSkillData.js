import { hasRelic } from '../config/artifacts.js';

// Derived data only: never mutate the level table.
export function relicSkillData(scene,id,data){
  if(!data) return data;
  const has=key=>hasRelic(scene,key);
  switch(id){
    case 'spinning_blade': return has('shockwave_belt')?{...data,width:data.width*2}:data;
    case 'giant_force': return has('giant_bone_pendant')?{...data,hpPerStrength:(data.hpPerStrength||3)*2}:data;
    case 'phantom_step': return has('twin_shadow_marrow')||has('lingering_shadow_silk')||has('wind_chaser_belt')?{...data,spawnCount:has('twin_shadow_marrow')?Math.max(2,data.spawnCount):data.spawnCount,durationMs:data.durationMs*(has('lingering_shadow_silk')?2:1),attackIntervalMs:data.attackIntervalMs*(has('wind_chaser_belt') ? .5 : 1)}:data;
    case 'laser_eyes': return has('refraction_prism')||has('photon_cell')?{...data,intervalMs:data.intervalMs*(has('refraction_prism') ? .5 : 1),overloadIntervalMs:data.overloadIntervalMs*(has('refraction_prism') ? .5 : 1),cooldownMs:data.cooldownMs*(has('photon_cell')&&scene.skillSystem?.passiveState?.overloadCore?.overloaded ? .5 : 1)}:data;
    case 'freezing_breath': return has('cold_breath_pouch')?{...data,range:data.range*2}:data;
    case 'powered_armor': return has('spare_armor_plate')?{...data,reactiveArmorSlots:data.reactiveArmorSlots+2,rechargeMs:data.rechargeMs||8000}:data;
    case 'overload_core': return has('long_burn_cell')?{...data,durationMs:data.durationMs*2,castExtendMs:(data.castExtendMs||0)*2,maxCastExtendMs:(data.maxCastExtendMs||0)*2}:data;
    case 'neutron_star': return has('star_tide_wheel')?{...data,roundCooldownMs:data.roundCooldownMs/2}:data;
    case 'parasitic_gu': return has('gu_shell')?{...data,maxCount:data.maxCount+1}:data;
    default: return data;
  }
}
