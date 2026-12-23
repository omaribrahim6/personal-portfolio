import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import letters from './letters.json'

// The box of parts everything on the wall is made from. Units are page pixels.

/** The tins of paint. The same colours are in globals.css for the walls and the words. */
export const paint = {
  tomato: '#dc3216', pink: '#ffb3c9', yellow: '#ffc31f', sky: '#8fcbf4', green: '#0d5a42', mint: '#a9e2c0',
  cobalt: '#1f3ee0', plum: '#3c1236', bone: '#f6efe3', ink: '#1b1412', steel: '#cfd3d8', asphalt: '#3b3a40',
} as const
export type Paint = keyof typeof paint

const colour = new Map<string, THREE.Color>()
export const tint = (name: Paint | string) => {
  const hex = (paint as Record<string, string>)[name] ?? name
  let c = colour.get(hex)
  if (!c) colour.set(hex, c = new THREE.Color(hex))
  return c
}

/** Glossy enamel. One material for everything static: the paint is in the vertices. */
export const enamel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, metalness: 0, clearcoat: .55, clearcoatRoughness: .16 })
export const steel = new THREE.MeshStandardMaterial({ color: '#d9dde2', roughness: .24, metalness: 1 })
export const brass = new THREE.MeshStandardMaterial({ color: '#f3b53d', roughness: .24, metalness: .92 })
const solids = new Map<string, THREE.MeshPhysicalMaterial>()
/** The same enamel, for one thing that moves. */
export function lacquer(name: Paint | string) {
  let m = solids.get(name)
  if (!m) solids.set(name, m = new THREE.MeshPhysicalMaterial({ color: tint(name).clone(), roughness: .42, clearcoat: .55, clearcoatRoughness: .16 }))
  return m
}

/* ------------------------------------------------------------------ shapes */

const shapes = new Map<string, THREE.BufferGeometry>()
/** Built once, however many times it is asked for. */
function once(key: string, make: () => THREE.BufferGeometry) {
  let g = shapes.get(key)
  if (!g) shapes.set(key, g = make())
  return g
}

export const box = (w: number, h: number, d: number, r = 4) =>
  once(`box ${w.toFixed(1)} ${h.toFixed(1)} ${d.toFixed(1)} ${r}`, () => new RoundedBoxGeometry(w, h, d, r < 2.6 ? 1 : r < 6 ? 2 : 3, Math.min(r, w / 2, h / 2, d / 2)))

/** A turned disc standing off the wall: its back at z 0, its face at z `depth`, with a softened edge. */
export const disc = (radius: number, depth: number, bevel = 3, sides = 40) => once(`disc ${radius.toFixed(1)} ${depth.toFixed(1)} ${bevel} ${sides}`, () => {
  const b = Math.min(bevel, radius / 2, depth / 2), profile = [new THREE.Vector2(0, 0), new THREE.Vector2(radius, 0)]
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; profile.push(new THREE.Vector2(radius - b + b * Math.cos(a), depth - b + b * Math.sin(a))) }
  profile.push(new THREE.Vector2(0, depth))
  return crease(new THREE.LatheGeometry(profile, sides)).rotateX(Math.PI / 2)
})

/** A tube, open in the middle. Stands off the wall like `disc`. */
export const ring = (outer: number, inner: number, depth: number, bevel = 2, sides = 48) => once(`ring ${outer.toFixed(1)} ${inner.toFixed(1)} ${depth.toFixed(1)} ${bevel} ${sides}`, () => {
  const b = Math.min(bevel, (outer - inner) / 2.01, depth / 2)
  const p = (x: number, y: number) => new THREE.Vector2(x, y)
  const profile = [p(inner, 0), p(outer, 0), p(outer, depth - b), p(outer - b * .3, depth - b * .3), p(outer - b, depth), p(inner + b, depth), p(inner + b * .3, depth - b * .3), p(inner, depth - b), p(inner, 0)]
  return crease(new THREE.LatheGeometry(profile, sides)).rotateX(Math.PI / 2)
})

/** A rod between two points. */
export function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, sides = 10) {
  const g = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), sides, 1)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

/** Lathes share normals across their corners, which makes a hard edge look like a balloon. */
function crease(geometry: THREE.BufferGeometry, angle = .6) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const pos = g.getAttribute('position'), count = pos.count
  const faces: THREE.Vector3[] = [], at = new Map<string, number[]>()
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const key = (i: number) => `${pos.getX(i).toFixed(2)},${pos.getY(i).toFixed(2)},${pos.getZ(i).toFixed(2)}`
  for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2)
    faces.push(b.clone().sub(a).cross(c.clone().sub(a)))
    for (let k = 0; k < 3; k++) { const id = key(i + k), list = at.get(id); if (list) list.push(i / 3); else at.set(id, [i / 3]) }
  }
  const normals = new Float32Array(count * 3), n = new THREE.Vector3(), limit = Math.cos(angle)
  for (let i = 0; i < count; i++) {
    const own = faces[Math.floor(i / 3)], ownLength = own.length() || 1
    n.set(0, 0, 0)
    for (const f of at.get(key(i))!) { const other = faces[f], l = other.length(); if (l > 1e-6 && own.dot(other) / (ownLength * l) > limit) n.add(other) }
    n.normalize().toArray(normals, i * 3)
  }
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  return g
}
export { crease }

/** Extruded from an outline and stood on the wall, facing out. */
export function extrude(shape: THREE.Shape | THREE.Shape[], depth: number, bevel = 4, curve = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: curve })
  g.translate(0, 0, bevel)
  return crease(g, .5)
}

