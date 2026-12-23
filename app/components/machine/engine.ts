import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ballMaterial, MAX_WALLS } from './ball'
import { Weld } from './kit'
import { Sound } from './sound'
import { Track } from './track'

// The machine is drawn on one canvas laid over the whole page. Three things make it feel bolted on:
//
// 1. The camera is set up so that the wall, z = 0, is exactly the page: one unit is one CSS pixel.
//    Anything off the wall is nearer to you, so it slides against the words as the page scrolls.
// 2. The canvas lives in the page rather than being fixed to the window, and is moved to wherever the
//    window is once a frame. Between frames the browser scrolls it along with the words.
// 3. The only thing drawn on the wall itself is shadow, so shadows fall on the real text underneath.

export type Box = { x: number; y: number; w: number; h: number; r: number; b: number; cx: number; cy: number }

/** A value that is pulled toward a target like something on a spring. */
export class Spring {
  velocity = 0
  constructor(public value = 0, public target = value, readonly stiffness = 220, readonly damping = 14) {}
  kick(velocity: number) { this.velocity += velocity }
  step(dt: number) {
    if (this.resting) { this.value = this.target; this.velocity = 0; return false }
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240)
      this.velocity += ((this.target - this.value) * this.stiffness - this.velocity * this.damping) * h
      this.value += this.velocity * h
    }
    return true
  }
  get resting() { return Math.abs(this.velocity) < .004 && Math.abs(this.target - this.value) < .0008 }
}

export type Frame = {
  /** Where the ball is in its journey, and the same for something that should not lag behind. */
  time: number
  dt: number
  now: number
  ball: THREE.Vector3
  /** The part of the page in the window, in page pixels. */
  top: number
  bottom: number
}

export type Station = { name: string; update?: (frame: Frame) => boolean | void; press?: (x: number, y: number) => boolean; dispose?: () => void }

export type Bench = {
  parent: THREE.Group
  weld: Weld
  track: Track
  sound: Sound
  /** Radius of the ball. Sizes that should follow the size of the screen are multiples of it. */
  R: number
  width: number
  vh: number
  edge: number
  small: boolean
  reduced: boolean
  /** Where something marked `data-m` is on the page. */
  find: (name: string) => Box
  all: (name: string) => { el: HTMLElement; box: Box }[]
  spring: (value?: number, stiffness?: number, damping?: number) => Spring
  model: (name: string, place: (scene: THREE.Object3D) => void) => void
  station: (station: Station) => void
  /** Draw at least one more frame. */
  wake: () => void
}

export type Builder = (bench: Bench) => void

const OVERSCAN = .15
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

export class Machine {
  readonly sound = new Sound()
  onReady: (() => void) | null = null
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(40, 1, 100, 5000)
  private key = new THREE.DirectionalLight('#fffaf2', 2.7)
  /** White from the room in front, and the colour of the wall from behind. */
  private bounce = new THREE.HemisphereLight('#7d7a78', '#ffffff', 2.3)
  private wall: THREE.Mesh
  private wallUniforms = { uTop: { value: new Float32Array(MAX_WALLS) }, uColour: { value: Array.from({ length: MAX_WALLS }, () => new THREE.Color()) }, uDark: { value: .5 } }
  private ball: THREE.Mesh
  private ballUniforms: ReturnType<typeof ballMaterial>['uniforms']
  private group: THREE.Group | null = null
  private track: Track | null = null
  private stations: Station[] = []
  private springs: Spring[] = []
  private models = new Map<string, Promise<THREE.Object3D>>()
  private loader = new GLTFLoader()
  private raf = 0
  private inside = false
  /** How many screens down the page have been looked at ahead of time. */
  private cold = 0
  private last = 0
  private time = 0
  private scrolledAt = 0
  private scroll = -1
  private asleep = 0
  private built = 0
  private builtAt = 0
  private width = 0
  private vh = 0
  private pageHeight = 0
  private anchors: [number, number] = [.3, .7]
  private R = 18
  private pointer = new THREE.Vector2()
  private lean = new THREE.Vector2()
  private slow = 0
  private ratio: number
  private observer: ResizeObserver
  private pending = 0
  private spin = new THREE.Quaternion()
  private axis = new THREE.Vector3()
  private before = new THREE.Vector3()
  private at = new THREE.Vector3()
  private disposed = false

