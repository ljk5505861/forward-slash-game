import { drawImpact } from './JadeSwordView.js';

// 前 32 帧为整柄剑纹由暗至亮，最后两帧为虚幻剑与灵光。
const sheet = 'jade-sheath';
export const hasJadeSheath = s => s.runMode === 'normal' && s.textures?.exists(sheet);

function ribbons(g, time, wind) {
  g.clear();
  for (const k of [0, 1]) {
    const points = [], phase = time * .005 - k * .47;
    let x = k ? 2 : -2, y = 2;
    for (let j = 0; j <= 24; j++) {
      const f = j / 24;
      const angle = 1.1 - .38 * wind - .95 * Math.sin(f * 2.1) + .36 * k + .32 * Math.sin(phase - f * 5.4) * f;
      const step = j ? (k ? 27 : 34) / 24 : 0;
      x -= Math.cos(angle) * step;
      y += Math.sin(angle) * step;
      points.push({ x, y, w: 1.65 - .45 * f + .18 * Math.sin(f * 4) });
    }
    function strip(border, scale, offset, cap, color) {
      const left = [], right = [];
      points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(24, i + 1)];
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const dx = Math.cos(angle), dy = Math.sin(angle);
        // 末端的描边延伸到填色之外，保留两个完整的角。
        const end = i === 24 ? cap : 0;
        for (const side of [1, -1]) {
          const d = offset + side * (p.w * scale + border);
          (side === 1 ? left : right).push({ x: p.x + dx * end - dy * d, y: p.y + dy * end + dx * d });
        }
      });
      g.fillStyle(color).fillPoints(left.concat(right.reverse()), true);
    }
    strip(.88, 1, 0, 1.35, 0x102c33);
    strip(0, 1, 0, 0, k ? 0x5db699 : 0x388974);
    strip(0, .43, .42, -.6, k ? 0xacf0c6 : 0x77d4b2);
  }
  g.fillStyle(0x14282a).fillRect(-5, -1, 10, 5).fillStyle(0xb58547).fillRect(-4, 0, 8, 2);
}

export function attachSheath(scene, sh) {
  const body = scene.add.image(0, 0, sheet, 0).setScale(.45);
  const silk = scene.add.graphics();
  const hits = new Map();
  const group = sh.container;
  group.add([body, silk]);
  let last = scene.getGameplayTime(), wind = 1;
  function render() {
    const now = scene.getGameplayTime(), player = scene.player, v = player.visual;
    const dir = player.flipX ? -1 : 1;
    const x = v.x - group.x - dir * 60.75;
    const y = v.y - group.y + .9 * (82 - v.originY * 176 + 2.2 * Math.sin(now * .0035));
    const ramp = Math.min(1, Math.max(0, (now + sh.interval - sh.readyAt) / (sh.interval - 110)));
    const light = Math.max(ramp, 1 - (now - sh.releasedAt) / 160);
    body.setPosition(x, y).setFrame(Math.round(light * 31)).setFlipX(dir < 0);
    silk.setPosition(x - dir * 1.45, y + 32.4).setScale(dir, 1);
    wind += ((Math.abs(player.body.velocity.x) > 1 ? 1 : 0) - wind) * (1 - Math.exp((last - now) / 188));
    last = now;
    ribbons(silk, now, wind);
    for (const [enemy, { fx, at }] of hits) {
      const age = now - at, target = enemy.visual ?? enemy;
      if (age >= 120 || enemy.active === false || target.active === false) {
        fx.destroy();
        hits.delete(enemy);
        continue;
      }
      fx.setPosition(target.x - dir * enemy.width * .23, target.y + enemy.height * .5 - (enemy.artHeight || enemy.height) * .49);
      drawImpact(fx, age / 120);
    }
  }
  sh.impact = enemy => {
    const fx = hits.get(enemy)?.fx ?? scene.add.graphics().setDepth(150);
    hits.set(enemy, { fx, at: scene.getGameplayTime() });
  };
  scene.events.on('prerender', render);
  group.once('destroy', () => {
    scene.events.off('prerender', render);
    for (const { fx } of hits.values()) fx.destroy();
    hits.clear();
    sh.impact = null;
  });
}

export function ghostSword(scene, origin, dir, sizeScale, inherited) {
  const aura = scene.add.image(0, 0, sheet, 33).setDepth(145);
  const blade = scene.add.image(0, 0, sheet, 32).setDepth(146);
  const trail = scene.add.graphics().setDepth(145);
  const length = 73 + 60 * (sizeScale - .95) + 97 * .36 * (inherited.sizeMultiplier - 1);
  function set(x, y, rotation, progress) {
    const u = Math.min(1, progress * 760 / 128);
    const len = 51 + u * (length - 51);
    const px = x + dir * (-25 + 29 * u - len * .34 * u);
    const py = y + 10 + 16 * u + 24 * progress;
    const angle = dir * (1.611 * (1 - u) ** 2 - .005 * u);
    for (const sprite of [blade, aura]) {
      sprite.setPosition(px, py).setRotation(angle).setScale(dir * len / 252, len / 252);
    }
    aura.setAlpha(Math.min(1, (inherited.glowMultiplier - 1) * .85) * u);
    trail.clear();
    if (u > .55) {
      const end = px - dir * len * .49;
      trail.fillStyle(0x82ffda, .28).fillTriangle(end - dir * 24, py, end + dir * 13, py - 2, end + dir * 13, py + 2);
    }
  }
  set(origin.x, origin.y, 0, 0);
  return { set, destroy() { blade.destroy(); aura.destroy(); trail.destroy(); } };
}
