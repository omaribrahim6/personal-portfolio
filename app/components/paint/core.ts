import { landform, pile, type Ball } from './relief'

// The painting kit. Everything the terrain is made of is drawn with these, once, onto a 2D canvas. Land and leaves
// are handed to the relief renderer, which works them out per pixel; where that is not available they are smooth
// forms with thousands of small dabs over them.

export type Ctx = CanvasRenderingContext2D
export type Fn = (x: number) => number
export type Vec = [number, number]

/** Seeded random, so every visitor gets the same painting. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Smooth 1D noise in 0..1. */
export function noise1(seed: number): Fn {
  const rand = rng(seed)
  const values = Array.from({ length: 64 }, rand)
  return x => {
    const i = Math.floor(x)
    const t = x - i
    const a = values[((i % 64) + 64) % 64]
    const b = values[(((i + 1) % 64) + 64) % 64]
    return a + (b - a) * t * t * (3 - 2 * t)
  }
}

export const bump = (t: number) => Math.exp(-t * t)
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

export function hex(color: string): [number, number, number] {
  const n = parseInt(color.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export function rgba(color: string, alpha: number) {
  const [r, g, b] = hex(color)
  return `rgba(${r},${g},${b},${alpha})`
}
export function blend(a: string, b: string, t: number) {
  const x = hex(a), y = hex(b)
  return `rgb(${Math.round(mix(x[0], y[0], t))},${Math.round(mix(x[1], y[1], t))},${Math.round(mix(x[2], y[2], t))})`
}

function trace(ctx: Ctx, W: number, y: Fn, offset = 0, from = 0, to = W) {
  ctx.moveTo(from, y(from) + offset)
  for (let x = from + 3; x < to; x += 3) ctx.lineTo(x, y(x) + offset)
  ctx.lineTo(to, y(to) + offset)
}

export function below(ctx: Ctx, W: number, H: number, y: Fn) {
  ctx.beginPath()
  trace(ctx, W, y)
  ctx.lineTo(W, H + 2)
  ctx.lineTo(0, H + 2)
  ctx.closePath()
}

/** How many dots go into one fill. A fill cannot be interrupted, so thousands in one would hold up the page's frames. */
const HANDFUL = 900

/** Many small dots, a handful to a fill. In the worker, each handful is waited for before the next. */
export function dots(ctx: Ctx, color: string, points: number[], alpha = 1) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  for (let from = 0; from < points.length; from += HANDFUL * 3) {
    const to = Math.min(points.length, from + HANDFUL * 3)
    ctx.beginPath()
    for (let i = from; i < to; i += 3) {
      const r = points[i + 2]
      ctx.moveTo(points[i] + r, points[i + 1])
      ctx.arc(points[i], points[i + 1], r, 0, 6.2832)
    }
    ctx.fill()
    if (to - from === HANDFUL * 3 && typeof document === 'undefined') ctx.getImageData(0, 0, 1, 1)
  }
  ctx.globalAlpha = 1
}

/** A canvas to work on, wherever this is running: in a worker there is no document. */
export function sheetOf(width: number, height: number): HTMLCanvasElement {
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height) as unknown as HTMLCanvasElement
  return Object.assign(document.createElement('canvas'), { width, height })
}

export type Hill = {
  top: string
  bottom: string
  /** How far down the top colour takes to become the bottom colour. */
  depth: number
  /** Colour of the light catching the crest, and which way a slope has to face to catch it (1 = facing right). */
  rim?: string
  rimSide?: 1 | -1
  rimStrength?: number
  /** Contour rows following the form, like a planted field. */
  rows?: string
  rowCount?: number
  rowAlpha?: number
  /** Stipple: light dabs near the crest, dark ones lower down. */
  light?: string
  dark?: string
  density?: number
  seed?: number
  /** Low bushes, bare stone and long grass: how much of each, 0 to 1. */
  scrub?: number
  stone?: number
  grass?: number
  /** Mist gathering toward the foot of it, for land that is further off. */
  mist?: string
  mistAmount?: number
}

