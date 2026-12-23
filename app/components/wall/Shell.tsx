'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { chapters } from '../../content'
import Machine from '../machine/Machine'
import type { Machine as Engine } from '../machine/engine'
import MiniOmar from '../mini/MiniOmar'
import { useMotionPreference } from '../useMotionPreference'
import Nav from './Nav'
import styles from './Shell.module.css'

export default function Shell({ children }: { children: ReactNode }) {
  const reduced = useMotionPreference()
  const [active, setActive] = useState<string>('home')
  const [menu, setMenu] = useState(false)
  const [sound, setSound] = useState(false)
  const engine = useRef<Engine | null>(null)

  // Which section is open, worked out at most once a frame.
  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      let current = 'home'
      for (const { id } of chapters) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= window.innerHeight * .4) current = id
      setActive(current)
    }
    const onScroll = () => { frame ||= requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll) }
  }, [])

  // The Play button on the wins turns the sound on by itself.
  useEffect(() => {
    const onPlay = () => setSound(true)
    document.addEventListener('machine:play', onPlay)
    return () => document.removeEventListener('machine:play', onPlay)
  }, [])

  function toggleSound() {
    const next = !sound
    setSound(next)
    void engine.current?.sound.toggle(next).then(() => { if (next) engine.current?.sound.play('bar', 12) })
  }

  const [attach] = useState(() => (made: Engine | null) => { engine.current = made; if (!made) setSound(false) })

  return (
    <div data-page className={styles.page}>
      <a className={styles.skip} href="#projects">Skip to the work</a>
      <Nav active={active} open={menu} setOpen={setMenu} sound={sound} onSound={toggleSound} />
      <i data-m="edge" className={styles.edge} />
      {children}
      <Machine reduced={reduced} onEngine={attach} />
      <MiniOmar away={menu} />
    </div>
  )
}
