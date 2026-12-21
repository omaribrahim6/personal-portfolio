import type { Ctx } from './core'
import { dissolve, scenes, type SceneName } from './scenes'

// The paintings are made here, off the main thread: some of them take a few hundred milliseconds, and nobody
// should feel that while scrolling. The finished sheet is handed back without being copied.

export type Order = { id: number; W: number; H: number; ratio: number; scene?: SceneName; layer: number; variant: number; dissolveOf?: string; morning: boolean }
export type Sheet = { id: number; bitmap: ImageBitmap | null }

/** Paint one order onto a canvas of any kind. */
export function paint(ctx: Ctx, { W, H, ratio, scene, layer, variant, dissolveOf, morning }: Order) {
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  if (dissolveOf) dissolve(dissolveOf, morning)(ctx, W, H, variant)
  else if (scene) scenes[scene].layers[layer].paint(ctx, W, H, variant)
}

if (typeof document === 'undefined') {
  addEventListener('message', (event: MessageEvent<Order>) => {
    const order = event.data
    const canvas = new OffscreenCanvas(Math.round(order.W * order.ratio), Math.round(order.H * order.ratio))
    const ctx = canvas.getContext('2d', { willReadFrequently: false }) as unknown as Ctx | null
    if (ctx) paint(ctx, order)
    const reply: Sheet = { id: order.id, bitmap: ctx && canvas.transferToImageBitmap() }
    ;(postMessage as unknown as (message: Sheet, transfer: Transferable[]) => void)(reply, reply.bitmap ? [reply.bitmap] : [])
  })
}
