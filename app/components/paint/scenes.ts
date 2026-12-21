import { awards } from '../../content'
import {
  BLUE_ROCK, HEDGE, OAK, RED_ROCK, VIOLET_ROCK, blend, bump, cairn, clamp, cypress, dots, foliage, grain, hill, mix, noise1, palm, poppies, rgba, rng, rocks, smooth, tree, waves,
  type Ctx, type Fn, type Foliage, type Vec,
} from './core'
import { isleOf, mountains, pile, sandface, sheetOf, water, type Ball } from './relief'

type Paint = (ctx: Ctx, W: number, H: number, variant: number) => void
/**
 * One sheet of a painting. `depth` is how far behind the front sheet it stands: as the plate scrolls past, a sheet
 * lags by that fraction of the window's height, so far things sink slowly behind near ones. `bob` makes a sheet
 * float, in pixels.
 */
export type Layer = { depth: number; bob?: number; paint: Paint }

export type Scene = {
  /** Back to front. The figure walks on the sheet marked by `figure` (the front one, unless it says otherwise). */
  layers: Layer[]
  figure?: number
  /** Height of the ground the figure walks on, as a fraction of H, for x as a fraction of W. */
  ground?: (t: number, W: number, H: number) => number
  /** Where the figure starts and ends while the plate scrolls past. */
  walk?: [number, number]
  /**
   * Whether the painting is dark or light at a given height (0 top, 1 bottom), so the header can stay
   * readable as it passes over. Omitted where the painting is dark all the way down.
   */
  tone?: (at: number) => 'dark' | 'light'
}

// How much narrower than a desktop this canvas is. Several compositions squeeze toward the centre on phones.
const narrow = (W: number, H: number) => clamp((2.1 - W / H) / 1.1)

/* --------------------------------------------------------------- I · the ridge */

const ridgeNoise = noise1(7)
const ridgeMid = (t: number) => .64 - .48 * bump((t - .6) / .26) + .02 * ridgeNoise(t * 5) + .16 * smooth(.72, 1, t)
const ridgeFront = (t: number) => .88 - .22 * bump((t - 1.02) / .3) - .06 * bump((t - .45) / .16) - .05 * bump((t + .04) / .24) + .02 * ridgeNoise(t * 7 + 9)

const ridge: Scene = {
  walk: [.555, .69],
  ground: t => ridgeMid(t),
  figure: 1,
  layers: [{ depth: .11, paint(ctx, W, H) {
    const s = H / 400
    const n = noise1(21)

    // Mountains at the far end of the valley, worn and snowed on, still catching the light the cloud is throwing.
    mountains(ctx, W, {
      peaks: [[W / H * -.4, .62, .74, .5], [W / H * -.62, .5, .5, 1.1], [W / H * .33, .7, .8, .9], [W / H * .52, .5, .6, .1]],
      foot: H * .7, tall: H * .54, lit: '#ff8d7e', shade: '#4a2f8e', snow: '#ffe2d2', haze: '#d65f82', snowAmount: .9, hazeAmount: .5, light: [.78, .42, -.5], seed: 12,
    })

    // The far valley: hills still holding the last of the light, and a river catching it.
    const far: Fn = x => H * (.56 + .05 * n(x / W * 7) - .09 * bump((x / W - .87) / .16))
    hill(ctx, W, H, far, { top: '#f07b86', bottom: '#8d3f86', depth: H * .3, light: '#ffc3b0', dark: '#6b2f7a', seed: 3, density: .7, scrub: .3, mist: '#e8738a', mistAmount: .4 })
    const bend = (v: number) => W * (.87 + .04 * Math.sin(v * 6.4) * (.3 + v))
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) { const v = i / 40; ctx.lineTo(bend(v) - (.6 + v * v * 34) * s, H * (.6 + .36 * v)) }
    for (let i = 40; i >= 0; i--) { const v = i / 40; ctx.lineTo(bend(v) + (.6 + v * v * 34) * s, H * (.6 + .36 * v)) }
    const river = ctx.createLinearGradient(0, H * .6, 0, H * .96)
    river.addColorStop(0, '#ffd27a')
    river.addColorStop(1, '#f2913f')
    ctx.fillStyle = river
    ctx.fill()

    const range: Fn = x => H * (.62 + .05 * n(x / W * 6 + 3) - .1 * bump((x / W - .18) / .14) + .2 * smooth(.6, 1, x / W))
    hill(ctx, W, H, range, { top: '#6a4dc0', bottom: '#2b2787', depth: H * .22, rim: '#ff8fa8', rimSide: 1, rimStrength: .8, light: '#a58cf0', dark: '#1d1a6a', seed: 5, scrub: .4, stone: .35, mist: '#a4508e', mistAmount: .5 })

    grain(ctx, W, H, 11)
  } }, { depth: .035, paint(ctx, W, H) {
    const s = H / 400
    const glow: Vec = [.78, -.62]
    // The ridge the figure stands on, directly under the thunderhead.
    const mid: Fn = x => H * ridgeMid(x / W)
    hill(ctx, W, H, mid, {
      top: '#5148d0', bottom: '#232080', depth: H * .62, rim: '#ff86ae', rimSide: 1, rimStrength: 1,
      rows: '#9a90ff', rowCount: 18, rowAlpha: .3, light: '#a79fff', dark: '#14124e', seed: 8, density: 1.3, scrub: .3, stone: .8,
    })
    rocks(ctx, W * .505, mid(W * .505) + 13 * s, 12 * s, VIOLET_ROCK, glow, 71)
    rocks(ctx, W * .7, mid(W * .7) + 16 * s, 9 * s, VIOLET_ROCK, glow, 72)
    rocks(ctx, W * .335, mid(W * .335) + 14 * s, 8 * s, VIOLET_ROCK, glow, 73)
    cypress(ctx, W * .385, mid(W * .385) + 9 * s, 46 * s, OAK, glow, 74)
    cypress(ctx, W * .372, mid(W * .372) + 11 * s, 32 * s, OAK, glow, 75)
    tree(ctx, W * .41, mid(W * .41) + 8 * s, 30 * s, OAK, glow, 32)
    tree(ctx, W * .76, mid(W * .76) + 6 * s, 22 * s, OAK, glow, 33)

    grain(ctx, W, H, 11)
  } }, { depth: 0, paint(ctx, W, H) {
    const s = H / 400
    const glow: Vec = [.78, -.62]
    const front: Fn = x => H * ridgeFront(x / W)
    hill(ctx, W, H, front, {
      top: '#302c9c', bottom: '#15144c', depth: H * .3, rim: '#f06f9f', rimSide: 1, rimStrength: .75,
      rows: '#7a72e6', rowCount: 9, rowAlpha: .24, light: '#7f78e8', dark: '#0c0b38', seed: 13, scrub: .5, stone: .5,
    })
    tree(ctx, W * .045, front(W * .045) + 10 * s, 40 * s, OAK, glow, 31)
    rocks(ctx, W * .145, front(W * .145) + 18 * s, 15 * s, VIOLET_ROCK, glow, 76)
    rocks(ctx, W * .62, front(W * .62) + 22 * s, 18 * s, VIOLET_ROCK, glow, 77)
    cypress(ctx, W * .835, front(W * .835) + 9 * s, 62 * s, OAK, glow, 78)
    cypress(ctx, W * .855, front(W * .855) + 12 * s, 44 * s, OAK, glow, 79)
    tree(ctx, W * .24, front(W * .24) + 8 * s, 24 * s, OAK, glow, 37)
    tree(ctx, W * .47, front(W * .47) + 8 * s, 40 * s, OAK, glow, 34)
    tree(ctx, W * .8, front(W * .8) + 6 * s, 28 * s, OAK, glow, 35)
    tree(ctx, W * .94, front(W * .94) + 12 * s, 74 * s, OAK, glow, 36)
    grain(ctx, W, H, 1)
  } }],
}

/* --------------------------------------------------------------- II · the dunes */

type Dune = { peak: Vec; left: Vec; right: Vec; foot: Vec; lit: [string, string]; shadow: [string, string]; crest: string }

