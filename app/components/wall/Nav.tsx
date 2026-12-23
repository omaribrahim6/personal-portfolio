'use client'

import { useEffect, useRef } from 'react'
import { ArrowUpRight, Volume2, VolumeX } from 'lucide-react'
import { chapters, links } from '../../content'
import { useReading } from '../useReading'
import styles from './Nav.module.css'

/** Label tape, stuck along the top of the machine. */
export default function Nav({ active, open, setOpen, sound, onSound }: {
  active: string
  /** Whether the menu on small screens is open. */
  open: boolean
  setOpen: (open: boolean) => void
  sound: boolean
  onSound: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  // Out of the way while you read down the page, back as soon as you turn round.
  const away = useReading()

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLAnchorElement>('a')?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); toggle.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey) }
  }, [open, setOpen])

  return (
    <>
      <header className={styles.bar} data-away={away && !open}>
        <a href="#home" className={`${styles.tape} ${styles.name}`} data-shown={active !== 'home' || open} tabIndex={active !== 'home' || open ? 0 : -1} aria-hidden={active === 'home' && !open} onClick={() => setOpen(false)}>Omar Ibrahim</a>
        <nav className={`${styles.tape} ${styles.links}`} aria-label="Sections">
          {chapters.slice(1).map(chapter => <a key={chapter.id} href={`#${chapter.id}`} aria-current={active === chapter.id ? 'location' : undefined}>{chapter.label}</a>)}
          <a href={links.resume} target="_blank" rel="noopener noreferrer">Résumé<ArrowUpRight size={14} /></a>
        </nav>
        <button type="button" className={`${styles.tape} ${styles.sound}`} onClick={onSound} aria-pressed={sound} aria-label="Sound">
          {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}<span aria-hidden="true">{sound ? 'Sound on' : 'Sound off'}</span>
        </button>
        <button ref={toggle} type="button" className={`${styles.tape} ${styles.toggle}`} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      </header>

      <div id="menu" ref={panel} className={styles.menu} hidden={!open}>
        <nav aria-label="Menu">
          {chapters.map(chapter => <a key={chapter.id} className="sign" href={`#${chapter.id}`} aria-current={active === chapter.id ? 'location' : undefined} onClick={() => setOpen(false)}>{chapter.label}</a>)}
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
