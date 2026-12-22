import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clouds, drift, grass, island, pine, pool, poppies, rng, star, stone, type Air } from './land'

// The islands: one floating island for each interest, and a camera that flies from one to the next.
// Omar stands on each of them, as a Tripo model baked by scripts/bake-interests.mjs (facing +Z, feet on
// y = 0, his face the same size in every one). On the first island he changes from one outfit into the
// next with a spin, fast enough that you never see the swap. Like the small Omar, this module is the only
// place that imports three, and it is loaded on demand.

export type IslandId = 'outdoors' | 'competing' | 'games' | 'security' | 'soccer'
export type Outfit = 'hike' | 'ski' | 'paddle'
type ModelName = Outfit | 'podium' | 'games' | 'security' | 'soccer'

const ORDER: IslandId[] = ['outdoors', 'competing', 'games', 'security', 'soccer']
const OUTFITS: Outfit[] = ['hike', 'ski', 'paddle']
const MODEL_OF: Record<Exclude<IslandId, 'outdoors'>, ModelName> = { competing: 'podium', games: 'games', security: 'security', soccer: 'soccer' }
const url = (name: ModelName) => `/models/interests/${name}.glb`

// The dusk behind the canvas. Fog fades into it, so far islands sink into the evening and not into black.
const DUSK = '#31276a'

// The gap in the vault door on the security island, in the island's own space (he stands at the origin,
// facing +Z). Gold light comes out of it: the gold inside glows, a lamp sits in the gap, shafts of light
// fan out across the meadow, and motes drift up out of it.
const GAP = { at: new THREE.Vector3(.24, .5, -.12), min: new THREE.Vector3(.1, .04, -.45), max: new THREE.Vector3(.46, 1.02, .06) }
const GOLD = '#ffbf5a'

/** Where the light stands, from whatever it is lighting. */
const LIGHT = new THREE.Vector3(3, 5, 4)

const GROUND = .74 // how far the pool and the snow reach
const SPIN = 1.15 // seconds for a change of clothes
const TURNS = 4 // full turns in it
const FLIGHT = 1.7 // seconds between islands

const { lerp } = THREE.MathUtils
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

const plastic = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: .34 })

/** A soft round glow, drawn once, for the flash at the moment he changes. */
function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,246,228,1)')
  g.addColorStop(.35, 'rgba(255,214,170,.55)')
  g.addColorStop(1, 'rgba(255,190,150,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

/** The pitch, painted once: mown stripes, the halfway line and the centre circle, fading out at the edge of the meadow. */
function pitchTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#5662d2' : '#6d79e0'
    ctx.fillRect(i * size / 12, 0, size / 12 + 1, size)
  }
  ctx.strokeStyle = 'rgba(242,236,219,.95)'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.moveTo(size / 2, 0)
  ctx.lineTo(size / 2, size)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size * .2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(242,236,219,.95)'
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalCompositeOperation = 'destination-in'
  const edge = ctx.createRadialGradient(size / 2, size / 2, size * .38, size / 2, size / 2, size / 2)
  edge.addColorStop(0, '#000')
  edge.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** A shaft of light: bright where it leaves the gap, gone by the far end, soft along both edges. */
function shaftTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 32
  const ctx = canvas.getContext('2d')!
  const along = ctx.createLinearGradient(0, 0, 128, 0)
  along.addColorStop(0, 'rgba(255,255,255,1)')
  along.addColorStop(.35, 'rgba(255,255,255,.55)')
  along.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = along
  ctx.fillRect(0, 0, 128, 32)
  ctx.globalCompositeOperation = 'destination-in'
  const across = ctx.createLinearGradient(0, 0, 0, 32)
  across.addColorStop(0, 'rgba(0,0,0,0)')
  across.addColorStop(.5, 'rgba(0,0,0,1)')
  across.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = across
  ctx.fillRect(0, 0, 128, 32)
  return new THREE.CanvasTexture(canvas)
}

type Isle = {
  id: IslandId
  group: THREE.Group
  /** Where the model stands. It spins, hops and squashes; the island does not. */
  mount: THREE.Group
  home: THREE.Vector3
  phase: number
  view: { at: THREE.Vector3; look: THREE.Vector3 }
  tick?: (t: number, dt: number) => void
}

