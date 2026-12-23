import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import data from '../glyphs.json'

// Everything solid on the wall is made here. A Mesher collects shapes into one buffer, each vertex
// carrying its own paint, so a whole stretch of wall is a single draw call. One unit is one CSS pixel;
// the wall is z = 0 and the machine stands out from it toward you.

export type V3 = [number, number, number]
/** A colour, how glossy it is (0 chalk, 1 lacquer), how metallic, and how much light it gives off. */
export type Paint = { color: string; gloss?: number; metal?: number; glow?: number }

type Glyph = { advance: number; path: (string | number)[][] }
const font = data as unknown as { unitsPerEm: number; ascender: number; glyphs: Record<string, Glyph> }

const UP = new THREE.Vector3(0, 1, 0)
const scratch = new THREE.Matrix4()
const normalMatrix = new THREE.Matrix3()
const v = new THREE.Vector3()

export function place(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(scale, scale, scale))
}

const hex = (color: string) => {
  const n = parseInt(color.slice(1), 16)
  return [n >> 16 & 255, n >> 8 & 255, n & 255]
}

const shapeCache = new Map<string, THREE.Shape[]>()
function shapesOf(char: string) {
  const known = shapeCache.get(char)
  if (known) return known
  const path = new THREE.ShapePath()
  for (const [command, ...n] of font.glyphs[char]?.path ?? []) {
    const [a, b, c, d, e, f] = n as number[]
    if (command === 'M') path.moveTo(a, b)
    else if (command === 'L') path.lineTo(a, b)
    else if (command === 'Q') path.quadraticCurveTo(a, b, c, d)
    else if (command === 'C') path.bezierCurveTo(a, b, c, d, e, f)
  }
  const shapes = path.toShapes()
  shapeCache.set(char, shapes)
  return shapes
}

export const advance = (char: string) => (font.glyphs[char]?.advance ?? 300) / font.unitsPerEm
export const textWidth = (text: string) => [...text].reduce((sum, char) => sum + advance(char), 0)
export const CAP = .726

/** The highest point of a letter above x (both in em, x from the left of its box), or null where there is no letter. */
export function topOf(char: string, x: number): number | null {
  let top: number | null = null
  for (const shape of shapesOf(char)) {
    const points = shape.getPoints(10)
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length], at = x * font.unitsPerEm
      if ((a.x <= at) === (b.x <= at)) continue
      const y = (a.y + (b.y - a.y) * (at - a.x) / (b.x - a.x)) / font.unitsPerEm
      if (top === null || y > top) top = y
    }
  }
  return top
}

/** A letter cut out of a slab: the front face at `depth`, the back at 0, `size` pixels to the em. */
export function letter(char: string, size: number, depth: number, bevel = Math.min(5, size * .02)) {
  const scale = size / font.unitsPerEm
  const shapes = shapesOf(char)
  if (!shapes.length) return null
  const raw = new THREE.ExtrudeGeometry(shapes, {
    depth: Math.max(1, depth - bevel * 2) / scale, curveSegments: size > 120 ? 12 : 6,
    bevelEnabled: true, bevelThickness: bevel / scale, bevelSize: bevel / scale * .8, bevelOffset: -bevel / scale * .8, bevelSegments: size > 80 ? 3 : 2,
  })
  raw.translate(0, 0, bevel / scale)
  raw.scale(scale, scale, scale)
  return flatFaces(raw, .45)
}

/** Smooth round the curves and the bevels, dead flat on the front and the back. */
function flatFaces(raw: THREE.BufferGeometry, crease: number) {
  const smooth = toCreasedNormals(raw, crease), position = smooth.getAttribute('position'), normal = smooth.getAttribute('normal')
  raw.computeBoundingBox()
  const { min, max } = raw.boundingBox!, slack = (max.z - min.z) * 1e-4
  for (let i = 0; i < position.count; i += 3) {
    const a = position.getZ(i), b = position.getZ(i + 1), c = position.getZ(i + 2)
    for (const [z, n] of [[max.z, 1], [min.z, -1]]) {
      if (Math.abs(a - z) > slack || Math.abs(b - z) > slack || Math.abs(c - z) > slack) continue
      for (let k = 0; k < 3; k++) normal.setXYZ(i + k, 0, 0, n)
    }
  }
  raw.dispose()
  return smooth
}

export class Mesher {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private mats: number[] = []
  private indices: number[] = []

  get empty() { return !this.indices.length }

