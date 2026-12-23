import * as THREE from 'three'
import { BRASS, CREAM, INK, STEEL, type Part, type SetBuilder, type Stage } from '../core/engine'
import { advance, letter, outline, place, roundRect, textWidth, type Mesher, type Paint, type V3 } from '../core/mesher'
import { clamp, seeded } from '../core/spring'
import { palette } from './emblems'
import { beam, brink, catcher, playTitle } from './parts'

// Four rooms, one contraption in each, and each one does what its project does.

const { TOMATO, COBALT, MARIGOLD, LEAF, LILAC, PINK, PLUM } = palette

/** Out of a room: down the near side, across under everything, and through the floor over the next room's way in. */
function leave(m: Stage, index: number, way: 1 | -1, hole: number, paint: Paint) {
  const room = m.find(`room-${index}`), { R, Z, track } = m, y = room.bottom + R * 3.1
  catcher(m, -way * brink(m), y + R * 1.6, way, [[hole - way * R * 2.6, y, Z]])
  track.hop(hole, room.bottom + R * .4, Z, 0, 1)
  beam(m, room.bottom, hole, paint)
  track.hop(hole, room.bottom - R * 2.4, Z, 0, .9)
}

/** A map pin, point at the origin. */
function pin(s: Mesher, size: number, paint: Paint) {
  const shape = new THREE.Shape(), r = size * .36
  shape.moveTo(0, 0)
  shape.bezierCurveTo(-size * .1, size * .22, -r, size * .36, -r, size * .62)
  shape.absarc(0, size * .62, r, Math.PI, 0, true)
  shape.bezierCurveTo(r, size * .36, size * .1, size * .22, 0, 0)
  s.slab(shape, size * .3, paint, place(0, 0, 0), size * .05, 16)
  s.disc(0, size * .62, size * .27, r * .5, size * .07, CREAM, 28)
}

