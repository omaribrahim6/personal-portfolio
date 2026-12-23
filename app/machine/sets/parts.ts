import * as THREE from 'three'
import { STEEL, type Stage } from '../core/engine'
import { seeded } from '../core/spring'
import { palette } from './emblems'
import { CAP, place as at, topOf, type Paint, type V3 } from '../core/mesher'

/** A painted beam right across the wall, with a hole for the ball: where one chapter ends and the next begins. */
export function beam(m: Stage, y: number, x: number, paint: Paint) {
  const s = m.solid(y), gap = m.R * 1.75, deep = m.Z + m.R * 1.9, tall = Math.max(18, m.R * 1.2), edge = m.W / 2 + 160
  const piece = (a: number, b: number) => s.box(b - a, tall, deep, paint, at((a + b) / 2, y, deep / 2), 5)
  piece(-edge, x - gap)
  piece(x + gap, edge)
  // What the hole leaves of the beam: a strip behind the ball, and a steel collar round it.
  const back = m.Z - m.R * 1.35
  if (back > 4) s.box(gap * 2 + 8, tall, back, paint, at(x, y, back / 2), 2)
  collar(m, x, y + tall / 2, m.R * 1.45)
  return tall
}

/** A steel ring lying flat, for the ball to drop through. */
export function collar(m: Stage, x: number, y: number, radius: number, paint: Paint = STEEL) {
  m.solid(y).add(new THREE.TorusGeometry(radius, Math.max(2.4, m.R * .16), 10, 40), paint, at(x, y, m.Z, Math.PI / 2))
}

export type Letter = ReturnType<Stage['letters']>[number]

/** Rows of letters, top to bottom, each left to right. */
export function rows(letters: Letter[]) {
  const out: Letter[][] = []
  for (const letter of letters) {
    const row = out.find(r => Math.abs(r[0].y - letter.y) < letter.size * .3)
    if (row) row.push(letter)
    else out.push([letter])
  }
  return out
}

/** Where the middle of the ball is when it rests on a row of letters at x. */
export function restOn(row: Letter[], x: number, R: number, floor = -Infinity) {
  let y = floor
  for (const l of row) {
    if (x + R < l.x || x - R > l.x + l.w) continue
    for (let k = -6; k <= 6; k++) {
      const dx = k / 6 * R * .98, top = topOf(l.char, (x + dx - l.x) / l.size)
      if (top !== null) y = Math.max(y, l.y + top * l.size + Math.sqrt(R * R - dx * dx))
    }
  }
  return y
}

/** Letters that take a knock: they dip, tilt, sound a note and send a ripple through the wall. */
export function strikeable(m: Stage, letters: Letter[], key = 5) {
  const dips = letters.map(l => m.spring(0, 260, 13, value => { l.part.position.y = l.y - value }))
  const tilts = letters.map(l => m.spring(0, 150, 9, value => { l.part.rotation.z = value }))
  return (l: Letter, force: number, off = 0) => (_: boolean, speed: number) => {
    dips[l.index].velocity += force * 26
    tilts[l.index].velocity += off * force * .0035
    if (!speed) return
    m.play('key', key + l.index, .9, (l.x + l.w / 2) / m.W * 1.6)
    m.ring(l.x + l.w / 2 + off, l.y + CAP * l.size, .5)
  }
}

/** The ball plays a chapter's name, one bounce to a letter, towards `way` (1 is right). It arrives from above. */
export function playTitle(m: Stage, el: HTMLElement, paint: Paint | ((index: number, char: string) => Paint), way: 1 | -1, key = 5) {
  const letters = m.title(el, paint, Math.min(78, Math.max(36, m.W * .054))), lines = rows(letters), hit = strikeable(m, letters, key)
  lines.forEach((row, k) => {
    const list = way > 0 ? row : [...row].reverse()
    list.forEach((l, i) => {
      const x = l.x + l.w * (l.char === 'L' ? .3 : l.char === 'F' ? .45 : .5)
      m.track.hop(x, restOn(row, x, m.R), m.Z, i ? l.size * .16 : k ? l.size * .1 : 0, 1.05)
      m.track.on(hit(l, i ? 8 : 11, x - l.x - l.w / 2))
    })
  })
  return letters
}

