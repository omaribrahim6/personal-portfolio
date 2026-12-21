import { hex } from '../paint/core'

// What the sky looks like over each plate. The shader is given a blend of two neighbours while you scroll
// between them, so the night never cuts: the thunderhead sails off, the moon climbs, the sky pales.
// Positions: x is a fraction of the width, y a fraction of the height measured from the bottom.
// Each position has a landscape value and a portrait one.

type Pair<T> = [T, T]
type Key = {
  top: string; mid: string; low: string
  glow: string; glowAt: [number, number]
  stars: number
  orb: Pair<[number, number, number]>; orbCol: string; orbAmount: number; halo: number; haloCol: string
  /** The galaxy, the thin high cloud, and the shafts of light around the sun: how much of each. */
  milky: number; cirrus: number; cirrusCol: string; rays: number
  /** 0 while the disc in the sky is the moon, 1 once it is the sun. */
  sun: number
  a: Pair<[number, number, number]>; aAlpha: number
  b: Pair<[number, number, number]>; bAlpha: number
  bLit: string; bShade: string; bDeep: string; bTop: string
}

const blueBank = { bLit: '#8494ea', bShade: '#3b47b6', bDeep: '#20287e', bTop: '#b3bcf3' }

export const keys: Key[] = [
  { // I · the ridge, night
    top: '#0e1036', mid: '#36297a', low: '#8a4a8e',
    glow: '#f0596a', glowAt: [.3, .74], stars: 1,
    orb: [[.305, .845, .0165], [.86, .905, .012]], orbCol: '#f8dcb0', orbAmount: 1, halo: .2, haloCol: '#f3d3a6',
    milky: .22, cirrus: 0, cirrusCol: '#f0a0b0', rays: 0, sun: 0,
    a: [[.715, .29, .385], [.6, .262, .19]], aAlpha: 1,
    b: [[-.6, .2, .4], [-.8, .3, .2]], bAlpha: 0, ...blueBank,
  },
  { // II · the dunes, deep night, the galaxy overhead
    top: '#0c1440', mid: '#2f3078', low: '#7a4a92',
    glow: '#e0607a', glowAt: [.24, .42], stars: 1,
    orb: [[.7, .8, .036], [.76, .9, .024]], orbCol: '#f6e6cb', orbAmount: 1, halo: .2, haloCol: '#e9d3bd',
    milky: 1, cirrus: 0, cirrusCol: '#f0a0b0', rays: 0, sun: 0,
    a: [[1.55, .2, .4], [1.9, .26, .2]], aAlpha: 1,
    b: [[-.6, .2, .4], [-.8, .3, .2]], bAlpha: 0, ...blueBank,
  },
  { // III · the arch, first light
    top: '#6d7ed2', mid: '#b3addf', low: '#fbd3c2',
    glow: '#ffc4b4', glowAt: [.34, .5], stars: 0,
    orb: [[.82, .84, .02], [.8, .88, .016]], orbCol: '#f7f2ea', orbAmount: .7, halo: .1, haloCol: '#f4f1e6',
    milky: 0, cirrus: .5, cirrusCol: '#ffd6cc', rays: 0, sun: 0,
    a: [[1.9, .2, .4], [2.2, .26, .2]], aAlpha: 0,
    b: [[1.5, .1, .31], [1.9, .3, .2]], bAlpha: 0, ...blueBank,
  },
  { // IV · the hill, clear morning with a blue bank behind it
    top: '#8ea6e8', mid: '#cfcdeb', low: '#ffe0cb',
    glow: '#ffe6d2', glowAt: [.36, .5], stars: 0,
    orb: [[.47, .88, .018], [.78, .93, .014]], orbCol: '#fdfaf2', orbAmount: .6, halo: .08, haloCol: '#fff4e4',
    milky: 0, cirrus: .62, cirrusCol: '#fff1e6', rays: 0, sun: 0,
    a: [[1.9, .2, .4], [2.2, .26, .2]], aAlpha: 0,
    b: [[.8, .13, .31], [.8, .3, .2]], bAlpha: 1, ...blueBank,
  },
  { // V · the field, the same morning further on
    top: '#84a4ec', mid: '#c3d0f1', low: '#ffe9d0',
    glow: '#fff0d8', glowAt: [.36, .45], stars: 0,
    orb: [[.44, .88, .018], [.74, .93, .014]], orbCol: '#fdfaf2', orbAmount: .45, halo: .08, haloCol: '#fff4e4',
    milky: 0, cirrus: .72, cirrusCol: '#fff6ec', rays: 0, sun: 0,
    a: [[1.9, .2, .4], [2.2, .26, .2]], aAlpha: 0,
    b: [[.9, .24, .27], [.92, .4, .17]], bAlpha: 1, bLit: '#8e9ced', bShade: '#414dbb', bDeep: '#252d86', bTop: '#bcc4f5',
  },
  { // VI · the islands, high above a sea of cloud, the sun getting up
    top: '#93a6ea', mid: '#e3cbe0', low: '#ffd3b8',
    glow: '#ffd0ae', glowAt: [.4, .55], stars: 0,
    orb: [[.74, .8, .03], [.72, .88, .02]], orbCol: '#fffaf0', orbAmount: .95, halo: .26, haloCol: '#ffdfb8',
    milky: 0, cirrus: .6, cirrusCol: '#ffe6dc', rays: .13, sun: 1,
    a: [[1.9, .2, .4], [2.2, .26, .2]], aAlpha: 0,
    b: [[1.12, .3, .22], [1.1, .46, .14]], bAlpha: .7, bLit: '#c0b6f0', bShade: '#6d6cc9', bDeep: '#3f3f9c', bTop: '#e6d8f6',
  },
  { // VII · the shore, dawn
    top: '#a99bd6', mid: '#f0a9a4', low: '#ffc08a',
    glow: '#ffcf96', glowAt: [.44, .6], stars: 0,
    orb: [[.7, .64, .055], [.66, .64, .05]], orbCol: '#fffbef', orbAmount: 1, halo: .34, haloCol: '#ffbe78',
    milky: 0, cirrus: .66, cirrusCol: '#ffd9c0', rays: .3, sun: 1,
    a: [[1.9, .2, .4], [2.2, .26, .2]], aAlpha: 0,
    b: [[1.02, .46, .2], [1.0, .58, .12]], bAlpha: 1, bLit: '#f59a92', bShade: '#8f7fcb', bDeep: '#5a4fa6', bTop: '#fad2c0',
  },
]

