import * as THREE from 'three'
import type { Bench } from '../engine'
import { pipe, rails } from '../fittings'
import { box, brass, disc, faces, lacquer, mesh, paint, pop, print, printed, smooth, tint, type Paint } from '../kit'

// Every decision a company ever made, filed and forgotten. The ball goes in at the top and you can only
// follow it by the drawers it nudges out as it passes behind them. The last one is the one you wanted.

export function revenant(bench: Bench) {
  const { track, parent, weld, R, sound, find } = bench
  const s = find('revenant'), wall = find('revenant-top')
  const columns = bench.small ? 6 : 9, rows = bench.small ? 7 : 7, gap = 5, frame = R * .9
  const cw = (s.w - frame * 2) / columns, ch = (s.h - frame * 2) / rows, depth = R * 2.4
  const cell = (c: number, r: number) => [s.x + frame + cw * (c + .5), s.y + frame + ch * (r + .5)] as const

  // The cabinet: a frame, and a dark back to see between the drawers.
  weld.add(box(s.w, s.h, 6, 3), 'ink', s.cx, s.cy, 3)
  for (const [x, y, w, h] of [[s.cx, s.y + frame / 2, s.w, frame], [s.cx, s.b - frame / 2, s.w, frame], [s.x + frame / 2, s.cy, frame, s.h], [s.r - frame / 2, s.cy, frame, s.h]]) weld.add(box(w, h, depth * 1.12, 4), 'tomato', x, y, depth * .56)
  weld.add(box(s.w + R * 1.6, R * .8, depth * 1.35, 4), 'tomato', s.cx, s.y - R * .2, depth * .67)
  weld.add(box(s.w + R * 1.2, R * 1.1, depth * 1.2, 4), 'tomato', s.cx, s.b + R * .4, depth * .6)

  // The way through, cell by cell. It ends at the drawer that matters.
  const way: [number, number][] = bench.small
    ? [[1, 0], [1, 1], [3, 1], [3, 0], [4, 0], [4, 2], [2, 2], [2, 3], [0, 3], [0, 4], [3, 4], [3, 3], [5, 3], [5, 5], [2, 5]]
    : [[1, 0], [1, 2], [3, 2], [3, 0], [6, 0], [6, 1], [8, 1], [8, 3], [5, 3], [5, 4], [2, 4], [2, 3], [0, 3], [0, 5], [4, 5], [4, 6], [2, 6], [2, 5]]
  const goal = way[way.length - 1], [gx, gy] = cell(...goal), z = depth * .5

  const count = columns * rows, fronts = new THREE.InstancedMesh(box(cw - gap, ch - gap, depth, 4), new THREE.MeshPhysicalMaterial({ roughness: .42, clearcoat: .5, clearcoatRoughness: .18 }), count)
  const knobs = new THREE.InstancedMesh(disc(Math.min(cw, ch) * .095, R * .55, 2.5, 20), brass, count)
  const tags = new THREE.InstancedMesh(box(cw * .44, ch * .2, 1.6, .5), lacquer('bone'), count)
  for (const each of [fronts, knobs, tags]) { each.castShadow = each.receiveShadow = true; each.frustumCulled = false; parent.add(each) }
  const palette: Paint[] = ['pink', 'pink', 'pink', 'pink', 'sky', 'pink', 'yellow', 'pink', 'pink', 'mint', 'pink']
  for (let i = 0; i < count; i++) fronts.setColorAt(i, tint(i === goal[1] * columns + goal[0] ? 'yellow' : palette[(i * 7 + Math.floor(i / columns) * 5) % palette.length] === 'yellow' ? 'pink' : palette[(i * 7 + Math.floor(i / columns) * 5) % palette.length]))

  // In through the lid.
  const enter = cell(way[0][0], 0)[0], from = track.here.clone()
  track.hop([Math.min(from.x, enter + R * 9), wall.y + R * 2.2, R * 2.6], 0)
  track.mark(() => sound.play('clack'))
  const approach = track.roll([[enter + R * 2.6, wall.y + R * 3.2]], { from: 240, to: 380 })
  rails(bench, approach, 'pink')
  track.hop([enter, s.y - R * 2, z], 0)
  pipe(bench, enter, s.y - R * 2.2, s.y - R * .4, 'yellow', 'yellow', z)
  track.hop([enter, s.y + frame + ch / 2, z], 0, true)
  const inside = track.length
  track.roll(way.slice(1).map(([c, r]) => [...cell(c, r), z] as [number, number, number]), { from: 620, to: 620, round: 16, hidden: true })
  const found = track.mark(() => sound.play('bell', 7))

  // The answer, on a card that comes up out of the drawer.
  const face = faces(), kw = Math.min(R * 15, s.w * .52), kh = kw * .56
  const card = mesh(new THREE.BoxGeometry(kw, kh, 3).translate(0, kh / 2, 0), [0, 1, 2, 3, 4, 5].map(i => i === 4 ? printed(print(kw, kh, (c, W, H) => {
    const k = W / 270
    c.fillStyle = paint.bone; c.fillRect(0, 0, W, H)
    c.fillStyle = paint.tomato; c.fillRect(0, 0, W, 7 * k)
    c.fillStyle = paint.ink; c.font = `${25 * k}px ${face.display}`; c.fillText('Why Postgres?', 15 * k, 42 * k)
    c.font = `500 ${14.5 * k}px ${face.text}`
    ;['Because we needed joins, and', 'one person already knew it.', 'Decided in this thread.'].forEach((line, i) => c.fillText(line, 15 * k, (68 + i * 20) * k))
  }, 2.4)) : lacquer('bone')))
  card.userData.own = true; parent.add(card)

  const reach = R * 7.2, matrix = new THREE.Matrix4(), hush = new Float32Array(count)
  // The goal's own drawer has a tray behind it, for the ball to ride out in.
  const tray = mesh(box(cw - gap - 6, ch * .5, reach, 3), lacquer('bone')); parent.add(tray)

  track.along(.75, (u, out) => { out.set(gx, gy, z + (reach + depth * .2) * smooth(.05, .8, u)) }, { hidden: true })
  track.mark(() => sound.play('wood', 0))
  track.hop([gx + R * 1.2, gy + ch * .5 + R, z + reach + R * 3.2], R * 1.6)

  bench.station({
    name: 'revenant',
    update: ({ time, ball, top, bottom }) => {
      const near = bottom > s.y - 400 && top < s.b + 400
      fronts.visible = knobs.visible = tags.visible = near
      if (!near) return
      const active = time > inside - .1 && time < found + .05
      const open = smooth(found, found + .55, time), pull = open * reach
      let busy = false
      for (let i = 0; i < count; i++) {
        const c = i % columns, r = Math.floor(i / columns), [x, y] = cell(c, r), isGoal = c === goal[0] && r === goal[1]
        const d = active ? Math.hypot(ball.x - x, ball.y - y) / Math.max(cw, ch) : 9
        const want = Math.exp(-d * d * 1.5) * R * 2.3
        if (want > hush[i] + R * .9 && active) sound.play('flap', 0, .5)
        // Pushed out at once, and slides back slowly.
        const next = want > hush[i] ? want : hush[i] + (want - hush[i]) * .11
        if (Math.abs(next - hush[i]) > .02) busy = true
        hush[i] = next
        const out = 6 + (isGoal ? Math.max(next, pull) : next), scale = 1
        fronts.setMatrixAt(i, matrix.makeScale(scale, scale, 1).setPosition(x, -y, out + depth / 2 - 6))
        knobs.setMatrixAt(i, matrix.makeTranslation(x, -(y + ch * .17), out + depth - 6))
        tags.setMatrixAt(i, matrix.makeTranslation(x, -(y - ch * .19), out + depth - 6))
      }
      fronts.instanceMatrix.needsUpdate = knobs.instanceMatrix.needsUpdate = tags.instanceMatrix.needsUpdate = true
      tray.position.set(gx, -(gy + ch * .12), pull - reach / 2 + 6)
      tray.visible = open > .01
      const rise = pop(found + .3, found + 1.1, time)
      card.visible = rise > .01
      card.position.set(gx, -(gy - ch * .2), 6 + pull * .6)
      card.scale.set(1, Math.max(.001, rise), 1)
      card.rotation.set(-.12, 0, .05 * rise)
      return busy
    },
  })

  const lead = find('revenant-lead')
  track.hop([gx + R * .4, lead.y - R, R * 2.6], 0)
  track.mark(() => sound.play('clack'))
  rails(bench, track.roll([[lead.x + R * 3, lead.y + R * 1.6]], { from: 300, to: 640 }), 'pink')
}