function dune(ctx: Ctx, H: number, d: Dune, seed: number) {
  const [px, py] = d.peak, [lx, ly] = d.left, [rx, ry] = d.right, [fx, fy] = d.foot
  // Windward slope: long and slightly hollow.
  ctx.beginPath()
  ctx.moveTo(lx, ly)
  ctx.quadraticCurveTo(mix(lx, px, .6), mix(ly, py, .96), px, py)
  ctx.quadraticCurveTo(mix(px, rx, .34), mix(py, ry, .22), rx, ry)
  ctx.lineTo(rx, H + 2)
  ctx.lineTo(lx, H + 2)
  ctx.closePath()
  const lit = ctx.createLinearGradient(0, py, 0, Math.max(ly, ry, fy))
  lit.addColorStop(0, d.lit[0])
  lit.addColorStop(1, d.lit[1])
  ctx.fillStyle = lit
  ctx.fill()
  const unit = Math.max(H / 400, .55), foot = Math.max(ly, ry, fy)
  const box: [number, number, number, number] = [Math.min(lx, px), py - 2, Math.max(rx, px), H + 2]
  ctx.save()
  ctx.clip()
  const sanded = sandface(ctx, unit, box, d.peak, foot, [d.lit[0], d.lit[1], d.crest], 0, 1, seed)
  ctx.restore()

  // Slip face: everything the light does not reach, split from the lit side by a spine that snakes down from the peak.
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(px, py)
  ctx.quadraticCurveTo(mix(px, rx, .34), mix(py, ry, .22), rx, ry)
  ctx.lineTo(rx, H + 2)
  ctx.lineTo(fx, H + 2)
  ctx.lineTo(fx, fy)
  ctx.bezierCurveTo(mix(fx, px, .1) + (px - fx) * .5, mix(fy, py, .42), mix(fx, px, .62) - (px - fx) * .42, mix(fy, py, .72), px, py)
  ctx.closePath()
  const shadow = ctx.createLinearGradient(0, py, 0, Math.max(ry, fy))
  shadow.addColorStop(0, d.shadow[0])
  shadow.addColorStop(1, d.shadow[1])
  ctx.fillStyle = shadow
  ctx.fill()
  ctx.clip()
  sandface(ctx, unit, box, d.peak, foot, [d.shadow[0], d.shadow[1], d.lit[1]], 1, -1, seed + 5)
  // Wind ripples on the dark side.
  const rand = rng(seed)
  ctx.strokeStyle = rgba(d.lit[1], .16)
  ctx.lineWidth = 1
  const height = Math.max(ry, fy) - py
  for (let k = 0; k < (sanded ? 0 : 22); k++) {
    const y = py + height * (k / 22) + rand() * 4
    ctx.beginPath()
    ctx.moveTo(Math.min(px, fx) - 20, y)
    for (let x = Math.min(px, fx); x <= rx + 20; x += 14) ctx.lineTo(x, y + Math.sin(x * .05 + k) * 2.4 + (x - px) * .16)
    ctx.stroke()
  }
  ctx.restore()

  // The edge where the two faces meet: a bright line, with light spilling a little way over it.
  const spine = () => {
    ctx.beginPath()
    ctx.moveTo(fx, fy)
    ctx.bezierCurveTo(mix(fx, px, .1) + (px - fx) * .5, mix(fy, py, .42), mix(fx, px, .62) - (px - fx) * .42, mix(fy, py, .72), px, py)
  }
  ctx.strokeStyle = d.crest
  for (const [width, alpha] of [[9 * unit, .1], [4 * unit, .2]]) {
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    spine()
    ctx.stroke()
  }
  ctx.lineWidth = 1.4
  ctx.lineCap = 'round'
  ctx.globalAlpha = .9
  ctx.beginPath()
  ctx.moveTo(fx, fy)
  ctx.bezierCurveTo(mix(fx, px, .1) + (px - fx) * .5, mix(fy, py, .42), mix(fx, px, .62) - (px - fx) * .42, mix(fy, py, .72), px, py)
  ctx.stroke()
  ctx.globalAlpha = 1
}

type Sand = Pick<Dune, 'lit' | 'shadow' | 'crest'>
const NEAR_SAND: Sand = { lit: ['#f38469', '#cf4d58'], shadow: ['#3a2150', '#1f1538'], crest: '#ffc0a6' }
const FAR_SAND: Sand = { lit: ['#e0677c', '#a8466f'], shadow: ['#3d2b66', '#2a1c4c'], crest: '#ffb39c' }

const sandNoise = noise1(44)
const sand = (t: number) => .66 + .03 * sandNoise(t * 4) + .05 * bump((t - .2) / .3)
const foreDune = (t: number) => .93 - .2 * bump((t - .14) / .26) - .1 * bump((t - .98) / .2) + .02 * sandNoise(t * 6 + 5)

const dunes: Scene = {
  walk: [.36, .495],
  ground: (t, W, H) => sand(t) + .035 - .02 * narrow(W, H),
  figure: 2,
  layers: [{ depth: .13, paint(ctx, W, H) {
    // Broken mesas along the horizon, a long way off.
    mountains(ctx, W, {
      peaks: [[W / H * -.18, .34, .5, .6], [W / H * -.02, .5, .36, 1.2], [W / H * .24, .4, .56, .8], [W / H * .4, .5, .34, .3]],
      foot: H * .66, tall: H * .7, lit: '#c65f7e', shade: '#3a2968', snow: '#e79a9a', haze: '#8c4a86', snowAmount: 0, hazeAmount: .66, light: [-.7, .4, -.5], seed: 31,
    })
    dune(ctx, H, { peak: [W * .87, H * .2], left: [W * .56, H * .7], right: [W * 1.2, H * .7], foot: [W * .99, H * .72], ...FAR_SAND }, 1)
    dune(ctx, H, { peak: [W * .1, H * .24], left: [W * -.3, H * .7], right: [W * .44, H * .7], foot: [W * .22, H * .72], ...FAR_SAND }, 2)
    grain(ctx, W, H, 11)
  } }, { depth: .075, paint(ctx, W, H) {
    dune(ctx, H, { peak: [W * .5, H * .1], left: [W * .12, H * .72], right: [W * .92, H * .72], foot: [W * .63, H * .74], ...NEAR_SAND }, 3)
    dune(ctx, H, { peak: [W * .22, H * .34], left: [W * -.16, H * .74], right: [W * .54, H * .74], foot: [W * .3, H * .76], ...NEAR_SAND }, 4)

    grain(ctx, W, H, 11)
  } }, { depth: .03, paint(ctx, W, H) {
    const s = H / 400
    const k = narrow(W, H)
    // Lit sand around the water.
    const flat: Fn = x => H * sand(x / W)
    hill(ctx, W, H, flat, { top: '#ee7b66', bottom: '#c8485a', depth: H * .34, light: '#ffb49c', dark: '#9c3450', seed: 6, density: 1.2, grass: 0 })

    ctx.save()
    ctx.beginPath()
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x, flat(x))
    ctx.lineTo(W, H)
    ctx.lineTo(0, H)
    ctx.clip()
    sandface(ctx, s, [0, H * .6, W, H], [W * .5, H * .62], H, ['#ee7b66', '#c8485a', '#ffc0a4'], 0, 1, 61)
    ctx.restore()

    // The pool, with the big dune and the moon lying in it.
    const cx = W * mix(.7, .72, k), cy = H * .755, rx = Math.min(W * .19, H * .62), ry = H * .062
    const shoreline = (grow: number) => {
      ctx.beginPath()
      for (let i = 0; i < 120; i++) {
        const a = i / 120 * 6.2832, r = 1 + .035 * Math.sin(a * 3 + 1) + .025 * Math.sin(a * 5 + 2.4) + .012 * Math.sin(a * 11)
        ctx.lineTo(cx + Math.cos(a) * rx * r * grow, cy + Math.sin(a) * ry * r * (grow + (grow - 1) * 3))
      }
      ctx.closePath()
    }
    // Sand the water has darkened, in two bands.
    ctx.fillStyle = 'rgba(122,30,70,.28)'
    shoreline(1.05)
    ctx.fill()
    shoreline(1.022)
    ctx.fill()
    ctx.save()
    shoreline(1)
    ctx.clip()
    const water = ctx.createLinearGradient(0, cy - ry, 0, cy + ry)
    water.addColorStop(0, '#5a3f9a')
    water.addColorStop(.4, '#3a5cb8')
    water.addColorStop(1, '#63c2e0')
    ctx.fillStyle = water
    ctx.fillRect(cx - rx * 1.1, cy - ry * 1.2, rx * 2.2, ry * 2.4)
    ctx.globalAlpha = .78
    mirrored(ctx, W, H, cy - ry * 1.08, cy + ry * 1.1, 5, layer => {
      // The water sees the dunes from low down, so they stand on its far edge.
      layer.translate(0, cy - ry * 1.08 - H * .72)
      dune(layer, H, { peak: [W * .87, H * .2], left: [W * .56, H * .7], right: [W * 1.2, H * .7], foot: [W * .99, H * .72], ...FAR_SAND }, 1)
      dune(layer, H, { peak: [W * .5, H * .1], left: [W * .12, H * .72], right: [W * .92, H * .72], foot: [W * .63, H * .74], ...NEAR_SAND }, 3)
    })
    ctx.globalAlpha = 1
    const depth = ctx.createLinearGradient(0, cy - ry, 0, cy + ry)
    depth.addColorStop(0, 'rgba(60,70,190,.1)')
    depth.addColorStop(1, 'rgba(70,190,224,.62)')
    ctx.fillStyle = depth
    ctx.fillRect(cx - rx * 1.1, cy - ry * 1.2, rx * 2.2, ry * 2.4)
    // The moon, broken up by the ripples, and the ripples themselves.
    const shimmer = rng(66)
    for (let i = 0; i < 15; i++) {
      const v = i / 14, y = cy + ry * mix(-.5, .8, v), w = mix(3, 10, Math.sin(v * 3.14)) * s * (.6 + shimmer() * .7)
      ctx.fillStyle = `rgba(255,240,208,${mix(.5, .95, shimmer())})`
      ctx.beginPath()
      ctx.ellipse(cx + rx * .08 + (shimmer() - .5) * 5 * s, y, w, .85 * s, 0, 0, 6.2832)
      ctx.fill()
    }
    for (let i = 0; i < 70; i++) {
      const v = shimmer(), y = cy - ry + ry * 2 * v, w = mix(6, 34, v) * s * (.4 + shimmer())
      ctx.fillStyle = shimmer() > .4 ? `rgba(226,240,255,${.1 + shimmer() * .2})` : `rgba(28,24,92,${.1 + shimmer() * .16})`
      ctx.beginPath()
      ctx.ellipse(cx + (shimmer() - .5) * rx * 2, y, w, mix(.35, .8, v) * s, 0, 0, 6.2832)
      ctx.fill()
    }
    ctx.restore()
    // Light on the lip of the water nearest the viewer.
    ctx.strokeStyle = 'rgba(255,214,190,.55)'
    ctx.lineWidth = 1.1 * s
    ctx.beginPath()
    ctx.ellipse(cx, cy + 1.2 * s, rx * 1.005, ry * 1.02, 0, .25, 2.9)
    ctx.stroke()

    // Reeds and stones round the edge of it.
    const reeds = rng(62)
    ctx.lineCap = 'round'
    for (let i = 0; i < 90; i++) {
      const a = reeds() * 6.2832
      if (Math.sin(a) > .2 && reeds() > .3) continue
      const bx = cx + Math.cos(a) * rx * 1.01, by = cy + Math.sin(a) * ry * 1.02, tall = (5 + reeds() * 11) * s
      ctx.strokeStyle = reeds() > .7 ? 'rgba(226,122,110,.9)' : 'rgba(34,18,52,.88)'
      ctx.lineWidth = Math.max(.7, 1.1 * s)
      ctx.beginPath()
      ctx.moveTo(bx, by)
      ctx.quadraticCurveTo(bx, by - tall * .6, bx + (reeds() - .4) * tall * .7, by - tall)
      ctx.stroke()
    }
    rocks(ctx, cx - rx * .96, cy + ry * .9, 9 * s, RED_ROCK, [-.7, -.6], 63)
    rocks(ctx, cx + rx * 1.06, cy + ry * .5, 7 * s, RED_ROCK, [-.7, -.6], 64)
    rocks(ctx, W * .3, H * .8, 7 * s, RED_ROCK, [-.7, -.6], 65)

    // Palms and the shadows they throw across the sand, away from the moon.
    const palms: [number, number, number, number][] = [[cx + rx * .62, 150 * s, -.06, 51], [cx + rx * .34, 96 * s, .1, 52], [cx + rx * .92, 88 * s, .05, 53]]
    for (const [x, h] of palms) {
      const base = cy + ry * .7
      ctx.strokeStyle = 'rgba(40,14,50,.4)'
      ctx.lineWidth = 2.2 * s
      ctx.beginPath()
      ctx.moveTo(x, base)
      ctx.lineTo(x + h * .85, base + h * .16)
      ctx.stroke()
    }
    for (const [x, h, lean, seed] of palms) palm(ctx, x, cy + ry * .7, h, lean, seed)

    grain(ctx, W, H, 11)
  } }, { depth: 0, paint(ctx, W, H) {
    // The near dune, all shadow, that the story is written on.
    const fore: Fn = x => H * foreDune(x / W)
    hill(ctx, W, H, fore, {
      top: '#2e1d4a', bottom: '#1c1433', depth: H * .26, rim: '#ff9d86', rimSide: -1, rimStrength: .95,
      rows: '#6a3f6e', rowCount: 12, rowAlpha: .28, light: '#7a4a78', dark: '#120c24', seed: 9, scrub: .35, stone: .3, grass: .6,
    })
    grain(ctx, W, H, 2)
  } }],
}

