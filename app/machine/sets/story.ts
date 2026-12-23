import { CREAM, STEEL, type Stage } from '../core/engine'
import { place, roundRect, type V3 } from '../core/mesher'
import { emblems, palette } from './emblems'
import { beam, brink, catcher, playTitle } from './parts'

// Switchbacks: one run of rail over each floor of roles. Over every role hangs a sign with the month it
// began, and the ball has to push past it; the thing standing for that place turns round to look.

export function story(m: Stage) {
  const { R, Z, track } = m
  playTitle(m, m.el('title-story')!, palette.COBALT, -1, 3)

  const floors = m.els('floor'), side = brink(m)
  let way: 1 | -1 = 1
  floors.forEach((floor, f) => {
    const ramp = m.box(floor.querySelector('[data-m="ramp"]')!), last = f === floors.length - 1
    const y0 = ramp.top - ramp.h * .32, y1 = ramp.top - ramp.h * .52
    const end = way * (m.W / 2 - R * (m.mobile ? 4.5 : 5.4))
    // On a phone the floor is one column, so its second role hangs its sign on the same rail.
    const path = catcher(m, -way * side, y0, way, [[end, y1, Z]])
    const from = track.samples.length - path.length

    const cells = [...floor.querySelectorAll<HTMLElement>('[data-m="emblem"]')]
    cells.forEach((cell, i) => {
      const box = m.box(cell), scale = box.w / 104, name = cell.dataset.role!, tall = box.cy
      const emblem = m.part(box.cx, tall, 0, s => emblems[name](s), box.w)
      emblem.scale.setScalar(scale)
      const turn = m.spring(0, 46, 6.5, value => { emblem.rotation.y = value; emblem.position.z = Math.abs(Math.sin(value)) * 46 * scale })
      const hop = m.spring(0, 170, 9, value => { emblem.position.y = tall + value })

      const hang = m.mobile ? -m.W * .16 + i * m.W * .34 : box.cx + box.w * .1
      let at = track.samples[from]
      for (let k = from; k < track.samples.length; k++) if (Math.abs(track.samples[k].x - hang) < Math.abs(at.x - hang)) at = track.samples[k]
      const w = R * 4.1, h = R * 1.5, top = R * 3.3, paint = [palette.TOMATO, palette.MARIGOLD, palette.LEAF][(f * 2 + i) % 3]
      // The bar it hangs from.
      const bar = m.solid(at.y + top)
      bar.rod([at.x, at.y + top, 0], [at.x, at.y + top, Z + R * 1.3], R * .13, STEEL)
      bar.disc(at.x, at.y + top, 0, R * .5, R * .2, STEEL, 24)
      bar.ball(at.x, at.y + top, Z + R * 1.3, R * .24, paint)
      const sign = m.part(at.x, at.y + top, Z, s => {
        for (const x of [-w * .36, w * .36]) s.rod([0, 0, 0], [x, -top + h * 1.12 + R * .5, 0], R * .06, STEEL, 6)
        s.slab(roundRect(w, h, R * .28), R * .34, paint, place(0, -top + h * .5 + R * .62, -R * .17), 2)
        s.text(cell.dataset.sign!, 0, -top + R * .62 + h * .5 - R * .3, R * .17, R * .82, R * .12, paint === palette.MARIGOLD ? { color: '#1c1213' } : CREAM, 'center')
      }, 160)
      const swing = m.spring(0, 38, 2.6, value => { sign.rotation.z = value })
      track.triggers.push({ u: at.u - R, fire: (forward, speed) => {
        const push = (forward ? 1 : -1) * way * Math.min(8, 3 + speed / 260)
        swing.velocity += push
        turn.target += Math.PI * 2 * (forward ? 1 : -1)
        hop.velocity += 260
        if (speed) m.play('click', f, .8, at.x / m.W * 1.6)
      } })
    })

    if (last) return
    way = way > 0 ? -1 : 1
  })

  // The last run empties through the floor into the next room, on the left, over the W.
  const exit = m.find('story-exit'), hole = -m.W / 2 + (m.mobile ? R * 4 : m.find('title-work').x0 + m.W / 2 + R * 2.2)
  way = way > 0 ? -1 : 1
  const y = exit.top - exit.h * .28
  const points: V3[] = [[hole + (hole > 0 ? -1 : 1) * R * 3, y - exit.h * .16, Z]]
  if (way < 0) catcher(m, side, y, -1, points)
  else {
    // It is already on the left: straight down.
    track.hop(hole, y, Z, 0, 1)
  }
  track.hop(hole, exit.bottom + R * 2, Z, 0, 1)
  beam(m, exit.bottom, hole, { color: '#f9b72e', gloss: .45 })
  track.hop(hole, exit.bottom - R * 2, Z, 0, .9)
}
