import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { SKILLS } from '../src/config/skills.js';
import '../src/skills/handlers/index.js';
import { EntrySwordSkill } from '../src/skills/handlers/EntryArchetypeSkills.js';
import FlyingSwordSystem from '../src/systems/FlyingSwordSystem.js';
import { getSwordFlowState } from '../src/skills/handlers/SwordFlowState.js';

// Fake only the drawing surface. Advance the real passive, flight and render callbacks.
globalThis.Path2D = class {
  lineTo() {}
  closePath() {}
};
class Sprite extends EventEmitter {
  constructor(x, y, key) {
    super();
    Object.assign(this, { x, y, key });
  }
  setDepth(d) {
    this.depth = d;
    return this;
  }
  setPosition(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }
  setFrame(f) {
    this.frame = f;
    return this;
  }
  setRotation(a) {
    this.rotation = a;
    return this;
  }
  setScale(x) {
    this.scaleX = x;
    return this;
  }
  setOrigin() {
    return this;
  }
  setAlpha(value) {
    this.alpha = value;
    return this;
  }
  setStrokeStyle() {
    return this;
  }
  fillStyle() {
    return this;
  }
  fillCircle() { return this; }
  fillRect() { return this; }
  fillPoints(points) {
    if (points.some(p => p.x === 49)) this.bladeWidth = points.at(-1).y - points[0].y;
    return this;
  }
  fillTriangle(x) {
    this.reach = Math.max(this.reach ?? 0, x);
    this.drawn = true;
    return this;
  }
  clear() {
    this.bladeWidth = undefined;
    this.drawn = false;
    this.reach = 0;
    return this;
  }
  destroy() {
    this.emit('destroy');
    this.destroyed = true;
  }
}
function setup({ mythic = false, mode = 'normal', four = false, idle = false, distance = 240, damage = () => true } = {}) {
  const sprites = [],
    textures = new Set(),
    hits = [];
  const add = (...args) => {
    const obj = new Sprite(...args);
    sprites.push(obj);
    return obj;
  };
  const target = { x: 300 + distance, y: 878, width: 52, height: 84, active: true };
  const targets = idle ? [] : [target];
  let now = 0;
  const scene = {
    runMode: mode,
    events: new EventEmitter(),
    player: { x: 300, y: 881 },
    playerData: { artifacts: four ? ['flying_sword_case'] : [] },
    getGameplayTime: () => now,
    add: { image: add, container: add, rectangle: add, graphics: () => add(0, 0, 'impact') },
    textures: {
      exists: () => true,
      createCanvas(key) {
        textures.add(key);
        return {
          context: {
            setTransform() {},
            clearRect() {},
            stroke() {},
            fill() {},
            beginPath() {},
            arc() {},
            createLinearGradient() {
              return { addColorStop() {} };
            },
          },
          refresh() {},
        };
      },
      remove: (key) => textures.delete(key),
    },
    targeting: {
      valid: (e) => !!e?.active,
      nearestAhead: () => targets.find((e) => e.active),
      all: () => targets,
    },
    combatSystem: {
      damageEnemy(e, amount) {
        hits.push([now, amount, e]);
        return damage(e);
      },
    },
  };
  const pool = (scene.flyingSwords = new FlyingSwordSystem(scene));
  const system = {
    scene,
    passiveState: {},
    passiveUpdaters: [],
    getLevel: (id) => (id === 'sword_wave' ? 1 : 0),
    getData: () => SKILLS.sword_wave.levels[0],
  };
  if (mythic) {
    targets.push({ ...target, x: 740, isBoss: true });
    getSwordFlowState(system).effectiveSouls = 80;
  }
  const off = EntrySwordSkill.bind(system);
  function step(t) {
    now = t;
    system.passiveUpdaters.forEach((f) => f());
    pool.update(t);
    scene.events.emit('postupdate');
    scene.events.emit('prerender');
  }
  return {
    step,
    scene,
    system,
    pool,
    hits,
    targets,
    target,
    sprites,
    textures,
    off,
    blade: sprites.find((o) => o.depth === 146),
    flash: sprites.find((o) => o.depth === 150),
  };
}
{
  const { scene, pool, sprites, step } = setup({ idle: true });
  step(0);
  for (let count = 1; count <= 4; count++) {
    if (count > 1) pool.createSword({ ownerSkillId: 'sword_wave' });
    scene.player.x += 3;
    scene.getGameplayTime = () => count * Math.PI / .004;
    scene.events.emit('postupdate');
    const rows = sprites.filter(o => o.depth === 146);
    assert.equal(rows.length, count);
    for (const [i, row] of rows.entries()) {
      const tipX = 180 + row.x - scene.player.x + 49 * row.scaleX * Math.cos(row.rotation);
      const tipY = row.y - scene.player.y + 49 * row.scaleX * Math.sin(row.rotation);
      assert.ok(tipX >= 115 && tipX <= 126.01);
      assert.ok(Math.abs(tipY + 23 - (i - (count - 1) / 2) * 15) < 1e-6);
      if (count === 1) assert.equal(row.rotation, .187);
      if (i) assert.ok(rows[i-1].rotation > row.rotation, 'hilts fan out');
    }
    if (count > 1) assert.ok(rows[0].rotation > 0 && rows.at(-1).rotation < 0);
  }
  pool.reset();
}
for (const level of [1, 8, 9]) {
  const { scene, pool, step, sprites, system, blade, textures } = setup({ idle: true, four: true });
  system.getLevel = id => id === 'sword_wave' ? level : 0;
  const flow = getSwordFlowState(system);
  const normalScale = level === 9 ? 0.98 : 0.82;
  const inheritedScale = level === 9 ? 1.3 : 1;
  for (const [souls, size] of [[0, 1], [12, 1.15], [36, 1.4]]) {
    flow.effectiveSouls = souls;
    step(souls);
    assert.equal(blade.scaleX, normalScale);
    assert.equal(pool.swords[0].bodyScale, inheritedScale * size);
    const tip = 180 + blade.x - scene.player.x + 49 * blade.scaleX * Math.cos(blade.rotation);
    assert.ok(Math.abs(tip - 126) < 1e-6, 'outer tip stays left of the sheath body');
    assert.ok(blade.bladeWidth > 0);
  }
  flow.effectiveSouls = 80;
  step(48);
  const gold = sprites.filter(o => o.key === 'impact' && o.depth === 146);
  assert.equal(gold.length, 4);
  assert.ok(sprites.filter(o => o.depth === 145 && o.key === 'jade-sword').every(o => !o.visible));
  for (let t = 64; t < 1800; t += 16) {
    step(t);
    for (const [i, sword] of gold.entries()) {
      const x = 180 + sword.x - scene.player.x;
      assert.ok(sword.drawn && sword.scaleX === normalScale);
      const tip = x + 49 * sword.scaleX * Math.cos(sword.rotation);
      assert.equal(sword.bladeWidth, undefined, 'jade shape removed after promotion');
      assert.ok(tip >= 115 && tip <= 126.01);
      const tipY = sword.y + 49 * sword.scaleX * Math.sin(sword.rotation);
      assert.ok(Math.abs(tipY - scene.player.y + 23 - (i - 1.5) * 15) <= .751);
      const top = gold[0];
      const topY = top.y + 49 * top.scaleX * Math.sin(top.rotation);
      assert.ok(Math.abs(tipY - topY - i * 15) < 1e-6);
    }
  }
  assert.equal(pool.swords[0].glowScale, 2 * inheritedScale);
  pool.reset();
  assert.ok(gold.every(o => o.destroyed));
  assert.equal(textures.size, 0);
}
{
  const { step, blade, off } = setup({ idle: true });
  const heights = [];
  for (let t = 0; t <= 1600; t += 16) {
    step(t);
    heights.push(blade.y);
  }
  const travel = Math.max(...heights) - Math.min(...heights);
  assert.ok(Math.abs(travel - 1.5) < 0.002, 'idle sword floats ±0.75 px');
  off();
}
{
  const { step, scene, target, flash, hits, targets } = setup();
  const other = { ...target, x: 810 };
  targets.push(other);
  step(0);
  // Later waves register enemy interpolation after the sword's update.
  target.visual = { active: true, x: target.x, y: target.y };
  scene.events.on('postupdate', () => {
    target.visual.x = target.x + 2;
    target.visual.y = target.y - 1;
  });
  step(170);
  const dx = -target.width * 0.23,
    dy = target.height * 0.5 - target.height * 0.43;
  for (const [t, x, y] of [
    [186, 510, 878],
    [215, 571, 842],
    [255, 604, 858],
    [275, 611, 878],
  ]) {
    target.x = x;
    target.y = y;
    other.x -= 50;
    step(t);
    assert.equal(flash.x, target.visual.x + dx, 'stays attached to the original walking or knocked-back enemy');
    assert.ok(Math.abs(flash.y - target.visual.y - dy) < 1e-8);
    assert.ok(flash.drawn);
  }
  assert.equal(hits.length, 1);
  target.active = false;
  step(280);
  assert.ok(!flash.drawn, 'no stray impact on despawn');
}
{
  const { step, target, flash } = setup();
  step(0);
  step(170);
  assert.equal(flash.reach, 58, 'full strike on the damage frame');
  assert.equal(flash.alpha, 1);
  const x = flash.x;
  target.x += 25;
  step(220);
  assert.equal(flash.x, x + 25);
  assert.ok(flash.alpha < 1 && flash.alpha > 0);
  assert.ok(flash.reach < 58 && flash.reach > 0);
  step(289);
  assert.ok(flash.drawn);
  step(290);
  assert.ok(!flash.drawn, 'ends at 120 ms');
  step(354);
  assert.ok(!flash.drawn);
}
for (const distance of [85, 650]) {
  const { step, blade, flash, target, pool, hits } = setup({
    distance,
    damage: (e) => {
      e.active = false;
      e.x = -1;
      return true;
    },
  });
  const chest = target.x - 0.23 * target.width;
  const turns = [];
  for (let t = 0; t < 170; t += 10) {
    step(t);
    turns.push(blade.bladeWidth);
    assert.ok(!flash.drawn);
    assert.equal(blade.depth, 146);
  }
  assert.equal(hits.length, 0);
  assert.equal(pool.swords[0].attackEndsAt, 170);
  step(170);
  assert.equal(hits.length, 1);
  assert.equal(hits[0][1], 34);
  assert.ok(flash.drawn);
  assert.equal(flash.x, chest);
  assert.ok(Math.abs(blade.x + 49 * blade.scaleX * Math.cos(blade.rotation) - chest) < 5);
  const back = [];
  for (let t = 180; t < 600; t += 10) {
    step(t);
    back.push(blade.bladeWidth);
  }
  for (const frames of [turns, back]) assert.ok(new Set(frames.filter((x) => x > 0)).size > 7);
  assert.equal(blade.bladeWidth, turns[0]);
  assert.ok(!flash.drawn);
}
{
  const { target, targets, step, hits, flash } = setup();
  step(0);
  target.active = false;
  targets.push({ ...target, active: true, x: 650 });
  step(100);
  step(170);
  assert.equal(hits.length, 0);
  assert.ok(!flash.drawn);
  step(2000);
  step(2170);
  assert.equal(hits[0][2], targets[1]);
}
{
  const { step, flash } = setup({ damage: () => false });
  step(0);
  step(170);
  assert.ok(!flash.drawn);
}
{
  const { system, scene, step, off, pool, sprites, textures } = setup({ four: true });
  step(0);
  step(170);
  assert.equal(pool.swords.length, 4);
  assert.equal(sprites.filter((x) => x.depth === 150 && x.drawn).length, 1);
  step(600);
  assert.equal(new Set(sprites.filter((x) => x.depth === 146).map((o) => o.y)).size, 4);
  off();
  EntrySwordSkill.cleanup(system);
  assert.equal(system.passiveUpdaters.length, 0);
  assert.equal(textures.size, 0);
  assert.equal(scene.events.listenerCount('postupdate'), 0);
  assert.equal(scene.events.listenerCount('prerender'), 0);
  assert.ok(sprites.every((x) => x.destroyed));
  EntrySwordSkill.bind(system);
  step(620);
  assert.equal(pool.swords.length, 4);
  pool.reset();
  assert.equal(textures.size, 0);
}
{
  const { targets, step, hits, sprites, system, blade } = setup({ mythic: true });
  system.getLevel = id => id === 'sword_wave' ? 9 : 0;
  let tip = 0;
  for (let t = 0; t <= 520; t += 10) {
    step(t);
    const nextTip = blade.x + 49 * .98 * Math.cos(blade.rotation);
    if (hits.at(-1)?.[0] === t) {
      const e = hits.at(-1)[2];
      assert.ok(Math.abs(nextTip - (e.x - e.width * .23)) <= 4.01);
      assert.ok(Math.abs(nextTip - tip) <= 13, '金剑不能隔空跳到目标身上');
    }
    tip = nextTip;
    const gold = sprites.find(o => o.key === 'impact' && o.depth === 146);
    assert.ok(gold.drawn && Number.isFinite(gold.x + gold.y + gold.rotation));
  }
  assert.deepEqual(
    hits.map((h) => h[2]),
    targets,
  );
}
{
  const { step, pool, textures } = setup({ mode: 'test' });
  step(0);
  assert.ok(pool.swords[0].view.blade);
  assert.equal(textures.size, 0);
}
console.log('Jade sword flight, impact, chain, cleanup and mode checks passed');