type Loaded = { root: THREE.Object3D; meshes: THREE.Mesh[]; ghosts: THREE.Group }

export class IslandStage {
  readonly ready: Promise<void>
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private key = new THREE.DirectionalLight('#ffd2b0', 2.7)
  /** The land, still to be made: a piece a frame, so that nobody scrolling past feels it. */
  private chores: (() => void)[] = []
  /** Settles once every shader asked for so far has been compiled. */
  private warming: Promise<unknown> = Promise.resolve()
  /** The land is made and its shaders are compiled. Nothing is drawn before that. */
  private standing = false
  private settled!: () => void
  private air: Air = { time: { value: 0 }, clear: { value: -1 } }
  private camera = new THREE.PerspectiveCamera(30, 1, .1, 60)
  private isles: Isle[] = []
  private models: Partial<Record<ModelName, Loaded>> = {}
  private warmed = new Set<ModelName>()
  private loading: Partial<Record<ModelName, Promise<Loaded | null>>> = {}
  private raf = 0
  private last = 0
  private clock = 0
  private visible = true
  private disposed = false
  private observer: IntersectionObserver
  private raycaster = new THREE.Raycaster()
  private current = 0
  private flight: { from: [THREE.Vector3, THREE.Vector3]; to: number; t: number } | null = null
  private look = new THREE.Vector3()
  private outfit: Outfit = 'hike'
  private shown: ModelName | null = null
  private spin: { to: ModelName; t: number; swapped: boolean; turns: number; length: number } | null = null
  /** What opens up under him on the first island, and how far open each is: water for the board, snow for the skis. */
  private grounds: { mesh: THREE.Mesh; outfit: Outfit; on: number }[] = []
  private sparkles: THREE.Points
  private flash: THREE.Sprite
  private gold = { value: 1 }

  constructor(private canvas: HTMLCanvasElement, private reduced = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.scene.fog = new THREE.Fog(DUSK, 6, 21)

    // The same evening as the paintings: warm from the front right, violet from above, a line of rose from behind.
    const sky = new THREE.HemisphereLight('#cfd0ff', '#5a2f78', 1.25)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(1024, 1024)
    this.key.shadow.radius = 5
    this.key.shadow.bias = -.0006
    this.key.shadow.normalBias = .018
    Object.assign(this.key.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 2, far: 11 })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    const rim = new THREE.DirectionalLight('#ff8fae', 1.9)
    rim.position.set(-4, 2.4, -4)
    this.scene.add(sky, this.key, this.key.target, rim)

    this.build()

