import { CREAM, type Stage } from '../core/engine'
import { place } from '../core/mesher'
import { palette } from './emblems'
import { brink, confetti, rollOver, rows, strikeable } from './parts'

// The end of the run: over LET'S TALK, along one last rail, and into the cup.

export function contact(m: Stage) {
  const { R, Z, track } = m
  const letters = m.title(m.el('title-contact')!, CREAM, Math.min(92, m.W * .064)), hit = strikeable(m, letters, 5)
  const way = rollOver(m, rows(letters), -1, hit)

  const run = m.find('last-run'), cup = m.find('cup'), x = m.mobile ? cup.x1 - R * 5 : cup.x1 - cup.w * .52, lip = -way * brink(m)
  const top = cup.bottom + cup.h * .56, end = x - way * R * 4.4
  track.hop(lip, run.top - R * 1.2, Z, R * .3, 1.1)
  m.rail([[lip, run.top - R * 1.2, Z], [lip, run.top - run.h * .6, Z], [lip + way * R * 4, run.top - run.h * .7, Z], [end, Math.max(top + R * 4, run.bottom + R * .5), Z]], { up: way, round: R * 3.4 })

  // A cup on a pedestal, exactly its size.
  const s = m.solid(top), tall = top - cup.bottom + 6
  s.box(R * 8, tall, Z * 2, palette.COBALT, place(x, top - tall / 2, Z), 8)
  s.box(R * 9, R * .6, Z * 2.2, palette.MARIGOLD, place(x, cup.bottom, Z * 1.1), 5)
  s.text('HELLO', x, top - tall * .5 - R * .62, Z * 2, R * 1.5, 7, CREAM, 'center')
  const bowl = m.part(x, top, Z, g => g.lathe([[0, 0], [R * 1.1, 0], [R * .5, R * .35], [R * .9, R * .6], [R * 1.75, R * 1.35], [R * 2.1, R * 2.3], [R * 1.9, R * 2.34], [R * 1.5, R * 1.5], [R * .6, R * 1.02], [0, R * .98]], palette.MARIGOLD, place(0, 0, 0, -Math.PI / 2), 56, .7), 160)
  const wobble = m.spring(0, 70, 3.4, value => { bowl.rotation.z = value })
  const burst = confetti(m, x, top + R * 3, Z)
  const rest = top + R * 2.3
  track.hop(x - R * .5, rest + R * .2, Z, R * .6, 1.1)
  track.on((forward, speed) => {
    wobble.velocity += forward ? 2.2 : -1.4
    if (!speed || !forward) return
    burst()
    ;[5, 7, 9, 12].forEach((step, i) => setTimeout(() => m.play('bell', step, .6), i * 90))
  })
  track.hop(x + R * .3, rest + R * .06, Z, R * .5, 1.3).hop(x, rest, Z, R * .12, 1.4)
}
