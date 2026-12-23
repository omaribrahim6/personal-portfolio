'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, Copy, RotateCcw } from 'lucide-react'
import { email, links } from '../content'
import { wall } from './walls'
import styles from './Contact.module.css'

const elsewhere = [
  { href: links.github, label: 'GitHub' },
  { href: links.linkedin, label: 'LinkedIn' },
  { href: links.resume, label: 'Résumé' },
  { href: links.instagram, label: 'Instagram' },
  { href: '/content', label: 'Tools from my videos' },
]

export default function Contact() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  async function copy() {
    if (timer.current) clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(email)
      setState('copied')
      timer.current = setTimeout(() => setState('idle'), 2000)
    } catch { setState('failed') }
  }

  return (
    <section id="contact" data-m="contact" aria-labelledby="contact-title" className={styles.contact} {...wall('contact')}>
      <h2 id="contact-title" data-m="title-contact" data-m-word className={styles.big} aria-label="Let’s talk"><span aria-hidden="true"><b>LET’S</b> <b>TALK</b></span></h2>
      <div className={styles.run} data-m="last-run" aria-hidden="true" />
      <div className={styles.body}>
        <div>
          <p className={styles.invite}>Have a project in mind, an internship to fill, or something you’d like broken before someone else gets to it?</p>
          <p className={styles.email}>
            <a href={links.email}>{email}</a>
            <button type="button" onClick={copy} aria-label={state === 'copied' ? 'Email copied' : 'Copy email'}>{state === 'copied' ? <Check size={22} /> : <Copy size={22} />}</button>
          </p>
          <p className={styles.status} role="status">{state === 'copied' ? 'Copied to your clipboard' : state === 'failed' ? 'Could not copy, but the address is right there to select' : ''}</p>
          <div className={styles.links}>
            {elsewhere.map(link => <a key={link.label} className="go" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<ArrowUpRight size={16} /></a>)}
          </div>
        </div>
        <div className={styles.cup} data-m="cup" aria-hidden="true" />
      </div>
      <footer className={styles.footer}>
        <p suppressHydrationWarning>Designed and built by Omar Ibrahim, {new Date().getFullYear()}</p>
        <a className="go" href="#home" data-again>Drop it again <RotateCcw size={15} /></a>
      </footer>
    </section>
  )
}
