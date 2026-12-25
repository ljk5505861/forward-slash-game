import fs from 'node:fs';
import assert from 'node:assert/strict';

const read=p=>fs.readFileSync(new URL(`../${p}`, import.meta.url),'utf8');
const swordState=read('src/skills/handlers/SwordFlowState.js');
assert.match(swordState,/SOUL_THRESHOLDS = \[0,12,36,80\]/);
assert.match(swordState,/mainSwordStatsReadOnly/);
assert.match(swordState,/tombStatsReadOnly/);
assert.match(swordState,/const LV3 = \{ speed:1\.25, interval:0\.85 \}/);
assert.match(swordState,/const LV6 = \{ critChance:0\.15, critMultiplierBonus:0\.5 \}/);
assert.match(swordState,/const LV9 = \{ finalDamage:1\.5, bodySize:1\.3, glowSize:1\.3 \}/);
