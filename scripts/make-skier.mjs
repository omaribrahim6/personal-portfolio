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
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import * as THREE from 'three'

const DIR = '.data/tripo/interests'
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0), FORWARD = V(0, 0, 1)
const rad = THREE.MathUtils.degToRad
const { smoothstep, lerp, clamp } = THREE.MathUtils
const turn = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), order))

/* ------------------------------------------------------------------ the hiking model */

const file = readFileSync(`${DIR}/hike.glb`)
const jsonLength = file.readUInt32LE(12)
const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString())
const bin = new Uint8Array(file.subarray(28 + jsonLength)).slice()
const accessor = (index, Type, size) => {
  const a = json.accessors[index], view = json.bufferViews[a.bufferView]
  return new Type(bin.buffer, (view.byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * size)
}
const { attributes, indices } = json.meshes[0].primitives[0]
const raw = { p: accessor(attributes.POSITION, Float32Array, 3), n: accessor(attributes.NORMAL, Float32Array, 3), uv: accessor(attributes.TEXCOORD_0, Float32Array, 2), index: accessor(indices, Uint32Array, 1) }
const count = raw.p.length / 3
// Tripo's models face +X and are centred; this one is turned to face +Z and stood on the ground.
const points = Array.from({ length: count }, (_, i) => V(-raw.p[i * 3 + 2], raw.p[i * 3 + 1] + .5, raw.p[i * 3]))
const normals = Array.from({ length: count }, (_, i) => V(-raw.n[i * 3 + 2], raw.n[i * 3 + 1], raw.n[i * 3]))

const picture = json.bufferViews[json.images[0].bufferView]
const texture = Buffer.from(bin.subarray(picture.byteOffset ?? 0, (picture.byteOffset ?? 0) + picture.byteLength))
const { data: pixels, info } = await sharp(texture).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const colourAt = (u, v) => {
  const x = clamp(Math.floor(u * info.width), 0, info.width - 1), y = clamp(Math.floor(v * info.height), 0, info.height - 1), at = (y * info.width + x) * 3
  return [pixels[at], pixels[at + 1], pixels[at + 2]]
}
const colours = Array.from({ length: count }, (_, i) => colourAt(raw.uv[i * 2], raw.uv[i * 2 + 1]))
const isSkin = ([r, g, b]) => r > 120 && r - b > 60
const isHead = ([r, , b]) => r - b > 9

// Texture seams split vertices that are one point on the surface. They have to move together.
const same = new Map(), weld = new Int32Array(count)
points.forEach((p, i) => { const key = `${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)}`; if (!same.has(key)) same.set(key, i); weld[i] = same.get(key) })
const near = Array.from({ length: count }, () => new Set())
for (let t = 0; t < raw.index.length; t += 3) for (let k = 0; k < 3; k++) {
  const a = weld[raw.index[t + k]], b = weld[raw.index[t + (k + 1) % 3]]
  if (a !== b) { near[a].add(b); near[b].add(a) }
}

/* ------------------------------------------------------------------ 1. which bone moves what */

const ARMPIT = .495
// His thumbs touch his pockets, so trousers are told apart by where they are and by their colour.
const isTrouser = ([r, g, b]) => r > 80 && g > 72 && r - b > 12 && r - b < 58 && r - g < 36
const inArm = (i, side) => points[i].y < ARMPIT && points[i].y > .295 && points[i].x * side > (points[i].y > .47 ? .107 : .1125) && !(points[i].y < .4 && isTrouser(colours[i]))
/** Everything joined to the hand without going above the armpit: the arm, and nothing of the jacket beside it. */
function armOf(side) {
  let hand = -1
  for (let i = 0; i < count; i++) if (weld[i] === i && points[i].y < .36 && points[i].y > .3 && points[i].x * side > .15 && (hand < 0 || points[i].x * side > points[hand].x * side)) hand = i
  const found = new Set([hand]), queue = [hand]
  while (queue.length) for (const next of near[queue.pop()]) if (!found.has(next) && inArm(next, side)) { found.add(next); queue.push(next) }
  return found
}
const arms = { L: armOf(1), R: armOf(-1) }

const BONES = ['pelvis', 'chest', 'head', 'thighL', 'shinL', 'thighR', 'shinR', 'upperL', 'foreL', 'upperR', 'foreR']
const B = Object.fromEntries(BONES.map((name, i) => [name, i]))
let weights = points.map((p, i) => {
  const w = new Float32Array(BONES.length), side = p.x >= 0 ? 'L' : 'R'
  const arm = arms[side].has(weld[i]) ? 1 : p.y >= ARMPIT && p.y < .68 ? smoothstep(Math.abs(p.x), .088, .13) * (1 - smoothstep(p.y, .59, .665)) : 0
  const fore = 1 - smoothstep(p.y, .455, .515)
  w[B[`upper${side}`]] = arm * (1 - fore)
  w[B[`fore${side}`]] = arm * fore
  const rest = 1 - arm
  // The whites of his eyes are nobody's colour, so everything at the front above the collar is his face.
  const head = (p.y > .66 && isHead(colours[i])) || (p.y > .7 && p.z > .04) || p.y > .8 ? 1 : 0
  const leg = 1 - smoothstep(p.y, .29, .375), shin = 1 - smoothstep(p.y, .165, .235)
  const chest = smoothstep(p.y, .37, .52)
  w[B.head] = rest * head
  const body = rest * (1 - head)
  w[B[`thigh${side}`]] = body * leg * (1 - shin)
  w[B[`shin${side}`]] = body * leg * shin
  w[B.pelvis] = body * (1 - leg) * (1 - chest)
  w[B.chest] = body * (1 - leg) * chest
  return w
})
// Let neighbours agree, so nothing creases where one bone hands over to the next.
for (let pass = 0; pass < 7; pass++) {
  const next = weights.slice()
  for (let i = 0; i < count; i++) if (weld[i] === i && near[i].size) {
    const w = new Float32Array(BONES.length)
    for (const k of near[i]) for (let b = 0; b < w.length; b++) w[b] += weights[k][b] / near[i].size
    for (let b = 0; b < w.length; b++) w[b] = (w[b] + weights[i][b]) / 2
    next[i] = w
  }
  weights = next.map((_, i) => next[weld[i]])
}

/* ------------------------------------------------------------------ 2. the turn */

const REST = {
  hip: side => V(side * .062, .335, .012), knee: side => V(side * .083, .2, .035), ankle: side => V(side * .1, .085, .012),
  shoulder: side => V(side * .122, .6, .012), elbow: side => V(side * .155, .485, .025), wrist: side => V(side * .163, .375, .045),
  waist: V(0, .4, 0), neck: V(0, .685, -.005),
}
/** The skis: across the hill, tipped onto their edges, the outside one ahead a little less. */
const SLOPE = { yaw: -30, edge: 13 }
const skiTurn = turn(0, SLOPE.yaw, 0).multiply(turn(0, 0, SLOPE.edge))
const STANCE = .098, BINDING = .036
const footAt = side => V(side * STANCE, side > 0 ? 0 : 0, side > 0 ? -.03 : .045).applyQuaternion(turn(0, SLOPE.yaw, 0)).setY(BINDING)

const pose = {}
const bone = (name, from, to, rotation) => { pose[name] = p => p.clone().sub(from).applyQuaternion(rotation).add(to); pose[name].turn = rotation }
/** The rotation that takes one direction, and a hint of which way is front, to another. */
function swing(from, fromFront, to, toFront) {
  const frame = (y, z) => { const up = y.clone().normalize(), side = up.clone().cross(z).normalize(); return new THREE.Matrix4().makeBasis(side, up, side.clone().cross(up)) }
  return new THREE.Quaternion().setFromRotationMatrix(frame(to, toFront).multiply(frame(from, fromFront).transpose()))
}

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

const isTrainer = i => points[i].y < .092 && !isTrouser(colours[i])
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

const posed = points.map((p, i) => {
  const to = V(0, 0, 0), n = V(0, 0, 0)
  weights[i].forEach((w, b) => { if (w > .0005) { to.addScaledVector(pose[BONES[b]](p), w); n.addScaledVector(normals[i].clone().applyQuaternion(pose[BONES[b]].turn), w) } })
  return { p: to, n: n.normalize() }
})

/* ------------------------------------------------------------------ 3. the gear */

// Swatches, each a run from dark to light, in a strip under his own texture.
const SWATCH = {
  helmet: ['#24252d', '#5b5e6b'], black: ['#17171d', '#3a3a44'], glove: ['#15151b', '#474752'], boot: ['#2b2d38', '#6c7080'],
  white: ['#c9c6d2', '#fdfaf4'], lens: ['#4a1fae', '#2a3be0', '#2f86ff', '#7fe0ff'], buckle: ['#b9bcc8', '#f2f3f7'], accent: ['#a3202b', '#ff5a4c'], pole: ['#23242c', '#5d606d'],
}
const STRIP = .0625
const names = Object.keys(SWATCH)
const swatch = (name, tone) => [(names.indexOf(name) + .12 + clamp(tone, 0, 1) * .76) / names.length, 1 - STRIP / 2]

const out = { p: [], n: [], uv: [], index: [] }
const put = (p, n, uv) => { out.p.push(p); out.n.push(n); out.uv.push(uv); return out.p.length - 1 }

/** Add a part made as a three.js geometry. `tone` says how light its colour is at a point; `hard` keeps its facets. */
function add(geometry, name, place, { tone = () => .5, hard = false, paint } = {}) {
  let g = geometry
  if (hard) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals() }
  const position = g.getAttribute('position'), normal = g.getAttribute('normal'), start = out.p.length
  const spin = new THREE.Quaternion(), at = V(0, 0, 0), scale = V(1, 1, 1)
  place.decompose(at, spin, scale)
  const facing = new THREE.Matrix3().getNormalMatrix(place)
  const faces = g.index ? Array.from(g.index.array) : Array.from({ length: position.count }, (_, i) => i)
  for (let i = 0; i < position.count; i++) {
    const p = V(0, 0, 0).fromBufferAttribute(position, i), n = V(0, 0, 0).fromBufferAttribute(normal, i)
    // A facet is one colour, taken from its middle.
    const spot = hard ? [0, 1, 2].reduce((sum, k) => sum.add(V(0, 0, 0).fromBufferAttribute(position, i - i % 3 + k)), V(0, 0, 0)).divideScalar(3) : p
    const [which, light] = paint?.(spot, n) ?? [name, tone(spot, n)]
    put(p.clone().applyMatrix4(place), n.clone().applyMatrix3(facing).normalize(), swatch(which, light))
  }
  for (const i of faces) out.index.push(start + i)
}
const matrix = (at, spin = new THREE.Quaternion(), scale = V(1, 1, 1)) => new THREE.Matrix4().compose(at, spin, scale)
/** Follow a bone: from where something is on the standing figure to where the bone has taken it. */
const riding = name => { const o = pose[name](V(0, 0, 0)); return matrix(o, pose[name].turn) }
/** A skin over a stack of rings. Each ring is a list of points; the ends are closed. */
function loft(rings, closed = true) {
  const around = rings[0].length, position = [], index = []
  for (const ring of rings) for (const p of ring) position.push(p.x, p.y, p.z)
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < around; i++) {
    const a = r * around + i, b = r * around + (i + 1) % around, c = a + around, d = b + around
    index.push(a, b, c, b, d, c)
  }
  if (closed) [[0, false], [rings.length - 1, true]].forEach(([r, last]) => {
    const middle = rings[r].reduce((sum, p) => sum.add(p), V(0, 0, 0)).divideScalar(around), m = position.length / 3
    position.push(middle.x, middle.y, middle.z)
    for (let i = 0; i < around; i++) { const a = r * around + i, b = r * around + (i + 1) % around; index.push(...(last ? [a, b, m] : [b, a, m])) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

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
      kept.set(key, glove ? put(p.clone().addScaledVector(n, .0075), n, swatch('glove', ((r + g + b) / 3 - 60) / 130)) : put(p, n, [raw.uv[i * 2], raw.uv[i * 2 + 1] * (1 - STRIP)]))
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

/* ------------------------------------------------------------------ write it as Tripo would have */

const strip = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="128">${names.map((name, i) => `<linearGradient id="${name}">${SWATCH[name].map((colour, k, all) => `<stop offset="${.1 + .8 * k / (all.length - 1)}" stop-color="${colour}"/>`).join('')}</linearGradient><rect x="${i * 2048 / names.length}" width="${2048 / names.length + 1}" height="128" fill="url(#${name})"/>`).join('')}</svg>`)
const image = await sharp({ create: { width: 2048, height: 2048, channels: 3, background: '#000' } })
  .composite([{ input: await sharp(texture).resize(2048, 1920, { fit: 'fill' }).toBuffer(), left: 0, top: 0 }, { input: strip, left: 0, top: 1920 }]).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer()

const box = new THREE.Box3().setFromPoints(out.p)
const blocks = [
  Uint32Array.from(out.index),
  Float32Array.from(out.p.flatMap(p => [p.z, p.y, -p.x])),
  Float32Array.from(out.uv.flat()),
  Float32Array.from(out.n.flatMap(n => [n.z, n.y, -n.x])),
  new Uint8Array(image),
]
let length = 0
const views = blocks.map(block => { const view = { buffer: 0, byteOffset: length, byteLength: block.byteLength }; length += Math.ceil(block.byteLength / 4) * 4; return view })
const body = Buffer.alloc(length)
blocks.forEach((block, i) => Buffer.from(block.buffer, block.byteOffset, block.byteLength).copy(body, views[i].byteOffset))
const vertices = out.p.length
const document = {
  asset: { version: '2.0', generator: 'make-skier' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'ski', mesh: 0 }],
  meshes: [{ name: 'ski', primitives: [{ attributes: { POSITION: 1, NORMAL: 3, TEXCOORD_0: 2 }, indices: 0, material: 0 }] }],
  materials: [{ name: 'ski', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: .9 } }],
  textures: [{ source: 0 }], images: [{ mimeType: 'image/jpeg', bufferView: 4 }],
  accessors: [
    { bufferView: 0, componentType: 5125, count: out.index.length, type: 'SCALAR' },
    { bufferView: 1, componentType: 5126, count: vertices, type: 'VEC3', min: [box.min.z, box.min.y, -box.max.x], max: [box.max.z, box.max.y, -box.min.x] },
    { bufferView: 2, componentType: 5126, count: vertices, type: 'VEC2' },
    { bufferView: 3, componentType: 5126, count: vertices, type: 'VEC3' },
  ],
  bufferViews: views, buffers: [{ byteLength: length }],
}
let text = Buffer.from(JSON.stringify(document))
text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)])
const head = Buffer.alloc(20)
head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16)
const chunk = Buffer.alloc(8)
chunk.writeUInt32LE(length, 0); chunk.write('BIN\0', 4)
writeFileSync(`${DIR}/ski.glb`, Buffer.concat([head, text, chunk, body]))
console.log(`ski: ${vertices} vertices, ${out.index.length / 3} triangles, ${V(0, 0, 0).subVectors(box.max, box.min).toArray().map(v => v.toFixed(3)).join(' × ')}`)
