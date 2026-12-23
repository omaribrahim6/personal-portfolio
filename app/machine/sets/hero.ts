import { STEEL, type Stage } from '../core/engine'
import { place, type Paint } from '../core/mesher'
import { beam, restOn, rollOver, rows, strikeable } from './parts'

// The name. The ball drops out of the top of the window onto the O, bounces along OMAR, runs back over
// IBRAHIM like a hand down a piano, is caught, and rolls to a gate. The gate is the first scroll.

const FACE: Paint = { color: '#fff1dc', gloss: .5 }

export function hero(m: Stage) {
  const { R, Z, track, W } = m
  const letters = m.letters(m.el('name')!, FACE, Math.min(92, Math.max(40, W * .064)))
  const lines = rows(letters), first = lines[0], wall = m.find('home')

  // Each letter grows out of the wall, and gives a little when it is landed on.
  const grow = letters.map((l, i) => m.spring(m.still ? 1 : .015, 70, 10.5, value => { l.part.scale.z = Math.max(.012, value) }))
  const strike = strikeable(m, letters)
  let clock = 0
  m.tick(wall.top + 200, wall.bottom, dt => {
    if (grow[grow.length - 1].target === 1) return
    clock += dt
    grow.forEach((spring, i) => { if (clock > .12 + i * .05) spring.target = 1 })
    return true
  })
  // OMAR: one bounce to a letter.
  const start = first[0].x + first[0].w * .5
  track.start(start, R * 3 + 60, Z)
  first.forEach((l, i) => {
    const x = i === 0 ? start : l.x + l.w * (l.char === 'R' ? .42 : .5)
    track.hop(x, restOn(first, x, R), Z, i === 0 ? 0 : l.size * .2, i === 0 ? 1.5 : 1.25)
    track.on(strike(l, i === 0 ? 13 : 9, x - l.x - l.w / 2))
  })

  // The rest of the name: over the edge, and rolling across the tops.
  const way = rollOver(m, lines.slice(1), -1, strike)

  // Caught at the bottom, and along to the gate.
  const run = m.find('run'), foot = track.end, sign = way // the way it goes now
  const lip = sign > 0 ? Math.max(-W / 2 + R + 6, foot.x - R * 2.4) : Math.min(W / 2 - R - 6, foot.x + R * 2.4)
  const gate = m.find('gate'), gx = gate.cx, gy = gate.cy
  track.hop(lip, run.top + R * .6, Z, R * .3, 1.1)
  m.rail([[lip, run.top + R * .6, Z], [lip, run.top - run.h * .55, Z], [lip + sign * R * 4, run.top - run.h * .68, Z], [gx - sign * R * .2, gy, Z]], { up: sign > 0 ? 1 : -1, round: R * 3.4 })
  track.on((_, speed) => { if (speed) m.play('click', 0, 1, .6) })
  m.home = track.u

  // The gate: a lever on a pin, held shut until the page moves.
  const arm = m.part(gx + sign * R * 1.5, gy + R * 1.9, Z, s => {
    s.rod([0, 0, -Z], [0, 0, R * .9], R * .2, STEEL, 14)
    s.box(R * .62, R * 4, R * 1.5, { color: '#1c1718', gloss: .7 }, place(0, -R * 1.5, 0), R * .3)
    s.disc(0, 0, R * .75, R * .52, R * .25, { color: '#ffc53d', gloss: .8 }, 32)
    s.ball(0, R * 1.0, 0, R * .5, { color: '#ffc53d', gloss: .85 })
  })
  const swing = m.spring(0, 90, 7, value => { arm.rotation.z = value })
  track.on(forward => {
    swing.target = forward ? sign * 1.15 : 0
    swing.velocity += forward ? sign * 6 : -sign * 4
    m.play('click', 0, 1, .6)
  }, -2)

  // Down through the floor.
  const floor = wall.bottom, drop = gx + sign * R * 2.6
  track.hop(drop, gy - R * 2.6, Z, 0, 1)
  beam(m, floor, drop, { color: '#ff9fc6', gloss: .45 })
  track.hop(drop, floor - R * 2, Z, 0, .9)
}
