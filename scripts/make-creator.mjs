// Makes the Omar who films himself out of the hiking one: the same head and hands, in a hoodie and baggy jeans,
// talking to his phone on a tripod.
//
//   node scripts/make-creator.mjs && node scripts/bake-interests.mjs
//
// Reads  .data/tripo/interests/hike.glb
// Writes .data/tripo/interests/creator.glb, in the layout Tripo uses, for bake-interests.mjs to finish
//
//   1. the jacket's body and the backpack come off, and a hoodie goes on in their place, up to the sleeves,
//   2. the sleeves, trousers and trainers keep their shape and folds, and are dyed; the trousers are let out,
//   3. one hand goes in the front pocket and the other hangs at his side,
//   4. the tripod and the phone are built in front of him, and what is on the phone's screen is him, drawn from
//      where the phone is.
//
// Units: he is 1 tall, standing on y = 0, facing +Z. His left is +X.
import sharp from 'sharp'
import * as THREE from 'three'
import { arms, clamp, colourAt, colours, FORWARD, isHead, isSkin, isTrainer, isTrouser, lerp, loft, matrix, near, normals, parts, points, raw, REST, skeleton, smoothstep, swing, turn, UP, V, weld } from './figure.mjs'

const SWATCH = {
  hoodie: ['#10241b', '#224a39', '#3b6f58'], jeans: ['#1f2c49', '#3f5c8c', '#7b9bc4'], white: ['#a9a6b4', '#fbf8f2'], grey: ['#4b4d5a', '#a7aab8'],
  black: ['#15151b', '#454552'], glass: ['#10121c', '#2c3350'], red: ['#8f1626', '#ff4d4d'], cord: ['#b8b4ac', '#f4efe4'],
}
const STRIP = .1875, WIDE = .75
const { put, out, add, write, swatch, own } = parts(SWATCH, { strip: STRIP, wide: WIDE })

/* ------------------------------------------------------------------ the cut of the hoodie */

// Height, half its width, how far it comes forward, and how far back.
const CUT = [
  [.362, .107, .121, -.07], [.368, .113, .129, -.077], [.392, .114, .13, -.078], [.398, .115, .132, -.079], [.41, .126, .143, -.088], [.43, .129, .145, -.092], [.47, .127, .142, -.093],
  [.52, .125, .137, -.091], [.56, .125, .131, -.088], [.595, .121, .124, -.083], [.62, .11, .114, -.076], [.642, .092, .103, -.067], [.662, .07, .09, -.054], [.675, .055, .075, -.04],
]
const cutAt = y => {
  let k = 0
  while (k < CUT.length - 2 && CUT[k + 1][0] < y) k++
  const t = clamp((y - CUT[k][0]) / (CUT[k + 1][0] - CUT[k][0]), 0, 1)
  return CUT[k].map((v, j) => lerp(v, CUT[k + 1][j], t))
}
/** How far the cloth stands out in a fold. It hangs from the shoulders and gathers over the hem: long folds from the armpits, short ones low down. */
function fold(a, y) {
  const s = Math.sin(a), low = smoothstep(y, .4, .415) * (1 - smoothstep(y, .44, .52)), high = smoothstep(y, .43, .53) * (1 - smoothstep(y, .59, .64))
  const side = Math.exp(-Math.pow((Math.abs(s) - .8) / .35, 2)), crease = v => 1 - 2 * Math.pow(Math.abs(Math.sin(v / 2)), .7)
  return low * .0055 * crease(a * 8 + y * 70 + 1.5 * Math.sin(a * 3 + 1)) + high * side * .006 * crease(y * 105 + Math.abs(a) * 6) + high * .003 * crease(a * 5 - y * 45 + 2)
}
/** The angle that a point beside him is at, the other way round from `cloth`. */
const angleOf = p => { const [, w, front, back] = cutAt(p.y), z = p.z - .01, root = v => Math.sign(v) * Math.pow(Math.abs(v), 1.25); return Math.atan2(root(p.x / w), root(z / (z > 0 ? front - .01 : .01 - back))) }
/** The cloth at an angle round him from the front, and a height. `off` lifts it, for what is sewn on top. */
function cloth(a, y, off = 0) {
  const [, w, front, back] = cutAt(y), s = Math.sin(a), c = Math.cos(a), square = v => Math.sign(v) * Math.pow(Math.abs(v), .8)
  const grow = 1 + (fold(a, y) + off) / .12
  return V(square(s) * w * grow, y, .01 + (c > 0 ? square(c) * (front - .01) : square(c) * (-back + .01)) * grow)
}

