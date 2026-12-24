// 帧 0 为待机剑，1–48 为一圈轴向旋转，49–84 为青玉灵光。
const sheet = 'jade-sword'
const lastImpact = new WeakMap()
const mix = (a, b, t) => a + (b - a) * t
const aim = (e, position = e) => ({
  x: position.x - e.width * 0.23,
  y: position.y + e.height * 0.5 - (e.artHeight || e.height) * 0.43,
})

function restPose(s, sword, now) {
  const group = s.flyingSwords.swords.filter((q) => q.jade)
  const single = group.length <= 1
  const u = single ? 0 : (2 * group.indexOf(sword)) / (group.length - 1) - 1
  const angle = single ? 0.187 : 0.075 - 0.365 * u
  return {
    x: s.player.x - (single ? 73 : 87 - 14 * u * u + 4 * u) - 8 * Math.cos(angle),
    y:
      s.player.y +
      (single ? -25 : -27 + 33 * u) +
      Math.sin(now * 0.004 + sword.id * 0.23) * 0.75 -
      8 * Math.sin(angle),
    angle,
  }
}

// 两条飘带挂在同一枚玉环上，风从系结传到尾端。用深度和折角控制遮挡和明暗。
function swordSilk(s, id) {
  const key = 'jade-silk-' + id,
    tex = s.textures.createCanvas(key, 148, 148),
    ctx = tex.context
  const silk = s.add.image(0, 0, key).setDepth(145)
  let wind = 0,
    spin = 0,
    last = 0
  function tick(x, y, angle, now, turn, flight, k) {
    const dt = Math.min(50, now - last)
    last = now
    wind += (flight - wind) * (1 - Math.exp(-dt / 58))
    spin += (Math.sin(turn) - spin) * (1 - Math.exp(-dt / 23))
    const ca = Math.cos(angle),
      sa = Math.sin(angle)
    const t = now * 0.0047 + id * 0.53
    const h = 3.6 * Math.cos(turn)
    silk.setPosition(x - k * (40 * ca + h * sa), y + k * (h * ca - 40 * sa)).setScale(k / 2)
    ctx.setTransform(2, 0, 0, 2, 74, 74)
    ctx.clearRect(-37, -37, 74, 74)
    const bands = []
    for (const q of [-1, 1]) {
      let X = 0,
        Y = 0,
        Z = 0
      const pts = [],
        N = 18,
        len = (q < 0 ? 23 : 26) / N
      for (let j = 0; j <= N; j++) {
        const u = j / N,
          delayed = t - 6.4 * u + q * 0.55
        const gust =
          Math.sin(delayed) + 0.33 * Math.sin(1.9 * delayed + 0.8) + 0.6 * Math.cos(t * 0.59 - 2 * u)
        const bend = 0.3 + 0.56 * Math.exp(-u * 6) + q * 0.16 + 0.46 * gust + 0.14 * Math.sin(2.2 * t - 9 * u)
        const theta =
          bend * (1 - 0.87 * wind) - angle * wind + 0.3 * wind * Math.sin(turn - 4 * u) + 0.13 * spin
        const depth = 0.22 * Math.cos(delayed + 0.55) + q * 0.11 + 0.25 * wind * Math.cos(turn - u * 4)
        if (j) {
          X -= len * Math.cos(theta) * Math.cos(depth)
          Y += len * Math.sin(theta) * Math.cos(depth)
          Z += len * Math.sin(depth)
        }
        const fold = 0.5 + 0.5 * Math.cos(2.1 * delayed + 0.7 * q)
        const w =
          (0.7 + 0.85 * Math.sin(Math.PI * u) + 0.45 * u) *
          (0.57 + 0.43 * fold) *
          (1 - 0.6 * Math.max(0, 6 * u - 5))
        pts.push({ x: X, y: Y, z: Z, dx: w * Math.sin(theta), dy: w * Math.cos(theta), fold })
      }
      bands.push({ pts, depth: Z })
    }
    bands.sort((a, b) => a.depth - b.depth)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (const { pts } of bands) {
      const path = new Path2D()
      for (const p of pts) path.lineTo(p.x - p.dx, p.y - p.dy)
      for (let j = pts.length - 1; j >= 0; j--) {
        const p = pts[j]
        path.lineTo(p.x + p.dx, p.y + p.dy)
      }
      path.closePath()
      ctx.strokeStyle = '#193837'
      ctx.lineWidth = 1.35
      ctx.stroke(path)
      const grad = ctx.createLinearGradient(0, 0, pts.at(-1).x, pts.at(-1).y)
      pts.forEach((p, j) => {
        const v = Math.min(1, Math.max(0, 0.12 + 0.72 * p.fold + p.z * 0.065))
        grad.addColorStop(
          j / (pts.length - 1),
          'rgb(' +
            Math.round(75 + 113 * v) +
            ',' +
            Math.round(148 + 87 * v) +
            ',' +
            Math.round(119 + 68 * v) +
            ')',
        )
      })
      ctx.fillStyle = grad
      ctx.fill(path)
    }
    ctx.beginPath()
    ctx.arc(0, 0, 1.42, 0, Math.PI * 2)
    ctx.fillStyle = '#98d4a1'
    ctx.fill()
    ctx.strokeStyle = '#204435'
    ctx.lineWidth = 0.65
    ctx.stroke()
    tex.refresh()
  }
  return {
    tick,
    remove() {
      silk.destroy()
      s.textures.remove(key)
    },
  }
}
function taper(g, x, y, xx, yy, w, c, a) {
  const d = Math.hypot(xx - x, yy - y) || 1,
    u = ((yy - y) * w) / d,
    v = (-(xx - x) * w) / d
  g.fillStyle(c, a).fillTriangle(x, y, xx + u, yy + v, xx - u, yy - v)
}
const impactDurationMs = 120