    // Stars that swirl up around him while he changes.
    const count = 120
    const glow = glowTexture()
    const sparkle = new THREE.BufferGeometry()
    sparkle.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3))
    const tints = new Float32Array(count * 3)
    const palette = ['#fff1dc', '#f6b455', '#f6866a', '#c9cffb'].map(c => new THREE.Color(c))
    for (let i = 0; i < count; i++) palette[i % palette.length].toArray(tints, i * 3)
    sparkle.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3))
    this.sparkles = new THREE.Points(sparkle, new THREE.PointsMaterial({ map: glow, vertexColors: true, size: .11, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.sparkles.visible = false
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.flash.visible = false
    this.isles[0].mount.parent!.add(this.sparkles, this.flash)

    const first = this.isles[0].view
    this.camera.position.copy(first.at)
    this.look.copy(first.look)
    this.camera.lookAt(this.look)

    this.observer = new IntersectionObserver(entries => { this.visible = entries.some(entry => entry.isIntersecting) })
    this.observer.observe(canvas)
    const land = new Promise<void>(resolve => { this.settled = resolve })
    this.ready = Promise.all([this.show('hike'), land]).then(() => {
      // The rest arrive in the order you are likely to need them.
      void ['ski', 'paddle', 'podium', 'games', 'security', 'soccer'].reduce<Promise<unknown>>((wait, name) => wait.then(() => this.load(name as ModelName)), Promise.resolve())
    })
    this.start()
  }

  private build() {
    const place = (id: IslandId, at: [number, number, number], radius: number, depth: number, seed: number, bare?: (x: number, z: number) => boolean) => {
      const group = new THREE.Group()
      group.position.set(...at)
      // Only the first island has a pool to make way for.
      const air = id === 'outdoors' ? this.air : { ...this.air, clear: { value: -1 } }
      this.chores.push(
        () => group.add(island(radius, depth, seed)),
        () => group.add(grass(radius, seed, 3500, air, bare)),
        () => group.add(grass(radius, seed, 3500, air, bare, 1)),
        () => group.add(poppies(radius, seed, 46, air, bare)),
      )
      const mount = new THREE.Group()
      mount.position.y = .05
      group.add(mount)
      const home = new THREE.Vector3(...at)
      // Each island is seen from a little to the left and only just above the meadow, so the rock under it shows.
      const view = { at: home.clone().add(new THREE.Vector3(-.55, .86, 4.15)), look: home.clone().add(new THREE.Vector3(.12, .3, 0)) }
      const isle: Isle = { id, group, mount, home, phase: seed * .7, view }
      this.isles.push(isle)
      this.scene.add(group)
      return isle
    }
    // The outdoors: pines, a few stones, and the ground he needs under him: a pool for the board, snow for the skis.
    const outdoors = place('outdoors', [0, 0, 0], 1.3, 1.25, 11)
    ;[[-.92, .38, .62, 1], [-.7, -.62, .48, 2], [.98, -.42, .54, 3], [.55, -.9, .36, 4]].forEach(([x, z, h, s]) => {
      const tree = pine(h, s)
      tree.position.set(x, .02, z)
      outdoors.group.add(tree)
    })
    ;[[.8, .56, .1], [.95, .4, .06], [-.5, .92, .06], [.25, .98, .045], [-1.08, -.1, .08]].forEach(([x, z, r], i) => {
      const rock = stone(r, 90 + i)
      rock.position.set(x, .02 + r * .3, z)
      rock.rotation.y = i * 2
      outdoors.group.add(rock)
    })
    const open = (outfit: Outfit, mesh: THREE.Mesh, y: number) => {
      mesh.position.y = y
      mesh.scale.setScalar(.001)
      mesh.visible = false
      outdoors.group.add(mesh)
      this.grounds.push({ mesh, outfit, on: 0 })
    }
    open('paddle', pool(GROUND, this.air), .06)
    open('ski', drift(GROUND + .05, 17), .05)

    // Competing: a meadow with a few gold stars turning slowly over it.
    const competing = place('competing', [5.2, .55, -1.8], 1.2, 1.1, 21)
    const stars: THREE.Mesh[] = []
    for (let i = 0; i < 5; i++) {
      const gold = star(.05 + (i % 2) * .02)
      competing.group.add(gold)
      stars.push(gold)
    }
    competing.tick = t => stars.forEach((gold, i) => {
      const a = t * .35 + i / stars.length * Math.PI * 2
      gold.position.set(Math.cos(a) * .95, .9 + Math.sin(t * 1.3 + i) * .08, Math.sin(a) * .55 - .2)
      gold.rotation.y = t * 1.5 + i
    })

    // Games and security: a baseplate with studs, him on his bricks, and behind him a little house that
    // builds itself brick by brick.
    const games = place('games', [10.1, -.15, -.6], 1.25, 1.2, 31, (x, z) => Math.abs(x) < .8 && Math.abs(z) < .8)
    const plate = new THREE.Mesh(new RoundedBoxGeometry(1.5, .06, 1.5, 3, .02), plastic('#4f9a58'))
    plate.position.y = .06
    plate.rotation.y = .2
    games.group.add(plate)
    const studs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .037, .03, 20), plastic('#63b568'), 64)
    const m = new THREE.Matrix4()
    for (let i = 0; i < 64; i++) {
      m.makeTranslation(-.66 + (i % 8) * .19, .105, -.66 + Math.floor(i / 8) * .19)
      studs.setMatrixAt(i, m)
    }
    plate.add(studs)
    plate.receiveShadow = studs.receiveShadow = studs.castShadow = true
    studs.position.y = -.06
    const colours = ['#d9485a', '#3b6fd4', '#f6b455', '#f2ecdb']
    const bricks: { mesh: THREE.Mesh; at: THREE.Vector3; when: number }[] = []
    const layout: [number, number, number, number][] = [
      [-.3, 0, -.2, 0], [0, 0, -.2, 0], [.3, 0, -.2, 0], [-.3, 0, .1, 1], [.3, 0, .1, 1],
      [-.3, 1, -.2, 2], [0, 1, -.2, 2], [.3, 1, -.2, 2], [-.3, 1, .1, 1], [.3, 1, .1, 1],
      [-.15, 2, -.05, 0], [.15, 2, -.05, 0], [0, 3, -.05, 3],
    ]
    const knob = new THREE.CylinderGeometry(.03, .031, .026, 16)
    layout.forEach(([x, layer, z, c], i) => {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(.22, .135, .21, 3, .014), plastic(colours[c]))
      for (const side of [-1, 1]) for (const front of [-1, 1]) {
        const stud = new THREE.Mesh(knob, mesh.material)
        stud.position.set(side * .055, .078, front * .052)
        mesh.add(stud)
      }
      mesh.traverse(part => { part.castShadow = part.receiveShadow = true })
      plate.add(mesh)
      bricks.push({ mesh, at: new THREE.Vector3(x * .8 + .38, .1 + layer * .14, z * .8 - .48), when: i * .28 })
    })
    games.tick = t => {
      // Thirteen bricks drop in, the house stands for a while, then it is packed away and begun again.
      const cycle = (t % 7.5)
      for (const brick of bricks) {
        const local = cycle - brick.when
        const fall = THREE.MathUtils.clamp(local / .35, 0, 1)
        const gone = THREE.MathUtils.clamp((cycle - 6.6) / .4, 0, 1)
        brick.mesh.visible = local > 0 && gone < 1
        brick.mesh.position.copy(brick.at)
        brick.mesh.position.y += (1 - fall * fall) * 1.2 + (fall >= 1 ? Math.max(0, Math.sin((local - .35) * 18) * .03 * Math.exp(-(local - .35) * 8)) : 0)
        brick.mesh.scale.setScalar(1 - gone)
      }
    }

    games.mount.position.z = .1

    // Soccer: the meadow mown in stripes, with the centre circle and halfway line, and a goal behind him.
    // Security: a vault door standing on the meadow, cracked open, and the light coming out of it.
    const security = place('security', [15.2, .45, -2.2], 1.25, 1.25, 51)
    this.vault(security)

    const soccer = place('soccer', [20.4, .1, -1.1], 1.3, 1.2, 41, (x, z) => Math.hypot(x, z) < 1.02)
    const pitch = new THREE.Mesh(new THREE.CircleGeometry(1.16, 40), new THREE.MeshStandardMaterial({ map: pitchTexture(), roughness: .95, transparent: true }))
    pitch.rotation.x = -Math.PI / 2
    pitch.position.y = .058
    pitch.receiveShadow = true
    soccer.group.add(pitch)
    const line = new THREE.MeshStandardMaterial({ color: '#f6f1e4', roughness: .4 })
    const goal = new THREE.Group()
    const bar = (from: [number, number, number], to: [number, number, number], r = .016) => {
      const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to)
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, a.distanceTo(b), 6, 14), line)
      mesh.position.copy(a).add(b).multiplyScalar(.5)
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
      mesh.castShadow = true
      goal.add(mesh)
    }
    bar([-.48, 0, 0], [-.48, .42, 0])
    bar([.48, 0, 0], [.48, .42, 0])
    bar([-.48, .42, 0], [.48, .42, 0])
    for (const x of [-.48, .48]) { bar([x, .42, 0], [x, .3, -.2], .008); bar([x, .3, -.2], [x, 0, -.24], .008) }
    const net: number[] = []
    // The net hangs from the bar, back over the stanchions and down, sagging a little between them.
    const hang = (u: number, v: number) => {
      const y = v < .4 ? lerp(.42, .3, v / .4) : lerp(.3, 0, (v - .4) / .6), z = v < .4 ? -.2 * v / .4 : lerp(-.2, -.24, (v - .4) / .6)
      const sag = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * .035
      return [lerp(-.48, .48, u), y - sag * .5, z - sag]
    }
    for (let i = 0; i <= 24; i++) for (let k = 0; k < 12; k++) net.push(...hang(i / 24, k / 12), ...hang(i / 24, (k + 1) / 12))
    for (let k = 1; k <= 12; k++) for (let i = 0; i < 24; i++) net.push(...hang(i / 24, k / 12), ...hang((i + 1) / 24, k / 12))
    const netGeometry = new THREE.BufferGeometry()
    netGeometry.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
    goal.add(new THREE.LineSegments(netGeometry, new THREE.LineBasicMaterial({ color: '#d6d4f2', transparent: true, opacity: .55 })))
    goal.position.set(.15, .06, -.85)
    soccer.group.add(goal)

    // Far islands and loose cloud, for depth. They are scenery: nothing stands on them.
    const rand = rng(51)
    for (let i = 0; i < 11; i++) {
      const wide = .5 + rand() * .7, deep = .6 + rand() * .6, at = [-4 + i * 2.6 + rand(), -1.2 + rand() * 3.2, -8 - rand() * 8] as const, turn = rand() * 6
      const trees = [0, 1].map(() => [(rand() - .5) * wide, .3 + rand() * .25, (rand() - .5) * wide])
      this.chores.push(() => {
        const far = island(wide, deep, 60 + i, 60)
        trees.forEach(([x, height, z], k) => {
          const tree = pine(height, 140 + i * 2 + k)
          tree.position.set(x, 0, z)
          far.add(tree)
        })
        far.position.set(...at)
        far.rotation.y = turn
        this.scene.add(far)
      })
    }
    this.chores.push(() => {
      const puff = clouds()
      for (let i = 0; i < 16; i++) {
        const cloud = puff(80 + i, .22 + rand() * .3)
        cloud.position.set(-3 + i * 1.45 + rand(), -1.7 - rand() * 1.4, -1 - rand() * 6)
        this.scene.add(cloud)
      }
    })
  }

  /** The light out of the vault: a lamp in the gap, shafts across the grass, a pool on the ground and motes. */
  private vault(isle: Isle) {
    const glow = glowTexture()
    const lamp = new THREE.PointLight(GOLD, 3.2, 3.2, 1.6)
    lamp.position.copy(GAP.at).add(new THREE.Vector3(.04, 0, .1))
    isle.group.add(lamp)

    // Shafts: long soft quads hinged at the gap, fanned out toward the camera and down onto the meadow.
    const shaft = shaftTexture()
    const shafts: THREE.Mesh[] = []
    ;[[-.35, .1, 1.5, .5], [-.62, .02, 1.25, .38], [-.9, -.06, 1.05, .3]].forEach(([turn, tilt, length, height], k) => {
      const geometry = new THREE.PlaneGeometry(length, height)
      geometry.translate(length / 2, 0, 0)
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: shaft, color: GOLD, transparent: true, opacity: .42 - k * .06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }))
      mesh.position.copy(GAP.at).add(new THREE.Vector3(.02, (k - 1) * .12, .02))
      mesh.rotation.set(0, turn, -.22 + tilt)
      isle.group.add(mesh)
      shafts.push(mesh)
    })

    // Where it lands: a warm pool on the grass in front of the gap.
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .9), new THREE.MeshBasicMaterial({ map: glow, color: '#ffa63d', transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }))
    pool.rotation.x = -Math.PI / 2
    pool.position.set(GAP.at.x + .45, .065, GAP.at.z + .32)
    isle.group.add(pool)

    // Motes of gold drifting up and out of the gap, and fading.
    const count = 42
    const seeds = Array.from({ length: count }, (_, i) => ({ phase: i / count, rise: .5 + (i * 7 % 11) / 22, drift: .2 + (i * 5 % 9) / 18, side: (i * 3 % 7) / 7 - .5 }))
    const motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: glow, color: '#ffd27a', size: .055, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }))
    const position = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3)
    motes.geometry.setAttribute('position', position)
    isle.group.add(motes)

    isle.tick = t => {
      const breathe = .85 + .15 * Math.sin(t * 1.6) + .05 * Math.sin(t * 7.3)
      this.gold.value = 1.15 * breathe
      lamp.intensity = 3.2 * breathe
      shafts.forEach((mesh, k) => { (mesh.material as THREE.MeshBasicMaterial).opacity = (.42 - k * .06) * (.8 + .2 * Math.sin(t * 1.1 + k * 1.7)) })
      ;(pool.material as THREE.MeshBasicMaterial).opacity = .8 * breathe
      seeds.forEach((s, i) => {
        const age = (t * .22 + s.phase) % 1
        position.setXYZ(i, GAP.at.x + .04 + age * s.drift, GAP.at.y - .38 + age * s.rise * 1.1 + Math.sin(t * 2 + i) * .02, GAP.at.z + .08 + s.side * .25 + age * .3)
      })
      position.needsUpdate = true
      ;(motes.material as THREE.PointsMaterial).opacity = .9 * breathe
    }
  }

  /** The gold inside the vault, picked out of the model's own texture by colour and made to shine. */
  private gild(mesh: THREE.Mesh) {
    const material = mesh.material as THREE.MeshStandardMaterial
    const scale = mesh.scale.x
    const min = GAP.min.clone().sub(mesh.position).divideScalar(scale)
    const max = GAP.max.clone().sub(mesh.position).divideScalar(scale)
    material.onBeforeCompile = shader => {
      shader.uniforms.uGold = this.gold
      shader.uniforms.uMin = { value: min }
      shader.uniforms.uMax = { value: max }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nuniform float uGold;\nuniform vec3 uMin;\nuniform vec3 uMax;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 inside = step(uMin, vLocal) * step(vLocal, uMax);
          float gold = smoothstep(.45, .7, diffuseColor.r) * smoothstep(.25, .45, diffuseColor.g) * smoothstep(.3, .5, diffuseColor.r - diffuseColor.b);
          totalEmissiveRadiance += diffuseColor.rgb * gold * inside.x * inside.y * inside.z * uGold;`)
    }
    material.needsUpdate = true
  }

  private load(name: ModelName) {
    this.loading[name] ??= new GLTFLoader().loadAsync(url(name)).then(gltf => {
      if (this.disposed) return null
      const meshes: THREE.Mesh[] = []
      gltf.scene.traverse(node => { if ((node as THREE.Mesh).isMesh) meshes.push(node as THREE.Mesh) })
      for (const mesh of meshes) mesh.castShadow = mesh.receiveShadow = true
      if (name === 'security') meshes.forEach(mesh => this.gild(mesh))
      // A few faint copies trailing behind, shown only while he spins: the blur.
      const ghosts = new THREE.Group()
      for (let k = 0; k < 5; k++) {
        const ghost = gltf.scene.clone(true)
        ghost.traverse(node => {
          const mesh = node as THREE.Mesh
          if (!mesh.isMesh) return
          const material = (mesh.material as THREE.MeshStandardMaterial).clone()
          material.transparent = true
          material.depthWrite = false
          material.opacity = 0
          mesh.material = material
          mesh.castShadow = false
        })
        ghosts.add(ghost)
      }
      ghosts.visible = false
      const loaded = { root: gltf.scene, meshes, ghosts }
      this.models[name] = loaded
      return loaded
    }).catch(() => null)
    return this.loading[name]!
  }

  /** Put a model on the island it belongs to, and take the one that stood there before away. */
  private async show(name: ModelName) {
    const model = await this.load(name)
    if (!model || this.disposed) return
    if (!this.warmed.has(name)) {
      await Promise.all([this.warm(model.root), this.warm(model.ghosts)])
      this.warmed.add(name)
      if (this.disposed) return
    }
    const isle = this.isles[OUTFITS.includes(name as Outfit) ? 0 : ORDER.indexOf(name === 'podium' ? 'competing' : name as IslandId)]
    if (OUTFITS.includes(name as Outfit)) {
      for (const other of OUTFITS) if (other !== name && this.models[other]) { this.models[other]!.root.removeFromParent(); this.models[other]!.ghosts.removeFromParent() }
      this.shown = name
    }
    if (model.root.parent !== isle.mount) isle.mount.add(model.root, model.ghosts)
  }

  /** Fly to an island. */
  go(index: number) {
    if (index === this.current && !this.flight) return
    this.current = index
    const isle = this.isles[index]
    const model = isle.id === 'outdoors' ? null : MODEL_OF[isle.id]
    if (model) void this.show(model)
    if (this.reduced) {
      this.flight = null
      this.camera.position.copy(isle.view.at)
      this.look.copy(isle.view.look)
      return
    }
    this.flight = { from: [this.camera.position.clone(), this.look.clone()], to: index, t: 0 }
  }

  /** Change into another outfit, with a spin. */
  dress(outfit: Outfit) {
    if (outfit === this.outfit && !this.spin) return
    this.outfit = outfit
    if (this.reduced || !this.shown) {
      void this.show(outfit)
      return
    }
    void this.load(outfit)
    this.spin = { to: outfit, t: 0, swapped: false, turns: TURNS, length: SPIN }
  }

  /** Clicked: on the first island that means the next outfit; anywhere else, a little hop and a turn. */
  poke() {
    if (this.reduced || this.spin) return
    const isle = this.isles[this.current]
    if (isle.id === 'outdoors') return
    this.spin = { to: MODEL_OF[isle.id], t: 0, swapped: true, turns: 1, length: .8 }
  }

  /** Whether a point on the canvas (in client coordinates) is over him. */
  hits(x: number, y: number) {
    const isle = this.isles[this.current]
    if (!isle || this.flight) return false
    const box = this.canvas.getBoundingClientRect()
    this.raycaster.setFromCamera(new THREE.Vector2((x - box.left) / box.width * 2 - 1, -((y - box.top) / box.height) * 2 + 1), this.camera)
    const targets = isle.mount.children.filter(child => child.visible)
    return this.raycaster.intersectObjects(targets, true).length > 0
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Squarer and taller screens step back, so the island still fits across.
    this.camera.fov = w / h < 1.15 ? 37 : 30
    this.camera.updateProjectionMatrix()
  }

  /** Have the shaders for something compiled in the background, so that first drawing it does not stop the page. */
  private warm(object: THREE.Object3D) {
    const job = this.renderer.compileAsync(object, this.camera, this.scene)
    this.warming = Promise.all([this.warming, job])
    return job
  }

  private start() {
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick)
      const dt = Math.min(.05, (now - this.last) / 1000 || 0)
      this.last = now
      const chore = this.chores.shift()
      if (chore) {
        chore()
        if (!this.chores.length) void this.warm(this.scene).then(() => { this.standing = true; this.settled() })
      }
      if (!this.standing || !this.visible || document.hidden) return
      this.update(dt)
      this.renderer.render(this.scene, this.camera)
    }
    this.raf = requestAnimationFrame(tick)
  }

  private update(dt: number) {
    const t = (this.clock += dt)
    const still = this.reduced

    // Every island bobs on its own slow swell.
    for (const isle of this.isles) {
      isle.group.position.y = isle.home.y + (still ? 0 : Math.sin(t * .6 + isle.phase) * .04)
      isle.group.rotation.y = still ? 0 : Math.sin(t * .25 + isle.phase) * .05
      isle.tick?.(still ? 2.5 : t, dt)
    }

    // The camera: along an arc from where it was to the next island, rising over the gap.
    const isle = this.isles[this.current]
    const bob = new THREE.Vector3(0, isle.group.position.y - isle.home.y, 0)
    if (this.flight) {
      this.flight.t = Math.min(1, this.flight.t + dt / FLIGHT)
      const k = ease(this.flight.t)
      this.camera.position.lerpVectors(this.flight.from[0], isle.view.at.clone().add(bob), k).y += Math.sin(Math.PI * k) * .7
      this.look.lerpVectors(this.flight.from[1], isle.view.look.clone().add(bob), k)
      if (this.flight.t >= 1) this.flight = null
    } else {
      this.camera.position.copy(isle.view.at).add(bob)
      this.look.copy(isle.view.look).add(bob)
    }
    this.camera.lookAt(this.look)
    // The light travels too: its shadows are only worked out round the island you are at.
    this.key.target.position.copy(this.look)
    this.key.position.copy(this.look).add(LIGHT)
    this.air.time.value = still ? 2 : t

    // He turns a little this way and that while he stands there.
    for (const each of this.isles) if (!this.spin || each !== isle) each.mount.rotation.y = still ? 0 : Math.sin(t * .5 + each.phase) * .22

    this.updateSpin(dt)
    this.updateGround(dt)
  }

  private updateSpin(dt: number) {
    const spin = this.spin
    const isle = this.isles[this.current]
    const mount = isle.mount
    if (!spin) {
      this.sparkles.visible = this.flash.visible = false
      mount.scale.set(1, 1, 1)
      mount.position.y = .05
      return
    }
    spin.t = Math.min(1, spin.t + dt / spin.length)
    const t = spin.t
    const speed = Math.sin(Math.PI * t)
    // The angle is the integral of that speed, so it ends exactly a whole number of turns later, facing you.
    mount.rotation.y = spin.turns * Math.PI * (1 - Math.cos(Math.PI * t)) + Math.sin(this.clock * .5 + isle.phase) * .22 * (1 - speed)
    mount.scale.set(1 - .1 * speed, 1 + .14 * speed, 1 - .1 * speed)
    mount.position.y = .05 + (spin.turns === 1 ? .2 : .1) * speed

    // At full speed, when he is only a blur, the swap.
    if (!spin.swapped && t >= .5) {
      spin.swapped = true
      void this.show(spin.to)
    }

    const current = this.models[this.shown && isle.id === 'outdoors' ? this.shown : spin.to]
    if (current) {
      current.ghosts.visible = speed > .2
      current.ghosts.children.forEach((ghost, k) => {
        ghost.rotation.y = -(k + 1) * .3 * speed
        ghost.traverse(node => { const mesh = node as THREE.Mesh; if (mesh.isMesh) (mesh.material as THREE.MeshStandardMaterial).opacity = .42 * speed * (1 - k / 5.5) })
      })
      // He lights up as he goes round, brightest at the swap.
      const glow = Math.pow(speed, 2.5) * (spin.turns === 1 ? .25 : 1)
      for (const mesh of current.meshes) {
        const material = mesh.material as THREE.MeshStandardMaterial
        material.emissive.setRGB(1, .9, .78)
        material.emissiveIntensity = glow * 1.1
      }
    }

    // A column of stars around him, rising as he turns, and a flash of light at the swap.
    const parent = mount.parent!
    if (this.sparkles.parent !== parent) parent.add(this.sparkles, this.flash)
    this.sparkles.visible = true
    ;(this.sparkles.material as THREE.PointsMaterial).opacity = speed
    const position = this.sparkles.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < position.count; i++) {
      const h = ((i / position.count) * 1.7 + t * 1.6) % 1
      const a = i * 2.39996 + this.clock * 9
      const r = .55 - h * .25 + Math.sin(i * 7.1) * .06
      position.setXYZ(i, Math.cos(a) * r, h * 1.4, Math.sin(a) * r)
    }
    position.needsUpdate = true
    const flash = Math.max(0, 1 - Math.abs(t - .5) * 4.5) * (spin.turns === 1 ? 0 : 1)
    this.flash.visible = flash > 0
    this.flash.position.set(0, .5, .35)
    this.flash.scale.set(.8 + flash * 1.6, 1 + flash * 2.2, 1)
    ;(this.flash.material as THREE.SpriteMaterial).opacity = Math.min(1, flash * 1.3)

    if (t >= 1) {
      this.spin = null
      for (const model of Object.values(this.models)) {
        model.ghosts.visible = false
        for (const mesh of model.meshes) (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0
      }
    }
  }

  /** Water or snow on the first island: there while he is dressed for it, gone when he changes. */
  private updateGround(dt: number) {
    const rate = this.reduced ? 1 : Math.min(1, dt * 3.2)
    let widest = 0
    for (const ground of this.grounds) {
      ground.on += ((this.shown === ground.outfit ? 1 : 0) - ground.on) * rate
      ground.mesh.visible = ground.on > .01
      ground.mesh.scale.setScalar(Math.max(.001, ground.on))
      if (ground.mesh.visible) widest = Math.max(widest, ground.on)
    }
    this.air.clear.value = widest ? widest * GROUND : -1
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    // Three.js keeps asking after shaders it is still compiling, so they are left to finish first.
    void this.warming.then(() => this.clear())
  }

  private clear() {
    this.scene.traverse(node => {
      const mesh = node as THREE.Mesh
      if (!mesh.isMesh && !(node as THREE.Points).isPoints && !(node as THREE.Sprite).isSprite) return
      mesh.geometry?.dispose()
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const material of materials) {
        ;(material as THREE.MeshStandardMaterial).map?.dispose()
        material?.dispose()
      }
    })
    for (const model of Object.values(this.models)) model.root.traverse(node => {
      const mesh = node as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      ;(mesh.material as THREE.MeshStandardMaterial).map?.dispose()
      ;(mesh.material as THREE.MeshStandardMaterial).dispose()
    })
    this.key.dispose()
    this.renderer.dispose()
  }
}
