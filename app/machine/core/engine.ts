import * as THREE from 'three'
import { Mesher, letter, type Paint, type V3 } from './mesher'
import { BANDS, RINGS, blurFragment, castFragment, castVertex, screenVertex, solidFragment, solidVertex, touchFragment, touchVertex, wallFragment, wallVertex } from './shader'
import { Spring, clamp } from './spring'
import { Track, pace, rounded, type Sample } from './track'
import { ballTexture } from './ball'
import { Sound } from './sound'

// The machine: one canvas that travels with the page, one sun, one ball.
//
// World coordinates are the page's own: x from the middle of the window, y from the top of the page (down
// is negative), one unit to a CSS pixel on the wall. The canvas is a piece of the page and scrolls with it,
// a little taller than the window, so what is bolted to the wall never slips against the words painted on it
// even when a frame is late. Nothing is drawn while nothing moves.

export type Box = { x0: number; x1: number; top: number; bottom: number; w: number; h: number; cx: number; cy: number }
export type Tick = (dt: number, time: number) => boolean | void
export type SetBuilder = (m: Stage) => void

const PAD = .12 // how much taller than the window the canvas is, above and below, in windows
const CHUNK = 640

export const STEEL: Paint = { color: '#e3e7ee', gloss: .9, metal: 1 }
export const BRASS: Paint = { color: '#ffbf4d', gloss: .86, metal: 1 }
export const CREAM: Paint = { color: '#fff3df', gloss: .55 }
export const INK: Paint = { color: '#1c1718', gloss: .6 }

type Chunk = { group: THREE.Group; mesher: Mesher; top: number; bottom: number }
type Live = { top: number; bottom: number; tick: Tick }
export type Part = THREE.Group & { mesh: THREE.Mesh }

export type StageEvents = { onReady?: () => void; onWord?: (el: HTMLElement) => void }

/** What a chapter gets to build with. */
export class Stage {
  readonly track = new Track()
  readonly scene = new THREE.Scene()
  chunks = new Map<number, Chunk>()
  live: Live[] = []
  parts: { object: THREE.Object3D; top: number; bottom: number }[] = []
  words: HTMLElement[] = []
  /** Where along the track the opening ends and the scrolling begins. */
  home = 0
  glassMaterial: THREE.ShaderMaterial | null = null
  private springs = new Set<Spring>()

  constructor(
    readonly W: number, readonly H: number, readonly vh: number, readonly R: number,
    readonly still: boolean, private root: HTMLElement, private engine: Machine,
  ) {}

  get mobile() { return this.W < 760 }
  /** How far out from the wall the ball runs. */
  get Z() { return this.R * 2.1 }
  get time() { return this.engine.time }
  get u() { return this.engine.u }
  get ball() { return this.engine.ball }

  private measure(rect: DOMRect): Box {
    const base = this.root.getBoundingClientRect(), x0 = rect.left - base.left - this.W / 2, top = -(rect.top - base.top)
    return { x0, x1: x0 + rect.width, top, bottom: top - rect.height, w: rect.width, h: rect.height, cx: x0 + rect.width / 2, cy: top - rect.height / 2 }
  }
  box(el: Element | Range) { return this.measure(el.getBoundingClientRect()) }
  el(name: string) { return this.root.querySelector<HTMLElement>(`[data-m="${name}"]`) }
  els(name: string) { return [...this.root.querySelectorAll<HTMLElement>(`[data-m="${name}"]`)] }
  find(name: string) {
    const el = this.el(name)
    if (!el) throw new Error(`Nothing on the page is marked data-m="${name}"`)
    return this.box(el)
  }

  /** The fixed ironwork around height y. */
  solid(y: number): Mesher {
    const key = Math.floor(-y / CHUNK)
    let chunk = this.chunks.get(key)
    if (!chunk) {
      chunk = { group: new THREE.Group(), mesher: new Mesher(), top: -key * CHUNK, bottom: -(key + 1) * CHUNK }
      this.chunks.set(key, chunk)
    }
    return chunk.mesher
  }

