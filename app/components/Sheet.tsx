'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Painter } from './studio/painter'
import { scenes } from './studio/scenes'
import { timeline } from './studio/timeline'
import { useMotionPreference } from './useMotionPreference'
import styles from './Sheet.module.css'

/** The sheet of paper everything is painted on, and the writing that sits over it. */
export default function Sheet({ children }: { children: ReactNode }) {
  const reduced = useMotionPreference()
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const sheet = canvas.current!
    let painter: Painter | undefined, unsubscribe = () => {}, gone = false
    timeline.start(sheet, reduced)
    // The lettering is drawn into the painting, so it waits for the typeface.
    document.fonts.ready.then(() => {
      if (gone) return
      try {
        painter = new Painter(sheet, scenes())
        painter.onFirst = () => document.documentElement.classList.add('painted')
        unsubscribe = timeline.subscribe(painter.paint)
      } catch (error) {
        console.warn('The painting could not be hung:', error)
      }
    })
    return () => {
      gone = true
      unsubscribe()
      painter?.destroy()
      timeline.stop()
      document.documentElement.classList.remove('painted')
    }
  }, [reduced])

  return (
    <>
      <canvas ref={canvas} className={styles.sheet} aria-hidden="true" />
      <div className={styles.page}>{children}</div>
    </>
  )
}
