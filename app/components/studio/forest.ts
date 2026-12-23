import { awards, type Mode } from '../../content'
import type { Timeline } from './timeline'

// The wins as a walk through the woods, one tree each, in the order of the list: newest first. So it goes back
// through the year, and every tree stands in the season its win came in.

const SEASONS: Record<string, { ground: number[]; snow: number; leaf: number[]; full: number; sky: number[]; mist: number; falling: number }> = {
  // absorbance: red, green, blue
  Feb: { ground: [.20, .12, .05], snow: 1, leaf: [.40, .50, .50], full: .02, sky: [.52, .40, .20], mist: .55, falling: 0 },
  Mar: { ground: [.24, .22, .16], snow: .62, leaf: [.36, .50, .62], full: .10, sky: [.46, .30, .16], mist: .45, falling: 0 },
  Apr: { ground: [.42, .26, .55], snow: .10, leaf: [.42, .20, .86], full: .52, sky: [.42, .17, .10], mist: .30, falling: 0 },
  Jul: { ground: [.72, .36, .92], snow: 0, leaf: [.88, .42, 1.12], full: 1, sky: [.60, .24, .10], mist: .12, falling: 0 },
  Sep: { ground: [.50, .40, .92], snow: 0, leaf: [.42, .42, 1.16], full: .94, sky: [.40, .24, .16], mist: .22, falling: .25 },
  Oct: { ground: [.30, .48, .92], snow: 0, leaf: [.12, .56, 1.24], full: .80, sky: [.22, .24, .24], mist: .34, falling: 1 },
  Nov: { ground: [.36, .44, .56], snow: .06, leaf: [.30, .70, 1.10], full: .26, sky: [.34, .32, .24], mist: .60, falling: .6 },
}
const season = (date: string) => SEASONS[date.slice(0, 3)] ?? SEASONS.Jul

export type Tree = { mode: Mode; sprite: number; tall: number; season: (typeof SEASONS)[string] }
export const trees: Tree[] = awards.map((award, i) => ({
  mode: award.mode,
  sprite: award.mode === 'named' ? 6 : award.mode === 'broke' ? 4 + i % 2 : [0, 2, 1, 3][i % 4],
  tall: award.mode === 'named' ? .80 : award.mode === 'broke' ? .80 : [.78, .86, .74, .82][i % 4],
  season: season(award.date),
}))

/** Everything here is in window heights, from the left edge of the first screen. */
export function trail(t: { w: number; h: number }) {
  const wide = t.w / t.h, phone = t.w < 760
  const gap = phone ? wide * 1.12 : .84, first = phone ? wide * 1.5 : Math.max(.98, wide * .64)
  const end = first + gap * (trees.length - 1) + (phone ? wide * .5 : .62) - wide
  return { gap, first, end, phone, foot: phone ? .47 : .150 }
}

/** How far along the path we are. Shared by the trees and the words hung beside them. */
export function walked(t: Timeline) {
  const local = t.at('forest')
  // It eases off at both ends, so the first and last are easy to stop at.
  const p = local ? local.p : 0
  return trail(t).end * Math.min(1, Math.max(0, (p - .03) / .92))
}

/** Which modes are being looked for. Trees that do not match let go of most of their colour. */
export const looking: { mode: Mode | 'all'; weight: Float32Array } = { mode: 'all', weight: new Float32Array(trees.length).fill(1) }
