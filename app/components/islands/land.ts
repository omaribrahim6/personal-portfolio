import * as THREE from 'three'

// What the 3D islands are made of, shaped to match the painted ones above them: turf that hangs over torn coral rock,
// grass that moves, pines, poppies, stones, cloud and water. Everything is built once from noise; there are no files.

export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const { clamp, lerp, smoothstep } = THREE.MathUtils
const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth noise in space, 0 to 1. */
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const ease = (t: number) => t * t * (3 - 2 * t)
  const u = ease(x - i), v = ease(y - j), w = ease(z - k)
  const edge = (b: number, c: number) => lerp(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u)
  return lerp(lerp(edge(0, 0), edge(1, 0), v), lerp(edge(0, 1), edge(1, 1), v), w)
}
const ridge = (x: number, y: number, z: number) => 1 - Math.abs(2 * noise(x, y, z) - 1)

/** Shared by everything that moves in the wind. `clear` is how wide a circle in the middle the grass has made way for. */
export type Air = { time: { value: number }; clear: { value: number } }

const ROCK = ['#331d4c', '#6a3570', '#b04a68', '#e06f74', '#ff9c7c'].map(c => new THREE.Color(c))
const TURF = ['#2f3798', '#4f5ad0', '#7d8aee', '#b4bdfb'].map(c => new THREE.Color(c))
const along = (ramp: THREE.Color[], t: number) => {
  const at = clamp(t, 0, .9999) * (ramp.length - 1), i = Math.floor(at)
  return ramp[i].clone().lerp(ramp[i + 1], at - i)
}

