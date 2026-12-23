import { Vector3 } from 'three'

// The ball's whole journey, top of the page to the bottom, as a function of one number: time.
// Every mechanism on the page is driven from that number too, so the machine runs backwards as
// happily as forwards. Positions are page pixels: x right, y down, z out of the wall.

export type P = [x: number, y: number, z?: number]
type Segment = { from: number; length: number; air: boolean; hidden: boolean; at: (u: number, out: Vector3) => void }
type Moment = { at: number; run: (direction: 1 | -1) => void }

/** A line through the points with its corners rounded off, as evenly spaced samples. */
export function smoothLine(points: Vector3[], round: number, step = 7) {
  const rough: Vector3[] = [points[0].clone()]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], b = points[i], c = points[i + 1]
    const inwards = b.clone().sub(a), outwards = c.clone().sub(b)
    const r = Math.min(round, inwards.length() / 2, outwards.length() / 2)
    const p = b.clone().addScaledVector(inwards.normalize(), -r), q = b.clone().addScaledVector(outwards.normalize(), r)
    const steps = Math.max(4, Math.ceil(r / 5))
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      rough.push(p.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(q, t * t))
    }
  }
  rough.push(points[points.length - 1].clone())
  // Resample by length, so that equal steps along it are equal distances.
  const line: Vector3[] = [rough[0]]
  let carried = 0
  for (let i = 1; i < rough.length; i++) {
    const a = rough[i - 1], b = rough[i], d = a.distanceTo(b)
    let s = step - carried
    while (s < d) { line.push(a.clone().lerp(b, s / d)); s += step }
    carried = d - (s - step)
  }
  if (line[line.length - 1].distanceTo(rough[rough.length - 1]) > .5) line.push(rough[rough.length - 1])
  return line
}

export class Track {
  length = 0
  readonly here = new Vector3()
  private segments: Segment[] = []
  private moments: Moment[] = []
  private times: Float32Array = new Float32Array(0)
  private views: Float32Array = new Float32Array(0)
  private cursor = 0

  /** `gravity` is in pixels per second squared, and sets the pace of everything that is in the air. */
  constructor(start: P, readonly gravity: number) { this.here.set(start[0], start[1], start[2] ?? 0) }

  private push(length: number, at: Segment['at'], air = false, hidden = false) {
    this.segments.push({ from: this.length, length: Math.max(1e-3, length), air, hidden, at })
    this.length += Math.max(1e-3, length)
    at(1, this.here)
  }