/**
 * Catches the falling ball in a quarter pipe at `lip` and carries it along the points that follow.
 * `way` is the way it leaves.
 */
export function catcher(m: Stage, lip: number, y: number, way: 1 | -1, points: V3[], round = m.R * 3.6) {
  m.track.hop(lip, y + round * 1.05, m.Z, 0, 1)
  m.track.on((_, speed) => { if (speed) m.play('tick', 0, .7, lip / m.W * 1.6) })
  return m.rail([[lip, y + round * 1.05, m.Z], [lip, y, m.Z], ...points], { up: way, round })
}

/** The furthest out the ball can fall past the ends of things. On a phone that is half off the edge of the screen, clear of the text. */
export const brink = (m: Stage) => m.W / 2 - (m.mobile ? m.R * .4 : m.R + Math.max(3, m.R * .25))

/** The ball runs across the tops of rows of letters like a hand down a piano, turning back at each line. Returns the way it is going next. */
export function rollOver(m: Stage, lines: Letter[][], first: 1 | -1, hit: ReturnType<typeof strikeable>): 1 | -1 {
  const { R, Z, W, track } = m
  let way = first
  for (const row of lines) {
    const last = row[row.length - 1], cap = row[0].y + row[0].size * CAP, above = track.end
    const from = way < 0 ? last.x + last.w * .72 : row[0].x + row[0].w * .28, to = way < 0 ? row[0].x + row[0].w * .1 : last.x + last.w * .9
    // Off the end of whatever is above, past its edge, and down.
    const edge = way < 0 ? Math.min(W / 2 - R - 4, Math.max(above.x + R * 2, last.x + last.w + R * .4)) : Math.max(-W / 2 + R + 4, row[0].x - R * .4)
    track.hop(edge, above.y - R * .4, Z, R * .5, 1.1)
    track.hop(from, restOn(row, from, R, cap + R * .7), Z, 0, 1.2)
    let previous = way < 0 ? last : row[0]
    track.on(hit(previous, 9, from - previous.x - previous.w / 2))
    const ordered = way < 0 ? [...row].reverse() : row
    for (let x = from; way < 0 ? x > to : x < to; x += way * 5) {
      track.along([[x, restOn(row, x, R, cap + R * .72), Z]], 1.05)
      const on = ordered.find(l => x > l.x + 4 && x < l.x + l.w - 4)
      if (on && on !== previous) { track.on(hit(on, 5)); previous = on }
    }
    way = way < 0 ? 1 : -1
  }
  return way
}

/** Paper, thrown up from a point and left to fall. Returns the throw. */
export function confetti(m: Stage, x: number, y: number, z: number, count = m.mobile ? 18 : 34) {
  const random = seeded(Math.round(x + y)), colours = [palette.TOMATO, palette.COBALT, palette.MARIGOLD, palette.LEAF, palette.PINK, palette.LILAC, { color: '#fff1dc', gloss: .5 }]
  const bits = Array.from({ length: count }, (_, i) => {
    const part = m.part(x, y, z, s => { if (i % 3) s.box(13, 9, 1.6, colours[i % 7], undefined, 0); else s.disc(0, 0, 0, 6, 1.6, colours[i % 7], 14, 0) }, 900)
    part.userData.hidden = true
    return { part, vx: (random() - .5) * 760, vy: 520 + random() * 760, vz: random() * 170, spin: [random() * 9, random() * 9, random() * 5], drag: 1.1 + random() }
  })
  let age = 99
  m.tick(y + 900, y - 900, dt => {
    if (age > 3.4) return
    age += dt
    for (const { part, vx, vy, vz, spin, drag } of bits) {
      // Thrown hard, then only as fast as paper falls.
      const k = (1 - Math.exp(-drag * age)) / drag
      part.position.set(x + vx * k + Math.sin(age * spin[0]) * 12, y + (vy + 420 / drag) * k - 420 / drag * age, z + vz * k)
      part.rotation.set(spin[0] * age, spin[1] * age, spin[2] * age)
      part.scale.setScalar(Math.min(1, Math.max(.001, (3.4 - age) * 3)))
      part.userData.hidden = age > 3.4
    }
    return true
  })
  return () => { if (!m.still) age = 0 }
}
