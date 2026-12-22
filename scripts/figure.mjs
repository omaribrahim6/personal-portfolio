// What the figures made here, and not by Tripo, have in common: the hiking model they are taken from, a way to
// build things round it, and a way to write the result as Tripo would have, for bake-interests.mjs to finish.
//
// Units: he is 1 tall, standing on y = 0, facing +Z. His left is +X.
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import * as THREE from 'three'

export const DIR = '.data/tripo/interests'
export const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const UP = V(0, 1, 0), FORWARD = V(0, 0, 1)
export const rad = THREE.MathUtils.degToRad
export const { smoothstep, lerp, clamp } = THREE.MathUtils
export const turn = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), order))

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
export const raw = { p: accessor(attributes.POSITION, Float32Array, 3), n: accessor(attributes.NORMAL, Float32Array, 3), uv: accessor(attributes.TEXCOORD_0, Float32Array, 2), index: accessor(indices, Uint32Array, 1) }
export const count = raw.p.length / 3
// Tripo's models face +X and are centred; this one is turned to face +Z and stood on the ground.
export const points = Array.from({ length: count }, (_, i) => V(-raw.p[i * 3 + 2], raw.p[i * 3 + 1] + .5, raw.p[i * 3]))
export const normals = Array.from({ length: count }, (_, i) => V(-raw.n[i * 3 + 2], raw.n[i * 3 + 1], raw.n[i * 3]))

const picture = json.bufferViews[json.images[0].bufferView]
const texture = Buffer.from(bin.subarray(picture.byteOffset ?? 0, (picture.byteOffset ?? 0) + picture.byteLength))
const { data: pixels, info } = await sharp(texture).removeAlpha().raw().toBuffer({ resolveWithObject: true })
export const colourAt = (u, v) => {
  const x = clamp(Math.floor(u * info.width), 0, info.width - 1), y = clamp(Math.floor(v * info.height), 0, info.height - 1), at = (y * info.width + x) * 3
  return [pixels[at], pixels[at + 1], pixels[at + 2]]
}
export const colours = Array.from({ length: count }, (_, i) => colourAt(raw.uv[i * 2], raw.uv[i * 2 + 1]))
export const isSkin = ([r, g, b]) => r > 120 && r - b > 60
export const isHead = ([r, , b]) => r - b > 9

// Texture seams split vertices that are one point on the surface. They have to move together.
const same = new Map()
export const weld = new Int32Array(count)
points.forEach((p, i) => { const key = `${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)}`; if (!same.has(key)) same.set(key, i); weld[i] = same.get(key) })
export const near = Array.from({ length: count }, () => new Set())
for (let t = 0; t < raw.index.length; t += 3) for (let k = 0; k < 3; k++) {
  const a = weld[raw.index[t + k]], b = weld[raw.index[t + (k + 1) % 3]]
  if (a !== b) { near[a].add(b); near[b].add(a) }
}

/* ------------------------------------------------------------------ his arms */

export const ARMPIT = .495
// His thumbs touch his pockets, so trousers are told apart by where they are and by their colour.
export const isTrouser = ([r, g, b]) => r > 80 && g > 72 && r - b > 12 && r - b < 58 && r - g < 36
const inArm = (i, side) => points[i].y < ARMPIT && points[i].y > .295 && points[i].x * side > (points[i].y > .47 ? .107 : .1125) && !(points[i].y < .4 && isTrouser(colours[i]))
/** Everything joined to the hand without going above the armpit: the arm, and nothing of the jacket beside it. */
function armOf(side) {
  let hand = -1
  for (let i = 0; i < count; i++) if (weld[i] === i && points[i].y < .36 && points[i].y > .3 && points[i].x * side > .15 && (hand < 0 || points[i].x * side > points[hand].x * side)) hand = i
  const found = new Set([hand]), queue = [hand]
  while (queue.length) for (const next of near[queue.pop()]) if (!found.has(next) && inArm(next, side)) { found.add(next); queue.push(next) }
  return found
}
export const arms = { L: armOf(1), R: armOf(-1) }

/* ------------------------------------------------------------------ which bone moves what */

export const BONES = ['pelvis', 'chest', 'head', 'thighL', 'shinL', 'thighR', 'shinR', 'upperL', 'foreL', 'upperR', 'foreR']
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