/** A landform: everything below the curve, shaded from its crest downward. */
export function hill(ctx: Ctx, W: number, H: number, y: Fn, o: Hill) {
  const done = landform(ctx, W, H, Math.max(H / 400, .55), y, {
    top: o.top, bottom: o.bottom, depth: o.depth, light: o.light ?? o.top, dark: o.dark ?? o.bottom,
    rim: o.rim ?? o.light ?? o.top, rimSide: o.rimSide ?? 1, rimStrength: o.rim ? o.rimStrength ?? 1 : .12,
    rows: o.rows ?? o.top, rowCount: o.rows ? o.rowCount ?? 14 : 0, rowAlpha: o.rowAlpha ?? .2,
    scrub: o.scrub ?? 0, stone: o.stone ?? 0, grass: o.grass ?? 1, mist: o.mist ?? o.bottom, mistAmount: o.mistAmount ?? 0, seed: o.seed ?? 1,
  })
  if (done) return
  let crest = H
  for (let x = 0; x <= W; x += 6) crest = Math.min(crest, y(x))
  const fill = ctx.createLinearGradient(0, crest, 0, crest + o.depth)
  fill.addColorStop(0, o.top)
  fill.addColorStop(1, o.bottom)

  ctx.save()
  below(ctx, W, H, y)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.clip()

  if (o.rows) {
    const count = o.rowCount ?? 14
    ctx.strokeStyle = o.rows
    ctx.lineWidth = 1
    for (let k = 1; k <= count; k++) {
      const t = k / count
      ctx.globalAlpha = (o.rowAlpha ?? .2) * (1 - t * .8)
      ctx.beginPath()
      // Rows spread apart as they come toward the viewer, and flatten out.
      const offset = Math.pow(t, 1.7) * o.depth * 1.1
      ctx.moveTo(0, crest + (y(0) - crest) * (1 - t * .45) + offset)
      for (let x = 4; x <= W; x += 4) ctx.lineTo(x, crest + (y(x) - crest) * (1 - t * .45) + offset)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  if (o.light || o.dark) {
    const rand = rng(o.seed ?? 1)
    const count = Math.round(W * o.depth / 95 * (o.density ?? 1))
    const light: number[] = [], dark: number[] = []
    for (let i = 0; i < count; i++) {
      const x = rand() * W
      const d = Math.pow(rand(), 1.5) * o.depth * 1.2
      const size = .45 + rand() * .85
      ;(rand() > d / o.depth * .9 ? light : dark).push(x, y(x) + d + 1, size)
    }
    if (o.light) dots(ctx, o.light, light, .38)
    if (o.dark) dots(ctx, o.dark, dark, .35)
  }

  if (o.rim) {
    const side = o.rimSide ?? 1
    const strength = o.rimStrength ?? 1
    ctx.strokeStyle = o.rim
    ctx.lineCap = 'round'
    for (const [width, alpha, drop] of [[11, .1, 5], [5, .22, 2.5], [1.6, .95, .8]] as const) {
      ctx.lineWidth = width
      for (let x = 0; x < W; x += 4) {
        const y0 = y(x), y1 = y(x + 4)
        const facing = clamp((y1 - y0) / 4 * side * 2.2 + .42)
        if (facing < .04) continue
        ctx.globalAlpha = alpha * facing * strength
        ctx.beginPath()
        ctx.moveTo(x, y0 + drop)
        ctx.lineTo(x + 4, y1 + drop)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

export type Foliage = { dark: string; mid: string; lit: string; dab: string; deep: string }

export const OAK: Foliage = { dark: '#0c1d24', mid: '#1b3a3a', lit: '#4d7a5c', dab: '#9cb877', deep: '#07131a' }
export const HEDGE: Foliage = { dark: '#0a0c4a', mid: '#2128a0', lit: '#4c59d8', dab: '#a3adf6', deep: '#05062e' }

type Clump = Ball

/** Rounded foliage, a leaf at a time. The simple version is overlapping clumps, each shaded toward the light, then stippled. */
export function foliage(ctx: Ctx, clumps: Clump[], pal: Foliage, light: Vec, rand: () => number, dabs = 1, unit = 1) {
  if (pile(ctx, unit, clumps, pal, light, 'leaf', clumps.length + clumps[0].x)) return
  for (const c of clumps) {
    const gx = c.x + light[0] * c.r * .42, gy = c.y + light[1] * c.r * .42
    const base = ctx.createRadialGradient(gx, gy, c.r * .08, c.x, c.y, c.r * 1.04)
    base.addColorStop(0, pal.mid)
    base.addColorStop(.62, pal.dark)
    base.addColorStop(1, pal.deep)
    ctx.fillStyle = base
    ctx.beginPath()
    ctx.arc(c.x, c.y, c.r, 0, 6.2832)
    ctx.fill()
    if (c.lit > .12) {
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, c.r * .95)
      glow.addColorStop(0, rgba(pal.lit, .9 * c.lit))
      glow.addColorStop(.5, rgba(pal.lit, .32 * c.lit))
      glow.addColorStop(1, rgba(pal.lit, 0))
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(c.x, c.y, c.r, 0, 6.2832)
      ctx.fill()
    }
  }
  const bright: number[] = [], soft: number[] = [], deep: number[] = []
  for (const c of clumps) {
    const count = Math.round(c.r * c.r / 7 * dabs)
    for (let i = 0; i < count; i++) {
      const a = rand() * 6.2832, d = Math.sqrt(rand()) * c.r * .9
      const px = c.x + Math.cos(a) * d, py = c.y + Math.sin(a) * d
      // How much this spot faces the light, within its own clump.
      const facing = ((px - c.x) * light[0] + (py - c.y) * light[1]) / c.r
      const size = .5 + rand() * .9
      const chance = rand()
      if (facing > .05 && chance < c.lit * (.35 + facing)) (chance < .12 ? bright : soft).push(px, py, size)
      else if (chance > .82) deep.push(px, py, size)
    }
  }
  dots(ctx, pal.deep, deep, .5)
  dots(ctx, pal.lit, soft, .55)
  dots(ctx, pal.dab, bright, .8)
}

/** A limb: a stroke that tapers from `w0` to `w1`. */
function limb(ctx: Ctx, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number) {
  const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, c = Math.cos(a), n = Math.sin(a)
  ctx.beginPath()
  ctx.moveTo(x0 - c * w0, y0 - n * w0)
  ctx.quadraticCurveTo(cx - c * (w0 + w1) / 2, cy - n * (w0 + w1) / 2, x1 - c * w1, y1 - n * w1)
  ctx.lineTo(x1 + c * w1, y1 + n * w1)
  ctx.quadraticCurveTo(cx + c * (w0 + w1) / 2, cy + n * (w0 + w1) / 2, x0 + c * w0, y0 + n * w0)
  ctx.fill()
}

/** The shadow something throws on the ground, away from the light. */
export function cast(ctx: Ctx, x: number, y: number, length: number, thick: number, light: Vec, color = 'rgba(8,8,44,.5)') {
  const away = -Math.sign(light[0])
  const shade = ctx.createLinearGradient(x, 0, x + away * length, 0)
  shade.addColorStop(0, color)
  shade.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'))
  ctx.fillStyle = shade
  ctx.beginPath()
  ctx.ellipse(x + away * length * .42, y + thick * .4, length * .6, thick, away * .05, 0, 6.2832)
  ctx.fill()
}

/**
 * A broad tree: a forked trunk holding several masses of leaves, with sky between them. The masses stand at
 * different depths, so the near ones overlap the far ones, and each is lit for where it is in the crown.
 */
export function tree(ctx: Ctx, x: number, ground: number, R: number, pal: Foliage, light: Vec, seed: number) {
  const rand = rng(seed)
  const cy = ground - R * 1.12
  cast(ctx, x, ground, R * 1.9, R * .12, light)

  const masses = [[-.62, .16, .42], [.6, .1, .44], [0, -.42, .5], [-.3, -.18, .46], [.34, -.24, .44], [.04, .2, .42]]
    .map(([mx, my, mr], i) => ({ x: x + (mx + (rand() - .5) * .16) * R, y: cy + (my + (rand() - .5) * .14) * R, r: mr * R * (.9 + rand() * .2), z: (i / 5 - .4) * R }))
  ctx.fillStyle = blend(pal.deep, '#2a1420', .6)
  const fork = ground - R * .52
  limb(ctx, x, ground + 2, x + R * .03, ground - R * .3, x - R * .01, fork, R * .1, R * .062)
  for (const m of masses.slice(0, 5)) limb(ctx, x - R * .01, fork + R * .05, mix(x, m.x, .3), mix(fork, m.y, .6), m.x, m.y + m.r * .3, R * .046, R * .014)

  const clumps: Clump[] = []
  for (const m of masses) {
    for (let i = 0; i < 15; i++) {
      // Spread over the front of a ball, then flattened underneath, the way leaves grow toward the light.
      const a = rand() * 6.2832, d = Math.sqrt(rand())
      const ox = Math.cos(a) * d, oy = Math.min(Math.sin(a) * d, .5), oz = Math.sqrt(Math.max(0, 1 - d * d))
      const px = m.x + ox * m.r * .9, py = m.y + oy * m.r * .82
      const facing = ((px - x) * light[0] + (py - cy) * light[1]) / R
      clumps.push({ x: px, y: py, z: m.z + oz * m.r * .8, r: m.r * (.26 + rand() * .2), lit: clamp(.46 + facing * .85 + (ox * light[0] + oy * light[1]) * .22) })
    }
  }
  clumps.sort((a, b) => a.lit - b.lit)
  foliage(ctx, clumps, pal, light, rand, 1, Math.max(.32, R / 46))
}

/** A cypress: one tall flame of leaves. */
export function cypress(ctx: Ctx, x: number, ground: number, height: number, pal: Foliage, light: Vec, seed: number) {
  const rand = rng(seed)
  cast(ctx, x, ground, height * .6, height * .035, light)
  ctx.fillStyle = pal.deep
  ctx.fillRect(x - height * .018, ground - height * .1, height * .036, height * .1 + 2)
  const clumps: Clump[] = []
  for (let i = 0; i < 46; i++) {
    const t = i / 45, girth = height * .115 * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + t * .84)), .8)
    const side = (rand() - .5) * 2
    clumps.push({ x: x + side * girth * .75 + t * height * .02, y: ground - height * (.07 + t * .9), z: (1 - Math.abs(side)) * girth, r: girth * (.42 + rand() * .3) + height * .012, squash: 1.6, lit: clamp(.5 + side * light[0] * .7 + t * .16) })
  }
  foliage(ctx, clumps, pal, light, rand, 1, Math.max(.32, height / 130))
}

export type Stone = Foliage
export const VIOLET_ROCK: Stone = { deep: '#120d36', dark: '#2c2468', mid: '#5a49a6', lit: '#b08ad0', dab: '#ffc9b4' }
export const BLUE_ROCK: Stone = { deep: '#0c0d38', dark: '#23287a', mid: '#4b56bc', lit: '#a2adf4', dab: '#eef0ff' }
export const RED_ROCK: Stone = { deep: '#1f1238', dark: '#5a2856', mid: '#b04a62', lit: '#f08a6c', dab: '#ffd9bc' }

/** A few boulders settled into the ground together. */
export function rocks(ctx: Ctx, x: number, ground: number, size: number, pal: Stone, light: Vec, seed: number) {
  const rand = rng(seed)
  cast(ctx, x, ground, size * 2.2, size * .2, light)
  const count = 3 + Math.floor(rand() * 3)
  const stones: Ball[] = Array.from({ length: count }, (_, i) => {
    const r = size * (i ? .24 + rand() * .4 : .8)
    return { x: x + (i ? (rand() - .5) * size * 2.5 : 0), y: ground - r * .42 + (i ? size * .1 * rand() : 0), r, z: i ? size * (.4 + rand() * .4) : 0, squash: .66 + rand() * .22, lit: .8 }
  })
  if (pile(ctx, Math.max(.4, size / 22), stones, pal, light, 'stone', seed)) return
  for (const stone of stones) {
    const face = ctx.createLinearGradient(stone.x - light[0] * stone.r, stone.y - light[1] * stone.r, stone.x + light[0] * stone.r, stone.y + light[1] * stone.r)
    face.addColorStop(0, pal.dark)
    face.addColorStop(1, pal.lit)
    ctx.fillStyle = face
    ctx.beginPath()
    ctx.ellipse(stone.x, stone.y, stone.r, stone.r * stone.squash!, 0, 0, 6.2832)
    ctx.fill()
  }
}

/** Stones stacked by hand, the biggest at the bottom. */
export function cairn(ctx: Ctx, x: number, ground: number, height: number, pal: Stone, light: Vec, seed: number) {
  const rand = rng(seed)
  cast(ctx, x, ground, height * 1.4, height * .1, light)
  let y = ground + height * .04
  const stones: Ball[] = [.36, .28, .21, .14].map((r, i) => {
    const flat = .62 + rand() * .14, size = height * r
    y -= size * flat * .92
    const stone = { x: x + (rand() - .5) * height * .07, y, r: size * 1.12, z: i * .1, squash: flat, lit: .85 }
    y -= size * flat * .74
    return stone
  })
  if (pile(ctx, Math.max(.3, height / 60), stones, pal, light, 'stone', seed)) return
  ctx.fillStyle = pal.dark
  for (const stone of stones) {
    ctx.beginPath()
    ctx.ellipse(stone.x, stone.y, stone.r, stone.r * stone.squash!, 0, 0, 6.2832)
    ctx.fill()
  }
}

/** A palm against the light: a ringed trunk, and fronds that hang in the order they grew, lit along their backs. */
export function palm(ctx: Ctx, x: number, ground: number, height: number, lean: number, seed: number, color = '#0a1024', edge = '#e8806e') {
  const rand = rng(seed)
  const tx = x + lean * height, ty = ground - height
  const bend = (t: number): Vec => {
    const u = 1 - t
    return [u * u * x + 2 * u * t * (x + lean * height * .12) + t * t * tx, u * u * (ground + 1) + 2 * u * t * (ground - height * .55) + t * t * ty]
  }
  const rings = Math.max(8, Math.round(height / 5))
  for (let i = 0; i < rings; i++) {
    const [ax, ay] = bend(i / rings), [bx, by] = bend((i + 1) / rings)
    const w = height * mix(.03, .015, i / rings) * (i % 2 ? 1 : 1.16)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(ax - w, ay)
    ctx.lineTo(bx - w * .82, by - .6)
    ctx.lineTo(bx + w * .82, by - .6)
    ctx.lineTo(ax + w, ay)
    ctx.fill()
    ctx.fillStyle = rgba(edge, .55)
    ctx.fillRect(ax - w, ay - (ay - by) * .8, Math.max(.6, w * .34), (ay - by) * .7)
  }
  const fronds = 17
  const order = Array.from({ length: fronds }, (_, i) => i).sort((a, b) => Math.abs(b - fronds / 2) - Math.abs(a - fronds / 2))
  ctx.lineCap = 'round'
  for (const i of order) {
    const a = -Math.PI * (-.1 + 1.2 * i / (fronds - 1)) + (rand() - .5) * .2
    const len = height * (.36 + rand() * .13)
    const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .62 + len * .46
    const cx = tx + Math.cos(a) * len * .56, cy = ty + Math.sin(a) * len * .95 - len * .1
    const at = (t: number): Vec => { const u = 1 - t; return [u * u * tx + 2 * u * t * cx + t * t * ex, u * u * ty + 2 * u * t * cy + t * t * ey] }
    ctx.fillStyle = color
    const leaflets = Math.max(14, Math.round(height / 5))
    ctx.beginPath()
    for (let k = 1; k <= leaflets; k++) {
      const t = k / (leaflets + 1)
      const [px, py] = at(t), [nx, ny] = at(t + .02)
      const dx = nx - px, dy = ny - py, m = Math.hypot(dx, dy) || 1
      const long = len * .24 * Math.sin(Math.PI * Math.min(1, .16 + t * .86)), thick = Math.max(.5, height * .0075)
      for (const side of [1, -1]) {
        // Out from the rib, swept toward the tip, and pulled down by their own weight.
        const lx = px + (dx / m * .75 - dy / m * side * .55) * long, ly = py + (dy / m * .75 + dx / m * side * .55) * long + long * .5
        ctx.moveTo(px - thick, py)
        ctx.quadraticCurveTo((px + lx) / 2, (py + ly) / 2 - long * .14, lx, ly)
        ctx.quadraticCurveTo((px + lx) / 2 + thick, (py + ly) / 2, px + thick, py)
      }
    }
    ctx.fill()
    ctx.strokeStyle = rgba(edge, .7)
    ctx.lineWidth = Math.max(.6, height * .007)
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.quadraticCurveTo(cx, cy, at(.82)[0], at(.82)[1])
    ctx.stroke()
  }
}

/** One poppy head, seen a little from above: back petals, front petals folded over each other, and the dark heart. */
export function poppy(ctx: Ctx, size: number, hot: number) {
  const z = size
  const back = hot > .8 ? '#a8222c' : '#96202e', front = hot > .6 ? '#f56f42' : hot > .2 ? '#e8462f' : '#cf362f'
  ctx.fillStyle = back
  ctx.beginPath()
  ctx.moveTo(-z * .62, -z * .02)
  ctx.bezierCurveTo(-z * .78, -z * .62, -z * .2, -z * .86, 0, -z * .6)
  ctx.bezierCurveTo(z * .24, -z * .88, z * .8, -z * .56, z * .62, 0)
  ctx.fill()
  ctx.fillStyle = 'rgba(30,6,26,.9)'
  ctx.beginPath()
  ctx.ellipse(0, -z * .22, z * .2, z * .17, 0, 0, 6.2832)
  ctx.fill()
  ctx.fillStyle = front
  ctx.beginPath()
  ctx.moveTo(-z * .7, -z * .16)
  ctx.bezierCurveTo(-z * .98, z * .3, -z * .4, z * .66, z * .08, z * .42)
  ctx.bezierCurveTo(z * .06, z * .06, -z * .3, -z * .18, -z * .7, -z * .16)
  ctx.moveTo(z * .72, -z * .16)
  ctx.bezierCurveTo(z * .98, z * .28, z * .46, z * .64, -z * .06, z * .44)
  ctx.bezierCurveTo(z * .02, z * .06, z * .3, -z * .2, z * .72, -z * .16)
  ctx.fill()
  // Light on the lips of the petals, and a crease down the middle of each.
  ctx.strokeStyle = 'rgba(255,190,146,.85)'
  ctx.lineWidth = Math.max(.4, z * .07)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-z * .7, -z * .14)
  ctx.quadraticCurveTo(-z * .32, -z * .16, -z * .02, z * .18)
  ctx.moveTo(z * .7, -z * .14)
  ctx.quadraticCurveTo(z * .36, -z * .16, z * .06, z * .18)
  ctx.moveTo(-z * .5, -z * .6)
  ctx.quadraticCurveTo(-z * .2, -z * .8, 0, -z * .58)
  ctx.stroke()
  if (z > 5) {
    ctx.strokeStyle = 'rgba(110,14,34,.42)'
    ctx.lineWidth = z * .035
    ctx.beginPath()
    for (const [x0, x1] of [[-.6, -.24], [-.42, -.08], [.6, .26], [.44, .12]]) { ctx.moveTo(x0 * z, z * .3); ctx.quadraticCurveTo((x0 + x1) / 2 * z, z * .24, x1 * z, z * .02) }
    ctx.stroke()
  }
}

/** A scatter of poppies. Nearer ones are bigger and brighter. */
export function poppies(ctx: Ctx, count: number, place: (rand: () => number) => [number, number, number] | null, seed: number, night = true) {
  const rand = rng(seed)
  const flowers: [number, number, number][] = []
  for (let i = 0; i < count; i++) {
    const spot = place(rand)
    if (spot) flowers.push(spot)
  }
  flowers.sort((a, b) => a[1] - b[1])
  for (const [x, y, s] of flowers) {
    const tilt = (rand() - .5) * .8
    ctx.strokeStyle = night ? 'rgba(10,18,34,.75)' : 'rgba(24,44,44,.8)'
    ctx.lineWidth = Math.max(.6, s * .16)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + tilt * s, y + s * 1.2, x + tilt * s * .4, y + s * 2.6)
    ctx.stroke()
    const hot = rand()
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt * .4)
    poppy(ctx, s * .92, hot)
    ctx.restore()
  }
}

