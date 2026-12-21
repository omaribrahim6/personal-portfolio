'use client'

import { useEffect, useRef } from 'react'
import { scenes, type GROUND } from './paint/scenes'
import { WEATHER, walker } from './paint/walker'
import { world } from './scroll'
import { useMotionPreference } from './useMotionPreference'
import styles from './Plate.module.css'

const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** The canvas he is drawn on, in his own heights: how far it reaches to each side, above his feet, and below them. */
const ASIDE = 2.1, ABOVE = 1.35, BELOW = .8

/**
 * The one person in every painting. Small on purpose. Scrolling only says where along the ground he should be; how he
 * gets there is up to him. With motion reduced he stands still where the painting wants him.
 */
export default function Wanderer({ scene }: { scene: keyof typeof GROUND }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduced = useMotionPreference()

  useEffect(() => {
    const el = canvas.current, terrain = el?.closest<HTMLElement>('[data-terrain]')
    const ctx = el?.getContext('2d')
    const { ground, walk } = scenes[scene]
    if (!el || !terrain || !ctx || !ground || !walk) return
    const weather = WEATHER[scene]
    // One more canvas, for his outline alone: the shadow and the light along his edge are both cut from it.
    const shape = document.createElement('canvas'), cut = shape.getContext('2d')
    if (!cut) return
    let W = 0, H = 0, h = 0, ratio = 1, raf = 0, last = 0
    let him: ReturnType<typeof walker> | null = null

    // His world is measured in his own height; up is up.
    const height = (x: number) => -ground(x * h / W, W, H) * H / h
    const wanted = () => {
      const box = terrain.getBoundingClientRect(), vh = window.innerHeight
      const along = reduced ? .5 : clamp((vh - box.top) / (vh + box.height))
      return (walk[0] + (walk[1] - walk[0]) * along) * W / h
    }
    const under = (at: number) => { const base = height(at); return (x: number) => height(x) - base }

    function measure() {
      W = terrain!.clientWidth
      H = terrain!.clientHeight
      h = el!.clientHeight / (ABOVE + BELOW)
      if (!W || !H || !h) return
      ratio = Math.min(3, (window.devicePixelRatio || 1) * 1.25)
      for (const sheet of [el!, shape]) {
        sheet.width = Math.round(ASIDE * 2 * h * ratio)
        sheet.height = Math.round((ABOVE + BELOW) * h * ratio)
      }
      const at = wanted()
      him = walker(at, weather)
      him.place(reduced ? at : at - 1.8, under(at))
      // Let the scarf fall before anyone sees it.
      for (let i = 0; i < 40; i++) him.update(1 / 60, him.x, under(him.x))
      render()
    }

    function render() {
      if (!him) return
      const ox = ASIDE * h, oy = ABOVE * h
      cut!.setTransform(ratio, 0, 0, ratio, 0, 0)
      cut!.globalCompositeOperation = 'source-over'
      cut!.clearRect(0, 0, ASIDE * 2 * h, (ABOVE + BELOW) * h)
      cut!.translate(ox, oy)
      him.draw(cut!, h, '#06061c')

      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx!.clearRect(0, 0, ASIDE * 2 * h, (ABOVE + BELOW) * h)
      // His shadow is his own shape, laid down along the ground: what was up now points away from the light.
      const angle = weather.cast * Math.PI / 180, slope = (height(him.x + .3) - height(him.x - .3)) / .6
      const along = Math.cos(angle) * weather.reach, down = Math.sin(angle) * weather.reach * 1.15 - slope * along
      ctx!.save()
      ctx!.translate(ox, oy)
      ctx!.transform(.9, -slope * .9, -along, -down, 0, 0)
      ctx!.globalAlpha = .42
      ctx!.drawImage(shape, 0, 0, shape.width, oy * ratio, -ox, -oy, ASIDE * 2 * h, oy)
      ctx!.restore()
      // It thins out with distance.
      const thin = ctx!.createRadialGradient(ox, oy, h * .2, ox, oy, h * 1.75)
      thin.addColorStop(0, 'rgba(0,0,0,1)')
      thin.addColorStop(1, 'rgba(0,0,0,0)')
      ctx!.globalCompositeOperation = 'destination-in'
      ctx!.fillStyle = thin
      ctx!.fillRect(0, 0, ASIDE * 2 * h, (ABOVE + BELOW) * h)
      ctx!.globalCompositeOperation = 'source-over'

      ctx!.save()
      ctx!.translate(ox, oy)
      him.draw(ctx!, h)
      ctx!.restore()

      // Light along his edge: his outline, less the same outline moved a little away from the light.
      const edge = Math.max(.9, h * .022)
      cut!.setTransform(ratio, 0, 0, ratio, 0, 0)
      cut!.globalCompositeOperation = 'source-in'
      cut!.fillStyle = weather.rim
      cut!.fillRect(0, 0, ASIDE * 2 * h, (ABOVE + BELOW) * h)
      cut!.globalCompositeOperation = 'destination-out'
      cut!.translate(ox - weather.side * edge, oy + edge * .55)
      him.draw(cut!, h, '#000')
      ctx!.globalAlpha = Math.min(1, .78 + world.flash)
      ctx!.drawImage(shape, 0, 0, ASIDE * 2 * h, (ABOVE + BELOW) * h)
      ctx!.globalAlpha = 1

      el!.style.transform = `translate3d(${(him.x * h - ox).toFixed(2)}px, ${(-height(him.x) * h - oy).toFixed(2)}px, 0)`
      el!.dataset.placed = 'true'
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(.05, (now - last) / 1000 || 0)
      last = now
      // On the shore the 3D Omar stands in for him.
      if (!him || document.hidden || terrain!.dataset.mini) return
      const target = wanted()
      // Jumped here from another chapter: he is already nearly there.
      if (Math.abs(target - him.x) > 7) him.place(target - Math.sign(target - him.x) * 1.6, under(target))
      let look = 0, greet = false
      if (world.lamp) {
        const box = el!.getBoundingClientRect()
        const dx = world.lamp[0] - box.left - box.width / 2, dy = box.top + (ABOVE - .9) * h - world.lamp[1]
        const d = Math.hypot(dx, dy)
        look = Math.max(-.4, Math.min(1, dy / (d + h))) * .9
        greet = d < h * 1.5
      }
      him.update(dt, target, under(him.x), look, greet)
      render()
    }

    const observer = new ResizeObserver(measure)
    observer.observe(terrain)
    measure()
    const visible = new IntersectionObserver(entries => {
      cancelAnimationFrame(raf)
      if (!reduced && entries[entries.length - 1].isIntersecting) raf = requestAnimationFrame(frame)
    }, { rootMargin: '10% 0px' })
    visible.observe(terrain)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      visible.disconnect()
    }
  }, [scene, reduced])

  return <canvas ref={canvas} className={styles.wanderer} data-wanderer aria-hidden="true" />
}