/* ------------------------------------------------------------------ 1. what he keeps, and what it turns into */

const inHead = i => (points[i].y > .66 && isHead(colours[i])) || (points[i].y > .7 && points[i].z > .04) || points[i].y > .8
const inArm = i => arms.L.has(weld[i]) || arms.R.has(weld[i])
const isHand = i => inArm(i) && points[i].y < .43 && isSkin(colours[i])
const light = i => { const [r, g, b] = colours[i]; return (r + g + b) / 3 }
const kindOf = i => {
  const p = points[i], x = Math.abs(p.x)
  if (inHead(i)) return 'head'
  // His left hand is in the pocket, where nobody can see it.
  if (inArm(i)) return !isHand(i) ? 'sleeve' : p.x > 0 ? 'off' : 'hand'
  if (p.y < .092 && isTrainer(i)) return 'trainer'
  if (p.y < .4 && (isTrouser(colours[i]) || p.y < .36) && p.z > -.115) return 'trousers'
  if (p.y > .47 && x > .075 && (p.z > -.062 || x > .14)) return 'sleeve'
  if (p.y > .605) return p.z < -.075 && p.y < .655 ? 'off' : 'hood'
  return 'off'
}
const kind = points.map((_, i) => kindOf(i))

// Where the jacket goes on under the hoodie, it is kept inside it, straps and all, so the hoodie ends in a clean line.
points.forEach((p, i) => {
  if ((kind[i] !== 'sleeve' && kind[i] !== 'hood') || inArm(i) || p.y > .66) return
  const inside = cloth(angleOf(p), p.y, -.013), k = kind[i] === 'sleeve' ? 1 - smoothstep(Math.abs(p.x), .098, .125) : 1 - smoothstep(p.y, .632, .66)
  if (Math.hypot(p.x, p.z - .01) > Math.hypot(inside.x, inside.z - .01)) { p.x = lerp(p.x, inside.x, k); p.z = lerp(p.z, inside.z, k) }
})

/** Average a value with its neighbours', over and over, where `where` says so. */
function settle(values, where, passes) {
  let now = values
  for (let pass = 0; pass < passes; pass++) {
    const next = now.slice()
    for (let i = 0; i < points.length; i++) if (weld[i] === i && where(i) && near[i].size) {
      let sum = 0
      for (const k of near[i]) sum += now[k]
      next[i] = (now[i] + sum / near[i].size) / 2
    }
    now = next.map((_, i) => next[weld[i]])
  }
  return now
}

// The cargo pockets are smoothed away. These are plain jeans.
const pocket = i => kind[i] === 'trousers' && Math.abs(points[i].x) > .082 && points[i].y > .165 && points[i].y < .35
const smooth = ['x', 'y', 'z'].map(axis => settle(points.map(p => p[axis]), pocket, 160))
points.forEach((p, i) => { if (pocket(i)) p.set(smooth[0][i], smooth[1][i], smooth[2][i]) })
const shade = settle(points.map((_, i) => light(i)), i => pocket(i) || kind[i] === 'trousers', 2)
const calm = settle(shade, pocket, 160)