  /** For the test bench: where in the window the ball is, from 0 at the top to 1. */
  get height() { return (this.at.y - window.scrollY) / this.vh }

  constructor(private canvas: HTMLCanvasElement, private page: HTMLElement, private builders: Builder[], private reduced: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV === 'development'
    this.renderer.localClippingEnabled = true
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.ratio = Math.min(window.devicePixelRatio || 1, 1.75)

    this.scene.environment = studio(this.renderer)
    this.scene.environmentIntensity = .26
    this.key.castShadow = true
    this.key.shadow.radius = 3.2
    this.key.shadow.bias = -.0006
    this.key.shadow.normalBias = 1.2
    this.bounce.position.set(0, .25, 1)
    this.scene.add(this.key, this.key.target, this.bounce)

    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.wallMaterial())
    this.wall.receiveShadow = true
    this.wall.renderOrder = -1
    this.wall.frustumCulled = false
    this.scene.add(this.wall)

    const { material, uniforms } = ballMaterial()
    this.ballUniforms = uniforms
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material)
    this.ball.castShadow = true
    this.scene.add(this.ball)

    window.addEventListener('scroll', this.onScroll, { passive: true })
    window.addEventListener('pointermove', this.onPointer, { passive: true })
    window.addEventListener('click', this.onClick)
    this.observer = new ResizeObserver(() => {
      window.clearTimeout(this.pending)
      this.pending = window.setTimeout(() => this.build(), this.built ? 160 : 0)
    })
    this.observer.observe(page)
  }

  /** Paints nothing but shadow, in a deep shade of whatever wall it falls on. */
  private wallMaterial() {
    const material = new THREE.ShadowMaterial({ transparent: true, depthWrite: false })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.wallUniforms)
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHeight;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeight = (modelMatrix * vec4(position, 1.)).y;')
      shader.fragmentShader = shader.fragmentShader
        .replace('uniform vec3 color;', `uniform vec3 color; varying float vHeight; uniform float uTop[${MAX_WALLS}]; uniform vec3 uColour[${MAX_WALLS}]; uniform float uDark;`)
        .replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `
          vec3 paint = uColour[0];
          for (int i = 1; i < ${MAX_WALLS}; i++) paint = mix(paint, uColour[i], step(vHeight, uTop[i]));
          gl_FragColor = vec4(paint * paint * .22, uDark * (1. - getShadowMask()));`)
    }
    return material
  }

  /* ---------------------------------------------------------------- building */

  private measure(el: Element): Box {
    const box = el.getBoundingClientRect(), page = this.page.getBoundingClientRect()
    const x = box.left - page.left, y = box.top - page.top
    return { x, y, w: box.width, h: box.height, r: x + box.width, b: y + box.height, cx: x + box.width / 2, cy: y + box.height / 2 }
  }

  private build() {
    if (this.disposed) return
    const page = this.page.getBoundingClientRect()
    const vh = window.innerHeight, width = page.width
    // A phone's address bar sliding away changes the height of the window and nothing else.
    if (this.built && Math.abs(page.height - this.pageHeight) < 1 && width === this.width && Math.abs(vh - this.vh) < 120) return
    const fraction = this.track ? this.time / this.track.length : 0
    this.width = width; this.vh = vh; this.pageHeight = page.height

    if (this.group) {
      for (const station of this.stations) station.dispose?.()
      this.group.traverse(o => { if (o instanceof THREE.Mesh && o.userData.own) o.geometry.dispose() })
      this.scene.remove(this.group)
    }
    const parent = this.group = new THREE.Group()
    this.scene.add(parent)
    this.stations = []; this.springs = []
    const R = this.R = clamp(width * .0152, 12.5, 25), small = width < 900
    this.ball.scale.setScalar(R)
    this.ballUniforms.uRadius.value = R

    const walls = [...this.page.querySelectorAll<HTMLElement>('[data-wall]')].slice(0, MAX_WALLS)
    for (let i = 0; i < MAX_WALLS; i++) {
      const el = walls[i]
      const top = el ? -this.measure(el).y : -1e7
      const colour = new THREE.Color(el ? getComputedStyle(el).backgroundColor : '#000')
      this.wallUniforms.uTop.value[i] = this.ballUniforms.uWallTop.value[i] = top
      this.wallUniforms.uColour.value[i].copy(colour)
      this.ballUniforms.uWallColour.value[i].copy(colour)
    }

    const find = (name: string) => {
      const el = this.page.querySelector(`[data-m="${name}"]`)
      if (!el) throw new Error(`Nothing on the page is marked ${name}.`)
      return this.measure(el)
    }
    const start = find('start')
    const track = this.track = new Track([start.cx, start.cy, R * 2.6], R * 118)
    const weld = new Weld()
    const bench: Bench = {
      parent, weld, track, R, width, vh, small, reduced: this.reduced, sound: this.sound, find,
      edge: find('edge').x,
      all: name => [...this.page.querySelectorAll<HTMLElement>(`[data-m="${name}"]`)].map(el => ({ el, box: this.measure(el) })),
      spring: (value = 0, stiffness = 220, damping = 14) => { const s = new Spring(value, value, stiffness, damping); this.springs.push(s); return s },
      model: (name, place) => { void this.load(name).then(scene => { if (this.group === parent && !this.disposed) { place(scene.clone()); this.cold = 0; this.wake() } }).catch(() => {}) },
      station: station => { this.stations.push(station) },
      wake: () => this.wake(),
    }
    for (const builder of this.builders) builder(bench)
    weld.build(parent)

    const { first, last } = track.survey(vh * .17, .75)
    // At the two ends of the page the window stops, and the ball does not: it starts high and finishes low.
    this.anchors = [clamp(first / vh, .1, .6), clamp((last - (this.pageHeight - vh)) / vh, .4, .95)]

    this.canvas.style.width = `${width}px`
    this.fit()
    this.built++
    this.builtAt = performance.now()
    this.scroll = -1
    this.time = this.built === 1 ? this.wanted() : fraction * track.length
    track.at(this.time, this.at)
    this.before.copy(this.at)
    // Everything gets put where it belongs once, in view or not.
    for (const station of this.stations) station.update?.({ time: this.time, dt: .001, now: performance.now(), ball: this.at, top: -1e9, bottom: 1e9 })
    this.cold = 0
    if (this.built > 1) this.wake()
    else void this.renderer.compileAsync(this.scene, this.camera).then(() => { if (!this.disposed) { this.builtAt = performance.now(); this.onReady?.(); this.wake() } })
  }

  private fit() {
    const height = Math.round(this.vh * (1 + OVERSCAN * 2))
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(this.width, height, false)
    this.canvas.style.height = `${height}px`
    this.wall.scale.set(this.width * 1.3, height * 1.3, 1)
    const cam = this.key.shadow.camera, w = this.width / 2 + 160, h = height / 2 + 220
    cam.left = -w; cam.right = w; cam.top = h; cam.bottom = -h; cam.near = 10; cam.far = 2600
    cam.updateProjectionMatrix()
    const size = this.width < 700 ? 1024 : 2048
    if (this.key.shadow.mapSize.x !== size) { this.key.shadow.mapSize.set(size, size); this.key.shadow.map?.dispose(); this.key.shadow.map = null }
  }

  private load(name: string) {
    let model = this.models.get(name)
    if (!model) this.models.set(name, model = this.loader.loadAsync(`/models/${name}.glb`).then(gltf => {
      gltf.scene.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return
        o.castShadow = o.receiveShadow = true
        const m = o.material as THREE.MeshStandardMaterial
        m.envMapIntensity = 1.5
        if (m.map) m.map.anisotropy = 4
      })
      return gltf.scene
    }))
    return model
  }

  /* ----------------------------------------------------------------- running */

  private wanted() {
    const track = this.track!, y = window.scrollY - (this.page.getBoundingClientRect().top + window.scrollY), last = Math.max(1, this.pageHeight - this.vh)
    const [a, b] = this.anchors, into = clamp(y / this.vh), out = clamp((y - last + this.vh) / this.vh)
    const anchor = a + (.54 - a) * into + (b - .54) * out
    return y <= 1 ? 0 : track.when(y + anchor * this.vh)
  }

  private onScroll = () => { this.scrolledAt = performance.now(); this.wake() }
  private onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || this.reduced) return
    this.pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1)
    this.wake()
  }
  private onClick = (event: MouseEvent) => {
    if ((event.target as Element).closest?.('a, button, input, textarea, dialog, [role="dialog"]')) return
    const page = this.page.getBoundingClientRect(), x = event.clientX - page.left, y = event.clientY - page.top
    for (const station of this.stations) if (station.press?.(x, y)) { this.wake(); break }
  }

  wake() {
    this.asleep = 0
    if (this.raf || this.inside || !this.track || this.disposed) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  /** Scrolls to where the ball is at this moment of its journey. */
  goTo(time: number) {
    window.scrollTo({ top: this.track!.viewAt(time) - this.vh * .5, behavior: this.reduced ? 'auto' : 'smooth' })
  }

  private frame = (now: number) => {
    this.raf = 0
    this.inside = true
    const more = this.advance(now)
    this.inside = false
    if (more) this.raf = requestAnimationFrame(this.frame)
  }

  /** One frame. Says whether there should be another. */
  private advance(now: number) {
    const track = this.track!
    const elapsed = now - this.last
    const dt = clamp(elapsed / 1000, .001, .05)
    this.last = now
    this.pace(elapsed)

    const scrollY = window.scrollY
    let moving = scrollY !== this.scroll
    this.scroll = scrollY
    let target = this.wanted()
    // Left alone, the ball does not hang in the air: it carries on to wherever it was about to land.
    if (now - this.scrolledAt > 160) target = track.landing(target)
    const gap = target - this.time
    const was = this.time
    if (this.reduced) this.time = target
    else {
      // It catches up quickly, but over a long jump it still has to travel.
      const far = Math.abs(gap), chase = 13 + (far < 6 ? 24 * Math.min(1, far * .7) : 0)
      this.time += gap * (1 - Math.exp(-dt * chase))
      if (Math.abs(gap) < .002) this.time = target
    }
    if (this.time !== was) {
      moving = true
      if (Math.abs(this.time - was) < 1.4) track.crossed(was, this.time)
    }
    const segment = track.at(this.time, this.at)

    // Roll: it turns about the axis across its path, as much as it has moved.
    const step = this.axis.copy(this.at).sub(this.before)
    this.before.copy(this.at)
    const across = Math.hypot(step.x, step.z)
    if (across > .01 && across < 400) {
      this.spin.setFromAxisAngle(new THREE.Vector3(step.z, 0, -step.x).normalize(), across / this.R)
      this.ball.quaternion.premultiply(this.spin)
    }
    this.ball.position.set(this.at.x, -this.at.y, this.at.z)
    this.ball.visible = !segment.hidden

    for (const spring of this.springs) if (spring.step(dt)) moving = true
    this.lean.x += (this.pointer.x - this.lean.x) * (1 - Math.exp(-dt * 5))
    this.lean.y += (this.pointer.y - this.lean.y) * (1 - Math.exp(-dt * 5))
    if (Math.abs(this.pointer.x - this.lean.x) + Math.abs(this.pointer.y - this.lean.y) > .002) moving = true

    const top = scrollY - (this.page.getBoundingClientRect().top + window.scrollY)
    const frame: Frame = { time: this.time, dt, now, ball: this.at, top, bottom: top + this.vh }
    for (const station of this.stations) if (station.update?.(frame)) moving = true

    const warming = this.warm(now)
    this.draw(top)
    // Keep going for a moment after everything has settled, then stop until something happens.
    this.asleep = moving ? 0 : this.asleep + 1
    return warming || this.asleep < 12 || now - this.scrolledAt < 400
  }

  /**
   * While nobody is scrolling, look at the rest of the page a screen at a time, through a hole one pixel
   * wide. What is down there is then on the graphics card before it is needed.
   */
  private warm(now: number) {
    if (this.cold * this.vh > this.pageHeight) return false
    if (now - this.builtAt > 1500 && now - this.scrolledAt > 300) {
      if (!this.cold) this.scene.traverse(o => { const map = o instanceof THREE.Mesh && !Array.isArray(o.material) && (o.material as THREE.MeshStandardMaterial).map; if (map) this.renderer.initTexture(map) })
      this.renderer.setScissor(0, 0, 1, 1)
      this.renderer.setScissorTest(true)
      this.draw(this.cold++ * this.vh)
      this.renderer.setScissorTest(false)
    }
    return true
  }

  private draw(top: number) {
    const height = this.vh * (1 + OVERSCAN * 2), middle = top + this.vh / 2
    this.canvas.style.transform = `translate3d(0, ${top - this.vh * OVERSCAN}px, 0)`
    // Head-coupled perspective: the eye moves with the pointer while the wall stays where it is, so
    // whatever stands off the wall leans, as if you had moved your head.
    const distance = Math.max(1150, this.vh * 1.75), near = 200, far = distance + 400
    const ex = this.lean.x * 190, ey = -this.lean.y * 130
    const k = near / distance, w = this.width / 2, h = height / 2
    this.camera.position.set(w + ex, -middle + ey, distance)
    this.camera.projectionMatrix.makePerspective((-w - ex) * k, (w - ex) * k, (h - ey) * k, (-h - ey) * k, near, far)
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
    this.camera.updateMatrixWorld()
    this.ballUniforms.uTilt.value.copy(this.lean)
    const { uTop, uColour } = this.wallUniforms
    let here = 0
    while (here < MAX_WALLS - 1 && uTop.value[here + 1] > -middle) here++
    this.bounce.groundColor.lerp(uColour.value[here], .12)

    this.wall.position.set(w, -middle, 0)
    // The light moves with the window in whole texels, or the shadows would crawl.
    const texel = (this.key.shadow.camera.top * 2) / this.key.shadow.mapSize.y
    const ly = Math.round(-middle / texel) * texel
    this.key.target.position.set(w, ly, 0)
    this.key.position.set(w - 520, ly + 860, 1500)
    this.renderer.render(this.scene, this.camera)
  }

  /** If frames keep coming late, draw fewer pixels. */
  private pace(elapsed: number) {
    if (elapsed > 200 || performance.now() - this.builtAt < 3500) return
    this.slow = this.slow * .97 + (elapsed > 26 ? 1 : 0) * .03
    if (this.slow > .6 && this.ratio > .8) { this.ratio = Math.max(.8, this.ratio - .25); this.slow = 0; this.fit() }
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    window.clearTimeout(this.pending)
    this.observer.disconnect()
    window.removeEventListener('scroll', this.onScroll)
    window.removeEventListener('pointermove', this.onPointer)
    window.removeEventListener('click', this.onClick)
    void this.sound.toggle(false)
    for (const station of this.stations) station.dispose?.()
    this.renderer.dispose()
  }
}

/** The room it hangs in: soft boxes overhead and to the left, a pale floor. Only ever seen in the gloss. */
function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene(), generator = new THREE.PMREMGenerator(renderer)
  const add = (w: number, h: number, at: [number, number, number], level: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(level, level, level), side: THREE.DoubleSide }))
    m.position.set(...at); m.lookAt(0, 0, 0); room.add(m)
  }
  room.background = new THREE.Color(.42, .42, .43)
  add(7, 4, [-5, 6, 5], 9)
  add(2, 8, [8, 1, 4], 4)
  add(12, 12, [0, -9, 2], .9)
  add(8, 3, [2, 9, -2], 5)
  const texture = generator.fromScene(room, .03).texture
  generator.dispose()
  return texture
}
