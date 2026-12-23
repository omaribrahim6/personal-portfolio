import * as THREE from 'three'
import type { Bench } from '../engine'
import { pipe, rails } from '../fittings'
import { Weld, box, faces, lacquer, letter, mesh, paint, pop, print, printed, screw, smooth, type Paint } from '../kit'

// A slide deck, flat on the wall. As the ball reaches each slide it swings up into a step, and whatever
// was drawn on it stands up. By the bottom the deck is a staircase.

type Slide = { title: string; note: string; ground: Paint; ink: Paint; draw: (c: CanvasRenderingContext2D, x: number, y: number, r: number) => void; stand: (w: Weld, r: number) => void }

const slides: Slide[] = [
  {
    title: 'Planets', note: 'Rings are mostly ice', ground: 'plum', ink: 'bone',
    draw: (c, x, y, r) => { c.beginPath(); c.arc(x, y, r * .62, 0, 7); c.fill(); c.lineWidth = r * .13; c.beginPath(); c.ellipse(x, y, r * 1.1, r * .3, -.3, 0, 7); c.stroke() },
    stand: (w, r) => {
      w.add(new THREE.SphereGeometry(r * .72, 32, 20), 'yellow', 0, -r * 1.05, 0)
      w.add(new THREE.TorusGeometry(r * 1.15, r * .1, 10, 48).scale(1, 1, .4), 'pink', 0, -r * 1.05, 0, [1.25, .3, 0])
      w.add(new THREE.CylinderGeometry(2, 2, r * .5, 8), 'ink', 0, -r * .2, 0)
    },
  },
  {
    title: 'Pyramids', note: 'Four faces, one base', ground: 'yellow', ink: 'ink',
    draw: (c, x, y, r) => { c.beginPath(); c.moveTo(x, y - r * .85); c.lineTo(x + r, y + r * .7); c.lineTo(x - r, y + r * .7); c.fill() },
    stand: (w, r) => {
      w.add(new THREE.ConeGeometry(r * 1.2, r * 1.7, 4).rotateY(.5).toNonIndexed(), 'tomato', 0, -r * .85, 0)
      w.add(new THREE.ConeGeometry(r * .5, r * .8, 4).rotateY(.9).toNonIndexed(), 'bone', r * 1.15, -r * .4, r * .3)
    },
  },
  {
    title: 'Averages', note: 'Mean, median, mode', ground: 'tomato', ink: 'bone',
    draw: (c, x, y, r) => { [.5, 1, 1.5, .8].forEach((h, i) => c.fillRect(x - r + i * r * .53, y + r * .75 - h * r, r * .4, h * r)) },
    stand: (w, r) => [.7, 1.3, 2.1, 1].forEach((h, i) => w.add(box(r * .42, r * h, r * .6, 3), (['cobalt', 'yellow', 'pink', 'mint'] as Paint[])[i], (i - 1.5) * r * .56, -r * h / 2, 0)),
  },
  {
    title: 'Cells', note: 'The nucleus runs the place', ground: 'mint', ink: 'ink',
    draw: (c, x, y, r) => { c.lineWidth = r * .16; c.beginPath(); c.arc(x, y, r * .85, 0, 7); c.stroke(); c.beginPath(); c.arc(x + r * .2, y - r * .1, r * .3, 0, 7); c.fill() },
    stand: (w, r) => {
      w.add(new THREE.SphereGeometry(r * .95, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 1, 1), 'pink', 0, 0, 0)
      w.add(new THREE.SphereGeometry(r * .38, 24, 16), 'tomato', r * .1, -r * .95, r * .2)
      for (const a of [.4, 1.7, 3, 4.4, 5.4]) w.add(new THREE.SphereGeometry(r * .15, 14, 10), 'cobalt', Math.cos(a) * r * .8, -r * .72, Math.sin(a) * r * .66)
    },
  },
  {
    title: 'Letters', note: 'O is for opening', ground: 'cobalt', ink: 'bone',
    draw: (c, x, y, r) => { c.lineWidth = r * .42; c.beginPath(); c.ellipse(x, y, r * .5, r * .7, 0, 0, 7); c.stroke() },
    stand: (w, r) => w.add(letter('O', r * 2.5, r * .7, 3), 'yellow', -r * .97, 0, -r * .35),
  },
]