  /** Roll along a line from wherever it is. Returns the line, for laying rails under. */
  roll(points: P[], { from = 520, to = from, round = 60, hidden = false }: { from?: number; to?: number; round?: number; hidden?: boolean } = {}) {
    const z = this.here.z
    const line = smoothLine([this.here.clone(), ...points.map(p => new Vector3(p[0], p[1], p[2] ?? z))], round)
    const lengths = [0]
    for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + line[i].distanceTo(line[i - 1]))
    const total = lengths[lengths.length - 1]
    const time = (2 * total) / (from + to)
    this.push(time, (u, out) => {
      const s = Math.min(total, (from * u + ((to - from) * u * u) / 2) * time)
      let lo = 0, hi = lengths.length - 1
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (lengths[mid] <= s) lo = mid; else hi = mid }
      out.copy(line[lo]).lerp(line[hi], (s - lengths[lo]) / Math.max(1e-6, lengths[hi] - lengths[lo]))
    }, false, hidden)
    return line
  }

  /** Through the air, `rise` pixels above the higher of the two ends. A rise of zero is a fall off an edge. */
  hop(to: P, rise = 0, hidden = false) {
    const a = this.here.clone(), b = new Vector3(to[0], to[1], to[2] ?? a.z)
    const top = Math.min(a.y, b.y) - rise
    const up = Math.sqrt((2 * Math.max(0, a.y - top)) / this.gravity), down = Math.sqrt((2 * Math.max(0, b.y - top)) / this.gravity)
    const time = Math.max(.05, up + down)
    this.push(time, (u, out) => {
      const t = u * time - up
      out.set(a.x + (b.x - a.x) * u, top + .5 * this.gravity * t * t, a.z + (b.z - a.z) * u)
    }, true, hidden)
  }

  /** Any other motion: a loop, a spiral. */
  along(time: number, at: Segment['at'], { air = false, hidden = false } = {}) { this.push(time, at, air, hidden) }

  wait(time: number) { const p = this.here.clone(); this.push(time, (_, out) => { out.copy(p) }) }

  /** Something happens here, whichever way the ball is going. */
  mark(run: Moment['run'] = () => {}) { this.moments.push({ at: this.length, run }); return this.length }

  private find(time: number) {
    const s = this.segments
    let i = Math.min(this.cursor, s.length - 1)
    while (i > 0 && time < s[i].from) i--
    while (i < s.length - 1 && time >= s[i].from + s[i].length) i++
    this.cursor = i
    return s[i]
  }

  at(time: number, out: Vector3) {
    const t = Math.min(this.length, Math.max(0, time)), segment = this.find(t)
    segment.at(Math.min(1, (t - segment.from) / segment.length), out)
    return segment
  }

  /** The nearest moment at or after this one when the ball is not in the air. */
  landing(time: number) {
    const t = Math.min(this.length, Math.max(0, time)), segment = this.find(t)
    return segment.air ? segment.from + segment.length : t
  }

  crossed(from: number, to: number) {
    const lo = Math.min(from, to), hi = Math.max(from, to), direction = to > from ? 1 : -1
    for (const moment of this.moments) if (moment.at > lo && moment.at <= hi) moment.run(direction)
  }

  /**
   * Works out where the middle of the window should be for every moment, so that scrolling keeps the
   * ball in view: its height, smoothed until it only ever goes down, and never far from the ball.
   */
  survey(reach: number, calm = 1.1) {
    const n = Math.max(200, Math.ceil(this.length * 24)), dt = this.length / n
    const ys = new Float32Array(n + 1), p = new Vector3()
    for (let i = 0; i <= n; i++) { this.at(i * dt, p); ys[i] = p.y }
    let view = Float32Array.from(ys)
    const blur = (input: Float32Array, seconds: number) => {
      const w = Math.max(1, Math.round(seconds / dt)), output = new Float32Array(n + 1)
      for (let i = 0; i <= n; i++) {
        let sum = 0, weight = 0
        for (let k = -w * 2; k <= w * 2; k += Math.max(1, w >> 3)) {
          const j = Math.min(n, Math.max(0, i + k)), g = Math.exp(-((k / w) ** 2) * 1.6)
          sum += input[j] * g; weight += g
        }
        output[i] = sum / weight
      }
      return output
    }
    view = blur(view, calm)
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i <= n; i++) view[i] = Math.min(ys[i] + reach, Math.max(ys[i] - reach, view[i]))
      view = blur(view, calm * .4)
    }
    for (let i = 1; i <= n; i++) view[i] = Math.max(view[i], view[i - 1] + .02)
    this.views = view
    this.times = Float32Array.from({ length: n + 1 }, (_, i) => i * dt)
    return { first: view[0], last: view[n] }
  }

  /** The moment at which the window's middle should be at this height. */
  when(view: number) {
    const v = this.views, last = v.length - 1
    if (view <= v[0]) return 0
    if (view >= v[last]) return this.length
    let lo = 0, hi = last
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (v[mid] <= view) lo = mid; else hi = mid }
    return this.times[lo] + ((view - v[lo]) / (v[hi] - v[lo])) * (this.times[hi] - this.times[lo])
  }

  /** And the other way round: where to scroll to see this moment. */
  viewAt(time: number) {
    const i = Math.min(this.views.length - 1, Math.max(0, Math.round((time / this.length) * (this.views.length - 1))))
    return this.views[i]
  }
}
