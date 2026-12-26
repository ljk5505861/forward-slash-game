const clamp = (x) => Math.min(1, Math.max(0, x));
const columns = 6;
const names = [
  'idle0',
  'idle8',
  'ready0',
  'guard0',
  'guard1',
  'ready2',
  ...Array.from({ length: 6 }, (_, i) => 'attack' + i),
  ...Array.from({ length: 12 }, (_, i) => 'walk' + i),
];

// Only tint the hero frames used by the clones. Keep the original sheet intact.
function paint(tex, src, n, high) {
  const c = tex.context;
  c.clearRect(0, 0, tex.width, tex.height);
  names.forEach((name, i) => {
    const f = src.get(name);
    const x = (i % columns) * n, y = Math.floor(i / columns) * n;
    c.drawImage(f.source.image, f.cutX, f.cutY, n, n, x, y, n, n);
    if (!tex.has(name)) tex.add(name, 0, x, y, n, n);
  });
  let d = c.getImageData(0, 0, tex.width, tex.height),
    p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i],
      g = p[i + 1],
      b = p[i + 2],
      l = (r * 0.28 + g * 0.5 + b * 0.22) / 255;
    const bright = (r > 210 && g > 110) || l > 0.62;
    p[i] = bright ? 241 : high ? 49 + l * 168 : 64 + l * 136;
    p[i + 1] = bright ? 243 : high ? 20 + l * 114 : 41 + l * 143;
    p[i + 2] = bright ? 255 : high ? 112 + l * 305 : 139 + l * 266;
  }
  c.putImageData(d, 0, 0);
  tex.refresh();
  tex.setFilter(0);
}

