import type { V3 } from './mesher'

// The one path the ball takes, from the top of the page to the bottom. It is built in pieces: rolling
// along something, or flying. Every sample carries `u`, how far along the ball is measured in time
// rather than distance, so a bounce hangs at its top the way a real one does.

export type Sample = { x: number; y: number; z: number; u: number }
export type Trigger = { u: number; fire: (forward: boolean, speed: number) => void }

const STEP = 6

/** A polyline with its corners rounded off, sampled evenly. */
export function rounded(points: V3[], radius: number): V3[] {
  const out: V3[] = []
  const line = (a: V3, b: V3) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(length / STEP))
    for (let i = out.length ? 1 : 0; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, a[2] + (b[2] - a[2]) * i / n])
  }
  let from = points[0]
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i - 1], c = points[i], q = points[i + 1]
    const la = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]), lb = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2])
    const r = Math.min(radius, la * .5, lb * .5)
    const a: V3 = [c[0] + (p[0] - c[0]) * r / la, c[1] + (p[1] - c[1]) * r / la, c[2] + (p[2] - c[2]) * r / la]
    const b: V3 = [c[0] + (q[0] - c[0]) * r / lb, c[1] + (q[1] - c[1]) * r / lb, c[2] + (q[2] - c[2]) * r / lb]
    line(from, a)
    const n = Math.max(3, Math.round(r * 1.6 / STEP))
    for (let k = 1; k <= n; k++) {
      const t = k / n, s = 1 - t
      out.push([0, 1, 2].map(j => s * s * a[j] + 2 * s * t * c[j] + t * t * b[j]) as V3)
    }
    from = b
  }
  line(from, points[points.length - 1])
  return out
}

export class Track {
  samples: Sample[] = []
  triggers: Trigger[] = []

  get end() { return this.samples[this.samples.length - 1] }
  get u() { return this.end?.u ?? 0 }

  start(x: number, y: number, z: number) {
    this.samples.push({ x, y, z, u: this.u })
    return this
  }

  /** Along a line of points. `pace` above 1 takes longer. */
  along(points: V3[], pace = 1) {
    if (!points.flat().every(Number.isFinite)) throw new Error('The ball cannot roll along a line with a hole in it')
    for (const [x, y, z] of points) {
      const last = this.end
      const d = last ? Math.hypot(x - last.x, y - last.y, z - last.z) : 0
      if (last && d < .01) continue
      this.samples.push({ x, y, z, u: (last?.u ?? 0) + d * pace })
    }
    return this
  }

  /** Through the air: up `lift` above the higher end, and down again. */
  hop(x: number, y: number, z: number, lift = 0, pace = 1) {
    if (![x, y, z].every(Number.isFinite)) throw new Error(`The ball cannot hop to ${x}, ${y}, ${z}`)
    const a = this.end, top = Math.max(a.y, y) + lift
    // Free fall both sides of the top: the time each side takes is the square root of its height.
    const rise = Math.sqrt(Math.max(0, top - a.y)), fall = Math.sqrt(Math.max(0, top - y)), total = rise + fall || 1
    const length = Math.hypot(x - a.x, z - a.z) * .6 + (top - a.y) + (top - y)
    const n = Math.max(6, Math.round(length / STEP)), from = { ...a }
    for (let i = 1; i <= n; i++) {
      const t = i / n * total - rise
      this.samples.push({ x: from.x + (x - from.x) * i / n, y: top - t * t, z: from.z + (z - from.z) * i / n, u: from.u + length * pace * i / n })
    }
    return this
  }

  /** Something to do when the ball passes here, either way. */
  on(fire: Trigger['fire'], back = 0) {
    this.triggers.push({ u: Math.max(0, this.u - back), fire })
    return this
  }

  at(u: number, out: Sample): Sample {
    const s = this.samples
    let low = 0, high = s.length - 1
    while (high - low > 1) {
      const mid = low + high >> 1
      if (s[mid].u <= u) low = mid
      else high = mid
    }
    const a = s[low], b = s[high], t = b.u > a.u ? Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u))) : 0
    out.x = a.x + (b.x - a.x) * t
    out.y = a.y + (b.y - a.y) * t
    out.z = a.z + (b.z - a.z) * t
    out.u = u
    return out
  }
}

/**
 * Which scroll position each point of the track belongs to. Ideally the ball sits at `focus`, but a long
 * flat run would then flash past in a few pixels of scrolling, so the ball never covers more than `limit`
 * of track per pixel scrolled: it starts such a run low in the window and ends it high.
 */
export function pace(track: Track, home: number, focus: number, max: number, limit: number) {
  const s = track.samples, n = s.length, first = s.findIndex(p => p.u >= home)
  const forward = new Float64Array(n), back = new Float64Array(n), out = new Float64Array(n)
  // The least scroll it takes to get to each point. The last windowful may go faster: the page ends there and the ball still has to finish.
  const least = new Float64Array(n), hurry = focus * 9
  for (let i = first + 1; i < n; i++) least[i] = least[i - 1] + (s[i].u - s[i - 1].u) / (limit * (1 + 1.5 * Math.min(1, Math.max(0, 1.4 - (track.u - s[i].u) / hurry))))
  for (let i = first; i < n; i++) {
    const want = -s[i].y - focus
    forward[i] = i === first ? Math.max(0, want) : Math.max(want, forward[i - 1] + least[i] - least[i - 1])
  }
  for (let i = n - 1; i >= first; i--) {
    const want = -s[i].y - focus
    back[i] = i === n - 1 ? Math.min(max, want) : Math.min(want, back[i + 1] - least[i + 1] + least[i])
  }
  for (let i = first; i < n; i++) out[i] = Math.min(Math.max((forward[i] + back[i]) / 2, least[i]), max - least[n - 1] + least[i])
  return {
    /** How far along the ball should be with the page scrolled to y. */
    at(y: number) {
      if (y <= 0) return home
      if (y >= max) return track.u
      let low = first, high = n - 1
      while (high - low > 1) {
        const mid = low + high >> 1
        if (out[mid] <= y) low = mid
        else high = mid
      }
      const span = out[high] - out[low]
      return s[low].u + (s[high].u - s[low].u) * (span > 0 ? Math.min(1, Math.max(0, (y - out[low]) / span)) : 0)
    },
    /** How far from `focus` the ball strays, at worst. For the bench. */
    stray: () => s.reduce((worst, p, i) => i < first ? worst : Math.max(worst, Math.abs(-p.y - focus - out[i])), 0),
  }
}