/** Fine pigment over a surface, worked out where it is drawn, so close up it still looks painted. */
function painted(material: THREE.MeshStandardMaterial, scale: number, amount: number) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot;
        float speck(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float grainAt(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(speck(i), speck(i + vec3(1,0,0)), f.x), mix(speck(i + vec3(0,1,0)), speck(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(speck(i + vec3(0,0,1)), speck(i + vec3(1,0,1)), f.x), mix(speck(i + vec3(0,1,1)), speck(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fine = grainAt(vSpot * ${scale.toFixed(1)}) * .6 + grainAt(vSpot * ${(scale * 2.7).toFixed(1)}) * .4;
        diffuseColor.rgb *= 1. + (fine - .5) * ${amount.toFixed(2)};`)
  }
  return material
}

/** How far out the edge of an island is, at an angle. */
const edgeOf = (radius: number, seed: number) => (a: number) =>
  radius * (.93 + .15 * noise(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6, 3) + .04 * noise(Math.cos(a) * 5 + seed, Math.sin(a) * 5, 8))
/** The lie of the meadow. Flat in the middle, where he stands. */
const meadowAt = (radius: number, seed: number) => (x: number, z: number) => {
  const r = Math.hypot(x, z) / radius
  return .05 - .05 * r * r + smoothstep(r, .5, .85) * (noise(x * 3 + seed, 0, z * 3) - .45) * .09
}

/** One floating island. `fine` is how many vertices round: plenty for one he stands on, few for one far away. */
export function island(radius: number, depth: number, seed: number, fine = 128) {
  const N = fine, inner = Math.round(N / 9), down = Math.round(N / 2.6)
  const edge = edgeOf(radius, seed), meadow = meadowAt(radius, seed)
  const positions: number[] = [], colors: number[] = [], index: number[] = []
  const put = (x: number, y: number, z: number, c: THREE.Color) => { positions.push(x, y, z); colors.push(c.r, c.g, c.b) }
  const ringOf = (k: number, i: number) => k * N + i % N
  for (let k = 0; k <= inner; k++) for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, r = edge(a) * k / inner, x = Math.cos(a) * r, z = Math.sin(a) * r
    put(x, meadow(x, z), z, along(TURF, .22 + noise(x * 4, seed, z * 4) * .42 + noise(x * 17, seed, z * 17) * .2))
  }
  for (let k = 0; k <= down; k++) for (let i = 0; i < N; i++) {
    const t = k / down, a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
    // Buttresses running down to the point with clefts between them, broken by ledges of harder stone.
    const cleft = ridge(c * 2.3 + seed, t * 1.1, s * 2.3), split = ridge(c * 5.5 + seed, t * 2.4, s * 5.5)
    const beds = t * 8 + noise(c * 2 + seed, t * 3, s * 2) * 1.6, ledge = (Math.floor(beds) + smoothstep(beds % 1, .55, 1)) / 8
    const girth = Math.pow(clamp(1 - lerp(t, ledge, .5) * .97, 0, 1), .85)
    const out = edge(a) * girth * (.97 + (cleft - .62) * .42 * Math.min(1, t * 5) + (split - .6) * .26 * Math.min(1, t * 6))
    const y = -.05 - t * depth * (.86 + .3 * noise(c * 2.2 + seed, 5, s * 2.2))
    const lit = .26 + (cleft - .5) * .7 + (split - .5) * .5 + (smoothstep(beds % 1, .1, .5) - .5) * .2 + .22 * (1 - t) - smoothstep(.14 - t, 0, .14) * .4
    put(c * Math.max(out, .012), y, s * Math.max(out, .012), k === 0 ? TURF[0].clone().multiplyScalar(.7) : along(ROCK, lit))
  }
  for (let k = 0; k < inner + down + 1; k++) for (let i = 0; i < N; i++) {
    const a = ringOf(k, i), b = ringOf(k, i + 1), c = ringOf(k + 1, i), d = ringOf(k + 1, i + 1)
    index.push(a, b, c, b, d, c)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 46, .42))
  mesh.receiveShadow = true
  return mesh
}

/** Make a material sway: the further from its root, the more. Instances each lean in their own time. */
function sways(material: THREE.MeshStandardMaterial, air: Air, reach: number) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = air.time
    shader.uniforms.uClear = air.clear
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uClear;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 root = instanceMatrix[3].xz;
        transformed *= smoothstep(uClear, uClear + .06, length(root));
        float gust = sin(uTime * 1.5 + root.x * 3.4 + root.y * 2.1) * .6 + sin(uTime * 3.7 + root.x * 9. - root.y * 7.) * .3 + .35;
        transformed.x += gust * position.y * position.y * ${reach.toFixed(2)};`)
    // Both sides of a leaf are lit the way the ground under it is.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
  }
  return material
}

/** Grass over a meadow, and hanging off the edge of it. `bare` says where none grows. */
export function grass(radius: number, seed: number, count: number, air: Air, bare: (x: number, z: number) => boolean = () => false, sowing = 0) {
  const rand = rng(seed + sowing * 1000), edge = edgeOf(radius, seed), meadow = meadowAt(radius, seed)
  const blade = new THREE.BufferGeometry()
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-.09, 0, 0, .09, 0, 0, -.06, .5, .05, .06, .5, .05, 0, 1, .2], 3))
  // Lit as the ground is lit, so a field of it reads as one surface.
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2], 3))
  const dark = .42
  blade.setAttribute('color', new THREE.Float32BufferAttribute([dark, dark, dark, dark, dark, dark, .85, .85, .85, .85, .85, .85, 1.25, 1.25, 1.25], 3))
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
  const mesh = new THREE.InstancedMesh(blade, sways(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }), air, .28), count)
  const at = new THREE.Object3D()
  let n = 0
  for (let tries = 0; n < count && tries < count * 4; tries++) {
    const a = rand() * Math.PI * 2, hanging = rand() < .16
    const r = edge(a) * (hanging ? .985 + rand() * .025 : Math.sqrt(rand()) * .99), x = Math.cos(a) * r, z = Math.sin(a) * r
    if (!hanging && bare(x, z)) continue
    // Clumps: long here, short there, and always short round his feet.
    const tall = (.026 + .044 * noise(x * 5 + seed, 2, z * 5) * (.6 + rand() * .8)) * (hanging ? 1.5 : smoothstep(Math.hypot(x, z), .1, .7) * .75 + .3)
    at.position.set(x, (hanging ? -.012 : meadow(x, z)) - .004, z)
    at.rotation.set(0, hanging ? Math.PI / 2 - a : rand() * 6.3, 0)
    if (hanging) at.rotateX(1.9 + rand() * .7)
    at.scale.set(tall * .62, tall, tall)
    at.updateMatrix()
    mesh.setMatrixAt(n, at.matrix)
    mesh.setColorAt(n, along(TURF, .28 + noise(x * 4, seed, z * 4) * .5 + rand() * .28))
    n++
  }
  mesh.count = n
  mesh.receiveShadow = true
  return mesh
}