/* --------------------------------------------------------------- III · the arch */

type Column = { x: number; w: number; top: number; base: number }
type Opening = { x: number; w: number; top: number; base: number }

const inside = (o: Opening, x: number, y: number, pad = 0) => {
  const dx = Math.abs(x - o.x) / (o.w + pad)
  return dx < 1 && y > o.top - pad + (o.base - o.top) * Math.pow(dx, 2.6) * .8
}

const HEDGE_LEAF: Foliage = { deep: '#070838', dark: '#161b80', mid: '#3540c0', lit: '#7381ee', dab: '#d3d9ff' }

/**
 * Clipped hedge: tall columns with domed tops. Each is built from soft clumps, but lit as one
 * rounded body, so from a distance it reads as a single enormous form and up close as leaves.
 */
function hedge(ctx: Ctx, H: number, columns: Column[], light: Vec, seed: number, opening?: Opening) {
  const rand = rng(seed)
  const s = H / 400
  const tone = (l: number) => l < .5 ? blend('#0a0c48', '#1f279f', clamp(l * 2)) : blend('#1f279f', '#5060e0', clamp((l - .5) * 2))
  for (const col of columns) {
    const clumps: { x: number; y: number; r: number; l: number }[] = []
    const step = 15 * s
    for (let y = col.top; y < col.base + step; y += step * .78) {
      for (let x = col.x - col.w; x <= col.x + col.w; x += step) {
        const jx = x + (rand() - .5) * step, jy = y + (rand() - .5) * step
        const nx = (jx - col.x) / col.w
        if (Math.abs(nx) > 1) continue
        const dome = col.top + col.w * .9 * (1 - Math.sqrt(1 - nx * nx))
        if (jy < dome) continue
        const r = (13 + rand() * 13) * s
        if (opening && inside(opening, jx, jy, r * .7)) continue
        // Round across its width, and brighter on the crown.
        const crown = clamp(1 - (jy - dome) / (col.w * 1.6))
        let l = .34 + nx * light[0] * .46 + crown * .22 * -light[1] + (rand() - .5) * .16
        // The inside of the arch is in shade.
        if (opening && inside(opening, jx, jy, opening.w * .8)) l -= .2
        clumps.push({ x: jx, y: jy, r, l: clamp(l) })
      }
    }
    clumps.sort((p, q) => p.l - q.l)
    // Every clump stands out from the column by how round the column is there, so the near ones cover the far ones.
    const balls: Ball[] = clumps.map(c => ({ x: c.x, y: c.y, r: c.r * 1.08, lit: clamp(.1 + c.l * 1.12), z: Math.sqrt(Math.max(0, 1 - Math.pow((c.x - col.x) / col.w, 2))) * col.w * .9 }))
    if (pile(ctx, s, balls, HEDGE_LEAF, light, 'leaf', seed + col.x, 2.5)) continue
    for (const c of clumps) {
      const g = ctx.createRadialGradient(c.x + light[0] * c.r * .4, c.y + light[1] * c.r * .4, c.r * .1, c.x, c.y, c.r)
      g.addColorStop(0, tone(c.l + .1))
      g.addColorStop(1, tone(c.l - .12))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(c.x, c.y, c.r, 0, 6.2832)
      ctx.fill()
    }
    const bright: number[] = [], soft: number[] = [], deep: number[] = []
    for (const c of clumps) {
      const count = Math.round(c.r * c.r / 5.5)
      for (let i = 0; i < count; i++) {
        const a = rand() * 6.2832, d = Math.sqrt(rand()) * c.r
        const chance = rand()
        const point = [c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, .45 + rand() * .85]
        if (chance < c.l * .5) (chance < c.l * .16 ? bright : soft).push(...point)
        else if (chance > .74 + c.l * .2) deep.push(...point)
      }
    }
    dots(ctx, '#04052a', deep, .55)
    dots(ctx, '#6a78ea', soft, .5)
    dots(ctx, '#c3caff', bright, .8)
  }
}

