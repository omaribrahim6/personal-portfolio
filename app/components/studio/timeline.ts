// Where the page is, once per frame: which chapter is being painted, how far through it we are, and how fast we got here.
// The painting and the writing both read from here, so they can never disagree.

export type Local = {
  id: string
  el: HTMLElement
  top: number
  height: number
  /** Through the part of the chapter that stands still, 0 to 1. */
  p: number
  /** Up the window on arrival, 0 to 1. */
  enter: number
  /** The same for the chapter after it. */
  leave: number
}
type Listener = (timeline: Timeline) => void

const clamp = (v: number) => Math.min(1, Math.max(0, v))

export class Timeline {
  locals: Local[] = []
  /** Eased, for paint. */
  scroll = 0
  /** Exact, for anything that has to line up with the page. */
  raw = 0
  /** Window heights per second. */
  velocity = 0
  /** How wet the sheet is from moving, 0 to 1. It wets quickly and dries slowly. */
  wet = 0
  time = 0
  dt = 0
  w = 1
  h = 1
  reduced = false
  /** Goes up whenever the layout may have changed. */
  layout = 0

  private listeners = new Set<Listener>()
  private frame = 0
  private last = 0
  private observer?: ResizeObserver
  private sheet?: HTMLElement

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  at(id: string) { return this.locals.find(local => local.id === id) }

  start(sheet: HTMLElement, reduced: boolean) {
    this.sheet = sheet
    this.reduced = reduced
    this.observer = new ResizeObserver(this.measure)
    this.observer.observe(document.body)
    this.observer.observe(sheet)
    this.measure()
    this.raw = this.scroll = window.scrollY
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.observer?.disconnect()
  }

  private measure = () => {
    if (!this.sheet) return
    this.w = this.sheet.clientWidth
    this.h = this.sheet.clientHeight
    const offset = window.scrollY
    this.locals = [...document.querySelectorAll<HTMLElement>('[data-scene]')].map(el => {
      const box = el.getBoundingClientRect()
      return { id: el.dataset.scene!, el, top: box.top + offset, height: box.height, p: 0, enter: 0, leave: 0 }
    })
    this.layout++
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const dt = this.dt = Math.min(.1, Math.max(.001, (now - this.last) / 1000))
    this.last = now
    this.time += dt
    this.raw = window.scrollY
    const before = this.scroll
    this.scroll = this.reduced || Math.abs(this.raw - before) < .2 ? this.raw : before + (this.raw - before) * (1 - Math.exp(-dt * 11))

    const speed = (this.scroll - before) / this.h / dt
    this.velocity += (speed - this.velocity) * (1 - Math.exp(-dt * 9))
    const push = this.reduced ? 0 : clamp((Math.abs(this.velocity) - .25) / 3.2)
    this.wet += (push - this.wet) * (1 - Math.exp(-dt * (push > this.wet ? 7 : 2.2)))

    this.locals.forEach((local, index) => {
      const next = this.locals[index + 1]
      local.p = clamp((this.scroll - local.top) / Math.max(1, local.height - this.h))
      local.enter = index === 0 ? 1 : clamp((this.scroll + this.h - local.top) / this.h)
      local.leave = next ? clamp((this.scroll + this.h - next.top) / this.h) : 0
    })
    this.listeners.forEach(listener => listener(this))
  }
}

export const timeline = new Timeline()
export const span = (a: number, b: number, x: number) => clamp((x - a) / (b - a))
export const ease = (t: number) => t * t * (3 - 2 * t)
