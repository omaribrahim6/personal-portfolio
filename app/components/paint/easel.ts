import type { Order, Sheet } from './paint.worker'

// Where paintings are ordered from. One worker paints them all, one at a time, whichever is nearest the window
// first. While the page is being scrolled only what is about to come into view is painted, and the rest waits for a
// pause. In a browser that cannot draw in a worker, the same code paints on the page instead.

type Job = Omit<Order, 'id'>
type Waiting = { job: Job; away: () => number; hang: (sheet: CanvasImageSource) => void }
let worker: Worker | null | undefined
let count = 0, busy = 0
const waiting = new Map<number, Waiting>()
/** How long after the last scroll the page counts as still, in milliseconds. */
const PAUSE = 160
let scrolled = -Infinity, later = 0

async function here({ job, hang }: Waiting) {
  const { paint } = await import('./paint.worker')
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(job.W * job.ratio)
  canvas.height = Math.round(job.H * job.ratio)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  paint(ctx, { ...job, id: 0 })
  hang(canvas)
}

function hire(): Worker | null {
  if (worker !== undefined) return worker
  worker = null
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null
  try {
    // Some browsers have the canvas but cannot draw in two dimensions on it.
    if (!new OffscreenCanvas(1, 1).getContext('2d')) return null
    const hired = new Worker(new URL('./paint.worker.ts', import.meta.url), { type: 'module' })
    hired.onmessage = (event: MessageEvent<Sheet>) => {
      const { id, bitmap } = event.data
      const order = waiting.get(id)
      waiting.delete(id)
      busy = 0
      if (order && bitmap) order.hang(bitmap)
      else if (order) void here(order)
      bitmap?.close()
      next()
    }
    hired.onerror = () => {
      worker = null
      const left = [...waiting.values()]
      waiting.clear()
      for (const order of left) void here(order)
    }
    worker = hired
    window.addEventListener('scroll', () => { scrolled = performance.now() }, { passive: true })
  } catch { /* painted on the page */ }
  return worker
}

function next() {
  window.clearTimeout(later)
  if (busy || !worker || !waiting.size) return
  let nearest = Infinity, first = 0
  for (const [id, { away }] of waiting) {
    const distance = away()
    if (distance < nearest) { nearest = distance; first = id }
  }
  if (!first) return
  if (nearest > window.innerHeight * 1.5 && performance.now() - scrolled < PAUSE) {
    later = window.setTimeout(next, PAUSE)
    return
  }
  busy = first
  worker.postMessage({ ...waiting.get(busy)!.job, id: busy } satisfies Order)
}

/**
 * Have a sheet painted. `away` says how far it is from the window right now, and `hang` is called with it when it is
 * done, unless the order is withdrawn first.
 */
export function order(job: Job, away: () => number, hang: (sheet: CanvasImageSource) => void) {
  const id = ++count
  let wanted = true
  const deliver = (sheet: CanvasImageSource) => { if (wanted) hang(sheet) }
  if (hire()) {
    waiting.set(id, { job, away, hang: deliver })
    // A moment later, so that everything asked for at once is weighed together.
    window.setTimeout(next)
  } else void here({ job, away, hang: deliver })
  return () => {
    wanted = false
    if (busy !== id) waiting.delete(id)
  }
}
