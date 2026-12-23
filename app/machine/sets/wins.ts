import { BRASS, STEEL, type Stage } from '../core/engine'
import { place, textWidth } from '../core/mesher'
import { palette } from './emblems'
import { beam, brink, catcher, playTitle } from './parts'

// Twelve gongs, one to a win, and the ball falls through all of them. Each is tuned a step above the last.

export function wins(m: Stage) {
  const { R, Z, track, W } = m
  playTitle(m, m.el('title-wins')!, BRASS, 1, 6)

  m.els('gong').forEach((el, i) => {
    const box = m.box(el), left = box.cx < 0, r = box.w * .43, cy = box.cy - R * .4, high = cy + r + Math.max(26, r * .55)
    // On a phone the two columns are one, and the gongs swap sides instead.
    const lean = m.mobile ? (left ? .35 : -.35) : left ? .5 : -.5
    const s = m.solid(high)
    for (const x of [-1, 1]) {
      s.rod([box.cx + x * r * .56, high, 0], [box.cx + x * r * .56, high, Z], R * .13, STEEL)
      s.disc(box.cx + x * r * .56, high, 0, R * .42, R * .18, STEEL, 24)
    }
    const stamp = el.dataset.stamp!, size = Math.min(r * .62, r * 1.3 / textWidth(stamp))
    const gong = m.part(box.cx, high, 0, g => {
      const y = cy - high, deep = R * 1.15
      for (const x of [-1, 1]) g.rod([x * r * .56, 0, Z * .72], [x * r * .56, y + r * .8, Z * .9], R * .075, STEEL, 6)
      g.lathe([[0, 0], [r * .9, 0], [r, deep * .3], [r, deep * .85], [r * .95, deep], [r * .84, deep], [r * .8, deep * .74], [r * .5, deep * .86], [0, deep * .95]], BRASS, place(0, y, Z - deep * .5), 72, .4)
      g.ring(0, y, Z + deep * .3, r * .72, R * .06, BRASS, 64)
      g.text(stamp, 0, y - size * .363, Z + deep * .42, size, R * .3, palette.PLUM, 'center')
    }, r * 2 + 120)
    const swing = m.spring(0, 30, 1.5, value => { gong.rotation.z = value })
    const nod = m.spring(0, 60, 2.2, value => { gong.rotation.x = value })

    const dx = r * lean, x = box.cx + dx, y = cy + Math.sqrt((r + R) ** 2 - dx * dx)
    track.hop(x, y, Z, i ? R * (m.mobile ? 1.2 : 2.6) : 0, 1.1)
    track.on((forward, speed) => {
      swing.velocity += (left ? -1 : 1) * 1.5 * (forward ? 1 : -1)
      nod.velocity += .9
      el.closest('li')!.dataset.struck = 'true'
      if (!speed) return
      m.play('bell', i, .8, x / W * 1.6)
      m.ring(box.cx, cy, 1)
    })
  })

  // Off the last one, and across to the next hole.
  const tools = m.find('title-tools'), exit = m.find('wins-exit'), hole = Math.min(m.mobile ? brink(m) - R : tools.x1 - R, brink(m) - R)
  const y = exit.bottom + R * 3
  catcher(m, -brink(m), y + R * 2, 1, [[hole - R * 2.6, y, Z]])
  track.hop(hole, exit.bottom + R * .4, Z, 0, 1)
  beam(m, exit.bottom, hole, { color: '#d6f3e5', gloss: .5 })
  track.hop(hole, exit.bottom - R * 2.4, Z, 0, .9)
}
