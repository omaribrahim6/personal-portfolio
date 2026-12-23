import { COMPOSE, MAX_DRY, PASSAGES, WATER, type Passage } from './compose'
import { STUDIO, TILE } from './glsl'
import { Program, release, target, type GL, type Target } from './gl'
import type { Local, Timeline } from './timeline'

/** What a scene is handed when it is asked to do something. */
export type Stage = { gl: GL; w: number; h: number; dpr: number; el: HTMLElement; images: Record<string, WebGLTexture>; paper: WebGLTexture; noise: WebGLTexture; phone: boolean }

export type Scene = {
  id: string
  /** The body of the shader, after everything in `glsl.ts`. */
  frag: string
  /** How this painting takes over from the one before it. */
  passage?: Passage
  /** Masks and prints, by the name of the uniform that reads them. */
  images?: Record<string, string>
  /** Called when the window or the writing changes size. */
  prepare?(stage: Stage): void
  /** Called every frame before the shader runs. Texture units from 2 up are free. */
  dress?(program: Program, stage: Stage, local: Local, timeline: Timeline): void
  /** Anything stamped on top of the wash, with blending. */
  stamp?(stage: Stage, local: Local, timeline: Timeline, frame: (program: Program) => void): void
  /** Programs to have ready before the scene is shown, besides its own. */
  extra?(gl: GL, noise: WebGLTexture): Program[]
}

type Hung = { scene: Scene; program?: Program; extra?: Program[]; images?: Record<string, WebGLTexture>; loading?: boolean; prepared: number; soaked: number }

/** How many pixels to paint at most. A phone gets about two for each of its own, a large screen fewer than one. */
const BUDGET = 2.05e6

export class Painter {
  private gl: GL
  private parallel: { COMPLETION_STATUS_KHR: number } | null
  private compose: Program
  private water: Program
  private paper!: Target
  private noise!: Target
  private a: Target | null = null
  private b: Target | null = null
  private pools: [Target, Target] | null = null
  private hung = new Map<string, Hung>()
  private dry = new Map<Element, { el: HTMLElement; k: number; soft: number; deep: number }[]>()
  private bar: Element | null = null
  private layout = -1
  private quality = 1
  private slow = 0
  private dpr = 1
  private rest = 0
  private pointer = { x: 0, y: 0, px: 0, py: 0, fresh: false, drop: 0 }
  private rects = new Float32Array(MAX_DRY * 4)
  private keeps = new Float32Array(MAX_DRY * 4)
  private lost = false
  /** While two paintings are on the sheet they take turns, one a frame. The sheet itself is put together every frame. */
  private turn = 0
  private shown = ['', '']
  private wetness = [0, 0]
  /** Called once, when there is something on the sheet. */
  onFirst?: () => void

