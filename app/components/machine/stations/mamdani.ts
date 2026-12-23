import * as THREE from 'three'
import type { Bench } from '../engine'
import { pipe, rails } from '../fittings'
import { box, disc, enamel, extrude, faces, lacquer, mesh, paint, print, printed, screw, smooth, steel, tint, Weld, type Paint } from '../kit'

// A street with a hole in it. The ball finds the hole, every house on the street reports it, the
// reports pour down one funnel, and what comes out at the bottom is a single work order.

export function mamdani(bench: Bench) {
  const { track, parent, weld, R, sound, find } = bench
  const s = find('mamdani'), u = s.w / 760, z = R * 3.7, deep = R * 7
  const road = s.y + s.h * (bench.small ? .4 : .37), hole = s.x + s.w * .6, half = R * 1.95, thick = R * 1.5

  /* the street */
  const slab = (x0: number, x1: number, z0: number, z1: number, name: Paint, top = road, t = thick, r = 3) =>
    weld.add(box(x1 - x0, t, z1 - z0, r), name, (x0 + x1) / 2, top + t / 2, (z0 + z1) / 2)
  slab(s.x, hole - half, R * 1.9, deep, 'asphalt'); slab(hole + half, s.r, R * 1.9, deep, 'asphalt')
  slab(hole - half - 2, hole + half + 2, R * 1.9, z - half, 'asphalt'); slab(hole - half - 2, hole + half + 2, z + half, deep, 'asphalt')
  slab(s.x, s.r, 0, R * 1.9, 'bone', road - R * .3, thick + R * .3)
  for (let x = s.x + 24 * u; x < s.r - 40 * u; x += 74 * u) if (Math.abs(x + 18 * u - hole) > half + 26 * u) weld.add(box(38 * u, 1.6, R * .36, .5), 'bone', x + 18 * u, road - .4, z + R * 1.9)
  for (const x of [s.x + 40 * u, s.r - 40 * u, s.x + s.w * .33]) {
    weld.add(box(R * 1.2, R * 2.6, deep * .8, 4), 'bone', x, road + thick + R * 1.2, deep * .4)
    screw(weld, x, road + thick + R * 1.6, deep * .8, R * .32)
  }

  /* the houses */
  const roof = (w: number, h: number, d: number) => { const g = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return extrude(g, d, 1.5) }
  const lit = [.03, .14, .25, .37, .73, .85, .955].map((f, i) => {
    const w = [62, 74, 56, 70, 78, 60, 66][i] * u, h = [86, 128, 70, 108, 92, 142, 80][i] * u
    const x = s.x + s.w * f + (f < .1 ? w / 2 : f > .9 ? -w / 2 + s.w * .04 : 0), y = road - R * .3, d = R * 1.5
    const wallPaint = (['tomato', 'bone', 'cobalt', 'pink', 'green', 'sky', 'tomato'] as Paint[])[i], cap = (['ink', 'tomato', 'bone', 'cobalt', 'bone', 'tomato', 'ink'] as Paint[])[i]
    weld.add(box(w, h, d, 2), wallPaint, x, y - h / 2, d / 2)
    if (i % 2) weld.add(roof(w * 1.16, w * .5, d * 1.12), cap, x, y - h, 0)
    else weld.add(box(w * 1.1, 7 * u, d * 1.16, 2), cap, x, y - h, d * .55)
    const pane = 13 * u
    for (let row = 0; row < Math.floor((h - 34 * u) / (24 * u)); row++) for (const side of [-1, 1]) weld.add(box(pane, pane * 1.1, 2, .5), row % 2 === (side + 1) / 2 ? 'yellow' : 'ink', x + side * w * .22, y - h + 20 * u + row * 24 * u, d)
    weld.add(box(15 * u, 24 * u, 3, 1), cap, x, y - 12 * u, d)
    return { x, y: y - R * .55, z: R * 1.6 }
  })
  for (const f of [.2, .47, .68, .91]) {
    const x = s.x + s.w * f
    weld.add(box(4 * u, 34 * u, 4 * u, 1), 'ink', x, road - R * .3 - 17 * u, R * 1.3)
    weld.add(new THREE.SphereGeometry(17 * u, 20, 14), 'green', x, road - R * .3 - 44 * u, R * 1.3)
  }

  /* the ball: down the pipe, along the road, into the hole */
  const enter = s.x + R * 3, wall = find('mamdani-top')
  pipe(bench, enter, wall.y - R * 3, wall.y + R * 5.5, 'green', 'bone', z)
  track.hop([enter, wall.y - R * 3, z], R * .5)
  track.hop([enter, wall.y + R * 5.5, z], 0, true)
  track.hop([enter, road - R, z], 0)
  track.mark(() => sound.play('thud', 0, .5))
  track.hop([enter + R * 2.4, road - R], R * 1.1)
  track.mark(() => sound.play('clack', 0, .6))
  track.roll([[hole - half * .72, road - R]], { from: 260, to: 520 })
  const fell = track.mark(() => sound.play('thud'))

  /* the funnel under it, open in front so you can see everything pile in */
  const mouth = road + thick + R * 3.4, throat = mouth + R * 5.2, wide = R * 6.6, neck = R * 1.5
  const funnel = new THREE.LatheGeometry([new THREE.Vector2(neck, 0), new THREE.Vector2(neck, R * 1.4), new THREE.Vector2(wide, throat - mouth), new THREE.Vector2(wide + 4, throat - mouth), new THREE.Vector2(wide + 4, throat - mouth - 6), new THREE.Vector2(neck + 4, R * 1.2), new THREE.Vector2(neck + 4, 0)], 48)
  weld.add(funnel, 'tomato', hole, throat, z)
  track.hop([hole + R * .6, throat - R * 2.6, z], 0)
  track.mark(() => sound.play('wood', 9))
  track.hop([hole, throat - R * .4, z], R * .3)

  /* and the office: reports in at the top, one work order out at the side */
  const desk = { x: hole, y: throat + R * 3.3, w: R * 9.5, h: R * 6.6 }
  weld.add(box(desk.w, desk.h, deep, 8), 'cobalt', desk.x, desk.y, deep / 2)
  weld.add(box(desk.w * .8, R * .42, 4, 1), 'ink', desk.x, desk.y + R * 1.5, deep)
  for (const [i, name] of (['yellow', 'tomato', 'bone'] as Paint[]).entries()) weld.add(disc(R * .62, R * .7, 3, 24), name, desk.x - desk.w * .36 + i * R * 1.6, desk.y - R * 1.4, deep)
  screw(weld, desk.x - desk.w * .43, desk.y - desk.h * .4, deep, R * .3); screw(weld, desk.x + desk.w * .43, desk.y - desk.h * .4, deep, R * .3)
  const dial = mesh(box(R * .18, R * 1.3, 4, 1), lacquer('tomato')); dial.geometry = dial.geometry.clone().translate(0, R * .5, 0); dial.userData.own = true
  dial.position.set(desk.x + desk.w * .25, -(desk.y - R * .9), deep + 4); parent.add(dial)
  weld.add(disc(R * 1.5, 4, 1.5, 32), 'bone', desk.x + desk.w * .25, desk.y - R * 1.2, deep)
  track.hop([hole, desk.y, z], 0, true)
  const filed = track.mark(() => sound.play('bell', 12, .8))
  track.wait(.32)

  // The nearer something is to you the further out it looks, so the edge of the page comes in to meet it.
  const edge = bench.width * (1 - (deep * .5 + R * 2.2) / 2300) - 14
  const face = faces(), slot = desk.x + desk.w * .5 + R * .6, tw = Math.min(250 * u, R * 13, edge - slot), th = tw * .54
  const ticket = mesh(new THREE.BoxGeometry(tw, th, 3), [enamel, enamel, enamel, enamel, printed(print(tw, th, (c, w, h) => {
    const k = w / 250
    c.fillStyle = paint.bone; c.fillRect(0, 0, w, h)
    c.fillStyle = paint.ink; c.font = `${27 * k}px ${face.display}`; c.fillText('WORK ORDER', 14 * k, 38 * k)
    c.font = `600 ${15 * k}px ${face.text}`; c.fillText('7 reports, 1 pothole', 14 * k, 64 * k); c.fillText('Crew on the way', 14 * k, 85 * k)
    c.fillStyle = paint.tomato; c.font = `${46 * k}px ${face.display}`; c.fillText('1', 206 * k, 118 * k)
    c.fillStyle = paint.ink; for (let i = 0; i < 24; i++) c.fillRect((14 + i * 5) * k, 102 * k, (i * 7 % 3 + 1) * k, 20 * k)
  })), enamel].map((m, i) => i === 4 ? m : lacquer('bone')))
  ticket.userData.own = true
  parent.add(ticket)

  /* reports: one from every house, thrown at the hole as the ball gets there */
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(R * .55, 20, 14), new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: .7 }), lit.length)
  balls.castShadow = true; balls.frustumCulled = false
  lit.forEach((_, i) => balls.setColorAt(i, tint((['yellow', 'tomato', 'bone', 'cobalt', 'pink', 'tomato', 'cobalt'] as Paint[])[i])))
  parent.add(balls)

  /* the crew */
  const crew = new THREE.Group(), body = new Weld(), k = R / 18
  body.add(box(74 * k, 26 * k, 40 * k, 5), 'yellow', 8 * k, -34 * k, 0).add(box(36 * k, 34 * k, 36 * k, 4), 'yellow', 24 * k, -60 * k, 0).add(box(42 * k, 6 * k, 42 * k, 2), 'ink', 24 * k, -78 * k, 0)
    .add(box(26 * k, 18 * k, 37 * k, 2), 'sky', 24 * k, -62 * k, 0).add(box(6 * k, 22 * k, 6 * k, 2), 'ink', -14 * k, -54 * k, 8 * k)
  body.build(crew)
  const wheel = new THREE.CylinderGeometry(18 * k, 18 * k, 46 * k, 28).rotateX(Math.PI / 2), wheels = [-30, 36].map((x, i) => { const w = mesh(wheel, i ? lacquer('ink') : steel); w.position.set(x * k, 18 * k, 0); w.userData.own = !i; crew.add(w); return w })
  wheels.forEach(w => { const bolt = mesh(box(24 * k, 5 * k, 48 * k, 1), lacquer('tomato')); w.add(bolt) })
  parent.add(crew)
  const patch = mesh(box(half * 2 - 3, thick * .8, half * 2 - 3, 2), lacquer('tomato')); parent.add(patch)

  const matrix = new THREE.Matrix4()
  bench.station({
    name: 'mamdani',
    update: ({ time, top, bottom }) => {
      if (bottom < s.y - 400 || top > s.b + 400) return
      lit.forEach((from, i) => {
        const t = Math.min(1, Math.max(0, (time - (fell - .42 + (i * 5 % 7) * .085)) / .62)), ty = throat - R * 1.4
        const x = from.x + (hole - from.x) * Math.min(1, t * 1.3), zz = from.z + (z - from.z) * Math.min(1, t * 1.3)
        const y = from.y + (ty - from.y) * t * t - Math.sin(Math.min(1, t * 1.3) * Math.PI) * 88 * u
        balls.setMatrixAt(i, matrix.makeScale(...(t >= 1 ? [0, 0, 0] : [1, 1, 1]) as [number, number, number]).setPosition(x, -y, zz))
      })
      balls.instanceMatrix.needsUpdate = true
      const out = smooth(filed, filed + .55, time)
      ticket.visible = out > .01
      ticket.position.set(slot + tw * (out - .5), -(desk.y + R * 1.6 + out * th * .3), deep * .5 + out * R * 2.2)
      ticket.rotation.set(0, 0, out * -.06)
      dial.rotation.z = 1.1 - smooth(fell - .3, filed + .1, time) * 2.2
      const drive = smooth(fell + .25, fell + 1.9, time), x = s.r + 60 * k - drive * (s.r + 60 * k - hole + 30 * k)
      crew.position.set(x, -road, z)
      wheels.forEach(w => { w.rotation.z = -x / (18 * k) })
      crew.visible = drive > .001
      patch.position.set(hole, -(road + thick * .42 + (1 - smooth(fell + 1.0, fell + 1.35, time)) * -170 * u), z)
      patch.visible = time > fell + .95
    },
  })

  /* out of the bottom, and away along the skirting */
  const lead = find('mamdani-lead')
  pipe(bench, hole, desk.y + desk.h / 2 - 2, desk.y + desk.h / 2 + R * 2.8, 'cobalt', 'bone', z)
  track.hop([hole, desk.y + desk.h / 2 + R * 2.8, z], 0, true)
  track.hop([hole - R * .6, lead.y - R, R * 2.6], 0)
  track.mark(() => sound.play('clack'))
  rails(bench, track.roll([[lead.x + R * 4, lead.y + R * 2]], { from: 300, to: 760 }), 'ink')
}
