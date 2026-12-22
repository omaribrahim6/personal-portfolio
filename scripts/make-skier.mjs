// Makes the skiing Omar out of the hiking one, so the two are the same person in the same jacket.
//
//   node scripts/make-skier.mjs && node scripts/bake-interests.mjs
//
// Reads  .data/tripo/interests/hike.glb
// Writes .data/tripo/interests/ski.glb, in the layout Tripo uses, for bake-interests.mjs to finish
//
// The hiking model stands straight with his arms clear of his sides, which is what makes this possible:
//
//   1. every vertex is given to the bones near it (pelvis, chest, head, and two joints in each limb),
//   2. the bones are put in a carving turn: feet on the skis, knees found from where the hips and feet are,
//   3. his trainers come off and his hands go dark, and the gear is built round him: helmet, goggles, boots,
//      skis and poles. It is painted from a strip of swatches added under his own texture.
//
// Units: he is 1 tall, standing on y = 0, facing +Z. His left is +X.
import * as THREE from 'three'
import { arms, clamp, colourAt, colours, FORWARD, isHead, isSkin, isTrainer, lerp, loft, matrix, parts, points, rad, raw, REST, skeleton, smoothstep, swing, turn, UP, V, weld } from './figure.mjs'

/* ------------------------------------------------------------------ 1. the turn */

/** The skis: across the hill, tipped onto their edges, the outside one ahead a little less. */
const SLOPE = { yaw: -30, edge: 13 }
const skiTurn = turn(0, SLOPE.yaw, 0).multiply(turn(0, 0, SLOPE.edge))
const STANCE = .098, BINDING = .036
const footAt = side => V(side * STANCE, side > 0 ? 0 : 0, side > 0 ? -.03 : .045).applyQuaternion(turn(0, SLOPE.yaw, 0)).setY(BINDING)

const { pose, bone, posing } = skeleton()
const pelvisTurn = turn(17, SLOPE.yaw * .62, 5)
const pelvisAt = V(.012, .292, -.072)
bone('pelvis', V(0, .335, .012), pelvisAt, pelvisTurn)
const chestTurn = turn(27, SLOPE.yaw * .22, -3)
bone('chest', REST.waist, pose.pelvis(REST.waist), chestTurn)
bone('head', REST.neck, pose.chest(REST.neck), turn(3, -4, 3))

for (const [name, side] of [['L', 1], ['R', -1]]) {
  const hip = pose.pelvis(REST.hip(side)), ankle = footAt(side).add(V(0, .076, -.008).applyQuaternion(skiTurn))
  const thigh = REST.hip(side).distanceTo(REST.knee(side)), shin = REST.knee(side).distanceTo(REST.ankle(side))
  const reach = ankle.clone().sub(hip), far = Math.min(reach.length(), (thigh + shin) * .998)
  const out = Math.acos(clamp((thigh * thigh + far * far - shin * shin) / (2 * thigh * far), -1, 1))
  // Knees go where the skis point, and a little into the turn.
  const front = FORWARD.clone().applyQuaternion(turn(0, SLOPE.yaw * .8 + side * 6, 0)), along = reach.clone().normalize()
  const bend = front.clone().addScaledVector(along, -front.dot(along)).normalize()
  const knee = hip.clone().addScaledVector(along, Math.cos(out) * thigh).addScaledVector(bend, Math.sin(out) * thigh)
  bone(`thigh${name}`, REST.hip(side), hip, swing(REST.hip(side).sub(REST.knee(side)), FORWARD, hip.clone().sub(knee), front))
  bone(`shin${name}`, REST.knee(side), knee, swing(REST.knee(side).sub(REST.ankle(side)), FORWARD, knee.clone().sub(ankle), front))

  const shoulder = pose.chest(REST.shoulder(side))
  const upper = side > 0 ? V(.62, -.6, .42) : V(-.62, -.66, .3), fore = side > 0 ? V(.2, -.12, .9) : V(-.3, -.2, .9)
  const upperTurn = swing(REST.shoulder(side).sub(REST.elbow(side)), FORWARD, upper.clone().negate(), V(0, .5, 1))
  bone(`upper${name}`, REST.shoulder(side), shoulder, upperTurn)
  const elbow = pose[`upper${name}`](REST.elbow(side))
  bone(`fore${name}`, REST.elbow(side), elbow, swing(REST.elbow(side).sub(REST.wrist(side)), FORWARD, fore.clone().negate(), V(0, 1, .1)))
}

