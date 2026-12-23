'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Volume2, VolumeX } from 'lucide-react'
import { chapters, links } from '../content'
import styles from './Nav.module.css'

/** A sign hung from the top of the window. The ball rolls along the rule under it as the page goes by. */
export default function Nav({ sound, setSound, open, setOpen }: { sound: boolean; setSound: (on: boolean) => void; open: boolean; setOpen: (open: boolean) => void }) {
  const [active, setActive] = useState('home')
  const bar = useRef<HTMLDivElement>(null)
  const ball = useRef<HTMLElement>(null)
  const index = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      const y = window.scrollY + window.innerHeight * .45, max = document.documentElement.scrollHeight - window.innerHeight
      const tops = chapters.map(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? 0) + window.scrollY)
      let at = 0
      tops.forEach((top, i) => { if (top <= y) at = i })
      if (window.scrollY >= max - 8) at = chapters.length - 1
      setActive(chapters[at].id)
      // The ball sits under a chapter's name half way through that chapter, and between names in between.
      const stops = chapters.map(({ id }) => bar.current?.querySelector<HTMLElement>(`[data-stop="${id}"]`)).map(el => el ? el.offsetLeft + el.offsetWidth / 2 : 0)
      const from = tops[at], to = tops[at + 1] ?? max + window.innerHeight * .45, t = Math.min(1, Math.max(0, (y - from) / Math.max(1, to - from)))
      const x = t < .5 ? stops[at] + ((stops[at - 1] ?? stops[at]) - stops[at]) * (.5 - t) : stops[at] + ((stops[at + 1] ?? stops[at]) - stops[at]) * (t - .5)
      if (ball.current) ball.current.style.transform = `translateX(${x}px) rotate(${x * 14}deg)`
    }
    const schedule = () => { frame ||= requestAnimationFrame(update) }
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    void document.fonts.ready.then(schedule)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    index.current?.querySelector('a')?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); toggle.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey) }
  }, [open, setOpen])

  const speaker = (
    <button type="button" className={styles.sound} onClick={() => setSound(!sound)} aria-pressed={sound} aria-label="Sound" title={sound ? 'Turn the sound off' : 'Turn the sound on'}>
      {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  )

  return (
    <>
      <header className={styles.sign}>
        <div ref={bar} className={styles.bar}>
          <nav aria-label="Chapters">
            {chapters.map(({ id, label }) => <a key={id} href={`#${id}`} data-stop={id} aria-current={active === id ? 'location' : undefined}>{label}</a>)}
          </nav>
          <i ref={ball} className={styles.ball} aria-hidden="true" />
        </div>
        <a className={styles.resume} href={links.resume} target="_blank" rel="noopener noreferrer">Résumé<ArrowUpRight size={15} /></a>
        {speaker}
        <button ref={toggle} type="button" className={styles.toggle} aria-expanded={open} aria-controls="index" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      </header>

      <div id="index" ref={index} className={styles.index} hidden={!open}>
        <nav aria-label="Menu">
          {chapters.map(({ id, label }) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined} onClick={() => setOpen(false)}>{label}</a>)}
        </nav>
        <p>
          <a className="go" href={links.resume} target="_blank" rel="noopener noreferrer">Résumé</a>
          <a className="go" href={links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a className="go" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a className="go" href={links.email}>Email</a>
        </p>
      </div>
    </>
  )
}
