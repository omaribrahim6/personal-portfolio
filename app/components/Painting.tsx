'use client'

import { useEffect, useRef } from 'react'
import { order } from './paint/easel'
import { scenes, type SceneName } from './paint/scenes'

/**
 * A canvas that paints one sheet of a scene, once, at the size it is laid out at. Everything down the page is asked
 * for early and made nearest first, so that it is ready before anyone gets there. Cards off to the side wait until
 * they are close. It repaints only if its box really changes.
 */
export default function Painting({ scene, layer = 0, variant = 0, dissolveOf, morning = false, className }: {
  scene?: SceneName
  /** Which sheet of the scene to paint. */
  layer?: number
  /** For scenes that come in several versions. */
  variant?: number
  dissolveOf?: string
  /** The sky being dissolved into is a light one. */
  morning?: boolean
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let near = false, painted = '', timer = 0
    let withdraw = () => {}

    function paint() {
      const W = el!.clientWidth, H = el!.clientHeight
      if (!near || !W || !H || painted === `${W}x${H}`) return
      painted = `${W}x${H}`
      // Sharp on dense screens, but never an unreasonable number of pixels, and fewer for the sheets further off.
      const sheet = scene && scenes[scene].layers[layer]
      const ratio = Math.min(window.devicePixelRatio || 1, sheet?.depth ? 1.5 : 2, Math.sqrt(4.2e6 / (W * H)))
      withdraw()
      const away = () => {
        const { top, bottom } = el!.getBoundingClientRect()
        return Math.max(0, top - window.innerHeight, -bottom)
      }
      withdraw = order({ W, H, ratio, scene, layer, variant, dissolveOf, morning }, away, picture => {
        el!.width = Math.round(W * ratio)
        el!.height = Math.round(H * ratio)
        el!.getContext('2d')?.drawImage(picture, 0, 0)
        el!.dataset.painted = 'true'
      })
    }

    const approach = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { near = true; paint() }
    }, { rootMargin: '2000% 60%' })
    approach.observe(el)
    const resize = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(paint, 140)
    })
    resize.observe(el)

    return () => {
      window.clearTimeout(timer)
      withdraw()
      approach.disconnect()
      resize.disconnect()
    }
  }, [scene, layer, variant, dissolveOf, morning])

  return <canvas ref={canvas} data-sheet={scene ?? 'dissolve'} className={className} aria-hidden="true" />
}