// And they are let out from the hip down, falling over the trainers.
points.forEach((p, i) => {
  if (kind[i] !== 'trousers') return
  const side = Math.sign(p.x) || 1, k = clamp((.335 - p.y) / .25, 0, 1)
  const axis = V(0, 0, 0).lerpVectors(REST.hip(side), REST.ankle(side), k), loose = 1 + .3 * smoothstep(k, 0, .75)
  const x = axis.x + (p.x - axis.x) * loose, z = axis.z + (p.z - axis.z) * loose
  p.set(side * Math.max(Math.abs(x), Math.min(Math.abs(p.x), .006)), p.y - .014 * smoothstep(k, .6, 1), z)
})

// Cloth that has been moved faces another way.
{
  const turned = points.map(() => V(0, 0, 0))
  for (let t = 0; t < raw.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => weld[raw.index[t + k]]), n = points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a]))
    for (const i of [a, b, c]) turned[i].add(n)
  }
  points.forEach((_, i) => { if (kind[i] === 'trousers' && turned[weld[i]].lengthSq() > 0) normals[i].copy(turned[weld[i]]).normalize() })
}

/* ------------------------------------------------------------------ 2. standing there */

const { pose, bone, posing } = skeleton()
const still = turn(0, 0, 0)
for (const name of ['pelvis', 'thighL', 'shinL', 'thighR', 'shinR']) bone(name, V(0, 0, 0), V(0, 0, 0), still)
// Turned a little toward the phone, his head more than his shoulders.
bone('chest', REST.waist, REST.waist, turn(-1.5, -6, 0))
bone('head', REST.neck, pose.chest(REST.neck), turn(-2, -17, -4))
// One arm hangs. The other has its hand in the front pocket, so its elbow goes wherever that puts it.
const POCKET = V(.07, .443, .12)
for (const [name, side] of [['L', 1], ['R', -1]]) {
  const shoulder = pose.chest(REST.shoulder(side)), a = REST.shoulder(side).distanceTo(REST.elbow(side)), b = REST.elbow(side).distanceTo(REST.wrist(side))
  let elbow = shoulder.clone().addScaledVector(V(-.34, -1, .02).normalize(), a), wrist = elbow.clone().addScaledVector(V(-.08, -1, .26).normalize(), b), front = FORWARD
  if (side > 0) {
    wrist = pose.chest(POCKET)
    const reach = wrist.clone().sub(shoulder), far = Math.min(reach.length(), (a + b) * .995), along = reach.normalize(), out = V(1, -.1, -.55)
    const bend = out.addScaledVector(along, -out.dot(along)).normalize(), open = Math.acos((a * a + far * far - b * b) / (2 * a * far))
    elbow = shoulder.clone().addScaledVector(along, Math.cos(open) * a).addScaledVector(bend, Math.sin(open) * a)
    front = V(-.35, .9, .3)
  }
  bone(`upper${name}`, REST.shoulder(side), shoulder, swing(REST.shoulder(side).sub(REST.elbow(side)), FORWARD, shoulder.clone().sub(elbow), V(0, .2, 1)))
  bone(`fore${name}`, REST.elbow(side), elbow, swing(REST.elbow(side).sub(REST.wrist(side)), FORWARD, elbow.clone().sub(wrist), front))
}
const posed = posing()

const tones = points.map((_, i) => {
  const n = posed[i].n, lit = n.y * .12 + n.z * .05
  // Jacket: black cloth with white panels. Only the shading is wanted, so both are brought to the same middle.
  if (kind[i] === 'sleeve' || kind[i] === 'hood') return ['hoodie', .46 + lit + clamp((light(i) > 95 ? light(i) - 165 : light(i) - 45) / 160, -.3, .2)]
  if (kind[i] === 'trousers') return ['jeans', clamp((calm[i] - 62) / 125, .05, .95) + lit * .6]
  if (kind[i] === 'trainer') return points[i].y < .026 ? ['grey', .85 + lit] : colours[i][2] - colours[i][0] > 25 ? ['white', .95] : ['white', .72 + lit * 1.6 + clamp((light(i) - 50) / 200, -.2, .1)]
  return null
})