const arch: Scene = {
  walk: [.6, .72],
  ground: () => .87,
  tone: at => at < .5 ? 'light' : 'dark',
  figure: 1,
  layers: [{ depth: .06, paint(ctx, W, H) {
    const s = H / 400
    const horizon = H * .5

    // The sea, from a dead-straight horizon to the beach, and the pale ground in front of it.
    const sea = ctx.createLinearGradient(0, horizon, 0, H * .82)
    sea.addColorStop(0, '#6d79da')
    sea.addColorStop(.22, '#3d49be')
    sea.addColorStop(1, '#262c96')
    ctx.fillStyle = sea
    ctx.fillRect(0, horizon, W, H - horizon)
    ctx.fillStyle = 'rgba(232,232,255,.6)'
    ctx.fillRect(0, horizon, W, 1.2)
    // Islands out on the horizon.
    mountains(ctx, W, {
      peaks: [[W / H * -.36, .5, .42, .8], [W / H * -.24, .34, .28, .4], [W / H * -.02, .3, .22, .9], [W / H * .5, .4, .3, .8]],
      foot: horizon + 1, tall: H * .5, lit: '#c3a6dc', shade: '#6a6cc6', snow: '#fff', haze: '#d9b9da', snowAmount: 0, hazeAmount: .72, light: [-.8, .4, -.4], seed: 44,
    })
    const wet = water(ctx, W, s, horizon, H * .84, { far: '#a9a4e4', mid: '#4a57c8', near: '#232a92', crest: '#efeaff' }, { x: W * .3, amount: .5, color: '#ffe0d6' }, 41)
    if (!wet) waves(ctx, 0, W, horizon, H * .79, '#e4e4ff', 71, 20)
    grain(ctx, W, H, 11)
  } }, { depth: .025, paint(ctx, W, H) {
    const s = H / 400
    const base = H * .87
    const shore: Fn = x => H * (.8 - .03 * smooth(0, W * .6, x) + .008 * Math.sin(x / W * 9))
    hill(ctx, W, H, shore, { top: '#dcdcfa', bottom: '#8a8dda', depth: H * .16, light: '#ffffff', dark: '#6d70c8', seed: 4, density: 1.4, grass: 0 })
    ctx.fillStyle = 'rgba(244,244,255,.85)'
    ctx.beginPath()
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x, shore(x) + 1.5 + Math.sin(x * .04) * 1.5)
    for (let x = W; x >= 0; x -= 6) ctx.lineTo(x, shore(x) - 2.5 - Math.sin(x * .05) * 1.5)
    ctx.fill()

    rocks(ctx, W * .1, H * .845, 13 * s, BLUE_ROCK, [-.8, -.6], 81)
    rocks(ctx, W * .34, H * .825, 8 * s, BLUE_ROCK, [-.8, -.6], 82)

    // The hedge: tall clipped columns on the right, joined over an opening you can see the sea through.
    const light: Vec = [-.8, -.6]
    const rand = rng(90)
    const opening: Opening = { x: Math.max(W * .72, W - H * .62), w: H * .09, top: H * .34, base }
    const columns: Column[] = []
    for (let x = opening.x + opening.w + H * .1, i = 0; x < W + H * .2; x += H * (.17 + rand() * .06), i++) {
      columns.push({ x, w: H * (.11 + rand() * .05), top: H * (i % 2 ? .2 : .06) + rand() * H * .08, base: base + rand() * 8 * s })
    }
    for (let x = opening.x - opening.w - H * .1, i = 0; x > Math.max(W * .5, opening.x - H * .62); x -= H * (.17 + rand() * .05), i++) {
      columns.push({ x, w: H * (.1 + rand() * .04), top: H * (.2 + i * .13) + rand() * H * .05, base: base + rand() * 8 * s })
    }
    // Furthest first; the bridge over the opening goes on last.
    columns.sort((p, q) => q.top - p.top)
    columns.push({ x: opening.x, w: opening.w * 2.7, top: H * .1, base })
    const left = Math.min(...columns.map(c => c.x - c.w))
    const shade = ctx.createLinearGradient(0, base - 18 * s, 0, base + 26 * s)
    shade.addColorStop(0, 'rgba(20,22,100,0)')
    shade.addColorStop(.45, 'rgba(20,22,100,.7)')
    shade.addColorStop(1, 'rgba(20,22,100,0)')
    ctx.fillStyle = shade
    ctx.fillRect(left - 10 * s, base - 18 * s, W, 44 * s)
    // The light coming through the opening lies across the ground toward the viewer.
    const fallen = ctx.createLinearGradient(0, base - 14 * s, 0, H * .96)
    fallen.addColorStop(0, 'rgba(236,236,255,0)')
    fallen.addColorStop(.3, 'rgba(236,236,255,.13)')
    fallen.addColorStop(1, 'rgba(236,236,255,0)')
    ctx.fillStyle = fallen
    for (let i = 0; i < 7; i++) {
      const w = opening.w * mix(.35, 1.1, i / 6)
      ctx.beginPath()
      ctx.moveTo(opening.x - w, base - 14 * s)
      ctx.lineTo(opening.x + w, base - 14 * s)
      ctx.lineTo(opening.x - opening.w * 1.8 + w * 1.5, H * .96)
      ctx.lineTo(opening.x - opening.w * 1.8 - w * 1.5, H * .96)
      ctx.fill()
    }
    hedge(ctx, H, columns, light, 17, opening)

    grain(ctx, W, H, 11)
  } }, { depth: 0, paint(ctx, W, H) {
    const s = H / 400
    // Poppies in the dark foreground, which is where the work is laid out.
    const dark = ctx.createLinearGradient(0, H * .9, 0, H)
    dark.addColorStop(0, 'rgba(15,16,64,0)')
    dark.addColorStop(.6, 'rgba(15,16,64,1)')
    ctx.fillStyle = dark
    ctx.fillRect(0, H * .9, W, H * .1 + 2)
    poppies(ctx, Math.round(W / 8), r => {
      const x = r() * W, d = r()
      return [x, H * (.925 + d * .06), (2 + d * 3.2) * s]
    }, 23)
    const fade = ctx.createLinearGradient(0, H * .96, 0, H)
    fade.addColorStop(0, 'rgba(15,16,64,0)')
    fade.addColorStop(1, 'rgba(15,16,64,1)')
    ctx.fillStyle = fade
    ctx.fillRect(0, H * .96, W, H * .04 + 2)
    grain(ctx, W, H, 3)
  } }],
}

/* --------------------------------------------------------------- IV · the hill */

const bigHill = (t: number) => .04 + .72 * Math.pow(clamp(t / .74), 2.1) + .2 * smooth(.74, 1.1, t)
const meadow = (t: number) => .8 + .025 * Math.sin(t * 4.2 + 1)

const summit: Scene = {
  walk: [.74, .87],
  ground: t => meadow(t) + .03,
  tone: at => at < .78 ? 'light' : 'dark',
  layers: [{ depth: .09, paint(ctx, W, H) {
    const s = H / 400
    const big: Fn = x => H * bigHill(x / W)
    // A white range beyond the hill, on the open side.
    mountains(ctx, W, {
      peaks: [[W / H * .16, .5, .66, .8], [W / H * .34, .62, .9, .7], [W / H * .52, .5, .6, .3], [W / H * .02, .4, .44, 1.3]],
      foot: H * .84, tall: H * .62, lit: '#c2cbfa', shade: '#5663c6', snow: '#ffffff', haze: '#e8d6e4', snowAmount: 1, hazeAmount: .5, light: [-.7, .5, -.4], seed: 23,
    })
    hill(ctx, W, H, big, {
      top: '#3a3ea6', bottom: '#181a58', depth: H * .7, rim: '#97a3f2', rimSide: 1, rimStrength: .55,
      light: '#7f8af0', dark: '#0d0e36', seed: 15, density: 1.5, rows: '#5d68d8', rowCount: 12, rowAlpha: .24, scrub: .4, stone: .8,
    })
    // One mark on the crest for every win in the list below: a flag for each thing broken into,
    // a cairn for each thing built, and a gold pennant for the one that was given.
    awards.forEach((award, index) => {
      const t = .07 + .46 * index / Math.max(1, awards.length - 1)
      const x = W * t, y = big(x) + 1
      const tall = (11 + (index % 3) * 2) * s
      if (award.mode === 'built') {
        cairn(ctx, x, y + 2 * s, 15 * s, BLUE_ROCK, [.7, -.6], 120 + index)
        return
      }
      ctx.strokeStyle = '#0b0c2c'
      ctx.lineWidth = Math.max(1, 1.1 * s)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y - tall)
      ctx.stroke()
    })

    grain(ctx, W, H, 11)
  } }, { depth: .05, paint(ctx, W, H) {
    // A second fold, lower on the same hill.
    const fold: Fn = x => H * (bigHill(x / W) + .13 + .1 * (x / W))
    hill(ctx, W, H, fold, { top: '#262a82', bottom: '#12143f', depth: H * .4, rim: '#7f8af0', rimSide: 1, rimStrength: .4, light: '#5b66d8', dark: '#090a28', seed: 16, rows: '#3f49b4', rowCount: 12, rowAlpha: .22, scrub: .5, stone: .9 })

    grain(ctx, W, H, 11)
  } }, { depth: 0, paint(ctx, W, H) {
    const s = H / 400
    const field: Fn = x => H * meadow(x / W)
    hill(ctx, W, H, field, {
      top: '#8a93e6', bottom: '#30339a', depth: H * .16, rows: '#cfd3ff', rowCount: 8, rowAlpha: .3,
      light: '#d5d8ff', dark: '#22247c', seed: 17, density: 1.5, scrub: .3,
    })
    rocks(ctx, W * .61, field(W * .61) + 12 * s, 12 * s, BLUE_ROCK, [.7, -.6], 91)
    rocks(ctx, W * .3, field(W * .3) + 10 * s, 8 * s, BLUE_ROCK, [.7, -.6], 92)
    cypress(ctx, W * .925, field(W * .925) + 6 * s, 58 * s, HEDGE, [.7, -.6], 93)
    cypress(ctx, W * .945, field(W * .945) + 9 * s, 42 * s, HEDGE, [.7, -.6], 94)
    const bed = ctx.createLinearGradient(0, H * .84, 0, H)
    bed.addColorStop(0, 'rgba(32,34,120,0)')
    bed.addColorStop(.5, 'rgba(24,25,88,.95)')
    bed.addColorStop(1, 'rgba(13,14,44,1)')
    ctx.fillStyle = bed
    ctx.fillRect(0, H * .84, W, H * .16 + 2)
    poppies(ctx, Math.round(W / 3.4), r => {
      const x = r() * W, d = Math.pow(r(), .8)
      if (x / W < .16 + r() * .2) return null
      return [x, H * (.85 + d * .12), (1.8 + d * 3.8) * s]
    }, 27)
    const fade = ctx.createLinearGradient(0, H * .93, 0, H)
    fade.addColorStop(0, 'rgba(13,14,44,0)')
    fade.addColorStop(1, 'rgba(13,14,44,1)')
    ctx.fillStyle = fade
    ctx.fillRect(0, H * .93, W, H * .07 + 2)
    grain(ctx, W, H, 4)
  } }],
}

/* --------------------------------------------------------------- V · the field */

const fieldNoise = noise1(61)
const fieldBack = (t: number) => .4 - .18 * bump((t - .8) / .34) + .06 * fieldNoise(t * 3) + .1 * smooth(.5, 0, t)
const fieldMid = (t: number) => .62 - .1 * bump((t - .2) / .3) + .04 * fieldNoise(t * 4 + 8)

export const fieldGround = fieldMid
export const hillCrest = bigHill
export const beachEdge = (t: number) => beach(t)