export function drawImpact(g, f) {
  const ink = 0x155655,
    mint = 0x8be4ca,
    pale = 0xf4ffed
  g.clear()
  // 命中首帧完整展开，主剑痕收短，碎光继续向外散开。
  const w = (1 - f) ** 1.25
  g.setAlpha(1 - f)
  const stroke = (x1, y1, x2, y2, r, c) => {
    const m = x1 * 0.59 + x2 * 0.41,
      n = y1 * 0.59 + y2 * 0.41
    taper(g, x1, y1, m, n, r, c, 1)
    taper(g, x2, y2, m, n, r, c, 1)
  }
  const r = 58 - 16 * f,
    d = f * f * 14
  for (const [q, c] of [
    [5.8, ink],
    [4.3, mint],
    [2.2, pale],
  ])
    stroke(-14 + d, 0, r, 0, q * w, c)
  for (let j of [-1, 1]) {
    stroke(1 + 32 * f, j * 2, 43 + 5 * f, j * (11 + 4 * f), 2.15 * w, mint)
    for (let i = 0; i < 3; i++) {
      const xx = 14 + i * 12 + 12 * f,
        yy = j * (5 + (2 - i) * 6) * (1 + 0.6 * f)
      taper(g, xx + 9 * w, yy + j * 4 * w, xx, yy, 2 * w, i === 1 ? mint : pale, 1)
    }
  }
}