// His hair is pressed flat where the helmet goes.
const SKULL = { at: V(0, .868, -.012), size: V(.156, .15, .168) }
for (const [i, p] of points.entries()) if ((p.y > .885 || (p.y > .8 && (p.z < 0 || Math.abs(p.x) > .1))) && isHead(colours[i]) && !isSkin(colours[i])) {
  const off = p.clone().sub(SKULL.at), depth = Math.hypot(off.x / SKULL.size.x, off.y / SKULL.size.y, off.z / SKULL.size.z)
  if (depth > .88) p.copy(SKULL.at).addScaledVector(off, .88 / depth)
}

// And his trouser legs are taken in at the ankle, to go inside a boot.
for (const [i, p] of points.entries()) if (p.y < .13 && !isTrainer(i)) {
  const ankle = REST.ankle(Math.sign(p.x)), slim = lerp(.74, 1, smoothstep(p.y, .08, .13))
  p.set(ankle.x + (p.x - ankle.x) * slim, p.y, ankle.z + (p.z - ankle.z) * slim)
}

const posed = posing()

/* ------------------------------------------------------------------ 2. the gear */

// Swatches, each a run from dark to light, in a strip under his own texture.
const SWATCH = {
  helmet: ['#24252d', '#5b5e6b'], black: ['#17171d', '#3a3a44'], glove: ['#15151b', '#474752'], boot: ['#2b2d38', '#6c7080'],
  white: ['#c9c6d2', '#fdfaf4'], lens: ['#4a1fae', '#2a3be0', '#2f86ff', '#7fe0ff'], buckle: ['#b9bcc8', '#f2f3f7'], accent: ['#a3202b', '#ff5a4c'], pole: ['#23242c', '#5d606d'],
}
const { put, out, add, write, swatch, own } = parts(SWATCH)
const riding = name => matrix(pose[name](V(0, 0, 0)), pose[name].turn)

// Him, with his trainers off and gloves on.
const kept = new Map()
const isHand = i => (arms.L.has(weld[i]) || arms.R.has(weld[i])) && points[i].y < .43
for (let t = 0; t < raw.index.length; t += 3) {
  const face = [raw.index[t], raw.index[t + 1], raw.index[t + 2]]
  if (face.filter(isTrainer).length >= 2) continue
  // Where a sleeve is welded to the jacket beside it, the weld is cut if it would be pulled out of shape.
  const sleeve = face.filter(i => arms.L.has(weld[i]) || arms.R.has(weld[i])).length
  const longest = at => Math.max(...[0, 1, 2].map(k => at(face[k]).distanceTo(at(face[(k + 1) % 3]))))
  if (sleeve && sleeve < 3 && longest(i => posed[i].p) > 1.9 * longest(i => points[i])) continue
  const middle = [0, 1].map(k => face.reduce((sum, i) => sum + raw.uv[i * 2 + k], 0) / 3)
  const glove = face.every(isHand) && (isSkin(colourAt(...middle)) || face.filter(i => isSkin(colours[i])).length >= 2)
  for (const i of face) {
    const key = `${i}${glove ? 'g' : ''}`
    if (!kept.has(key)) {
      const { p, n } = posed[i], [r, g, b] = colours[i]
      // A glove is thicker than a hand, and keeps the shading that was painted on the skin.
      kept.set(key, glove ? put(p.clone().addScaledVector(n, .0075), n, swatch('glove', ((r + g + b) / 3 - 60) / 130)) : put(p, n, own(raw.uv[i * 2], raw.uv[i * 2 + 1])))
    }
    out.index.push(kept.get(key))
  }
}