const field: Scene = {
  walk: [.26, .4],
  ground: t => fieldMid(t) + .01,
  tone: at => at < .5 ? 'light' : 'dark',
  layers: [{ depth: .08, paint(ctx, W, H) {
    const s = H / 400
    const light: Vec = [-.7, -.7]
    const back: Fn = x => H * fieldBack(x / W)
    mountains(ctx, W, {
      peaks: [[W / H * -.4, .6, .66, .7], [W / H * -.22, .5, .46, 1.2], [W / H * -.06, .5, .56, .7], [W / H * .1, .5, .4, 1.1]],
      foot: H * .54, tall: H * .56, lit: '#d3d6fb', shade: '#7785da', snow: '#fffdf8', haze: '#eadfe2', snowAmount: 1, hazeAmount: .62, light: [-.8, .5, -.35], seed: 37,
    })
    hill(ctx, W, H, back, {
      top: '#6e77de', bottom: '#33379f', depth: H * .4, rim: '#d8dcff', rimSide: -1, rimStrength: .5,
      rows: '#c6caff', rowCount: 16, rowAlpha: .24, light: '#cdd1ff', dark: '#23267c', seed: 41, density: 1.3, scrub: .5,
    })
    cypress(ctx, W * .7, back(W * .7) + 7 * s, 44 * s, HEDGE, light, 47)
    cypress(ctx, W * .714, back(W * .714) + 9 * s, 32 * s, HEDGE, light, 48)
    rocks(ctx, W * .56, back(W * .56) + 16 * s, 9 * s, BLUE_ROCK, light, 49)
    tree(ctx, W * .82, back(W * .82) + 10 * s, 58 * s, HEDGE, light, 45)
    tree(ctx, W * .9, back(W * .9) + 8 * s, 30 * s, HEDGE, light, 46)

    grain(ctx, W, H, 11)
  } }, { depth: 0, paint(ctx, W, H) {
    const s = H / 400
    const mid: Fn = x => H * fieldMid(x / W)
    hill(ctx, W, H, mid, {
      top: '#4a50c4', bottom: '#1f2178', depth: H * .4, rim: '#c4c9ff', rimSide: -1, rimStrength: .6,
      rows: '#9aa0f4', rowCount: 14, rowAlpha: .22, light: '#a3a9f6', dark: '#12134e', seed: 42, density: 1.3, scrub: .15,
    })
    poppies(ctx, Math.round(W / 1.7), r => {
      const x = r() * W, d = Math.pow(r(), .75)
      const top = mid(x) + H * .07
      return [x, mix(top, H * .98, d), (1.4 + d * 4.4) * s]
    }, 43)
    const fade = ctx.createLinearGradient(0, H * .9, 0, H)
    fade.addColorStop(0, 'rgba(23,24,80,0)')
    fade.addColorStop(1, 'rgba(23,24,80,1)')
    ctx.fillStyle = fade
    ctx.fillRect(0, H * .9, W, H * .1 + 2)
    grain(ctx, W, H, 5)
  } }],
}

/* --------------------------------------------------------------- VI · the islands */

const CLOUD: Foliage = { dark: '#a39bd4', mid: '#cfc8ea', lit: '#fdf0e4', dab: '#fffaf4', deep: '#837bbd' }
const ROCK = ['#3a2150', '#6d3a78', '#a8466f', '#d9607a', '#f38469'] // shadow to sunlit, the same rock as the dunes