const faces = []
for (let t = 0; t < raw.index.length; t += 3) {
  const face = [raw.index[t], raw.index[t + 1], raw.index[t + 2]]
  if (face.some(i => kind[i] === 'off')) continue
  const sleeve = face.filter(i => kind[i] === 'sleeve' || kind[i] === 'hand').length
  if (sleeve && sleeve < 3 && face.some(i => kind[i] === 'trousers')) continue
  const longest = at => Math.max(...[0, 1, 2].map(k => at(face[k]).distanceTo(at(face[(k + 1) % 3]))))
  if (longest(i => posed[i].p) > .06) continue
  faces.push(face)
}
// Crumbs of the backpack that nothing holds on to are swept up.
const root = weld.slice(), rootOf = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }
for (const [a, b, c] of faces) { root[rootOf(weld[a])] = rootOf(weld[b]); root[rootOf(weld[b])] = rootOf(weld[c]) }
const size = new Map()
for (const [a] of faces) size.set(rootOf(weld[a]), (size.get(rootOf(weld[a])) ?? 0) + 1)

const kept = new Map()
for (const face of faces) {
  if (size.get(rootOf(weld[face[0]])) < 120) continue
  // A face is all cloth or all skin, by most of its corners, so the edge between them is clean.
  const dyed = face.filter(i => tones[i]), cloth = dyed.length >= 2
  for (const i of face) {
    const which = cloth ? (tones[i] ?? tones[dyed[0]]) : null, key = `${i}${which ? which[0] : ''}`
    if (!kept.has(key)) kept.set(key, put(posed[i].p, posed[i].n, which ? swatch(...which) : own(raw.uv[i * 2], raw.uv[i * 2 + 1])))
    out.index.push(kept.get(key))
  }
}

/* ------------------------------------------------------------------ 3. the hoodie */

const body = matrix(pose.chest(V(0, 0, 0)), pose.chest.turn)
const AROUND = 72
const heights = [.362, .368, .376, .384, .392, .398, .404, .41, ...Array.from({ length: 22 }, (_, i) => .418 + i * .0102), .642, .652, .662, .675]
add(loft(heights.map(y => Array.from({ length: AROUND }, (_, i) => cloth(i / AROUND * Math.PI * 2, y)))), 'hoodie', body, {
  tone: (p, n) => n.y < -.8 ? 0 : p.y < .4 ? .32 + .1 * Math.sin(Math.atan2(p.x, p.z) * 60) : .47 + n.y * .16 + n.z * .06 + fold(angleOf(p), p.y) * 26 - .1 * smoothstep(-p.y, -.43, -.4),
})
// His hips, for the jeans to go up under it.
add(loft([[.306, .07, .03, .036], [.326, .092, .052, .056], [.352, .1, .08, .068], [.4, .098, .085, .07]].map(([y, w, front, back]) => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, c = Math.cos(a); return V(Math.sin(a) * w, y, .01 + c * (c > 0 ? front : back)) }))), 'jeans', matrix(V(0, 0, 0)), { tone: (_, n) => .42 + n.y * .2 })
// The sleeves go on under the shoulder, and the two sides of the hood cross at his throat.
for (const [name, side] of [['L', 1], ['R', -1]]) {
  const from = V(side * .098, .6, .012), to = V(side * .152, .5, .018), along = to.clone().sub(from)
  add(new THREE.CapsuleGeometry(.0425, along.length(), 8, 22), 'hoodie', matrix(pose[`upper${name}`](from.clone().add(to).multiplyScalar(.5)), pose[`upper${name}`].turn.clone().multiply(new THREE.Quaternion().setFromUnitVectors(UP, along.normalize()))), { tone: (_, n) => .46 + n.y * .12 })
  const edge = new THREE.CatmullRomCurve3([V(side * .066, .694, -.02), V(side * .084, .686, .03), V(side * .072, .672, .066), V(side * .04, .656, .092), V(side * -.014, .638, .107 + (side > 0 ? .008 : 0))])
  add(new THREE.TubeGeometry(edge, 24, .0165, 12), 'hoodie', body, { tone: (_, n) => .46 + n.y * .2 })
}

