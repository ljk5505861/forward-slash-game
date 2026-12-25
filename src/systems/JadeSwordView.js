// 剑身实时绘制，图集的 49–84 帧保留青玉灵光。
const sheet = 'jade-sword'
const lastImpact = new WeakMap()
const mix = (a, b, t) => a + (b - a) * t
const aim = (e, position = e) => ({
  x: position.x - e.width * 0.23,
  y: position.y + e.height * 0.5 - (e.artHeight || e.height) * 0.43,
})

function restPose(s, sword, now, k) {
  const group = s.flyingSwords.swords.filter((q) => q.jade)
  const row = group.indexOf(sword) - (group.length - 1) / 2
  const single = group.length === 1
  const u = single ? 0 : 2 * row / (group.length - 1)
  const angle = single ? .187 : .091 - .355 * u
  // 以剑尖定位，剑柄向外展开，放大时剑尾可以超出屏幕。
  const tip = single ? 122 : 116 + 8 * u * u - 2 * u
  return {
    x: s.player.x - 180 + tip - 49 * k * Math.cos(angle),
    y: s.player.y - 23 + 15 * row - 49 * k * Math.sin(angle) + Math.sin(now * .004) * .75,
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
  function tick(x, y, angle, now, turn, flight, k, gold) {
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
      ctx.strokeStyle = gold ? '#6b3519' : '#193837'
      ctx.lineWidth = 1.35
      ctx.stroke(path)
      const grad = ctx.createLinearGradient(0, 0, pts.at(-1).x, pts.at(-1).y)
      pts.forEach((p, j) => {
        const v = Math.min(1, Math.max(0, 0.12 + 0.72 * p.fold + p.z * 0.065))
        grad.addColorStop(
          j / (pts.length - 1),
          gold ? `rgb(255,${Math.round(121 + 109 * v)},${Math.round(32 + 91 * v)})` : 'rgb(' +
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
    ctx.fillStyle = gold ? '#ffe8a4' : '#98d4a1'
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
function drawJade(g, roll, now) {
  const turn = Math.cos(roll * Math.PI * 2)
  const f = Math.abs(turn)
  const w = 1.55 + 3.55 * f
  const ink = 0x102f36, dark = 0x175457, jade = 0x58bf9d
  const mint = 0xb7f6cf, white = 0xf6fff0, gold = 0xffdf84, bronze = 0x946127
  const poly = (color, ...points) => g.fillStyle(color, 1).fillPoints(points.map(([x,y]) => ({x,y})),true)
  const dot = (x,y,r,color) => g.fillStyle(color,1).fillCircle(x,y,r)
  const body = (h, tip, color) => poly(color,[-17,-h],[38,-h*.9],[tip,0],[38,h*.9],[-17,h])
  const t = now / 1530
  const pulse = .5 + .5 * Math.sin(2 * Math.PI * t)
  const ice = 0x64ffdc, glow = 0x00eab5
  const gem = (x,y,rx,ry,c,a) => {
    taper(g,x-rx,y,x,y,ry,c,a)
    taper(g,x+rx,y,x,y,ry,c,a)
  }
  for (const side of [-1,1]) {
    const edge = side * w * .93
    gem(12,edge,37,6+3*pulse,glow,.18+.09*pulse)
    gem(12,edge,35,3.8,ice,.4)
    const q=(t+side*.34+1)%1
    const px=34-47*q
    const py=side*(w+2.7+1.8*Math.sin(q*Math.PI))
    gem(px,py,13,.83,0xdffff8,.96*Math.sin(q*Math.PI))
  }
  for(let i=0;i<4;i++){
    const u=(now/1080+.27*i)%1, size=Math.sin(u*Math.PI)
    const x=36-12*i-19*u, y=(i%2?1:-1)*(w+2+7*u)
    gem(x,y,2.2*size,3*size,glow,.8*size)
    gem(x,y,1.35*size,2.15*size,white,size)
  }
  body(w,49,ink)
  body(w-1.2,46.6,jade)
  const y = -(w-1.25)*Math.sign(turn)
  poly(white,[-15,y],[38,y*.9],[46.6,0],[-15,0])
  poly(mint,[-15,-y*.76],[37,-y*.63],[44,0],[-15,0])
  poly(dark,[-16,-.95],[34,-.74],[39,0],[34,.74],[-16,.95])
  g.fillStyle(ink,1).fillRect(-40,-3.3,24,6.6)
  g.fillStyle(dark,1).fillRect(-38,-2,21,4)
  for (let x=-34;x<-21;x+=3) poly(jade,[x,-1.9],[x+1,-1.9],[x-.4,1.9])
  for (const x of [-36,-21]) {
    g.fillStyle(bronze,1).fillRect(x,-3,2.5,6)
    g.fillStyle(gold,1).fillRect(x,-2.8,1.7,4)
  }
  dot(-40,0,5.2,ink)
  dot(-40,0,4,mint)
  dot(-40,0,3.2,jade)
  dot(-40,0,2.45,ink)
  dot(-40,0,1.35,0x8edcd1)
  poly(ink,[-23,0],[-16,-4.7],[-8,0],[-16,4.7])
  poly(gold,[-22,0],[-16,-3.6],[-9,0],[-16,3.6])
  for(const sign of [-1,1]) {
    const a = sign*(1+4.1*f)
    dot(-16,a,4.45,ink)
    dot(-16,a,3.45,gold)
    dot(-16,a,2.55,sign*turn<0?jade:dark)
    dot(-16.55,a-.55,1.5,mint)
    dot(-14.8,a+.3,1.15,jade)
  }
  poly(bronze,[-18,0],[-14,-2.6],[-10,0],[-14,2.6])
  poly(gold,[-16.5,0],[-14,-1.6],[-11,0],[-14,1.6])
}

// 金剑沿用玉剑的剑尖和飘带挂点，护手随原有轴向翻转收放。
function drawGold(g, now, roll) {
  const turn = Math.cos(roll * Math.PI * 2)
  const width = 2.4 + 2.3 * Math.abs(turn)
  const bronze = 0x643219, amber = 0xf59924, gold = 0xffda53, white = 0xffffda
  function diamond(x, y, rx, ry, color, alpha = 1) {
    taper(g, x - rx, y, x, y, ry, color, alpha)
    taper(g, x + rx, y, x, y, ry, color, alpha)
  }
  diamond(3, 0, 49, width + 8, amber, .17)
  diamond(4, 0, 46, width + 4, gold, .32)
  diamond(-29, 0, 17, 4, bronze)
  diamond(-29, 0, 16, 2, gold)
  diamond(-40, 0, 5, 5, bronze)
  diamond(-40, 0, 4, 3, white)
  for (const [tip, r, color] of [[49, width + 1.6, bronze], [47, width, amber], [44, width * .66, gold]]) {
    taper(g, tip, 0, -13, 0, r, color, 1)
  }
  g.fillStyle(white, 1).fillTriangle(-13, 0, 44, 0, -13, -width * turn)
  taper(g, 33, 0, -12, 0, 1.25, 0xbd5916, 1)
  for (const sign of [-1, 1]) {
    const y = sign * (3 + Math.abs(turn) * 9)
    taper(g, -5, y, -18, 0, 5, bronze, 1)
    taper(g, -7, y * .87, -18, 0, 3.4, gold, 1)
  }
  diamond(-16, 0, 10, 6, bronze)
  diamond(-16, 0, 8, 4.5, gold)
  diamond(-16, 0, 5, 3, 0xc33914)
  diamond(-16, 0, 2, 2, white)
  const t = (now % 1450) / 1450
  const x = -12 + 57 * t
  const light = Math.sin(t * Math.PI)
  diamond(x, 0, 13, 2, white, light)
  diamond(x, 0, 1.6, 8, white, light)
  for (let i = 0; i < 5; i++) {
    const u = (now / 900 + i * .37) % 1
    const size = Math.sin(u * Math.PI)
    diamond(-32 + i * 16 - 7 * u, (i % 2 ? 1 : -1) * (6 + 10 * u), 2 * size, 3 * size, gold)
  }
}

const impactDurationMs = 120

export function drawImpact(g, f, gold = false) {
  const ink = gold ? 0x904013 : 0x155655,
    mint = gold ? 0xffce49 : 0x8be4ca,
    pale = gold ? 0xffffdf : 0xf4ffed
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

// 神话连斩直接推进可见剑尖，命中与绘制使用同一个姿态。
export function attachJadeSword(s, sword) {
  const silk = swordSilk(s, sword.id)
  const blade = s.add.graphics().setDepth(146)
  const aura = s.add.image(0, 0, sheet, 49).setDepth(145)
  const flash = s.add.graphics().setDepth(150)
  let start, back, contact, impact, pose, lastTime
  sword.jade = {
    aim,
    advance(target) {
      const now = s.getGameplayTime()
      const k = sword.jade.displayScale
      pose ??= restPose(s, sword, now, k)
      if (!start || back) start = { ...pose, time: now }
      back = null
      const tip = 49 * k
      const x = pose.x + tip * Math.cos(pose.angle)
      const y = pose.y + tip * Math.sin(pose.angle)
      const p = aim(target)
      const dx = p.x - x, dy = p.y - y
      const distance = Math.hypot(dx, dy)
      const angle = distance > 0 ? Math.atan2(dy, dx) : pose.angle
      // 保留原追击速度系数，近身时走完最后一段，避免无限逼近。
      const step = Math.min(distance, Math.max(8, distance * Math.min(0.62, 0.2 * sword.flightSpeed)))
      pose = { x: x + (step - tip) * Math.cos(angle), y: y + (step - tip) * Math.sin(angle), angle }
      return step === distance
    },
    hit(point, target) {
      const now = s.getGameplayTime()
      contact = point
      if (lastImpact.get(target) === now) return
      lastImpact.set(target, now)
      impact = { time: now, target, gold: sword.jade.mythic }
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
      if (elapsed === 0) drawImpact(flash, 0, impact.gold)
      else {
        flash.clear()
        impact = null
      }
      return
    }
    const point = aim(target, visual)
    flash.setPosition(point.x, point.y)
    drawImpact(flash, elapsed / impactDurationMs, impact.gold)
  }
  function update() {
    const now = s.getGameplayTime()
    if (lastTime === now && !contact) return
    lastTime = now
    const k = sword.jade.displayScale ?? sword.bodyScale
    const rest = restPose(s, sword, now, k)
    const active = sword.state === 'attack' && sword.target
    pose ??= rest
    let roll = 0
    if (contact) {
      const origin = start ?? pose
      const angle = sword.jade.mythic ? pose.angle : Math.atan2(contact.y - origin.y, Math.max(1, contact.x - origin.x))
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
    const gold = sword.jade.mythic
    aura.visible = !gold
    blade.clear().setPosition(x, y).setRotation(angle).setScale(k)
    if (gold) {
      drawGold(blade, now + sword.id * 137, roll)
    } else {
      drawJade(blade, roll, now + sword.id * 283)
      aura
        .setFrame(49 + (Math.floor(now / 34) % 36))
        .setScale(1.1 * sword.glowScale, sword.glowScale)
        .setPosition(x + 16 * Math.cos(angle) * k, y + 16 * Math.sin(angle) * k)
        .setRotation(angle)
    }
    silk.tick(x, y, angle, now, roll * 2 * Math.PI, active ? 1 : back ? 0.62 : 0, k, gold)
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