// 只移动美术层。神话连击仍由 FlyingSwordSystem 的逻辑位置判定到达。
export function attachJadeSword(s, sword) {
  const silk = swordSilk(s, sword.id)
  const blade = s.add.image(0, 0, sheet, 0).setDepth(146)
  const aura = s.add.image(0, 0, sheet, 49).setDepth(145)
  const flash = s.add.graphics().setDepth(150)
  let start, back, contact, impact, pose, lastTime
  sword.jade = {
    aim,
    hit(point, target) {
      const now = s.getGameplayTime()
      contact = point
      if (lastImpact.get(target) === now) return
      lastImpact.set(target, now)
      impact = { time: now, target }
      flash.setPosition(point.x, point.y)
    },
  }
  // 敌人的行走插值在 postupdate 完成，后生成的敌人也要用本帧显示位置。
  function followImpact() {
    if (!impact) return
    const { target, time } = impact
    const elapsed = s.getGameplayTime() - time
    const visual = target.visual ?? target
    if (elapsed >= impactDurationMs || target.active === false || visual.active === false) {
      // 击杀事件可能在伤害回调内销毁目标，首帧保留命中前的快照。
      if (elapsed === 0) drawImpact(flash, 0)
      else {
        flash.clear()
        impact = null
      }
      return
    }
    const point = aim(target, visual)
    flash.setPosition(point.x, point.y)
    drawImpact(flash, elapsed / impactDurationMs)
  }
  function update() {
    const now = s.getGameplayTime()
    if (lastTime === now && !contact) return
    lastTime = now
    const rest = restPose(s, sword, now),
      k = sword.bodyScale
    const active = sword.state === 'attack' && sword.target
    pose ??= rest
    let roll = 0
    if (contact) {
      const origin = start ?? pose
      const angle = Math.atan2(contact.y - origin.y, Math.max(1, contact.x - origin.x))
      // 49 像素长的前段在命中时刺入约 4 像素。
      pose = { x: contact.x - 45 * k * Math.cos(angle), y: contact.y - 45 * k * Math.sin(angle), angle }
      contact = null
      start = { ...pose, time: now }
    } else if (active) {
      if (!start || back) {
        start = { ...pose, time: now }
        back = null
      }
      const p = aim(sword.target)
      const angle = Math.atan2(p.y - start.y, Math.max(1, p.x - start.x))
      const elapsed = now - start.time
      if (sword.attackEndsAt) {
        const duration = Math.max(1, sword.attackEndsAt - start.time)
        const u = Math.min(1, elapsed / (duration + 9))
        roll = 2 * Math.min(1, elapsed / duration)
        pose = {
          x: mix(start.x, p.x - 49 * k * Math.cos(angle), u),
          y: mix(start.y, p.y - 49 * k * Math.sin(angle), u) - 8 * Math.sin(Math.PI * u) ** 2,
          angle: mix(start.angle, angle, Math.min(1, u * 3)),
        }
      } else {
        // 神话追击没有定时终点，每一段都跟随原有追击进度。
        const dx = sword.view.x - sword.target.x,
          dy = sword.view.y - (sword.target.y - 48)
        pose = { x: p.x + dx - 49 * k * Math.cos(angle), y: p.y + dy - 49 * k * Math.sin(angle), angle }
        roll = (elapsed / 95) % 1
      }
    }
    if (!active) {
      if (start && !back) {
        const dist = Math.abs(pose.x - rest.x)
        back = {
          ...pose,
          time: now,
          h: Math.min(7, dist * 0.044),
          duration: Math.min(355, 150 + 0.81 * dist),
        }
      }
      if (back) {
        const u = Math.min(1, Math.max(0, (now - back.time - 23) / back.duration)),
          t = u * u * (3 - 2 * u)
        roll = 2 * (1.22 * u - 0.22 * u * u * u)
        const arc = Math.sin(Math.PI * t)
        pose = {
          x: mix(back.x, rest.x, t),
          y: mix(back.y, rest.y, t) - 8 * arc * arc - back.h * arc,
          angle: mix(back.angle, rest.angle, t),
        }
        if (u >= 1) {
          back = null
          start = null
        }
      } else pose = rest
    }
    const { x, y, angle } = pose
    if (roll > 0 && roll < 2)
      blade
        .setFrame(1 + (Math.round(roll * 48) % 48))
        .setOrigin(0.5)
        .setRotation(angle)
    else
      blade
        .setFrame(0)
        .setOrigin(69.36 / 132, 32.5 / 68)
        .setRotation(angle - 0.187)
    blade.setPosition(x, y).setScale(k)
    aura
      .setFrame(49 + (Math.floor(now / 34) % 36))
      .setScale(1.1 * sword.glowScale, sword.glowScale)
      .setPosition(x + 16 * Math.cos(angle) * k, y + 16 * Math.sin(angle) * k)
      .setRotation(angle)
    silk.tick(x, y, angle, now, roll * 2 * Math.PI, active ? 1 : back ? 0.62 : 0, k)
  }
  s.events.on('postupdate', update)
  s.events.on('prerender', followImpact)
  sword.view.once('destroy', () => {
    s.events.off('postupdate', update)
    s.events.off('prerender', followImpact)
    sword.jade = null
    silk.remove()
    blade.destroy()
    aura.destroy()
    flash.destroy()
  })
}
