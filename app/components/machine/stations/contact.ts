import * as THREE from 'three'
import type { Bench } from '../engine'
import { pipe, rails } from '../fittings'
import { ASCENT, CAP, box, lacquer, letter, mesh, pop, screw } from '../kit'
import { Marbles } from '../marbles'

// What it was all for. The ball lands on a plunger, HELLO stands up, and the ball takes a bow across the
// top of it before dropping in with all the others.

export function contact(bench: Bench) {
  const { track, parent, weld, R, sound, find, all, small } = bench
  const wall = find('contact-top'), knob = find('plunger'), z = R * 2.7

  const px = Math.min(bench.width - R * 1.9, Math.max(track.here.x + R * 1.6, R * 2))
  track.hop([px, wall.y - R * 3.4, R * 2.6], 0); track.mark(() => sound.play('clack'))
  pipe(bench, px, wall.y - R * 3.4, wall.y + R * 3, 'cobalt', 'bone')
  track.hop([px, wall.y + R * 3], 0, true)
  const lead = find('contact-lead')
  track.hop([Math.min(px, lead.r - R), lead.y - R], 0); track.mark(() => sound.play('clack'))
  rails(bench, track.roll([[knob.cx + R * 3.4, lead.y + R * 1.7]], { from: 320, to: 820 }), 'bone')

  /* the plunger */
  const w = Math.min(knob.w, R * 6.4), press = bench.spring(0, 260, 12), cap = new THREE.Group()
  const dome = mesh(new THREE.SphereGeometry(w * .42, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .62, 1), lacquer('yellow')), stem = mesh(new THREE.CylinderGeometry(w * .42, w * .42, R * 1.5, 40), lacquer('yellow'))
  stem.position.y = -R * .75; cap.add(dome, stem); cap.position.set(knob.cx, 0, z); parent.add(cap)
  weld.add(new THREE.CylinderGeometry(w * .54, w * .58, R * 1.7, 44), 'ink', knob.cx, knob.b - R * .85, z)
  weld.add(new THREE.CylinderGeometry(w * .56, w * .56, R * .3, 44), 'bone', knob.cx, knob.b - R * 1.75, z)
  const seat = knob.b - R * 3.1, crown = seat - w * .26

  /* the letters, lying down until they are wanted */
  const letters = all('hello').map(({ el, box: at }, i) => {
    const character = el.textContent!, size = at.h / 1.448, baseline = at.y + ASCENT * size, depth = Math.max(26, size * .2)
    const hinge = new THREE.Group(), body = mesh(letter(character, size, depth, Math.max(2, size * .016)), lacquer('pink'))
    body.position.set(-at.w / 2, 0, 0); hinge.add(body); hinge.position.set(at.cx, -baseline, 6); parent.add(hinge)
    weld.add(box(at.w - 6, R * .32, 12, 2), 'ink', at.cx, baseline + R * .16, 9)
    return { hinge, at, size, baseline, sink: bench.spring(0, 340, 11), home: -baseline, note: [0, 4, 7, 12, 16][i], x: at.x + at.w * (character === 'L' ? .3 : .5), y: baseline - (CAP + (character === 'O' ? .016 : 0)) * size - R }
  })
  const ledge = letters[0].baseline, from = Math.min(knob.x, letters[0].at.x) - R * .4, to = letters[letters.length - 1].at.r + R * .6, deep = R * 5.4
  weld.add(box(to - from, R * .85, deep, 5), 'bone', (from + to) / 2, ledge + R * .72, deep / 2)
  for (const k of small ? [.12, .88] : [.06, .5, .94]) { const x = from + (to - from) * k; weld.add(box(R, R * 2.5, deep * .74, 4), 'yellow', x, ledge + R * 2.2, deep * .37); screw(weld, x, ledge + R * 2.6, deep * .74, R * .25) }
  weld.add(box(knob.w * .9, Math.max(1, ledge - knob.b + R * .3), deep * .9, 3), 'ink', knob.cx, (knob.b + ledge) / 2, deep * .45)

  track.hop([knob.cx, crown - R, z], 0)
  const pressed = track.mark(direction => { press.kick(direction * 13); sound.play('thud') })
  track.hop([knob.cx, crown - R + R * .5, z], R * 6.4)
  track.mark(direction => { press.kick(direction * 7); sound.play('thud', 0, .5) })
  letters.forEach((l, i) => {
    track.hop([l.x, l.y, R * 1.9], R * (i ? 2.2 : 3.4))
    track.mark(direction => { l.sink.kick(direction * 13); sound.play('bar', l.note) })
  })
  bench.station({
    name: 'hello',
    press: (x, y) => { const l = letters.find(l => x > l.at.x && x < l.at.r && y > l.y + R && y < l.baseline); if (l) { l.sink.kick(16); sound.play('bar', l.note) } return Boolean(l) },
    update: ({ time }) => {
      cap.position.y = -seat - Math.max(-.2, press.value) * R * 1.1
      letters.forEach((l, i) => {
        const up = pop(pressed + .04 + i * .1, pressed + .85 + i * .1, time)
        l.hinge.rotation.x = (1 - up) * Math.PI * .49
        l.hinge.position.y = l.home - l.sink.value * R * .5
        l.hinge.scale.z = Math.max(.12, Math.min(1, up))
      })
    },
  })

  /* down the side, and in with the rest */
  const pit = find('pit'), last = letters[letters.length - 1], drop = Math.min(bench.width - R * 2, last.at.r + R * (small ? .9 : 2.9)), r = R * (small ? 1 : 1.12)
  const mouth = ledge + R * 4.4, end = pit.y + R * 1.5
  track.hop([drop, mouth, z], R * 1.6); track.mark(() => sound.play('clack'))
  pipe(bench, drop, mouth, end, 'yellow', 'bone')
  track.hop([drop, end], 0, true)
  const pile = new Marbles(bench, small ? 46 : 110, r, r + 8, .42)
  pile.floor = pit.b; pile.left = 0; pile.right = bench.width
  track.hop([drop - R * 1.4, pit.b - R, r * 2 + R + 10], 0)
  track.mark(() => { sound.play('thud', 0, .6); pile.finger = { x: drop - R * 1.4, y: pit.b - R, r: R * 3 }; pile.rouse(); setTimeout(() => { pile.finger = null; bench.wake() }, 90) })
  track.hop([drop - R * 5, pit.b - R], R * 3); track.mark(() => sound.play('clack', 0, .5))
  track.roll([[Math.max(R * 3, drop - R * 13), pit.b - R]], { from: 260, to: 40 })

  // The floor of the pit is the top of the skirting.
  weld.add(box(bench.width + 60, R * 1.1, r * 4 + 20, 3), 'bone', bench.width / 2, pit.b + R * .55, r * 2 + 10)

  let poured = 0, wait = 0
  const canvas = pile.mesh
  const onMove = (event: PointerEvent) => {
    const page = document.querySelector('[data-page]')!.getBoundingClientRect(), x = event.clientX - page.left, y = event.clientY - page.top
    const inside = !bench.reduced && y > pit.y - R * 4 && y < pit.b + R * 2
    if (inside) { pile.finger = { x, y, r: R * 2.6 }; bench.wake() } else if (pile.finger) pile.finger = null
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  if (bench.reduced) {
    // Already fallen: one tidy row.
    for (let i = 0; i < Math.floor(bench.width / (r * 2.2)); i++) pile.add(r * 1.1 + i * r * 2.2, pit.b - r)
    for (let i = 0; i < 40; i++) pile.step(.03)
  }
  bench.station({
    name: 'pit',
    dispose: () => window.removeEventListener('pointermove', onMove),
    update: ({ dt, time, bottom, top }) => {
      canvas.visible = bottom > pit.y - 200 && poured + (bench.reduced ? 1 : 0) > 0
      if (bottom <= pit.y - 200 || top < -1e8 || bottom > 1e8) return
      const total = small ? 46 : 110
      if (!bench.reduced && time > pressed && poured < total) {
        wait -= dt
        while (wait <= 0 && poured < total) { wait += .016; poured++; pile.add(bench.width * (.05 + .9 * Math.random()), pit.y - R * 3 - Math.random() * 200, (Math.random() - .5) * 200, 100) }
      }
      return pile.step(dt) || poured < total && time > pressed
    },
  })
}