// The helmet: a shell round his hair, open at the face, down over the ears and round the back of the neck.
const headOn = riding('head')
const shellPoint = (a, e, grow = 1) => {
  // a: round from the front; e: down from the crown, 0 to 1 at the rim. A little squarer than a ball.
  const face = smoothstep(Math.cos(a), .42, .8), cheek = Math.exp(-Math.pow((Math.abs(a) - 1.5) / .5, 2))
  const rim = lerp(lerp(2.02, 2.16, cheek), 1.37, face)
  const down = e * rim, r = Math.sin(down), c = Math.cos(down)
  const square = v => Math.sign(v) * Math.pow(Math.abs(v), .9)
  return V(square(Math.sin(a) * r) * SKULL.size.x * grow, square(c) * SKULL.size.y * grow, square(Math.cos(a) * r) * SKULL.size.z * grow).add(SKULL.at)
}
const AROUND = 40
const shell = (levels, grow) => levels.map(e => Array.from({ length: AROUND }, (_, i) => shellPoint(-i / AROUND * Math.PI * 2, e, grow)))
const levels = [.04, .16, .3, .44, .58, .72, .86, .97, 1]
const inner = shell([1, .9, .7], .93)
add(loft([...shell(levels.slice(0, -1), 1), ...shell([1], .985), ...inner], true), 'helmet', headOn, {
  paint: (p, n) => {
    const v = (p.y - SKULL.at.y) / SKULL.size.y
    return n.dot(p.clone().sub(SKULL.at)) < 0 ? ['black', .2] : v < -.42 ? ['black', .55] : ['helmet', .32 + v * .4]
  },
})
// A ridge over the brow.
const brow = [-1, -.8, -.55, -.28, 0, .28, .55, .8, 1].map(k => shellPoint(k * .74, .965, 1.012))
add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(brow), 40, .0085, 8), 'black', headOn, { tone: () => .5 })
// The strap under his chin.
for (const side of [-1, 1]) {
  const strap = new THREE.CatmullRomCurve3([shellPoint(side * 1.15, .97, .98), V(side * .112, .752, .045), V(side * .07, .7, .085), V(0, .686, .1)])
  add(new THREE.TubeGeometry(strap, 18, .0052, 6), 'black', headOn, { tone: () => .75 })
}