  /** Something that moves. Built around its own origin, then stood at (x, y, z). */
  part(x: number, y: number, z: number, make: (m: Mesher) => void, reach = 200, material = this.engine.solidMaterial): Part {
    const mesher = new Mesher()
    make(mesher)
    const group = new THREE.Group() as Part
    group.mesh = new THREE.Mesh(mesher.build(), material)
    group.mesh.frustumCulled = false
    group.add(group.mesh)
    group.position.set(x, y, z)
    this.show(group, y + reach, y - reach)
    return group
  }
  glass(x: number, y: number, z: number, make: (m: Mesher) => void, reach = 200) {
    const part = this.part(x, y, z, make, reach, this.engine.glassMaterial)
    part.mesh.layers.set(1)
    part.mesh.renderOrder = 10
    return part
  }
  show(object: THREE.Object3D, top: number, bottom: number) {
    this.parts.push({ object, top, bottom })
    this.scene.add(object)
  }

  /** Runs every frame while anything between top and bottom could be seen. Return true to keep frames coming. */
  tick(top: number, bottom: number, tick: Tick) { this.live.push({ top, bottom, tick }) }

  /** A spring that keeps the frames coming until it settles, and tells you where it is. */
  spring(value: number, stiffness: number, damping: number, apply: (value: number, velocity: number) => void) {
    const spring = new Spring(value, stiffness, damping)
    apply(value, 0)
    this.springs.add(spring)
    ;(spring as Spring & { apply: typeof apply }).apply = apply
    return spring
  }
  stepSprings(dt: number) {
    let moving = false
    for (const spring of this.springs as Set<Spring & { apply: (value: number, velocity: number) => void; done?: boolean }>) {
      if (spring.velocity === 0 && spring.value === spring.target) continue
      if (this.still) spring.snap()
      else if (spring.step(dt)) moving = true
      spring.apply(spring.value, spring.velocity)
      if (this.still) moving = true
    }
    return moving
  }

  /** Listens to something on the page for as long as this build of the machine stands. */
  listen(target: EventTarget, type: string, act: () => void) {
    const heard = () => { act(); this.engine.invalidate() }
    target.addEventListener(type, heard)
    this.offs.push(() => target.removeEventListener(type, heard))
  }
  offs: (() => void)[] = []
  figure(map: THREE.Texture) { return this.engine.figure(map) }
  /** Something has changed outside a frame: draw it. */
  wake() { this.engine.invalidate(4) }
  /** Sends something to the graphics card before it is needed, so the page does not stop when it comes into view. */
  warm(mesh: THREE.Mesh, map: THREE.Texture) { this.engine.renderer.initTexture(map); this.engine.renderer.compile(mesh, this.engine.lens) }

  ring(x: number, y: number, strength = 1) { this.engine.ring(x, y, strength) }
  play(...args: Parameters<Sound['play']>) { this.engine.sound?.play(...args) }

  /**
   * Rails for the ball: two steel wires on brackets, and the ball's path along them. The points are where
   * the middle of the ball goes. `up` says which side of the path the ball rests from: 1 for a run that
   * starts out to the right, -1 for one that starts out to the left.
   */
  rail(points: V3[], { up = 1, round = 60, pace: slow = 1, brackets = true, paint = STEEL, roll = true, trim = 0, glass = false }: { up?: 1 | -1; round?: number; pace?: number; brackets?: boolean; paint?: Paint; roll?: boolean; trim?: number; glass?: boolean } = {}) {
    const path = rounded(points, round)
    if (roll) this.track.along(path, slow)
    if (glass) {
      const mid = path[path.length >> 1], reach = Math.max(...path.map(p => Math.abs(p[1] - mid[1]))) + 40
      this.glass(0, mid[1], 0, m => m.tube(path.filter((_, i) => i % 2 === 0).map(([x, y, z]) => [x, y - mid[1], z]), this.R * 1.26, { color: '#f4f8ff', gloss: 1 }, 22, false), reach)
      return path
    }
    const wire = Math.max(2, this.R * .15), gauge = this.R * .62, drop = Math.sqrt((this.R + wire) ** 2 - gauge ** 2)
    const left: V3[] = [], right: V3[] = [], under: { at: V3; n: [number, number] }[] = []
    const kept = trim ? path.slice(trim, -trim) : path
    kept.forEach((p, i) => {
      const a = kept[Math.max(0, i - 1)], b = kept[Math.min(kept.length - 1, i + 1)]
      const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1
      const nx = -dy / length * up, ny = dx / length * up
      left.push([p[0] - nx * drop, p[1] - ny * drop, p[2] - gauge])
      right.push([p[0] - nx * drop, p[1] - ny * drop, p[2] + gauge])
      under.push({ at: [p[0] - nx * drop, p[1] - ny * drop, p[2]], n: [nx, ny] })
    })
    // One tube per stretch of wall, so each stays with the chunk it hangs in.
    let from = 0
    const chunkOf = (y: number) => Math.floor(-y / CHUNK)
    for (let i = 1; i <= kept.length; i++) {
      if (i < kept.length && chunkOf(kept[i][1]) === chunkOf(kept[from][1])) continue
      const slice = (list: V3[]) => list.slice(Math.max(0, from - 1), i).filter((_, k, all) => k % 2 === 0 || k === all.length - 1)
      this.solid(kept[from][1]).tube(slice(left), wire, paint, 7).tube(slice(right), wire, paint, 7)
      from = i
    }
    if (brackets) {
      const every = this.mobile ? 13 : 20, count = Math.max(2, Math.round(kept.length / every))
      for (let k = 0; k < count; k++) {
        const { at: [x, y, z], n: [nx, ny] } = under[Math.round((k + .5) / count * (kept.length - 1))]
        this.bracket(x, y, z, nx, ny, gauge, wire, paint)
      }
    }
    return path
  }

