import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { CombatEvents } from '../src/core/CombatEvents.js';
import { SKILLS } from '../src/config/skills.js';
import { TracelessSkill, configureAfterimageCoreSkills } from '../src/skills/handlers/AfterimageCoreSkills.js';

configureAfterimageCoreSkills();
for (const [level, chance, amount] of [[1, 0.20, 5], [9, 0.36, 35]]) {
  const bus = new EventEmitter(), labels = [];
  const playerData = { hp: 500 };
  const scene = {
    playerData, player: { x: 180, y: 880 },
    eventBus: { on(name, fn) { bus.on(name, fn); return () => bus.off(name, fn); } },
    healPlayer(value, source) {
      assert.equal(value, amount);
      assert.equal(source, 'traceless');
      const actual = Math.min(value, 500 - playerData.hp);
      playerData.hp += actual;
      return actual;
    },
    floatText(x, y, label, color) {
      assert.equal(color, '#66ff9a');
      labels.push(label);
    }
  };
  const system = { scene, passiveUpdaters: [], getData: () => SKILLS.traceless.levels[level - 1] };
  const off = TracelessSkill.bind(system);
  const dodge = (payload = {}) => bus.emit(CombatEvents.PLAYER_DODGED, payload);
  assert.equal(playerData.dodgeChanceBonuses.traceless, chance);
  dodge();
  assert.deepEqual(labels, []);
  playerData.hp = 498;
  dodge();
  assert.equal(playerData.hp, 500);
  assert.deepEqual(labels, ['+2']);
  playerData.hp = 100;
  dodge({ fromMyriadAfterimage: true });
  for (let i = 0; i < 5; i++) dodge();
  assert.equal(playerData.hp, 100 + amount * 5);
  assert.deepEqual(labels.slice(1), Array(5).fill('+' + amount));
  off();
  dodge();
  assert.equal(labels.length, 6);
  assert.equal(playerData.dodgeChanceBonuses.traceless, undefined);
  assert.equal(system.passiveUpdaters.length, 0);
}
console.log('Traceless passed');