/** A floating island, cut in facets like the 3D ones below it: a meadow on top, a cone of rock hanging under it. */
function floating(ctx: Ctx, cx: number, cy: number, w: number, depth: number, seed: number, light: Vec, falls = false) {
  const rand = rng(seed)
  const lip = w * .2
  const carved = isleOf(ctx, cx, cy, w, depth, light, ROCK, ['#aab4fb', '#5863d6', '#272e8c'], seed)
  const N = 9
  const rim: Vec[] = [], mid: Vec[] = []
  for (let i = 0; i <= N; i++) {
    const a = Math.PI * i / N
    rim.push([cx - w * Math.cos(a), cy + lip * Math.sin(a)])
    mid.push([cx - w * Math.cos(a) * (.5 + rand() * .12), cy + depth * (.42 + rand() * .12) + lip * Math.sin(a) * .6])
  }
  const tip: Vec = [cx + (rand() - .5) * w * .35, cy + depth]
  // Each facet is shaded by which way it leans: toward the light on the side the sun is.
  const facet = (points: Vec[]) => {
    const x = points.reduce((s, p) => s + p[0], 0) / points.length
    const l = clamp(.42 + (x - cx) / w * .5 * Math.sign(light[0]) + (rand() - .5) * .3)
    ctx.fillStyle = ROCK[Math.min(ROCK.length - 1, Math.floor(l * ROCK.length))]
    ctx.beginPath()
    points.forEach(([px, py]) => ctx.lineTo(px, py))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  if (!carved) {
    ctx.lineJoin = 'round'
    ctx.lineWidth = .6
    for (let i = 0; i < N; i++) {
      ctx.strokeStyle = 'rgba(40,14,50,.25)'
      facet([rim[i], rim[i + 1], mid[i + 1]])
      facet([rim[i], mid[i + 1], mid[i]])
      facet([mid[i], mid[i + 1], tip])
    }
    // The meadow, and the dark band of earth under its front edge.
    ctx.fillStyle = '#4a2a5c'
    ctx.beginPath()
    ctx.ellipse(cx, cy + lip * .18, w, lip, 0, 0, Math.PI)
    ctx.fill()
    const grass = ctx.createLinearGradient(cx - w, cy - lip, cx + w, cy + lip)
    grass.addColorStop(light[0] > 0 ? 1 : 0, '#a3adf6')
    grass.addColorStop(.5, '#5f6ad8')
    grass.addColorStop(light[0] > 0 ? 0 : 1, '#2f379e')
    ctx.fillStyle = grass
    ctx.beginPath()
    ctx.ellipse(cx, cy, w, lip, 0, 0, 6.2832)
    ctx.fill()
    const specks: number[] = []
    for (let i = 0; i < w * lip / 6; i++) {
      const a = rand() * 6.2832, d = Math.sqrt(rand())
      specks.push(cx + Math.cos(a) * d * w * .95, cy + Math.sin(a) * d * lip * .9, .4 + rand() * .7)
    }
    dots(ctx, '#d6dbff', specks, .4)
  }
  if (w > 50) rocks(ctx, cx - w * .52, cy + lip * .3, w * .1, RED_ROCK, light, seed + 3)
  const trees = Math.max(1, Math.round(w / 34))
  for (let i = 0; i < trees; i++) {
    const x = cx + (rand() - .5) * w * 1.3
    tree(ctx, x, cy + (rand() - .3) * lip * .6, w * (.12 + rand() * .1), HEDGE, light, seed * 10 + i)
  }
  if (falls) {
    // Water running off the edge: a bright lip, then threads that part, slow and turn to mist.
    const x = cx + w * .45, top = cy + lip * .78, fall = depth * 2.6
    const thread = (dx: number, wide: number, drift: number, length: number, alpha: number) => {
      const run = ctx.createLinearGradient(0, top, 0, top + fall * length)
      run.addColorStop(0, `rgba(250,248,255,${alpha})`)
      run.addColorStop(.35, `rgba(236,236,255,${alpha * .7})`)
      run.addColorStop(1, 'rgba(236,240,255,0)')
      ctx.strokeStyle = run
      ctx.lineWidth = wide
      ctx.beginPath()
      ctx.moveTo(x + dx, top - lip * .12)
      ctx.bezierCurveTo(x + dx + w * .012, top + lip * .2, x + dx + drift * .3, top + fall * length * .4, x + dx + drift, top + fall * length)
      ctx.stroke()
    }
    ctx.lineCap = 'butt'
    for (let i = 0; i < 5; i++) thread((i - 2) * w * .012, w * .05, (i - 2) * w * .06, .9, .16)
    for (let i = 0; i < 26; i++) {
      const side = (rand() - .5) * 2
      thread(side * w * .04, w * (.004 + rand() * .01), side * w * (.05 + rand() * .08), .3 + rand() * .7, .3 + rand() * .5)
    }
    const spray: number[] = []
    for (let i = 0; i < w * 2.2; i++) {
      const down = Math.pow(rand(), .7), spread = (rand() + rand() - 1) * w * (.05 + down * .2)
      spray.push(x + spread, top + fall * down, .3 + rand() * .7)
    }
    dots(ctx, '#f4f2ff', spray, .5)
  }
}

/**
 * Still water: what stands above `line` is painted again on its own sheet and laid in upside down, a thin strip at a
 * time, each pushed sideways by the ripples. `squeeze` is how much of the picture one strip of water holds.
 */
function mirrored(ctx: Ctx, W: number, H: number, line: number, floor: number, squeeze: number, paint: (layer: Ctx) => void) {
  const ratio = ctx.getTransform().a
  const sheet = sheetOf(Math.ceil(W * ratio), Math.ceil(H * ratio))
  const layer = sheet.getContext('2d')
  if (!layer) return
  layer.setTransform(ratio, 0, 0, ratio, 0, 0)
  paint(layer)
  const strip = 1 / ratio
  for (let y = line; y < floor; y += strip) {
    const d = y - line, from = line - (d + strip) * squeeze
    if (from < 0) break
    const sway = (Math.sin(d * 1.9) + Math.sin(d * .71 + 1.3) * 1.5) * (.25 + d * .045)
    ctx.drawImage(sheet, 0, from * ratio, sheet.width, Math.max(1, squeeze), sway, y, W, strip * 1.6)
  }
}

/** Paint something on its own sheet and lay it down hazed toward the sky, so it sits further away. */
function far(ctx: Ctx, W: number, H: number, haze: number, color: string, paint: (layer: Ctx) => void) {
  const ratio = ctx.getTransform().a
  const sheet = sheetOf(Math.ceil(W * ratio), Math.ceil(H * ratio))
  const layer = sheet.getContext('2d')
  if (!layer) return
  layer.setTransform(ratio, 0, 0, ratio, 0, 0)
  paint(layer)
  layer.globalCompositeOperation = 'source-atop'
  layer.fillStyle = rgba(color, haze)
  layer.fillRect(0, 0, W, H)
  ctx.drawImage(sheet, 0, 0, W, H)
}

const isleNoise = noise1(91)
const isleFront = (t: number) => .82 - .05 * bump((t - .34) / .22) + .025 * isleNoise(t * 5) + .05 * smooth(.7, 1.05, t)

const islands: Scene = {
  walk: [.24, .39],
  ground: t => isleFront(t) + .012,
  tone: at => at < .8 ? 'light' : 'dark',
  layers: [{ depth: .16, bob: 3, paint(ctx, W, H) {
    const s = H / 400
    const k = narrow(W, H)
    const light: Vec = [.7, -.65]
    const haze = '#f3d6cf'

    // Summits standing up out of the cloud.
    mountains(ctx, W, {
      peaks: [[W / H * -.3, .4, .42, .8], [W / H * -.12, .5, .6, .9], [W / H * .08, .4, .36, 1.2], [W / H * .46, .5, .5, .9]],
      foot: H * .64, tall: H * .62, lit: '#fbc7b4', shade: '#8f83cc', snow: '#fff6ee', haze: '#f3d2cc', snowAmount: 1, hazeAmount: .62, light: [.8, .42, -.3], seed: 58,
    })

    // The furthest islands first, nearly the colour of the sky.
    far(ctx, W, H, .62, haze, layer => {
      floating(layer, W * mix(.42, .3, k), H * .17, 34 * s, 46 * s, 92, light)
      floating(layer, W * mix(.06, -.02, k), H * .34, 48 * s, 60 * s, 93, light)
    })
  } }, { depth: .12, bob: 5, paint(ctx, W, H) {
    const s = H / 400
    const k = narrow(W, H)
    const light: Vec = [.7, -.65]
    far(ctx, W, H, .34, '#f3d6cf', layer => {
      floating(layer, W * mix(.9, 1, k), H * .4, 58 * s, 70 * s, 94, light)
      floating(layer, W * mix(.18, .1, k), H * .4, 40 * s, 50 * s, 95, light)
    })
  } }, { depth: .08, bob: 8, paint(ctx, W, H) {
    const s = H / 400
    const k = narrow(W, H)
    const light: Vec = [.7, -.65]
    floating(ctx, W * mix(.66, .7, k), H * .22, 92 * s, 120 * s, 96, light, true)

    grain(ctx, W, H, 11)
  } }, { depth: .045, paint(ctx, W, H) {
    const s = H / 400
    const haze = '#f3d6cf'
    // The sea of cloud, row on row: small, crowded and hazed far off, bigger and lower close to.
    const rand = rng(97)
    for (let row = 0; row < 5; row++) {
      const clumps: { x: number; y: number; r: number; lit: number }[] = []
      const r = (14 + row * 10) * s
      const y = H * (.56 + row * .055)
      for (let x = -r; x < W + r; x += r * (.5 + rand() * .4)) {
        const py = y + (rand() - .5) * r * .6 - Math.max(0, Math.sin(x / W * 9 + row * 2)) * r * .5
        clumps.push({ x, y: py, r: r * (.7 + rand() * .6), lit: clamp(.85 - row * .12 + (x / W - .5) * .4) })
      }
      clumps.sort((a, b) => a.y - b.y)
      // Lit from above: a bright crown on every puff against the shaded underside of the one behind it.
      const dabs: number[] = []
      // Every so often one of them has boiled up into a tower. Each is a mound of puffs lit as one body.
      const puffs = clumps.flatMap((c, i) => {
        const R = c.r * (i % 5 === row % 5 ? 1.9 : 1), z = c.y / 6
        return [{ x: c.x, y: c.y, r: R * .9, lit: c.lit * .8, z, squash: .9 }, ...Array.from({ length: 13 }, () => {
          const a = rand() * 6.2832, d = Math.sqrt(rand()), ox = Math.cos(a) * d, oy = Math.sin(a) * d
          return { x: c.x + ox * R, y: c.y + oy * R * .85, r: R * (.24 + rand() * .22), lit: clamp(.52 + ox * .34 - oy * .42), z: z + Math.sqrt(1 - d * d) * R * .85 }
        })]
      })
      const billowed = pile(ctx, Math.max(.5, r / 26), puffs, { deep: CLOUD.deep, dark: CLOUD.dark, mid: CLOUD.mid, lit: CLOUD.lit, dab: CLOUD.dab }, [.7, -.65], 'cloud', 97 + row)
      for (const c of billowed ? [] : clumps) {
        const body = ctx.createLinearGradient(0, c.y - c.r, 0, c.y + c.r * .7)
        body.addColorStop(0, blend(CLOUD.mid, CLOUD.lit, c.lit))
        body.addColorStop(.42, CLOUD.mid)
        body.addColorStop(1, CLOUD.dark)
        ctx.fillStyle = body
        ctx.beginPath()
        ctx.arc(c.x, c.y, c.r, 0, 6.2832)
        ctx.fill()
        for (let i = 0; i < c.r * c.lit * .5; i++) {
          const a = -Math.PI * (.15 + rand() * .7), d = c.r * (.55 + rand() * .4)
          dabs.push(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, .4 + rand() * .7)
        }
      }
      dots(ctx, CLOUD.dab, dabs, .5)
      const under = ctx.createLinearGradient(0, y, 0, H)
      under.addColorStop(0, CLOUD.dark)
      under.addColorStop(1, CLOUD.deep)
      ctx.fillStyle = under
      ctx.fillRect(0, y + r * .5, W, H)
      ctx.fillStyle = rgba(haze, Math.max(0, .34 - row * .08))
      ctx.fillRect(0, y - r * 2, W, H)
    }

    grain(ctx, W, H, 11)
  } }, { depth: 0, paint(ctx, W, H) {
    const s = H / 400
    const k = narrow(W, H)
    const light: Vec = [.7, -.65]
    // The island underfoot, close enough to walk on.
    const front: Fn = x => H * isleFront(x / W)
    hill(ctx, W, H, front, {
      top: '#3a40a8', bottom: '#14153f', depth: H * .2, rim: '#ffc0a6', rimSide: 1, rimStrength: .8,
      rows: '#a3adf6', rowCount: 8, rowAlpha: .22, light: '#a3adf6', dark: '#0b0c30', seed: 98, density: 1.4, scrub: .3, stone: .6,
    })
    rocks(ctx, W * .47, front(W * .47) + 12 * s, 11 * s, BLUE_ROCK, light, 103)
    rocks(ctx, W * .15, front(W * .15) + 12 * s, 8 * s, BLUE_ROCK, light, 104)
    tree(ctx, W * .06, front(W * .06) + 8 * s, 34 * s, HEDGE, light, 99)
    tree(ctx, W * mix(.88, .94, k), front(W * mix(.88, .94, k)) + 6 * s, 26 * s, HEDGE, light, 100)
    poppies(ctx, Math.round(W / 5), r => {
      const x = r() * W, d = Math.pow(r(), .8)
      return [x, mix(front(x) + H * .04, H * .97, d), (1.6 + d * 3.6) * s]
    }, 101)
    const fade = ctx.createLinearGradient(0, H * .92, 0, H)
    fade.addColorStop(0, 'rgba(20,21,63,0)')
    fade.addColorStop(1, 'rgba(20,21,63,1)')
    ctx.fillStyle = fade
    ctx.fillRect(0, H * .92, W, H * .08 + 2)
    grain(ctx, W, H, 102)
  } }],
}

/* --------------------------------------------------------------- VII · the shore */

const beach = (t: number) => .62 + .08 * smooth(.2, 1, t) + .012 * Math.sin(t * 8)

const shore: Scene = {
  walk: [.52, .6],
  ground: t => beach(t) + .1,
  tone: at => at > .24 && at < .66 ? 'dark' : 'light',
  layers: [{ depth: .06, paint(ctx, W, H) {
    const s = H / 400
    const horizon = H * .24
    const sea = ctx.createLinearGradient(0, horizon, 0, H * .7)
    sea.addColorStop(0, '#7f88e0')
    sea.addColorStop(.2, '#4854c6')
    sea.addColorStop(1, '#2a309b')
    ctx.fillStyle = sea
    ctx.fillRect(0, horizon, W, H - horizon)
    ctx.fillStyle = 'rgba(255,240,220,.7)'
    ctx.fillRect(0, horizon, W, 1.4)

    // A headland closing the bay.
    mountains(ctx, W, {
      peaks: [[W / H * -.14, .6, .46, .9], [W / H * .04, .34, .26, .6], [W / H * .52, .5, .4, .7], [W / H * -.36, .4, .3, .5]],
      foot: horizon + 1, tall: H * .34, lit: '#ffb39a', shade: '#8a6fc0', snow: '#fff', haze: '#f7b7a0', snowAmount: 0, hazeAmount: .6, light: [.8, .3, .2], seed: 66,
    })
    const wet = water(ctx, W, s, horizon, H * .76, { far: '#e9b3c4', mid: '#6a6cd2', near: '#2a309b', crest: '#fff0e2' }, { x: W * .7, amount: 1, color: '#ffe6b8' }, 83)

    // The sun's path on the water.
    const rand = rng(81)
    ctx.fillStyle = '#ffe9c4'
    for (let i = 0; i < (wet ? 70 : 260); i++) {
      const d = Math.pow(rand(), 1.3)
      const w = mix(3, 18, d) * s * (.4 + rand())
      ctx.globalAlpha = mix(.95, .5, d)
      ctx.fillRect(W * .7 + (rand() - .5) * mix(16, 170, d) * s - w / 2, mix(horizon + 2, H * .66, d), w, mix(.8, 2, d) * s)
    }
    ctx.globalAlpha = 1
    if (!wet) waves(ctx, 0, W, horizon, H * .68, '#eeeeff', 82, 18)

    grain(ctx, W, H, 11)
  } }, { depth: 0, paint(ctx, W, H) {
    const s = H / 400
    const sandEdge: Fn = x => H * beach(x / W)
    hill(ctx, W, H, sandEdge, { top: '#f2f0ff', bottom: '#d6d4f2', depth: H * .22, light: '#ffffff', dark: '#a9a8dc', seed: 83, density: 1.5, grass: 0 })
    ctx.fillStyle = 'rgba(255,255,255,.85)'
    ctx.beginPath()
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x, sandEdge(x) + 2 + Math.sin(x * .03) * 2)
    for (let x = W; x >= 0; x -= 6) ctx.lineTo(x, sandEdge(x) - 3 - Math.sin(x * .045) * 2)
    ctx.fill()

    rocks(ctx, W * .9, sandEdge(W * .9) + 14 * s, 17 * s, BLUE_ROCK, [-.6, -.6], 87)
    rocks(ctx, W * .82, sandEdge(W * .82) + 34 * s, 9 * s, BLUE_ROCK, [-.6, -.6], 88)

    // One last hedge, and the poppies that have followed the whole way.
    const light: Vec = [.8, -.55]
    hedge(ctx, H, [{ x: H * .24, w: H * .13, top: H * .34, base: H * .88 }, { x: -H * .02, w: H * .2, top: H * .06, base: H * .9 }], light, 84)
    poppies(ctx, Math.round(W / 6), r => {
      const x = Math.pow(r(), 2.4) * W * .66, d = Math.pow(r(), .7)
      return [x, H * (.8 + d * .19 - .06 * x / W), (1.8 + d * 4.2) * s]
    }, 85, false)
    const away = ctx.createLinearGradient(0, H * .9, 0, H)
    away.addColorStop(0, 'rgba(214,212,242,0)')
    away.addColorStop(1, 'rgba(214,212,242,1)')
    ctx.fillStyle = away
    ctx.fillRect(0, H * .9, W, H * .1 + 2)
    grain(ctx, W, H * .97, 6, .8)
  } }],
}