/** A scatter of the poppies that grow all through the paintings. */
export function poppies(radius: number, seed: number, count: number, air: Air, bare: (x: number, z: number) => boolean = () => false) {
  const rand = rng(seed + 5), meadow = meadowAt(radius, seed)
  const positions: number[] = [], colors: number[] = []
  const tri = (points: [number, number, number][], color: string, tip = color) => points.forEach((p, i) => { positions.push(...p); new THREE.Color(i ? tip : color).toArray(colors, colors.length) })
  tri([[-.025, 0, 0], [.025, 0, 0], [0, .92, 0]], '#1c2a4a', '#2f4a58')
  tri([[0, 0, -.025], [0, 0, .025], [0, .92, 0]], '#1c2a4a', '#2f4a58')
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.2832, b = (i + 1.25) / 6 * 6.2832, r = .27, y = 1.02 + (i % 2) * .05
    tri([[0, .84, 0], [Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r]], '#5c0f2a', i % 2 ? '#ff6038' : '#e63a2c')
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  // Petals take the light from above, like the grass they stand in.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((v, i) => i % 3 === 1 ? 1 : v * 1.6), 3))
  const mesh = new THREE.InstancedMesh(geometry, sways(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide, emissive: '#7a1812', emissiveIntensity: .5 }), air, .1), count)
  const at = new THREE.Object3D()
  let n = 0
  for (let tries = 0; n < count && tries < count * 8; tries++) {
    const a = rand() * 6.2832, r = radius * (.42 + Math.sqrt(rand()) * .48), x = Math.cos(a) * r, z = Math.sin(a) * r
    if (bare(x, z) || noise(x * 2.4 + seed, 9, z * 2.4) < .46) continue
    at.position.set(x, meadow(x, z), z)
    at.rotation.set((rand() - .5) * .3, rand() * 6.3, (rand() - .5) * .3)
    at.scale.setScalar(.075 + rand() * .06)
    at.updateMatrix()
    mesh.setMatrixAt(n++, at.matrix)
  }
  mesh.count = n
  mesh.castShadow = true
  return mesh
}

/** A pine: tier on tier of drooping boughs, dark inside and light at the tips. */
export function pine(height: number, seed: number) {
  const rand = rng(seed)
  const positions: number[] = [], colors: number[] = []
  const deep = new THREE.Color('#0f2b33'), mid = new THREE.Color('#2c6458'), tip = new THREE.Color('#8fc39a'), bark = new THREE.Color('#3a2430')
  const put = (x: number, y: number, z: number, c: THREE.Color) => { positions.push(x, y, z); colors.push(c.r, c.g, c.b) }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.2832, b = (i + 1) / 7 * 6.2832, r = height * .034
    for (const [p, q, s] of [[a, 0, 1], [b, 0, 1], [a, .4, .7], [b, 0, 1], [b, .4, .7], [a, .4, .7]] as const) put(Math.cos(p) * r * s, height * q, Math.sin(p) * r * s, bark)
  }
  const tiers = 9
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), spread = height * lerp(.29, .05, Math.pow(t, .85)), y = height * lerp(.2, .9, t), rise = height * lerp(.17, .11, t)
    const boughs = Math.round(lerp(15, 7, t)), turn = rand() * 6
    for (let i = 0; i < boughs; i++) {
      const a = turn + (i + (rand() - .5) * .5) / boughs * 6.2832, wide = 6.2832 / boughs * .72
      const long = spread * (.78 + rand() * .4), droop = height * (.045 + rand() * .035)
      const at = (angle: number, r: number, h: number) => [Math.cos(angle) * r, y + h, Math.sin(angle) * r] as const
      const root = at(a, 0, rise), left = at(a - wide, long * .62, -droop * .5), right = at(a + wide, long * .62, -droop * .5), end = at(a, long, -droop), spine = at(a, long * .55, rise * .26)
      const lit = mid.clone().lerp(tip, .12 + t * .25 + rand() * .15), bright = tip.clone().lerp(mid, rand() * .45)
      for (const [p, q, r, cp, cq, cr] of [[root, spine, left, mid, lit, deep], [root, right, spine, mid, deep, lit], [spine, end, left, lit, bright, deep], [spine, right, end, lit, deep, bright]] as const) {
        put(...p, cp); put(...q, cq); put(...r, cr)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }), 90, .5))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/** Push a ball in and out, and colour each vertex by where it ended up. */
