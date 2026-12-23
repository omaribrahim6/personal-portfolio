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

/** The water's edge: when it gets to a point, from 0 to 1. The same sum is in scenes/creek.ts, less its noise. */
export const arrival = (x: number, y: number) => x * .62 + y * .30

export const picked = { index: stones.findIndex(stone => stone.name === 'Next.js'), over: -1, glow: new Float32Array(stones.length) }
