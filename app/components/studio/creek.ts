import { skillGroups } from '../../content'

// The toolkit as stones in a creek. A river stone is dull until it is wet, and then you can see what it is made of.

export const stones = skillGroups.flatMap(group => group.skills.map(skill => ({ ...skill, group: group.title })))

/** What each kind of stone is made of, as absorbance, by group. The ones with nothing to show for them yet are plain grey. */
const MINERALS: Record<string, [number, number, number]> = {
  'Languages': [1.24, .96, .72],                 // slate
  'AI & Machine Learning': [1.20, .86, .98],     // serpentine
  'Frameworks & Libraries': [.80, 1.12, .98],     // porphyry
  'Infrastructure & DevOps': [.80, 1.00, 1.28],   // ironstone
  'Security': [1.04, 1.12, .84],                 // violet schist
}
export const mineral = (i: number) => stones[i].receipts?.length ? MINERALS[stones[i].group] ?? MINERALS.Languages : [.96, .90, .82] as [number, number, number]

/** The part of the water's edge that wanders: one row of the noise the shader reads, copied out of it. */
export const shoreline = { row: new Uint8Array(0) }
/** How far a point is behind the water's edge. The same sum as `edgeOf` in scenes/creek.ts, less its ripples. */
export function behind(x: number, y: number, amount: number) {
  const { row } = shoreline
  const wander = row.length ? row[Math.floor((1 - y) * .42 * (row.length / 4)) * 4] / 255 - .5 : 0
  return (amount * 1.16 - (x * .62 + y * .30) + wander * .34) * .9
}

export const picked = { index: stones.findIndex(stone => stone.name === 'Next.js'), over: -1, glow: new Float32Array(stones.length) }