/** Rows of scalloped wave lines, tightening toward the horizon. */
export function waves(ctx: Ctx, x0: number, x1: number, horizon: number, bottom: number, color: string, seed: number, rows = 16, strength = 1) {
  const rand = rng(seed)
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  for (let k = 0; k < rows; k++) {
    const t = Math.pow((k + 1) / rows, 1.9)
    const y = mix(horizon + 3, bottom, t)
    const span = mix(7, 46, t)
    ctx.lineWidth = mix(.6, 2.6, t)
    ctx.globalAlpha = mix(.28, .85, t) * strength
    ctx.beginPath()
    let x = x0 - rand() * span
    while (x < x1) {
      const w = span * (.6 + rand() * .9)
      if (rand() > .22) {
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + w * .5, y - span * .13, x + w, y + (rand() - .5) * 1.5)
      }
      x += w + span * rand() * .5
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** One square of grain for each sharpness, laid side by side over a painting. */
const GRAIN = 384
const grains = new Map<number, HTMLCanvasElement>()
function grainOf(ratio: number) {
  const made = grains.get(ratio)
  if (made) return made
  const tile = sheetOf(Math.round(GRAIN * ratio), Math.round(GRAIN * ratio))
  const ctx = tile.getContext('2d')
  if (ctx) {
    const rand = rng(29)
    const light: number[] = [], dark: number[] = []
    for (let i = 0; i < GRAIN * GRAIN / 26; i++) (rand() > .5 ? light : dark).push(rand() * GRAIN, rand() * GRAIN, .35 + rand() * .45)
    ctx.scale(tile.width / GRAIN, tile.height / GRAIN)
    dots(ctx, '#ffffff', light, .07)
    dots(ctx, '#000020', dark, .1)
  }
  grains.set(ratio, tile)
  return tile
}

/** Fine grain over everything already painted, so flat areas still read as pigment. */
export function grain(ctx: Ctx, W: number, H: number, seed: number, amount = 1) {
  const { a, b } = ctx.getTransform()
  const tile = grainOf(Math.round(Math.hypot(a, b) * 100) / 100)
  const pattern = ctx.createPattern(tile, 'repeat')
  if (!pattern) return
  // Each painting starts somewhere else on the square, so sheets that overlap do not line up.
  pattern.setTransform(new DOMMatrix([GRAIN / tile.width, 0, 0, GRAIN / tile.height, seed * 71 % GRAIN, seed * 131 % GRAIN]))
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.globalAlpha = Math.min(1, amount)
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}