export const REST = {
  hip: side => V(side * .062, .335, .012), knee: side => V(side * .083, .2, .035), ankle: side => V(side * .1, .085, .012),
  shoulder: side => V(side * .122, .6, .012), elbow: side => V(side * .155, .485, .025), wrist: side => V(side * .163, .375, .045),
  waist: V(0, .4, 0), neck: V(0, .685, -.005),
}
export const isTrainer = i => points[i].y < .092 && !isTrouser(colours[i])

/** Bones to pose him with. Each is moved from where it is on the standing figure, `from`, to `to`, and turned. */
export function skeleton() {
  const pose = {}
  const bone = (name, from, to, rotation) => { pose[name] = p => p.clone().sub(from).applyQuaternion(rotation).add(to); pose[name].turn = rotation }
  /** Every vertex where its bones have taken it. */
  const posing = () => points.map((p, i) => {
    const to = V(0, 0, 0), n = V(0, 0, 0)
    weights[i].forEach((w, b) => { if (w > .0005) { to.addScaledVector(pose[BONES[b]](p), w); n.addScaledVector(normals[i].clone().applyQuaternion(pose[BONES[b]].turn), w) } })
    return { p: to, n: n.normalize() }
  })
  return { pose, bone, posing }
}

/* ------------------------------------------------------------------ building */

/** The rotation that takes one direction, and a hint of which way is front, to another. */
export function swing(from, fromFront, to, toFront) {
  const frame = (y, z) => { const up = y.clone().normalize(), side = up.clone().cross(z).normalize(); return new THREE.Matrix4().makeBasis(side, up, side.clone().cross(up)) }
  return new THREE.Quaternion().setFromRotationMatrix(frame(to, toFront).multiply(frame(from, fromFront).transpose()))
}

export const matrix = (at, spin = new THREE.Quaternion(), scale = V(1, 1, 1)) => new THREE.Matrix4().compose(at, spin, scale)
/** A skin over a stack of rings. Each ring is a list of points; the ends are closed. */
export function loft(rings, closed = true) {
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

/**
 * Something to put a figure together in. Its colours come from swatches, each a run from dark to light, in a strip
 * under his own texture. `strip` is how much of the texture that takes, and `wide` how much of the strip is swatches:
 * whatever is right of them is free for a picture.
 */
export function parts(SWATCH, { strip: STRIP = .0625, wide = 1 } = {}) {
  const names = Object.keys(SWATCH)
  const swatch = (name, tone) => [(names.indexOf(name) + .12 + clamp(tone, 0, 1) * .76) / names.length * wide, 1 - STRIP / 2]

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
  /** Write it as Tripo would have. */
  async function write(name, pictures = []) {
    const deep = 2048 * STRIP, each = 2048 * wide / names.length
    const ribbon = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="${deep}">${names.map((name, i) => `<linearGradient id="${name}">${SWATCH[name].map((colour, k, all) => `<stop offset="${.1 + .8 * k / (all.length - 1)}" stop-color="${colour}"/>`).join('')}</linearGradient><rect x="${i * each}" width="${each + 1}" height="${deep}" fill="url(#${name})"/>`).join('')}</svg>`)
    const image = await sharp({ create: { width: 2048, height: 2048, channels: 3, background: '#000' } })
      .composite([{ input: await sharp(texture).resize(2048, 2048 - deep, { fit: 'fill' }).toBuffer(), left: 0, top: 0 }, { input: ribbon, left: 0, top: 2048 - deep }, ...pictures]).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer()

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
      asset: { version: '2.0', generator: 'figure' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }],
      meshes: [{ name, primitives: [{ attributes: { POSITION: 1, NORMAL: 3, TEXCOORD_0: 2 }, indices: 0, material: 0 }] }],
      materials: [{ name, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: .9 } }],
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
    writeFileSync(`${DIR}/${name}.glb`, Buffer.concat([head, text, chunk, body]))
    console.log(`${name}: ${vertices} vertices, ${out.index.length / 3} triangles, ${V(0, 0, 0).subVectors(box.max, box.min).toArray().map(v => v.toFixed(3)).join(' × ')}`)
  }
  /** Where a spot on his own texture is now, with the strip under it. */
  const own = (u, v) => [u, v * (1 - STRIP)]
  return { out, put, add, write, swatch, own }
}