// Mamdani. A street with a pothole in it. The ball finds it, every house on the street reports it, and all of
// those reports turn into one; then the hole is filled.
function mamdani(m: Stage) {
  const { R, Z, track } = m, b = m.find('rig-0'), deep = Z * 2
  const x1 = b.x1 - R, x0 = b.x0 + R * 1.5, y1 = b.top - b.h * .58, y0 = y1 - b.h * .05
  const road = (x: number) => y0 + (y1 - y0) * (x - x0) / (x1 - x0)
  const hx = x0 + (x1 - x0) * .46, half = R * 2.5, dip = R * 1.25, thick = Math.max(30, b.h * .09)

  const s = m.solid(b.cy)
  const ASPHALT: Paint = { color: '#3b3336', gloss: .12 }
  s.slab(outline([
    [x0, road(x0)], [x0, road(x0) - thick], [x1, road(x1) - thick], [x1, road(x1)],
    [hx + half, road(hx + half)], [hx + half * .72, road(hx) - dip * .7], [hx + half * .25, road(hx) - dip * .92], [hx - half * .2, road(hx) - dip], [hx - half * .66, road(hx) - dip * .74], [hx - half, road(hx - half)],
  ]), deep, ASPHALT, undefined, 2)
  // The kerb, the line down the middle, and the earth under it.
  const tilt = Math.atan2(y1 - y0, x1 - x0)
  s.box(x1 - x0 + 10, R * .5, 12, CREAM, place((x0 + x1) / 2, road((x0 + x1) / 2) - thick - R * .2, deep - 6, 0, 0, tilt), 2)
  const dashes = m.mobile ? 6 : 9
  for (let i = 0; i < dashes; i++) {
    const x = x0 + (x1 - x0) * (i + .5) / dashes
    s.box((x1 - x0) / dashes * .5, R * .28, 4, MARIGOLD, place(x, road(x) - thick * .52, deep, 0, 0, tilt), 1)
  }
  for (const x of [x0 + (x1 - x0) * .14, x0 + (x1 - x0) * .86]) {
    const foot = b.bottom + R * 2, high = road(x) - thick - foot
    s.box(R * 1.1, high, deep * .5, INK, place(x, foot + high / 2, deep * .25), 4)
    s.box(R * 2.6, R * .7, deep * .62, INK, place(x, foot, deep * .31), 4)
  }

  // The neighbours. Behind the road, each with something to say.
  const random = seeded(45), count = m.mobile ? 4 : 5, homes: { x: number; y: number; pin: Part }[] = []
  const coats = [PINK, CREAM, TOMATO, LILAC, CREAM]
  for (let i = 0; i < count; i++) {
    const w = (x1 - x0) / count * .74, x = x0 + (x1 - x0) * (i + .5) / count, base = road(x), h = w * (.95 + random() * .55), paint = coats[i], back = Z - R * 1.25
    s.box(w, h, back, paint, place(x, base + h / 2, back / 2), 2)
    s.slab(outline([[-w * .58, 0], [w * .58, 0], [0, w * .46]]), back + 5, i % 2 ? COBALT : PLUM, place(x, base + h, 0), 2)
    s.box(w * .2, h * .46, 4, INK, place(x + w * .2, base + h * .23, back + 1), 1)
    for (const dx of [-.24, .2]) s.box(w * .19, w * .19, 4, { color: '#ffe9a8', gloss: .9, glow: .55 }, place(x + w * dx, base + h * .72, back + 1), 1)
    const top = base + h + w * .46 + 4
    homes.push({ x, y: top, pin: m.part(x, top, back * .5, p => pin(p, R * 2.3, [COBALT, TOMATO, LEAF, COBALT, TOMATO][i]), 260) })
  }

  // Every report flies to the one place, and becomes one.
  const goal = { x: hx, y: b.top - b.h * .2 }
  const one = m.part(goal.x, goal.y, 24, p => pin(p, Math.min(b.h * .24, 170), TOMATO), 260)
  const grow = m.spring(.001, 120, 9, value => { one.scale.setScalar(Math.max(.001, value)); one.userData.hidden = !(value > .01 )})
  homes.forEach(({ x, y, pin: mark }, i) => {
    const out = m.spring(0, 210, 12, value => { mark.scale.setScalar(Math.max(.001, value)) })
    const fly = m.spring(0, 40 - i * 3, 10, value => {
      const t = clamp(value), arc = Math.sin(t * Math.PI) * 60
      mark.position.set(x + (goal.x - x) * t, y + (goal.y - y) * t + arc, 16 + t * 30)
      mark.rotation.z = (1 - t) * t * (i % 2 ? 1.6 : -1.6)
      if (value > .93 && fly.target === 1) { out.target = 0; if (grow.target < 1) grow.velocity += 2.2; grow.target = 1 }
    })
    Object.assign(mark.userData, { out, fly })
  })
  const cones = [-1.5, 1.45].map((side, i) => {
    const x = hx + side * half, y = road(x)
    const cone = m.part(x, y, Z * .42, p => {
      p.box(R * 1.7, R * .22, R * 1.7, INK, place(0, R * .11, 0), 2)
      p.lathe([[0, 0], [R * .62, 0], [R * .12, R * 2], [0, R * 2]], TOMATO, place(0, R * .2, 0, -Math.PI / 2), 28, .3)
      p.lathe([[R * .46, 0], [R * .33, R * .5]], CREAM, place(0, R * .86, 0, -Math.PI / 2), 28, .3)
    }, 160)
    return m.spring(0, 90, 5, value => { cone.position.y = y + Math.abs(value); cone.rotation.z = value * .012 * (i ? 1 : -1) })
  })
  const patch = m.part(hx, road(hx) - dip * .2, Z, p => p.box(half * 2.1, R * .5, deep * .96, TOMATO, place(0, 0, 0, 0, 0, tilt), 3), 200)
  const cover = m.spring(0, 110, 13, value => { patch.position.z = Z + (1 - value) * -deep * 1.4; patch.userData.hidden = !(value > .02 )})

  // In from the right, along the road, into the hole and out.
  track.hop(x1 - R * .6, road(x1 - R) + R, Z, 0, 1)
  track.on((_, speed) => { if (speed) m.play('thud', 0, .5) })
  const steps = (from: number, to: number) => { const p: V3[] = []; for (let x = from; x > to; x -= 5) p.push([x, road(x) + R, Z]); return p }
  const early = track.u
  track.along(steps(x1 - R * .6, hx + half * .8))
  homes.forEach(({ pin: mark }, i) => track.triggers.push({ u: early + (track.u - early) * (.1 + i / homes.length * .75), fire: (forward, speed) => { mark.userData.out.target = forward ? 1 : 0; if (speed) m.play('tick', i * 2, .6) } }))
  track.hop(hx, road(hx) - dip * .9 + R, Z, 0, 1.1)
  track.on((forward, speed) => {
    for (const cone of cones) cone.velocity += 420
    homes.forEach(({ pin: mark }) => { mark.userData.fly.target = forward ? 1 : 0; mark.userData.out.target = forward ? mark.userData.out.target : 1 })
    if (!forward) grow.target = 0
    if (!speed) { for (const { pin: mark } of homes) mark.userData.out.target = 0; grow.target = 1; return }
    m.play('thud', 0, 1)
    m.ring(hx, road(hx), .9)
  })
  track.hop(hx - half * 1.12, road(hx - half * 1.12) + R, Z, R * .7, 1)
  track.along(steps(hx - half * 1.12, x0 + R * .2))
  track.on(forward => { cover.target = forward ? 1 : 0; m.play('click') }, R * 4)
}

