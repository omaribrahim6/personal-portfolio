import type { Bench } from '../engine'
import { bumper, rails } from '../fittings'
import { box, type Paint } from '../kit'

// One ramp for every job. The sleepers under a ramp are months, and the tall bright ones are the months it lasted.

export function story(bench: Bench) {
  const { track, R, weld, sound, all, find } = bench
  const ramps = all('ramp').map(({ el, box: at }) => ({
    at, plate: el.parentElement!.querySelector<HTMLElement>('[data-plate]')!, from: Number(el.dataset.from), to: Number(el.dataset.to), months: Number(el.dataset.months), paint: el.dataset.paint as Paint,
  }))
  const lead = find('story-lead')

  // Out of the pipe, and along under the heading to the top of the first ramp.
  const first = ramps[0].at
  track.hop([track.here.x, lead.y - R], 0)
  track.mark(() => sound.play('clack'))
  const entry = bench.small ? first.r - R * 1.4 : first.r - R * 1.4
  rails(bench, track.roll([[track.here.x + R * 3, lead.y - R * .8], [entry - R * 2.2, lead.y + R * 1.6]], { from: 300, to: 620 }), 'bone')

  ramps.forEach((ramp, i) => {
    const { at } = ramp, left = i % 2 === 0, way = left ? -1 : 1
    const near = left ? at.x + R : at.r - R, far = left ? at.r - R : at.x + R
    const y0 = at.y - R, y1 = at.b - R - 12
    track.hop([far, y0], i ? 0 : R * .6)
    track.mark(() => sound.play('clack', 0, .7))
    const line = track.roll([[near - way * R * 3.1, y1]], { from: 260, to: 560 })
    rails(bench, line, 'bone', { first: 50, every: Math.max(150, (at.w - R * 7) / 2) })

    const stop = bumper(bench, near + way * R * .5, y1 + R * 1.1, ramp.paint)
    const swing = bench.spring(0, 60, 3.4)
    track.hop([near - way * R * 1.45, y1 + R * 1.05], 0)
    track.mark(direction => { stop(direction); swing.kick(-way * direction * 7); sound.play('wood', [0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 0][i % 11] + 7) })
    if (!bench.reduced) bench.station({ name: 'plate', update: () => { ramp.plate.style.rotate = swing.resting ? '' : `${(swing.value * .9).toFixed(3)}deg` } })

    // The months.
    const step = at.w / ramp.months, w = Math.max(2.5, step * .56)
    for (let k = 0; k < ramp.months; k++) {
      const on = k >= ramp.from && k <= ramp.to, x = at.x + (k + .5) * step, h = on ? 22 : 5, d = on ? R * 2.6 : R * .7
      weld.add(box(w, h, d, 1.6), on ? ramp.paint : 'green', x, at.b + R * 1.5 + (on ? 0 : 8), d / 2)
    }
  })
}
