'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, Check, Copy } from 'lucide-react'
import { email, links } from '../content'
import { span, timeline } from './studio/timeline'
import styles from './Sea.module.css'

const elsewhere = [
  { href: '/content', label: 'Tools from my videos' },
  { href: links.github, label: 'GitHub' },
  { href: links.linkedin, label: 'LinkedIn' },
  { href: links.resume, label: 'Résumé' },
]

export default function Sea() {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(null), 4000)
    return () => clearTimeout(timer)
  }, [copied])

  // Night gets to the bottom of the water first, where the top of the sky is reflected, so the writing turns light
  // from the bottom up, each piece over a patch of dark water that spreads just ahead of the rest.
  useEffect(() => timeline.subscribe(t => {
    const p = t.at('sea')?.p ?? 0
    section.current?.querySelectorAll<HTMLElement>('[data-night]').forEach(el => {
      const at = Number(el.dataset.night)
      el.style.setProperty('--shown', span(at - .05, at + .03, p).toFixed(3))
      el.classList.toggle(styles.lit, p > at)
    })
  }), [])

  const copy = () => navigator.clipboard.writeText(email).then(() => setCopied('yes'), () => setCopied('failed'))

  return (
    <section ref={section} id="contact" data-scene="sea" className={styles.sea} aria-labelledby="contact-title">
      <div className={styles.pin} data-pin>
        <h2 id="contact-title" className={styles.title}><span data-mask>Let’s talk</span></h2>
        <div className={styles.reach} data-night=".37" data-dry="0 120 1.1">
          <p className={styles.invite}>Have a project in mind, or just want to chat? I’d love to hear from you.</p>
          <div className={styles.email}>
            <a href={links.email}>{email}</a>
            <button type="button" onClick={copy} aria-label="Copy the address">{copied === 'yes' ? <Check size={20} /> : <Copy size={20} />}</button>
          </div>
          <p className={styles.status} role="status">{copied === 'yes' ? 'Copied.' : copied === 'failed' ? 'Could not copy it. You can still select the address.' : ''}</p>
          <div className={styles.links}>
            {elsewhere.map(link => (
              <a key={link.label} className="stroke" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<ArrowUpRight size={16} /></a>
            ))}
          </div>
        </div>
        <footer className={styles.foot} data-night=".30" data-dry="0 60 .8">
          <p suppressHydrationWarning>Designed and built by Omar. © {new Date().getFullYear()}</p>
          <a href="#home">Evaporate back to the top <ArrowUp size={16} /></a>
        </footer>
      </div>
    </section>
  )
}