function shaped(radius: number, detail: number, form: (p: THREE.Vector3) => number, tint: (p: THREE.Vector3, k: number) => THREE.Color, squash = 1) {
  const geometry = new THREE.IcosahedronGeometry(1, detail)
  const position = geometry.getAttribute('position'), colors = new Float32Array(position.count * 3), p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    const k = form(p)
    tint(p, k).toArray(colors, i * 3)
    p.multiplyScalar(k * radius)
    position.setXYZ(i, p.x, p.y * squash, p.z)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

/** A stone, broken along flat faces and pale where the light has worn it. */
export function stone(radius: number, seed: number) {
  const rand = rng(seed)
  const cuts = Array.from({ length: 9 }, () => ({ n: new THREE.Vector3(rand() - .5, rand() - .4, rand() - .5).normalize(), d: .62 + rand() * .26 }))
  const low = new THREE.Color('#4a3f86'), high = new THREE.Color('#d9cff0')
  const geometry = shaped(radius, 5, p => {
    let k = 1
    for (const { n, d } of cuts) { const f = p.dot(n); if (f > .05) k = Math.min(k, d / f) }
    return k * (1 + (noise(p.x * 6 + seed, p.y * 6, p.z * 6) - .5) * .07)
  }, (p, k) => low.clone().lerp(high, clamp(.35 + p.y * .45 + (k - .8) * .6, 0, 1)), .8)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), 70, .4))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/** Balls of cloud, soft all over, warm on top and violet underneath. */
function billows(count: number) {
  const top = new THREE.Color('#fff0e6'), under = new THREE.Color('#8078c4')
  return Array.from({ length: count }, (_, i) => {
    const off = i * 7.3
    const geometry = shaped(1, 6, p => 1 + (noise(p.x * 2.6 + off, p.y * 2.6, p.z * 2.6) - .5) * .42 + (noise(p.x * 6 + off, p.y * 6, p.z * 6) - .5) * .16, (p, k) => under.clone().lerp(top, clamp(.42 + p.y * .5 + (k - 1) * 1.1, 0, 1)), .86)
    // The normals of a plain ball: cloud has no edges.
    const normal = geometry.getAttribute('normal'), position = geometry.getAttribute('position'), n = new THREE.Vector3()
    for (let v = 0; v < position.count; v++) { n.fromBufferAttribute(position, v).normalize(); normal.setXYZ(v, n.x, n.y, n.z) }
    return geometry
  })
}

/** Banks of cloud, all heaped up from the same few balls. */
export function clouds() {
  const balls = billows(5)
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#5a4a9a', emissiveIntensity: .28 })
  return (seed: number, size: number) => {
    const rand = rng(seed), group = new THREE.Group()
    for (let i = 0; i < 11; i++) {
      const a = rand() * Math.PI, d = Math.sqrt(rand())
      const ball = new THREE.Mesh(balls[Math.floor(rand() * balls.length)], material)
      ball.scale.setScalar(size * (.34 + rand() * .42) * (1.15 - d * .4))
      ball.rotation.y = rand() * 6.3
      ball.position.set(Math.cos(a) * d * size * 1.9, Math.sin(a) * d * size * .72, (rand() - .5) * size * 1.1)
      group.add(ball)
    }
    return group
  }
}