/* --------------------------------------------------------------- dissolve */

/**
 * The ground under each plate thins out into mist before the next sky begins. Into a night sky it simply fades.
 * Into a morning one it goes through violet and rose on the way, the way the dark does, and never through grey.
 */
export function dissolve(color: string, morning: boolean): Paint {
  return (ctx, W, H) => {
    if (morning) {
      const dawn = ctx.createLinearGradient(0, 0, 0, H)
      dawn.addColorStop(0, rgba('#4a3fa6', 1))
      dawn.addColorStop(.26, rgba('#7a66cc', .82))
      dawn.addColorStop(.52, rgba('#c793cf', .46))
      dawn.addColorStop(.78, rgba('#ffc2b8', .16))
      dawn.addColorStop(1, rgba('#ffc2b8', 0))
      ctx.fillStyle = dawn
      ctx.fillRect(0, 0, W, H)
    }
    const mist = ctx.createLinearGradient(0, 0, 0, H)
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      mist.addColorStop(t, rgba(color, Math.pow(1 - t, morning ? 4 : 2.2)))
    }
    ctx.fillStyle = mist
    ctx.fillRect(0, 0, W, H)
    // Pigment carried down into the night; the last few stars going out over the morning.
    const rand = rng(W | 0)
    const specks: number[] = []
    const count = Math.round(W * H / (morning ? 700 : 150))
    for (let i = 0; i < count; i++) specks.push(rand() * W, Math.pow(rand(), 2) * H * .7, .4 + rand() * .7)
    dots(ctx, morning ? '#fff1dc' : color, specks, morning ? .6 : .3)
  }
}

/* --------------------------------------------------------------- project windows */

function night(ctx: Ctx, W: number, H: number, top: string, low: string, seed: number, stars = 140) {
  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, top)
  sky.addColorStop(1, low)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  const rand = rng(seed)
  const points: number[] = []
  for (let i = 0; i < stars; i++) points.push(rand() * W, Math.pow(rand(), 1.4) * H * .62, .4 + rand() * .8)
  dots(ctx, '#fff1dc', points, .8)
}

function moon(ctx: Ctx, x: number, y: number, r: number, color = '#f3dfc0') {
  const halo = ctx.createRadialGradient(x, y, r, x, y, r * 6)
  halo.addColorStop(0, rgba(color, .22))
  halo.addColorStop(1, rgba(color, 0))
  ctx.fillStyle = halo
  ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 6.2832)
  ctx.fill()
}

const CORAL = { dark: '#a2475e', mid: '#d9607a', lit: '#f6886c', dab: '#ffd0b8', deep: '#6d3a78' }

function cumulus(ctx: Ctx, x: number, y: number, R: number, seed: number) {
  const rand = rng(seed)
  const light: Vec = [.55, .5]
  const clumps = Array.from({ length: 26 }, () => {
    const a = rand() * Math.PI, d = Math.sqrt(rand()) * R
    const px = x + Math.cos(a) * d * 1.5, py = y - Math.sin(a) * d * .9
    return { x: px, y: py, r: R * (.26 + rand() * .2), lit: clamp(.5 + (px - x) / R * .4 + (py - y) / R * .5) }
  })
  clumps.sort((a, b) => a.y - b.y)
  if (!pile(ctx, R / 26, clumps, CORAL, [.55, -.6], 'cloud', seed)) foliage(ctx, clumps, CORAL, light, rand, .6)
}

const signal: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H) {
    night(ctx, W, H, '#0f1136', '#5b3b8c', 141, 150)
    moon(ctx, W * .77, H * .15, W * .024)
    const dusk = ctx.createLinearGradient(0, H * .3, 0, H * .54)
    dusk.addColorStop(0, 'rgba(240,89,106,0)')
    dusk.addColorStop(1, 'rgba(240,89,106,.5)')
    ctx.fillStyle = dusk
    ctx.fillRect(0, H * .3, W, H * .4)
    const n = noise1(142)
    hill(ctx, W, H, x => H * (.5 + .04 * n(x / W * 4) + .05 * bump((x / W - .2) / .25)), { top: '#6a4dc0', bottom: '#2b2787', depth: H * .3, rim: '#ff8fa8', rimSide: 1, rimStrength: .6, light: '#a58cf0', dark: '#1d1a6a', seed: 143, stone: .5, scrub: .15 })
    // The street: a rise in the middle, where the first light is.
    hill(ctx, W, H, x => H * (.66 + .03 * n(x / W * 3 + 6) - .06 * bump((x / W - .5) / .32)), { top: '#3f3bb8', bottom: '#15144f', depth: H * .42, rows: '#8f87f5', rowCount: 12, rowAlpha: .16, light: '#8c86f2', dark: '#0e0d3c', seed: 144, density: 1.1, scrub: .12, stone: .3 })
    tree(ctx, W * .12, H * .73, W * .085, OAK, [.7, -.6], 145)
    tree(ctx, W * .9, H * .79, W * .1, OAK, [.7, -.6], 146)
    grain(ctx, W, H, 147)
  } }],
}

const cascade: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H) {
    night(ctx, W, H, '#12143c', '#4a3486', 101)
    moon(ctx, W * .24, H * .17, W * .022)
    cumulus(ctx, W * .78, H * .44, W * .2, 102)
    const n = noise1(103)
    hill(ctx, W, H, x => H * (.52 + .05 * n(x / W * 4)), { top: '#5148d0', bottom: '#1d1b6c', depth: H * .4, rim: '#ff86ae', rimSide: 1, rimStrength: .7, light: '#a79fff', dark: '#14124e', seed: 104, stone: .6, scrub: .4 })
    hill(ctx, W, H, x => H * (.86 + .03 * n(x / W * 3 + 4)), { top: '#1d1b6c', bottom: '#100f3c', depth: H * .14, light: '#5c55c8', dark: '#0a0930', seed: 105, stone: .4, scrub: .5 })
    grain(ctx, W, H, 106)
  } }],
}

const trail: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H) {
    night(ctx, W, H, '#0e1034', '#3a2c7a', 111, 260)
    dune(ctx, H, { peak: [W * .8, H * .68], left: [W * .3, H * .9], right: [W * 1.5, H * .9], foot: [W * .98, H * 1.04], ...FAR_SAND }, 112)
    dune(ctx, H, { peak: [W * .28, H * .74], left: [W * -.3, H * .98], right: [W * 1.1, H * 1.06], foot: [W * .46, H * 1.04], ...NEAR_SAND }, 113)
    grain(ctx, W, H, 114)
  } }],
}