/** What comes up off each slide. Drawn in a 60-unit square, standing out from z = 0. */
const lessons: ((s: Mesher) => void)[] = [
  s => { s.ball(0, 0, 14, 15, TOMATO, 28); s.add(new THREE.TorusGeometry(23, 2.6, 8, 48), MARIGOLD, place(0, 0, 14, 1.15, .25, 0)) },
  s => { s.lathe([[0, 0], [22, 0], [0, 32]], MARIGOLD, place(0, -14, 14, -Math.PI / 2, Math.PI / 4), 4, .1) },
  s => {
    const atoms: [V3, number, Paint][] = [[[0, 0, 16], 10, COBALT], [[-19, 12, 12], 7, TOMATO], [[19, 11, 20], 7, TOMATO], [[2, -21, 14], 7, CREAM]]
    for (const [at, r, paint] of atoms) { s.ball(...at, r, paint, 22); s.rod([0, 0, 16], at, 2.4, STEEL) }
  },
  s => {
    s.lathe([[0, 0], [28, 0], [16, 16], [9, 30], [6, 28], [0, 26]], { color: '#7a4526', gloss: .2 }, place(0, -18, 14, -Math.PI / 2), 28, .4)
    s.lathe([[0, 0], [7, 0], [10, 3], [0, 4]], { ...TOMATO, glow: .5 }, place(0, 10, 14, -Math.PI / 2), 24)
    for (const [x, y] of [[-8, 22], [3, 28], [10, 20]]) s.ball(x, y, 14, 3, { ...TOMATO, glow: .4 }, 12)
  },
  s => {
    for (let i = 0; i < 9; i++) {
      const a = i * .72, y = -24 + i * 6, p: V3 = [Math.cos(a) * 14, y, 16 + Math.sin(a) * 11], q: V3 = [-p[0], y, 32 - p[2]]
      s.ball(...p, 4, TOMATO, 12).ball(...q, 4, COBALT, 12).rod(p, q, 1.3, CREAM, 6)
    }
  },
]