  private bracket(x: number, y: number, z: number, nx: number, ny: number, gauge: number, wire: number, paint: Paint) {
    const m = this.solid(y), dip = this.R * .42
    const arc: V3[] = []
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * i / 10
      arc.push([x - nx * Math.sin(a) * dip, y - ny * Math.sin(a) * dip, z - Math.cos(a) * gauge])
    }
    // The cradle under both wires, a post back to the wall, and the plate it is screwed to.
    for (let i = 1; i < arc.length; i++) m.rod(arc[i - 1], arc[i], wire * .85, paint, 6)
    const bx = x - nx * dip, by = y - ny * dip
    m.rod([bx, by, z], [bx, by, 0], wire * 1.05, paint, 8)
    m.disc(bx, by, 0, wire * 3.4, wire * 1.3, paint, 20)
  }

  /**
   * Stands 3D letters on top of every letter of an element's text, exactly where the browser set them, and
   * hides the text underneath (it stays there for selecting, searching and screen readers).
   */
  letters(el: HTMLElement, paint: Paint | ((index: number, char: string) => Paint), depth: number) {
    const out: { char: string; x: number; y: number; size: number; w: number; part: Part; index: number }[] = []
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '', style = getComputedStyle(node.parentElement!), size = parseFloat(style.fontSize)
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue
        const range = document.createRange()
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const box = this.box(range), baseline = box.cy + size * (1.16 + .288) / 2 - size * 1.16
        const index = out.length, char = style.textTransform === 'uppercase' ? text[i].toUpperCase() : text[i]
        const part = this.part(box.x0, baseline, 0, m => m.add(letter(char, size, depth), typeof paint === 'function' ? paint(index, char) : paint), size + 60)
        out.push({ char, x: box.x0, y: baseline, size, w: box.w, part, index })
      }
    }
    this.words.push(el)
    return out
  }

  /** Letters that grow out of the wall when they come into view. */
  title(el: HTMLElement, paint: Paint | ((index: number, char: string) => Paint), depth: number) {
    const set = this.letters(el, paint, depth), box = this.box(el)
    const grown = set.map(({ part }, i) => this.spring(this.still ? 1 : .02, 90 + i % 3 * 14, 11, value => { part.scale.z = Math.max(.02, value) }))
    let clock = 0
    this.tick(box.top, box.bottom, dt => {
      if (grown[grown.length - 1].target === 1) return
      if (-box.cy > this.engine.scroll + this.vh * .92) return
      clock += dt
      grown.forEach((spring, i) => { if (clock > i * .045) spring.target = 1 })
      return true
    })
    return set
  }
}

