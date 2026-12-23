'use client'

import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from 'react'
import { useMotionPreference } from '../components/useMotionPreference'
import type { Machine as Engine } from './core/engine'
import styles from './Machine.module.css'

export type Handle = { sound: (on: boolean) => void }

/** The page, with the machine bolted to it. Without WebGL 2 the page simply stays flat. */
export default function Machine({ children, ref }: { children: ReactNode; ref?: Ref<Handle> }) {
  const engine = useRef<Engine | null>(null)
  const listening = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const still = useMotionPreference()

  useImperativeHandle(ref, () => ({
    sound(on) {
      listening.current = on
      engine.current?.listen(on)
    },
  }), [])

  useEffect(() => {
    const page = root.current!, host = holder.current!
    let cancelled = false, off = () => {}
    const start = async () => {
      if (!document.createElement('canvas').getContext('webgl2')) return
      const [{ Machine }, { sets }] = await Promise.all([import('./core/engine'), import('./sets'), document.fonts.load('400 100px var(--font-dela)').catch(() => {}), document.fonts.ready])
      if (cancelled) return
      const canvas = document.createElement('canvas')
      canvas.className = styles.canvas
      canvas.setAttribute('aria-hidden', 'true')
      host.append(canvas)
      const machine = engine.current = new Machine(canvas, page, sets, still, { onReady: () => { page.dataset.machine = 'on' } })
      if (listening.current) machine.listen(true)
      // Back at the top by way of "Drop it again": the whole thing starts over.
      const onAgain = (event: MouseEvent) => { if ((event.target as Element).closest('[data-again]')) machine.replay() }
      page.addEventListener('click', onAgain)
      let timer = 0
      const rebuild = () => { window.clearTimeout(timer); timer = window.setTimeout(() => void machine.build(), 180) }
      let size = ''
      const observer = new ResizeObserver(() => {
        const now = `${page.clientWidth}x${page.offsetHeight}`
        if (size && now !== size) rebuild()
        size = now
      })
      observer.observe(page)
      const onMove = (event: PointerEvent) => { if (event.pointerType === 'mouse') machine.lean(event.clientX / window.innerWidth * 2 - 1, 1 - event.clientY / window.innerHeight * 2) }
      window.addEventListener('pointermove', onMove, { passive: true })
      if (process.env.NODE_ENV === 'development') (window as unknown as { machine: unknown }).machine = machine
      off = () => {
        window.clearTimeout(timer)
        observer.disconnect()
        window.removeEventListener('pointermove', onMove)
        page.removeEventListener('click', onAgain)
        machine.dispose()
        engine.current = null
        canvas.remove()
        delete page.dataset.machine
      }
      await machine.build()
    }
    void start().catch(error => console.warn('The machine could not be built, so the page stays flat.', error))
    return () => { cancelled = true; off() }
  }, [still])

  return (
    <div ref={root} className={styles.page}>
      {children}
      <div ref={holder} className={styles.holder} aria-hidden="true" />
    </div>
  )
}