const rgb = (color: string) => hex(color).map(v => v / 255) as [number, number, number]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerp3 = <T extends number[]>(a: T, b: T, t: number) => a.map((v, i) => lerp(v, b[i], t)) as T

export type SkyState = {
  top: number[]; mid: number[]; low: number[]; glow: number[]; glowAt: number[]
  stars: number; orb: number[]; orbCol: number[]; halo: number; haloCol: number[]
  milky: number; cirrus: number; cirrusCol: number[]; rays: number; sun: number
  a: number[]; b: number[]; bLit: number[]; bShade: number[]; bDeep: number[]; bTop: number[]
}

/** The sky at a fractional chapter, for a viewport of the given aspect ratio. */
export function skyAt(chapter: number, aspect: number): SkyState {
  const c = Math.min(keys.length - 1, Math.max(0, chapter))
  const i = Math.min(keys.length - 2, Math.floor(c))
  const raw = c - i
  const t = raw * raw * (3 - 2 * raw)
  const from = keys[i], to = keys[i + 1]
  const portrait = Math.min(1, Math.max(0, (1.25 - aspect) / .45))
  const place = (k: Key, name: 'orb' | 'a' | 'b') => lerp3(k[name][0], k[name][1], portrait)
  const color = (name: 'top' | 'mid' | 'low' | 'glow' | 'orbCol' | 'haloCol' | 'cirrusCol' | 'bLit' | 'bShade' | 'bDeep' | 'bTop') => lerp3(rgb(from[name]), rgb(to[name]), t)
  return {
    top: color('top'), mid: color('mid'), low: color('low'), glow: color('glow'),
    glowAt: lerp3(from.glowAt, to.glowAt, t),
    stars: lerp(from.stars, to.stars, t),
    orb: [...lerp3(place(from, 'orb'), place(to, 'orb'), t), lerp(from.orbAmount, to.orbAmount, t)],
    orbCol: color('orbCol'), halo: lerp(from.halo, to.halo, t), haloCol: color('haloCol'),
    milky: lerp(from.milky, to.milky, t), cirrus: lerp(from.cirrus, to.cirrus, t), cirrusCol: color('cirrusCol'), rays: lerp(from.rays, to.rays, t), sun: lerp(from.sun, to.sun, t),
    a: [...lerp3(place(from, 'a'), place(to, 'a'), t), lerp(from.aAlpha, to.aAlpha, t)],
    b: [...lerp3(place(from, 'b'), place(to, 'b'), t), lerp(from.bAlpha, to.bAlpha, t)],
    bLit: color('bLit'), bShade: color('bShade'), bDeep: color('bDeep'), bTop: color('bTop'),
  }
}

/** A plain gradient of the same sky, shown before the shader starts and wherever WebGL is unavailable. */
export function skyGradient(chapter: number) {
  const k = keys[Math.min(keys.length - 1, Math.max(0, Math.round(chapter)))]
  return `linear-gradient(to top, ${k.low} 8%, ${k.mid} 50%, ${k.top} 100%)`
}
