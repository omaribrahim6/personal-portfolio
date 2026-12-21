import { awards } from '../../content'
import { clamp, mix, rgba, rng, smooth, type Ctx } from './core'
import { beachEdge, fieldGround, hillCrest, scenes, type GROUND } from './scenes'

// The living things in each painting: fireflies, blown sand, light on water, flags, poppies, birds. Each is set up
// once for the size of its painting and then drawn over it, in the painting's own coordinates, with the sky above
// at negative y. They answer to two things: the moon at the pointer, and the lightning.

export type Moment = {
  /** Seconds. */
  t: number
  dt: number
  /** The pointer, in the painting's coordinates. Null when there is none. */
  lamp: [number, number] | null
  flash: number
  /** Draw something fixed to one sheet of the painting, wherever that sheet has slid to. */
  on: (sheet: number, paint: () => void) => void
}
type Draw = (ctx: Ctx, now: Moment) => void
type Alive = (W: number, H: number, lift: number) => Draw

const TAU = Math.PI * 2

/* ------------------------------------------------------------------ shared */

/** A few birds far off, in a loose line, gliding more than they flap. */
function birds(W: number, y: number, count: number, seed: number, color: string, size: number): Draw {
  const rand = rng(seed)
  const flock = Array.from({ length: count }, (_, i) => ({
    dx: -Math.abs(i - 1.6) * size * 4.4 - rand() * size * 3, dy: (i - 1.6) * size * 2.6 + rand() * size * 3, beat: rand() * TAU, pace: 5 + rand() * 1.6, size: size * (.8 + rand() * .4),
  }))
  return (ctx, { t }) => {
    const span = W + 400
    const lead = (t * 17 + seed * 137) % span - 200
    ctx.strokeStyle = color
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const b of flock) {
      const glide = clamp(Math.sin(t * .5 + b.beat) * 2.4)
      const wing = Math.sin(t * b.pace + b.beat) * .62 * glide + .22
      const x = lead + b.dx
      // The chapter's title is on the left. Birds come out of the haze once they are past it.
      ctx.globalAlpha = smooth(.44, .56, x / W)
      const by = y + b.dy + Math.sin(t * .6 + b.beat) * 5
      ctx.lineWidth = Math.max(1, b.size * .2)
      ctx.beginPath()
      ctx.moveTo(x - b.size, by - b.size * wing)
      ctx.quadraticCurveTo(x - b.size * .45, by - b.size * (wing * .9 + .16), x, by)
      ctx.quadraticCurveTo(x + b.size * .45, by - b.size * (wing * .9 + .16), x + b.size, by - b.size * wing)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
}

/** Petals coming loose and crossing on the wind. */
function petals(W: number, H: number, count: number, seed: number, high: number): Draw {
  const rand = rng(seed)
  const loose = Array.from({ length: count }, () => ({ x: rand() * W, y: mix(high, H * .95, rand()), v: 16 + rand() * 26, sway: rand() * TAU, size: 1.8 + rand() * 2.4, hot: rand() }))
  return (ctx, { t, dt, lamp }) => {
    for (const p of loose) {
      let vx = p.v + Math.sin(t * .4 + p.sway) * 14, vy = Math.sin(t * .9 + p.sway) * 11 - 1.5
      if (lamp) {
        const dx = p.x - lamp[0], dy = p.y - lamp[1], near = Math.exp(-(dx * dx + dy * dy) / 9000)
        vx += dx * near * 2.4
        vy += dy * near * 2.4
      }
      p.x += vx * dt
      p.y += vy * dt
      if (p.x > W + 12) { p.x = -12; p.y = mix(high, H * .95, (p.y * 7.13 % 1 + 1) % 1) }
      if (p.y < high - 30 || p.y > H) p.y = clamp(p.y, high, H * .95)
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(t * .9 + p.sway)
      ctx.scale(1, .35 + .6 * Math.abs(Math.sin(t * 1.7 + p.sway)))
      ctx.fillStyle = p.hot > .5 ? '#f2663a' : '#e3432c'
      ctx.globalAlpha = .9
      ctx.beginPath()
      ctx.ellipse(0, 0, p.size, p.size * .72, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    ctx.globalAlpha = 1
  }
}

/** Light catching the water: short dashes that come and go. `spread` keeps them inside a path, if there is one. */
function glitter(count: number, seed: number, color: string, place: (rand: () => number) => [number, number, number, number]): Draw {
  const rand = rng(seed)
  const glints = Array.from({ length: count }, () => ({ at: place(rand), phase: rand() * TAU, pace: 1.1 + rand() * 2.6 }))
  return (ctx, { t }) => {
    ctx.fillStyle = color
    for (const { at: [x, y, w, h], phase, pace } of glints) {
      const on = Math.sin(t * pace + phase)
      if (on < .1) continue
      ctx.globalAlpha = on * on
      const wide = w * (.5 + .5 * on)
      ctx.fillRect(x - wide / 2 + Math.sin(t * .7 + phase) * w * .3, y, wide, h)
    }
    ctx.globalAlpha = 1
  }
}

/* --------------------------------------------------------------- the plates */

// I. Fireflies in the grass. They are drawn to the moon you are holding. When lightning goes off in the cloud,
// the ridge underneath it is lit from behind.
const ridge: Alive = (W, H) => {
  const rand = rng(301)
  const flies = Array.from({ length: Math.round(clamp(W / 42, 12, 38)) }, () => {
    const x = rand() * W, y = H * mix(.66, .97, rand())
    return { x, y, hx: x, hy: y, a: rand() * TAU, phase: rand() * TAU, pace: .5 + rand() * .8, size: 1 + rand() * 1.1 }
  })
  const crest = scenes.ridge.ground!
  return (ctx, { t, dt, lamp, flash, on }) => {
    if (flash > .01) on(1, () => {
      ctx.beginPath()
      for (let x = W * .3; x <= W * .95; x += 6) ctx.lineTo(x, crest(x / W, W, H) * H - H * .012)
      ctx.strokeStyle = rgba('#ffe3d6', flash * .95)
      ctx.lineWidth = 2.2
      ctx.stroke()
      ctx.lineTo(W * .95, H)
      ctx.lineTo(W * .3, H)
      ctx.clip()
      const wash = ctx.createRadialGradient(W * .62, H * .1, 0, W * .62, H * .1, H * .8)
      wash.addColorStop(0, rgba('#ff9f98', flash * .42))
      wash.addColorStop(1, rgba('#ff9f98', 0))
      ctx.fillStyle = wash
      ctx.fillRect(0, 0, W, H)
    })
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const f of flies) {
      f.a += (Math.sin(t * .7 + f.phase) * 1.4) * dt
      let vx = Math.cos(f.a) * 9 + (f.hx - f.x) * .1, vy = Math.sin(f.a) * 6 + (f.hy - f.y) * .16
      let called = 0
      if (lamp) {
        const dx = lamp[0] - f.x, dy = lamp[1] - f.y, d = Math.hypot(dx, dy) || 1
        called = clamp(1 - d / 230)
        // They come close and circle it rather than landing on it.
        const pull = called * (d > 34 ? 95 : -40)
        vx += dx / d * pull - dy / d * called * 46
        vy += dy / d * pull + dx / d * called * 46
      }
      f.x += vx * dt
      f.y += vy * dt
      const lit = Math.max(called * .8, Math.pow(clamp(Math.sin(t * f.pace + f.phase) * .5 + .5), 2.4))
      if (lit < .03) continue
      const r = f.size * 7
      const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r)
      glow.addColorStop(0, rgba('#ffd98a', .62 * lit))
      glow.addColorStop(.3, rgba('#f6b455', .2 * lit))
      glow.addColorStop(1, rgba('#f6b455', 0))
      ctx.fillStyle = glow
      ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2)
      ctx.fillStyle = rgba('#fff3cf', lit)
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.size, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }
}

// II. Wind taking sand off the crests, and the pool moving under the moon.
const dunes: Alive = (W, H) => {
  const rand = rng(302)
  // Along the top of each dune, on the side the wind blows over. The last number is the sheet the dune is on.
  const crests: [number, number, number, number, number][] = [[.5, .1, .92, .72, 1], [.22, .34, .54, .74, 1], [.87, .2, 1.2, .7, 0], [.1, .24, .44, .7, 0]]
  const grains = Array.from({ length: Math.round(clamp(W / 5, 90, 260)) }, () => ({ c: crests[Math.floor(rand() * rand() * crests.length)], along: Math.pow(rand(), 1.7) * .4, life: rand(), v: .35 + rand() * .5, rise: rand(), len: 6 + rand() * 16 }))
  const k = clamp((2.1 - W / H) / 1.1)
  const cx = W * mix(.7, .72, k), cy = H * .755, rx = Math.min(W * .19, H * .62), ry = H * .062
  const pool = glitter(26, 303, '#dff2ff', r => {
    const a = r() * TAU, d = Math.sqrt(r()) * .86
    return [cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, 6 + r() * 20, 1]
  })
  return (ctx, now) => {
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#ffd2b8'
    for (const sheet of [0, 1]) now.on(sheet, () => { for (const g of grains) {
      const [px, py, ex, ey, on] = g.c
      if (on !== sheet) continue
      g.life += g.v * now.dt
      if (g.life > 1) g.life -= 1
      const gust = .55 + .45 * Math.sin(now.t * .55 + px * 9)
      const x = W * mix(px, ex, g.along), y = H * mix(py, ey, Math.pow(g.along, 1.55) * .86 + g.along * .1)
      const far = g.life * H * .5 * (.5 + gust * .5)
      const dy = -Math.sin(g.life * 2.6) * H * .05 * g.rise + g.life * g.life * H * .06
      ctx.globalAlpha = Math.sin(Math.PI * g.life) * .5 * gust
      ctx.lineWidth = .9
      ctx.beginPath()
      ctx.moveTo(x + far, y + dy)
      ctx.lineTo(x + far + g.len, y + dy + g.len * .1)
      ctx.stroke()
    } })
    ctx.globalAlpha = 1
    now.on(2, () => pool(ctx, now))
  }
}

// III. The sea at first light, and petals from the poppies in front.
const arch: Alive = (W, H) => {
  // Open water, left of the hedge.
  const clear = Math.max(W * .5, Math.max(W * .72, W - H * .62) - H * .62) - H * .16
  const sea = glitter(Math.round(clamp(W / 14, 30, 110)), 304, '#fff0ea', r => {
    const d = Math.pow(r(), 1.5)
    return [r() * clear, H * mix(.507, .75, d), mix(4, 22, d) * (.6 + r()), mix(.8, 1.8, d)]
  })
  const wind = petals(W, H, Math.round(clamp(W / 90, 6, 16)), 305, H * .55)
  const gulls = birds(W, H * -.12, 4, 6, 'rgba(24,26,96,.62)', clamp(H / 50, 6, 10))
  return (ctx, now) => {
    now.on(0, () => sea(ctx, now))
    gulls(ctx, now)
    wind(ctx, now)
  }
}

// IV. The flags on the hill are flying, one for each thing broken into, and gold for the one that was given.
const summit: Alive = (W, H) => {
  const s = H / 400
  const flags = awards.flatMap((award, index) => {
    if (award.mode === 'built') return []
    const t = .07 + .46 * index / Math.max(1, awards.length - 1)
    return [{ x: W * t, y: H * hillCrest(t) + 1 - (11 + (index % 3) * 2) * s, color: award.mode === 'named' ? '#f6b455' : '#ee5a44', phase: index * 1.3 }]
  })
  const flock = birds(W, H * -.02, 5, 9, 'rgba(24,26,96,.6)', clamp(H / 48, 6, 10))
  const wind = petals(W, H, Math.round(clamp(W / 110, 5, 13)), 306, H * .7)
  return (ctx, now) => {
    flock(ctx, now)
    now.on(0, () => { for (const f of flags) {
      const long = 9.5 * s, tall = 5.4 * s
      ctx.fillStyle = f.color
      ctx.beginPath()
      ctx.moveTo(f.x, f.y)
      const wave = (u: number) => Math.sin(now.t * 5.2 + f.phase - u * 4.2) * 1.15 * s * u
      for (let u = 0; u <= 1.001; u += .2) ctx.lineTo(f.x + long * u, f.y + tall * .5 * u + wave(u))
      for (let u = 1; u >= -.001; u -= .2) ctx.lineTo(f.x + long * u, f.y + tall * (1 - .5 * u) + wave(u))
      ctx.fill()
    } })
    wind(ctx, now)
  }
}

// V. The field in flower. The nearest poppies stand on their own stems: they move with the wind, and part
// around the pointer like grass around a hand.
const field: Alive = (W, H) => {
  const rand = rng(307)
  const s = H / 400
  const stand = Array.from({ length: Math.round(clamp(W / 8.5, 46, 220)) }, () => {
    const d = Math.pow(rand(), .8)
    const x = rand() * W
    const top = H * fieldGround(x / W) + H * .13
    return { x, y: mix(top, H * 1.02, d), size: (3.4 + d * 6.4) * s, tall: (13 + d * 22) * s * (.8 + rand() * .4), hot: rand(), phase: rand() * TAU, lean: 0, own: (rand() - .5) * .3 }
  }).sort((a, b) => a.y - b.y)
  const wind = petals(W, H, Math.round(clamp(W / 80, 6, 18)), 308, H * .3)
  const flock = birds(W, H * -.18, 4, 4, 'rgba(24,26,96,.55)', clamp(H / 50, 6, 9))
  return (ctx, now) => {
    flock(ctx, now)
    ctx.lineCap = 'round'
    for (const p of stand) {
      // Gusts cross the field from the left, so the flowers bow one after another.
      const gust = Math.sin(now.t * 1.25 - p.x / W * 7 + p.phase * .25) * .13 + Math.sin(now.t * 2.7 + p.phase) * .04
      let away = 0
      if (now.lamp) {
        const dx = p.x - now.lamp[0], dy = p.y - p.tall * .6 - now.lamp[1]
        away = (dx >= 0 ? 1 : -1) * Math.exp(-(dx * dx + dy * dy * 1.6) / 9500) * 1.15
      }
      p.lean += (away - p.lean) * Math.min(1, now.dt * 7)
      const a = p.own + gust + p.lean
      const hx = p.x + Math.sin(a) * p.tall, hy = p.y - Math.cos(a) * p.tall
      ctx.strokeStyle = 'rgba(9,12,52,.82)'
      ctx.lineWidth = Math.max(.8, p.size * .15)
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.quadraticCurveTo(p.x + Math.sin(p.own) * p.tall * .4, p.y - p.tall * .6, hx, hy)
      ctx.stroke()
      ctx.save()
      ctx.translate(hx, hy)
      ctx.rotate(a * .9)
      const z = p.size
      ctx.fillStyle = p.hot > .8 ? '#c4312b' : '#b92a2c'
      ctx.beginPath()
      ctx.ellipse(0, -z * .22, z * .62, z * .46, 0, 0, TAU)
      ctx.fill()
      ctx.fillStyle = p.hot > .6 ? '#f56f42' : p.hot > .2 ? '#e9482f' : '#d13a30'
      ctx.beginPath()
      ctx.ellipse(-z * .32, 0, z * .56, z * .46, -.42, 0, TAU)
      ctx.ellipse(z * .33, -z * .03, z * .54, z * .45, .46, 0, TAU)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,182,134,.6)'
      ctx.beginPath()
      ctx.ellipse(-z * .3, -z * .2, z * .3, z * .12, -.4, 0, TAU)
      ctx.ellipse(z * .34, -z * .22, z * .28, z * .11, .4, 0, TAU)
      ctx.fill()
      ctx.fillStyle = 'rgba(36,8,26,.85)'
      ctx.beginPath()
      ctx.ellipse(0, z * .02, z * .17, z * .14, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    // The feet of the nearest ones go down into the dark the next chapter is written on.
    const foot = ctx.createLinearGradient(0, H * .88, 0, H)
    foot.addColorStop(0, 'rgba(23,24,80,0)')
    foot.addColorStop(1, 'rgba(23,24,80,1)')
    ctx.fillStyle = foot
    ctx.fillRect(0, H * .88, W, H * .12 + 1)
    wind(ctx, now)
  }
}

// VI. Birds between the islands, below the sun.
const islands: Alive = (W, H) => {
  const near = birds(W, H * .06, 5, 3, 'rgba(48,34,110,.7)', clamp(H / 40, 7, 12))
  const far = birds(W, H * .3, 4, 12, 'rgba(96,74,150,.5)', clamp(H / 75, 4, 7))
  const wind = petals(W, H, Math.round(clamp(W / 120, 5, 12)), 309, H * .72)
  return (ctx, now) => { far(ctx, now); near(ctx, now); wind(ctx, now) }
}

// VII. The sun's road on the water, and the last of each wave running up the sand.
const shore: Alive = (W, H) => {
  const s = H / 400
  const horizon = H * .24
  const dry = H * .4 // the hedge stands in front of everything left of here
  const road = glitter(190, 310, '#fff0cf', r => {
    const d = Math.pow(r(), 1.25)
    return [W * .7 + (r() - .5) * mix(20, 210, d) * s, mix(horizon + 2, H * .66, d), mix(5, 30, d) * s * (.4 + r()), mix(1, 2.4, d) * s]
  })
  const gulls = birds(W, H * -.3, 5, 7, 'rgba(60,40,120,.62)', clamp(H / 44, 7, 11))
  return (ctx, now) => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, H * .6)
    ctx.clip()
    now.on(0, () => road(ctx, now))
    ctx.restore()
    gulls(ctx, now)
    // In quickly, out slowly, leaving the sand wet behind it.
    const cycle = (now.t / 6.4) % 1
    const reach = Math.sin(Math.PI * Math.pow(cycle, .62)) * H * .03
    const edge = (x: number, off: number) => H * beachEdge(x / W) + off + Math.sin(x * .013 + now.t * .5) * 2.6 * s + Math.sin(x * .034 - now.t * .3) * 1.4 * s
    ctx.beginPath()
    for (let x = dry; x <= W + 8; x += 8) ctx.lineTo(x, edge(x, -3 * s))
    for (let x = W + 8; x >= dry; x -= 8) ctx.lineTo(x, edge(x, reach))
    ctx.fillStyle = 'rgba(112,122,222,.34)'
    ctx.fill()
    ctx.beginPath()
    for (let x = dry; x <= W + 8; x += 8) ctx.lineTo(x, edge(x, reach))
    ctx.strokeStyle = `rgba(255,255,255,${(.95 - cycle * .5).toFixed(2)})`
    ctx.lineWidth = 2.4 * s
    ctx.lineCap = 'round'
    ctx.stroke()
  }
}

export const lives: Record<keyof typeof GROUND, Alive> = { ridge, dunes, arch, summit, field, islands, shore }
