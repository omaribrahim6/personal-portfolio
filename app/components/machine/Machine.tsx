'use client'

import { useEffect, useRef } from 'react'
import type { Machine as Engine } from './engine'
import styles from './Machine.module.css'

/**
 * The canvas over the page. three.js and the machine are fetched after the words are on screen; until
 * then, and wherever WebGL cannot be had, the page is a painted wall that reads perfectly well alone.
 */
export default function Machine({ reduced, onEngine }: { reduced: boolean; onEngine: (engine: Engine | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current!, page = el.closest<HTMLElement>('[data-page]')!
    let engine: Engine | null = null, cancelled = false
    async function start() {
      try {
        if (!document.createElement('canvas').getContext('webgl2')) { page.dataset.machine = 'off'; return }
        const [{ Machine: Class }, { stations }] = await Promise.all([import('./engine'), import('./stations'), document.fonts.ready])
        if (cancelled) return
        engine = new Class(el, page, stations, reduced)
        engine.onReady = () => { page.dataset.machine = 'on'; onEngine(engine); if (process.env.NODE_ENV === 'development') Object.assign(window, { machine: engine }) }
      } catch (error) {
        console.warn('The machine could not be built, so the wall is on its own.', error)
        page.dataset.machine = 'off'
      }
    }
    void start()
    return () => { cancelled = true; engine?.dispose(); delete page.dataset.machine; onEngine(null) }
  }, [reduced, onEngine])

  return <div className={styles.over} aria-hidden="true"><canvas ref={canvas} key={String(reduced)} /></div>
}
