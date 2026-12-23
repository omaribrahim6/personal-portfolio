'use client'

import { useCallback, useRef, useState, type ReactNode } from 'react'
import MiniOmar from '../components/mini/MiniOmar'
import Machine, { type Handle } from '../machine/Machine'
import Nav from './Nav'
import styles from './Shell.module.css'

/** Everything around the wall: the sign at the top, and who is listening. */
export default function Shell({ children }: { children: ReactNode }) {
  const [sound, setSound] = useState(false)
  const [menu, setMenu] = useState(false)
  const machine = useRef<Handle>(null)
  const listen = useCallback((on: boolean) => { setSound(on); machine.current?.sound(on) }, [])

  return (
    <>
      <a className={styles.skip} href="#projects">Skip to the work</a>
      <Nav sound={sound} setSound={listen} open={menu} setOpen={setMenu} />
      <Machine ref={machine}>{children}</Machine>
      <MiniOmar away={menu} />
    </>
  )
}