// Clascade. A deck of flat slides; each one swings out as a step just before the ball needs it, and what was
// printed on it stands up.
function clascade(m: Stage) {
  const { R, Z, track } = m, b = m.find('rig-1'), n = m.mobile ? 4 : 5
  const x0 = b.x0 + R * 2.4, w = (b.x1 - x0) / n, h = Math.min(w * .84, b.h * .2), y0 = b.top - b.h * .2, drop = (b.h * .8 - h * 1.1) / n
  const deck = { x: x0 + w * .5, y: y0 - h / 2 }
  // In along the top to the deck.
  catcher(m, Math.min(brink(m), b.x1 - R * 1.4), b.top - R * 1.2, -1, [[deck.x + w * .42, y0 + R * 2.4, Z]])

  for (let i = 0; i < n; i++) {
    const x = deck.x + i * w, y = deck.y - i * drop
    const card = m.part(deck.x, deck.y, 0, s => {
      s.slab(roundRect(w * .9, h, 7), Z * 1.9, CREAM, undefined, 3)
      s.box(w * .9 - 14, 5, 2, [COBALT, TOMATO, LEAF, MARIGOLD, COBALT][i], place(0, h / 2 - 13, Z * 1.9), 1)
      for (const k of [0, 1]) s.box(w * (k ? .3 : .42), 3.4, 1.6, { color: '#c9b591' }, place(-w * .4 + w * (k ? .15 : .21) + 4, -h / 2 + 14 + (1 - k) * 8, Z * 1.9), 1)
    }, b.h)
    const lesson = m.part(deck.x, deck.y, 0, s => lessons[i](s), b.h), size = h / 78
    let settle = () => {}
    const sag = m.spring(0, 220, 11, () => settle())
    const rise = m.spring(.02, 130, 9, () => settle())
    const out = m.spring(0, 95, 12.5, () => settle())
    // In the deck the slides sit one behind another, the last at the back.
    settle = () => {
      const t = out.value, cx = deck.x + (x - deck.x) * t + (1 - t) * -i * 5, cy = deck.y + (y - deck.y) * t + (1 - t) * i * 5 - sag.value
      card.position.set(cx, cy, (1 - clamp(t)) * -i * 7)
      card.rotation.z = Math.sin(clamp(t) * Math.PI) * -.22 + (1 - t) * i * -.012
      lesson.position.set(cx, cy - h * .02, Z * 1.9 - 1)
      lesson.scale.set(size, size, size * Math.max(.02, rise.value))
      lesson.rotation.y = (rise.value - 1) * 1.4
      lesson.userData.hidden = !(rise.value > .06)
    }
    if (i === 0) out.snap(1)
    settle()
    track.hop(x + (i ? 0 : w * .1), y + h / 2 + R, Z, i ? R * 1.5 : 0, 1.15)
    const landed = (forward: boolean, speed: number) => {
      sag.velocity += 210
      if (!speed) return
      m.play('key', 4 + (n - i), .9, x / m.W * 1.6)
      m.ring(x, y + h / 2, .45)
    }
    track.on(landed)
    if (i) track.on(forward => { out.target = forward ? 1 : 0 }, 240)
    track.on(forward => { rise.target = forward ? 1 : .02 }, 30)
  }
}