/** Something sewn on: a patch of the same cloth between two edges, standing off it by `off`, across and up. */
function sewn(edge, rows, off, colour, tone) {
  const across = 20, position = [], index = []
  for (let r = 0; r <= rows; r++) for (let i = 0; i <= across; i++) {
    const [a0, a1, y] = edge(r / rows), p = cloth(lerp(a0, a1, i / across), y, off(i / across, r / rows))
    position.push(p.x, p.y, p.z)
    if (r < rows && i < across) { const a = r * (across + 1) + i, c = a + across + 1; index.push(a, a + 1, c, a + 1, c + 1, c) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals()
  add(g, colour, body, { tone })
}
// The front pocket: wide at the bottom, with slanted sides for his hands. His left one is in there, so that side stands open.
sewn(t => { const half = lerp(.66, .36, smoothstep(t, .25, .95)); return [-half, half, lerp(.407, .482, t)] }, 16, (u, t) => {
  const seam = Math.min(1, t * 9, (1 - t) * 9), hand = Math.exp(-Math.pow((u - .95) / .42, 2)) * Math.sin(Math.PI * clamp(t, 0, 1))
  return seam * (.0065 * Math.min(1, u * 12) + .042 * hand) - .002 - (u > .99 && hand < .3 ? .004 : 0)
}, 'hoodie', (p, n) => .56 + n.y * .2 - (p.y > .474 ? .1 : 0))

// The drawstrings, out of the collar and down his chest.
for (const side of [-1, 1]) {
  const hang = [.642, .625, .6, .575, .55 - (side > 0 ? .012 : 0)].map((y, i) => cloth(side * (.2 + i * .012), y, .006))
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hang), 20, .0038, 7), 'cord', body, { tone: (_, n) => .6 + n.y * .3 })
  const end = hang.at(-1), dir = end.clone().sub(hang.at(-2)).normalize()
  add(new THREE.CylinderGeometry(.0052, .0052, .016, 8), 'grey', body.clone().multiply(matrix(end, new THREE.Quaternion().setFromUnitVectors(UP, dir))), { tone: () => .8 })
}

/* ------------------------------------------------------------------ 4. the tripod, the phone, and what it sees */

const LENS = V(-.37, .735, .43), LOOK = V(0, .7, .02)
const PHONE = { w: .104, h: .212, d: .011, r: .015 }

