import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { BRASS, CREAM, INK, STEEL, type Stage } from '../core/engine'
import { outline, place, roundRect, type Mesher, type Paint, type V3 } from '../core/mesher'
import { mix, seeded } from '../core/spring'
import { heart, palette } from './emblems'
import { beam, brink, catcher, confetti, playTitle } from './parts'

// Seven shelves, and him on every one of them. The ball rolls along the front of each, and each does something about it.

const { TOMATO, COBALT, MARIGOLD, LEAF, LILAC, PINK, PLUM } = palette
const SNOW: Paint = { color: '#dfe8f4', gloss: .35 }, ROCK: Paint = { color: '#5b4a56', gloss: .15 }, TURF: Paint = { color: '#2f8f4e', gloss: .12 }, TURF2: Paint = { color: '#3aa35b', gloss: .12 }

const loader = new GLTFLoader()
const loaded = new Map<string, Promise<THREE.Group>>()
const load = (name: string) => {
  if (!loaded.has(name)) loaded.set(name, loader.loadAsync(`/models/interests/${name}.glb`).then(gltf => gltf.scene))
  return loaded.get(name)!
}

/** Which way he turns to be seen best. */
const TURN: Record<string, number> = { hike: .1, ski: .25, paddle: .3, podium: 0, creator: .1, security: .1, soccer: .35 }

type Scene = {
  m: Stage
  x0: number; x1: number; w: number; top: number
  /** The top of the shelf, how deep it is, and how far out the ball rolls along it. */
  ground: number; deep: number; lane: number
  /** Which way the ball goes, and a place along the shelf, 0 where it lands to 1 where it leaves. */
  way: 1 | -1; at: (t: number) => number
  unit: number
  him: Him
}

class Him {
  group = new THREE.Group()
  private jump; private turn; private squash
  constructor(m: Stage, name: string, private x: number, private y: number, z: number, unit: number) {
    const turn = TURN[name], home = x > 0 ? -turn : turn
    this.group.position.set(x, y, z)
    this.group.scale.setScalar(unit)
    this.group.rotation.y = home
    m.show(this.group, y + unit * 1.3, y - 60)
    this.jump = m.spring(0, 120, 8, value => { this.group.position.y = this.y + Math.max(0, value) })
    this.squash = m.spring(0, 200, 8, value => { this.group.scale.set(unit * (1 - value * .4), unit * (1 + value), unit * (1 - value * .4)) })
    this.turn = m.spring(0, 30, 7, value => { this.group.rotation.y = home + value })
    void load(name).then(scene => {
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return
        const map = (object.material as THREE.MeshStandardMaterial).map!, mesh = new THREE.Mesh(object.geometry, m.figure(map))
        m.warm(mesh, map)
        mesh.frustumCulled = false
        mesh.userData.shared = true
        object.updateWorldMatrix(true, false)
        mesh.applyMatrix4(object.matrixWorld)
        this.group.add(mesh)
      })
      m.wake()
    }).catch(() => {})
  }
  /** Up, once round, and down. */
  hop(forward: boolean, height = 240) {
    this.jump.velocity += height * 3.4
    this.turn.target += Math.PI * 2 * (forward ? 1 : -1)
    this.squash.velocity += .9
  }
  nod() { this.squash.velocity += 1.1 }
  set lift(y: number) { this.y = y; this.group.position.y = y }
  lean(angle: number) { this.group.rotation.z = angle }
  get where() { return this.x }
}

/** The plain shelf most scenes stand on. */
function shelf({ m, x0, x1, ground, deep }: Scene, paint: Paint, thick = 26) {
  const s = m.solid(ground), w = x1 - x0
  s.box(w, thick, deep, paint, place((x0 + x1) / 2, ground - thick / 2, deep / 2), 6)
  for (const x of [x0 + w * .14, x1 - w * .14]) s.slab(outline([[0, 0], [deep * .7, 0], [0, -deep * .62]]), 16, INK, place(x - 8, ground - thick, 0, 0, -Math.PI / 2).multiply(place(0, 0, 0)), 2)
  return s
}