const reflection: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H) {
    night(ctx, W, H * .56, '#121a4a', '#4a3f88', 121, 90)
    moon(ctx, W * .7, H * .14, W * .03)
    const line = H * .56
    const banks = (to: Ctx) => {
      dune(to, line, { peak: [W * .3, H * .36], left: [W * -.3, line], right: [W * .7, line], foot: [W * .42, H * .6], ...NEAR_SAND }, 122)
      dune(to, line, { peak: [W * .92, H * .42], left: [W * .5, line], right: [W * 1.4, line], foot: [W * 1.02, H * .6], ...NEAR_SAND }, 123)
    }
    banks(ctx)
    // Still water: the same place, upside down and a little bluer.
    const water = ctx.createLinearGradient(0, line, 0, H)
    water.addColorStop(0, '#5a5aa6')
    water.addColorStop(1, '#16386f')
    ctx.fillStyle = water
    ctx.fillRect(0, line, W, H - line)
    ctx.globalAlpha = .82
    mirrored(ctx, W, H, line, H, 1.15, layer => {
      night(layer, W, line, '#121a4a', '#4a3f88', 121, 90)
      moon(layer, W * .7, H * .14, W * .03)
      banks(layer)
      layer.clearRect(0, line, W, H)
    })
    ctx.globalAlpha = 1
    const deep = ctx.createLinearGradient(0, line, 0, H)
    deep.addColorStop(0, 'rgba(47,98,172,.12)')
    deep.addColorStop(1, 'rgba(16,48,110,.6)')
    ctx.fillStyle = deep
    ctx.fillRect(0, line, W, H - line)
    const rand = rng(124)
    for (let i = 0; i < 90; i++) {
      const v = Math.pow(rand(), .8)
      ctx.fillStyle = rand() > .4 ? `rgba(206,226,255,${.06 + rand() * .14})` : `rgba(12,20,70,${.08 + rand() * .12})`
      ctx.beginPath()
      ctx.ellipse(rand() * W, line + (H - line) * v, W * mix(.02, .12, v) * (.4 + rand()), mix(.4, 1.3, v), 0, 0, 6.2832)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(255,190,160,.7)'
    ctx.fillRect(0, line - .5, W, 1.2)
    grain(ctx, W, H, 125)
  } }],
}

/* --------------------------------------------------------------- the cards of the wins */

// One small place for each kind of win, all with a rise in the middle for its mark to stand on. No two cards get
// the same one: the variant moves the land and the trees about.
const RISE = .74
const mirror = (ctx: Ctx, W: number) => { ctx.translate(W, 0); ctx.scale(-1, 1) }
const MORNINGS = [['#6d8ae2', '#ffd9c6'], ['#5f6fd0', '#f7b9b4'], ['#7fa2ea', '#ffe9d0']]
const DUSKS = [['#1b1450', '#f0666a'], ['#241a5e', '#f38a5c'], ['#120f40', '#b8488a']]

/** Broken into: a red dusk behind a dark hill, somewhere to plant a flag. */
const flagged: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H, variant) {
    if (variant % 2) mirror(ctx, W)
    const rand = rng(160 + variant * 7)
    const n = noise1(161 + variant)
    const [top, low] = DUSKS[variant % DUSKS.length]
    night(ctx, W, H, top, low, 162 + variant, 46)
    cumulus(ctx, W * mix(.74, .9, rand()), H * .74, W * .13, 163 + variant)
    hill(ctx, W, H, x => H * (.68 + .1 * n(x / W * 4)), { top: '#a83c72', bottom: '#4a2068', depth: H * .4, rim: '#ffb39c', rimSide: 1, rimStrength: .6, light: '#f08a8a', dark: '#3a1650', seed: 164 + variant, stone: .5, scrub: .4 })
    hill(ctx, W, H, x => H * (RISE + .22 * (1 - bump((x / W - .5) / .34)) + .03 * n(x / W * 5 + 7)), { top: '#3b2a8c', bottom: '#14123a', depth: H * .3, rim: '#ff9d86', rimSide: 1, rimStrength: 1, rows: '#8f6fd0', rowCount: 8, rowAlpha: .22, light: '#8a6fd8', dark: '#0d0b30', seed: 165 + variant, stone: .6, scrub: .3 })
    tree(ctx, W * mix(.08, .22, rand()), H * .98, W * .055, OAK, [.7, -.6], 166 + variant)
    grain(ctx, W, H, 167)
  } }],
}

/** Built: a clear morning on open ground, somewhere to stack stones. */
const stacked: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H, variant) {
    if (variant % 2) mirror(ctx, W)
    const rand = rng(170 + variant * 7)
    const n = noise1(171 + variant)
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    const [top, low] = MORNINGS[variant % MORNINGS.length]
    sky.addColorStop(0, top)
    sky.addColorStop(.75, low)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    const bank = { x: W * mix(.12, .3, rand()), y: H * .82 }
    const clumps = Array.from({ length: 24 }, () => {
      const a = rand() * Math.PI, d = Math.sqrt(rand()) * W * .15
      const x = bank.x + Math.cos(a) * d * 1.5, y = bank.y - Math.sin(a) * d
      return { x, y, r: W * (.035 + rand() * .035), lit: clamp(.45 + (bank.y - y) / W * 2.2) }
    }).sort((a, b) => a.y - b.y)
    const blue = { dark: '#4a57c0', mid: '#7f8fe6', lit: '#b9c4fa', dab: '#eef0ff', deep: '#39439e' }
    if (!pile(ctx, W / 420, clumps, blue, [-.5, -.6], 'cloud', variant)) foliage(ctx, clumps, blue, [-.5, -.6], rand, .5)
    hill(ctx, W, H, x => H * (.72 + .12 * n(x / W * 4 + 2)), { top: '#7d86e2', bottom: '#3a3ea6', depth: H * .4, rim: '#e2e5ff', rimSide: -1, rimStrength: .5, light: '#d3d7ff', dark: '#2a2e8a', seed: 174 + variant, scrub: .5 })
    hill(ctx, W, H, x => H * (RISE + .2 * (1 - bump((x / W - .5) / .4)) + .03 * n(x / W * 5 + 9)), { top: '#4a50c4', bottom: '#15164a', depth: H * .3, rim: '#d3d8ff', rimSide: -1, rimStrength: .8, rows: '#9aa0f4', rowCount: 8, rowAlpha: .26, light: '#a3a9f6', dark: '#12134e', seed: 175 + variant, stone: .4, scrub: .3 })
    tree(ctx, W * mix(.78, .92, rand()), H * .97, W * .06, HEDGE, [-.7, -.7], 176 + variant)
    poppies(ctx, 26, r => [r() * W, H * (.93 + r() * .06), W * (.007 + r() * .006)], 177 + variant)
    grain(ctx, W, H, 178)
  } }],
}

/** The dunes at the foot of a story card, in the colour of its kind: work, volunteering, school. */
const DRIFTS: Sand[] = [
  NEAR_SAND,
  { lit: ['#f2b062', '#b45a44'], shadow: ['#3f2450', '#231638'], crest: '#ffe0a8' },
  { lit: ['#95a0f2', '#4f4fb4'], shadow: ['#2b2460', '#1c1640'], crest: '#dfe3ff' },
]
const drift: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H, variant) {
    const kind = DRIFTS[variant % 3], n = noise1(190 + variant), at = variant * .37 % .3
    const back: Sand = { ...kind, lit: [kind.lit[1], kind.shadow[0]] }
    dune(ctx, H, { peak: [W * (.1 + at), H * .42], left: [W * -.3, H], right: [W * (.7 + at), H], foot: [W * (.2 + at), H * 1.04], ...back }, 191 + variant)
    dune(ctx, H, { peak: [W * (.52 + at), H * .14], left: [W * (-.05 + at), H], right: [W * 1.25, H * .96], foot: [W * (.62 + at), H * 1.02], ...kind }, 192 + variant)
    hill(ctx, W, H, x => H * (.84 + .1 * n(x / W * 3) - .1 * bump((x / W - .2) / .3)), { top: '#2e1d4a', bottom: '#1a1231', depth: H * .3, rim: kind.crest, rimSide: -1, rimStrength: .5, light: '#7a4a78', dark: '#120c24', seed: 193 + variant, scrub: .3, grass: .6 })
    grain(ctx, W, H, 194)
  } }],
}

/** Given: deep night, and nothing in it but the moon. */
const given: Scene = {
  layers: [{ depth: 0, paint(ctx, W, H) {
    night(ctx, W, H, '#0b0d34', '#4a3a8e', 181, 190)
    const n = noise1(182)
    const halo = ctx.createRadialGradient(W * .5, H * .44, 0, W * .5, H * .44, W * .4)
    halo.addColorStop(0, 'rgba(246,200,130,.3)')
    halo.addColorStop(1, 'rgba(246,200,130,0)')
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, W, H)
    dune(ctx, H, { peak: [W * .2, H * .78], left: [W * -.3, H], right: [W * .8, H * 1.04], foot: [W * .34, H * 1.06], lit: ['#c98a6a', '#8a4a6e'], shadow: ['#2b2058', '#1a1640'], crest: '#ffe0b0' }, 183)
    hill(ctx, W, H, x => H * (.93 + .03 * n(x / W * 4) - .06 * bump((x / W - .86) / .2)), { top: '#3a3490', bottom: '#14153f', depth: H * .16, rim: '#ffd9a0', rimSide: -1, rimStrength: .8, light: '#8a84e0', dark: '#0d0e30', seed: 184, stone: .4, scrub: .4 })
    grain(ctx, W, H, 185)
  } }],
}

export const scenes = { flagged, stacked, given, drift, ridge, dunes, arch, summit, field, islands, shore, signal, cascade, trail, reflection }
export type SceneName = keyof typeof scenes

/** Ground colour under each plate. The painting ends in it and the page carries on in it. */
export const GROUND = {
  ridge: '#15144c',
  dunes: '#1c1433',
  arch: '#0f1040',
  summit: '#0d0e2c',
  field: '#171850',
  islands: '#14153f',
  shore: '#d6d4f2',
} as const