  constructor(private canvas: HTMLCanvasElement, scenes: Scene[]) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('No WebGL 2')
    this.gl = gl
    this.parallel = gl.getExtension('KHR_parallel_shader_compile')
    scenes.forEach(scene => this.hung.set(scene.id, { scene, prepared: -1, soaked: 0 }))
    this.compose = new Program(gl, COMPOSE)
    this.water = new Program(gl, WATER)
    this.tiles()
    canvas.addEventListener('webglcontextlost', this.lose)
    window.addEventListener('pointermove', this.move, { passive: true })
    window.addEventListener('pointerdown', this.press, { passive: true })
  }

  destroy() {
    this.lost = true
    this.canvas.removeEventListener('webglcontextlost', this.lose)
    window.removeEventListener('pointermove', this.move)
    window.removeEventListener('pointerdown', this.press)
  }

  private lose = (event: Event) => { event.preventDefault(); this.lost = true; document.documentElement.classList.remove('painted') }

  private move = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    this.pointer.x = event.clientX; this.pointer.y = event.clientY
    if (!this.pointer.fresh) { this.pointer.px = event.clientX; this.pointer.py = event.clientY }
    this.pointer.fresh = true
  }

  private press = (event: PointerEvent) => {
    this.pointer.x = this.pointer.px = event.clientX; this.pointer.y = this.pointer.py = event.clientY
    this.pointer.fresh = true
    this.pointer.drop = 1
  }

  private tiles() {
    const { gl } = this
    const program = new Program(gl, TILE)
    const make = (size: number, kind: number) => {
      const tile = target(gl, size, size, { half: false, wrap: 'repeat', mips: true })
      gl.viewport(0, 0, size, size)
      program.use().f('uRes', size, size).i('uKind', kind)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindTexture(gl.TEXTURE_2D, tile.tex)
      gl.generateMipmap(gl.TEXTURE_2D)
      return tile
    }
    this.paper = make(1024, 0)
    this.noise = make(1024, 1)
  }

  private size(t: Timeline) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(.75, Math.sqrt(BUDGET / (t.w * t.h)))) * this.quality
    const w = Math.max(2, Math.round(t.w * dpr)), h = Math.max(2, Math.round(t.h * dpr))
    if (this.a && this.a.w === w && this.a.h === h) return
    const { gl } = this
    this.canvas.width = w; this.canvas.height = h
    this.dpr = dpr
    this.shown = ['', '']
    release(gl, this.a); release(gl, this.b)
    this.a = target(gl, w, h, { mips: true })
    this.b = target(gl, w, h, { mips: true })
    if (!this.pools || Math.abs(this.pools[0].w / this.pools[0].h - w / h) > .01) {
      this.pools?.forEach(pool => release(gl, pool))
      const ph = 200, pw = Math.round(ph * w / h)
      this.pools = [target(gl, pw, ph), target(gl, pw, ph)]
    }
    this.hung.forEach(item => { item.prepared = -1 })
  }

  /** Whether this scene can be drawn. Asking starts the work, so ask early. */
  private ready(id: string) {
    const item = this.hung.get(id)
    if (!item) return null
    const { gl } = this
    if (!item.program) {
      item.program = new Program(gl, STUDIO + item.scene.frag)
      item.extra = item.scene.extra?.(gl, this.noise.tex) ?? []
    }
    if (!item.images && !item.loading) {
      item.loading = true
      const names = Object.entries(item.scene.images ?? {})
      Promise.all(names.map(async ([name, src]) => {
        const blob = await (await fetch(src)).blob()
        return [name, await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' })] as const
      })).then(all => {
        if (this.lost) return
        item.images = Object.fromEntries(all.map(([name, bitmap]) => {
          // An ImageBitmap ignores the flip flag when it is uploaded, so it was flipped as it was decoded.
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
          const tex = gl.createTexture()!
          gl.bindTexture(gl.TEXTURE_2D, tex)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
          gl.generateMipmap(gl.TEXTURE_2D)
          bitmap.close()
          return [name, tex]
        }))
      }).catch(() => { item.images = {} })
    }
    return item.images && item.program.ready(this.parallel) && item.extra!.every(extra => extra.ready(this.parallel)) ? item : null
  }

  private draw(into: Target, local: Local, t: Timeline) {
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fbo)
    gl.viewport(0, 0, into.w, into.h)
    const item = this.ready(local.id)
    if (!item) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return 0 }
    const stage: Stage = { gl, w: t.w, h: t.h, dpr: this.dpr, el: local.el, images: item.images!, paper: this.paper.tex, noise: this.noise.tex, phone: t.w < 760 }
    if (item.prepared !== t.layout) { item.prepared = t.layout; item.scene.prepare?.(stage) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fbo)
    gl.viewport(0, 0, into.w, into.h)
    const frame = (program: Program) => {
      program.use().f('uRes', into.w, into.h).f('uDpr', this.dpr).f('uTime', t.reduced ? 20 : t.time)
        .f('uP', local.p).f('uIn', local.enter).f('uOut', local.leave).f('uCalm', t.reduced ? 1 : 0)
        .tex('uPaper', 0, this.paper.tex).tex('uWash', 1, this.noise.tex)
    }
    frame(item.program!)
    item.scene.dress?.(item.program!, stage, local, t)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    item.scene.stamp?.(stage, local, t, frame)
    item.soaked = Math.min(1, item.soaked + t.dt * 1.6)
    return item.soaked
  }

  /** Where the writing is, so the paint can go round it. */
  private writing(locals: Local[], t: Timeline) {
    if (this.layout !== t.layout) {
      this.layout = t.layout
      this.dry.clear()
      const list = (el: Element) => this.dry.set(el, [...el.querySelectorAll<HTMLElement>('[data-dry]')].map(el => {
        const [k = '.94', soft = '64', deep = '0'] = (el.dataset.dry || '').split(' ').filter(Boolean)
        return { el, k: Number(k), soft: Number(soft), deep: Number(deep) }
      }))
      t.locals.forEach(({ el }) => list(el))
      this.bar = document.querySelector('[data-bar]')
      if (this.bar) list(this.bar)
    }
    let n = 0
    for (const el of [this.bar, ...locals.map(local => local.el)]) for (const item of (el && this.dry.get(el)) ?? []) {
      if (n >= MAX_DRY) break
      const box = item.el.getBoundingClientRect(), pad = item.soft * .35
      if (!box.width || box.bottom < -item.soft || box.top > t.h + item.soft || box.right < -item.soft || box.left > t.w + item.soft) continue
      const shown = Number(item.el.style.getPropertyValue('--shown') || 1)
      if (shown <= .01) continue
      this.rects.set([(box.left + box.width / 2 - t.w / 2) / t.h, 1 - (box.top + box.height / 2) / t.h, (box.width / 2 + pad) / t.h, (box.height / 2 + pad) / t.h], n * 4)
      this.keeps.set([item.k * shown, item.soft / t.h, Math.min(box.height * .4, 60) / t.h, item.deep * shown], n * 4)
      n++
    }
    return n
  }

  private wash(t: Timeline) {
    const { gl, pointer } = this
    const [from, to] = this.pools!
    const x = (v: number) => (v - t.w / 2) / t.h, y = (v: number) => 1 - v / t.h
    const dx = (pointer.x - pointer.px) / t.h, dy = -(pointer.y - pointer.py) / t.h
    const travel = Math.hypot(dx, dy)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo)
    gl.viewport(0, 0, to.w, to.h)
    this.water.use().tex('uPrev', 0, from.tex).f('uRes', to.w, to.h).f('uAsp', t.w / t.h)
      .f('uFrom', x(pointer.px), y(pointer.py)).f('uTo', x(pointer.x), y(pointer.y)).f('uPush', dx * .32, dy * .32)
      .f('uSize', pointer.drop > .5 ? .075 : .030).f('uDrop', pointer.fresh ? Math.max(pointer.drop * 3.2, Math.min(1, travel * 40)) : 0).f('uDry', Math.exp(-t.dt * .95))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.pools = [to, from]
    if (pointer.fresh) this.rest = 0
    pointer.px = pointer.x; pointer.py = pointer.y; pointer.fresh = false; pointer.drop = 0
  }

  paint = (t: Timeline) => {
    if (this.lost || !t.locals.length || document.hidden) return
    const { gl } = this

    // When nothing is being scrolled or touched the paint only drifts, and every other frame is plenty.
    this.rest = t.wet < .004 && Math.abs(t.raw - t.scroll) < .5 && !this.pointer.fresh ? this.rest + 1 : 0
    if (this.rest > 90 && this.rest % 2) return
    if (t.reduced && this.rest > 90 && this.rest % 30) return

    this.size(t)
    let index = 0
    t.locals.forEach((local, i) => { if (local.enter > 0) index = local.enter < 1 && i > 0 ? i - 1 : i })
    const now = t.locals[index], next = now.leave > 0 ? t.locals[index + 1] : undefined

    if (!t.reduced) this.wash(t)
    this.turn = next && this.shown[0] === now.id && this.shown[1] === next.id ? this.turn + 1 : 0
    const both = !this.turn
    const drawn = this.wetness[0] = both || !next || this.turn % 2 ? this.draw(this.a!, now, t) : this.wetness[0]
    const coming = this.wetness[1] = !next ? 0 : both || this.turn % 2 === 0 ? this.draw(this.b!, next, t) : this.wetness[1]
    this.shown = [now.id, next?.id ?? '']

    for (const layer of next ? [this.a!, this.b!] : [this.a!]) {
      gl.bindTexture(gl.TEXTURE_2D, layer.tex)
      gl.generateMipmap(gl.TEXTURE_2D)
    }

    const words = this.writing(next ? [now, next] : [now], t)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    const pool = this.pools![0]
    this.compose.use().tex('uPaper', 0, this.paper.tex).tex('uWash', 1, this.noise.tex)
      .tex('uA', 2, this.a!.tex).tex('uB', 3, this.b!.tex).tex('uWater', 4, pool.tex)
      .f('uRes', this.canvas.width, this.canvas.height).f('uDpr', this.dpr).f('uTime', t.time).f('uWaterPx', 1 / pool.w, 1 / pool.h)
      .f('uMix', now.leave).f('uSoaked', drawn, coming).f('uWet', t.wet).f('uFlow', t.reduced ? 0 : Math.max(-1, Math.min(1, t.velocity / 4)))
      .f('uSeed', (index * .37) % 1).i('uKind', next ? PASSAGES[this.hung.get(next.id)?.scene.passage ?? 'bloom'] : 0)
      .i('uDryN', words).list('uDry', this.rects, 4).list('uDryK', this.keeps, 4)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    if (drawn && this.onFirst) { this.onFirst(); this.onFirst = undefined }
    // Get the neighbours ready while there is time, one at a time and only once this one is up.
    if (drawn) for (const step of [1, -1, 2, -2, 3, -3, 4, 5, 6, 7, 8, 9, 10]) {
      const near = t.locals[index + step]
      if (near && !this.ready(near.id)) break
    }
    this.pace(t)
  }

  /** Paint fewer pixels on a machine that cannot keep up. */
  private pace(t: Timeline) {
    if (this.rest > 60 || t.time < 4) return
    // A card that is behind keeps its rhythm and then stalls, so one long frame says more than several slow ones.
    this.slow = Math.max(0, this.slow + (t.dt > .09 ? 14 : t.dt > .026 ? 1 : -.25))
    if (this.slow > 34 && this.quality > .55) { this.quality *= .84; this.slow = 0 }
  }
}