const tree = (s: Mesher, x: number, y: number, z: number, size: number, paint: Paint, snow = false) => {
  s.rod([x, y, z], [x, y + size * .3, z], size * .07, { color: '#6b4226', gloss: .2 }, 10)
  for (const [k, r, h] of [[.2, .34, .42], [.46, .27, .36], [.7, .19, .32]]) {
    s.lathe([[0, 0], [size * r, 0], [0, size * h]], paint, place(x, y + size * k, z, -Math.PI / 2), 9, .1)
    if (snow) s.lathe([[size * r * .5, size * h * .5], [0, size * h * 1.04]], SNOW, place(x, y + size * k + 1, z, -Math.PI / 2), 9, .1)
  }
}

/** Rolls the ball along the front of the shelf, tapping things as it goes. */
function stroll(scene: Scene, from: number, to: number, height = (_: number) => scene.ground) {
  const { m, at, lane } = scene, points: V3[] = []
  for (let i = 0; i <= 60; i++) { const t = mix(from, to, i / 60), x = at(t); points.push([x, height(x) + m.R, lane]) }
  m.track.along(points)
}

const scenes: Record<string, (scene: Scene) => void> = {
  // A mountain, and rocks to come down it by.
  hike(scene) {
    const { m, x0, w, ground, at, lane, him } = scene, s = shelf(scene, { color: '#3f7d43', gloss: .15 }), R = m.R, high = scene.top - ground
    s.disc(x0 + w * .74, ground + high * .74, 0, w * .13, 8, MARIGOLD, 64)
    const peak = (cx: number, h: number, half: number, z: number, paint: Paint, cap: number) => {
      const y = (t: number) => ground + h * (1 - t)
      s.slab(outline([[cx - half, ground], [cx, ground + h], [cx + half, ground]]), 16, paint, place(0, 0, z), 2)
      s.slab(outline([[cx, ground + h + 2], [cx + half * cap, y(cap)], [cx + half * cap * .55, y(cap * .78)], [cx + half * cap * .2, y(cap * 1.12)], [cx - half * cap * .25, y(cap * .8)], [cx - half * cap * .62, y(cap * 1.1)], [cx - half * cap, y(cap)]]), 20, SNOW, place(0, 0, z), 2)
    }
    peak(x0 + w * .62, high * .72, w * .36, 4, { color: '#4a6fb0', gloss: .2 }, .3)
    peak(x0 + w * .34, high * .92, w * .34, 18, { color: '#365a94', gloss: .2 }, .34)
    for (const [t, size] of [[.06, 92], [.17, 66], [.93, 104], [.84, 70]]) tree(s, x0 + w * t, ground, 46, size * w / 700, LEAF)
    // Down the rocks.
    const stones: [number, number][] = [[.07, .4], [.2, .26], [.33, .13]]
    for (const [t, k] of stones) {
      const x = at(t), y = ground + high * k
      for (let i = 0; i < 2; i++) s.add(new THREE.DodecahedronGeometry(R * (1.9 - i * .3), 0), ROCK, new THREE.Matrix4().compose(new THREE.Vector3(x + i * R * .9 - R * .4, y - R * (1.5 + i * .9), lane - R * .6), new THREE.Quaternion().setFromEuler(new THREE.Euler(t * 9, i * 2, t * 5)), new THREE.Vector3(1.25, .72, 1)))
      s.rod([x, y - R * 1.6, 0], [x, y - R * 1.6, lane], R * .4, ROCK, 8)
      m.track.hop(x, y + R * .4, lane, R * 1.4, 1.05)
      m.track.on((_, speed) => { if (speed) { m.play('thud', 0, .5); m.play('tick', Math.round(t * 20), .8) } })
    }
    m.track.hop(at(.46), ground + R, lane, R * 1.2, 1)
    stroll(scene, .46, .72)
    m.track.on(forward => him.hop(forward))
    stroll(scene, .72, 1)
  },

  // One slope, and four gates to get down it.
  ski(scene) {
    const { m, x0, x1, w, ground, deep, at, way, him } = scene, s = m.solid(ground), R = m.R, rise = w * .2
    const top = (x: number) => { const t = way > 0 ? (x - x0) / w : (x1 - x) / w; return ground + rise * (1 - t) + Math.sin(t * Math.PI * 2) * -rise * .1 }
    const edge: [number, number][] = []
    for (let i = 0; i <= 24; i++) { const x = x0 + w * i / 24; edge.push([x, top(x)]) }
    s.slab(outline([[x0, ground - 54], ...edge, [x1, ground - 54]]), deep, SNOW, undefined, 6)
    s.slab(outline([[x0 + 8, ground - 70], [x0 + 8, ground - 50], [x1 - 8, ground - 50], [x1 - 8, ground - 70]]), deep - 14, COBALT, undefined, 2)
    s.disc(at(.72), scene.top - w * .14, 0, w * .11, 8, TOMATO, 64)
    for (const [t, size] of [[.1, 120], [.2, 88], [.78, 96], [.9, 132]]) tree(s, at(t), top(at(t)) - 4, 34, size * w / 700, LEAF, true)
    him.lift = top(him.where)
    him.lean(-way * .16)
    const start = m.track.u, points: V3[] = []
    m.track.hop(at(.04), top(at(.04)) + R, scene.lane, 0, 1)
    for (let i = 0; i <= 80; i++) { const t = .04 + .96 * i / 80, x = at(t); points.push([x, top(x) + R, scene.lane + Math.sin(t * Math.PI * 4) * R * 1.1]) }
    m.track.along(points)
    ;[.2, .42, .62, .84].forEach((t, i) => {
      const x = at(t), z = scene.lane + (i % 2 ? 1 : -1) * R * 1.6, y = top(x), paint = i % 2 ? COBALT : TOMATO
      const gate = m.part(x, y, z, g => {
        g.rod([0, 0, 0], [0, R * 5, 0], R * .13, paint, 10)
        g.slab(outline([[0, R * 5], [-way * R * 2, R * 4.3], [0, R * 3.5]]), 4, paint, place(0, 0, -2), 1)
      }, 160)
      const bend = m.spring(0, 70, 4, value => { gate.rotation.z = value })
      const near = m.track.samples.filter(p => p.u > start).reduce((a, p) => Math.abs(p.x - x) < Math.abs(a.x - x) ? p : a)
      m.track.triggers.push({ u: near.u, fire: (forward, speed) => { bend.velocity += (forward ? -way : way) * 7; if (speed) m.play('click', i, .7); if (i === 1) him.hop(forward, 150) } })
    })
  },

  // Water. The ball goes in, and it floats.
  paddle(scene) {
    const { m, x0, x1, w, ground, deep, at, lane, him } = scene, R = m.R, depth = w * .19, s = m.solid(ground), cx = (x0 + x1) / 2
    s.disc(cx + scene.way * w * .22, ground + (scene.top - ground) * .52, 0, w * .2, 8, TOMATO, 72)
    for (let i = 0; i < 4; i++) s.box(w * (.36 - i * .07), 7, 12, MARIGOLD, place(cx + scene.way * w * .22, ground + 20 + i * 19, 6), 3)
    s.box(w, depth + 8, 12, COBALT, place(cx, ground - depth / 2, 6), 5)
    s.box(w + 14, 18, deep + 10, INK, place(cx, ground - depth - 6, deep / 2 + 4), 6)
    for (const x of [x0, x1]) s.box(10, depth + 34, deep, STEEL, place(x, ground - depth / 2 + 10, deep / 2), 4)
    const water = m.glass(cx, ground - depth / 2, deep / 2, g => {
      g.add(new THREE.BoxGeometry(w - 12, depth, deep - 6, 1, 1, 1), { color: '#1f86dc', gloss: .9 })
      g.box(w - 12, 5, deep - 6, { color: '#3aa2ee', gloss: .8 }, place(0, depth / 2 - 2, 0), 2)
      g.box(w - 12, 3, 4, { color: '#ffffff', gloss: 1 }, place(0, depth / 2, deep / 2 - 4), 1)
    }, 260)
    const swell = m.spring(0, 26, 1.8, value => { water.position.y = ground - depth / 2 + value * .3 })
    const drops = Array.from({ length: 9 }, (_, i) => {
      const drop = m.part(0, 0, 0, g => g.ball(0, 0, 0, R * (.2 + i % 3 * .09), { color: '#bfe8ff', gloss: 1 }, 14), 300)
      drop.userData.hidden = true
      return drop
    })
    let age = 9, splashX = 0
    m.tick(ground + 260, ground - 260, (dt, time) => {
      const bob = m.still ? 0 : Math.sin(time * 1.5) * 4 + swell.value * .6
      him.lift = ground + 2 + bob
      him.lean(m.still ? 0 : Math.sin(time * 1.1) * .025 + swell.value * .003)
      if (age < 1.1) {
        age += dt
        drops.forEach((drop, i) => {
          const a = (i / 8 - .5) * 2.2
          drop.position.set(splashX + Math.sin(a) * 210 * age, ground + (430 - Math.abs(a) * 120) * age - 760 * age * age, lane + Math.cos(i * 3) * 40 * age)
          drop.userData.hidden = age > 1.05
        })
      }
      return !m.still
    })
    const splash = (x: number) => (_: boolean, speed: number) => { swell.velocity += 34; if (!speed) return; age = 0; splashX = x; m.play('splash', 0, .8, x / m.W * 1.6) }
    const x = at(.14)
    m.track.hop(x, ground, lane, 0, 1).on(splash(x)).hop(x + scene.way * R, ground - R * 1.7, lane, 0, 1.6).hop(at(.24), ground + R * .1, lane, 0, 1.4)
    stroll(scene, .24, .9, px => ground - R * .95 + Math.sin(px * .021) * 5)
    m.track.on(() => { swell.velocity += 20 })
    m.track.hop(at(1.02), ground + R * 1.6, lane, R * 1.4, 1)
  },

  // First place. There is a button.
  podium(scene) {
    const { m, x0, w, ground, at, lane, him } = scene, s = shelf(scene, PLUM), R = m.R, cx = x0 + w / 2
    const arch = new THREE.Shape()
    arch.moveTo(cx - w * .36, ground); arch.lineTo(cx - w * .36, ground + w * .42); arch.absarc(cx, ground + w * .42, w * .36, Math.PI, 0, true); arch.lineTo(cx + w * .36, ground); arch.closePath()
    s.slab(arch, 12, TOMATO, undefined, 3, 32)
    for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8); s.ball(cx + Math.cos(a) * w * .32, ground + w * .42 + Math.sin(a) * w * .32, 16, R * .32, { color: '#ffe08a', gloss: .8, glow: .75 }, 16) }
    const cup = (x: number, size: number) => {
      s.box(size * .8, size * .3, size * .8, INK, place(x, ground + size * .15, 60), 4)
      s.lathe([[0, 0], [size * .3, 0], [size * .1, size * .22], [size * .1, size * .4], [size * .46, size * .74], [size * .5, size * 1.2], [size * .43, size * 1.2], [0, size * .7]], BRASS, place(x, ground + size * .3, 60, -Math.PI / 2), 40, .3)
      for (const d of [-1, 1]) s.add(new THREE.TorusGeometry(size * .22, size * .055, 10, 26), BRASS, place(x + d * size * .56, ground + size * 1.25, 60))
    }
    cup(at(.1), w * .085); cup(at(.9), w * .07)
    const button = m.part(at(.5), ground, lane, g => g.lathe([[0, 0], [R * 1.5, 0], [R * 1.45, R * .35], [R * .8, R * .6], [0, R * .66]], { color: '#ffcf3f', gloss: .85 }, place(0, 0, 0, -Math.PI / 2), 40, .8), 120)
    s.lathe([[0, 0], [R * 1.8, 0], [R * 1.8, R * .2], [R * 1.5, R * .24]], INK, place(at(.5), ground, lane, -Math.PI / 2), 40, .4)
    const press = m.spring(0, 320, 12, value => { button.position.y = ground - value })
    const burst = confetti(m, at(.5), ground + 30, lane)
    m.track.hop(at(.08), ground + R, lane, 0, 1)
    stroll(scene, .08, .3)
    m.track.hop(at(.5), ground + R * 1.6, lane, R * 3, 1.1).on((forward, speed) => { press.velocity += 200; him.hop(forward); if (speed) { burst(); m.play('bell', 9, .7); m.play('bell', 11, .5) } })
    m.track.hop(at(.7), ground + R, lane, R * 1.6, 1)
    stroll(scene, .7, 1)
  },

  // Being filmed, and liked for it.
  creator(scene) {
    const { m, x0, w, ground, at, lane, him } = scene, s = shelf(scene, LILAC), R = m.R, cx = x0 + w / 2, high = Math.min(w * .7, (scene.top - ground) * .92)
    s.slab(roundRect(w * .56, high, 34), 14, PINK, place(cx, ground + high / 2, 0), 4)
    s.slab(roundRect(w * .5, high - w * .06, 24), 16, TOMATO, place(cx, ground + high / 2, 0), 3)
    s.slab(outline([[-26, -32], [-26, 32], [32, 0]]), 12, CREAM, place(cx - scene.way * w * .13, ground + high * .8, 16), 3)
    const ringLight = at(.88)
    s.rod([ringLight, ground, 70], [ringLight, ground + w * .42, 70], 4, INK, 10)
    s.disc(ringLight, ground + 1, 70, 1, 1, INK)
    s.ring(ringLight, ground + w * .5, 70, w * .08, w * .014, { color: '#fff7df', gloss: .6, glow: .9 })
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + .4; s.rod([ringLight, ground + 46, 70], [ringLight + Math.cos(a) * 34, ground + 3, 70 + Math.sin(a) * 34], 3, INK, 8) }
    const random = seeded(6), hearts = Array.from({ length: 9 }, (_, i) => {
      const part = m.part(0, 0, 0, g => g.slab(heart(30 + i % 3 * 12), 10, i % 3 ? TOMATO : PINK, undefined, 3), 700)
      part.userData.hidden = true
      return { part, x: (random() - .5) * w * .4, delay: i * .09, wide: random() * 6 }
    })
    let age = 9
    m.tick(ground + 700, ground - 100, dt => {
      if (age > 3) return
      age += dt
      for (const h of hearts) {
        const t = age - h.delay, k = Math.max(0, Math.min(1, t / 1.9))
        h.part.userData.hidden = t < 0 || k >= 1
        h.part.position.set(at(.5) + h.x * k + Math.sin(t * 4 + h.wide) * 14, ground + 60 + high * 1.05 * k, lane - 30)
        h.part.rotation.z = Math.sin(t * 3 + h.wide) * .3
        h.part.scale.setScalar(Math.max(.001, Math.sin(Math.PI * Math.min(1, k * 1.02)) ** .5))
      }
      return true
    })
    m.track.hop(at(.06), ground + R, lane, 0, 1)
    stroll(scene, .06, .5)
    m.track.on((forward, speed) => { him.nod(); if (speed) { age = 0; [0, 2, 4].forEach(step => m.play('key', 10 + step, .4)) } })
    stroll(scene, .5, 1)
  },

  // Under the pins of a lock, the way in.
  security(scene) {
    const { m, x0, w, ground, at, lane, him } = scene, s = shelf(scene, INK), R = m.R, cx = x0 + w / 2, high = Math.min(w * .72, (scene.top - ground) * .94)
    s.disc(cx, ground + high * .52, 0, high * .5, 16, { color: '#4b5a78', gloss: .7, metal: .6 }, 72, 5)
    s.disc(cx, ground + high * .52, 14, high * .42, 8, INK, 72, 3)
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s.disc(cx + Math.cos(a) * high * .46, ground + high * .52 + Math.sin(a) * high * .46, 15, R * .3, 6, STEEL, 18) }
    // Five pins on springs. They ride up over the ball and drop behind it.
    const n = 5, top = ground + R * 4.6
    const a0 = at(.52), a1 = at(.92)
    s.box(Math.abs(a1 - a0) + R * 2, R * 1.5, R * 2.1, BRASS, place((a0 + a1) / 2, top, lane), 5)
    for (const x of [a0, a1]) s.box(R * .7, R * 1.2, lane, BRASS, place(x, top, lane / 2), 3)
    const pins = Array.from({ length: n }, (_, i) => {
      const x = mix(a0, a1, (i + .5) / n), long = R * (2.7 + [0, .5, .2, .7, .1][i])
      const part = m.part(x, top, lane, g => {
        g.rod([0, R * 1.2, 0], [0, R * 1.2 - long, 0], R * .42, STEEL, 18)
        g.ball(0, R * 1.2 - long, 0, R * .42, STEEL, 18)
        g.rod([0, R * 1.2, 0], [0, R * 1.75, 0], R * .6, TOMATO, 18)
      }, 160)
      return { part, x, foot: top + R * .78 - long }
    })
    let last = -1
    const lifts = pins.map(({ part }) => m.spring(0, 260, 16, value => { part.position.y = top + Math.max(0, value) }))
    m.tick(top + 200, top - 300, () => {
      const { x, y, z } = m.ball.position
      let on = -1
      pins.forEach((pin, i) => {
        const d = Math.abs(x - pin.x), over = d < R * 1.35 && Math.abs(z - lane) < R && Math.abs(y - ground - R) < R ? y + Math.sqrt(Math.max(0, R * R * 1.9 - d * d)) - pin.foot : 0
        if (over > 0) on = i
        lifts[i].target = Math.max(0, over)
      })
      if (on !== last) { if (on >= 0) m.play('click', on * 3, .9, x / m.W * 1.6); last = on; return true }
    })
    m.track.hop(at(.06), ground + R, lane, 0, 1)
    stroll(scene, .06, .3)
    m.track.on(() => him.nod())
    stroll(scene, .3, 1)
  },

  // Kicked. Top corner.
  soccer(scene) {
    const { m, x0, x1, w, ground, deep, at, way, lane, him } = scene, s = m.solid(ground), R = m.R
    for (let i = 0; i < 8; i++) s.box(w / 8 + .5, 26, deep, i % 2 ? TURF : TURF2, place(x0 + w * (i + .5) / 8, ground - 13, deep / 2), 0)
    s.box(w, 14, deep - 8, INK, place((x0 + x1) / 2, ground - 32, deep / 2), 4)
    s.box(3, 2, deep, CREAM, place(at(.62), ground + .4, deep / 2), 0)
    const gx = at(.8), gw = w * .3, gh = w * .36, post = R * .2, front = lane + R * .4
    const a = gx - gw / 2, b = gx + gw / 2
    for (const x of [a, b]) { s.rod([x, ground, front], [x, ground + gh, front], post, CREAM, 14); s.rod([x, ground + gh, front], [x, ground, 14], post * .6, CREAM, 10) }
    s.rod([a, ground + gh, front], [b, ground + gh, front], post, CREAM, 14)
    const net = m.part(gx, ground, 0, g => {
      for (let i = 0; i <= 10; i++) { const x = -gw / 2 + gw * i / 10; g.rod([x, gh, front], [x, 0, 14], 1.1, CREAM, 5) }
      for (let i = 1; i < 9; i++) { const t = i / 9; g.rod([-gw / 2, gh * t, 14 + (front - 14) * t], [gw / 2, gh * t, 14 + (front - 14) * t], 1.1, CREAM, 5) }
    }, gh + 60)
    const bulge = m.spring(0, 90, 6, value => { net.scale.z = 1 - value * .4; net.position.z = -value * 14 })
    const burst = confetti(m, gx, ground + gh, lane, 22)
    m.track.hop(at(.04), ground + R, lane, 0, 1)
    stroll(scene, .04, .33)
    m.track.on((forward, speed) => { him.nod(); if (speed) { m.play('thud', 0, 1); m.ring(at(.33), ground + R, .6) } })
    m.track.hop(gx + way * gw * .22, ground + gh * .66, 14 + (front - 14) * .7 + R * .3, R * 1.2, .8)
    m.track.on((forward, speed) => { bulge.velocity += 9; if (speed) { m.play('boing', 0, .8); burst(); him.hop(forward) } })
    m.track.hop(gx + way * gw * .2, ground + R, lane - R * .8, 0, 1.1)
    m.track.hop(gx - way * gw * .1, ground + R, lane, R * .7, 1)
    // Rolled out under the side netting.
    m.track.along([[gx - way * gw * .1, ground + R, lane], [gx, ground + R, lane + R * 1.6], [at(1), ground + R, lane + R * 1.6]])
  },
}

