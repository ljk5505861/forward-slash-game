// Row-major 24px cells. Inventory units and live offers share their catalog ID.
const GOODS = [
  'iron_blade','life_stone','light_gloves','mana_bead','fortune_coin','open',
  'locked','strength_bracer','copper_guard','agility_charm','eagle_eye','sharp_fang',
  'rune_shard','battle_badge','hourglass_shard','mana_crystal','light_boots','blood_fang',
  'armor_piercer','regen_sprout','long_handle','revival_leaf','ward_scale','bounty_badge',
  'boss_contract','calamity_banner','greed_seal','golden_piggy_bank','merchant_gold_card','steel_blade',
  'giant_bracer','thick_life_stone','regen_branch','giant_blade','mighty_armlet','steel_plate',
  'giant_belt','regen_orb','vampire_fang','eagle_jewel','storm_gloves','arcane_jewel',
  'war_axe','gale_crown','sage_tome','end_blade','blood_core','guardian_armor',
  'eternal_mana_core','whetstone','arcane_dust','cooldown_gear','life_fruit','armor_plate',
  'swift_feather','vampire_charm','crit_badge',
];

export function drawShopIcon(scene,x,y,id,size=72) {
  return scene.add.image(x,y,'shop-goods',GOODS.indexOf(id)).setDisplaySize(size,size);
}
