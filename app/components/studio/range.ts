import { roles, type Role } from '../../content'

// The story as a mountain range. One ridge for every role with dates: as wide as the months it lasted, standing
// where those months fall between the first one and today, and further away the longer ago it began.

const monthIndex = (ym: string) => { const [year, month] = ym.split('-').map(Number); return year * 12 + month - 1 }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** In the order they are told: oldest first, and the one without dates at the end. */
export const story: Role[] = [...roles].sort((a, b) =>
  (a.start ? monthIndex(a.start) : 1e9) - (b.start ? monthIndex(b.start) : 1e9) || (b.end === 'present' ? 0 : monthIndex(b.end ?? '0-1')) - (a.end === 'present' ? 0 : monthIndex(a.end ?? '0-1')))
export const ridges = story.filter(role => role.start)

export const COLUMNS = 512
/** How much of the window the months take up. The rest is margin. */
const LEFT = .03, RIGHT = .955

export type Ridge = { from: number; to: number; peak: number; height: number }
export type Range = { table: Float32Array; ridges: Ridge[]; ticks: { x: number; label: string }[] }

function rng(seed: number) {
  let s = seed | 0
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}

/** Ridged noise along a line: sharp tops, round valleys. */
function ragged(seed: number) {
  const rand = rng(seed), lattice = Array.from({ length: 512 }, () => rand() * 2 - 1)
  const at = (x: number) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lattice[i & 511] * (1 - u) + lattice[i + 1 & 511] * u }
  return (x: number) => { let v = 0, a = .5; for (let o = 0; o < 6; o++) { v += a * (1 - Math.abs(at(x * 2 ** o + o * 17))); a *= .52 } return v }
}

export function range(today = new Date()): Range {
  const now = today.getFullYear() * 12 + today.getMonth()
  const first = Math.min(...ridges.map(role => monthIndex(role.start!)))
  const months = now - first + 1
  const place = (month: number) => LEFT + (month - first) / months * (RIGHT - LEFT)
  const table = new Float32Array(COLUMNS * ridges.length * 4)

  const shapes = ridges.map((role, row) => {
    const from = monthIndex(role.start!), end = role.end === 'present' ? Infinity : monthIndex(role.end!)
    const to = Math.min(end, now), going = end > now
    const x0 = place(from), x1 = place(to + 1), noise = ragged(row * 41 + 7), slope = .075 + .02 * (row % 3)
    // A long role is a massif, a month is a single spire.
    const height = .115 + .05 * Math.min(1, (to - from + 1) / 8) + .018 * (row % 2)
    let peak = 0, best = -1
    for (let column = 0; column < COLUMNS; column++) {
      const x = column / (COLUMNS - 1)
      const outside = x < x0 ? (x0 - x) / slope : x > x1 && !going ? (x - x1) / slope : 0
      const inside = Math.min(1, Math.min((x - x0) / slope + .55, going ? 9 : (x1 - x) / slope + .55))
      const body = outside > 0 ? .55 * Math.exp(-outside * 1.5) : Math.max(.55, inside)
      const rough = noise(x * 9 + row * 3.1) - .55
      const h = height * body * (1 + rough * .85) + rough * .035
      table.set([h, body, 0, 0], (row * COLUMNS + column) * 4)
      if (x >= x0 && x <= Math.min(x1, RIGHT - .04) && h > best) { best = h; peak = x }
    }
    return { from: x0, to: going ? 1 : x1, peak, height: best }
  })

  const ticks = Array.from({ length: months }, (_, i) => first + i).flatMap((month, i) =>
    i === 0 || month % 12 === 0 || month % 12 === 8 ? [{ x: place(month), label: `${MONTHS[month % 12]}${i === 0 || month % 12 === 0 ? ` ${Math.floor(month / 12)}` : ''}` }] : [])
  return { table, ridges: shapes, ticks }
}

/** Where a ridge stands when ridge number `at` is the one being painted. Older ones have moved off into the distance. */
export function stand(row: number, at: number) {
  const behind = Math.max(0, at - row)
  const far = 1 - Math.exp(-behind * .30)
  return { base: .135 + .53 * far - .10 * Math.max(0, 1 - (at - row + 1)), far, scale: 1 - .34 * far }
}