export function offhours(m: Stage) {
  const { R, Z, track } = m, coats = [TOMATO, MARIGOLD, COBALT, PINK, LEAF, PLUM]
  playTitle(m, m.el('title-off')!, (i): Paint => coats[i % coats.length], -1, 4)

  // Down the edge of a phone, clear of the text.
  if (m.mobile) track.hop(-brink(m), track.end.y - R * 5, Z, R * .6, 1)

  let way: 1 | -1 = 1
  m.els('stand').forEach((el, i) => {
    const b = m.box(el), name = el.dataset.model!, unit = Math.min(b.h * .66, b.w * .62), deep = Z * 1.4 + unit * .42
    const him = new Him(m, name, name === 'soccer' ? b.cx - way * b.w * .22 : b.cx, b.bottom + b.h * .13, unit * .27 + 14, unit)
    const scene: Scene = {
      m, x0: b.x0, x1: b.x1, w: b.w, top: b.top, ground: b.bottom + b.h * .13, deep, lane: deep - R * 1.25, way, unit, him,
      at: t => way > 0 ? b.x0 + b.w * t : b.x1 - b.w * t,
    }
    if (i && m.mobile) track.hop(scene.at(-.02), b.top - R * 2, Z, R, 1)
    scenes[name](scene)

    // On to the next shelf: off the outer edge, back under everything.
    const next = m.els('stand')[i + 1]
    if (!next) return
    const n = m.box(next), turn: 1 | -1 = i === 0 && !m.mobile ? 1 : way > 0 ? -1 : 1
    if (i === 0 && !m.mobile) {
      // The first shelf is on the left, so the ball is already heading for the second: down a glass pipe between them.
      const x = (b.x1 + n.x0) / 2, y0 = scene.ground - R * 1.5, y1 = n.top - R * 2
      track.hop(x, y0, Z, R * .4, 1)
      const pipe = m.rail([[x, y0, Z], [x, y1, Z]], { glass: true, pace: .9 })
      for (const t of [.02, .34, .66, .98]) {
        const p = pipe[Math.min(pipe.length - 4, Math.max(3, Math.round(t * pipe.length)))]
        m.solid(p[1]).rod([p[0], p[1] - R * .3, Z], [p[0], p[1] + R * .3, Z], R * 1.46, BRASS, 36).rod([p[0], p[1], 0], [p[0], p[1], Z], R * .3, BRASS, 12)
      }
      return
    }
    way = turn
    const inner = turn > 0 ? n.x0 : n.x1, y = m.box(el.closest('[data-m="hobby"]')!).bottom - R * 2.2
    catcher(m, -turn * brink(m), y, turn, [[inner - turn * R * (m.mobile ? -3 : 1.5), y - R * 1.9, Z]])
  })

  // A pin through every print.
  m.els('print').forEach((el, i) => {
    const b = m.box(el), y = b.top - 9, s = m.solid(y), paint = coats[i % coats.length], k = m.mobile ? .8 : 1
    s.rod([b.cx, y, 0], [b.cx, y + 2, 16 * k], 1.6, STEEL, 8)
    s.lathe([[0, 0], [8 * k, 0], [8 * k, 3 * k], [4 * k, 6 * k], [4.4 * k, 14 * k], [8.5 * k, 17 * k], [8 * k, 21 * k], [0, 22 * k]], paint, place(b.cx, y + 1, 9 * k, -.12), 24, .5)
  })

  // A few clouds, on strings.
  const random = seeded(12)
  m.els('hobby').forEach((el, i) => {
    const row = m.box(el), x = (i % 2 ? .3 : -.27) * m.W + (random() - .5) * 120, y = row.top + R * (2.2 + random() * 2), size = R * (1.5 + random() * .7)
    if (m.mobile || !i) return
    const cloud = m.part(x, y, 0, g => {
      for (const [dx, dy, r] of [[-1.7, -.1, .85], [-.7, .45, 1.15], [.6, .3, 1.3], [1.75, -.1, .9], [0, -.25, 1]]) g.ball(dx * size, dy * size, Z * 1.3, r * size, SNOW, 26)
      for (const dx of [-1, 1]) g.rod([dx * size, size * .6, Z * 1.3], [dx * size * .8, size * 2.3, 6], 1.1, STEEL, 5).ball(dx * size * .8, size * 2.3, 6, 5, STEEL, 14)
    }, 220)
    m.tick(y + 200, y - 200, (_, time) => { if (m.still) return; cloud.rotation.z = Math.sin(time * .6 + i) * .03; cloud.position.x = x + Math.sin(time * .4 + i * 2) * 7; return true })
  })

  const exit = m.find('off-exit'), hole = brink(m) - R * 2, y = exit.bottom + R * 3
  if (way < 0) catcher(m, -brink(m), y + R * 2, 1, [[hole - R * 2.6, y, Z]])
  track.hop(hole, exit.bottom + R * .4, Z, 0, 1)
  beam(m, exit.bottom, hole, { color: '#ff6a43', gloss: .5 })
  track.hop(hole, exit.bottom - R * 2.4, Z, 0, .9)
}
