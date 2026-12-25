import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { SKILLS } from '../src/config/skills.js';
import '../src/skills/handlers/index.js';
import { SwordSheathSkill } from '../src/skills/handlers/SwordReworkSkills.js';

class Sprite extends EventEmitter {
  constructor(x, y, key, frame) {
    super();
    Object.assign(this, { x, y, key, frame, active: true });
  }
  clear() { this.triangles = 0; return this; }
  fillTriangle() { this.triangles++; return this; }
  add(list) { this.list = list; }
  setDepth(d) { this.depth = d; return this; }
  setAlpha(a) { this.alpha = a; return this; }
  setFrame(f) { this.frame = f; return this; }
  setPosition(x, y) { Object.assign(this, {x, y}); return this; }
  destroy() {
    this.active = false;
    this.emit('destroy');
    this.list?.forEach(child => child.destroy());
  }
}
for (const method of ['setScale','setRotation','setFlipX','setStrokeStyle','fillStyle','fillRect','fillPoints','fillCircle']) {
  Sprite.prototype[method] = function () { return this; };
}

function run(level, linked = false, runMode = 'normal') {
  let now = 0, damage = 0;
  const nodes = [];
  const create = (...args) => {
    const node = new Sprite(...args);
    nodes.push(node);
    return node;
  };
  const enemy = { x: 215, y: 74, width: 40, height: 70, visual: { x: 216, y: 75 } };
  const scene = {
    runMode, events: new EventEmitter(), getGameplayTime: () => now,
    textures: { exists: id => id === 'jade-sheath' },
    player: { x: 120, y: 100, body: { velocity: { x: 100 } }, visual: { x:120, y:100, originY:.5 } },
    playerData: { artifacts: linked ? ['ringing_sword_bell','double_edge_talisman'] : [] },
    add: { image:create, graphics:create, container:create, rectangle:create },
    targeting: { all: () => [enemy] },
    combatSystem: { damageEnemy: () => { damage++; return true; } }
  };
  const system = {
    scene, active: [], passiveUpdaters: [], passiveState: {},
    getLevel: id => id === 'sword_sheath' ? level : 0,
    getData: id => SKILLS[id].levels[level - 1]
  };
  const off = SwordSheathSkill.bind(system);
  const sh = system.passiveState.swordFlow.sheath, body = sh.container.list[0];
  const interval = SKILLS.sword_sheath.levels[level - 1].warmupMs / (linked ? 2 : 1);
  function step(t) {
    now = t;
    system.passiveUpdaters[0]();
    for (const active of system.active) if (!active.ended) active.tick();
    scene.events.emit('prerender');
  }
  step(0);
  const normal = runMode === 'normal';
  if (normal) {
    assert.equal(sh.container.depth, 22, 'in front of the scarf');
    assert.equal(sh.container.x + body.x, scene.player.visual.x - 38.75);
    assert.equal(body.frame, 0);
    step(interval / 2);
    assert.ok(body.frame > 0 && body.frame < 31);
    assert.equal(sh.container.list[2].triangles, 16, 'four drifting stars without a sweep star');
    step(interval - 50);
    assert.equal(body.frame, 31);
  } else assert.equal(scene.events.listenerCount('prerender'), 0);
  assert.equal(system.active.length, 0);
  step(interval);
  assert.equal(system.active.length, 1);
  if (normal) {
    const flash = sh.container.list[2];
    assert.ok(flash.triangles > 0);
    step(interval + 125);
    assert.equal(flash.triangles, 0);
    step(interval + 180);
    const trail = nodes.find(n => n.depth === 146 && !n.key);
    assert.ok(trail.triangles > 2);
    assert.equal(body.frame, level === 9 ? 0 : Math.round(31 * 180 / (interval - 110)));
    assert.equal(damage, 1);
    const hit = nodes.find(o => o.depth === 150);
    const x = hit.x;
    enemy.visual.x += 12;
    step(interval + 190);
    assert.equal(hit.x, x + 12);
    const charging = flash.triangles;
    step(interval + 200);
    assert.ok(body.frame <= 2);
    if (level === 9) assert.ok(flash.triangles > charging, 'second shot flashes independently');
    assert.equal(system.active.length, level === 9 ? 2 : 1);
    step(interval + 300);
    assert.equal(hit.active, false);
    step(interval + 400);
    assert.equal(system.active.length, (level === 9 ? 2 : 1) + Number(linked));
    step(interval + 759);
    assert.ok(!system.active[0].ended);
  }
  step(interval + (normal ? 760 : 520));
  assert.ok(system.active[0].ended);
  assert.equal(damage, system.active.length);
  if (normal) {
    const end = nodes.find(n => n.depth === 145 && !n.key);
    assert.ok(end.triangles > 0);
    step(interval + 876);
    assert.equal(end.triangles, 0);
  }
  system.active.filter(a => !a.ended).forEach(a => a.onEnd('removed'));
  off();
  assert.equal(scene.events.listenerCount('prerender'), 0);
  assert.ok(nodes.every(o => !o.active));
  assert.equal(system.passiveUpdaters.length, 0);
}
for (let level = 1; level <= 9; level++) run(level);
run(9, true);
run(1, false, 'test');
console.log('Sheath warmup, shots, impacts, mode isolation and cleanup passed');
