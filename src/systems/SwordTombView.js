// 剑冢只使用命中和击杀时的坐标快照，避免追踪已回收的敌人。
export function soulPosition(e) {
  return { x: e.x, y: e.y + e.height / 2 - (e.artHeight || e.height) * 0.43 }
}

export function createTombView(s, st, x, y) {
  const view = s.add.container(x, y).setDepth(139)
  const crown = s.add.image(0, 0, 'sword-tomb', 0)
  view.add(crown)
  const front = s.add.graphics().setDepth(136),
    back = s.add.graphics().setDepth(s.player.visual.depth - 0.5),
    light = s.add.graphics().setDepth(151),
    halo = s.add.graphics().setDepth(138)
  let shots = [],
    souls = [],
    start
  const clamp = (a) => Math.min(1, Math.max(0, a)),
    poly = (g, p, c, a) =>
      g.fillStyle(c, a).fillPoints(
        p.map(([x, y]) => ({ x, y })),
        true,
      )
  function ray(g, x, y, l, w, b, c, a) {
    const u = Math.cos(b),
      v = Math.sin(b)
    poly(
      g,
      [
        [x - u * l, y - v * l],
        [x - v * w, y + u * w],
        [x + u * l, y + v * l],
        [x + v * w, y - u * w],
      ],
      c,
      a,
    )
  }
  function glow(x, y, r, k) {
    for (let i = 4; i > 0; i--) halo.fillStyle(0xffb72a, k * 0.11).fillCircle(x, y, (r * i) / 4)
  }
  function sparkle(x, y, w, k, col) {
    ray(light, x, y, w, 1.3, 0, col, k)
    ray(light, x, y, w * 1.25, 1.3, 1.57, col, k)
  }
  function star(x, y, w, k) {
    ray(light, x, y, w, 1.2, 0, 0xffef89, k)
    ray(light, x, y, w * 1.5, 1.3, 1.57, 0xfffcdb, k)
  }

  function draw() {
    const now = s.getGameplayTime(),
      X = view.x,
      Y = (s.playerHealthBar?.bg.y ?? view.y + 62) - 62 + Math.sin(now * 0.003) * 1.6
    crown.y = Y - view.y
    const gold = !!st.domain
    for (const z of [front, back, light, halo]) z.clear()
    if (gold) {
      if (start === undefined) {
        start = now
        crown.setFrame(1)
      }
      const f = clamp((now - start) / 370),
        r = 1 - (1 - f) ** 3,
        cy = s.player.y - 8
      glow(X, Y, 38, 0.66 + 0.23 * Math.sin(now * 0.004))
      if (f < 1) {
        light.lineStyle(2, 0xffe987, 1 - f).strokeCircle(X, Y, r * 35)
        star(X, Y, 28 * (1 - f), 1 - f)
      }
      for (let i = 0; i < 8; i++) {
        const p = (i * 0.375 + now * 0.00072) % 1
        star(X + Math.sin(i * 4.22) * 36, Y + 16 - p * 43, 1.8 + 1.2 * Math.cos(i * 5), Math.sin(p * Math.PI))
      }
      star(X, Y + 1, 4 + 2 * Math.sin(now * 0.006), 0.93)

      for (let i = 0; i < st.domain.count; i++) {
        const a = now * 0.004 + (i * 2 * Math.PI) / st.domain.count,
          u = Math.cos(a),
          w = Math.sin(a),
          x = X + 112 * u * r,
          y = Y + (cy + 26 * w - Y) * r,
          g = w < 0 ? back : front
        const angle = Math.atan2(0.54 * w, u),
          c = Math.cos(angle),
          d = Math.sin(angle)
        const alpha = clamp(f * 3) * (0.9 + 0.1 * w) * (1 - 0.52 * clamp(1 - Math.abs(x - X) / 35))
        const sword = (p, col, o = 1) =>
          poly(
            g,
            p.map(([i, j]) => [x + i * c - j * d, y + i * d + j * c]),
            col,
            o * alpha,
          )
        for (let j = 0; j < 12; j++) {
          const h = j / 12,
            A = a - 0.51 * h,
            B = A - 0.043
          g.lineStyle(3.4 * (1 - h), 0xffac16, alpha * r * (1 - h) * 0.73).lineBetween(
            X + 112 * Math.cos(A),
            cy + 26 * Math.sin(A),
            X + 112 * Math.cos(B),
            cy + 26 * Math.sin(B),
          )
          g.lineStyle(1, 0xfffda8, alpha * r * (1 - h)).lineBetween(
            X + 112 * Math.cos(A),
            cy + 26 * Math.sin(A),
            X + 112 * Math.cos(B),
            cy + 26 * Math.sin(B),
          )
        }
        sword(
          [
            [-18, 0],
            [-11, -3],
            [-14, -9],
            [-6, -5],
            [14, -3],
            [25, 0],
            [14, 3],
            [-6, 5],
            [-14, 9],
            [-11, 3],
          ],
          0xffb90a,
          0.22,
        )
        sword(
          [
            [-18, 0],
            [-11, -3],
            [-14, -9],
            [-6, -5],
            [14, -3],
            [25, 0],
            [14, 3],
            [-6, 5],
            [-14, 9],
            [-11, 3],
          ],
          0x623011,
        )
        sword(
          [
            [-9, -3.5],
            [13, -2.3],
            [23, 0],
            [13, 2.3],
            [-9, 3.5],
          ],
          0xffad1a,
        )
        sword(
          [
            [-8, -3],
            [12, -2.2],
            [23, 0],
            [-8, 0],
          ],
          0xffffd6,
        )
        sword(
          [
            [-8, 0],
            [14, 0],
            [-7, 1.6],
          ],
          0xffe76a,
        )
        sword(
          [
            [-12, -7],
            [-6, -3],
            [-8, 0],
            [-6, 3],
            [-12, 7],
            [-10, 2],
            [-16, 0],
            [-10, -2],
          ],
          0xffcc49,
        )
        sword(
          [
            [-14, 0],
            [-10, -2.2],
            [-7, 0],
            [-10, 2.2],
          ],
          0xfff9c8,
        )
      }
    } else {
      const k = clamp(1 - (st.tomb.nextAt - now) / 260)
      if (k > 0) {
        light.fillStyle(0xe7aaff, 0.18 * k).fillCircle(X, Y + 2, 6 + 9 * k)
        sparkle(X, Y + 2, 14 * k, k, 0xffccff)
        for (let j = 0; j < 5; j++) {
          const a = -2.68 + 0.55 * j,
            r = 24 + (1 - k) * 15
          sparkle(X + r * Math.cos(a), Y + r * Math.sin(a), 2 * k, k, 0xfff3ff)
        }
      }
    }
    shots = shots.filter((h) => now - h.t < 210)
    for (const h of shots) {
      const k = 1 - (now - h.t) / 210
      if (!gold) {
        const q = clamp((now - h.t) / 148)
        for (let j = 0; j < 18 && q < 1; j++) {
          const t = j / 18,
            u = (j + 1) / 18
          const px = (v) => X + (h.x - X) * v + 22 * Math.sin(Math.PI * v)
          const py = (v) => Y + (h.y - Y) * v - 43 * Math.sin(Math.PI * v)
          light.lineStyle(4 * (1 - q), 0x6734cd, 0.65 * (1 - q)).lineBetween(px(t), py(t), px(u), py(u))
          light.lineStyle(1.6, 0xffdfff, 1 - q).lineBetween(px(t), py(t), px(u), py(u))
        }
        sparkle(X, Y, 14 * k, k, 0xffeaff)
      }
      for (let a of h.cross ? [0.83, -0.83] : [-0.83]) {
        const l = h.cross ? 36 : 65
        ray(light, h.x, h.y, l, 7 * k, a, gold ? 0xcc650a : 0x6426c0, 0.8 * k)
        ray(light, h.x, h.y, l, 4 * k, a, gold ? 0xffce20 : 0xc16bff, k)
        ray(light, h.x, h.y, l, 2 * k, a, 0xffffe9, k)
      }
      sparkle(h.x, h.y, 13 * k, k, gold ? 0xffef89 : 0xffdeff)
      if (!gold) {
        for (let i = 0; i < 8; i++) {
          const a = i * 2.4,
            r = 8 + (1 - k) * (15 + i * 3)
          sparkle(
            h.x + Math.cos(a) * r,
            h.y + Math.sin(a) * r + 9 * (1 - k),
            2.8 * k,
            k,
            i % 3 ? 0xffdeff : 0xffdd83,
          )
        }
      }
    }
    souls = souls.filter((h) => now - h.t < 730)
    for (const h of souls) {
      const p = (now - h.t) / 450
      if (p < 0) continue
      if (p >= 1) {
        const k = 1 - (p - 1) * 1.6
        light.lineStyle(1.5, gold ? 0xffef89 : 0xffd4ff, k * k).strokeCircle(X, Y, 5 + 24 * (1 - k))
        sparkle(X, Y, 17 * k, k, gold ? 0xffef89 : 0xffdeff)
        continue
      }
      for (let j = 10; j >= 0; j--) {
        const a = p - j * 0.022
        if (a < 0) continue
        const q = a * (0.53 + 0.47 * a),
          k = q * q * (2 - q),
          x = h.x + (X - h.x) * k + 9 * Math.sin(q * 2 * Math.PI),
          y = h.y + (Y - h.y) * q - 72 * Math.sin(q * Math.PI)
        light.fillStyle(gold ? 0xffc427 : 0xc585ff, 1 - j * 0.09).fillCircle(x, y, 6 - j * 0.5)
        if (!j) {
          sparkle(x, y, 8, 1, gold ? 0xffffc8 : 0xffdeff)
          light.fillStyle(0xffffee).fillCircle(x, y, 3.6)
        }
      }
    }
  }
  s.events.on('postupdate', draw)
  view.once('destroy', () => {
    s.events.off('postupdate', draw)
    for (const g of [front, back, light, halo]) g.destroy()
  })
  return {
    view,
    hit(point, cross) {
      shots.push({ ...point, cross, t: s.getGameplayTime() })
    },
    collect(point) {
      souls.push({ ...point, t: s.getGameplayTime() + 110 })
    },
  }
}
