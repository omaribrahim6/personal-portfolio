import { STEEL, type Stage } from '../core/engine'
import { type Paint } from '../core/mesher'
import { palette } from './emblems'
import { beam, brink, catcher, playTitle } from './parts'

// A xylophone. Every tool is a bar, every bar has a note, and the longer ones are lower. The ones with a
// receipt are lacquered; the few without are bare wood.

const WOOD: Paint = { color: '#e2bd87', gloss: .18 }

export function toolkit(m: Stage) {
  const { R, Z, track, W } = m, { TOMATO, COBALT, MARIGOLD, LEAF, LILAC, PINK } = palette
  playTitle(m, m.el('title-tools')!, TOMATO, -1, 4)
  const coats = [TOMATO, COBALT, LILAC, LEAF, MARIGOLD, PINK]
  let count = 0

  for (const group of m.els('group')) {
    const bars = [...group.querySelectorAll<HTMLElement>('[data-m="bar"]')].map(el => ({ el, box: m.box(el), button: el.parentElement!.querySelector('button')! }))
    // Down the flight, whichever way it runs. In rows on a phone: across one, back along the next.
    const lines: (typeof bars)[] = []
    if (m.mobile) for (const bar of bars) { const line = lines.find(l => Math.abs(l[0].box.top - bar.box.top) < 8); if (line) line.push(bar); else lines.push([bar]) }
    const order = m.mobile ? lines.flatMap((line, i) => i % 2 ? [...line].reverse() : line) : [...bars].sort((a, b) => b.box.top - a.box.top)

    order.forEach(({ el, box, button }, i) => {
      const has = el.dataset.has === 'true', paint = has ? coats[(Number(el.dataset.group) * 2 + i) % coats.length] : WOOD
      const w = box.w, h = box.h, deep = Z * 1.6, y = box.cy
      const s = m.solid(y)
      for (const x of [-.34, .34]) s.rod([box.cx + x * w, y - h * .5, 0], [box.cx + x * w, y - h * .5, deep * .9], h * .16, STEEL, 10)
      const bar = m.part(box.cx, y, 0, g => {
        g.box(w, h * .72, deep, paint, undefined, 5)
        for (const x of [-.34, .34]) g.disc(x * w, 0, deep / 2, h * .13, 3, STEEL, 20)
      }, 120)
      bar.mesh.position.z = deep / 2 + 4
      const sag = m.spring(0, 420, 14, value => { bar.position.y = y - value; bar.rotation.z = value * .004 })
      const ring = (speed: number) => {
        sag.velocity += 260
        if (!speed) return
        m.play('key', 4 + (count % 14), .8, box.cx / W * 1.6)
        m.ring(box.cx, y, .5)
      }
      const at = count++
      track.hop(box.cx, y + h * .36 + R, Z, i ? R * 1.5 : 0, 1.05)
      track.on((_, speed) => { if (speed) { m.play('key', 4 + at % 12, .8, box.cx / W * 1.6); m.ring(box.cx, y, .4) } sag.velocity += 260 })
      m.listen(button, 'pointerenter', () => ring(0))
      m.listen(button, 'click', () => ring(1))
    })
  }

  const exit = m.find('skills'), hole = brink(m) - R * 2, y = exit.bottom + R * 3
  if (track.end.x > hole - R * 3) track.hop(hole, exit.bottom + R * .4, Z, 0, 1)
  else {
    catcher(m, -brink(m), y + R * 2, 1, [[hole - R * 2.6, y, Z]])
    track.hop(hole, exit.bottom + R * .4, Z, 0, 1)
  }
  beam(m, exit.bottom, hole, { color: '#a9dcfb', gloss: .5 })
  track.hop(hole, exit.bottom - R * 2.4, Z, 0, .9)
}