// The goggles, pushed up on the helmet so you can see him: a frame, a mirrored lens and the strap round the back.
const GOGGLES = { e: .62, half: .8, tall: .23 }
const gogglesAt = (a, v, grow) => {
  // The nose notch in the middle of the lower edge, and corners that round off.
  const u = a / GOGGLES.half, corner = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 5)))
  const notch = v > 0 ? .3 * Math.exp(-Math.pow(u / .2, 2)) : 0
  return shellPoint(a, GOGGLES.e + v * GOGGLES.tall * Math.max(.12, corner) * (1 - notch), grow)
}
function gogglePatch(reach, grow, bulge) {
  const wide = 28, tall = 10, position = [], index = []
  for (let k = 0; k <= tall; k++) for (let i = 0; i <= wide; i++) {
    const u = i / wide * 2 - 1, v = k / tall * 2 - 1
    const p = gogglesAt(u * GOGGLES.half * reach, v * reach, grow + bulge * (1 - Math.pow(Math.abs(u), 4)) * (1 - Math.pow(Math.abs(v), 4)))
    position.push(p.x, p.y, p.z)
    if (k < tall && i < wide) { const a = k * (wide + 1) + i, b = a + 1, c = a + wide + 1; index.push(a, c, b, b, c, c + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const rimOf = (reach, grow) => Array.from({ length: 56 }, (_, i) => {
  const a = -i / 56 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s))
  return gogglesAt(c * k * GOGGLES.half * reach, s * k * reach, grow)
})
add(loft([rimOf(1.06, 1.0), rimOf(1.08, 1.09), rimOf(1.0, 1.135), rimOf(.9, 1.13)], false), 'black', headOn, { tone: (p, n) => .45 + n.y * .3 })
add(gogglePatch(.94, 1.125, .035), 'lens', headOn, {
  // What is reflected in it: sky above, the slope below, violet where it curves away.
 tone: p => .5 + (p.y - .93) / .06 * .3 + p.x * 1.2 - Math.pow(Math.abs(p.x) / .12, 4) * .45,
})
const band = []
for (let i = 0; i <= 44; i++) band.push(GOGGLES.half * .98 + i / 44 * (Math.PI * 2 - GOGGLES.half * 1.96))
/** The shell at a height, whatever its rim is doing there. */
const shellAt = (a, y, grow) => {
  let low = 0, high = 1
  for (let k = 0; k < 24; k++) { const e = (low + high) / 2; if (shellPoint(a, e).y > y) low = e; else high = e }
  return shellPoint(a, (low + high) / 2, grow)
}
const strapTop = gogglesAt(GOGGLES.half * .98, -.6, 1).y, strapFoot = gogglesAt(GOGGLES.half * .98, .7, 1).y
const strapRing = (k, grow) => band.map(a => shellAt(a > Math.PI ? a - Math.PI * 2 : a, lerp(strapTop, strapFoot, k) - .012 * Math.sin((a - band[0]) / (band[44] - band[0]) * Math.PI), grow))
{
  const rows = [strapRing(0, 1.002), strapRing(.04, 1.025), strapRing(.96, 1.025), strapRing(1, 1.002)], position = [], index = []
  rows.flat().forEach(p => position.push(p.x, p.y, p.z))
  for (let r = 0; r < 3; r++) for (let i = 0; i < 44; i++) { const a = r * 45 + i, c = a + 45; index.push(a, c, a + 1, a + 1, c, c + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals()
  add(g, 'black', headOn, { tone: () => .72 })
}

// Boots, skis and bindings, each foot in the frame of its own ski.
for (const [name, side] of [['L', 1], ['R', -1]]) {
  const ski = matrix(footAt(side).setY(.012 + Math.sin(rad(SLOPE.edge)) * .034), skiTurn)
  // The ski, tail to tip: narrow under the boot, wide at the shovel, and turned up at the end.
  const TAIL = -.37, TIP = .5
  const across = 10
  const slice = z => {
    const t = (z - TAIL) / (TIP - TAIL)
    const wide = (.031 + .011 * Math.pow(Math.abs(t - .46) * 2, 2)) * (t > .9 ? Math.sqrt(Math.max(.02, 1 - Math.pow((t - .9) / .1, 2))) : t < .03 ? lerp(.8, 1, t / .03) : 1)
    const lift = t > .8 ? Math.pow((t - .8) / .2, 2) * .062 : t < .04 ? Math.pow((.04 - t) / .04, 2) * .006 : 0
    const thick = t > .8 ? .0055 : .0085
    return [[-1, -1], [-.5, -1], [.5, -1], [1, -1], [1, 0], [.9, 1], [.4, 1], [-.4, 1], [-.9, 1], [-1, 0]].slice(0, across).map(([x, y]) => V(x * wide, lift + (y + 1) / 2 * thick * 1.4, z))
  }
  const cuts = [...Array(27)].map((_, i) => TAIL + (TIP - TAIL) * .8 * i / 26).concat([...Array(12)].map((_, i) => TAIL + (TIP - TAIL) * (.8 + .2 * (i + 1) / 12)))
  add(loft(cuts.map(slice)), 'white', ski, {
    hard: true,
    paint: (p, n) => {
      const row = cuts.findIndex(z => z > p.z), t = ((cuts[row - 1] + cuts[row]) / 2 - TAIL) / (TIP - TAIL)
      if (n.y < -.3) return ['black', .5]
      if (t > .955 || t < .035) return ['black', .4]
      if (Math.abs(n.y) < .5) return ['black', .8]
      // The same marks as his own pair: dark blocks fore and aft of the boot on a white ski.
      if ((t > .66 && t < .735) || (t > .16 && t < .22)) return ['black', .35]
      if (t > .745 && t < .765) return ['accent', .6]
      return ['white', .55 + (t - .5) * .5]
    },
  })
  const box = (w, h, d, at, colour, tone, tilt = 0) => add(new THREE.BoxGeometry(w, h, d, 1, 1, 1), colour, ski.clone().multiply(matrix(at, turn(tilt, 0, 0))), { hard: true, tone: (_, n) => tone + n.y * .2 })
  box(.046, .018, .05, V(0, .02, .105), 'black', .5)
  box(.042, .026, .03, V(0, .03, .118), 'accent', .5)
  box(.046, .02, .055, V(0, .021, -.098), 'black', .5)
  box(.036, .038, .022, V(0, .036, -.112), 'accent', .5, -12)

  // The boot: a stiff shell with a square toe and heel, and a cuff that leans forward into his shin.
  const ring = (y, z, w, back, front, lean = 0) => Array.from({ length: 16 }, (_, i) => {
    const a = i / 16 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), soft = v => Math.sign(v) * Math.pow(Math.abs(v), .72)
    return V(soft(s) * w, y + c * lean, z + (c > 0 ? soft(c) * front : soft(c) * back))
  })
  const boot = ski.clone().multiply(matrix(V(0, .024, 0)))
  add(loft([ring(0, 0, .04, .09, .1), ring(.012, 0, .044, .094, .104), ring(.03, 0, .046, .093, .1), ring(.052, -.005, .047, .088, .082, -.004), ring(.07, -.01, .047, .08, .064, -.008)]), 'boot', boot, { hard: true, tone: (p, n) => .28 + n.y * .3 + n.z * .14 + (p.y < .012 ? -.3 : 0) })
  add(loft([ring(.055, -.008, .041, .066, .056, -.004), ring(.08, -.002, .039, .056, .054, .002), ring(.105, .012, .036, .046, .046, .008)]), 'boot', boot, { hard: true, tone: (p, n) => .5 + n.y * .2 + n.z * .16 })
  for (const [y, z, w] of [[.04, .092, .05], [.057, .075, .052], [.074, .058, .05]]) {
    add(new THREE.BoxGeometry(w, .0085, .012), 'buckle', boot.clone().multiply(matrix(V(0, y, z), turn(-44, 0, 0))), { hard: true, tone: (_, n) => .5 + n.y * .3 })
  }
}

// Poles: gripped in each fist, trailing back to the snow.
for (const [name, side] of [['L', 1], ['R', -1]]) {
  const palm = pose[`fore${name}`](V(side * .152, .338, .062))
  const lean = side > 0 ? V(.2, -1, -.5) : V(-.28, -1, -.62)
  const down = lean.normalize(), top = palm.clone().addScaledVector(down, -.05)
  const tip = palm.clone().addScaledVector(down, (palm.y - .004) / -down.y)
  const spin = new THREE.Quaternion().setFromUnitVectors(UP, down.clone().negate())
  const rod = (a, b, r1, r2, colour, tone, seg = 10) => { const l = a.distanceTo(b); add(new THREE.CylinderGeometry(r1, r2, l, seg, 1), colour, matrix(a.clone().add(b).multiplyScalar(.5), spin), { tone: () => tone }) }
  rod(top, palm.clone().addScaledVector(down, .042), .0105, .0095, 'black', .5)
  add(new THREE.SphereGeometry(.0135, 12, 8), 'accent', matrix(top, spin, V(1, .8, 1)), { tone: () => .5 })
  rod(palm.clone().addScaledVector(down, .04), tip.clone().addScaledVector(down, -.03), .0058, .0048, 'buckle', .35)
  rod(palm.clone().addScaledVector(down, .1), palm.clone().addScaledVector(down, .17), .0066, .0064, 'accent', .5)
  rod(tip.clone().addScaledVector(down, -.03), tip, .0046, .0014, 'black', .4)
  add(new THREE.CylinderGeometry(.012, .028, .009, 14), 'black', matrix(tip.clone().addScaledVector(down, -.034), spin), { tone: () => .5 })
}

await write('ski')
