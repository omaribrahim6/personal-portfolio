/** Something that swings back to where it belongs. */
export class Spring {
  value: number
  velocity = 0
  target: number
  constructor(value = 0, public stiffness = 120, public damping = 12) {
    this.value = this.target = value
  }
  /** Moves it on by dt seconds. Returns whether it is still moving. */
  step(dt: number) {
    const steps = Math.max(1, Math.ceil(dt / .008)), h = dt / steps
    for (let i = 0; i < steps; i++) {
      this.velocity += ((this.target - this.value) * this.stiffness - this.velocity * this.damping) * h
      this.value += this.velocity * h
    }
    if (Math.abs(this.velocity) < .002 && Math.abs(this.target - this.value) < .0008) {
      this.value = this.target
      this.velocity = 0
      return false
    }
    return true
  }
  snap(value = this.target) {
    this.value = this.target = value
    this.velocity = 0
  }
}

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
/** The same numbers every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = s + 0x6d2b79f5 >>> 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
