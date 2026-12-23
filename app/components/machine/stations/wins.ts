import * as THREE from 'three'
import type { Bench } from '../engine'
import { pipe, rails } from '../fittings'
import { box, disc, faces, lacquer, mesh, paint, print, screw, tint, type Paint } from '../kit'

// Twelve tuned bars, one per win. Each one the ball strikes rings, lights its lamp and moves the counter on.

const TUNE = [0, 4, 7, 12, 11, 7, 9, 12, 16, 14, 19, 24]

export function wins(bench: Bench) {
  const { track, parent, weld, R, sound, find, all } = bench
  const wall = find('wins-top'), lead = find('wins-lead'), tower = find('tower')
  const rows = all('win').map(({ el, box: at }) => ({ el, at, name: el.dataset.paint as Paint, lamp: el.querySelector<HTMLElement>('[data-lamp]')! }))

  // In at the right, along under the title, to the head of the tower.
  const px = Math.min(bench.width - R * 1.9, track.here.x + R * 2.8)
  track.hop([px, wall.y - R * 4.2, R * 2.6], 0); track.mark(() => sound.play('clack'))
  pipe(bench, px, wall.y - R * 4.2, wall.y + R * 2.8, 'tomato', 'bone')
  track.hop([px, wall.y + R * 2.8], 0, true)
  track.hop([Math.min(px, lead.r - R), lead.y - R], 0); track.mark(() => sound.play('clack'))
  const cx = tower.cx, off = Math.min(tower.w * .2, R * 4.4), z = R * 2.8
  rails(bench, track.roll([[cx + off + R * 6, lead.y + R * 1.6]], { from: 320, to: 760 }), 'bone')

  /* the bars */
  const struck: number[] = []
  const bars = rows.map((row, i) => {
    const side = i % 2 ? -1 : 1, w = Math.min(tower.w * .5, R * (10.4 - i * .32)), x = cx + side * off, y = row.at.y + Math.min(row.at.h * .5, 84)
    const group = new THREE.Group(); group.position.set(x, -y, 0); parent.add(group)
    const bar = mesh(box(w, R * .85, R * 3.4, 6), lacquer(row.name)); bar.position.z = z
    for (const k of [-.36, .36]) { const cap = mesh(disc(R * .24, 5, 2, 16), lacquer('ink')); cap.rotation.x = -Math.PI / 2; cap.position.set(w * k, R * .42, z); group.add(cap) }
    group.add(bar)
    // Two felt-tipped posts to carry it, and a plate on the wall.
    for (const k of [-.36, .36]) weld.add(box(R * .3, R * .3, z + R * 1.2, 2), 'bone', x + w * k * Math.cos(.14), y + R * .72 + side * w * k * -.14, (z + R * 1.2) / 2)
    weld.add(box(w * .92, R * 1.5, 5, 3), 'bone', x, y + R * .75, 2.5, [0, 0, side * .14])
    screw(weld, x, y + R * .75, 5, R * .26)
    const lamp = mesh(new THREE.SphereGeometry(R * .74, 24, 16), new THREE.MeshPhysicalMaterial({ color: '#8f9bd8', roughness: .22, clearcoat: 1, emissive: tint(row.name), emissiveIntensity: 0 })); lamp.userData.own = true
    const holder = row.lamp.getBoundingClientRect(), page = row.el.closest('[data-page]')!.getBoundingClientRect()
    lamp.position.set(holder.left - page.left + holder.width / 2, -(holder.top - page.top + holder.height / 2), R * .8); parent.add(lamp)
    weld.add(disc(R * 1.05, R * .55, 3, 32), 'bone', lamp.position.x, -lamp.position.y, 0)
    return { x, y, side, w, group, lamp, row, dip: bench.spring(0, 420, 9), glow: bench.spring(0, 90, 13), note: TUNE[i % TUNE.length] }
  })
  const ring = (bar: (typeof bars)[number], strength = 1) => { bar.dip.kick(17 * strength); sound.play('bar', bar.note, strength) }
  bars.forEach((bar, i) => {
    track.hop([bar.x - bar.side * R * .4, bar.y - R * 1.45, z], i ? R * 2.5 : R * .3)
    struck.push(track.mark(() => ring(bar)))
  })

  /* the counter */
  const slot = find('counter'), dw = slot.w / 2, radius = slot.h * .62, face = faces()
  const drum = (x: number) => {
    // Two zeros and all the digits between, wrapped once round.
    const digits = print(dw - 8, Math.PI * 2 * radius, (c, W, H) => {
      c.fillStyle = paint.bone; c.fillRect(0, 0, W, H); c.fillStyle = paint.ink; c.textAlign = 'center'
      const step = H / 10, size = Math.min(step * 1.12, W * 1.25); c.font = `${size}px ${face.display}`
      for (let d = 0; d < 10; d++) { c.fillText(String(d), W / 2, H - (d + .5) * step + size * .385); c.fillRect(0, d * step - .6, W, 1.2) }
    }, 1.5)
    digits.wrapT = THREE.RepeatWrapping
    const wheel = mesh(new THREE.CylinderGeometry(radius, radius, dw - 8, 60, 1, true).rotateZ(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: digits, roughness: .45, clearcoat: .4 }))
    // The seam runs round the drum, so turn the picture to match.
    const uv = wheel.geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, v, 1 - u) }
    wheel.userData.own = true; wheel.position.set(x, -slot.cy, -radius + R * 1.5); parent.add(wheel)
    return wheel
  }
  const tens = drum(slot.x + dw * .5), ones = drum(slot.x + dw * 1.5), lip = R * .8, face2 = R * 2.3
  for (const [x, y, w, h] of [[slot.cx, slot.y - lip / 2, slot.w + lip * 2, lip], [slot.cx, slot.b + lip / 2, slot.w + lip * 2, lip], [slot.x - lip / 2, slot.cy, lip, slot.h + lip * 2], [slot.r + lip / 2, slot.cy, lip, slot.h + lip * 2], [slot.cx, slot.cy, 7, slot.h]]) weld.add(box(w, h, face2, 4), 'tomato', x, y, face2 / 2)
  for (const x of [slot.x - lip / 2, slot.r + lip / 2]) for (const y of [slot.y - lip / 2, slot.b + lip / 2]) screw(weld, x, y, face2, R * .24)
  const shown = bench.spring(0, 130, 15)
  // The drum is behind the wall; only what fits through the window in front of it is drawn.
  const opening = [new THREE.Plane(new THREE.Vector3(0, 1, 0), slot.b), new THREE.Plane(new THREE.Vector3(0, -1, 0), -slot.y)]
  for (const wheel of [tens, ones]) (wheel.material as THREE.Material).clippingPlanes = opening

  /* and a tune, if asked for */
  let playing = -1
  const onPlay = () => { void sound.toggle(true).then(() => { playing = 0; bench.wake() }) }
  document.addEventListener('machine:play', onPlay)
  let wait = 0
  bench.station({
    name: 'wins',
    press: (x, y) => {
      const bar = bars.find(b => Math.abs(b.x - x) < b.w / 2 + 6 && Math.abs(b.y - y) < R * 1.6)
      if (bar) ring(bar)
      return Boolean(bar)
    },
    dispose: () => document.removeEventListener('machine:play', onPlay),
    update: ({ time, dt }) => {
      const count = struck.filter(at => time >= at).length
      bars.forEach((bar, i) => {
        bar.group.rotation.z = bar.side * .14 + bar.dip.value * .06 * bar.side
        bar.group.position.y = -bar.y - bar.dip.value * R * .35
        bar.glow.target = i < count ? 1 : 0
        const lamp = bar.lamp.material as THREE.MeshPhysicalMaterial
        lamp.emissiveIntensity = bar.glow.value * .95
        bar.lamp.scale.setScalar(1 + Math.max(0, bar.dip.value) * .16)
        if (bar.row.el.dataset.on !== String(i < count)) bar.row.el.dataset.on = String(i < count)
      })
      shown.target = count
      const v = Math.max(0, shown.value), turn = (Math.PI * 2) / 10, carry = Math.max(0, (v % 10) - 9)
      // Digit d faces out when the drum has turned d + a half steps from the seam.
      const facing = (d: number) => d * turn
      ones.rotation.x = facing(v) + COUNTER; tens.rotation.x = facing(Math.floor(v / 10) + carry) + COUNTER
      if (playing < 0) return
      wait -= dt
      if (wait <= 0) { ring(bars[playing]); wait = .19; playing = playing + 1 < bars.length ? playing + 1 : -1 }
      return true
    },
  })
}
/** How far the seam of a drum is from facing the front, plus half a digit. */
const COUNTER = Math.PI / 10
