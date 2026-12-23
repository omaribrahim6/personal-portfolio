'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import styles from './content.module.css'

export default function Prompt({ text }: { text: string }) {
  const [status, setStatus] = useState('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }

  return (
    <section className={styles.prompt}>
      <button className={styles.copy} onClick={copy} aria-live="polite">
        {status === 'copied' ? <><Check size={19} /> Prompt copied</> : <><Copy size={19} /> Copy setup prompt</>}
      </button>
      <p role="status">
        {status === 'manual' ? 'Select the prompt below and copy it manually.' : 'Paste this into a coding agent like Claude Code or Codex on your computer.'}
      </p>
      <p className={styles.text}>{text}</p>
    </section>
  )
}