export function createPhantomStepView(system) {
  const s = system.scene,
    v = s.player?.visual;
  if (!v || !s.textures?.exists('duel-hero')) return;
  const src = s.textures.get('duel-hero');
  if (!src.has('guard0')) return;
  const n = src.get('guard0').cutWidth;
  const tex = s.textures.createCanvas('phantom-step-echo', n * columns, n * Math.ceil(names.length / columns));
  let high = system.getLevel('phantom_step') === 9;
  paint(tex, src, n, high);
  // Cosmetic variation must not consume the combat random stream.
  let seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const fx = s.add.graphics().setDepth(19.4),
    flash = s.add.graphics().setDepth(23);
  const draw = () =>
    s.add
      .image(0, 0, tex.key, 'guard0')
      .setOrigin(v.originX, v.originY)
      .setScale(0.61)
      .setDepth(19.8)
      .setVisible(false);
  const units = new Map(),
    bag = [];
  let nextMove = 0;
  function unit(a) {
    if (!units.has(a))
      units.set(a, { body: draw(), trail: [draw(), draw()], born: s.getGameplayTime(), hit: -1000 });
    return units.get(a);
  }
  function strike(a, x, y) {
    const h = unit(a);
    h.hit = s.getGameplayTime();
    h.tx = x;
    h.ty = y;
  }
  function render() {
    const now = s.getGameplayTime(),
      all = s.afterimages.getAll().filter((a) => a.ownerSkillId === 'phantom_step');
    if (!all.length && !units.size) return;
    const maxed = system.getLevel('phantom_step') === 9;
    if (maxed !== high) {
      high = maxed;
      paint(tex, src, n, high);
    }
    fx.clear();
    flash.clear();
    for (const [a, h] of units)
      if (!all.includes(a)) {
        h.body.destroy();
        h.trail.forEach((t) => t.destroy());
        units.delete(a);
      }
    all.forEach((a, i) => renderClone(a, i, now));
  }
  function renderClone(a, i, now) {
    // Keep the original anchor for targeting and relics.
    a.view?.setVisible(false);
    const h = unit(a),
      age = now - h.hit,
      birth = now - h.born;
    const q = 1 - (1 - clamp(birth / 110)) ** 2;
    if (!h.move) {
      const base = [-142 + random() * 117, -82 - random() * 146];
      h.move = {
        from: base,
        to: base,
        start: now - 1000,
        end: now - 500,
        next: now + 720 + random() * 3960,
        kind: 0,
        phase: random() * 6.28,
        hand: now + random() * 2100,
        act: -5000,
      };
    }
    const m = h.move;
    if (now >= m.hand && age > 345) {
      m.act = now;
      m.kind = (m.kind + 1 + Math.floor(random() * 2)) % 3;
      m.hand = now + 2350 + random() * 1860;
    }
    if (a.expiresAt - now > 760 && now >= m.next && now >= nextMove && age > 345) {
      if (!bag.length) bag.push('glide', 'jump', 'run');
      m.style = bag.splice(Math.floor(random() * bag.length), 1)[0];
      m.arc = 22 + random() * 13;
      nextMove = now + 860 + random() * 300;
      m.from = m.to;
      let best = -1e6;
      for (let j = 0; j < 15; j++) {
        const x = -145 + random() * 130,
          y = -74 - random() * 150;
        const dist = Math.hypot(m.from[0] - x, m.from[1] - y);
        const near = Math.min(
          100,
          ...[...units.values()]
            .filter((b) => b !== h && b.move)
            .map((b) => Math.hypot(x - b.move.to[0], y - b.move.to[1])),
        );
        const score =
          (m.style === 'run' ? (x - m.from[0]) * 0.33 - Math.abs(y - m.from[1]) * 0.86 : 0) +
          Math.min(near, 53) * 2 -
          Math.abs(dist - 52) * 0.42 +
          random() * 16;
        if (score > best) {
          best = score;
          m.to = [x, y];
        }
      }
      m.start = now;
      m.end = now + 520 + random() * 220;
      m.next = m.end + 3450 + random() * 1600;
    }
    const phase = now / (485 + 34 * i) + m.phase;
    function pose(delay) {
      const t = clamp((now - delay - m.start) / (m.end - m.start)),
        k = t * t * (3 - 2 * t),
        lift = Math.sin(t * Math.PI);
      return [
        m.from[0] + (m.to[0] - m.from[0]) * k,
        m.from[1] +
          (m.to[1] - m.from[1]) * k -
          (m.style === 'jump' ? m.arc * lift : 0) +
          1.8 * Math.sin(phase) * (1 - lift),
        lift,
      ];
    }
    const [ox, oy, lift] = pose(0),
      bx = s.player.x + ox * q,
      by = s.player.y + oy * q;
    const remain = clamp((a.expiresAt - now) / 360);
    const fade = remain * remain * (3 - 2 * remain);
    const alpha = (high ? 0.74 : 0.62) * clamp(birth / 75) * fade;
    let x = bx,
      y = by,
      frame = 'guard' + (Math.floor(now / 475 + i) % 2);
    const gesture = now - m.act;
    if (lift > 0.03) {
      const u = clamp((now - m.start) / (m.end - m.start));
      if (m.style === 'run') frame = 'walk' + Math.floor(u * 12);
      else if (m.style === 'jump') frame = u < 0.22 ? 'walk1' : u < 0.7 ? 'walk4' : 'walk7';
      else frame = 'guard1';
    } else if (gesture < 1100) {
      const step = Math.floor(gesture / 137.5);
      frame = [
        ['guard0', 'ready0', 'ready2', 'ready2', 'ready2', 'ready0', 'guard1', 'guard0'],
        ['guard1', 'idle0', 'idle0', 'idle8', 'idle8', 'idle0', 'guard0', 'guard1'],
        ['guard1', 'guard0', 'ready0', 'ready0', 'ready2', 'ready0', 'guard0', 'guard1'],
      ][m.kind][step];
    }
    const rot = 0.017 * Math.sin(phase) + (m.style === 'jump' ? -0.16 : m.style === 'run' ? 0.12 : 0) * lift;
    h.trail.forEach((img, j) => {
      const [tx, ty] = pose((j + 1) * 53);
      img
        .setVisible(age >= 345 && lift > 0.05)
        .setFrame(frame)
        .setRotation(rot)
        .setScale(0.61)
        .setPosition(s.player.x + tx * q, s.player.y + ty * q)
        .setAlpha((0.24 - 0.115 * j) * lift * q * fade);
    });
    h.body.setRotation(age < 345 ? 0 : rot).setFlipX(false);
    if (age < 345) {
      const dy = [-1, -2, -44, -43, -62][i],
        dx = [-37, 39, -39, 42, 1][i];
      const px = h.tx + dx,
        py = h.ty + dy;
      h.body.setFlipX(dx > 0 && age < 196);
      let k = 1 - clamp((age - 122) / 223);
      k = k * k * (3 - 2 * k);
      x = bx + (px - bx) * k;
      y = by + (py - by) * k;
      frame = 'attack' + Math.min(5, Math.floor(age / 35));
      const f = clamp(1 - age / 165);
      if (f > 0) {
        for (let j = 0; j < 2; j++)
          h.trail[j]
            .setVisible(true)
            .setFrame('walk4')
            .setPosition(px + (bx - px) * (0.23 + 0.25 * j) * f, py + (by - py) * (0.23 + 0.25 * j) * f)
            .setAlpha((0.17 - 0.06 * j) * f * fade);
        fx.fillStyle(0x8856ff, 0.24 * f).fillTriangle(bx, by - 8, px, py - 23, px, py + 10);
        fx.fillStyle(0xe1ccff, 0.77 * f).fillTriangle(bx, by - 6, px, py - 6, px, py - 10);
        const sign = i % 2 ? 1 : -1,
          cy = h.ty - 6 - i * 5,
          cx = h.tx;
        const ax = cx - 31 * f,
          ay = cy - 30 * sign * f,
          ex = cx + 29,
          ey = cy + 27 * sign;
        flash.fillStyle(0x964aff, 0.58 * f).fillTriangle(ax, ay, ex, ey, cx, cy + sign * 12);
        flash.fillStyle(0xf9ebff, f).fillTriangle(ax, ay, ex, ey, cx + 6, cy);
        for (let j = -1; j <= 1; j++) {
          const sx = cx + (1 - f) * (40 + j * 12),
            sy = cy + (1 - f) * j * 40;
          flash.fillStyle(0xefdaff, f).fillRect(sx, sy, 3, 3);
        }
      }
    } else if (a.nextAttackAt >= now && a.nextAttackAt - now < 95) frame = 'ready2';
    h.body
      .setVisible(true)
      .setPosition(x, y)
      .setFrame(frame)
      .setAlpha(alpha)
      .setDepth(19.85 - i * 0.03);
  }
  s.events.on('postupdate', render);
  s.events.once('shutdown', destroy);
  function destroy() {
    if (!tex.manager) return;
    s.events.off('postupdate', render);
    s.events.off('shutdown', destroy);
    for (const h of units.values()) {
      h.body.destroy();
      h.trail.forEach((t) => t.destroy());
    }
    units.clear();
    fx.destroy();
    flash.destroy();
    s.textures.remove(tex.key);
  }
  return { strike, destroy };
}
