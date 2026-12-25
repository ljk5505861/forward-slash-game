import fs from 'node:fs';
import assert from 'node:assert/strict';

const read=p=>fs.readFileSync(new URL(`../${p}`, import.meta.url),'utf8');
const flame=read('src/skills/handlers/FlameCoreSkills.js');
assert.match(flame,/SOLAR_FLAME_VERTICAL_OFFSET\s*=\s*230/);
assert.match(flame,/setPosition\?\.\(s\.player\.x,s\.player\.y-SOLAR_FLAME_VERTICAL_OFFSET\)/);
assert.match(flame,/setPosition\?\.\(s\.player\.x\+SOLAR_FLAME_SECONDARY_OFFSET_X,s\.player\.y-SOLAR_FLAME_VERTICAL_OFFSET-SOLAR_FLAME_SECONDARY_OFFSET_Y\)/);
assert.ok(!flame.includes('setScrollFactor(0).setDepth(900)'));