/** A pool: deep in the middle, pale at the rim, with the evening lying on it and a line of foam round the edge. */
export function pool(radius: number, air: Air) {
  const geometry = new THREE.RingGeometry(.001, radius, 64, 22)
  geometry.rotateX(-Math.PI / 2)
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .34, transparent: true })
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = air.time
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPool;
        uniform float uTime;
        float wave(vec2 p) {
          return sin(p.x * 21. + uTime * 1.7 + sin(p.y * 13. - uTime)) * .5 + sin(p.y * 27. - uTime * 2.1 + sin(p.x * 17. + uTime * .7) * 1.4) * .5;
        }`)
      .replace('#include <color_fragment>', `
        float away = length(vPool) / ${radius.toFixed(3)};
        float lap = away + wave(vPool * .6) * .012;
        vec3 body = mix(vec3(.02, .09, .42), vec3(.05, .34, .72), smoothstep(.15, .95, away));
        body = mix(body, vec3(.24, .68, .9), smoothstep(.78, .99, away) * .6);
        float crest = smoothstep(.55, .95, wave(vPool) * .5 + .5);
        body += crest * vec3(.04, .08, .13);
        body = mix(body, vec3(.93, .97, 1.), smoothstep(.945, .962, lap) * (1. - smoothstep(.978, .992, lap)) * .85);
        diffuseColor = vec4(body, .95 * (1. - smoothstep(.985, 1., lap)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 tilt = vec2(wave(vPool + vec2(.01, 0.)) - wave(vPool), wave(vPool + vec2(0., .01)) - wave(vPool)) * .55;
        normal = normalize(normal + (viewMatrix * vec4(tilt.x, 0., tilt.y, 0.)).xyz);`)
      .replace('#include <opaque_fragment>', `
        float graze = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.);
        outgoingLight += graze * vec3(.3, .17, .34);
        #include <opaque_fragment>`)
  }
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

/** Fresh snow: soft humps, blue in the hollows, a ragged edge that lies on the grass, and the two tracks he came in on. */
export function drift(radius: number, seed: number) {
  const around = 120, out = 44, positions: number[] = [], colors: number[] = [], index: number[] = []
  const low = new THREE.Color('#8f8fdc'), high = new THREE.Color('#fdf8ff')
  for (let k = 0; k <= out; k++) for (let i = 0; i < around; i++) {
    const a = i / around * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), t = k / out
    const r = radius * t * (.93 + .16 * (noise(c * 2.2 + seed, s * 2.2, 1) - .5) + .07 * (noise(c * 7 + seed, s * 7, 4) - .5)), x = c * r, z = s * r
    // The tracks run away behind him, curving with the turn, the way his skis point.
    const back = (x * .5 - z * .87), side = x * .87 + z * .5 - back * back * .35
    const track = back > .1 ? Math.max(...[-.09, .09].map(at => 1 - smoothstep(Math.abs(side - at), .012, .034))) * smoothstep(back, .1, .25) : 0
    const hump = (noise(x * 4 + seed, 0, z * 4) - .5) * .05 * smoothstep(r / radius, .2, .7) + (noise(x * 13, seed, z * 13) - .5) * .008
    const y = .012 + Math.max(hump, -.006) + .02 * smoothstep(t, .5, .85) - .075 * Math.pow(smoothstep(t, .86, 1), 2) - track * .01
    positions.push(x, y, z)
    low.clone().lerp(high, clamp(.78 + hump * 9 - track * .6 - smoothstep(t, .92, 1) * .35 + (noise(x * 30, seed, z * 30) - .5) * .12, 0, 1)).toArray(colors, colors.length)
    if (k < out) { const p = k * around + i, q = k * around + (i + 1) % around; index.push(p, q, p + around, q, q + around, p + around) }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, emissive: '#5c5cb8', emissiveIntensity: .16 }), 120, .12))
  mesh.receiveShadow = true
  return mesh
}

/** A heart, a little puffed. */
export function heart(size: number) {
  const shape = new THREE.Shape()
  shape.moveTo(0, -size)
  shape.bezierCurveTo(-size * .5, -size * .55, -size * 1.1, -size * .1, -size * 1.1, size * .4)
  shape.bezierCurveTo(-size * 1.1, size * 1.1, -size * .2, size * 1.15, 0, size * .5)
  shape.bezierCurveTo(size * .2, size * 1.15, size * 1.1, size * 1.1, size * 1.1, size * .4)
  shape.bezierCurveTo(size * 1.1, -size * .1, size * .5, -size * .55, 0, -size)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: size * .25, curveSegments: 10, bevelEnabled: true, bevelThickness: size * .28, bevelSize: size * .2, bevelSegments: 4 })
  geometry.center()
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#ff5d5f', emissive: '#b3202f', emissiveIntensity: .6, roughness: .35 }))
}

/** A five-pointed star, cut thick and bevelled. */
export function star(size: number) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? size * .46 : size
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
  }
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: size * .18, bevelEnabled: true, bevelThickness: size * .16, bevelSize: size * .12, bevelSegments: 3 })
  geometry.center()
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#ffc061', emissive: '#a8580c', emissiveIntensity: .55, metalness: .35, roughness: .32 }))
  mesh.castShadow = true
  return mesh
}
