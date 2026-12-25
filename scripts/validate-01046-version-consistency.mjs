import fs from 'node:fs';
import assert from 'node:assert/strict';
import { GAME_VERSION } from '../src/config/version.js';

const read=p=>fs.readFileSync(new URL(`../${p}`, import.meta.url),'utf8');
const pkg=JSON.parse(read('package.json'));
const lock=JSON.parse(read('package-lock.json'));
assert.match(GAME_VERSION,/^\d+\.\d+\.\d+$/);
assert.equal(GAME_VERSION,pkg.version);
assert.equal(lock.version,pkg.version);
assert.equal(lock.packages[''].version,pkg.version);
console.log('Version consistency passed for v'+GAME_VERSION);
