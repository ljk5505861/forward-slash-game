export function createTracelessView(s) {
  const v = s.player.visual,
    fx = s.add.graphics().setDepth(22.2),
    bursts = [];
  const n = v.frame.cutWidth,
    tex = s.textures.createCanvas('traceless-glow', n, n),
    c = tex.context;
  const glow = s.add.image(0, 0, tex.key).setDepth(21.05).setOrigin(v.originX, v.originY).setVisible(false);
  let removed = false;
  function play(hi) {
    const at = s.getGameplayTime();
    bursts.push({ at, off: at * 0.00432 + bursts.length * 0.73, hi });
  }
  const clamp = (t) => Math.min(1, Math.max(0, t));
  function render() {
    if (!bursts.length) return;
    const now = s.getGameplayTime();
    fx.clear();
    glow.setVisible(false);
    while (bursts.length && now - bursts[0].at >= 404) bursts.shift();
    let bright = 0;
    for (const { at, off, hi } of bursts) {
      const age = now - at,
        x = v.x + 3,
        y = v.y - 3;
      for (let i = 0; i < (hi ? 6 : 3); i++) {
        const u = clamp((age - i * 8) / 235);
        if (u <= 0 || u >= 1) continue;
        const point = (t) => {
          const a = off + i * 2.39996 + t * 0.72,
            r = (1 - t * t) * (i % 2 ? 48 : 57);
          return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.82 + 9 * (1 - t)];
        };
        const k = Math.min(1, u * 6, (1 - u) * 6);
        let [px, py] = point(u);
        for (let j = 1; j <= 7; j++) {
          const [tx, ty] = point(Math.max(0, u - 0.036 * j));
          fx.lineStyle(hi ? 4 : 3, 0x00c97d, k * (8 - j) * 0.075).lineBetween(px, py, tx, ty);
          fx.lineStyle(hi ? 2 : 1.5, 0x94ffbc, k * (8 - j) * 0.125).lineBetween(px, py, tx, ty);
          px = tx;
          py = ty;
        }
        const [xx, yy] = point(u);
        fx.fillStyle(0x46ff94, 0.32 * k)
          .fillCircle(xx, yy, 4)
          .fillStyle(0xe3ffcf, k)
          .fillCircle(xx, yy, 1.7);
      }
      if (hi) {
        const u = clamp((age - 169) / 235);
        bright = Math.max(bright, Math.sin(u * Math.PI) * 0.36);
        for (let j = 0; j < 5 && u > 0 && u < 1; j++) {
          const xx = x + Math.cos(off + j * 2.4) * (12 + 16 * u),
            yy = y + Math.sin(off + j * 2.4) * 20 - u * 27,
            k = Math.sin(Math.PI * u);
          fx.fillStyle(0x72ffa0, k)
            .fillRect(xx - 1, yy - 4, 2, 8)
            .fillRect(xx - 3, yy - 1, 6, 2)
            .fillStyle(0xf3ffdc, k)
            .fillRect(xx - 1, yy - 1, 2, 2);
        }
      }
    }
    if (bright > 0) {
      const f = v.frame;
      c.clearRect(0, 0, n, n);
      c.drawImage(f.source.image, f.cutX, f.cutY, n, n, 0, 0, n, n);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#54ff9e';
      c.fillRect(0, 0, n, n);
      c.globalCompositeOperation = 'source-over';
      tex.refresh();
      glow
        .setVisible(true)
        .setPosition(v.x, v.y)
        .setScale(v.scaleX, v.scaleY)
        .setAlpha(bright * v.alpha);
    }
  }
  function destroy() {
    if (removed) return;
    removed = true;
    s.events.off('postupdate', render);
    s.events.off('shutdown', destroy);
    fx.destroy();
    glow.destroy();
    s.textures.remove(tex.key);
  }
  s.events.on('postupdate', render);
  s.events.once('shutdown', destroy);
  return { play, destroy };
}
