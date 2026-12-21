'use client'

import { useEffect, useRef } from 'react'
import { lives } from './paint/life'
import { scenes, type GROUND } from './paint/scenes'
import { world } from './scroll'
import { useMotionPreference } from './useMotionPreference'
import styles from './Plate.module.css'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** How far a sheet at depth 1 leans with the pointer, in pixels. The furthest sheets are at about .15. */
const LEAN = 90
/** How much wider than the window a sheet at depth 1 is, so leaning never shows its edge. */
const WIDEN = .2

/**
 * Everything that moves in a painting: its sheets slide against each other as it scrolls past and as the pointer
 * moves, and one canvas over them holds the small living things. It only runs while its painting is on screen.
 * With motion reduced the sheets stay where they were painted and the living things are drawn once, holding still.
 */
export default function Life({ scene }: { scene: keyof typeof GROUND }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduced = useMotionPreference()

  useEffect(() => {
    const el = canvas.current, terrain = el?.parentElement
    const ctx = el?.getContext('2d')
    if (!el || !terrain || !ctx) return
    const sheets = [...terrain.querySelectorAll<HTMLElement>('[data-depth]')]
      .map(sheet => ({ sheet, depth: Number(sheet.dataset.depth), bob: Number(sheet.dataset.bob ?? 0) }))
      .filter(({ depth }) => depth > 0)
    const depths = scenes[scene].layers.map(layer => layer.depth)
    let W = 0, H = 0, lift = 0
    let raf = 0, last = 0, drawn = 0
    let draw: ReturnType<typeof lives[typeof scene]> | null = null
    const lean = [0, 0]

    function frame(now: number, still: boolean) {
      const box = terrain!.getBoundingClientRect()
      const vh = window.innerHeight
      const dt = Math.min(.05, (now - last) / 1000 || 0)
      last = now
      // 0 when the painting sits at the foot of the window, exactly as composed; it only slides on either side of that.
      const past = still ? 0 : clamp((vh - box.bottom) / vh, -.5, 1)
      if (!still) {
        lean[0] += (world.pointer[0] - lean[0]) * Math.min(1, dt * 3)
        lean[1] += (world.pointer[1] - lean[1]) * Math.min(1, dt * 3)
      }
      const shift = (depth: number, bob = 0, index = 0): [number, number] => [
        -lean[0] * depth * LEAN,
        past * depth * vh - lean[1] * depth * 24 + (still ? 0 : Math.sin(now / 2600 + index * 2.1) * bob),
      ]
      sheets.forEach(({ sheet, depth, bob }, index) => {
        const [x, y] = shift(depth, bob, index)
        sheet.style.transform = still ? '' : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${(1 + depth * WIDEN).toFixed(4)})`
      })
      // The living things are small and slow: thirty frames a second is plenty for them.
      if (!draw || (!still && now - drawn < 30)) return
      const step = still ? 0 : Math.min(.06, (now - drawn) / 1000)
      drawn = now
      const ratio = el!.width / W
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx!.clearRect(0, 0, W, H + lift)
      ctx!.translate(0, lift)
      const lamp = world.lamp && !still ? [world.lamp[0] - box.left, world.lamp[1] - box.top] as [number, number] : null
      draw(ctx!, { t: still ? 8 : now / 1000, dt: step, lamp, flash: world.flash, on: (index, paint) => {
        const [x, y] = shift(depths[index]), scale = 1 + (still ? 0 : depths[index] * WIDEN)
        ctx!.save()
        ctx!.translate(x + W / 2, y + H)
        ctx!.scale(scale, scale)
        ctx!.translate(-W / 2, -H)
        paint()
        ctx!.restore()
      } })
    }

    function resize() {
      const w = el!.clientWidth, h = el!.clientHeight
      if (!w || !h) return
      W = w
      H = terrain!.clientHeight
      lift = h - H
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      el!.width = Math.round(w * ratio)
      el!.height = Math.round(h * ratio)
      draw = lives[scene](W, H, lift)
      if (reduced) frame(0, true)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    const loop = (now: number) => { raf = requestAnimationFrame(loop); if (!document.hidden) frame(now, false) }
    const visible = new IntersectionObserver(entries => {
      cancelAnimationFrame(raf)
      if (!reduced && entries[entries.length - 1].isIntersecting) raf = requestAnimationFrame(loop)
    }, { rootMargin: '10% 0px' })
    visible.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      visible.disconnect()
    }
  }, [scene, reduced])

  return <canvas ref={canvas} className={styles.life} aria-hidden="true" />
}
