import * as THREE from 'three'
import type { Bench } from './engine'
import { tint, type Paint } from './kit'

// Loose balls, for the places where you can make a mess. Flat physics: they fall, bounce off pegs,
// slopes and each other, and pile up. Page pixels, y down.

export type Peg = { x: number; y: number; r: number; hit?: (speed: number) => void }
export type Slope = { x1: number; y1: number; x2: number; y2: number }
type Marble = { x: number; y: number; vx: number; vy: number; still: number; live: boolean }

export class Marbles {
  readonly mesh: THREE.InstancedMesh
  pegs: Peg[] = []
  slopes: Slope[] = []
  left = -Infinity
  right = Infinity
  floor = Infinity
  /** Past this height they are gone. */
  drain = Infinity
  /** Pushed away from here, when it is set. */
  finger: { x: number; y: number; r: number } | null = null
  onKnock: ((speed: number) => void) | null = null
  private balls: Marble[] = []
  private next = 0
  private calm = 0
  private matrix = new THREE.Matrix4()
  private cells = new Map<number, number[]>()

  constructor(private bench: Bench, private count: number, readonly radius: number, private z: number, private bounce = .5) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(radius, 20, 14), new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: .7, clearcoatRoughness: .12 }), count)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    const paints: Paint[] = ['yellow', 'pink', 'cobalt', 'bone', 'mint', 'sky', 'tomato']
    for (let i = 0; i < count; i++) {
      this.balls.push({ x: 0, y: 0, vx: 0, vy: 0, still: 0, live: false })
      this.mesh.setColorAt(i, tint(paints[(i * 5) % paints.length]))
      this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0))
    }
    this.mesh.visible = false
    bench.parent.add(this.mesh)
  }

  paint(paints: Paint[]) { for (let i = 0; i < this.count; i++) this.mesh.setColorAt(i, tint(paints[(i * 5) % paints.length])); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true }
  add(x: number, y: number, vx = 0, vy = 0) {
    Object.assign(this.balls[this.next], { x, y, vx, vy, still: 0, live: true })
    this.next = (this.next + 1) % this.count
    this.calm = 0
    this.bench.wake()
  }
  clear() { for (const b of this.balls) b.live = false; this.show() }
  rouse() { this.calm = 0; for (const b of this.balls) b.still = 0; this.bench.wake() }
  get busy() { return this.balls.some(b => b.live && b.still < 30) }

  step(dt: number) {
    if (!this.busy && !this.finger) return false
    const steps = Math.max(2, Math.ceil(dt / .006)), h = dt / steps, g = this.bench.track.gravity * .62
    const before = this.balls.map(b => [b.x, b.y])
    for (let s = 0; s < steps; s++) this.tick(h, g)
    // A heap never quite stops trembling. Once nobody has gone anywhere for a while, it is a heap.
    const moved = this.balls.some((b, i) => b.live && Math.abs(b.x - before[i][0]) + Math.abs(b.y - before[i][1]) > .3)
    this.calm = moved ? 0 : this.calm + 1
    if (this.calm > 24 && !this.finger) for (const b of this.balls) { b.still = 30; b.vx = b.vy = 0 }
    this.show()
    return true
  }

  private tick(h: number, gravity: number) {
    const { radius: r, balls, bounce } = this, size = r * 2.1
    this.cells.clear()
    balls.forEach((b, i) => {
      if (!b.live) return
      if (b.still < 30) { b.vy += gravity * h; b.x += b.vx * h; b.y += b.vy * h }
      const key = Math.floor(b.x / size) * 73856 + Math.floor(b.y / size), cell = this.cells.get(key)
      if (cell) cell.push(i); else this.cells.set(key, [i])
    })
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]
      if (!b.live) continue
      const cx = Math.floor(b.x / size), cy = Math.floor(b.y / size)
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        for (const j of this.cells.get((cx + ox) * 73856 + cy + oy) ?? []) {
          if (j <= i) continue
          const o = balls[j], dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || .01
          if (d >= r * 2) continue
          const nx = dx / d, ny = dy / d, push = (r * 2 - d) * .5, v = (o.vx - b.vx) * nx + (o.vy - b.vy) * ny
          b.x -= nx * push; b.y -= ny * push; o.x += nx * push; o.y += ny * push
          if (v < 0) {
            const e = v < -60 ? 1 + bounce * .5 : 1, k = (v * e) / 2
            b.vx += nx * k; b.vy += ny * k; o.vx -= nx * k; o.vy -= ny * k
            if (v < -90) { b.still = 0; o.still = 0 }
          }
        }
      }
      const resting = b.still >= 30 && !this.finger
      if (!resting) {
        for (const p of this.pegs) this.bump(b, p.x, p.y, p.r + r, p.hit)
        if (this.finger) this.bump(b, this.finger.x, this.finger.y, this.finger.r + r, undefined, true)
        for (const w of this.slopes) {
          const ex = w.x2 - w.x1, ey = w.y2 - w.y1, t = Math.min(1, Math.max(0, ((b.x - w.x1) * ex + (b.y - w.y1) * ey) / (ex * ex + ey * ey)))
          this.bump(b, w.x1 + ex * t, w.y1 + ey * t, r)
        }
      }
      // The neighbours can still push one that is resting, so the walls and the floor hold for everybody.
      if (b.x < this.left + r) { b.x = this.left + r; b.vx = Math.abs(b.vx) * bounce }
      if (b.x > this.right - r) { b.x = this.right - r; b.vx = -Math.abs(b.vx) * bounce }
      if (b.y > this.floor - r) {
        if (b.vy > 130) this.onKnock?.(b.vy)
        b.y = this.floor - r; b.vy = b.vy > 46 ? -b.vy * bounce * .8 : 0; b.vx *= 1 - 2.6 * h
      }
      if (b.y > this.drain) b.live = false
      if (resting) continue
      b.still = Math.hypot(b.vx, b.vy) < 26 ? b.still + 1 / 2 : 0
      if (b.still >= 30) b.vx = b.vy = 0
    }
  }

  private bump(b: Marble, x: number, y: number, reach: number, hit?: (speed: number) => void, wakes = false) {
    const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy)
    if (d >= reach || d < .001) return
    const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny
    b.x = x + nx * reach; b.y = y + ny * reach
    if (wakes) { b.still = 0; b.vx += nx * 60; b.vy += ny * 60 }
    if (v >= 0) return
    b.vx -= nx * v * (1 + this.bounce); b.vy -= ny * v * (1 + this.bounce)
    if (v < -70) hit?.(-v)
  }

  private show() {
    this.mesh.visible = this.balls.some(b => b.live)
    this.balls.forEach((b, i) => { this.mesh.setMatrixAt(i, b.live ? this.matrix.makeTranslation(b.x, -b.y, this.z) : this.matrix.makeScale(0, 0, 0)) })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
