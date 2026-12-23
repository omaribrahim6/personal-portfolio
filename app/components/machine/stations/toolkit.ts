import type { Bench } from '../engine'
import { pipe } from '../fittings'
import { box, disc, lacquer, mesh, screw, type Paint } from '../kit'
import { Marbles } from '../marbles'

// A peg for every tool. The ball picks its way down through them; so will as many more as you care to drop in.

export function toolkit(bench: Bench) {
  const { track, parent, weld, R, sound, find, all } = bench
  const wall = find('toolkit-top'), field = find('pegs'), z = R * 2.7, r = R * .78
  const pegs = all('peg').map(({ el, box: at }, i) => {
    const name = el.dataset.paint as Paint, x = at.cx, y = at.y
    weld.add(disc(r * .62, z + R * .7, 2, 20), 'bone', x, y, 0)
    const cap = mesh(disc(r, R * 1.7, 4, 32), lacquer(name)); cap.position.set(x, -y, z - R * .85); parent.add(cap)
    return { el, x, y, cap, row: Number(el.dataset.row), pulse: bench.spring(0, 380, 12), note: [0, 2, 4, 7, 9][i % 5] + 12 * Math.floor((35 - i) / 18) }
  })
  const tap = (peg: (typeof pegs)[number], strength = 1) => { peg.pulse.kick(13 * strength); sound.play('tick', peg.note, strength) }

  /* the ball */
  const last = Math.max(...pegs.map(p => p.row)), px = field.cx
  track.hop([px, wall.y - R * 4, R * 2.6], R); track.mark(() => sound.play('clack'))
  pipe(bench, px, wall.y - R * 4, wall.y + R * 3, 'yellow', 'bone')
  track.hop([px, wall.y + R * 3], 0, true)
  let at = px
  for (let row = 0; row <= last; row++) {
    const near = pegs.filter(p => p.row === row).sort((a, b) => Math.abs(a.x - at) - Math.abs(b.x - at))
    const peg = near[row % 3 === 2 && near[1] ? 1 : 0], side = row % 2 ? -1 : 1, reach = r + R
    track.hop([peg.x + side * reach * .42, peg.y - reach * .9, z], row ? R * .75 : 0)
    track.mark(direction => { tap(peg); if (direction > 0) peg.el.dispatchEvent(new CustomEvent('machine:peg', { bubbles: true })) })
    at = peg.x + side * reach
  }

  /* the tray at the bottom, sloping to a hole */
  const exit = field.x + field.w * .5, ty = field.b + R * 3, hole = R * 1.9, slope = R * 2.6
  const sides: [number, number, number, number][] = [[field.x - R, ty - slope, exit - hole, ty], [field.r + R, ty - slope, exit + hole, ty]]
  for (const [x1, y1, x2, y2] of sides) {
    const length = Math.hypot(x2 - x1, y2 - y1), angle = Math.atan2(-(y2 - y1), x2 - x1)
    weld.add(box(length, R * .6, z + R * 2, 4), 'tomato', (x1 + x2) / 2, (y1 + y2) / 2 + R * .3, (z + R * 2) / 2, [0, 0, x2 > x1 ? angle : angle + Math.PI])
    weld.add(box(R * .7, R * 3.4, z + R * 2, 4), 'tomato', x1, y1 - R, (z + R * 2) / 2)
    screw(weld, x1, y1 - R * 1.8, z + R * 2, R * .26)
  }
  track.hop([exit - hole - R * 4.4, ty - R - (R * 4.4) * (slope / (exit - hole - field.x)) , z], R * .5); track.mark(() => sound.play('wood', 2))
  track.roll([[exit - hole * .5, ty - R * .9]], { from: 160, to: 320 })

  /* and the rest of them */
  const marbles = new Marbles(bench, 90, R * .62, z, .48)
  marbles.pegs = pegs.map(peg => ({ x: peg.x, y: peg.y, r: r + 1, hit: speed => tap(peg, Math.min(.8, speed / 700)) }))
  marbles.slopes = sides.map(([x1, y1, x2, y2]) => ({ x1, y1, x2, y2 }))
  marbles.left = field.x - R; marbles.right = field.r + R; marbles.drain = ty + R * 5
  const pour = (x: number, y: number) => marbles.add(x + (Math.random() - .5) * R, y, (Math.random() - .5) * 90, 0)
  let queue = 0, wait = 0
  const onDrop = () => { queue = bench.reduced ? 0 : 40; bench.wake() }
  const onPress = (event: Event) => { const peg = pegs.find(p => p.el === event.target); if (peg) tap(peg) }
  document.addEventListener('machine:drop', onDrop)
  document.addEventListener('machine:press', onPress)

  bench.station({
    name: 'toolkit',
    dispose: () => { document.removeEventListener('machine:drop', onDrop); document.removeEventListener('machine:press', onPress) },
    press: (x, y) => {
      if (bench.reduced || x < field.x || x > field.r || y < field.y - R * 5 || y > field.b) return false
      for (let i = 0; i < 3; i++) pour(x, y - i * R * 1.5)
      sound.play('tick', 12)
      return true
    },
    update: ({ dt }) => {
      for (const peg of pegs) { const v = peg.pulse.value; peg.cap.scale.set(1 + v * .3, 1 + v * .3, 1 - v * .18); peg.cap.position.z = z - R * .85 - v * R * .2 }
      if (queue > 0) { wait -= dt; if (wait <= 0) { wait = .035; queue--; pour(field.x + field.w * (.12 + .76 * Math.random()), field.y - R * 4) } }
      return marbles.step(dt) || queue > 0
    },
  })
}