/** Draw him as the phone sees him, into a picture for its screen. */
async function selfie(wide, tall) {
  const eye = LENS, z = eye.clone().sub(LOOK).normalize(), x = UP.clone().cross(z).normalize(), y = z.clone().cross(x)
  const big = 2, W = wide * big, H = tall * big, depth = new Float32Array(W * H).fill(-Infinity), image = Buffer.alloc(W * H * 4)
  const sun = V(-.2, .7, .5).normalize(), scale = W / .43
  const ramp = Object.values(SWATCH).map(stops => stops.map(c => new THREE.Color(c)))
  const colourOf = ([u, v]) => {
    if (v < 1 - STRIP) return colourAt(u, v / (1 - STRIP))
    const at = u / WIDE * ramp.length, stops = ramp[Math.floor(at)], t = clamp((at % 1 - .1) / .8, 0, 1) * (stops.length - 1), k = Math.min(Math.floor(t), stops.length - 2)
    const c = stops[k].clone().lerp(stops[k + 1], t - k).convertLinearToSRGB()
    return [c.r * 255, c.g * 255, c.b * 255]
  }
  const seen = out.p.map(p => { const d = p.clone().sub(LOOK); return [W / 2 + d.dot(x) * scale, H * .56 - d.dot(y) * scale, d.dot(z)] })
  for (let t = 0; t < out.index.length; t += 3) {
    const f = [out.index[t], out.index[t + 1], out.index[t + 2]], [a, b, c] = f.map(i => seen[i])
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if (area >= 0) continue
    for (let py = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); py <= Math.min(H - 1, Math.max(a[1], b[1], c[1])); py++) for (let px = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); px <= Math.min(W - 1, Math.max(a[0], b[0], c[0])); px++) {
      const u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area, v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area, w = 1 - u - v
      if (u < 0 || v < 0 || w < 0) continue
      const near = u * a[2] + v * b[2] + w * c[2], at = py * W + px
      if (near <= depth[at]) continue
      depth[at] = near
      const mix = [u, v, w], uv = [0, 1].map(k => f.reduce((sum, i, j) => sum + out.uv[i][k] * mix[j], 0))
      const n = f.reduce((sum, i, j) => sum.addScaledVector(out.n[i], mix[j]), V(0, 0, 0)).normalize(), lit = .78 + .42 * Math.max(0, n.dot(sun))
      colourOf(uv).forEach((channel, k) => { image[at * 4 + k] = Math.min(255, channel * lit * 1.12 + 6) })
      image[at * 4 + 3] = 255
    }
  }
  const him = await sharp(image, { raw: { width: W, height: H, channels: 4 } }).resize(wide, tall).png().toBuffer()
  const s = wide / 100, back = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}"><linearGradient id="g" x2="0" y2="1"><stop stop-color="#ffd9a0"/><stop offset=".55" stop-color="#ff9d8a"/><stop offset="1" stop-color="#a95fb0"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`
  const over = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}"><g fill="none" stroke="#fff" stroke-width="${2 * s}" stroke-linecap="round"><circle cx="${50 * s}" cy="${tall - 19 * s}" r="${10.5 * s}"/></g><rect x="${44.5 * s}" y="${tall - 24.5 * s}" width="${11 * s}" height="${11 * s}" rx="${2.6 * s}" fill="#ff3b3b"/><rect x="${33 * s}" y="${9 * s}" width="${34 * s}" height="${11 * s}" rx="${5.5 * s}" fill="#ff3b3b"/><circle cx="${41 * s}" cy="${14.5 * s}" r="${2.4 * s}" fill="#fff"/><rect x="${47 * s}" y="${12.9 * s}" width="${14 * s}" height="${3.2 * s}" rx="${1.6 * s}" fill="#fff"/></svg>`
  return sharp(Buffer.from(back)).composite([{ input: him }, { input: Buffer.from(over) }]).png().toBuffer()
}
const SCREEN = { left: 2048 * WIDE + 24, top: 2048 * (1 - STRIP) + 8, w: 178, h: 368 }
const screen = await selfie(SCREEN.w, SCREEN.h)

const away = LENS.clone().sub(LOOK).setY(0).normalize()
const facing = new THREE.Quaternion().setFromUnitVectors(FORWARD, away).multiply(turn(-4, 0, 0))
const held = matrix(LENS, facing)
const slab = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s }
const at = (x, y, z, spin) => held.clone().multiply(matrix(V(x, y, z), spin))
add(new THREE.ExtrudeGeometry(slab(PHONE.w, PHONE.h, PHONE.r), { depth: PHONE.d, bevelEnabled: true, bevelSize: .0016, bevelThickness: .0016, bevelSegments: 2, curveSegments: 8 }), 'grey', at(0, 0, -PHONE.d / 2), { tone: (_, n) => .55 + n.y * .2 })
add(new THREE.ShapeGeometry(slab(PHONE.w - .003, PHONE.h - .003, PHONE.r - .001), 8), 'glass', at(0, 0, PHONE.d / 2 + .0021), { tone: () => .1 })
{
  const w = PHONE.w - .011, h = PHONE.h - .011, g = new THREE.ShapeGeometry(slab(w, h, PHONE.r - .005), 8), p = g.getAttribute('position'), start = out.p.length, place = at(0, 0, PHONE.d / 2 + .0032)
  const n = FORWARD.clone().applyQuaternion(facing)
  for (let i = 0; i < p.count; i++) put(V(p.getX(i), p.getY(i), 0).applyMatrix4(place), n, [(SCREEN.left + 2 + (p.getX(i) / w + .5) * (SCREEN.w - 4)) / 2048, (SCREEN.top + 2 + (.5 - p.getY(i) / h) * (SCREEN.h - 4)) / 2048])
  for (const i of g.index.array) out.index.push(start + i)
}
// The cameras, on the side he looks at.
const lens = new THREE.Quaternion().setFromUnitVectors(UP, V(0, 0, -1))
add(new THREE.ExtrudeGeometry(slab(.046, .046, .012), { depth: .004, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 1 }), 'grey', at(.022, .075, -PHONE.d / 2 - .0065), { tone: () => .4 })
for (const [x, y] of [[.0115, .0855], [.0115, .0645], [.0325, .075]]) {
  add(new THREE.CylinderGeometry(.0084, .0088, .005, 16), 'black', at(x, y, -PHONE.d / 2 - .009, lens), { tone: () => .5 })
  add(new THREE.CylinderGeometry(.0052, .0052, .001, 14), 'glass', at(x, y, -PHONE.d / 2 - .0119, lens), { tone: () => .9 })
}

