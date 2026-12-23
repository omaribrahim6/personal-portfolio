import * as THREE from 'three'
import type { Bench, Box } from '../engine'
import { bumper, pipe, rails } from '../fittings'
import { Weld, box, crease, gear, lacquer, mesh, screw, smooth, type Paint } from '../kit'

// Five shelves of clockwork Omars. The ball works its way down them: it turns one, crosses in front of
// two, goes through the safe the third is cracking, and the last one puts it in the back of the net.

/** Stands a model on its feet, `height` tall, with the middle of its base at the origin. */
function stand(scene: THREE.Object3D, height: number) {
  const holder = new THREE.Group(), size = new THREE.Box3().setFromObject(scene), scale = height / (size.max.y - size.min.y)
  scene.position.set(-(size.min.x + size.max.x) / 2, -size.min.y, -(size.min.z + size.max.z) / 2)
  holder.add(scene); holder.scale.setScalar(scale)
  return holder
}

export function offhours(bench: Bench) {
  const { track, parent, weld, R, sound, find, small } = bench
  const wall = find('offhours-top'), z = R * 2.6
  const slot = { outdoors: find('fig-outdoors'), competing: find('fig-competing'), content: find('fig-content'), security: find('fig-security'), soccer: find('fig-soccer') }
  const run = (name: string) => find(`run-${name}`).y
  const shelf = (s: Box, depth: number, name: Paint, trim: Paint) => {
    weld.add(box(s.w, R * .9, depth, 5), name, s.cx, s.b + R * .45, depth / 2)
    for (const k of [-.34, .34]) { weld.add(box(R * .9, R * 2.6, depth * .72, 4), trim, s.cx + s.w * k, s.b + R * 1.9, depth * .36); screw(weld, s.cx + s.w * k, s.b + R * 2.3, depth * .72, R * .24) }
  }
  const go = (line: THREE.Vector3[]) => rails(bench, line, 'ink', { every: 260 })

  /* ---- outdoors: three of him on a turntable, geared to the ball */
  let s = slot.outdoors
  const tr = Math.min(s.w * .46, R * 9.6), tz = tr + R * .6, table = new THREE.Group(), top = new Weld()
  const thick = R * 1.1, ground: Paint[] = ['green', 'bone', 'cobalt']
  ground.forEach((name, i) => {
    const a = (i - .5) * Math.PI * 2 / 3, wedge = new THREE.CylinderGeometry(tr, tr, thick, 26, 1, false, a, Math.PI * 2 / 3)
    top.add(crease(wedge, .5), name, 0, thick / 2, 0)
  })
  const tree = (angle: number, away: number, h: number, name: Paint, tip?: Paint) => {
    const x = Math.sin(angle) * away, d = Math.cos(angle) * away
    top.add(new THREE.CylinderGeometry(h * .05, h * .05, h * .25, 8), 'ink', x, -h * .12, d)
    for (const [k, r] of [[.42, .27], [.66, .21], [.88, .14]]) top.add(new THREE.ConeGeometry(h * r, h * .36, 14), k > .8 && tip ? tip : name, x, -h * k, d)
  }
  tree(-.72, tr * .82, R * 5.6, 'mint'); tree(.78, tr * .8, R * 4.2, 'mint'); tree(.62, tr * .3, R * 5, 'mint')
  tree(Math.PI * 2 / 3 - .8, tr * .82, R * 4.8, 'green', 'sky'); tree(Math.PI * 2 / 3 + .82, tr * .84, R * 5.6, 'green', 'sky')
  for (const [a, d] of [[Math.PI * 4 / 3 - .7, .8], [Math.PI * 4 / 3 + .66, .7]]) top.add(new THREE.SphereGeometry(R * .9, 12, 9), 'sky', Math.sin(a) * tr * d, R * .5, Math.cos(a) * tr * d)
  top.build(table)
  const cog = mesh(gear(Math.round(tr * .8), 30, Math.round(R * .9), 0), lacquer('yellow')); cog.rotation.x = Math.PI / 2; cog.position.y = -thick; table.add(cog)
  table.position.set(s.cx, -(s.b - thick), tz); parent.add(table)
  const post = R * 1.4
  weld.add(new THREE.CylinderGeometry(post, post, R * 3.4, 28), 'tomato', s.cx, s.b + R * 2.4, tz).add(box(R * 4, R * 1.2, tz + post, 5), 'tomato', s.cx, s.b + R * 4, (tz + post) / 2)
  const fh = s.h * (small ? .8 : .84)
  const crew: { him: THREE.Object3D; a: number; size: number }[] = []
  ;(['hike', 'ski', 'paddle'] as const).forEach((name, i) => bench.model(`interests/${name}`, scene => {
    const a = i * Math.PI * 2 / 3, him = stand(scene, fh * (name === 'paddle' ? .92 : name === 'ski' ? .9 : 1)), away = tr * .46
    him.position.set(Math.sin(a) * away, name === 'paddle' ? R * .1 : 0, Math.cos(a) * away); him.rotation.y = a; table.add(him); crew.push({ him, a, size: him.scale.x })
  }))

  const spin = bench.spring(0, 46, 10.5)
  let chosen: number | null = null, told = -1
  const onOutfit = (event: Event) => { chosen = (event as CustomEvent<number>).detail; bench.wake() }
  document.addEventListener('machine:outfit', onOutfit)

  const px = Math.min(Math.max(track.here.x, R * 2), bench.width - R * 2), y1 = run('outdoors')
  pipe(bench, px, wall.y - R * 2.6, wall.y + R * 3.4, 'tomato', 'bone'); track.hop([px, wall.y - R * 2.6, z], 0)
  track.hop([px, wall.y + R * 3.4], 0, true)
  track.hop([Math.max(R * 1.8, s.x - R * 1.2), y1 - R * 2.2, z], 0); track.mark(() => sound.play('clack'))
  const t0 = track.length, next = slot.competing
  go(track.roll([[small ? s.r + R * 1 : next.x - R * 1.5, y1]], { from: 360, to: 560 }))
  const t1 = track.length
  bench.station({
    name: 'turntable',
    dispose: () => document.removeEventListener('machine:outfit', onOutfit),
    press: (x, y) => { const at = slot.outdoors; if (x < at.x || x > at.r || y < at.y || y > at.b) return false; chosen = ((told < 0 ? 0 : told) + 1) % 3; return true },
    update: ({ time }) => {
      const p = (time - t0) / (t1 - t0), along = p > .62 ? 2 : p > .28 ? 1 : 0
      if (p > .02 && p < .98 && chosen !== null && along !== told) chosen = null
      const show = chosen ?? along
      if (show !== told) {
        told = show
        // Always the short way round.
        const goal = -show * Math.PI * 2 / 3, whole = Math.PI * 2
        spin.target = goal + Math.round((spin.value - goal) / whole) * whole
        document.dispatchEvent(new CustomEvent('machine:showing', { detail: show }))
        if (time > t0) sound.play('wood', 5)
      }
      table.rotation.y = spin.value
      // Whoever is round the back has gone in for a change.
      for (const { him, a, size } of crew) { const out = smooth(-.1, .75, Math.cos(a + spin.value)); him.visible = out > .02; him.scale.setScalar(size * Math.max(.001, out)) }
    },
  })

  /* ---- competing: over the podium, second place first */
  s = slot.competing
  const deep = R * 9
  shelf(s, deep, 'cobalt', 'yellow')
  const ph = s.h * (small ? .84 : .9), nod = bench.spring(0, 200, 8), podium = new THREE.Group()
  podium.position.set(s.cx, -s.b, deep * .52); parent.add(podium)
  bench.model('interests/podium', scene => { const him = stand(scene, ph); podium.add(him) })
  const half = ph * .5, pz = deep * .52 + R * 1.2
  track.hop([s.cx - half * .74, s.b - ph * .235 - R, pz], R * .4); track.mark(() => { nod.kick(-5); sound.play('bar', 7) })
  track.hop([s.cx + half * .16, s.b - ph * .05 - R, deep + R * 1.6], R * 2.6); track.mark(() => sound.play('bar', 12))
  track.hop([s.cx + half * .76, s.b - ph * .225 - R, pz], R * 2); track.mark(() => { nod.kick(5); sound.play('bar', 4) })
  bench.station({ name: 'podium', update: () => { podium.rotation.z = -nod.value * .02 } })
  const y2 = run('competing'), side = Math.min(bench.width - R * 1.5, s.r + R * 1.6), hit = bumper(bench, side, s.b + R * 1.4, 'tomato')
  track.hop([side - R * 1.7, s.b + R * 1.2, z], R * 1.2); track.mark(d => { hit(d); sound.play('wood', 4) })
  track.hop([side - R * 4, y2 - R * 2.4], 0); track.mark(() => sound.play('clack'))
  s = slot.content
  go(track.roll([[small ? s.x : s.r + R * 2.2, y2]], { from: 300, to: 640 }))

  /* ---- filming: past the camera, and it goes off */
  shelf(s, deep, 'tomato', 'yellow')
  weld.add(box(s.w * .8, s.h * .98, 6, 8), 'yellow', s.cx, s.b - s.h * .49, 3).add(box(s.w * .74, s.h * .92, 3, 6), 'pink', s.cx, s.b - s.h * .49, 6)
  for (const [kx, ky] of [[-.38, .05], [.38, .05], [-.38, .93], [.38, .93]]) screw(weld, s.cx + s.w * kx, s.b - s.h * ky, 6, R * .24)
  const flash = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })), pow = bench.spring(0, 70, 17)
  flash.position.set(s.cx + s.w * .1, -(s.b - s.h * .66), deep * 1.1); parent.add(flash)
  const booth = s
  bench.model('interests/creator', scene => { const him = stand(scene, booth.h * .9); him.position.set(booth.cx, -booth.b, deep * .55); him.rotation.y = -.12; parent.add(him) })
  const fz = deep + R * 1.1
  if (small) { track.hop([s.x + R * 1.2, s.b - R, fz], 0); track.mark(() => sound.play('clack')); track.roll([[s.cx + s.w * .1, s.b - R]], { from: 240, to: 260 }) }
  else { track.hop([s.r - R * 1.6, s.b - R, fz], 0); track.mark(() => sound.play('clack')); track.roll([[s.cx + s.w * .1, s.b - R]], { from: 300, to: 280 }) }
  // The shelf stops short of where it rolls, so it gets a kerb of its own.
  weld.add(box(s.w, R * .9, R * 2.6, 5), 'tomato', s.cx, s.b + R * .45, fz)
  track.mark(direction => { if (direction > 0) { pow.value = 1; sound.play('whoosh') } })
  track.roll([[small ? s.r - R * .2 : s.x + R * .2, s.b - R]], { from: 280, to: 380 })
  bench.station({ name: 'flash', update: () => { flash.visible = pow.value > .01; flash.scale.setScalar(R * (3 + (1 - pow.value) * 26)); (flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, pow.value) * .92 } })
  const y3 = run('content')
  const lip = small ? s.r + R * 1.4 : Math.max(R * 1.8, s.x - R * 1.4)
  track.hop([lip, y3 - R * 2.4, z], 0); track.mark(() => sound.play('clack'))
  s = slot.security
  go(track.roll([[small ? s.cx : s.x - R * 1.4, y3]], { from: 320, to: 680 }))

  /* ---- security: in through the top of the safe, out through the bottom */
  shelf(s, deep, 'bone', 'cobalt')
  const vh = s.h * .84, vx = s.cx + vh * .1, vtop = s.b - vh
  const shake = bench.spring(0, 500, 9), vault = new THREE.Group(); vault.position.set(s.cx, -s.b, deep * .5); parent.add(vault)
  bench.model('interests/security', scene => vault.add(stand(scene, vh)))
  track.hop([vx, vtop - R * 2.2, R * 2], small ? 0 : R * 2); track.mark(() => sound.play('clack'))
  pipe(bench, vx, vtop - R * 2.4, vtop + R * 1.2, 'cobalt', 'yellow', R * 2)
  track.hop([vx, s.b - vh * .2, R * 2], 0, true); track.mark(() => { shake.kick(20); sound.play('thud') })
  track.wait(.25)
  track.hop([vx, s.b + R * 3.4, R * 2], 0, true); track.mark(() => sound.play('bell', 12))
  pipe(bench, vx, s.b + R * .6, s.b + R * 3.6, 'cobalt', 'yellow', R * 2)
  bench.station({ name: 'vault', update: () => { vault.rotation.z = shake.value * .018; vault.position.y = -s4.b + Math.abs(shake.value) * 2 } })
  const s4 = s, y4 = run('security')
  track.hop([vx - R * .6, y4 - R * 2.4, z], 0); track.mark(() => sound.play('clack'))
  s = slot.soccer
  go(track.roll([[small ? s.cx + s.w * .3 : s.r + R * .4, y4]], { from: 320, to: 760 }))

  /* ---- and off his boot, into the net */
  const turf = deep
  weld.add(box(s.w, R * .9, turf, 5), 'green', s.cx, s.b + R * .45, turf / 2)
  for (const k of [-.34, .34]) weld.add(box(R * .9, R * 2.6, turf * .72, 4), 'bone', s.cx + s.w * k, s.b + R * 1.9, turf * .36)
  weld.add(box(3, 1.5, turf * .96, .5), 'bone', s.cx + s.w * .34, s.b - .4, turf / 2)
  const lunge = bench.spring(0, 170, 8), player = new THREE.Group(); player.position.set(s.cx - s.w * .1, -s.b, turf * .5); parent.add(player)
  const tall = s.h * .92
  bench.model('interests/soccer', scene => { const him = stand(scene, tall); him.rotation.y = .35; player.add(him) })
  bench.station({ name: 'player', update: () => { player.rotation.z = -lunge.value * .05; player.rotation.y = lunge.value * .12 } })
  const foot = s.cx + s.w * .13
  track.hop([foot + R * 1.4, s.b - R * 1.6, turf * .62], 0)
  track.mark(direction => { lunge.kick(direction * 9); sound.play('thud', 0, .9) })

  const g = find('goal'), gd = R * 4.6, mouth = lacquer('bone'), net = new THREE.Group()
  for (const [x, y, w, h, d, zz] of [[g.x, g.cy, R * .55, g.h, R * .55, gd], [g.r, g.cy, R * .55, g.h, R * .55, gd], [g.cx, g.y, g.w + R * .55, R * .55, R * .55, gd]]) { const bar = mesh(box(w, h, d, 3), mouth); bar.position.set(x, -y, zz); parent.add(bar) }
  for (const x of [g.x, g.r]) weld.add(box(R * .3, R * .3, gd, 2), 'bone', x, g.y, gd / 2)
  weld.add(box(g.w + R * 2, R * .7, gd * 1.5, 4), 'green', g.cx, g.b + R * .35, gd * .75)
  // The net: a grid of threads, pushed out from the inside where the ball hits it.
  const nx = 13, ny = 9, threads = new THREE.BufferGeometry(), at = new Float32Array(((nx + 1) * ny + (ny + 1) * nx) * 2 * 3), bulge = bench.spring(0, 90, 6)
  threads.setAttribute('position', new THREE.BufferAttribute(at, 3))
  const lines = new THREE.LineSegments(threads, new THREE.LineBasicMaterial({ color: '#fff' })); lines.frustumCulled = false; net.add(lines); parent.add(net); threads.userData.own = true
  const target = [.56, .44]
  const node = (i: number, j: number, k: number) => {
    const u = i / nx, v = j / ny, d = Math.hypot((u - target[0]) * 1.5, v - target[1])
    at[k] = g.x + u * g.w + bulge.value * (u - target[0]) * -18 * Math.exp(-d * d * 7); at[k + 1] = -(g.y + v * g.h); at[k + 2] = Math.max(2, (1 - v) * gd * .3 + R * 1.3 * Math.sin(u * Math.PI) - bulge.value * R * 2.2 * Math.exp(-d * d * 7))
  }
  let drawn = NaN
  bench.station({
    name: 'net',
    update: () => {
      if (bulge.value === drawn) return
      drawn = bulge.value
      let k = 0
      for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) { node(i, j, k); node(i, j + 1, k + 3); k += 6 }
      for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) { node(i, j, k); node(i + 1, j, k + 3); k += 6 }
      threads.getAttribute('position').needsUpdate = true
    },
  })
  track.hop([g.x + g.w * target[0], g.y + g.h * target[1], R * 1.5], small ? R * 4 : R * 7)
  track.mark(direction => { if (direction > 0) { bulge.kick(16); sound.play('whoosh'); sound.play('bell', 19, .7) } })
  track.hop([g.x + g.w * .6, g.b - R, gd * .8], 0); track.mark(() => sound.play('clack'))
  track.roll([[g.r + R * .4, g.b - R, gd * .9]], { from: 160, to: 300 })
}