  /** Any three geometry, moved into place and painted. The geometry is thrown away afterwards. */
  add(geometry: THREE.BufferGeometry | null, paint: Paint, matrix?: THREE.Matrix4) {
    if (!geometry) return this
    const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
    const base = this.positions.length / 3
    if (matrix) normalMatrix.getNormalMatrix(matrix)
    const [r, g, b] = hex(paint.color)
    const gloss = Math.round((paint.gloss ?? .35) * 255), metal = Math.round((paint.metal ?? 0) * 255), glow = Math.round((paint.glow ?? 0) * 255)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      if (matrix) v.applyMatrix4(matrix)
      this.positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i)
      if (matrix) v.applyMatrix3(normalMatrix).normalize()
      this.normals.push(v.x, v.y, v.z)
      this.colors.push(r, g, b)
      this.mats.push(gloss, metal, glow)
    }
    const flip = matrix ? matrix.determinant() < 0 : false
    const index = geometry.getIndex()
    const count = index ? index.count : position.count
    for (let i = 0; i < count; i += 3) {
      const [a, c, d] = [0, 1, 2].map(k => base + (index ? index.getX(i + k) : i + k))
      if (flip) this.indices.push(a, d, c)
      else this.indices.push(a, c, d)
    }
    geometry.dispose()
    return this
  }

  box(w: number, h: number, d: number, paint: Paint, matrix?: THREE.Matrix4, radius = 3) {
    const r = Math.min(radius, w / 2 - .01, h / 2 - .01, d / 2 - .01)
    return this.add(r > .3 ? new RoundedBoxGeometry(w, h, d, r > 6 ? 4 : 2, r) : new THREE.BoxGeometry(w, h, d), paint, matrix)
  }

  /** A round bar between two points. */
  rod(a: V3, b: V3, radius: number, paint: Paint, segments = 10, radiusEnd = radius) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from), length = dir.length()
    if (length < .01) return this
    const matrix = new THREE.Matrix4().compose(from.addScaledVector(dir, .5), new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1))
    return this.add(new THREE.CylinderGeometry(radiusEnd, radius, length, segments), paint, matrix)
  }

  /** A disc facing you (its axis along z), with softened rims, standing from z to z + depth. */
  disc(x: number, y: number, z: number, radius: number, depth: number, paint: Paint, segments = 48, bevel = Math.min(3, depth * .3)) {
    const r = radius, b = Math.min(bevel, r * .4)
    const profile = [[0, 0], [r - b * .3, 0], [r, b * .3], [r, depth - b], [r - b * .3, depth - b * .3], [r - b, depth], [0, depth]].map(([px, py]) => new THREE.Vector2(px, py))
    const geometry = toCreasedNormals(new THREE.LatheGeometry(profile, segments), .5)
    return this.add(geometry, paint, scratch.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), new THREE.Vector3(1, 1, 1)))
  }

  /** A profile spun about its axis. The axis points along +z unless a matrix says otherwise. */
  lathe(profile: [number, number][], paint: Paint, matrix?: THREE.Matrix4, segments = 40, crease = .5) {
    const geometry = toCreasedNormals(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments), crease)
    geometry.rotateX(Math.PI / 2)
    return this.add(geometry, paint, matrix)
  }

  ring(x: number, y: number, z: number, radius: number, tube: number, paint: Paint, segments = 48) {
    return this.add(new THREE.TorusGeometry(radius, tube, 10, segments), paint, scratch.makeTranslation(x, y, z))
  }

  ball(x: number, y: number, z: number, radius: number, paint: Paint, detail = 20) {
    return this.add(new THREE.SphereGeometry(radius, detail, Math.round(detail * .7)), paint, scratch.makeTranslation(x, y, z))
  }

  /** A flat outline given thickness, back at z = 0. */
  slab(shape: THREE.Shape | THREE.Shape[], depth: number, paint: Paint, matrix?: THREE.Matrix4, bevel = 2, curveSegments = 10) {
    const raw = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.5, depth - bevel * 2), curveSegments, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .8, bevelOffset: -bevel * .8, bevelSegments: 2 })
    raw.translate(0, 0, bevel)
    return this.add(flatFaces(raw, .6), paint, matrix)
  }

  /** Words cut from slabs. (x, y) is the left end of the baseline. */
  text(text: string, x: number, y: number, z: number, size: number, depth: number, paint: Paint, align: 'left' | 'center' | 'right' = 'left') {
    let at = x - (align === 'left' ? 0 : textWidth(text) * size * (align === 'center' ? .5 : 1))
    for (const char of text) {
      this.add(letter(char, size, depth), paint, place(at, y, z))
      at += advance(char) * size
    }
    return this
  }

  /** A tube along points that run mostly in the plane of the wall. */
  tube(points: V3[], radius: number, paint: Paint, segments = 8, capped = true) {
    if (points.length < 2) return this
    const base = this.positions.length / 3, [r, g, b] = hex(paint.color)
    const gloss = Math.round((paint.gloss ?? .35) * 255), metal = Math.round((paint.metal ?? 0) * 255), glow = Math.round((paint.glow ?? 0) * 255)
    const t = new THREE.Vector3(), n = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1), side = new THREE.Vector3()
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], c = points[Math.min(points.length - 1, i + 1)]
      t.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize()
      n.crossVectors(z, t).normalize()
      side.crossVectors(t, n).normalize()
      for (let k = 0; k < segments; k++) {
        const angle = k / segments * Math.PI * 2, cos = Math.cos(angle), sin = Math.sin(angle)
        const nx = n.x * cos + side.x * sin, ny = n.y * cos + side.y * sin, nz = n.z * cos + side.z * sin
        this.positions.push(p[0] + nx * radius, p[1] + ny * radius, p[2] + nz * radius)
        this.normals.push(nx, ny, nz)
        this.colors.push(r, g, b)
        this.mats.push(gloss, metal, glow)
      }
      if (!i) return
      for (let k = 0; k < segments; k++) {
        const k2 = (k + 1) % segments, row = base + (i - 1) * segments
        this.indices.push(row + k, row + segments + k, row + k2, row + k2, row + segments + k, row + segments + k2)
      }
    })
    if (capped) for (const end of [0, points.length - 1]) this.ball(...points[end], radius * 1.02, paint, 10)
    return this
  }

  build() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.normals.map(n => Math.round(n * 127))), 3, true))
    geometry.setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(this.colors), 3, true))
    geometry.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(this.mats), 3, true))
    geometry.setIndex(this.positions.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.indices), 1) : new THREE.BufferAttribute(new Uint16Array(this.indices), 1))
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
}

/** A rounded rectangle, centred on the origin. */
export function roundRect(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** A closed outline through points. */
export function outline(points: [number, number][]) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
}
