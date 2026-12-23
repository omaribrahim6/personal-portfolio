import * as THREE from 'three'
import type { Bench } from './engine'
import { box, disc, lacquer, mesh, ring, rod, screw, type Paint } from './kit'

// Things that get bolted up in more than one place.

class Polyline extends THREE.Curve<THREE.Vector3> {
  constructor(private points: THREE.Vector3[]) { super() }
  getPoint(t: number, out = new THREE.Vector3()) {
    const s = t * (this.points.length - 1), i = Math.min(this.points.length - 2, Math.floor(s))
    return out.copy(this.points[i]).lerp(this.points[i + 1], s - i)
  }
  getPointAt(t: number, out?: THREE.Vector3) { return this.getPoint(t, out) }
}

/** Straight stretches need two points, not two hundred. */
function thin(points: THREE.Vector3[]) {
  const out = [points[0]], a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let i = 1; i < points.length - 1; i++) {
    a.copy(points[i]).sub(out[out.length - 1]).normalize(); b.copy(points[i + 1]).sub(points[i]).normalize()
    if (a.dot(b) < .99985) out.push(points[i])
  }
  out.push(points[points.length - 1])
  return out
}

/** Two rods for the ball to roll along, and the brackets that hold them to the wall. `line` is the path of its centre. */
export function rails(bench: Bench, line: THREE.Vector3[], name: Paint = 'bone', { every = 210, first = 60, stop }: { every?: number; first?: number; stop?: number } = {}) {
  const { weld, R } = bench, gauge = R * .6, drop = R * .82, wire = Math.max(1.9, R * .15)
  const left: THREE.Vector3[] = [], right: THREE.Vector3[] = [], under = new THREE.Vector3(0, 1, 0), previous = under.clone()
  const unders: THREE.Vector3[] = []
  for (let i = 0; i < line.length; i++) {
    const tangent = line[Math.min(line.length - 1, i + 1)].clone().sub(line[Math.max(0, i - 1)])
    if (Math.hypot(tangent.x, tangent.y) > .01) {
      under.set(-tangent.y, tangent.x, 0).normalize()
      if (i === 0 ? under.y < 0 : under.dot(previous) < 0) under.negate()
      previous.copy(under)
    }
    unders.push(under.clone())
    const p = line[i]
    left.push(new THREE.Vector3(p.x + under.x * drop, -(p.y + under.y * drop), p.z - gauge))
    right.push(new THREE.Vector3(p.x + under.x * drop, -(p.y + under.y * drop), p.z + gauge))
  }
  for (const side of [left, right]) {
    const points = thin(side)
    weld.add(new THREE.TubeGeometry(new Polyline(points), points.length - 1, wire, 8), name)
    for (const end of [side[0], side[side.length - 1]]) weld.add(new THREE.SphereGeometry(wire * 1.7, 10, 8), name, end.x, -end.y, end.z)
  }
  let run = 0, next = first
  for (let i = 1; i < line.length; i++) {
    run += line[i].distanceTo(line[i - 1])
    if (run < next) continue
    next += every
    const p = line[i], u = unders[i], x = p.x + u.x * (drop + wire), y = p.y + u.y * (drop + wire)
    weld.add(rod(new THREE.Vector3(x, -y, 0), new THREE.Vector3(x, -y, p.z + gauge), wire * 1.15), name)
    weld.add(disc(wire * 4.2, 4, 1.6, 20), name, x, y, 0)
  }
  if (stop !== undefined) {
    const end = line[stop ? line.length - 1 : 0]
    weld.add(disc(R * .9, end.z + R, 4, 24), name, end.x, end.y, 0)
  }
}

/** A round rubber stop on a post. It gives when it is hit. */
export function bumper(bench: Bench, x: number, y: number, name: Paint, radius = bench.R * 1.05, z = bench.R * 2.6) {
  const spring = bench.spring(0, 420, 13), group = new THREE.Group()
  const cap = mesh(disc(radius, bench.R * 1.7, 5, 32), lacquer(name)); cap.position.z = z - bench.R * .85
  const post = mesh(disc(radius * .5, z, 2, 20), lacquer('bone'))
  group.add(cap, post); group.position.set(x, -y, 0); bench.parent.add(group)
  bench.station({ name: 'bumper', update: () => { const v = spring.value; cap.scale.set(1 + v * .16, 1 + v * .16, 1 - v * .2) } })
  return (direction: number) => { spring.kick(direction * 16) }
}

/** A length of pipe the ball drops into and out of sight. */
export function pipe(bench: Bench, x: number, top: number, bottom: number, name: Paint, collar: Paint = name, z = bench.R * 2.6) {
  const { weld, R } = bench, r = R * 1.42
  const body = new THREE.CylinderGeometry(r, r, bottom - top, 32, 1, true)
  weld.add(body, name, x, (top + bottom) / 2, z)
  for (const y of [top + R * .35, bottom - R * .35]) weld.add(new THREE.CylinderGeometry(r * 1.22, r * 1.22, R * .7, 32), collar, x, y, z)
  // The dark inside, seen from above and below.
  weld.add(new THREE.CylinderGeometry(r * .92, r * .92, .5, 28), 'ink', x, top - .4, z)
  weld.add(new THREE.CylinderGeometry(r * .92, r * .92, .5, 28), 'ink', x, bottom + .4, z)
  for (let y = top + R * 3; y < bottom - R * 2; y += R * 13) {
    weld.add(ring(r * 1.16, r * .9, R * .5, 2, 32), collar, x, y, z, [Math.PI / 2, 0, 0])
    weld.add(box(r * 3.6, R * .9, 5, 2), collar, x, y, 2.5)
    screw(weld, x - r * 1.5, y, 5, R * .26); screw(weld, x + r * 1.5, y, 5, R * .26)
  }
}
