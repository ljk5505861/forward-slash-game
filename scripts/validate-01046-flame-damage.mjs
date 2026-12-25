import fs from 'node:fs';
import assert from 'node:assert/strict';

const read=p=>fs.readFileSync(new URL(`../${p}`, import.meta.url),'utf8');
const flame=read('src/skills/handlers/FlameCoreSkills.js');
assert.match(flame,/\[8,0\.0,1,900,0,0\]/);
assert.match(flame,/burnDamage:5,burnMs:3400,burnIntervalMs:600/);