export function gear(radius: number, teeth: number, depth: number, holes = 5) {
  return once(`gear ${radius} ${teeth} ${depth} ${holes}`, () => {
    const shape = new THREE.Shape(), tooth = Math.min(radius * .16, 13), root = radius - tooth
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2, w = (Math.PI * 2) / teeth
      for (const [k, r] of [[0, root], [.18, root], [.32, radius], [.58, radius], [.72, root]] as const) {
        const x = Math.cos(a + w * k) * r, y = Math.sin(a + w * k) * r
        if (i || k) shape.lineTo(x, y); else shape.moveTo(x, y)
      }
    }
    shape.closePath()
    const hub = new THREE.Path(); hub.absarc(0, 0, radius * .12, 0, Math.PI * 2, true); shape.holes.push(hub)
    for (let i = 0; i < holes; i++) {
      const a = (i / holes) * Math.PI * 2 + .3, hole = new THREE.Path()
      hole.absarc(Math.cos(a) * root * .56, Math.sin(a) * root * .56, root * (holes > 4 ? .2 : .24), 0, Math.PI * 2, true)
      shape.holes.push(hole)
    }
    return extrude(shape, depth, 2.5, 10)
  })
}

type Glyphs = Record<string, { width: number; path: (string | number)[][] }>
export const ASCENT = letters.ascent, CAP = .77
export const advance = (letter: string) => (letters.glyphs as Glyphs)[letter].width
/** One letter of the display face, `size` pixels to the em, its origin on the baseline. */
export function letter(character: string, size: number, depth: number, bevel: number) {
  return once(`letter ${character} ${size.toFixed(1)} ${depth.toFixed(1)} ${bevel}`, () => {
    const path = new THREE.ShapePath()
    for (const [type, ...raw] of (letters.glyphs as Glyphs)[character].path) {
      const v = (raw as number[]).map(n => n * size)
      if (type === 'M') path.moveTo(v[0], v[1])
      else if (type === 'L') path.lineTo(v[0], v[1])
      else if (type === 'Q') path.quadraticCurveTo(v[0], v[1], v[2], v[3])
      else if (type === 'C') path.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5])
    }
    return extrude(path.toShapes(), depth, bevel, 7)
  })
}

/* --------------------------------------------------------- painted together */

const move = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1)

/** Gathers still parts and welds them into as few meshes as it can: one for enamel, one for steel, per stretch of wall. */
export class Weld {
  private enamel = new Map<number, THREE.BufferGeometry[]>()
  private metal = new Map<number, THREE.BufferGeometry[]>()

  private file(bucket: Map<number, THREE.BufferGeometry[]>, g: THREE.BufferGeometry) {
    g.computeBoundingBox()
    // Welded in stretches of the page, so the ones that are out of sight are not drawn.
    const stretch = Math.floor(-(g.boundingBox!.min.y + g.boundingBox!.max.y) / 2 / 900)
    const list = bucket.get(stretch)
    if (list) list.push(g); else bucket.set(stretch, [g])
  }

  private prepare(source: THREE.BufferGeometry, x: number, y: number, z: number, rotate?: [number, number, number]) {
    const g = source.index ? source.toNonIndexed() : source.clone()
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    turn.setFromEuler(rotate ? euler.set(...rotate) : euler.set(0, 0, 0))
    return g.applyMatrix4(move.compose(new THREE.Vector3(x, -y, z), turn, one))
  }

  /** `x` and `y` are page pixels, y down. */
  add(source: THREE.BufferGeometry, name: Paint | string, x = 0, y = 0, z = 0, rotate?: [number, number, number]) {
    const g = this.prepare(source, x, y, z, rotate), c = tint(name), n = g.getAttribute('position').count
    const colours = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(colours, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    this.file(this.enamel, g)
    return this
  }

  metalAdd(source: THREE.BufferGeometry, x = 0, y = 0, z = 0, rotate?: [number, number, number]) {
    this.file(this.metal, this.prepare(source, x, y, z, rotate))
    return this
  }

  build(parent: THREE.Object3D) {
    for (const [bucket, material] of [[this.enamel, enamel], [this.metal, steel]] as const) {
      for (const list of bucket.values()) {
        const g = mergeGeometries(list)
        for (const part of list) part.dispose()
        if (!g) continue
        const mesh = new THREE.Mesh(g, material)
        mesh.castShadow = mesh.receiveShadow = true
        mesh.userData.own = true
        parent.add(mesh)
      }
    }
  }
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], cast = true, receive = true) {
  const m = new THREE.Mesh(geometry, material)
  m.castShadow = cast; m.receiveShadow = receive
  return m
}

/** A screw with a slot, head outward. */
export function screw(weld: Weld, x: number, y: number, z: number, r = 6, angle = (x * 7.3 + y * 3.1) % 3) {
  weld.metalAdd(disc(r, 4, 1.6, 18), x, y, z)
  weld.add(box(r * 1.5, r * .28, 1, .2), 'ink', x, y, z + 4, [0, 0, angle])
}

/** Something printed: a canvas `w` by `h` pixels on the page, drawn at twice that. */
export function print(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, scale = 2) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
  const c = canvas.getContext('2d')!
  c.scale(scale, scale)
  draw(c, w, h)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
export const printed = (texture: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map: texture, roughness: .5, clearcoat: .3, clearcoatRoughness: .25 })

/** The two faces the page is set in, by the names next/font gave them. */
export function faces() {
  const style = getComputedStyle(document.documentElement)
  return { display: style.getPropertyValue('--font-gasoek').trim() || 'sans-serif', text: style.getPropertyValue('--font-radio').trim() || 'sans-serif' }
}

export const smooth = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t) }
/** Overshoots and settles, for things that pop open. */
export const pop = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t === 1 ? 1 : 1 - Math.cos(t * Math.PI * 2.5) * (1 - t) ** 2.2 }
