import * as THREE from 'three'
import type { Bench } from '../engine'
import { bumper, pipe, rails } from '../fittings'
import { box, faces, mesh, paint, print, screw } from '../kit'

// One of those billboards made of three-sided slats. The ball runs along the top and turns the question
// into a query; it comes back along the bottom and turns the query into an answer.

const QUESTION = ['Which clubs', 'grew the most', 'this year?']
const QUERY = ['SELECT club, COUNT(*) AS joined', 'FROM members WHERE year = 2026', 'GROUP BY club', 'ORDER BY joined DESC;']

export function queryforge(bench: Bench) {
  const { track, parent, weld, R, sound, find } = bench
  const s = find('queryforge'), wall = find('queryforge-top'), face = faces()
  const slats = bench.small ? 16 : 30, frame = R * 1.1
  const w = (s.w - frame * 2) / slats, h = s.h - frame * 2, inner = s.w - frame * 2, radius = w / (2 * Math.sqrt(3)), centre = radius + 8

  const texture = (draw: (c: CanvasRenderingContext2D, W: number, H: number) => void) => new THREE.MeshPhysicalMaterial({ map: print(inner, h, draw, bench.small ? 2.4 : 1.5), roughness: .5, clearcoat: .35, clearcoatRoughness: .2 })
  const fit = (c: CanvasRenderingContext2D, lines: string[], font: (size: number) => string, W: number, H: number, lead: number) => {
    let size = H / (lines.length * lead)
    c.font = font(size)
    const widest = Math.max(...lines.map(line => c.measureText(line).width))
    size = Math.min(size, (size * W) / widest)
    c.font = font(size)
    return size
  }
  const sides = [
    texture((c, W, H) => {
      c.fillStyle = paint.tomato; c.fillRect(0, 0, W, H); c.fillStyle = paint.bone
      const size = fit(c, QUESTION, px => `${px}px ${face.display}`, W * .92, H * .84, .95)
      QUESTION.forEach((line, i) => c.fillText(line, W * .04, H / 2 + (i - 1) * size * .95 + size * .32))
    }),
    texture((c, W, H) => {
      c.fillStyle = paint.ink; c.fillRect(0, 0, W, H)
      const size = fit(c, QUERY, px => `600 ${px}px ui-monospace, 'DejaVu Sans Mono', Menlo, Consolas, monospace`, W * .9, H * .84, 1.22)
      QUERY.forEach((line, i) => {
        let x = W * .045
        for (const part of line.split(/(\s+)/)) {
          c.fillStyle = /^(SELECT|FROM|WHERE|GROUP|ORDER|BY|AS|DESC;)$/.test(part) ? paint.yellow : /COUNT|2026/.test(part) ? paint.pink : paint.bone
          c.fillText(part, x, H / 2 + (i - (QUERY.length - 1) / 2) * size * 1.22 + size * .34); x += c.measureText(part).width
        }
      })
    }),
    texture((c, W, H) => {
      c.fillStyle = paint.yellow; c.fillRect(0, 0, W, H); c.fillStyle = paint.ink
      const big = Math.min(H * .86, W * .3)
      c.font = `${big}px ${face.display}`; c.fillText('98%', W * .035, H / 2 + big * .37)
      const x = W * .07 + c.measureText('98%').width, small = Math.min(H * .13, (W - x) * .1)
      c.font = `600 ${small}px ${face.text}`
      ;['right, over 172 test', 'questions, including', 'the ones written', 'to trip it up'].forEach((line, i) => c.fillText(line, x, H / 2 + (i - 1.5) * small * 1.18 + small * .35))
    }),
  ]

  // The frame.
  const deep = R * 1.7
  for (const [x, y, fw, fh] of [[s.cx, s.y + frame / 2, s.w, frame], [s.cx, s.b - frame / 2, s.w, frame], [s.x + frame / 2, s.cy, frame, s.h], [s.r - frame / 2, s.cy, frame, s.h]]) weld.add(box(fw, fh, deep, 5), 'cobalt', x, y, deep / 2)
  weld.add(box(s.w - 4, s.h - 4, 3, 2), 'ink', s.cx, s.cy, 1.5)
  for (const x of [s.x + frame / 2, s.cx, s.r - frame / 2]) for (const y of [s.y + frame / 2, s.b - frame / 2]) screw(weld, x, y, deep, R * .3)

  // Each slat is three planes, each showing its strip of one of the three pictures.
  const parts = Array.from({ length: slats }, (_, i) => {
    const slat = new THREE.Group()
    slat.position.set(s.x + frame + w * (i + .5), -s.cy, centre)
    sides.forEach((material, k) => {
      const plane = new THREE.PlaneGeometry(w - .8, h - 4), uv = plane.getAttribute('uv')
      for (let v = 0; v < uv.count; v++) uv.setX(v, (i + uv.getX(v)) / slats)
      plane.translate(0, 0, radius).rotateY((k * Math.PI * 2) / 3)
      const side = mesh(plane, material); side.userData.own = true; slat.add(side)
    })
    parent.add(slat)
    return { slat, x: slat.position.x, turned: 0, clicked: 0 }
  })

  const px = Math.max(R * 1.8, track.here.x - R * 2.4)
  track.hop([px, wall.y - R * 4.4, R * 2.6], 0); track.mark(() => sound.play('clack'))
  pipe(bench, px, wall.y - R * 4.4, wall.y + R * 3, 'tomato', 'ink')
  track.hop([px, wall.y + R * 3], 0, true)

  const z = R * 2.6, y1 = s.y - R * 2.4, y2 = s.b + R * 2.2
  track.hop([s.x + R * .6, y1 - R * .3, z], R * .3); track.mark(() => sound.play('clack'))
  const out = track.length
  const there = track.roll([[s.r - R * .6, y1 + R * 1.1]], { from: 380, to: 760 })
  const turned = track.length
  rails(bench, there, 'ink')
  const stop = Math.min(bench.width - R * 1.5, s.r + R * 2.4), hit = bumper(bench, stop, y1 + R * 3.4, 'tomato')
  track.hop([stop - R * 1.5, y1 + R * 3], 0); track.mark(d => { hit(d); sound.play('wood', 7) })
  track.hop([s.r + R * 1.1, y2 - R * .4], 0); track.mark(() => sound.play('clack'))
  const back = track.length
  const home = track.roll([[s.x + R * 1.4, y2 + R * 1.1]], { from: 420, to: 760 })
  const done = track.length
  rails(bench, home, 'ink')

  bench.station({
    name: 'queryforge',
    update: ({ time, top, bottom, dt }) => {
      if (bottom < s.y - 300 || top > s.b + 300) return
      const p1 = (time - out) / (turned - out), p2 = (time - back) / (done - back)
      let busy = false
      for (const [i, part] of parts.entries()) {
        const f = (i + .5) / slats, want = (p1 > f * .96 ? 1 : 0) + (p2 > (1 - f) * .96 ? 1 : 0)
        const gap = want - part.turned
        if (Math.abs(gap) > .001) {
          if (part.clicked !== want) { part.clicked = want; sound.play('flap', 0, .35) }
          part.turned += gap * (1 - Math.exp(-dt * (bench.reduced ? 99 : 8))); busy = true
        } else part.turned = want
        part.slat.rotation.y = -part.turned * (Math.PI * 2) / 3
      }
      return busy
    },
  })

  const lead = find('queryforge-lead')
  track.hop([s.x - R * .4, lead.y - R, z], 0); track.mark(() => sound.play('clack'))
  rails(bench, track.roll([[lead.r - R * 3, lead.y + R * 2]], { from: 300, to: 760 }), 'ink')
}
