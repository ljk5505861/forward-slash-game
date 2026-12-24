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

const ink = 0x075b57, jade = 0x80ffda, white = 0xf6fff1;

function shard(g, x, y, tx, ty, width, color, alpha, peak = .32) {
  const angle = Math.atan2(ty - y, tx - x);
  const dx = width * Math.sin(angle), dy = width * Math.cos(angle);
  const mx = x + (tx - x) * peak, my = y + (ty - y) * peak;
  g.fillStyle(color, alpha)
    .fillTriangle(x, y, mx - dx, my + dy, mx + dx, my - dy)
    .fillTriangle(tx, ty, mx - dx, my + dy, mx + dx, my - dy);
}

function star(g, x, y, size, alpha) {
  shard(g, x - 19 * size, y, x + 19 * size, y, 1.5 * size, white, alpha, .5);
  shard(g, x, y - 11 * size, x, y + 11 * size, 1.6 * size, white, alpha, .5);
}

function glow(g, x, y, radius, alpha) {
  for (let i = 8; i > 0; i--) {
    g.fillStyle(i > 2 ? jade : white, alpha * (9 - i) / 36).fillCircle(x, y, radius * i / 8);
  }
}

function impact(g, f) {
  g.clear();
  const q = 1 - f, p = 1 - q ** 3, hot = Math.max(0, 1 - 2.35 * f);
  glow(g, 3, 0, 24, .58 * q * q);
  for (const [width, color] of [[5.1, ink], [3.9, jade], [1.95, white]]) {
    shard(g, -19 + 54 * p, 0, 56 + 17 * p, 0, width * q ** .75, color, Math.min(1, 1.5 * q), .27);
  }
  for (const side of [-1, 1]) {
    for (const [width, color] of [[3.8, ink], [2.8, jade], [1.45, white]]) {
      shard(g, -5, side * 22 * (1 - .55 * p), 5, -side * 6, width * (.25 + .75 * hot), color, Math.min(1, hot * 1.8), .78);
    }
    for (let j = 0; j < 3; j++) {
      const angle = side * [.28, .76, 2.21][j] + (side > 0 ? .08 : 0);
      const r = [22, 11, 8][j] + [35, 29, 19][j] * p;
      const len = [20, 13, 10][j] * (1 - .72 * f);
      const x = Math.cos(angle), y = Math.sin(angle);
      for (const [width, color] of [[2.45, ink], [1.55, j === 1 ? jade : white]]) {
        shard(g, (r - len) * x, (r - len) * y, r * x, r * y, width * (1 - f ** 3), color, Math.min(1, 2.1 * q), .72);
      }
    }
  }
  if (hot) shard(g, -14, 0, 18, 0, 8 * hot, white, hot, .45);
}

function charge(g, now, ramp, released, shot) {
  g.clear();
  glow(g, 0, 0, 23, (.1 + .05 * Math.sin(now * .006) + ramp * .16) * Math.min(1, released / 160));
  if (released >= 160) {
    const y = 24 - 47 * ramp;
    glow(g, 0, y, 10, .76);
    star(g, 0, y, .3 + .14 * ramp, .9);
    for (let i = 0; i < 4; i++) {
      const a = (now / 1230 + i * .25) % 1;
      star(g, Math.sin(a * 6 + i) * 7 * (1 - a), 29 - 55 * a, .11, .76 * Math.sin(Math.PI * a));
    }
  }
  if (shot < 120) {
    const p = shot / 120;
    glow(g, 0, -25, 27, .89 * (1 - p));
    star(g, 0, -25, 1.3 - p, 1 - p);
    for (const side of [-1, 1]) shard(g, 0, -25, 24 * p, -25 + side * 12 * p, 1.2, jade, 1 - p);
  }
}

export function attachSheath(scene, sh) {
  const body = scene.add.image(0, 0, sheet, 0).setScale(.45);
  const silk = scene.add.graphics();
  const hits = new Map();
  const group = sh.container;
  const lightFx = scene.add.graphics();
  group.add([body, silk, lightFx]);
  // 剑尾消散留在世界坐标。连发间隔 200ms，大于消散时长。
  const endFx = scene.add.graphics().setDepth(145);
  sh.shotAt = -Infinity;
  sh.finish = (x, y, dir) => {
    sh.endAt = scene.getGameplayTime();
    endFx.setPosition(x, y).setScale(dir, 1);
  };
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
    const shot = now - sh.shotAt;
    ribbons(silk, now, wind + (1 - wind) * (.21 + .14 * Math.sin(now * .004) + .45 * Math.exp(-shot / 90)));
    charge(lightFx.setPosition(x, y), now, ramp, now - sh.releasedAt, shot);
    if (sh.endAt !== undefined) {
      const p = (now - sh.endAt) / 115;
      endFx.clear();
      if (p >= 1) sh.endAt = undefined;
      else for (let i = 0; i < 8; i++) {
        star(endFx, -44 + i * 11 + p * 15, Math.sin(i * 11) * p * 20, .23 * (1 - p) + .06, 1 - p);
      }
    }
    for (const [enemy, { fx, at }] of hits) {
      const age = now - at, target = enemy.visual ?? enemy;
      if (age >= 120 || enemy.active === false || target.active === false) {
        fx.destroy();
        hits.delete(enemy);
        continue;
      }
      fx.setPosition(target.x - dir * enemy.width * .23, target.y + enemy.height * .5 - (enemy.artHeight || enemy.height) * .49);
      impact(fx.setScale(dir, 1), age / 120);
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
    endFx.destroy();
    sh.finish = null;
    sh.impact = null;
  });
}

export function ghostSword(scene, origin, dir, sizeScale, inherited, sh) {
  sh.shotAt = scene.getGameplayTime();
  const aura = scene.add.image(0, 0, sheet, 33).setDepth(145);
  const blade = scene.add.image(0, 0, sheet, 32).setDepth(146);
  const trail = scene.add.graphics().setDepth(146);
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
    aura.setAlpha(Math.min(1, .65 + (inherited.glowMultiplier - 1) * .85) * u);
    trail.clear().setPosition(px, py).setRotation(angle).setScale(dir, 1);
    const q = Math.min(1, Math.max(0, (u - .32) * 1.7)), e = -len * .46;
    const ms = progress * 760;
    if (q > 0) {
      shard(trail, e - 78 * q, 0, e + 25, 0, 3.4, ink, .44 * q, .78);
      shard(trail, e - 78 * q, 0, e + 25, 0, 1.4, white, .83 * q, .78);
      for (const side of [-1, 1]) {
        shard(trail, e - 82 * q, side * (5 + 3 * Math.sin(ms * .025)), e + 31, 0, 3.1, jade, .38 * q, .8);
        shard(trail, e - 58 * q, side * 2, e + 21, 0, 1.1, white, .83 * q, .8);
      }
      for (let i = 0; i < 7; i++) {
        const v = (ms / 137 + i * .143) % 1, m = e - 69 * v, side = i % 2 ? 1 : -1;
        shard(trail, m - 9, side * v * 11, m, side * v * 10, .95, jade, q * (1 - v), .8);
      }
    }
    shard(trail, -len * .18, 0, len * .48, 0, 1.25, white, .91, .38);
    if (progress >= 1) sh.finish?.(px, py, dir);
  }
  set(origin.x, origin.y, 0, 0);
  return { set, destroy() { blade.destroy(); aura.destroy(); trail.destroy(); } };
}
