'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, Check, Copy } from 'lucide-react'
import { email, links } from '../../content'
import styles from './Contact.module.css'

const elsewhere = [
  { href: links.github, label: 'GitHub' },
  { href: links.linkedin, label: 'LinkedIn' },
  { href: links.resume, label: 'Résumé' },
  { href: '/content', label: 'Tools from my videos' },
]

export default function Contact() {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    window.clearTimeout(timer.current)
    try { await navigator.clipboard.writeText(email); setCopied('yes'); timer.current = window.setTimeout(() => setCopied('no'), 2200) } catch { setCopied('failed') }
  }

  return (
    <section id="contact" data-wall className={styles.contact} aria-labelledby="contact-title">
      <i data-m="contact-top" className={styles.top} />
      <h2 id="contact-title" className={styles.title}>
        <span className="sign">All that, just to say</span>
        <i data-m="contact-lead" className={styles.lead} />
        <span className={styles.hello} aria-label="hello">
          <i data-m="plunger" className={styles.plunger} />
          <span aria-hidden="true" className={styles.letters}>{[...'HELLO'].map((letter, i) => <span key={i} data-m="hello">{letter}</span>)}</span>
        </span>
      </h2>

      <div className={styles.reach}>
        <div>
          <p className={styles.invite}>Your turn. Got a project in mind, an internship going, or something you want broken into?</p>
          <p className={styles.email}>
            <a href={links.email}>{email}</a>
          </p>
          <div className={styles.keys}>
            <a className="key" href={links.email}>Say hello back</a>
            <button type="button" className="key" onClick={copy}>{copied === 'yes' ? <Check size={17} /> : <Copy size={17} />}{copied === 'yes' ? 'Copied' : 'Copy the address'}</button>
          </div>
          <p role="status" className={styles.status}>{copied === 'failed' ? 'That did not copy. You can select the address above instead.' : ''}</p>
          <p className={styles.links}>{elsewhere.map(link => <a key={link.label} className="go" href={link.href} {...(link.href.startsWith('/content') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{link.label}<ArrowUpRight size={15} /></a>)}</p>
        </div>
        <div data-stand className={styles.stand} />
      </div>

      <div data-m="pit" className={styles.pit} />
      <footer className={styles.footer}>
        <p>Designed and built by Omar Ibrahim, <span suppressHydrationWarning>{new Date().getFullYear()}</span></p>
        <a className="go" href="#home"><ArrowUp size={16} />Run it again</a>
      </footer>
    </section>
  )
}
