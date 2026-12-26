export function createInstantStepView(s) {
  const v = s.player?.visual;
  if (!v || !s.textures?.exists('duel-hero')) return;
  const src = s.textures.get('duel-hero');
  if (!src.has('ready2')) return;
  const n = src.get('ready2').cutWidth;
  let high = false,
    removed = false,
    active = false;
  const names = ['ready2', 'walk4', 'attack0', 'attack1', 'attack2', 'attack3', 'attack4', 'attack5'];
  const tex = s.textures.createCanvas('instant-step-silver', n * names.length, n),
    c = tex.context;
  names.forEach((name, i) => {
    const f = src.get(name);
    c.drawImage(f.source.image, f.cutX, f.cutY, n, n, n * i, 0, n, n);
    tex.add(name, 0, n * i, 0, n, n);
  });
  let d = c.getImageData(0, 0, n * names.length, n),
    p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i],
      g = p[i + 1],
      b = p[i + 2],
      l = Math.min(1, (r * 0.4 + g * 0.7 + b * 0.65) / 240);
    const eye = r > 195 && g > 105;
    p[i] = eye ? 255 : 30 + 225 * l;
    p[i + 1] = eye ? 255 : 88 + 202 * l;
    p[i + 2] = eye ? 255 : 138 + 176 * l;
  }
  c.putImageData(d, 0, 0);
  tex.refresh();
  tex.setFilter(0);
  const make = () =>
    s.add.image(0, 0, tex.key, 'walk4').setDepth(21.4).setScale(0.74).setOrigin(0.5, 0.53).setVisible(false);
  const ghosts = Array.from({ length: 3 }, () => ({ img: make(), trail: [make(), make()], at: -9999 }));
  const line = s.add.graphics().setDepth(21.3),
    shine = s.add.graphics().setDepth(23);
  const clamp = (t) => Math.min(1, Math.max(0, t));
  let start = -1e5,
    count = 0,
    marks = [];
  const origin = make().setScale(0.9).setOrigin(v.originX, v.originY);
  function phase(num, returns) {
    active = true;
    high = returns;
    start = s.getGameplayTime();
    count = num;
    origin.setPosition(v.x, v.y).setFrame('ready2');
  }
  function cut(x, y, i, j) {
    if (removed) return;
    active = true;
    const at = s.getGameplayTime();
    const slope = [-0.065, 0.63, -0.66][i];
    Object.assign(ghosts[i], { at, x, y: y - 8, slope, j });
    marks.push({ at, x, y: y - 9 + (j ? 6 : -5), slope, j, i });
  }
  function blade(g, x, y, dx, dy, width, col, alpha) {
    const q = Math.hypot(dx, dy),
      a = (-dy * width) / q,
      b = (dx * width) / q;
    g.fillStyle(col, alpha)
      .fillTriangle(x - dx, y - dy, x + a, y + b, x - a, y - b)
      .fillTriangle(x + dx, y + dy, x + a, y + b, x - a, y - b);
  }
  function render() {
    if (!active) return;
    const now = s.getGameplayTime(),
      age = now - start;
    line.clear();
    shine.clear();
    origin.setVisible(age < 180).setAlpha(0.59 * clamp(1 - age / 180));
    ghosts.forEach((h, i) => {
      const dt = now - h.at;
      h.img.setVisible(false);
      h.trail.forEach((t) => t.setVisible(false));
      if (dt > 220 || i >= count) return;
      const dir = h.j ? -1 : 1,
        turn = high && !h.j;
      const dist = h.slope * dir > 0 ? 36 : 88;
      const loc = (t) => {
        let u = clamp(t / 85),
          r = dir * (-28 + (dist + 28) * (1 - (1 - u) ** 2));
        if (t < 0) r = dir * (-28 + Math.max(-70, t * 1.6));
        if (turn && t > 85) r = dist * (1 - 0.48 * clamp((t - 85) / 36) ** 2);
        return [h.x + r, h.y + r * h.slope + (i === 0 ? -2 : 0)];
      };
      const [x, y] = loc(dt),
        a = turn ? 0.94 : 0.95 * clamp((216 - dt) / 114);
      const pose =
        dt < 20
          ? 'attack0'
          : dt < 54
            ? 'attack1'
            : dt < 86
              ? 'attack2'
              : turn
                ? 'ready2'
                : dt < 130
                  ? 'attack3'
                  : 'attack4';
      h.img
        .setVisible(true)
        .setPosition(x, y)
        .setFrame(pose)
        .setFlipX(dir < 0)
        .setRotation(Math.atan(h.slope) * 0.75)
        .setAlpha(a);
      h.trail.forEach((t, j) => {
        const [xx, yy] = loc(dt - (j + 1) * 24);
        t.setPosition(xx, yy)
          .setVisible(dt < 125)
          .setFrame('walk4')
          .setFlipX(dir < 0)
          .setRotation(Math.atan(h.slope) * 0.72)
          .setAlpha((0.35 - 0.15 * j) * clamp((125 - dt) / 69));
      });
      const [tx, ty] = loc(dt - 69);
      line.fillStyle(0x47caff, 0.4 * clamp(1 - dt / 148)).fillTriangle(tx, ty, x, y - 12, x, y + 8);
      line.fillStyle(0xe3ffff, 0.8 * clamp(1 - dt / 150)).fillTriangle(tx, ty, x, y - 4, x, y + 1);
    });
    marks = marks.filter((m) => now - m.at < 176);
    for (const m of marks) {
      const u = (now - m.at) / 176,
        k = (1 - u) ** 1.35,
        dx = (m.i ? 65 : 89) * (1 - 0.33 * u),
        dy = dx * m.slope;
      blade(shine, m.x, m.y, dx, dy, 7 * k, 0x148cd9, 0.48 * k);
      blade(shine, m.x, m.y, dx, dy, 4 * k, 0x7affff, 0.95 * k);
      blade(shine, m.x, m.y, dx, dy, 2.2 * k, 0xffffff, k);
      if (high) {
        const x = m.x + (m.j ? -1 : 1) * u * 27,
          y = m.y + u * 12;
        blade(shine, x, y, 0, 17 * k, 2.5 * k, 0xffffff, k);
        blade(shine, x, y, 16 * k, 0, 2 * k, 0xffffff, k);
        for (let b = 0; b < 5; b++) {
          const t = b * 2.4 + m.i + 0.45 * m.j,
            xx = m.x + Math.cos(t) * (10 + 48 * u),
            yy = m.y + Math.sin(t) * (7 + 35 * u);
          blade(shine, xx, yy, Math.cos(t) * 5, Math.sin(t) * 5, 1.6, 0xcaefff, k);
        }
      }
    }
    if (age >= 180 && marks.length === 0 && ghosts.every((h) => now - h.at > 220)) active = false;
  }
  function destroy() {
    if (removed) return;
    removed = true;
    s.events.off('postupdate', render);
    s.events.off('shutdown', destroy);
    for (const h of ghosts) {
      h.img.destroy();
      h.trail.forEach((t) => t.destroy());
    }
    origin.destroy();
    line.destroy();
    shine.destroy();
    s.textures.remove(tex.key);
  }
  s.events.on('postupdate', render);
  s.events.once('shutdown', destroy);
  return { phase, cut, destroy };
}
