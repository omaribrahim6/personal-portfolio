import * as THREE from 'three'
import type { Bench, Spring } from '../engine'
import { bumper, pipe, rails } from '../fittings'
import { ASCENT, CAP, box, lacquer, letter, mesh, screw } from '../kit'

// The name. Each letter is a block on two hidden springs: the ball lands on it, it gives, and it sounds.

/** Where on each letter the ball lands, as a fraction of its width. */
const LAND: Record<string, number> = { O: .5, M: .2, A: .5, R: .42, I: .5, B: .42, H: .8 }
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]

export function hero(bench: Bench) {
  const { track, parent, R, weld, sound, find, all, reduced } = bench
  const z = track.here.z
  const letters = all('letter').map(({ el, box: at }, index) => {
    const character = el.textContent!, size = at.h / 1.448, baseline = at.y + ASCENT * size, line = el.dataset.line!
    const depth = Math.max(34, size * .27)
    const group = new THREE.Group(), body = mesh(letter(character, size, depth, Math.max(2, size * .018)), lacquer('pink'))
    // Hung from its middle, so that it can tip.
    group.position.set(at.cx, -(baseline - (CAP * size) / 2), 0)
    body.position.set(-at.w / 2, -(CAP * size) / 2, 5)
    group.add(body)
    parent.add(group)
    const back = line === 'last' && character === 'M' ? .8 : LAND[character]
    return {
      character, size, baseline, line, at, group, home: group.position.clone(),
      press: bench.spring(0, 340, 11) as Spring, tip: bench.spring(0, 260, 10) as Spring,
      arrive: bench.spring(reduced ? 0 : 1, 120, 15) as Spring, delay: index * .055,
      x: at.x + at.w * back, y: baseline - (CAP + (character === 'O' ? .016 : 0)) * size - R, note: SCALE[index],
    }
  })
  const first = letters.filter(l => l.line === 'first'), last = letters.filter(l => l.line === 'last').reverse()

  // They fly in from in front of the page and slam onto the wall, one after another.
  let begun = 0
  bench.station({
    name: 'hero',
    update: ({ now }) => {
      begun ||= now
      let busy = false
      for (const l of letters) {
        if (l.arrive.target === 1) {
          if (now - begun > l.delay * 1000 + 120) { l.arrive.target = 0; l.arrive.velocity = -2 } else busy = true
        }
        const away = l.arrive.value
        l.group.visible = away < .999
        l.group.position.set(l.home.x, l.home.y - l.press.value * R * .5 + away * 40, Math.max(-3, away * 620))
        l.group.rotation.set(-l.press.value * .05 + away * .7, 0, l.tip.value * .05 + away * .25)
      }
      return busy
    },
    press: (x, y) => {
      const l = letters.find(l => x > l.at.x && x < l.at.r && y > l.y + R && y < l.baseline)
      if (!l) return false
      l.press.kick(16); l.tip.kick((x - l.at.cx) / l.at.w * -14); sound.play('bar', l.note)
      return true
    },
  })

  const land = (l: (typeof letters)[number], from: number) => track.mark(direction => {
    l.press.kick(15); l.tip.kick((l.x - l.at.cx) / l.at.w * -9 * direction * Math.sign(from || 1)); sound.play('bar', l.note)
  })

  // Off a short rail, onto the O, and across the tops of the letters.
  const o = first[0], start = track.here.clone()
  rails(bench, track.roll([[Math.min(o.x - R * 1.4, start.x + R * 7), start.y + R * .9]], { from: 60, to: 300 }), 'bone', { first: 30, every: 90 })
  // The gate that was holding it.
  const gate = bench.spring(0, 160, 14)
  const arm = new THREE.Group(), bar = mesh(box(5, R * 2.6, R * 2, 2), lacquer('yellow'))
  bar.position.y = -R * 1.1; arm.add(bar); arm.position.set(start.x + R * 1.25, -(start.y - R * 1.7), z); parent.add(arm)
  weld.add(box(R * .8, R * .8, z + R * 1.1, 3), 'yellow', start.x + R * 1.25, start.y - R * 1.7, (z + R * 1.1) / 2)
  screw(weld, start.x + R * 1.25, start.y - R * 1.7, z + R * 1.1, R * .26)
  bench.station({ name: 'gate', update: ({ time }) => { gate.target = time > .01 ? 1 : 0; arm.rotation.z = gate.value * 1.9 } })

  track.hop([o.x, o.y, z * .92], 0); land(o, 1)
  for (const l of first.slice(1)) { track.hop([l.x, l.y], R * 2.6); land(l, 1) }

  // Down the side of the R, along under the words, off the stop at the end and back over IBRAHIM.
  const r = first[first.length - 1], m = last[0], rail = find('underline')
  const stop = Math.min(bench.width - R * 1.6, m.at.r + R * 1.4)
  track.hop([r.at.r + R * 2.6, rail.y - R, z], R * 1.2)
  track.mark(() => sound.play('clack'))
  rails(bench, track.roll([[rail.r - R * 3, rail.y - R * .1]], { from: 420, to: 620 }), 'bone')
  const hit = bumper(bench, stop + R * .4, rail.y + R * 2.2, 'yellow')
  track.hop([stop - R * 1.6, rail.y + R * 1.9], 0)
  track.mark(direction => { hit(direction); sound.play('wood', 4) })
  track.hop([m.x, m.y, z * .92], R * .1); land(m, -1)
  for (const l of last.slice(1)) { track.hop([l.x, l.y], R * 1.5); land(l, -1) }

  // Off the end, down the margin and through the floor.
  const floor = find('home-end'), x = Math.max(R * 2.35, last[last.length - 1].at.x - R * 1.9)
  track.hop([x, floor.b - R * 4.6, z], R * .7)
  track.mark(() => sound.play('clack'))
  pipe(bench, x, floor.b - R * 4.6, floor.b + R * 2.6, 'yellow', 'bone')
  track.hop([x, floor.b + R * 2.6], 0, true)
}