const rod = (a, b, r1, r2, colour, tone, seg = 12) => add(new THREE.CylinderGeometry(r2, r1, a.distanceTo(b), seg, 1), colour, matrix(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())), { tone: (_, n) => tone + n.y * .15 })
const box = (w, h, d, x, y, z, colour, tone) => add(new THREE.BoxGeometry(w, h, d), colour, at(x, y, z), { hard: true, tone: (_, n) => tone + n.y * .25 })
// The clamp that holds it, top and bottom.
const half = PHONE.h / 2
box(.034, .009, .03, 0, half + .006, -.002, 'black', .5)
box(.034, .009, .03, 0, -half - .006, -.002, 'black', .5)
box(.03, .012, .006, 0, half + .003, PHONE.d / 2 + .006, 'black', .55)
box(.03, .012, .006, 0, -half - .003, PHONE.d / 2 + .006, 'black', .55)
box(.024, PHONE.h + .02, .008, 0, 0, -PHONE.d / 2 - .009, 'black', .4)

const foot = V(LENS.x, 0, LENS.z), up = y => foot.clone().setY(y), neck = LENS.y - half - .012
add(new THREE.SphereGeometry(.0175, 18, 12), 'black', matrix(up(neck - .016)), { tone: (_, n) => .5 + n.y * .3 })
rod(up(neck - .06), up(neck - .022), .017, .015, 'black', .5, 18)
rod(up(.3), up(neck - .05), .0085, .0085, 'grey', .75)
rod(up(.4), up(.46), .0135, .0135, 'black', .5, 14)
rod(up(.375), up(.4), .024, .02, 'black', .45, 18)
rod(up(.17), up(.31), .0085, .0085, 'grey', .6)
rod(up(.2), up(.222), .013, .013, 'black', .5, 14)
// Three legs, each in two sections with a clip where they meet, and a stay to the middle.
for (let k = 0; k < 3; k++) {
  const round = Math.atan2(away.x, away.z) + Math.PI / 3 + k * Math.PI * 2 / 3, out = (r, y) => V(foot.x + Math.sin(round) * r, y, foot.z + Math.cos(round) * r)
  const top = out(.02, .385), end = out(.165, .008), mid = top.clone().lerp(end, .56)
  rod(top, mid, .0112, .0112, 'black', .5)
  rod(mid, end, .0075, .0075, 'grey', .75)
  rod(top.clone().lerp(end, .53), top.clone().lerp(end, .585), .0148, .0148, 'black', .7)
  rod(end.clone().lerp(top, .035), end, .0115, .0125, 'black', .3)
  rod(up(.211), top.clone().lerp(end, .47), .0048, .0048, 'black', .6, 8)
}

await write('creator', [{ input: screen, left: SCREEN.left, top: SCREEN.top }])