export function clascade(bench: Bench) {
  const { track, parent, weld, R, sound, find } = bench
  const s = find('clascade'), wall = find('clascade-top'), face = faces()
  const n = slides.length, w = Math.min(s.w * (bench.small ? .5 : .285), R * 13.5), h = w * .62, z = R * 3.2
  const x0 = s.x, dx = (s.w - w) / (n - 1), y0 = s.y + R * 5, dy = (s.h - h - R * 7) / (n - 1)

  pipe(bench, track.here.x - R * 2.6, wall.y - R * 4.5, wall.y + R * 3.4, 'yellow', 'bone')
  const px = track.here.x - R * 2.6
  track.hop([px, wall.y - R * 4.5, R * 2.6], 0); track.mark(() => sound.play('clack'))
  track.hop([px, wall.y + R * 3.4], 0, true)

  const steps = slides.map((slide, i) => {
    const x = x0 + dx * i, y = y0 + dy * i, note = [0, 4, 7, 11, 14][i]
    // Where it hung: a tray, with a lip for the hinge.
    weld.add(box(w + 14, h + 14, 5, 4), 'bone', x + w / 2, y + h / 2, 2.5)
    weld.add(box(w, h, 1, 1), '#3f8fe0', x + w / 2, y + h / 2, 5.2)
    for (const a of [.14, .86]) { weld.metalAdd(new THREE.CylinderGeometry(4.5, 4.5, w * .13, 14).rotateZ(Math.PI / 2), x + w * a, y - 1, 9); screw(weld, x + w * a, y - R * .9, 5, R * .24) }

    const hinge = new THREE.Group(); hinge.position.set(x, -y, 9); parent.add(hinge)
    const front = printed(print(w, h, (c, W, H) => {
      const k = W / 240
      c.fillStyle = paint[slide.ground]; c.fillRect(0, 0, W, H)
      c.fillStyle = c.strokeStyle = paint[slide.ink]
      c.font = `${28 * k}px ${face.display}`; c.fillText(slide.title, 14 * k, 36 * k)
      c.font = `500 ${12.5 * k}px ${face.text}`; c.fillText(slide.note, 14 * k, H - 13 * k)
      c.font = `600 ${12.5 * k}px ${face.text}`; c.textAlign = 'right'; c.fillText(String(i + 1), W - 13 * k, H - 13 * k)
      slide.draw(c, W * .7, H * .56, H * .27)
    }, 2.4))
    const side = lacquer('bone'), board = mesh(new THREE.BoxGeometry(w, h, 7).translate(w / 2, -h / 2, 0), [side, side, side, side, front, lacquer(slide.ground)])
    board.userData.own = true; hinge.add(board)

    // What was drawn on it, standing on it.
    const stand = new Weld(), figure = new THREE.Group(); slide.stand(stand, h * .3); stand.build(figure)
    figure.rotation.x = Math.PI / 2; figure.position.set(w * .71, -h * .5, 4); hinge.add(figure)
    return { hinge, figure, x, y, note, landed: 0, dip: bench.spring(0, 300, 12) }
  })

  steps.forEach((step, i) => {
    track.hop([step.x + w * .24, step.y - R - 5, z], i ? R * 2.8 : R * .4)
    step.landed = track.mark(direction => { step.dip.kick(direction * 13); sound.play('bar', step.note) })
    if (i < n - 1) track.hop([step.x + w * .4, step.y - R - 5, z], R * 1.2)
  })
  // Up onto the last one's shoulder and off the end.
  const last = steps[n - 1]

  bench.station({
    name: 'clascade',
    update: ({ time, top, bottom }) => {
      if (bottom < s.y - 500 || top > s.b + 400) return
      steps.forEach((step, i) => {
        const at = step.landed, open = pop(at - .92 + (i ? 0 : .2), at - .1, time)
        step.hinge.rotation.x = -open * Math.PI / 2 + step.dip.value * .12
        const up = pop(at - .3, at + .5, time)
        step.figure.scale.set(.4 + .6 * smooth(at - .3, at, time), Math.max(.001, up), .4 + .6 * smooth(at - .3, at, time))
        step.figure.visible = up > .002
      })
    },
  })

  const lead = find('clascade-lead'), exit = Math.min(last.x + w + R * 2.4, bench.width - R * 2)
  track.hop([exit, lead.y - R, R * 2.6], R * 2.4)
  track.mark(() => sound.play('clack'))
  rails(bench, track.roll([[lead.x + R * 3, lead.y + R * 1.4]], { from: 260, to: 700 }), 'ink')
}