export class Machine {
  readonly renderer: THREE.WebGLRenderer
  readonly solidMaterial: THREE.ShaderMaterial
  readonly glassMaterial: THREE.ShaderMaterial
  stage!: Stage
  time = 0
  u = 0
  scroll = 0
  sound: Sound | null = null
  readonly ball = new THREE.Group()
  private ballMesh: THREE.Mesh
  private spin = new THREE.Quaternion()
  private camera = new THREE.PerspectiveCamera(20, 1, 100, 8000)
  get lens() { return this.camera }
  private wall: THREE.Mesh
  private uniforms: Record<string, THREE.IUniform>
  private cast: THREE.ShaderMaterial
  private touch: THREE.ShaderMaterial
  private blur: THREE.ShaderMaterial
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: THREE.Mesh
  private shadowMap: THREE.WebGLRenderTarget
  private contactMaps: THREE.WebGLRenderTarget[]
  private rings = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, age: 9, strength: 0 }))
  private pacing: ReturnType<typeof pace> | null = null
  private frame = 0
  private last = 0
  private dirty = 3
  private opening = 0 // 0 waiting, 1 rolling, 2 done
  private sample: Sample = { x: 0, y: 0, z: 0, u: 0 }
  private sway = { x: new Spring(0, 14, 7), y: new Spring(0, 14, 7) }
  private slow = 0
  private scale = 1
  private alive = true
  private view = { W: 0, vh: 0, Hc: 0, pad: 0, H: 0 }
  private figures = new Map<THREE.Texture, THREE.ShaderMaterial>()
  private stick = false

  constructor(readonly canvas: HTMLCanvasElement, private root: HTMLElement, private builders: SetBuilder[], private still: boolean, private events: StageEvents = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0, 0)
    this.renderer.autoClear = false
    this.renderer.info.autoReset = false
    const target = (type: THREE.TextureDataType, filter: THREE.MagnificationTextureFilter, depth: boolean) => new THREE.WebGLRenderTarget(4, 4, { type, format: THREE.RedFormat, minFilter: filter, magFilter: filter, depthBuffer: depth, generateMipmaps: false })
    this.shadowMap = target(THREE.HalfFloatType, THREE.NearestFilter, true)
    this.contactMaps = [target(THREE.HalfFloatType, THREE.LinearFilter, true), target(THREE.HalfFloatType, THREE.LinearFilter, false)]
    const zeros = (n: number, make: () => unknown) => Array.from({ length: n }, make)
    this.uniforms = {
      uShear: { value: new THREE.Vector2() }, uShadowMin: { value: new THREE.Vector2() }, uShadowSize: { value: new THREE.Vector2(1, 1) }, uShadow: { value: this.shadowMap.texture },
      uTexel: { value: 1 }, uTaps: { value: 16 },
      uContactMin: { value: new THREE.Vector2() }, uContactSize: { value: new THREE.Vector2(1, 1) }, uContact: { value: this.contactMaps[0].texture },
      uSun: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2(1, 1) },
      uBandY: { value: new Array(BANDS).fill(-1e9) }, uBandWall: { value: zeros(BANDS, () => new THREE.Vector3(1, 1, 1)) }, uBandShade: { value: zeros(BANDS, () => new THREE.Vector3(.5, .5, .5)) },
      uRing: { value: zeros(RINGS, () => new THREE.Vector4()) },
    }
    this.solidMaterial = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: solidVertex, fragmentShader: solidFragment, side: THREE.DoubleSide })
    this.glassMaterial = new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, uOpacity: { value: .9 } }, vertexShader: solidVertex, fragmentShader: solidFragment, defines: { GLASS: 1 }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
    })
    this.cast = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: castVertex, fragmentShader: castFragment, side: THREE.DoubleSide })
    this.touch = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: touchVertex, fragmentShader: touchFragment, side: THREE.DoubleSide })
    this.blur = new THREE.ShaderMaterial({ uniforms: { uSource: { value: null }, uStep: { value: new THREE.Vector2() } }, vertexShader: screenVertex, fragmentShader: blurFragment, depthTest: false, depthWrite: false })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur)
    this.quad.frustumCulled = false
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: wallVertex, fragmentShader: wallFragment, blending: THREE.NoBlending }))
    this.wall.frustumCulled = false
    this.wall.renderOrder = 5 // after the solids, so none of it is lit twice, and before the glass
    this.wall.layers.set(2)
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, uMap: { value: ballTexture() } }, vertexShader: solidVertex, fragmentShader: solidFragment, defines: { BALL: 1 } }))
    this.ballMesh.frustumCulled = false
    const count = this.ballMesh.geometry.getAttribute('position').count
    this.ballMesh.geometry.setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(count * 3).fill(255), 3, true))
    this.ballMesh.geometry.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(count * 3), 3, true))
    this.ball.add(this.ballMesh)
    this.spin.setFromEuler(new THREE.Euler(.35, -.5, .2))
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.dispose() })
  }

  /** A material for a textured model, lit like everything else. */
  figure(map: THREE.Texture) {
    let material = this.figures.get(map)
    if (!material) {
      material = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, uMap: { value: map } }, vertexShader: solidVertex, fragmentShader: solidFragment, defines: { FIGURE: 1 }, side: THREE.DoubleSide })
      this.figures.set(map, material)
    }
    return material
  }

  invalidate(frames = 2) { this.dirty = Math.max(this.dirty, frames) }

  /** Measures the page and bolts everything to it. Yields between chapters so nothing freezes. */
  async build() {
    const width = this.root.clientWidth, H = this.root.offsetHeight
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;height:100lvh;visibility:hidden'
    document.body.append(probe)
    const vh = probe.offsetHeight || window.innerHeight
    probe.remove()
    const R = Math.round(clamp(width * .018, 13, 28))
    const stage = new Stage(width, H, vh, R, this.still, this.root, this)
    const pad = Math.round(vh * PAD), Hc = vh + pad * 2
    for (const builder of this.builders) {
      const started = performance.now()
      builder(stage)
      if (process.env.NODE_ENV === 'development') performance.measure(`build ${builder.name}`, { start: started, end: performance.now() })
      await new Promise(resolve => setTimeout(resolve, 0))
      if (!this.alive || this.root.clientWidth !== width || this.root.offsetHeight !== H) return false
    }
    for (const chunk of stage.chunks.values()) {
      if (chunk.mesher.empty) continue
      const mesh = new THREE.Mesh(chunk.mesher.build(), this.solidMaterial), box = mesh.geometry.boundingBox!
      mesh.frustumCulled = false
      stage.show(mesh, box.max.y, box.min.y)
    }
    stage.chunks.clear()

    const old = this.stage
    this.stage = stage
    if (old) this.clear(old)
    this.view = { W: width, vh, Hc, pad, H }
    stage.scene.add(this.wall, this.ball)
    stage.scene.matrixWorldAutoUpdate = false // done once a frame in draw(), for all three passes
    this.ballMesh.scale.setScalar(R)
    this.bands()
    this.resize()
    await this.renderer.compileAsync(stage.scene, this.camera)
    if (!this.alive) return false
    this.scroll = window.scrollY
    this.pacing = pace(stage.track, stage.home, vh * .47, Math.max(1, H - window.innerHeight), stage.mobile ? 3.4 : 4.6)
    // First time at the top of the page, the ball is dropped in and plays the name. Otherwise it is already on its way.
    if (!old) {
      this.opening = this.scroll > vh * .25 || this.still ? 2 : 1
      this.u = this.opening === 1 ? 0 : this.pacing.at(this.scroll)
    } else if (this.opening !== 1) this.u = this.pacing.at(this.scroll)
    for (const trigger of stage.track.triggers) if (trigger.u < this.u) trigger.fire(true, 0)
    if (this.opening !== 1) stage.stepSprings(4)
    this.place(0)
    this.dirty = 6
    if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.loop) }
    this.events.onReady?.()
    return true
  }

  /** Each stretch of wall says what colour it is, and what colour its shade is. */
  private bands() {
    const els = [...this.root.querySelectorAll<HTMLElement>('[data-wall]')]
    const parse = (c: string) => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255) }
    const y = this.uniforms.uBandY.value as number[], wall = this.uniforms.uBandWall.value as THREE.Vector3[], shade = this.uniforms.uBandShade.value as THREE.Vector3[]
    if (els.length > BANDS) throw new Error(`Only ${BANDS} colours of wall fit in the shader, and the page has ${els.length}`)
    for (let i = 0; i < BANDS; i++) {
      const el = els[i]
      y[i] = el ? this.stage.box(el).top : -1e9
      if (!el) continue
      wall[i].copy(parse(el.dataset.wall!))
      shade[i].copy(parse(el.dataset.shade!))
    }
  }

  private resize() {
    const { W, Hc, vh } = this.view
    const dpr = Math.min(window.devicePixelRatio || 1, W < 760 ? 2 : 1.5) * this.scale
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(W, Hc, false)
    this.canvas.style.width = `${W}px`
    this.canvas.style.height = `${Hc}px`
    const distance = vh * 2.3
    this.camera.fov = Math.atan(Hc / 2 / distance) * 360 / Math.PI
    this.camera.aspect = W / Hc
    this.camera.near = distance * .4
    this.camera.far = distance * 1.4
    this.camera.position.z = distance
    this.camera.updateProjectionMatrix()
    // The shadow map: about a texel to a pixel, with room for shadows thrown in from outside.
    const texel = this.scale < 1 || W < 760 ? 1.4 : 1, w = W + 420, h = Hc + 460
    this.uniforms.uTexel.value = texel
    this.uniforms.uTaps.value = this.scale < .9 ? 10 : 16
    ;(this.uniforms.uShadowSize.value as THREE.Vector2).set(w, h)
    this.shadowMap.setSize(Math.round(w / texel), Math.round(h / texel))
    const cw = W + 120, ch = Hc + 120
    ;(this.uniforms.uContactSize.value as THREE.Vector2).set(cw, ch)
    for (const map of this.contactMaps) map.setSize(Math.round(cw / 5), Math.round(ch / 5))
  }

  /** Puts the ball where it should be, and rolls it by however far it went. */
  private place(dt: number) {
    const { x, y, z } = this.ball.position
    this.stage.track.at(this.u, this.sample)
    this.ball.position.set(this.sample.x, this.sample.y, this.sample.z)
    const dx = this.sample.x - x, dy = this.sample.y - y, d = Math.hypot(dx, dy)
    if (dt > 0 && d > .01 && d < 400) {
      const turn = Math.min(1.1, d / this.stage.R) * (Math.abs(dx) > .02 ? -Math.sign(dx) : -1)
      this.spin.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), turn))
      this.spin.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(this.sample.z - z) / this.stage.R + d * .0016))
      this.spin.normalize()
    }
    this.ballMesh.quaternion.copy(this.spin)
  }

  ring(x: number, y: number, strength: number) {
    if (this.still) return
    const ring = this.rings.reduce((oldest, r) => r.age > oldest.age ? r : oldest)
    Object.assign(ring, { x, y, age: 0, strength })
  }

  /** The sun leans toward the pointer: x and y from -1 to 1. */
  lean(x: number, y: number) {
    if (this.still) return
    this.sway.x.target = x
    this.sway.y.target = y
    this.invalidate()
  }

  listen(on: boolean) {
    this.sound ??= new Sound()
    this.sound.enable(on)
  }

  /** Play the opening again, from the drop. */
  replay() {
    if (!this.stage || this.still) return
    this.opening = 1
    this.u = 0
    this.stick = true
    this.invalidate()
  }

  private loop = (now: number) => {
    if (!this.alive) return
    this.frame = requestAnimationFrame(this.loop)
    const raw = (now - this.last) / 1000, dt = clamp(raw, .001, .05)
    this.last = now
    const { stage } = this, scroll = window.scrollY
    if (scroll !== this.scroll) { this.scroll = scroll; this.invalidate() }
    let moving = this.dirty > 0

    // The ball.
    const before = this.u
    let goal = this.pacing!.at(this.scroll)
    if (this.opening === 1) {
      if (this.scroll < 8) this.stick = false
      const run = stage.home * dt / 4.6
      const next = this.u + run * (this.scroll > 8 && !this.stick ? 4 : 1)
      if (next >= stage.home) this.opening = 2
      goal = Math.min(next, stage.home)
      this.u = goal
    } else if (this.still) this.u = goal
    else {
      // It has weight: it lags a flick of the wheel, and catches up.
      const gap = goal - this.u, far = stage.vh * 5
      if (Math.abs(gap) > far) this.u = goal - Math.sign(gap) * far
      this.u += (goal - this.u) * (1 - Math.exp(-dt * 8.5))
      if (Math.abs(goal - this.u) < .05) this.u = goal
    }
    if (this.u !== before) {
      moving = true
      const speed = Math.abs(this.u - before) / dt, low = Math.min(before, this.u), high = Math.max(before, this.u)
      for (const trigger of stage.track.triggers) if (trigger.u > low && trigger.u <= high) trigger.fire(this.u > before, speed)
      this.sound?.roll(clamp(speed / 2600))
    } else this.sound?.roll(0)
    this.place(dt)

    if (moving || !this.still) this.time += dt
    if (stage.stepSprings(dt)) moving = true
    if (this.sway.x.step(dt)) moving = true
    if (this.sway.y.step(dt)) moving = true
    const top = -this.scroll + this.view.pad, bottom = top - this.view.Hc
    for (const live of stage.live) if (live.top > bottom && live.bottom < top && live.tick(dt, this.time)) moving = true
    this.rings.forEach((ring, i) => {
      if (ring.age > 1.6) { (this.uniforms.uRing.value as THREE.Vector4[])[i].w = 0; return }
      ring.age += dt
      moving = true
      const t = ring.age / 1.6
      ;(this.uniforms.uRing.value as THREE.Vector4[])[i].set(ring.x, ring.y, stage.R + (1 - (1 - t) ** 3) * 260 * ring.strength, (1 - t) ** 2 * Math.min(1, ring.strength))
    })

    if (!moving) return
    this.dirty = Math.max(0, this.dirty - 1)
    this.draw()

    // A device that cannot keep up gets fewer pixels rather than fewer frames.
    this.slow = this.slow * .95 + (raw > .024 && raw < .2 ? 1 : 0) * .05
    if (this.slow > .55 && this.scale > .6) { this.scale -= .14; this.slow = 0; this.resize(); this.invalidate(3) }
  }

  private draw() {
    const { W, Hc, pad } = this.view, { stage, uniforms: u } = this, y = -this.scroll - this.view.vh / 2
    const top = -this.scroll + pad, bottom = top - Hc
    this.canvas.style.transform = `translate3d(0, ${this.scroll - pad}px, 0)`
    this.camera.position.x = 0
    this.camera.position.y = y
    ;(u.uEye.value as THREE.Vector3).copy(this.camera.position)
    ;(u.uView.value as THREE.Vector2).set(0, y)
    ;(u.uHalf.value as THREE.Vector2).set(W / 2, this.view.vh / 2)
    const day = this.scroll / Math.max(1, this.view.H)
    const sun = new THREE.Vector3(-.60 + day * .22 + this.sway.x.value * .16, .70 + this.sway.y.value * -.12, .78).normalize()
    ;(u.uSun.value as THREE.Vector3).copy(sun)
    ;(u.uShear.value as THREE.Vector2).set(-sun.x / sun.z, -sun.y / sun.z)
    // Both maps move in whole texels, so nothing shimmers while the page scrolls.
    const texel = u.uTexel.value as number, size = u.uShadowSize.value as THREE.Vector2
    ;(u.uShadowMin.value as THREE.Vector2).set(Math.round(-size.x / 2 / texel) * texel, Math.round((bottom - 260) / texel) * texel)
    ;(u.uContactMin.value as THREE.Vector2).set(-W / 2 - 60, Math.round((bottom - 60) / 5) * 5)
    this.wall.scale.set(W + 200, Hc + 200, 1)
    this.wall.position.set(0, y, 0)
    for (const part of stage.parts) part.object.visible = !part.object.userData.hidden && part.bottom < top + 320 && part.top > bottom - 160

    const { renderer } = this
    renderer.info.reset()
    stage.scene.updateMatrixWorld()
    this.camera.layers.set(0)
    stage.scene.overrideMaterial = this.cast
    renderer.setRenderTarget(this.shadowMap)
    renderer.setClearColor(0, 0)
    renderer.clear()
    renderer.render(stage.scene, this.camera)
    stage.scene.overrideMaterial = this.touch
    renderer.setRenderTarget(this.contactMaps[0])
    renderer.clear()
    renderer.render(stage.scene, this.camera)
    stage.scene.overrideMaterial = null
    const step = this.blur.uniforms.uStep.value as THREE.Vector2
    for (let pass = 0; pass < 4; pass++) {
      const from = this.contactMaps[pass % 2], to = this.contactMaps[1 - pass % 2], wide = pass < 2 ? 1 : 1.9
      this.blur.uniforms.uSource.value = from.texture
      step.set(pass % 2 ? 0 : wide / from.width, pass % 2 ? wide / from.height : 0)
      renderer.setRenderTarget(to)
      renderer.render(this.quad, this.flat)
    }
    renderer.setRenderTarget(null)
    this.camera.layers.enableAll()
    renderer.clear()
    renderer.render(stage.scene, this.camera)
  }

  private clear(stage: Stage) {
    for (const off of stage.offs) off()
    stage.scene.traverse(object => { if (object instanceof THREE.Mesh && object !== this.wall && object !== this.ballMesh && !object.userData.shared) object.geometry.dispose() })
  }

  get stats() {
    return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, scale: this.scale, u: this.u, home: this.stage?.home, stray: this.pacing?.stray(), slow: this.slow }
  }

  dispose() {
    this.alive = false
    cancelAnimationFrame(this.frame)
    if (this.stage) this.clear(this.stage)
    this.shadowMap.dispose()
    for (const map of this.contactMaps) map.dispose()
    this.renderer.dispose()
    this.sound?.dispose()
  }
}