// Revenant. The drawers a decision was filed in, opened one after another along the thread that ties them together.
function revenant(m: Stage) {
  const { R, Z, track } = m, b = m.find('rig-2'), cols = m.mobile ? 3 : 4, lines = 4
  const x0 = b.x0 + R * .5, w = (b.w - R) / cols, top = b.top - b.h * .17, h = (b.h * .8) / lines
  const s = m.solid(b.cy), deep = Z * .62
  const WOOD: Paint = { color: '#7d5fd6', gloss: .4 }, FRONT: Paint = { color: '#9d82ec', gloss: .5 }
  s.box(b.w + 6, h * lines + 26, deep * .7, WOOD, place(b.x0 + b.w / 2, top - h * lines / 2, deep * .35), 8)
  s.box(b.w + 34, 16, deep + 26, PLUM, place(b.x0 + b.w / 2, top + 18, (deep + 26) / 2), 5)
  for (const x of [b.x0 + 30, b.x1 - 30]) s.box(22, 26, deep * .8, PLUM, place(x, top - h * lines - 25, deep * .4), 5)

  const visited = m.mobile ? [2, 0, 2, 1] : [2, 0, 3, 1], words = ['WHY', 'DID WE', 'PICK', 'POSTGRES?']
  const slips = [CREAM, MARIGOLD, PINK, TOMATO], out = Z + R * 1.5
  const at = (line: number, col: number) => ({ x: x0 + w * (col + .5), y: top - h * (line + .5) })
  const knob = (g: Mesher, z: number) => { g.rod([0, 0, z], [0, 0, z + 9], 4, BRASS, 14); g.ball(0, 0, z + 12, 8, BRASS, 20) }
  for (let line = 0; line < lines; line++) for (let col = 0; col < cols; col++) {
    if (visited[line] === col) continue
    const { x, y } = at(line, col)
    s.slab(roundRect(w * .9, h * .84, 5), 10, FRONT, place(x, y, deep * .66), 2.5)
    s.box(w * .34, h * .16, 3, CREAM, place(x, y + h * .2, deep * .66 + 10), 1)
    const local = new THREE.Matrix4().makeTranslation(x, y - h * .06, 0)
    const g = deep * .66 + 9
    s.add(new THREE.CylinderGeometry(4, 4, 9, 14), BRASS, local.clone().multiply(place(0, 0, g + 4, Math.PI / 2)))
    s.add(new THREE.SphereGeometry(8, 18, 12), BRASS, local.clone().multiply(place(0, 0, g + 12)))
  }

  const knobs: V3[] = [], landed: number[] = []
  visited.forEach((col, line) => {
    const { x, y } = at(line, col), shut = deep * .66
    const drawer = m.part(x, y, 0, g => {
      g.slab(roundRect(w * .9, h * .84, 5), 11, FRONT, place(0, 0, 0), 2.5)
      for (const side of [-1, 1]) g.box(7, h * .62, out, WOOD, place(side * w * .4, -h * .06, -out / 2 + 2), 2)
      g.box(w * .82, 7, out, WOOD, place(0, -h * .36, -out / 2 + 2), 2)
      // Full of paper.
      for (let k = 0; k < 6; k++) g.box(w * .7, h * (.5 + k % 3 * .05), 2, k % 2 ? CREAM : { color: '#e8dcff' }, place(0, -h * .04, -12 - k * out / 7), .6)
      knob(g, 11)
    }, 200)
    const slip = m.part(x, y, 0, g => {
      const size = Math.min(w * .68 / textWidth(words[line]), h * .3)
      g.slab(roundRect(w * .8, h * .56, 4), 5, slips[line], undefined, 1)
      g.text(words[line], 0, -size * .1, 5, size, 4, INK, 'center')
    }, 200)
    const pull = m.spring(0, 80, 10, value => { drawer.position.z = shut + value * out })
    const lift = m.spring(0, 100, 10, value => { slip.position.set(x, y + h * (.02 + .56 * value), shut + out * clamp(pull.value) - 9); slip.rotation.x = (1 - value) * -.1; slip.userData.hidden = !(value > .04 )})
    const sag = m.spring(0, 200, 10, value => { drawer.position.y = y - value })
    knobs.push([x, y, shut + out + 24])

    const rest = y + h * .3
    if (!line) track.hop(x, rest + R, Z, 0, 1.1)
    else track.hop(x, rest + R, Z, R * 1.2, 1.15)
    landed.push(track.u)
    track.on((forward, speed) => {
      sag.velocity += 170
      lift.target = forward ? 1 : 0
      if (speed) { m.play('thud', 0, .6, x / m.W * 1.6); m.play('key', 2 + line * 2, .5) }
    })
    track.on(forward => { pull.target = forward ? 1 : 0; if (!forward) lift.target = 0 }, 230)
  })

  // The thread.
  for (let i = 1; i < knobs.length; i++) {
    const a = knobs[i - 1], c = knobs[i], length = Math.hypot(c[0] - a[0], c[1] - a[1]), points: V3[] = []
    for (let k = 0; k <= 24; k++) points.push([length * k / 24, 0, 0])
    const thread = m.part(a[0], a[1], a[2] + 4, g => g.tube(points, 2.2, { color: '#e0301a', gloss: .3 }, 7), b.h)
    thread.rotation.z = Math.atan2(c[1] - a[1], c[0] - a[0])
    const reach = m.spring(.001, 70, 13, value => { thread.scale.x = Math.max(.001, value); thread.userData.hidden = !(value > .01 )})
    track.triggers.push({ u: landed[i], fire: forward => { reach.target = forward ? 1 : .001 } })
  }
}

