'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { chapters, links } from '../content'
import { timeline } from './studio/timeline'
import styles from './Header.module.css'

/** What the brush was last in, by painting. Rinsing it is what colours the water in the jar. */
const RINSE: Record<string, string> = {
  summit: '#6f9fc0', range: '#5d7aa6', puddle: '#8b8fa0', cascade: '#4f8f96', rings: '#a8794f', pool: '#3f7f86',
  forest: '#7c8a45', creek: '#5e9a94', lake: '#5fa3c4', sea: '#24386b',
}

export default function Header() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('home')
  const bar = useRef<HTMLElement>(null)
  const water = useRef<SVGRectElement>(null)
  const panel = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let last = timeline.raw, shown = 0, layout = -1, sections: { id: string; top: number }[] = []
    return timeline.subscribe(t => {
      if (layout !== t.layout) {
        layout = t.layout
        sections = chapters.map(({ id }) => ({ id, top: (document.getElementById(id)?.getBoundingClientRect().top ?? 0) + window.scrollY }))
      }
      const here = t.locals.findLast(local => local.enter > .9) ?? t.locals[0]
      const end = t.locals.at(-1)
      if (!bar.current || !water.current || !here || !end) return
      setActive(sections.findLast(section => section.top <= t.raw + t.h * .45)?.id ?? 'home')
      // Night comes down from the top, so the bar is the first thing it reaches.
      bar.current.dataset.tone = here.id === 'sea' && here.p > .30 ? 'light' : 'dark'
      if (Math.abs(t.raw - last) > 6) {
        bar.current.dataset.away = String(t.raw > last && t.raw > t.h * .5)
        last = t.raw
      }
      // The paint keeps clear of the bar while it is there, except at the top, where it is on bare paper, and at night.
      const wanted = bar.current.dataset.away !== 'true' && bar.current.dataset.tone === 'dark' && t.raw > t.h * .5 ? 1 : 0
      shown += (wanted - shown) * (1 - Math.exp(-t.dt * 7))
      bar.current.querySelectorAll<HTMLElement>('[data-dry]').forEach(el => el.style.setProperty('--shown', shown.toFixed(3)))
      const down = Math.min(1, t.scroll / Math.max(1, end.top + end.height - t.h))
      water.current.style.transform = `translateY(${(15 - 12 * down).toFixed(2)}px)`
      water.current.style.fill = RINSE[here.id]
    })
  }, [])

  function toggle(next: boolean) {
    setOpen(next)
    if (next) panel.current?.showModal()
    else panel.current?.close()
  }

  return (
    <>
      <a href="#about" className={styles.skip}>Skip to the story</a>
      <header ref={bar} data-bar className={styles.bar} data-tone="dark">
        <a href="#home" className={styles.home} data-dry=".88 30" aria-label="Omar Ibrahim, back to the top">
          <svg viewBox="0 0 22 26" width="22" height="26" aria-hidden="true">
            <clipPath id="jar"><path d="M4 6.5C2.6 8 2 9.2 2 11v10.5C2 23.6 3.2 24.5 5 24.5h12c1.8 0 3-.9 3-3V11c0-1.8-.6-3-2-4.5z" /></clipPath>
            <g clipPath="url(#jar)"><rect ref={water} className={styles.water} y="8" width="22" height="20" /></g>
            <path d="M4.5 1.5h13v3h-13zM4.5 4.5C2.800 7 2 8.5 2 11v10.5c0 2.100 1.2 3 3 3h12c1.8 0 3-.9 3-3V11c0-2.5-.8-4-2.5-6.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </a>
        <nav className={styles.links} data-dry=".88 44" aria-label="Chapters">
          {chapters.slice(1).map(chapter => (
            <a key={chapter.id} href={`#${chapter.id}`} aria-current={active === chapter.id ? 'location' : undefined}>{chapter.label}</a>
          ))}
          <a href={links.resume} target="_blank" rel="noopener noreferrer">Résumé<ArrowUpRight size={15} /></a>
        </nav>
        <button type="button" className={styles.toggle} data-dry=".88 30" aria-expanded={open} aria-haspopup="dialog" onClick={() => toggle(true)}>Menu</button>
      </header>

      <dialog ref={panel} className={styles.panel} aria-label="Menu" onClose={() => setOpen(false)}>
        <button type="button" className={styles.toggle} onClick={() => toggle(false)}>Close</button>
        <nav aria-label="Chapters">
          {chapters.map(chapter => (
            <a key={chapter.id} href={`#${chapter.id}`} aria-current={active === chapter.id ? 'location' : undefined} onClick={() => toggle(false)}>{chapter.label}</a>
          ))}
        </nav>
        <p>
          <a className="stroke" href={links.resume} target="_blank" rel="noopener noreferrer">Résumé</a>
          <a className="stroke" href={links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a className="stroke" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a className="stroke" href={links.email}>Email</a>
        </p>
      </dialog>
    </>
  )
}