// QueryForge. A split-flap board with a question on it. The ball runs along under it and the question turns
// over into a query; then down past the gears, on the machine's own power, to the gauge.
const ASK = ['HOW MANY  ', 'HACKATHONS', 'DID I WIN?'], QUERY = ['SELECT    ', 'COUNT(*)  ', 'FROM WINS;']

function queryforge(m: Stage) {
  const { R, Z, track } = m, b = m.find('rig-3'), s = m.solid(b.cy), cols = 10
  const pad = 14, w = (b.w - pad * 2) / cols, h = Math.min(w * 1.32, b.h * .125), boardTop = b.top - R * .5, boardH = h * 3 + pad * 2
  s.slab(roundRect(b.w, boardH, 12), 26, INK, place(b.cx, boardTop - boardH / 2, 0), 4)
  const cells: { x: number; flip: ReturnType<Stage['spring']> }[] = []
  for (let line = 0; line < 3; line++) for (let col = 0; col < cols; col++) {
    const x = b.x0 + pad + w * (col + .5), y = boardTop - pad - h * (line + .5), size = Math.min(h * .82, w * .98)
    const cell = m.part(x, y, 38, g => {
      g.box(w - 4, h - 5, 12, { color: '#2e2729', gloss: .35 }, undefined, 3)
      const face = (char: string, back: boolean, paint: Paint) => {
        if (!char.trim()) return
        const at = place(-advance(char) * size / 2, -size * .363, 6)
        g.add(letter(char, size, 3), paint, back ? place(0, 0, 0, Math.PI).multiply(at) : at)
      }
      face(ASK[line][col], false, CREAM)
      face(QUERY[line][col], true, MARIGOLD)
      g.box(w - 4, 1.6, 12.6, INK, undefined, 0)
    }, 120)
    cells.push({ x, flip: m.spring(0, 74 + line * 16, 9, value => { cell.rotation.x = value }) })
  }

  // Under the board, right to left.
  const y0 = boardTop - boardH - R * 1.7, first = b.x1 - R * 1.4
  catcher(m, Math.min(brink(m), b.x1 + R * 1.5), y0 - R * .3, -1, [[b.x0 + b.w * .2, y0 - R * 1.6, Z]])
  const before = track.samples.length
  for (const cell of cells) {
    let u = track.u
    for (let k = before - 1; k > 0 && track.samples[k].x < Math.min(first, cell.x); k--) u = track.samples[k].u
    track.triggers.push({ u, fire: (forward, speed) => { cell.flip.target = forward ? Math.PI : 0; if (speed) m.play('click', 0, .35, cell.x / m.W * 1.6) } })
  }

  // Down a glass pipe, past gears that turn with it, and out toward the gauge.
  const bottom = b.bottom - R, g0 = track.end.y - R * 2.4, span = g0 - bottom, left = b.x0 + R * 2.4
  const pipe: V3[] = [[left, g0, Z], [left, g0 - span * .58, Z], [b.x0 + b.w * .56, bottom + R * .6, Z]]
  track.hop(left, g0, Z, 0, 1)
  const path = m.rail(pipe, { round: R * 4, glass: true })
  for (const t of [.03, .42, .7, .97]) {
    const i = Math.min(path.length - 4, Math.max(3, Math.round(t * path.length))), p = path[i]
    m.solid(p[1]).rod(path[i - 2], path[i + 2], R * 1.46, BRASS, 36)
    m.solid(p[1]).rod([p[0], p[1], 0], p, R * .3, BRASS, 12)
  }
  const gear = (x: number, y: number, r: number, teeth: number, paint: Paint, way: number, phase = 0) => {
    const part = m.part(x, y, 8, g => {
      const shape = new THREE.Shape(), tooth = Math.PI * 2 / teeth
      for (let i = 0; i < teeth; i++) for (const [t, k] of [[0, .86], [.2, .86], [.3, 1.04], [.58, 1.04], [.7, .86]]) {
        const a = (i + t) * tooth, q = r * k
        if (!i && !t) shape.moveTo(Math.cos(a) * q, Math.sin(a) * q)
        else shape.lineTo(Math.cos(a) * q, Math.sin(a) * q)
      }
      for (let i = 0; i < 5; i++) { const hole = new THREE.Path(), a = i / 5 * Math.PI * 2; hole.absarc(Math.cos(a) * r * .52, Math.sin(a) * r * .52, r * .17, 0, Math.PI * 2, true); shape.holes.push(hole) }
      g.slab(shape, 24, paint, undefined, 2.5)
      g.disc(0, 0, 22, r * .2, 12, BRASS)
    }, r + 160)
    m.tick(y + r, y - r, () => { part.rotation.z = (m.u / (r * 1.7) + m.time * .25) * way + phase; return !m.still })
  }
  const big = Math.min(b.w * .15, span * .27), small = big * .62, reach = (big + small) * .95
  const gx = left + R * 2.6 + big, gy = g0 - span * .27
  gear(gx, gy, big, 16, TOMATO, 1)
  gear(gx + reach * Math.cos(-.35), gy + reach * Math.sin(-.35), small, 10, MARIGOLD, -1.6, .2)

  // 98 out of a hundred.
  const dial = { r: Math.min(b.w * .155, span * .3), x: b.x1 - Math.min(b.w * .155, span * .3) * 1.3, y: g0 - span * .42 }
  s.disc(dial.x, dial.y, 0, dial.r * 1.12, 26, BRASS, 64, 5)
  s.disc(dial.x, dial.y, 24, dial.r, 5, CREAM, 64, 1)
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1.2 - 1.4 * i / 10), r = dial.r
    s.rod([dial.x + Math.cos(a) * r * .8, dial.y + Math.sin(a) * r * .8, 30], [dial.x + Math.cos(a) * r * .92, dial.y + Math.sin(a) * r * .92, 30], i % 5 ? 1.3 : 2.6, i > 8 ? TOMATO : INK, 6)
  }
  s.text('98%', dial.x, dial.y - dial.r * .62, 29, dial.r * .4, 5, INK, 'center')
  const needle = m.part(dial.x, dial.y, 36, g => { g.slab(outline([[0, -4], [dial.r * .74, 0], [0, 4]]), 5, TOMATO, undefined, 1); g.disc(0, 0, 0, dial.r * .12, 10, INK, 28) }, 200)
  const reading = m.spring(0, 26, 3.6, value => { needle.rotation.z = Math.PI * (1.2 - 1.4 * value) })
  track.on((forward, speed) => { reading.target = forward ? .98 : 0; if (speed) m.play('bell', 7, .5) })
}

/** The chapter in four parts, each short enough that the page can answer between them. */
export const work: SetBuilder[] = [
  m => {
    playTitle(m, m.el('title-work')!, COBALT, 1, 4)
    mamdani(m)
    leave(m, 0, 1, Math.min(brink(m) - m.R * 2, m.find('rig-1').x1 - m.R * 3.4), { color: '#1f7d5c', gloss: .5 })
  },
  m => {
    clascade(m)
    leave(m, 1, -1, m.find('rig-2').x0 + m.R * 5, { color: '#cbbafb', gloss: .5 })
  },
  m => {
    revenant(m)
    leave(m, 2, 1, Math.min(brink(m) - m.R * 2, m.find('rig-3').x1 - m.R * 3.4), { color: '#3a55ee', gloss: .5 })
  },
  m => {
    queryforge(m)
    leave(m, 3, -1, m.find('title-wins').x0 + m.R * 2.4, { color: '#6d1743', gloss: .55 })
  },
]
